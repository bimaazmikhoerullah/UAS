<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'keycloak' => [
        'base_url' => env('KEYCLOAK_BASE_URL', 'http://localhost:8180'),
        'realm' => env('KEYCLOAK_REALM', 'warung'),
        'client_id' => env('KEYCLOAK_CLIENT_ID', 'warung-app'),
        'issuer' => env('KEYCLOAK_ISSUER', 'http://localhost:8180/realms/warung'),
        /*
         * Kredensial admin hanya dipakai di server untuk registrasi, reset sandi,
         * dan verifikasi email. Jangan pernah dikirim ke browser.
         */
        'admin_base_url' => env('KEYCLOAK_ADMIN_BASE_URL', 'http://keycloak:8080'),
        'admin_user' => env('KEYCLOAK_ADMIN_USER', env('KEYCLOAK_PERMANENT_ADMIN', 'admin')),
        'admin_password' => env('KEYCLOAK_ADMIN_PASSWORD', env('KEYCLOAK_PERMANENT_ADMIN_PASSWORD', 'admin')),
        'admin_client_id' => env('KEYCLOAK_ADMIN_CLIENT_ID', 'admin-cli'),
    ],

];
