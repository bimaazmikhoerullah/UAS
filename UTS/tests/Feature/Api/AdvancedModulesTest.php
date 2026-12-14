<?php

use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('it can manage employees and attendances', function () {
    $team = Team::factory()->create();
    $user = User::factory()->create();
    $team->members()->attach($user, ['role' => TeamRole::Admin->value, 'status' => MembershipStatus::Active->value]);
    $user->switchTeam($team);

    $response = $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson('/api/v1/employees', [
            'name' => 'Budi Kasir',
            'position' => 'Cashier',
            'salary' => 3500000,
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment(['name' => 'Budi Kasir']);

    $employeeId = $response->json('data.id');

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson("/api/v1/employees/{$employeeId}/attendances", [
            'date' => now()->toDateString(),
            'clock_in' => '08:00:00',
            'status' => 'present',
        ])
        ->assertStatus(201);
});

test('it can manage restaurant tables', function () {
    $team = Team::factory()->create();
    $user = User::factory()->create();
    $team->members()->attach($user, ['role' => TeamRole::Admin->value, 'status' => MembershipStatus::Active->value]);
    $user->switchTeam($team);

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson('/api/v1/restaurant/tables', [
            'table_number' => 'T-01',
            'capacity' => 4,
        ])
        ->assertStatus(201)
        ->assertJsonFragment(['table_number' => 'T-01']);
});

test('it can manage developer api keys and subscription', function () {
    $team = Team::factory()->create();
    $user = User::factory()->create();
    $team->members()->attach($user, ['role' => TeamRole::Admin->value, 'status' => MembershipStatus::Active->value]);
    $user->switchTeam($team);

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson('/api/v1/developer/keys', [
            'name' => 'Mobile POS App',
        ])
        ->assertStatus(201);

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->getJson('/api/v1/subscription')
        ->assertStatus(200)
        ->assertJsonFragment(['plan_name' => 'Enterprise Pro']);
});
