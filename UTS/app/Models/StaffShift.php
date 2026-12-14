<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StaffShift extends Model
{
    use BelongsToTeam;
    use HasFactory;

    protected $fillable = [
        'team_id',
        'employee_id',
        'staff_name',
        'role_title',
        'phone',
        'outlet_ref',
        'shift_period',
        'schedule_time',
        'clock_in_time',
        'clock_in_note',
        'clock_out_time',
        'clock_out_note',
        'attendance_status',
        'overtime_hours',
        'weekly_days',
    ];

    protected $casts = [
        'overtime_hours' => 'decimal:2',
        'weekly_days' => 'array',
    ];

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }
}
