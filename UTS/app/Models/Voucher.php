<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class Voucher extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'code', 'type', 'value', 'min_order', 'expires_at', 'usage_limit', 'used_count', 'is_active'];

    protected $casts = ['expires_at' => 'datetime', 'is_active' => 'boolean'];
}
