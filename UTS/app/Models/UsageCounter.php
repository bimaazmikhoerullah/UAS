<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class UsageCounter extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'metric', 'count', 'period'];

    protected function casts(): array
    {
        return [
            'count' => 'integer',
        ];
    }
}
