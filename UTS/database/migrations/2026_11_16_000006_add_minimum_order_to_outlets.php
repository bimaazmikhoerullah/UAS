<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('outlets', function (Blueprint $table) {
            if (! Schema::hasColumn('outlets', 'min_order_amount')) {
                $table->integer('min_order_amount')->default(0)->after('is_active');
            }
            if (! Schema::hasColumn('outlets', 'min_order_type')) {
                $table->string('min_order_type')->default('subtotal')->after('min_order_amount'); // subtotal, quantity
            }
        });
    }

    public function down(): void
    {
        Schema::table('outlets', function (Blueprint $table) {
            if (Schema::hasColumn('outlets', 'min_order_amount')) {
                $table->dropColumn('min_order_amount');
            }
            if (Schema::hasColumn('outlets', 'min_order_type')) {
                $table->dropColumn('min_order_type');
            }
        });
    }
};
