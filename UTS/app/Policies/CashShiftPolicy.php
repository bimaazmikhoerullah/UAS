<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\CashShift;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class CashShiftPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewFinance);
    }

    public function view(User $user, CashShift $shift): bool
    {
        return $this->allowed($user, TeamPermission::ViewFinance) && $this->owns($shift);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ManageFinance);
    }

    public function update(User $user, CashShift $shift): bool
    {
        return $this->allowed($user, TeamPermission::ManageFinance) && $this->owns($shift);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(CashShift $shift): bool
    {
        return (int) $shift->team_id === app(TeamContext::class)->id();
    }
}
