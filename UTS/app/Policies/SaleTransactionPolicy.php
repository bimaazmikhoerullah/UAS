<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\SaleTransaction;
use App\Models\User;
use App\Services\Tenancy\TeamContext;
use Illuminate\Database\Eloquent\Model;

class SaleTransactionPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewSale);
    }

    public function view(User $user, SaleTransaction $transaction): bool
    {
        return $this->allowed($user, TeamPermission::ViewSale) && $this->owns($transaction);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::CreateSale);
    }

    public function refund(User $user, SaleTransaction $transaction): bool
    {
        return $this->allowed($user, TeamPermission::RefundSale) && $this->owns($transaction);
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
