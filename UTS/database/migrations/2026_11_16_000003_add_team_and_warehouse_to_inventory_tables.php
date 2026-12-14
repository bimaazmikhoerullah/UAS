<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('inventory_movements', function (Blueprint $table) {
            if (! Schema::hasColumn('inventory_movements', 'team_id')) {
                $table->foreignId('team_id')->after('id')->constrained('teams')->cascadeOnDelete();
            }
            if (! Schema::hasColumn('inventory_movements', 'warehouse_id')) {
                $table->foreignId('warehouse_id')->after('product_id')->constrained('warehouses')->cascadeOnDelete();
            }
        });

        Schema::table('stock_opnames', function (Blueprint $table) {
            if (! Schema::hasColumn('stock_opnames', 'team_id')) {
                $table->foreignId('team_id')->after('id')->constrained('teams')->cascadeOnDelete();
            }
            if (! Schema::hasColumn('stock_opnames', 'warehouse_id')) {
                $table->foreignId('warehouse_id')->after('team_id')->constrained('warehouses')->cascadeOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('inventory_movements', function (Blueprint $table) {
            $table->dropForeign(['team_id']);
            $table->dropForeign(['warehouse_id']);
            $table->dropColumn(['team_id', 'warehouse_id']);
        });
        Schema::table('stock_opnames', function (Blueprint $table) {
            $table->dropForeign(['team_id']);
            $table->dropForeign(['warehouse_id']);
            $table->dropColumn(['team_id', 'warehouse_id']);
        });
    }
};
