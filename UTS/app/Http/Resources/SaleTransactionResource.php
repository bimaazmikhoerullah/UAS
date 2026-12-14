<?php

namespace App\Http\Resources;

use App\Models\SaleTransaction;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SaleTransaction
 */
class SaleTransactionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'transaction_id' => $this->transaction_id,
            'total_price' => $this->total_price,
            'items' => $this->items->map(fn ($item): array => [
                'id' => $item->id,
                'sku' => $item->product?->sku,
                'name' => $item->name,
                'quantity' => $item->quantity,
                'price' => $item->price,
                'subtotal' => $item->subtotal,
                'checked' => (bool) $item->checked,
            ])->values()->all(),
            'payment_method' => $this->payment_method,
            'fulfillment_status' => $this->fulfillment_status ?? 'completed',
            'payment_amount' => $this->payment_amount,
            'change_amount' => $this->change_amount,
            'discount' => $this->discount,
            'tax_amount' => $this->tax_amount,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
