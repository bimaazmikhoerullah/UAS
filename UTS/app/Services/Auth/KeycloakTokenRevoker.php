<?php

namespace App\Services\Auth;

use Illuminate\Support\Facades\Http;
use Throwable;

class KeycloakTokenRevoker
{
    /**
     * Cabut access token di Keycloak. Bersifat best-effort karena
     * access token tetap akan kedaluwarsa sesuai masa berlaku.
     */
    public function revoke(string $token): bool
    {
        $url = config('keycloak.revocation_url');

        if (! is_string($url) || $url === '') {
            return false;
        }

        try {
            $response = Http::asForm()
                ->timeout(5)
                ->post($url, [
                    'client_id' => (string) config('keycloak.client_id'),
                    'token' => $token,
                    'token_type_hint' => 'access_token',
                ]);

            return $response->successful();
        } catch (Throwable) {
            return false;
        }
    }
}
