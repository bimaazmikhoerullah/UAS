<?php

use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function appDataActor(): array
{
    $team = Team::factory()->create();
    $user = User::factory()->create();
    $team->members()->attach($user, [
        'role' => TeamRole::Admin->value,
        'status' => MembershipStatus::Active->value,
    ]);
    $user->switchTeam($team);

    return [$user, $team];
}

test('it stores and reads frontend workspace data from the database', function () {
    [$user, $team] = appDataActor();

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->putJson('/api/v1/app-data', [
            'data' => [
                'settings' => ['outletName' => 'Warung Uji', 'autoPrint' => false],
                'products' => [['id' => 'prd-1', 'name' => 'Kopi']],
            ],
        ])
        ->assertOk()
        ->assertJsonFragment(['status' => 'sukses']);

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->getJson('/api/v1/app-data')
        ->assertOk()
        ->assertJsonPath('data.settings.outletName', 'Warung Uji')
        ->assertJsonPath('data.settings.autoPrint', false)
        ->assertJsonPath('data.products.0.name', 'Kopi');

    $this->assertDatabaseHas('company_settings', [
        'team_id' => $team->id,
        'key' => 'app:workspace',
    ]);
});

test('it stores workspace data under a namespace that does not overwrite reserved keys', function () {
    [$user, $team] = appDataActor();

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->putJson('/api/v1/app-data', [
            'data' => ['cashier_pin_hash' => 'raw-pin-should-not-be-stored'],
        ])
        ->assertOk();

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->getJson('/api/v1/app-data')
        ->assertOk()
        ->assertJsonPath('data.cashier_pin_hash', 'raw-pin-should-not-be-stored');

    // Reserved key tersimpan di bawah namespace app:, bukan menimpa cashier_pin_hash.
    $this->assertDatabaseMissing('company_settings', [
        'team_id' => $team->id,
        'key' => 'cashier_pin_hash',
        'value' => 'raw-pin-should-not-be-stored',
    ]);
});

test('it isolates workspace data between teams', function () {
    [$user, $team] = appDataActor();

    $otherTeam = Team::factory()->create();
    $otherTeam->members()->attach($user, [
        'role' => TeamRole::Admin->value,
        'status' => MembershipStatus::Active->value,
    ]);

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->putJson('/api/v1/app-data', ['data' => ['settings' => ['outletName' => 'Tim Satu']]])
        ->assertOk();

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $otherTeam->id)
        ->getJson('/api/v1/app-data')
        ->assertOk()
        ->assertJsonPath('data', []);
});
