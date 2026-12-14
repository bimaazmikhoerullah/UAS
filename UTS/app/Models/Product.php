<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use BelongsToTeam;
    /** @use HasFactory<Factory<self>> */
    use HasFactory;

    use SoftDeletes;

    protected $fillable = [
        'sku',
        'name',
        'category_id',
        'unit_id',
        'barcode',
        'description',
        'harga',
        'harga_grosir',
        'stock',
        'minimum_stock',
        'cost',
        'team_id',
    ];

    protected $casts = [
        'stock' => 'integer',
        'harga' => 'integer',
        'harga_grosir' => 'integer',
        'minimum_stock' => 'integer',
        'cost' => 'integer',
        'min_qty_grosir' => 'integer',
    ];

    /**
     * @return BelongsTo<Category, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * @return BelongsTo<Unit, $this>
     */
    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class);
    }

    /**
     * @param  Builder<static>  $query
     * @return Builder<static>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('stock', '>', 0);
    }
}
