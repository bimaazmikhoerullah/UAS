<?php

namespace App\Providers;

use App\Auth\KeycloakGuard;
use App\Enums\TeamPermission;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Product;
use App\Models\SaleTransaction;
use App\Models\User;
use App\Policies\AuditLogPolicy;
use App\Policies\OrderPolicy;
use App\Policies\ProductPolicy;
use App\Policies\SaleTransactionPolicy;
use App\Services\Auth\KeycloakTokenValidator;
use App\Services\Auth\KeycloakUserResolver;
use App\Services\Tenancy\TeamContext;
use Illuminate\Auth\AuthManager;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AuthServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(TeamContext::class, fn (): TeamContext => new TeamContext);
    }

    public function boot(): void
    {
        Auth::extend('keycloak', function (Application $app, string $name, array $config): KeycloakGuard {
            /** @var AuthManager $auth */
            $auth = $app->make('auth');
            /** @var Request $request */
            $request = $app->make('request');

            $provider = $auth->createUserProvider((string) ($config['provider'] ?? ''));

            if ($provider === null) {
                throw new \RuntimeException('User provider untuk guard Keycloak tidak ditemukan.');
            }

            return new KeycloakGuard(
                $provider,
                $app->make(KeycloakTokenValidator::class),
                $app->make(KeycloakUserResolver::class),
                $request,
            );
        });

        Gate::policy(Product::class, ProductPolicy::class);
        Gate::policy(SaleTransaction::class, SaleTransactionPolicy::class);
        Gate::policy(Order::class, OrderPolicy::class);
        Gate::policy(AuditLog::class, AuditLogPolicy::class);

        Gate::define('viewProducts', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ViewProduct));
        Gate::define('manageProducts', fn (User $user): bool => $this->hasPermission($user, TeamPermission::CreateProduct));
        Gate::define('viewInventory', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ViewInventory));
        Gate::define('adjustInventory', fn (User $user): bool => $this->hasPermission($user, TeamPermission::AdjustInventory));
        Gate::define('viewSales', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ViewSale));
        Gate::define('createSales', fn (User $user): bool => $this->hasPermission($user, TeamPermission::CreateSale));
        Gate::define('viewOrders', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ViewOrder));
        Gate::define('createOrders', fn (User $user): bool => $this->hasPermission($user, TeamPermission::CreateOrder));
        Gate::define('viewReports', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ViewReport));
        Gate::define('viewAuditLogs', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ViewAuditLog));
        Gate::define('manageSettings', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ManageSettings));
        Gate::define('viewFinance', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ViewFinance));
        Gate::define('manageFinance', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ManageFinance));
        Gate::define('viewPurchasing', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ViewPurchasing));
        Gate::define('managePurchasing', fn (User $user): bool => $this->hasPermission($user, TeamPermission::ManagePurchasing));
    }

    private function hasPermission(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }
}
