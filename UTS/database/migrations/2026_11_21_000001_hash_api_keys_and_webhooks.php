<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** @var list<string> */
    private const LEGACY_SCOPES = [
        'developer.keys.read',
        'developer.keys.write',
        'developer.webhooks.read',
        'developer.webhooks.write',
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $this->upgradeApiKeys();
        $this->upgradeWebhooks();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Plaintext credentials cannot be restored; this only reverses the schema.
        if (Schema::hasTable('api_keys')) {
            $this->dropSingleColumnIndexes('api_keys', ['prefix', 'key_hash']);

            Schema::table('api_keys', function (Blueprint $table): void {
                $columns = array_values(array_filter(
                    ['prefix', 'key_hash', 'scopes', 'revoked_at', 'is_active'],
                    fn (string $column): bool => Schema::hasColumn('api_keys', $column),
                ));

                if ($columns !== []) {
                    $table->dropColumn($columns);
                }
            });
        }

        if (! Schema::hasTable('webhook_subscriptions')) {
            return;
        }

        Schema::table('webhook_subscriptions', function (Blueprint $table): void {
            $columns = array_values(array_filter(
                ['target_url', 'event_type', 'secret_hash', 'is_active'],
                fn (string $column): bool => Schema::hasColumn('webhook_subscriptions', $column),
            ));

            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }

    private function upgradeApiKeys(): void
    {
        if (! Schema::hasTable('api_keys')) {
            return;
        }

        Schema::table('api_keys', function (Blueprint $table): void {
            if (! Schema::hasColumn('api_keys', 'key_hash')) {
                $table->string('key_hash')->nullable();
            }

            if (! Schema::hasColumn('api_keys', 'prefix')) {
                $table->string('prefix')->nullable();
            }

            if (! Schema::hasColumn('api_keys', 'scopes')) {
                $table->json('scopes')->nullable();
            }

            if (! Schema::hasColumn('api_keys', 'revoked_at')) {
                $table->timestamp('revoked_at')->nullable();
            }

            if (! Schema::hasColumn('api_keys', 'is_active')) {
                $table->boolean('is_active')->default(true);
            }
        });

        if (Schema::hasColumn('api_keys', 'key')) {
            DB::table('api_keys')
                ->whereNotNull('key')
                ->orderBy('id')
                ->chunkById(100, function (Collection $keys): void {
                    foreach ($keys as $key) {
                        $plainTextKey = (string) $key->key;
                        $keyHash = hash('sha256', $plainTextKey);

                        DB::table('api_keys')->where('id', $key->id)->update([
                            'key' => $keyHash,
                            'key_hash' => $keyHash,
                            'prefix' => substr($plainTextKey, 0, 16),
                            'scopes' => json_encode(self::LEGACY_SCOPES),
                        ]);
                    }
                });

            Schema::table('api_keys', function (Blueprint $table): void {
                $table->string('key')->nullable()->change();
            });
        }

        DB::table('api_keys')
            ->whereNull('scopes')
            ->update(['scopes' => json_encode(self::LEGACY_SCOPES)]);

        Schema::table('api_keys', function (Blueprint $table): void {
            if (! $this->hasUniqueIndex('api_keys', ['key_hash'])) {
                $table->unique('key_hash');
            }

            if (! $this->hasUniqueIndex('api_keys', ['prefix'])) {
                $table->unique('prefix');
            }
        });
    }

    private function upgradeWebhooks(): void
    {
        if (! Schema::hasTable('webhook_subscriptions')) {
            return;
        }

        Schema::table('webhook_subscriptions', function (Blueprint $table): void {
            if (! Schema::hasColumn('webhook_subscriptions', 'target_url')) {
                $table->string('target_url')->nullable();
            }

            if (! Schema::hasColumn('webhook_subscriptions', 'event_type')) {
                $table->string('event_type')->nullable();
            }

            if (! Schema::hasColumn('webhook_subscriptions', 'secret_hash')) {
                $table->string('secret_hash')->nullable();
            }

            if (! Schema::hasColumn('webhook_subscriptions', 'is_active')) {
                $table->boolean('is_active')->default(true);
            }
        });

        $hasLegacyUrl = Schema::hasColumn('webhook_subscriptions', 'url');
        $hasLegacyEvent = Schema::hasColumn('webhook_subscriptions', 'event');
        $hasLegacySecret = Schema::hasColumn('webhook_subscriptions', 'secret');

        if (! $hasLegacyUrl && ! $hasLegacyEvent && ! $hasLegacySecret) {
            return;
        }

        DB::table('webhook_subscriptions')
            ->orderBy('id')
            ->chunkById(100, function (Collection $webhooks) use ($hasLegacyUrl, $hasLegacyEvent, $hasLegacySecret): void {
                foreach ($webhooks as $webhook) {
                    $updates = [];

                    if ($hasLegacyUrl && $webhook->url !== null) {
                        $updates['target_url'] = $webhook->url;
                    }

                    if ($hasLegacyEvent && $webhook->event !== null) {
                        $updates['event_type'] = $webhook->event;
                    }

                    if ($hasLegacySecret && $webhook->secret !== null) {
                        $updates['secret_hash'] = hash('sha256', (string) $webhook->secret);
                        $updates['secret'] = null;
                    }

                    if ($updates !== []) {
                        DB::table('webhook_subscriptions')->where('id', $webhook->id)->update($updates);
                    }
                }
            });

        Schema::table('webhook_subscriptions', function (Blueprint $table) use ($hasLegacyUrl, $hasLegacyEvent, $hasLegacySecret): void {
            if ($hasLegacyUrl) {
                $table->string('url')->nullable()->change();
            }

            if ($hasLegacyEvent) {
                $table->string('event')->nullable()->change();
            }

            if ($hasLegacySecret) {
                $table->string('secret')->nullable()->change();
            }
        });
    }

    /** @param list<string> $columns */
    private function hasUniqueIndex(string $table, array $columns): bool
    {
        return collect(Schema::getIndexes($table))->contains(
            fn (array $index): bool => $index['unique'] === true && $index['columns'] === $columns,
        );
    }

    /** @param list<string> $columns */
    private function dropSingleColumnIndexes(string $table, array $columns): void
    {
        if (! Schema::hasTable($table)) {
            return;
        }

        $names = collect(Schema::getIndexes($table))
            ->filter(fn (array $index): bool => count($index['columns']) === 1 && in_array($index['columns'][0], $columns, true))
            ->pluck('name')
            ->all();

        if ($names === []) {
            return;
        }

        Schema::table($table, function (Blueprint $table) use ($names): void {
            foreach ($names as $name) {
                $table->dropIndex($name);
            }
        });
    }
};
