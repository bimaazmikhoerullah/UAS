<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\ColumnDefinition;
use Illuminate\Database\Schema\ForeignKeyDefinition;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $this->repairOutlets();
        $this->repairDeveloperPlatform();
        $this->repairSubscriptions();
        $this->repairEmployeeAndFoodBeverageTables();
        $this->repairTransactionalReferences();
    }

    /**
     * Reverse the migrations.
     *
     * This repair is intentionally forward-only: the same columns may have
     * been created by the original migrations, so dropping them here would
     * destroy live data on upgraded databases.
     */
    public function down(): void {}

    private function repairOutlets(): void
    {
        $this->addColumn('outlets', 'min_order_amount', fn (Blueprint $table) => $table->integer('min_order_amount')->default(0)->after('is_active'));
        $this->addColumn('outlets', 'min_order_type', fn (Blueprint $table) => $table->string('min_order_type')->default('subtotal')->after('min_order_amount'));
    }

    private function repairDeveloperPlatform(): void
    {
        $this->addColumn('api_keys', 'key', fn (Blueprint $table) => $table->string('key')->nullable());
        $this->addColumn('api_keys', 'key_hash', fn (Blueprint $table) => $table->string('key_hash')->nullable());
        $this->addColumn('api_keys', 'scopes', fn (Blueprint $table) => $table->json('scopes')->nullable());
        $this->addColumn('api_keys', 'last_used_at', fn (Blueprint $table) => $table->timestamp('last_used_at')->nullable());
        $this->addColumn('api_keys', 'revoked_at', fn (Blueprint $table) => $table->timestamp('revoked_at')->nullable());
        $this->addColumn('api_keys', 'is_active', fn (Blueprint $table) => $table->boolean('is_active')->default(true));
        $this->addUniqueIndex('api_keys', 'key');
        $this->addUniqueIndex('api_keys', 'key_hash');

        $this->addColumn('webhook_subscriptions', 'url', fn (Blueprint $table) => $table->string('url')->nullable());
        $this->addColumn('webhook_subscriptions', 'event', fn (Blueprint $table) => $table->string('event')->nullable());
        $this->addColumn('webhook_subscriptions', 'secret', fn (Blueprint $table) => $table->string('secret')->nullable());
        $this->addColumn('webhook_subscriptions', 'target_url', fn (Blueprint $table) => $table->string('target_url')->nullable());
        $this->addColumn('webhook_subscriptions', 'event_type', fn (Blueprint $table) => $table->string('event_type')->nullable());
        $this->addColumn('webhook_subscriptions', 'secret_hash', fn (Blueprint $table) => $table->string('secret_hash')->nullable());
        $this->addColumn('webhook_subscriptions', 'is_active', fn (Blueprint $table) => $table->boolean('is_active')->default(true));
        $this->copyColumn('webhook_subscriptions', 'target_url', 'url');
        $this->copyColumn('webhook_subscriptions', 'event_type', 'event');
    }

    private function repairSubscriptions(): void
    {
        $this->addColumn('subscriptions', 'plan_name', fn (Blueprint $table) => $table->string('plan_name')->default('Pro'));
        $this->addColumn('subscriptions', 'expires_at', fn (Blueprint $table) => $table->timestamp('expires_at')->nullable());
        $this->addColumn('subscriptions', 'plan_id', fn (Blueprint $table) => $table->foreignId('plan_id')->nullable()->constrained('plans')->cascadeOnDelete());
        $this->addColumn('subscriptions', 'current_period_start', fn (Blueprint $table) => $table->timestamp('current_period_start')->nullable());
        $this->addColumn('subscriptions', 'current_period_end', fn (Blueprint $table) => $table->timestamp('current_period_end')->nullable());

        if (Schema::hasTable('plans') && Schema::hasColumn('subscriptions', 'plan_name') && Schema::hasColumn('subscriptions', 'plan_id')) {
            DB::table('subscriptions')
                ->whereNull('plan_id')
                ->whereNotNull('plan_name')
                ->update(['plan_id' => DB::raw('(select id from plans where plans.name = subscriptions.plan_name limit 1)')]);
        }

        $this->copyColumn('subscriptions', 'current_period_start', 'created_at');
        $this->copyColumn('subscriptions', 'current_period_end', 'expires_at');
    }

    private function repairEmployeeAndFoodBeverageTables(): void
    {
        $this->addColumn('attendances', 'team_id', fn (Blueprint $table) => $table->foreignId('team_id')->nullable()->after('id')->constrained('teams')->nullOnDelete());
        $this->addColumn('attendances', 'date', fn (Blueprint $table) => $table->date('date')->nullable());
        $this->addColumn('attendances', 'notes', fn (Blueprint $table) => $table->text('notes')->nullable());

        if (Schema::hasColumn('attendances', 'team_id')) {
            DB::table('attendances')
                ->whereNull('team_id')
                ->update(['team_id' => DB::raw('(select team_id from employees where employees.id = attendances.employee_id)')]);
        }

    }

    private function repairTransactionalReferences(): void
    {
        foreach (['orders', 'sales_transactions'] as $tableName) {
            $this->addColumn($tableName, 'outlet_id', fn (Blueprint $table) => $table->foreignId('outlet_id')->nullable()->after('team_id')->constrained('outlets')->nullOnDelete());
            $this->addColumn($tableName, 'register_id', fn (Blueprint $table) => $table->foreignId('register_id')->nullable()->after('outlet_id')->constrained('registers')->nullOnDelete());
        }

        $this->addColumn('inventory_movements', 'team_id', fn (Blueprint $table) => $table->foreignId('team_id')->nullable()->after('id')->constrained('teams')->cascadeOnDelete());
        $this->addColumn('inventory_movements', 'warehouse_id', fn (Blueprint $table) => $table->foreignId('warehouse_id')->nullable()->after('product_id')->constrained('warehouses')->nullOnDelete());
        $this->addColumn('stock_opnames', 'team_id', fn (Blueprint $table) => $table->foreignId('team_id')->nullable()->after('id')->constrained('teams')->cascadeOnDelete());
        $this->addColumn('stock_opnames', 'warehouse_id', fn (Blueprint $table) => $table->foreignId('warehouse_id')->nullable()->after('team_id')->constrained('warehouses')->nullOnDelete());
    }

    /**
     * @param  callable(Blueprint): (ColumnDefinition|ForeignKeyDefinition)  $defineColumn
     */
    private function addColumn(string $tableName, string $columnName, callable $defineColumn): void
    {
        if (! Schema::hasTable($tableName) || Schema::hasColumn($tableName, $columnName)) {
            return;
        }

        Schema::table($tableName, function (Blueprint $table) use ($defineColumn): void {
            $defineColumn($table);
        });
    }

    private function addUniqueIndex(string $tableName, string $columnName): void
    {
        if (! Schema::hasTable($tableName) || ! Schema::hasColumn($tableName, $columnName)) {
            return;
        }

        if (Schema::hasIndex($tableName, [$columnName], 'unique')) {
            return;
        }

        Schema::table($tableName, function (Blueprint $table) use ($columnName): void {
            $table->unique($columnName);
        });
    }

    private function copyColumn(string $tableName, string $targetColumn, string $sourceColumn): void
    {
        if (! Schema::hasTable($tableName) || ! Schema::hasColumn($tableName, $targetColumn) || ! Schema::hasColumn($tableName, $sourceColumn)) {
            return;
        }

        DB::table($tableName)
            ->select('id', $sourceColumn)
            ->whereNull($targetColumn)
            ->whereNotNull($sourceColumn)
            ->chunkById(100, function ($rows) use ($tableName, $sourceColumn, $targetColumn): void {
                foreach ($rows as $row) {
                    DB::table($tableName)
                        ->where('id', $row->id)
                        ->update([$targetColumn => $row->{$sourceColumn}]);
                }
            });
    }
};
