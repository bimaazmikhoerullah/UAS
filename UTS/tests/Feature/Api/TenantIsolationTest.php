<?php

use App\Models\Product;
use App\Models\User;

function productForTeam(int $teamId, string $sku, int $stock = 10): Product
{
    return Product::create([
        'team_id' => $teamId,
        'sku' => $sku,
        'name' => ucfirst($sku),
        'harga' => 1000,
        'stock' => $stock,
        'minimum_stock' => 2,
    ]);
}

test('product list is isolated per workspace', function () {
    $userA = User::factory()->create();
    $userB = User::factory()->create();

    productForTeam($userA->current_team_id, 'TEAM-A-1');
    productForTeam($userB->current_team_id, 'TEAM-B-1');

    $this->actingAs($userA, 'api')
        ->getJson('/api/v1/produk')
        ->assertOk()
        ->assertJsonFragment(['sku' => 'TEAM-A-1'])
        ->assertJsonMissing(['sku' => 'TEAM-B-1']);
});

test('product detail from another workspace is not found', function () {
    $userA = User::factory()->create();
    $userB = User::factory()->create();

    productForTeam($userB->current_team_id, 'TEAM-B-SECRET');

    $this->actingAs($userA, 'api')
        ->getJson('/api/v1/produk/TEAM-B-SECRET')
        ->assertStatus(404);
});

test('user cannot select a workspace they do not belong to via header', function () {
    $userA = User::factory()->create();
    $userB = User::factory()->create();

    productForTeam($userB->current_team_id, 'TEAM-B-HEADER');

    $this->actingAs($userA, 'api')
        ->withHeader('X-Team-Id', (string) $userB->current_team_id)
        ->getJson('/api/v1/produk')
        ->assertStatus(403);
});

test('same sku can exist in different workspaces', function () {
    $userA = User::factory()->create();
    $userB = User::factory()->create();

    productForTeam($userB->current_team_id, 'SHARED-SKU', stock: 99);

    $this->actingAs($userA, 'api')
        ->postJson('/api/v1/produk', [
            'sku' => 'SHARED-SKU',
            'name' => 'Produk Milik A',
            'harga' => 5000,
            'stock' => 3,
        ])
        ->assertStatus(201)
        ->assertJsonFragment(['sku' => 'SHARED-SKU', 'stock' => 3]);

    expect(Product::withoutGlobalScope('team')->where('sku', 'SHARED-SKU')->count())->toBe(2);
});

test('transaction and report data are scoped to active workspace', function () {
    $userA = User::factory()->create();
    $userB = User::factory()->create();

    productForTeam($userA->current_team_id, 'SALE-A', stock: 10);
    productForTeam($userB->current_team_id, 'SALE-B', stock: 10);

    $this->actingAs($userA, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => 'SALE-A', 'quantity' => 2]],
            'payment_method' => 'qris',
        ])
        ->assertStatus(201);

    $this->actingAs($userA, 'api')
        ->getJson('/api/v1/transaksi')
        ->assertOk()
        ->assertJsonPath('total', 1);

    $this->actingAs($userB, 'api')
        ->getJson('/api/v1/transaksi')
        ->assertOk()
        ->assertJsonPath('total', 0);
});
