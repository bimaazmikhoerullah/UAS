<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\User;
use App\Models\Warehouse;
use App\Services\Tenancy\TeamContext;

class WarehousePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewWarehouse);
    }

    public function view(User $user, Warehouse $warehouse): bool
    {
        return $this->allowed($user, TeamPermission::ViewWarehouse) && $this->owns($warehouse);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::CreateWarehouse);
    }

    public function update(User $user, Warehouse $warehouse): bool
    {
        return $this->allowed($user, TeamPermission::UpdateWarehouse) && $this->owns($warehouse);
    }

    public function delete(User $user, Warehouse $warehouse): bool
    {
        return $this->allowed($user, TeamPermission::DeleteWarehouse) && $this->owns($warehouse);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(Warehouse $warehouse): bool
    {
        return (int) $warehouse->team_id === app(TeamContext::class)->id();
    }
}
