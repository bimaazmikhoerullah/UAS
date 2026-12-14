<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class LoyaltyPointLedger extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'customer_id', 'points_before', 'points_change', 'points_after', 'reference_type', 'reference_id', 'notes'];
}
