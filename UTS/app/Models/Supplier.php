<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class Supplier extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'name', 'legal_name', 'contact_person', 'phone', 'email', 'address', 'status'];
}
