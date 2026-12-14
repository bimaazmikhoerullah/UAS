<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ShiftSwapRequest extends Model
{
    use BelongsToTeam;
    use HasFactory;

    protected $fillable = [
        'team_id',
        'requester_name',
        'requester_shift_label',
        'target_peer_name',
        'target_peer_role',
        'target_peer_shift_label',
        'target_date',
        'reason',
        'status',
        'reviewer_name',
        'review_note',
    ];
}
