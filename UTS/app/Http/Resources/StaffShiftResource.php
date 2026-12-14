<?php

namespace App\Http\Resources;

use App\Models\StaffShift;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/**
 * @mixin StaffShift
 */
class StaffShiftResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'staff_name' => $this->staff_name,
            'initials' => Str::of($this->staff_name)
                ->explode(' ')
                ->filter()
                ->take(2)
                ->map(fn (string $part) => strtoupper(Str::substr($part, 0, 1)))
                ->implode('') ?: 'ST',
            'role_title' => $this->role_title,
            'phone' => $this->phone,
            'outlet_ref' => $this->outlet_ref,
            'employee_id' => $this->employee_id,
            'shift_period' => $this->shift_period,
            'schedule_time' => $this->schedule_time,
            'clock_in_time' => $this->clock_in_time,
            'clock_in_note' => $this->clock_in_note,
            'clock_out_time' => $this->clock_out_time,
            'clock_out_note' => $this->clock_out_note,
            'attendance_status' => $this->attendance_status,
            'overtime_hours' => $this->overtime_hours !== null ? (float) $this->overtime_hours : null,
            'weekly_days' => $this->weekly_days,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
