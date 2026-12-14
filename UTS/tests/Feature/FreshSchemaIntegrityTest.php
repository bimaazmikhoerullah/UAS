<?php

use Illuminate\Support\Facades\Schema;

test('fresh migrations create every schema object required by the normalized modules', function () {
    $expectedColumns = [
        'business_profiles' => ['team_id'],
        'outlets' => ['team_id', 'min_order_amount', 'min_order_type'],
        'warehouses' => ['team_id', 'outlet_id'],
        'registers' => ['outlet_id'],
        'inventory_movements' => ['team_id', 'warehouse_id'],
        'stock_opnames' => ['team_id', 'warehouse_id'],
        'orders' => ['outlet_id', 'register_id'],
        'sales_transactions' => ['outlet_id', 'register_id'],
        'order_items' => ['order_id', 'sale_transaction_id'],
        'cash_shifts' => ['outlet_id', 'register_id'],
        'api_keys' => ['key', 'key_hash', 'scopes', 'last_used_at', 'revoked_at', 'is_active'],
        'webhook_subscriptions' => ['url', 'event', 'secret', 'target_url', 'event_type', 'secret_hash', 'is_active'],
        'plans' => ['name', 'price'],
        'subscriptions' => ['plan_name', 'expires_at', 'plan_id', 'current_period_start', 'current_period_end'],
        'attendances' => ['team_id', 'date', 'notes'],
        'restaurant_tables' => ['table_number', 'outlet_id', 'number'],
        'device_registrations' => ['outlet_id'],
        'export_jobs' => ['team_id'],
    ];

    foreach ($expectedColumns as $table => $columns) {
        expect(Schema::hasTable($table), "Missing table: {$table}")->toBeTrue();

        foreach ($columns as $column) {
            expect(Schema::hasColumn($table, $column), "Missing column: {$table}.{$column}")->toBeTrue();
        }
    }
});

test('base tables are migrated before the migrations that reference them', function () {
    $migrationFiles = array_map('basename', glob(database_path('migrations/*.php')) ?: []);
    sort($migrationFiles);

    $orderedPairs = [
        ['2026_11_15_000001_create_business_profiles_table.php', '2026_11_15_000002_create_outlets_table.php'],
        ['2026_11_15_000002_create_outlets_table.php', '2026_11_15_000003_create_warehouses_table.php'],
        ['2026_11_15_000002_create_outlets_table.php', '2026_11_15_000004_create_registers_table.php'],
        ['2026_11_15_000003_create_warehouses_table.php', '2026_11_16_000003_add_team_and_warehouse_to_inventory_tables.php'],
        ['2026_11_15_000002_create_outlets_table.php', '2026_11_16_000005_normalize_orders_and_transactions.php'],
        ['2026_11_15_000004_create_registers_table.php', '2026_11_16_000005_normalize_orders_and_transactions.php'],
        ['2026_11_15_000002_create_outlets_table.php', '2026_11_16_000007_create_cash_shifts_table.php'],
        ['2026_11_15_000004_create_registers_table.php', '2026_11_16_000007_create_cash_shifts_table.php'],
        ['2026_11_15_000002_create_outlets_table.php', '2026_11_16_180001_create_fb_module_tables.php'],
        ['2026_11_15_000002_create_outlets_table.php', '2026_11_16_190001_create_sync_tables.php'],
    ];

    foreach ($orderedPairs as [$before, $after]) {
        $beforeIndex = array_search($before, $migrationFiles, true);
        $afterIndex = array_search($after, $migrationFiles, true);

        expect($beforeIndex, "Missing migration: {$before}")->not->toBeFalse();
        expect($afterIndex, "Missing migration: {$after}")->not->toBeFalse();
        expect($beforeIndex < $afterIndex, "{$before} must run before {$after}")->toBeTrue();
    }
});

test('repair migration is safe to replay on an already migrated database', function () {
    $repairMigration = require database_path('migrations/2026_11_20_000001_repair_skipped_schema.php');

    $repairMigration->up();
    $repairMigration->up();

    expect(Schema::hasColumn('api_keys', 'revoked_at'))->toBeTrue();
    expect(Schema::hasColumn('webhook_subscriptions', 'secret_hash'))->toBeTrue();
});
