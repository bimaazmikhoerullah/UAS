<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Roster shift harian per staf (satu baris per penugasan staf).
     * Nama staf disimpan sebagai snapshot agar roster tetap terbaca
     * walau karyawan terkait berubah; employee_id tertaut bila ada.
     */
    public function up(): void
    {
        Schema::create('staff_shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->foreignId('employee_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->string('staff_name');
            $table->string('role_title')->nullable();
            $table->string('phone', 50)->nullable();
            $table->string('outlet_ref', 100)->nullable();
            $table->string('shift_period', 20);
            $table->string('schedule_time')->nullable();
            $table->string('clock_in_time', 50)->nullable();
            $table->string('clock_in_note')->nullable();
            $table->string('clock_out_time', 50)->nullable();
            $table->string('clock_out_note')->nullable();
            $table->string('attendance_status', 20)->default('scheduled');
            $table->decimal('overtime_hours', 6, 2)->nullable();
            $table->json('weekly_days')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('staff_shifts');
    }
};
