<?php

namespace App\Http\Resources;

use App\Models\ShiftRule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ShiftRule
 */
class ShiftRuleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'late_tolerance_minutes' => (int) $this->late_tolerance_minutes,
            'early_checkin_minutes' => (int) $this->early_checkin_minutes,
            'require_swap_h1' => (bool) $this->require_swap_h1,
            'gps_radius_meters' => (int) $this->gps_radius_meters,
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
