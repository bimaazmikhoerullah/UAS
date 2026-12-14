<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales_transactions', function (Blueprint $table): void {
            if (! Schema::hasColumn('sales_transactions', 'idempotency_key')) {
                $table->string('idempotency_key', 255)->nullable()->after('transaction_id');
            }

            if (! Schema::hasColumn('sales_transactions', 'idempotency_response')) {
                $table->json('idempotency_response')->nullable()->after('idempotency_key');
            }

            $table->unique(['team_id', 'idempotency_key'], 'sales_transactions_team_idempotency_key_unique');
        });
    }

    public function down(): void
    {
        Schema::table('sales_transactions', function (Blueprint $table): void {
            $table->dropUnique('sales_transactions_team_idempotency_key_unique');
            $table->dropColumn(['idempotency_response', 'idempotency_key']);
        });
    }
};
