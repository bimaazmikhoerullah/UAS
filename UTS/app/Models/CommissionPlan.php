<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class CommissionPlan extends Model
{
    use BelongsToTeam;

    protected $fillable = [
        'team_id',
        'name',
        'rate_percentage',
        'applies_to',
    ];

    protected $casts = [
        'rate_percentage' => 'decimal:2',
    ];
}
