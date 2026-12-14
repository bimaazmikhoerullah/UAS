<?php

namespace Tests\Feature\Api;

use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DeveloperSessionAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_manager_can_list_and_create_keys_from_user_session()
    {
        $user = User::factory()->create();
        $this->actingAs($user, 'api');

        // Tanpa X-API-Key: factory user adalah owner tim pribadinya
        // (memiliki ManageSettings), jadi pengelolaan via sesi diizinkan.
        $this->postJson('/api/v1/developer/keys', [
            'name' => 'UI Session Key',
            'scopes' => ['developer.keys.read'],
        ])
            ->assertStatus(201)
            ->assertJsonStructure(['api_key'])
            ->assertJsonPath('data.name', 'UI Session Key');

        $this->getJson('/api/v1/developer/keys')
            ->assertStatus(200)
            ->assertJsonFragment(['name' => 'UI Session Key'])
            ->assertJsonMissing(['api_key' => 'anything']);
    }

    public function test_member_without_manage_settings_cannot_use_session_access()
    {
        $team = Team::factory()->create(['name' => 'Tim Developer']);
        $owner = User::factory()->create();
        $team->members()->attach($owner, [
            'role' => TeamRole::Owner->value,
            'status' => MembershipStatus::Active->value,
        ]);
        $owner->switchTeam($team);

        $member = User::factory()->create();
        $team->members()->attach($member, [
            'role' => TeamRole::Member->value,
            'status' => MembershipStatus::Active->value,
        ]);
        $member->switchTeam($team);

        $this->actingAs($member, 'api')
            ->getJson('/api/v1/developer/keys')
            ->assertStatus(401);
    }

    public function test_webhook_creation_via_manager_session_returns_secret_once()
    {
        $user = User::factory()->create();
        $this->actingAs($user, 'api');

        $this->postJson('/api/v1/developer/webhooks', [
            'url' => 'https://example.test/hook',
            'event' => 'stok.penjualan',
        ])
            ->assertStatus(201)
            ->assertJsonStructure(['secret'])
            ->assertJsonPath('data.event_type', 'stok.penjualan');

        $this->getJson('/api/v1/developer/webhooks')
            ->assertStatus(200)
            ->assertJsonFragment(['event_type' => 'stok.penjualan'])
            ->assertJsonMissing(['secret' => 'anything']);
    }
}
