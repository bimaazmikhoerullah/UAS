<?php

namespace App\Auth;

use App\Exceptions\Auth\InvalidTokenException;
use App\Services\Auth\KeycloakTokenValidator;
use App\Services\Auth\KeycloakUserResolver;
use Illuminate\Auth\GuardHelpers;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Guard;
use Illuminate\Contracts\Auth\UserProvider;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class KeycloakGuard implements Guard
{
    use GuardHelpers;

    public function __construct(
        UserProvider $provider,
        private readonly KeycloakTokenValidator $validator,
        private readonly KeycloakUserResolver $resolver,
        private readonly Request $request,
    ) {
        $this->provider = $provider;
    }

    public function user(): ?Authenticatable
    {
        if ($this->user !== null) {
            return $this->user;
        }

        $token = $this->request->bearerToken();

        if (! is_string($token) || $token === '') {
            $this->request->attributes->set('keycloak_auth_error', InvalidTokenException::missing()->reason);

            return null;
        }

        // Token lokal (Sanctum) diprioritaskan: dipakai oleh login email/password
        // dan pengujian. Jika cocok, kembalikan pemilik token tersebut.
        if ($tokenable = $this->resolveSanctumToken($token)) {
            return $this->user = $tokenable;
        }

        try {
            $claims = $this->validator->validate($token);

            return $this->user = $this->resolver->resolve($claims);
        } catch (InvalidTokenException $exception) {
            $this->request->attributes->set('keycloak_auth_error', $exception->reason);

            return null;
        }
    }

    /**
     * Validasi token akses lokal (Sanctum) dan kembalikan pemiliknya.
     */
    private function resolveSanctumToken(string $token): ?Authenticatable
    {
        $accessToken = PersonalAccessToken::findToken($token);

        if ($accessToken === null) {
            return null;
        }

        $tokenable = $accessToken->tokenable;

        if (! $tokenable instanceof Authenticatable) {
            return null;
        }

        return $tokenable->withAccessToken($accessToken);
    }

    /**
     * Batalkan autentikasi saat logout.
     * Invalidasi token Sanctum lalu logout user.
     */
    public function logout(): void
    {
        // Coba invalidate token Sanctum jika yang aktif saat ini adalah token Sanctum
        $token = $this->request->bearerToken();

        if ($token !== null) {
            $accessToken = PersonalAccessToken::findToken($token);

            if ($accessToken !== null) {
                $accessToken->delete();
            }
        }

        // Lakukan logout standar Laravel
        $this->user = null;
    }

    /**
     * KeycloakGuard tidak memakai credential username/password.
     *
     * @param  array<string, mixed>  $credentials
     */
    public function validate(array $credentials = []): bool
    {
        $token = $credentials['token'] ?? null;

        if (! is_string($token) || $token === '') {
            return false;
        }

        try {
            $this->user = $this->resolver->resolve($this->validator->validate($token));

            return true;
        } catch (InvalidTokenException) {
            return false;
        }
    }
}
