<?php

namespace App\Http\Resources;

use App\Models\ShiftSwapRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ShiftSwapRequest
 */
class ShiftSwapRequestResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'requester_name' => $this->requester_name,
            'requester_shift_label' => $this->requester_shift_label,
            'target_peer_name' => $this->target_peer_name,
            'target_peer_role' => $this->target_peer_role,
            'target_peer_shift_label' => $this->target_peer_shift_label,
            'target_date' => $this->target_date,
            'reason' => $this->reason,
            'status' => $this->status,
            'reviewer_name' => $this->reviewer_name,
            'review_note' => $this->review_note,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
