<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItem extends Model
{
    use BelongsToTeam;

    protected $fillable = [
        'team_id',
        'order_id',
        'sale_transaction_id',
        'product_id',
        'product_variant_id',
        'name',
        'quantity',
        'price',
        'subtotal',
        'discount',
        'tax',
        'checked',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'price' => 'integer',
        'subtotal' => 'integer',
        'discount' => 'integer',
        'tax' => 'integer',
        'checked' => 'boolean',
    ];

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return BelongsTo<Order, $this>
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
