<?php

namespace App\Http\Middleware;

use App\Enums\TeamPermission;
use App\Models\ApiKey;
use App\Services\Tenancy\TeamContext;
use Closure;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Symfony\Component\HttpFoundation\Response;

class EnsureApiKey
{
    private const DEFAULT_RATE_LIMIT_ATTEMPTS = 60;

    private const RATE_LIMIT_DECAY_SECONDS = 60;

    /**
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$scopes): Response
    {
        $plainTextKey = $request->header('X-API-Key');

        if (! is_string($plainTextKey) || trim($plainTextKey) === '') {
            if ($this->isBootstrapKeyCreation($request)) {
                return $next($request);
            }

            // Pengelolaan dari UI admin: user terautentikasi dengan izin
            // ManageSettings pada workspace aktif boleh tanpa API key.
            // Akses mesin tetap wajib API key berscope sesuai endpoint.
            if ($this->hasSessionManagementAccess($request)) {
                $request->attributes->set('api_key', null);

                return $next($request);
            }

            throw new AuthenticationException('Header X-API-Key wajib diisi.');
        }

        $apiKey = ApiKey::findByPlainTextKey($plainTextKey);

        if ($apiKey === null || $apiKey->isRevoked() || ! $apiKey->is_active) {
            throw new AuthenticationException('API key tidak valid.');
        }

        $teamId = app(TeamContext::class)->id();

        if ($teamId !== null && (int) $apiKey->team_id !== $teamId) {
            throw new AuthenticationException('API key tidak valid untuk workspace ini.');
        }

        foreach ($scopes as $scope) {
            if (! $apiKey->hasScope($scope)) {
                throw new AuthorizationException('API key tidak memiliki scope yang dibutuhkan.');
            }
        }

        if (! $this->withinRateLimit($apiKey)) {
            throw new ThrottleRequestsException('Terlalu banyak request menggunakan API key ini.');
        }

        $apiKey->markUsed();
        $request->attributes->set('api_key', $apiKey);

        return $next($request);
    }

    private function hasSessionManagementAccess(Request $request): bool
    {
        $user = $request->user();
        $team = app(TeamContext::class)->team();

        return $user !== null
            && $team !== null
            && $user->hasTeamPermission($team, TeamPermission::ManageSettings);
    }

    private function isBootstrapKeyCreation(Request $request): bool
    {
        if ($request->route()?->getActionMethod() !== 'storeKey') {
            return false;
        }

        $teamId = app(TeamContext::class)->id();

        return $teamId !== null && ! ApiKey::query()->where('team_id', $teamId)->exists();
    }

    private function withinRateLimit(ApiKey $apiKey): bool
    {
        $maxAttempts = max(1, (int) config('developer.api_key_rate_limit', self::DEFAULT_RATE_LIMIT_ATTEMPTS));

        return RateLimiter::attempt(
            'api-key:'.$apiKey->getKey(),
            $maxAttempts,
            fn (): bool => true,
            self::RATE_LIMIT_DECAY_SECONDS,
        );
    }
}
