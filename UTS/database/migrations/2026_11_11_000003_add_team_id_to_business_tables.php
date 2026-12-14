<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tabel bisnis yang harus terisolasi per workspace (team).
     *
     * @var array<int, string>
     */
    private array $tables = [
        'categories',
        'units',
        'products',
        'sales_transactions',
        'orders',
        'outbox',
        'order_status',
        'inventory_movements',
        'stock_opnames',
    ];

    public function up(): void
    {
        foreach ($this->tables as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->foreignId('team_id')
                    ->nullable()
                    ->after('id')
                    ->constrained('teams')
                    ->cascadeOnDelete();
            });
        }

        $defaultTeamId = $this->resolveDefaultTeamId();

        if ($defaultTeamId !== null) {
            foreach ($this->tables as $tableName) {
                DB::table($tableName)
                    ->whereNull('team_id')
                    ->update(['team_id' => $defaultTeamId]);
            }
        }

        // SKU, barcode, nama kategori, dan satuan unik per workspace,
        // bukan unik global antar tenant.
        Schema::table('products', function (Blueprint $table) {
            $table->dropUnique('products_sku_unique');
            $table->dropUnique('products_barcode_unique');
            $table->unique(['team_id', 'sku']);
            $table->unique(['team_id', 'barcode']);
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropUnique('categories_name_unique');
            $table->dropUnique('categories_slug_unique');
            $table->unique(['team_id', 'name']);
            $table->unique(['team_id', 'slug']);
        });

        Schema::table('units', function (Blueprint $table) {
            $table->dropUnique('units_name_unique');
            $table->dropUnique('units_symbol_unique');
            $table->unique(['team_id', 'name']);
            $table->unique(['team_id', 'symbol']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique('orders_idempotency_key_unique');
            $table->unique(['team_id', 'idempotency_key']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['team_id', 'idempotency_key']);
            $table->unique('idempotency_key');
        });

        Schema::table('units', function (Blueprint $table) {
            $table->dropUnique(['team_id', 'name']);
            $table->dropUnique(['team_id', 'symbol']);
            $table->unique('name');
            $table->unique('symbol');
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropUnique(['team_id', 'name']);
            $table->dropUnique(['team_id', 'slug']);
            $table->unique('name');
            $table->unique('slug');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropUnique(['team_id', 'sku']);
            $table->dropUnique(['team_id', 'barcode']);
            $table->unique('sku');
            $table->unique('barcode');
        });

        foreach ($this->tables as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->dropConstrainedForeignId('team_id');
            });
        }
    }

    private function resolveDefaultTeamId(): ?int
    {
        $teamId = DB::table('teams')->orderBy('id')->value('id');

        if ($teamId !== null) {
            return (int) $teamId;
        }

        $userId = DB::table('users')->orderBy('id')->value('id');

        if ($userId === null) {
            return null;
        }

        $teamId = DB::table('teams')->insertGetId([
            'name' => 'Warung Default',
            'slug' => 'warung-default',
            'is_personal' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('team_members')->insert([
            'team_id' => $teamId,
            'user_id' => $userId,
            'role' => 'owner',
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('users')->where('id', $userId)->update(['current_team_id' => $teamId]);

        return (int) $teamId;
    }
};
