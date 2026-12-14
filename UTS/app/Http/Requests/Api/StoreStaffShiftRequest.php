<?php

namespace App\Http\Requests\Api;

use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreStaffShiftRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $teamId = app(TeamContext::class)->id();

        return [
            'staff_name' => ['required', 'string', 'max:255'],
            'role_title' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'outlet_ref' => ['nullable', 'string', 'max:100'],
            'employee_id' => [
                'nullable', 'integer',
                Rule::exists('employees', 'id')->where('team_id', $teamId),
            ],
            'shift_period' => ['required', 'string', 'in:pagi,siang,malam,off'],
            'schedule_time' => ['nullable', 'string', 'max:255'],
            'clock_in_time' => ['nullable', 'string', 'max:50'],
            'clock_in_note' => ['nullable', 'string', 'max:255'],
            'clock_out_time' => ['nullable', 'string', 'max:50'],
            'clock_out_note' => ['nullable', 'string', 'max:255'],
            'attendance_status' => ['nullable', 'string', 'in:scheduled,working,completed,leave,tolerance,absent'],
            'overtime_hours' => ['nullable', 'numeric', 'min:0'],
            'weekly_days' => ['nullable', 'array'],
            'weekly_days.*' => ['string', 'in:pagi,siang,malam,off'],
        ];
    }
}
