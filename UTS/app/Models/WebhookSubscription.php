<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;

class WebhookSubscription extends Model
{
    use BelongsToTeam;

    public const EVENT_STOCK_ADJUSTMENT = 'stok.penyesuaian';

    public const EVENT_STOCK_SALE = 'stok.penjualan';

    public const EVENT_ORDER_CREATED = 'order.created';

    public const EVENT_TRANSACTION_CREATED = 'transaction.created';

    /** @var list<string> */
    public const ALLOWED_EVENT_TYPES = [
        self::EVENT_STOCK_ADJUSTMENT,
        self::EVENT_STOCK_SALE,
        self::EVENT_ORDER_CREATED,
        self::EVENT_TRANSACTION_CREATED,
    ];

    protected $fillable = [
        'team_id',
        'target_url',
        'event_type',
        'secret_hash',
        'is_active',
    ];

    /** @var list<string> */
    protected $hidden = ['secret', 'secret_hash'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public static function hashSecret(string $plainTextSecret): string
    {
        return hash('sha256', $plainTextSecret);
    }
}
