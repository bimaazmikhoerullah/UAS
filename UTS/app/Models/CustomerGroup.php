<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class CustomerGroup extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'name', 'discount_percent'];
}
