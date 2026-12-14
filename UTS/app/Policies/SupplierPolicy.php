<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\Supplier;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class SupplierPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewPurchasing);
    }

    public function view(User $user, Supplier $supplier): bool
    {
        return $this->allowed($user, TeamPermission::ViewPurchasing) && $this->owns($supplier);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ManagePurchasing);
    }

    public function update(User $user, Supplier $supplier): bool
    {
        return $this->allowed($user, TeamPermission::ManagePurchasing) && $this->owns($supplier);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(Supplier $supplier): bool
    {
        return (int) $supplier->team_id === app(TeamContext::class)->id();
    }
}
