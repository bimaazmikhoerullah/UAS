<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\Outlet;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class OutletPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewOutlet);
    }

    public function view(User $user, Outlet $outlet): bool
    {
        return $this->allowed($user, TeamPermission::ViewOutlet) && $this->owns($outlet);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::CreateOutlet);
    }

    public function update(User $user, Outlet $outlet): bool
    {
        return $this->allowed($user, TeamPermission::UpdateOutlet) && $this->owns($outlet);
    }

    public function delete(User $user, Outlet $outlet): bool
    {
        return $this->allowed($user, TeamPermission::DeleteOutlet) && $this->owns($outlet);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(Outlet $outlet): bool
    {
        return (int) $outlet->team_id === app(TeamContext::class)->id();
    }
}
