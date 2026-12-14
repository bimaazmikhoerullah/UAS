<?php

use App\Models\AuditLog;
use App\Models\User;

test('product mutation writes an audit log scoped to the workspace', function () {
    $owner = User::factory()->create();
    $teamId = $owner->current_team_id;

    $this->actingAs($owner, 'api')
        ->postJson('/api/v1/produk', [
            'sku' => 'AUDIT-1',
            'name' => 'Produk Audit',
            'harga' => 1500,
            'stock' => 4,
        ])
        ->assertStatus(201);

    $this->assertDatabaseHas('audit_logs', [
        'team_id' => $teamId,
        'user_id' => $owner->getKey(),
        'action' => 'product.created',
    ]);

    $this->actingAs($owner, 'api')
        ->getJson('/api/v1/audit-logs')
        ->assertOk()
        ->assertJsonFragment(['action' => 'product.created'])
        ->assertJsonStructure([
            'data' => [
                '*' => [
                    'id',
                    'action',
                    'subject_type',
                    'subject_id',
                    'old_values',
                    'new_values',
                    'user',
                    'created_at',
                ],
            ],
            'links',
            'meta',
        ]);
});

test('audit logs are not visible across workspaces', function () {
    $userA = User::factory()->create();
    $userB = User::factory()->create();

    $this->actingAs($userA, 'api')
        ->postJson('/api/v1/produk', [
            'sku' => 'AUDIT-ISOLATED',
            'name' => 'Produk Audit A',
            'harga' => 1500,
            'stock' => 4,
        ])
        ->assertStatus(201);

    expect(AuditLog::where('team_id', $userA->current_team_id)->count())->toBe(1);

    $this->actingAs($userB, 'api')
        ->getJson('/api/v1/audit-logs')
        ->assertOk()
        ->assertJsonPath('meta.total', 0);
});

test('audit log index can be filtered by action', function () {
    $owner = User::factory()->create();

    $this->actingAs($owner, 'api')
        ->postJson('/api/v1/produk', [
            'sku' => 'AUDIT-FILTER-1',
            'name' => 'Produk Filter 1',
            'harga' => 1000,
            'stock' => 1,
        ])
        ->assertStatus(201);

    $this->actingAs($owner, 'api')
        ->postJson('/api/v1/produk/AUDIT-FILTER-1/penyesuaian-stok', [
            'quantity' => 2,
            'alasan' => 'restok',
        ])
        ->assertOk();

    $this->actingAs($owner, 'api')
        ->getJson('/api/v1/audit-logs?action=inventory.adjusted')
        ->assertOk()
        ->assertJsonFragment(['action' => 'inventory.adjusted'])
        ->assertJsonMissing(['action' => 'product.created']);
});
