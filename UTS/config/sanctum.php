<?php

use Laravel\Sanctum\PersonalAccessToken;

return [
    'guard' => ['web'],
    'expiration' => null,
    'middleware' => [
        'auth:sanctum',
        'abilities' => [
            PersonalAccessToken::class,
        ],
    ],
];
