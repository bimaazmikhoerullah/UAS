<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class Receivable extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'customer_id', 'reference_type', 'reference_id', 'total_amount', 'collected_amount', 'due_date', 'status'];
}
