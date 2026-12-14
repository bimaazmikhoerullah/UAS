<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Status pemenuhan pesanan (fulfillment) dan checklist per item:
     * - sales_transactions.fulfillment_status: new|preparing|ready|completed|cancelled.
     *   Transaksi kasir langsung adalah penjualan selesai, jadi default
     *   kolomnya 'completed' (berlaku juga untuk baris historis).
     * - order_items.checked: centang packing per item.
     */
    public function up(): void
    {
        Schema::table('sales_transactions', function (Blueprint $table) {
            $table->string('fulfillment_status', 20)->default('completed')->after('payment_method');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->boolean('checked')->default(false)->after('tax');
        });

        // Pesanan ingestion murni (belum menjadi penjualan) menyimpan status
        // pemenuhannya sendiri; backfill dari status ingestion yang ada.
        Schema::table('orders', function (Blueprint $table) {
            $table->string('fulfillment_status', 20)->default('new')->after('status');
        });

        DB::statement("UPDATE orders SET fulfillment_status = CASE status
            WHEN 'SUCCESS' THEN 'completed'
            WHEN 'FAILED' THEN 'cancelled'
            WHEN 'PROCESSING' THEN 'preparing'
            ELSE 'new' END");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('fulfillment_status');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn('checked');
        });

        Schema::table('sales_transactions', function (Blueprint $table) {
            $table->dropColumn('fulfillment_status');
        });
    }
};
