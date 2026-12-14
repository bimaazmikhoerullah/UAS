<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\Order;
use App\Models\User;
use App\Services\Tenancy\TeamContext;
use Illuminate\Database\Eloquent\Model;

class OrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewOrder);
    }

    public function view(User $user, Order $order): bool
    {
        return $this->allowed($user, TeamPermission::ViewOrder) && $this->owns($order);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::CreateOrder);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(Model $model): bool
    {
        return (int) $model->getAttribute('team_id') === app(TeamContext::class)->id();
    }
}
