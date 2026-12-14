<?php

use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Models\Product;
use App\Models\Team;
use App\Models\User;

function memberWithRole(Team $team, TeamRole $role): User
{
    $user = User::factory()->create();

    $team->members()->attach($user, [
        'role' => $role->value,
        'status' => MembershipStatus::Active->value,
    ]);

    $user->switchTeam($team);

    return $user;
}

function productInTeam(Team $team, string $sku, int $stock = 20): Product
{
    return Product::create([
        'team_id' => $team->getKey(),
        'sku' => $sku,
        'name' => ucfirst($sku),
        'harga' => 1000,
        'stock' => $stock,
        'minimum_stock' => 2,
    ]);
}

test('owner has full product access', function () {
    $team = Team::factory()->create();
    $owner = memberWithRole($team, TeamRole::Owner);

    $this->actingAs($owner, 'api')
        ->postJson('/api/v1/produk', [
            'sku' => 'ROLE-OWNER',
            'name' => 'Produk Owner',
            'harga' => 2000,
            'stock' => 5,
        ])
        ->assertStatus(201);
});

test('member can view products but cannot create them', function () {
    $team = Team::factory()->create();
    $member = memberWithRole($team, TeamRole::Member);

    $this->actingAs($member, 'api')
        ->getJson('/api/v1/produk')
        ->assertOk();

    $this->actingAs($member, 'api')
        ->postJson('/api/v1/produk', [
            'sku' => 'ROLE-MEMBER',
            'name' => 'Produk Member',
            'harga' => 2000,
            'stock' => 5,
        ])
        ->assertStatus(403)
        ->assertHeader('Content-Type', 'application/problem+json');
});

test('cashier can create sales but cannot manage catalog', function () {
    $team = Team::factory()->create();
    $cashier = memberWithRole($team, TeamRole::Cashier);

    productInTeam($team, 'ROLE-CASHIER');

    $this->actingAs($cashier, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => 'ROLE-CASHIER', 'quantity' => 2]],
            'payment_method' => 'qris',
        ])
        ->assertStatus(201);

    $this->actingAs($cashier, 'api')
        ->postJson('/api/v1/produk', [
            'sku' => 'ROLE-CASHIER-NEW',
            'name' => 'Produk Cashier',
            'harga' => 2000,
            'stock' => 5,
        ])
        ->assertStatus(403);
});

test('auditor can view audit logs but cannot mutate data', function () {
    $team = Team::factory()->create();
    $auditor = memberWithRole($team, TeamRole::Auditor);

    $this->actingAs($auditor, 'api')
        ->getJson('/api/v1/audit-logs')
        ->assertOk();

    $this->actingAs($auditor, 'api')
        ->postJson('/api/v1/produk', [
            'sku' => 'ROLE-AUDITOR',
            'name' => 'Produk Auditor',
            'harga' => 2000,
            'stock' => 5,
        ])
        ->assertStatus(403);
});

test('member cannot view audit logs', function () {
    $team = Team::factory()->create();
    $member = memberWithRole($team, TeamRole::Member);

    $this->actingAs($member, 'api')
        ->getJson('/api/v1/audit-logs')
        ->assertStatus(403);
});

test('suspended membership loses workspace access', function () {
    $team = Team::factory()->create();
    $member = User::factory()->create();

    $team->members()->attach($member, [
        'role' => TeamRole::Admin->value,
        'status' => MembershipStatus::Suspended->value,
    ]);

    $member->forceFill(['current_team_id' => $team->getKey()])->save();

    $this->actingAs($member, 'api')
        ->withHeader('X-Team-Id', (string) $team->getKey())
        ->getJson('/api/v1/produk')
        ->assertStatus(403);
});
