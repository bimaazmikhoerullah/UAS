<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\PurchaseOrder;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class PurchaseOrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewPurchasing);
    }

    public function view(User $user, PurchaseOrder $po): bool
    {
        return $this->allowed($user, TeamPermission::ViewPurchasing) && $this->owns($po);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ManagePurchasing);
    }

    public function update(User $user, PurchaseOrder $po): bool
    {
        return $this->allowed($user, TeamPermission::ManagePurchasing) && $this->owns($po);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(PurchaseOrder $po): bool
    {
        return (int) $po->team_id === app(TeamContext::class)->id();
    }
}
