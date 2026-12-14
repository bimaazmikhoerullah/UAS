<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\InventoryMovement;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class InventoryMovementPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewInventory);
    }

    public function view(User $user, InventoryMovement $movement): bool
    {
        return $this->allowed($user, TeamPermission::ViewInventory) && $this->owns($movement);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(InventoryMovement $movement): bool
    {
        return (int) $movement->team_id === app(TeamContext::class)->id();
    }
}
