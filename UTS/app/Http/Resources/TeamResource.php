<?php

namespace App\Http\Resources;

use App\Enums\TeamRole;
use App\Models\Team;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Team
 *
 * @property-read (Pivot&object{role: string|TeamRole|null})|null $pivot
 */
class TeamResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $role = $this->pivot?->role;

        if (is_string($role)) {
            $role = TeamRole::tryFrom($role);
        }

        $role = $role instanceof TeamRole ? $role : null;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'is_personal' => (bool) $this->is_personal,
            'role' => $role?->value,
            'role_label' => $role?->label(),
            'permissions' => $role !== null
                ? array_map(fn ($permission) => $permission->value, $role->permissions())
                : [],
            'is_current' => (int) $request->user()?->current_team_id === (int) $this->id,
        ];
    }
}
