<?php

namespace App\Services\Auth;

use App\Exceptions\Auth\InvalidTokenException;
use App\Support\Keycloak\RsaJwk;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class KeycloakJwksProvider
{
    /**
     * @return array<int, array<string, mixed>>
     */
    public function keys(): array
    {
        $uri = (string) config('keycloak.jwks_uri');
        $ttl = max(60, (int) config('keycloak.jwks_cache_ttl', 3600));

        /** @var array<int, array<string, mixed>> $keys */
        $keys = Cache::remember(
            'keycloak:jwks:'.sha1($uri),
            now()->addSeconds($ttl),
            function () use ($uri): array {
                $response = Http::timeout(5)
                    ->acceptJson()
                    ->get($uri);

                if (! $response->successful()) {
                    throw InvalidTokenException::jwksUnavailable();
                }

                $keys = $response->json('keys');

                if (! is_array($keys) || $keys === []) {
                    throw InvalidTokenException::jwksUnavailable();
                }

                return array_values(array_filter(
                    $keys,
                    fn ($key): bool => is_array($key)
                        && ($key['kty'] ?? null) === 'RSA'
                        && in_array($key['use'] ?? 'sig', ['sig'], true),
                ));
            },
        );

        return $keys;
    }

    public function publicKey(?string $kid): string
    {
        $keys = $this->keys();

        if ($kid !== null) {
            $keys = array_values(array_filter(
                $keys,
                fn (array $key): bool => ($key['kid'] ?? null) === $kid,
            ));
        }

        if ($keys === []) {
            throw InvalidTokenException::unknownKey();
        }

        return RsaJwk::toPem($keys[0]);
    }
}
