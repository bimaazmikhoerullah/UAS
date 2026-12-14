<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ShiftRule extends Model
{
    use BelongsToTeam;
    use HasFactory;

    protected $fillable = [
        'team_id',
        'late_tolerance_minutes',
        'early_checkin_minutes',
        'require_swap_h1',
        'gps_radius_meters',
    ];

    protected $casts = [
        'late_tolerance_minutes' => 'integer',
        'early_checkin_minutes' => 'integer',
        'require_swap_h1' => 'boolean',
        'gps_radius_meters' => 'integer',
    ];
}
