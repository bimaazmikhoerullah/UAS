<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Plan extends Model
{
    protected $fillable = ['name', 'price', 'features', 'max_users', 'max_outlets'];

    protected $casts = ['features' => 'json'];
}
