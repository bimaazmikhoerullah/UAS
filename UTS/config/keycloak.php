<?php

$issuer = env('KEYCLOAK_ISSUER', rtrim((string) env('KEYCLOAK_BASE_URL', 'http://localhost:8180'), '/').'/realms/'.env('KEYCLOAK_REALM', 'warung'));

return [

    /*
    |--------------------------------------------------------------------------
    | Keycloak / OIDC
    |--------------------------------------------------------------------------
    |
    | Konfigurasi ini dipakai untuk memvalidasi access token Bearer yang
    | diterbitkan oleh Keycloak. API tidak menyimpan password pengguna;
    | identitas dan siklus hidup token dikelola oleh Keycloak.
    |
    */

    'enabled' => (bool) env('KEYCLOAK_ENABLED', true),

    'base_url' => rtrim((string) env('KEYCLOAK_BASE_URL', 'http://localhost:8180'), '/'),

    'realm' => env('KEYCLOAK_REALM', 'warung'),

    'client_id' => env('KEYCLOAK_CLIENT_ID', 'warung-app'),

    'issuer' => $issuer,

    /*
    | Audience opsional. Access token client publik Keycloak biasanya memakai
    | "aud" = "account" dan "azp" = client id. Validator menerima salah satu:
    | azp == client_id, aud berisi client_id, atau aud berisi audience ini.
    */
    'audience' => env('KEYCLOAK_AUDIENCE'),

    'jwks_uri' => env('KEYCLOAK_JWKS_URI', 'http://keycloak:8080/realms/warung/protocol/openid-connect/certs'),

    'jwks_cache_ttl' => (int) env('KEYCLOAK_JWKS_CACHE_TTL', 3600),

    'leeway' => (int) env('KEYCLOAK_LEEWAY', 30),

    /*
    | Jika true, user Keycloak yang belum ada di database lokal akan dibuat
    | otomatis beserta personal team-nya. Untuk produksi bisa dimatikan agar
    | user harus diundang lebih dulu.
    */
    'auto_provision' => (bool) env('KEYCLOAK_AUTO_PROVISION', true),

    'default_team_name' => env('KEYCLOAK_DEFAULT_TEAM_NAME', 'Warung Default'),

    /*
    | Rate limit API per menit, per user (fallback ke IP).
    */
    'api_rate_limit' => (int) env('API_RATE_LIMIT', 120),

    'logout_url' => env('KEYCLOAK_LOGOUT_URL', $issuer.'/protocol/openid-connect/logout'),

    'revocation_url' => env('KEYCLOAK_REVOCATION_URL', $issuer.'/protocol/openid-connect/revoke'),

];
