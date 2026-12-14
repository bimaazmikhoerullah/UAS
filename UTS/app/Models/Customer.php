<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Customer extends Model
{
    /** @use HasFactory<Factory<self>> */
    use BelongsToTeam, HasFactory, SoftDeletes;

    protected $fillable = ['team_id', 'customer_group_id', 'name', 'phone', 'email', 'address', 'loyalty_points', 'store_credit'];

    /**
     * @return BelongsTo<CustomerGroup, $this>
     */
    public function group(): BelongsTo
    {
        return $this->belongsTo(CustomerGroup::class, 'customer_group_id');
    }

    /**
     * @return HasMany<LoyaltyPointLedger, $this>
     */
    public function pointLedgers(): HasMany
    {
        return $this->hasMany(LoyaltyPointLedger::class);
    }
}
