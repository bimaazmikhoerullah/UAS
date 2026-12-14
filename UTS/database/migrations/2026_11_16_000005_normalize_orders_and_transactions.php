<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('outlet_id')->after('team_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('register_id')->after('outlet_id')->nullable()->constrained()->nullOnDelete();
            $table->dropColumn('items');
        });

        Schema::table('sales_transactions', function (Blueprint $table) {
            $table->foreignId('outlet_id')->after('team_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('register_id')->after('outlet_id')->nullable()->constrained()->nullOnDelete();
            $table->dropColumn('items');
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('sale_transaction_id')->nullable()->constrained('sales_transactions')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_variant_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->integer('quantity');
            $table->integer('price');
            $table->integer('subtotal');
            $table->integer('discount')->default(0);
            $table->integer('tax')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
        Schema::table('sales_transactions', function (Blueprint $table) {
            $table->json('items')->nullable();
            $table->dropConstrainedForeignId('outlet_id');
            $table->dropConstrainedForeignId('register_id');
        });
        Schema::table('orders', function (Blueprint $table) {
            $table->json('items')->nullable();
            $table->dropConstrainedForeignId('outlet_id');
            $table->dropConstrainedForeignId('register_id');
        });
    }
};
