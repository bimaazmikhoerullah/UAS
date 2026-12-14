<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SaleTransaction extends Model
{
    use BelongsToTeam;

    protected $table = 'sales_transactions';

    protected $fillable = [
        'team_id',
        'transaction_id',
        'total_price',
        'payment_method',
        'fulfillment_status',
        'payment_amount',
        'change_amount',
        'discount',
        'tax_amount',
    ];

    protected $casts = [
        'total_price' => 'integer',
        'payment_amount' => 'integer',
        'change_amount' => 'integer',
        'discount' => 'integer',
        'tax_amount' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class, 'sale_transaction_id');
    }
}
