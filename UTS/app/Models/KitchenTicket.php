<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class KitchenTicket extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'order_id', 'status'];
}
