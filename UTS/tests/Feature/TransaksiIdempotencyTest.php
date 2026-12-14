<?php

use App\Models\Product;
use App\Models\SaleTransaction;
use App\Models\User;
use Illuminate\Support\Facades\DB;

function idemCheckoutUser(): User
{
    return User::factory()->create();
}

function idemCheckoutProduct(int $teamId, string $sku, int $stock, int $price): Product
{
    return Product::create([
        'team_id' => $teamId,
        'sku' => $sku,
        'name' => ucfirst($sku),
        'harga' => $price,
        'stock' => $stock,
        'minimum_stock' => 1,
    ]);
}

function idemCheckoutWarehouse(int $teamId): int
{
    return (int) DB::table('warehouses')->insertGetId([
        'team_id' => $teamId,
        'name' => 'Gudang Transaksi',
        'created_at' => now(),
        'updated_at' => now(),
    ]);
}

function idemCheckoutOutlet(int $teamId, int $minimum, string $type): int
{
    return (int) DB::table('outlets')->insertGetId([
        'team_id' => $teamId,
        'name' => 'Outlet Transaksi',
        'is_active' => true,
        'min_order_amount' => $minimum,
        'min_order_type' => $type,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
}

test('transaksi replays the original response for a repeated Idempotency-Key header', function () {
    $user = idemCheckoutUser();
    $teamId = $user->current_team_id;

    idemCheckoutWarehouse($teamId);
    $product = idemCheckoutProduct($teamId, 'IDEM-HEADER', 10, 2000);

    $payload = [
        'items' => [['sku' => $product->sku, 'quantity' => 2]],
        'payment_method' => 'cash',
        'cash_received' => 5000,
    ];

    $first = $this->actingAs($user, 'api')
        ->withHeader('Idempotency-Key', 'header-key-1')
        ->postJson('/api/v1/transaksi', $payload)
        ->assertCreated();

    $transactionId = $first->json('transaction.transaction_id');

    expect((int) $product->fresh()->stock)->toBe(8);

    $this->actingAs($user, 'api')
        ->withHeader('Idempotency-Key', 'header-key-1')
        ->postJson('/api/v1/transaksi', $payload)
        ->assertCreated()
        ->assertHeader('Idempotent-Replay', 'true')
        ->assertJsonPath('transaction.transaction_id', $transactionId)
        ->assertJsonPath('total_price', 4000);

    expect((int) $product->fresh()->stock)->toBe(8);

    $this->assertDatabaseCount('sales_transactions', 1)
        ->assertDatabaseCount('inventory_movements', 1)
        ->assertDatabaseHas('sales_transactions', [
            'team_id' => $teamId,
            'idempotency_key' => 'header-key-1',
        ]);
});

test('transaksi replays from an idempotency_key body field even when the payload changes', function () {
    $user = idemCheckoutUser();
    $teamId = $user->current_team_id;

    idemCheckoutWarehouse($teamId);
    $product = idemCheckoutProduct($teamId, 'IDEM-BODY', 20, 1000);

    $first = $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 2]],
            'payment_method' => 'cash',
            'cash_received' => 3000,
            'idempotency_key' => 'body-key-1',
        ])
        ->assertCreated();

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 5]],
            'payment_method' => 'cash',
            'cash_received' => 10000,
            'idempotency_key' => 'body-key-1',
        ])
        ->assertCreated()
        ->assertJsonPath('transaction.transaction_id', $first->json('transaction.transaction_id'))
        ->assertJsonPath('items.0.quantity', 2);

    expect((int) $product->fresh()->stock)->toBe(18);

    $this->assertDatabaseCount('sales_transactions', 1)
        ->assertDatabaseCount('inventory_movements', 1);
});

test('the same idempotency key can be used in different workspaces', function () {
    $userA = idemCheckoutUser();
    $userB = idemCheckoutUser();

    $productA = idemCheckoutProduct($userA->current_team_id, 'IDEM-TENANT-A', 10, 1000);
    $productB = idemCheckoutProduct($userB->current_team_id, 'IDEM-TENANT-B', 10, 1000);

    $this->actingAs($userA, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $productA->sku, 'quantity' => 1]],
            'payment_method' => 'qris',
            'idempotency_key' => 'shared-key',
        ])
        ->assertCreated();

    $this->actingAs($userB, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $productB->sku, 'quantity' => 1]],
            'payment_method' => 'qris',
            'idempotency_key' => 'shared-key',
        ])
        ->assertCreated();

    expect(SaleTransaction::withoutGlobalScope('team')->where('idempotency_key', 'shared-key')->count())->toBe(2);

    $this->assertDatabaseCount('sales_transactions', 2)
        ->assertDatabaseHas('sales_transactions', [
            'team_id' => $userA->current_team_id,
            'idempotency_key' => 'shared-key',
        ])
        ->assertDatabaseHas('sales_transactions', [
            'team_id' => $userB->current_team_id,
            'idempotency_key' => 'shared-key',
        ]);
});

test('transaksi rejects a subtotal below the active outlet minimum with structured 422', function () {
    $user = idemCheckoutUser();
    $teamId = $user->current_team_id;

    idemCheckoutWarehouse($teamId);
    idemCheckoutOutlet($teamId, 5000, 'subtotal');
    $product = idemCheckoutProduct($teamId, 'IDEM-MIN-SUB', 10, 2000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 2]],
            'payment_method' => 'cash',
            'cash_received' => 5000,
        ])
        ->assertUnprocessable()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('minimum', 5000)
        ->assertJsonPath('actual', 4000)
        ->assertJsonPath('shortfall', 1000);

    expect((int) $product->fresh()->stock)->toBe(10);

    $this->assertDatabaseCount('sales_transactions', 0)
        ->assertDatabaseCount('inventory_movements', 0);
});

test('transaksi rejects a quantity below the active outlet minimum with structured 422', function () {
    $user = idemCheckoutUser();
    $teamId = $user->current_team_id;

    idemCheckoutWarehouse($teamId);
    idemCheckoutOutlet($teamId, 4, 'quantity');
    $product = idemCheckoutProduct($teamId, 'IDEM-MIN-QTY', 10, 1000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 3]],
            'payment_method' => 'qris',
        ])
        ->assertUnprocessable()
        ->assertJsonPath('minimum', 4)
        ->assertJsonPath('actual', 3)
        ->assertJsonPath('shortfall', 1);

    expect((int) $product->fresh()->stock)->toBe(10);

    $this->assertDatabaseCount('sales_transactions', 0);
});

test('transaksi without an idempotency key keeps creating separate transactions', function () {
    $user = idemCheckoutUser();
    $teamId = $user->current_team_id;

    idemCheckoutWarehouse($teamId);
    $product = idemCheckoutProduct($teamId, 'IDEM-NO-KEY', 10, 1000);

    $payload = [
        'items' => [['sku' => $product->sku, 'quantity' => 1]],
        'payment_method' => 'qris',
    ];

    $this->actingAs($user, 'api')->postJson('/api/v1/transaksi', $payload)->assertCreated();
    $this->actingAs($user, 'api')->postJson('/api/v1/transaksi', $payload)->assertCreated();

    expect((int) $product->fresh()->stock)->toBe(8)
        ->and(SaleTransaction::count())->toBe(2);
});
