<?php

namespace App\Http\Requests\Api;

use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateStaffShiftRequest extends FormRequest
{
    /**
     * Semua field parsial ("sometimes") untuk PATCH oleh aksi massal kasir
     * (pindah shift, otorisasi hadir, izin/cuti, lembur).
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $teamId = app(TeamContext::class)->id();

        return [
            'staff_name' => ['sometimes', 'string', 'max:255'],
            'role_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'outlet_ref' => ['sometimes', 'nullable', 'string', 'max:100'],
            'employee_id' => [
                'sometimes', 'nullable', 'integer',
                Rule::exists('employees', 'id')->where('team_id', $teamId),
            ],
            'shift_period' => ['sometimes', 'string', 'in:pagi,siang,malam,off'],
            'schedule_time' => ['sometimes', 'nullable', 'string', 'max:255'],
            'clock_in_time' => ['sometimes', 'nullable', 'string', 'max:50'],
            'clock_in_note' => ['sometimes', 'nullable', 'string', 'max:255'],
            'clock_out_time' => ['sometimes', 'nullable', 'string', 'max:50'],
            'clock_out_note' => ['sometimes', 'nullable', 'string', 'max:255'],
            'attendance_status' => ['sometimes', 'string', 'in:scheduled,working,completed,leave,tolerance,absent'],
            'overtime_hours' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'weekly_days' => ['sometimes', 'nullable', 'array'],
            'weekly_days.*' => ['string', 'in:pagi,siang,malam,off'],
        ];
    }
}
