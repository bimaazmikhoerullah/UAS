<?php

use App\Models\User;

test('api throttles requests per authenticated principal', function () {
    config(['keycloak.api_rate_limit' => 1]);

    $user = User::factory()->create();

    $this->actingAs($user, 'api')
        ->getJson('/api/v1/auth/teams')
        ->assertOk();

    $this->actingAs($user, 'api')
        ->getJson('/api/v1/auth/teams')
        ->assertStatus(429)
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonFragment([
            'title' => 'Too Many Requests',
            'status' => 429,
        ]);
});

test('rate limit is tracked separately for each user', function () {
    config(['keycloak.api_rate_limit' => 1]);

    $userA = User::factory()->create();
    $userB = User::factory()->create();

    $this->actingAs($userA, 'api')
        ->getJson('/api/v1/auth/teams')
        ->assertOk();

    $this->actingAs($userB, 'api')
        ->getJson('/api/v1/auth/teams')
        ->assertOk();
});
