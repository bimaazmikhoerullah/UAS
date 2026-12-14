<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\Customer;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class CustomerPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewSale);
    }

    public function view(User $user, Customer $customer): bool
    {
        return $this->allowed($user, TeamPermission::ViewSale) && $this->owns($customer);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::CreateSale);
    }

    public function update(User $user, Customer $customer): bool
    {
        return $this->allowed($user, TeamPermission::CreateSale) && $this->owns($customer);
    }

    public function delete(User $user, Customer $customer): bool
    {
        return $this->allowed($user, TeamPermission::CreateSale) && $this->owns($customer);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(Customer $customer): bool
    {
        return (int) $customer->team_id === app(TeamContext::class)->id();
    }
}
