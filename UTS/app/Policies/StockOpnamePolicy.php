<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\StockOpname;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class StockOpnamePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewInventory);
    }

    public function view(User $user, StockOpname $opname): bool
    {
        return $this->allowed($user, TeamPermission::ViewInventory) && $this->owns($opname);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::AdjustInventory);
    }

    public function update(User $user, StockOpname $opname): bool
    {
        return $this->allowed($user, TeamPermission::AdjustInventory) && $this->owns($opname);
    }

    public function delete(User $user, StockOpname $opname): bool
    {
        return $this->allowed($user, TeamPermission::AdjustInventory) && $this->owns($opname);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(StockOpname $opname): bool
    {
        return (int) $opname->team_id === app(TeamContext::class)->id();
    }
}
