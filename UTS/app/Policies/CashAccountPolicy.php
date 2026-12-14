<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\CashAccount;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class CashAccountPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewFinance);
    }

    public function view(User $user, CashAccount $account): bool
    {
        return $this->allowed($user, TeamPermission::ViewFinance) && $this->owns($account);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ManageFinance);
    }

    public function update(User $user, CashAccount $account): bool
    {
        return $this->allowed($user, TeamPermission::ManageFinance) && $this->owns($account);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(CashAccount $account): bool
    {
        return (int) $account->team_id === app(TeamContext::class)->id();
    }
}
