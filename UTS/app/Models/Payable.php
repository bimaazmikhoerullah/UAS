<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class Payable extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'supplier_id', 'reference_type', 'reference_id', 'total_amount', 'paid_amount', 'due_date', 'status'];
}
