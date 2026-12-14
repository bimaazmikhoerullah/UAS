<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ReceivingNote extends Model
{
    use BelongsToTeam;

    protected $fillable = ['team_id', 'purchase_order_id', 'rn_number', 'received_at', 'notes'];

    /**
     * @return HasMany<ReceivingNoteItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(ReceivingNoteItem::class);
    }
}
