<?php

use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Models\Team;
use App\Models\TeamInvitation;
use App\Models\User;

function teamOwnerFor(Team $team): User
{
    $user = User::factory()->create();

    $team->members()->attach($user, [
        'role' => TeamRole::Owner->value,
        'status' => MembershipStatus::Active->value,
    ]);

    $user->switchTeam($team);

    return $user;
}

function teamMemberFor(Team $team, TeamRole $role): User
{
    $user = User::factory()->create();

    $team->members()->attach($user, [
        'role' => $role->value,
        'status' => MembershipStatus::Active->value,
    ]);

    $user->switchTeam($team);

    return $user;
}

test('user can switch to a workspace they belong to', function () {
    $team = Team::factory()->create(['name' => 'Cabang Baru']);
    $owner = teamOwnerFor($team);

    $this->actingAs($owner, 'api')
        ->postJson('/api/v1/auth/switch-team', ['team' => $team->slug])
        ->assertOk()
        ->assertJsonPath('data.slug', $team->slug)
        ->assertJsonPath('data.role', TeamRole::Owner->value);

    expect($owner->fresh()->current_team_id)->toBe($team->getKey());
});

test('user cannot switch to a workspace they do not belong to', function () {
    $owner = User::factory()->create();
    $otherTeam = Team::factory()->create();

    $this->actingAs($owner, 'api')
        ->postJson('/api/v1/auth/switch-team', ['team' => $otherTeam->slug])
        ->assertStatus(403);
});

test('workspace detail and member list are available to active members', function () {
    $team = Team::factory()->create(['name' => 'Workspace Detail']);
    $owner = teamOwnerFor($team);
    teamMemberFor($team, TeamRole::Cashier);

    $this->actingAs($owner, 'api')
        ->getJson('/api/v1/team')
        ->assertOk()
        ->assertJsonPath('data.name', 'Workspace Detail')
        ->assertJsonPath('data.members_count', 2)
        ->assertJsonPath('data.role', TeamRole::Owner->value);

    $this->actingAs($owner, 'api')
        ->getJson('/api/v1/team/members')
        ->assertOk()
        ->assertJsonStructure([
            'data' => [
                '*' => ['id', 'role', 'status', 'user' => ['id', 'name', 'email']],
            ],
        ]);
});

test('owner can update and remove a member', function () {
    $team = Team::factory()->create();
    $owner = teamOwnerFor($team);
    $member = teamMemberFor($team, TeamRole::Member);

    $this->actingAs($owner, 'api')
        ->patchJson('/api/v1/team/members/'.$member->getKey(), [
            'role' => TeamRole::Cashier->value,
        ])
        ->assertOk()
        ->assertJsonPath('data.role', TeamRole::Cashier->value);

    $this->actingAs($owner, 'api')
        ->deleteJson('/api/v1/team/members/'.$member->getKey())
        ->assertOk();

    expect($member->fresh()->belongsToTeam($team))->toBeFalse();
});

test('member cannot update or remove another member', function () {
    $team = Team::factory()->create();
    $owner = teamOwnerFor($team);
    $member = teamMemberFor($team, TeamRole::Member);
    $target = teamMemberFor($team, TeamRole::Member);

    $this->actingAs($member, 'api')
        ->patchJson('/api/v1/team/members/'.$target->getKey(), [
            'role' => TeamRole::Cashier->value,
        ])
        ->assertStatus(403);

    $this->actingAs($member, 'api')
        ->deleteJson('/api/v1/team/members/'.$target->getKey())
        ->assertStatus(403);

    expect($target->fresh()->belongsToTeam($team))->toBeTrue();
});

test('owner cannot remove the workspace owner', function () {
    $team = Team::factory()->create();
    $owner = teamOwnerFor($team);

    $this->actingAs($owner, 'api')
        ->deleteJson('/api/v1/team/members/'.$owner->getKey())
        ->assertStatus(403);

    expect($owner->fresh()->belongsToTeam($team))->toBeTrue();
});

test('owner can create list and cancel invitations', function () {
    $team = Team::factory()->create();
    $owner = teamOwnerFor($team);

    $created = $this->actingAs($owner, 'api')
        ->postJson('/api/v1/team/invitations', [
            'email' => 'invited@example.test',
            'role' => TeamRole::Cashier->value,
        ])
        ->assertStatus(201)
        ->assertJsonPath('data.email', 'invited@example.test')
        ->assertJsonPath('data.role', TeamRole::Cashier->value);

    $code = $created->json('data.code');

    $this->assertDatabaseHas('team_invitations', [
        'team_id' => $team->getKey(),
        'email' => 'invited@example.test',
        'role' => TeamRole::Cashier->value,
    ]);

    $this->actingAs($owner, 'api')
        ->getJson('/api/v1/team/invitations')
        ->assertOk()
        ->assertJsonFragment(['email' => 'invited@example.test']);

    $this->actingAs($owner, 'api')
        ->deleteJson('/api/v1/team/invitations/'.$code)
        ->assertOk();

    expect(TeamInvitation::where('code', $code)->exists())->toBeFalse();
});

test('member cannot create invitations', function () {
    $team = Team::factory()->create();
    teamOwnerFor($team);
    $member = teamMemberFor($team, TeamRole::Member);

    $this->actingAs($member, 'api')
        ->postJson('/api/v1/team/invitations', [
            'email' => 'nope@example.test',
            'role' => TeamRole::Cashier->value,
        ])
        ->assertStatus(403);
});

test('user can create a new workspace outlet via POST /team', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/team', ['name' => 'Warung Cabang Menteng'])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Warung Cabang Menteng')
        ->assertJsonPath('data.slug', 'warung-cabang-menteng')
        ->assertJsonPath('data.role', TeamRole::Owner->value);

    $this->assertDatabaseHas('teams', ['name' => 'Warung Cabang Menteng']);

    // Outlet baru langsung muncul di daftar workspace milik user.
    $this->actingAs($user, 'api')
        ->getJson('/api/v1/auth/teams')
        ->assertOk()
        ->assertJsonFragment(['name' => 'Warung Cabang Menteng']);
});

test('creating a workspace requires a name', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/team', [])
        ->assertStatus(422)
        ->assertHeader('Content-Type', 'application/problem+json');
});

test('creating a workspace with a reserved name is rejected', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/team', ['name' => 'admin'])
        ->assertStatus(422);
});

test('guests cannot create a workspace', function () {
    $this->postJson('/api/v1/team', ['name' => 'Warung Tamu'])
        ->assertStatus(401);
});
