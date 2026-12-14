<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Order
 */
class OrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'transaction_id' => $this->transaction_id,
            'customer_name' => $this->customer_name,
            'items' => $this->items,
            'payment_method' => $this->payment_method,
            'cash_received' => $this->cash_received,
            'total_price' => $this->total_price,
            'discount' => $this->discount,
            'tax_amount' => $this->tax_amount,
            'status' => $this->status,
            'error_message' => $this->error_message,
            'retry_count' => $this->retry_count,
            'processed_at' => $this->processed_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
