<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('restaurant_tables')) {
            Schema::create('restaurant_tables', function (Blueprint $table) {
                $table->id();
                $table->foreignId('team_id')->constrained()->cascadeOnDelete();
                $table->foreignId('outlet_id')->constrained()->cascadeOnDelete();
                $table->string('number')->unique();
                $table->integer('capacity');
                $table->string('status')->default('available');
                $table->timestamps();
            });
        }
        if (! Schema::hasTable('kitchen_tickets')) {
            Schema::create('kitchen_tickets', function (Blueprint $table) {
                $table->id();
                $table->foreignId('team_id')->constrained()->cascadeOnDelete();
                $table->foreignId('order_id')->constrained()->cascadeOnDelete();
                $table->string('status')->default('pending');
                $table->timestamps();
            });
        }
        if (! Schema::hasTable('modifier_groups')) {
            Schema::create('modifier_groups', function (Blueprint $table) {
                $table->id();
                $table->foreignId('team_id')->constrained()->cascadeOnDelete();
                $table->string('name');
                $table->timestamps();
            });
        }
        if (! Schema::hasTable('modifiers')) {
            Schema::create('modifiers', function (Blueprint $table) {
                $table->id();
                $table->foreignId('modifier_group_id')->constrained()->cascadeOnDelete();
                $table->string('name');
                $table->integer('price_adjustment')->default(0);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('modifiers');
        Schema::dropIfExists('modifier_groups');
        Schema::dropIfExists('kitchen_tickets');
        Schema::dropIfExists('restaurant_tables');
    }
};
