<?php

namespace App\Http\Resources;

use App\Models\OrderStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin OrderStatus
 */
class ReorderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_id' => $this->order_id,
            'sku' => $this->sku,
            'quantity' => $this->quantity,
            'supplier' => $this->supplier,
            'status' => $this->status,
            'notes' => $this->notes,
            'sent_at' => $this->sent_at?->toISOString(),
            'confirmed_at' => $this->confirmed_at?->toISOString(),
            'received_at' => $this->received_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
