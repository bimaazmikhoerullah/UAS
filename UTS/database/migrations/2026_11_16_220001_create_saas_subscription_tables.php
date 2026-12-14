<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('plans')) {
            Schema::create('plans', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->integer('price');
                $table->json('features');
                $table->integer('max_users');
                $table->integer('max_outlets');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('subscriptions')) {
            Schema::create('subscriptions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('team_id')->unique()->constrained()->cascadeOnDelete();
                $table->foreignId('plan_id')->nullable()->constrained()->cascadeOnDelete();
                $table->string('status');
                $table->timestamp('current_period_start')->nullable();
                $table->timestamp('current_period_end')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('usage_counters')) {
            Schema::create('usage_counters', function (Blueprint $table) {
                $table->id();
                $table->foreignId('team_id')->constrained()->cascadeOnDelete();
                $table->string('metric');
                $table->integer('count')->default(0);
                $table->string('period');
                $table->timestamps();
                $table->unique(['team_id', 'metric', 'period']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('usage_counters');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('plans');
    }
};
