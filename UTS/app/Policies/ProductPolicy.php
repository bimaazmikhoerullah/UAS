<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\Product;
use App\Models\User;
use App\Services\Tenancy\TeamContext;
use Illuminate\Database\Eloquent\Model;

class ProductPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewProduct);
    }

    public function view(User $user, Product $product): bool
    {
        return $this->allowed($user, TeamPermission::ViewProduct) && $this->owns($product);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::CreateProduct);
    }

    public function update(User $user, Product $product): bool
    {
        return $this->allowed($user, TeamPermission::UpdateProduct) && $this->owns($product);
    }

    public function delete(User $user, Product $product): bool
    {
        return $this->allowed($user, TeamPermission::DeleteProduct) && $this->owns($product);
    }

    public function adjustStock(User $user, Product $product): bool
    {
        return $this->allowed($user, TeamPermission::AdjustInventory) && $this->owns($product);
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
