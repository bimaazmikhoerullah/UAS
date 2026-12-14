<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class DeviceRegistration extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'outlet_id', 'device_id', 'name', 'status'];
}
