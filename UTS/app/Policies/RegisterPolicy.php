<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\Register;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class RegisterPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewRegister);
    }

    public function view(User $user, Register $register): bool
    {
        return $this->allowed($user, TeamPermission::ViewRegister) && $this->owns($register);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::CreateRegister);
    }

    public function update(User $user, Register $register): bool
    {
        return $this->allowed($user, TeamPermission::UpdateRegister) && $this->owns($register);
    }

    public function delete(User $user, Register $register): bool
    {
        return $this->allowed($user, TeamPermission::DeleteRegister) && $this->owns($register);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(Register $register): bool
    {
        return (int) $register->outlet->team_id === app(TeamContext::class)->id();
    }
}
