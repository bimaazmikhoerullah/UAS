<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('shift_swap_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->string('requester_name');
            $table->string('requester_shift_label');
            $table->string('target_peer_name');
            $table->string('target_peer_role')->nullable();
            $table->string('target_peer_shift_label');
            $table->string('target_date', 100);
            $table->text('reason')->nullable();
            $table->string('status', 20)->default('pending');
            $table->string('reviewer_name')->nullable();
            $table->text('review_note')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('shift_swap_requests');
    }
};
