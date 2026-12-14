<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    /** @use HasFactory<Factory<static>> */
    use BelongsToTeam, HasFactory;

    protected $fillable = [
        'team_id',
        'outlet_id',
        'register_id',
        'transaction_id',
        'idempotency_key',
        'customer_name',
        'payment_method',
        'cash_received',
        'total_price',
        'discount',
        'tax_amount',
        'status',
        'fulfillment_status',
        'error_message',
        'retry_count',
        'processed_at',
    ];

    protected $casts = [
        'cash_received' => 'integer',
        'total_price' => 'integer',
        'discount' => 'integer',
        'tax_amount' => 'integer',
        'retry_count' => 'integer',
        'processed_at' => 'datetime',
    ];

    const STATUS_QUEUED = 'QUEUED';

    const STATUS_PROCESSING = 'PROCESSING';

    const STATUS_SUCCESS = 'SUCCESS';

    const STATUS_FAILED = 'FAILED';

    /**
     * @param  array<string, mixed>  $attributes
     */
    public static function createQueued(array $attributes): self
    {
        $attributes['status'] = self::STATUS_QUEUED;

        /** @var self $order */
        $order = static::query()->create($attributes);

        return $order;
    }

    public function markProcessing(): self
    {
        return $this->markStatus(self::STATUS_PROCESSING);
    }

    public function markSuccess(): self
    {
        $this->forceFill([
            'status' => self::STATUS_SUCCESS,
            'error_message' => null,
            'processed_at' => now(),
        ])->save();

        return $this;
    }

    public function markFailed(string $reason): self
    {
        $this->forceFill([
            'status' => self::STATUS_FAILED,
            'error_message' => $reason,
            'processed_at' => now(),
        ])->save();

        return $this;
    }

    private function markStatus(string $status): self
    {
        $this->forceFill(['status' => $status])->save();

        return $this;
    }

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * @return BelongsTo<Outlet, $this>
     */
    public function outlet(): BelongsTo
    {
        return $this->belongsTo(Outlet::class);
    }
}
