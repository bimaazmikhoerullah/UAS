<?php

use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;

function posCheckoutUser(): User
{
    return User::factory()->create();
}

function posCheckoutProduct(int $teamId, string $sku, int $stock, int $price): Product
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

function posCheckoutWarehouse(int $teamId): int
{
    return (int) DB::table('warehouses')->insertGetId([
        'team_id' => $teamId,
        'name' => 'Gudang POS',
        'created_at' => now(),
        'updated_at' => now(),
    ]);
}

function posCheckoutOutlet(int $teamId, int $minimum, string $type): int
{
    return (int) DB::table('outlets')->insertGetId([
        'team_id' => $teamId,
        'name' => 'Outlet POS',
        'is_active' => true,
        'min_order_amount' => $minimum,
        'min_order_type' => $type,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
}

test('POS checkout rejects a subtotal below the outlet minimum with structured 422', function () {
    $user = posCheckoutUser();
    $teamId = $user->current_team_id;

    posCheckoutWarehouse($teamId);
    posCheckoutOutlet($teamId, 5000, 'subtotal');
    $product = posCheckoutProduct($teamId, 'POS-MIN-SUB', 10, 2000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/pos/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 2]],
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

test('POS checkout rejects a quantity below the outlet minimum and allows the boundary value', function () {
    $user = posCheckoutUser();
    $teamId = $user->current_team_id;

    posCheckoutWarehouse($teamId);
    posCheckoutOutlet($teamId, 3, 'quantity');
    $product = posCheckoutProduct($teamId, 'POS-MIN-QTY', 10, 1000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/pos/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 2]],
        ])
        ->assertUnprocessable()
        ->assertJsonPath('minimum', 3)
        ->assertJsonPath('actual', 2)
        ->assertJsonPath('shortfall', 1);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/pos/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 3]],
        ])
        ->assertOk()
        ->assertJsonPath('total_price', 3000);

    expect((int) $product->fresh()->stock)->toBe(7);

    $this->assertDatabaseCount('inventory_movements', 1)
        ->assertDatabaseHas('inventory_movements', [
            'product_id' => $product->id,
            'movement_type' => 'out',
            'reference_type' => 'sale',
            'quantity_change' => -3,
            'quantity_after' => 7,
        ]);
});

test('POS checkout replays the original response for a repeated idempotency key', function () {
    $user = posCheckoutUser();
    $teamId = $user->current_team_id;

    posCheckoutWarehouse($teamId);
    $product = posCheckoutProduct($teamId, 'POS-IDEM', 10, 1500);

    $payload = ['items' => [['sku' => $product->sku, 'quantity' => 2]]];

    $first = $this->actingAs($user, 'api')
        ->withHeader('Idempotency-Key', 'pos-key-1')
        ->postJson('/api/v1/pos/transaksi', $payload)
        ->assertOk();

    $this->actingAs($user, 'api')
        ->withHeader('Idempotency-Key', 'pos-key-1')
        ->postJson('/api/v1/pos/transaksi', $payload)
        ->assertOk()
        ->assertHeader('Idempotent-Replay', 'true')
        ->assertJsonPath('transaction_id', $first->json('transaction_id'))
        ->assertJsonPath('total_price', 3000);

    expect((int) $product->fresh()->stock)->toBe(8);

    $this->assertDatabaseCount('sales_transactions', 1)
        ->assertDatabaseCount('inventory_movements', 1)
        ->assertDatabaseHas('sales_transactions', [
            'team_id' => $teamId,
            'idempotency_key' => 'pos-key-1',
        ]);
});

test('POS checkout ignores the minimum order configured by another workspace', function () {
    $user = posCheckoutUser();
    $otherUser = posCheckoutUser();

    posCheckoutWarehouse($otherUser->current_team_id);
    posCheckoutOutlet($otherUser->current_team_id, 999999, 'subtotal');
    $product = posCheckoutProduct($user->current_team_id, 'POS-TENANT', 10, 1500);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/pos/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 1]],
        ])
        ->assertOk()
        ->assertJsonPath('total_price', 1500);

    expect((int) $product->fresh()->stock)->toBe(9);
});

test('POST /transaksi records qris payment with member discount and tax', function () {
    $user = posCheckoutUser();
    $teamId = $user->current_team_id;

    posCheckoutWarehouse($teamId);
    $product = posCheckoutProduct($teamId, 'POS-QRIS-TAX', 10, 10000);

    // Subtotal 20000, diskon member 10% = 2000, PPN 11% dari 18000 = 1980, total 19980.
    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 2]],
            'payment_method' => 'qris',
            'member_discount' => true,
            'apply_tax' => true,
        ])
        ->assertCreated()
        ->assertJsonPath('subtotal', 20000)
        ->assertJsonPath('total_price', 19980)
        ->assertJsonPath('transaction.payment_method', 'qris')
        ->assertJsonPath('transaction.discount', 2000)
        ->assertJsonPath('transaction.tax_amount', 1980)
        ->assertJsonPath('transaction.change_amount', 0);

    $this->assertDatabaseHas('sales_transactions', [
        'team_id' => $teamId,
        'payment_method' => 'qris',
        'discount' => 2000,
        'tax_amount' => 1980,
        'total_price' => 19980,
    ]);

    expect((int) $product->fresh()->stock)->toBe(8);
});

test('POST /transaksi accepts edc and kasbon payment methods', function () {
    $user = posCheckoutUser();
    $teamId = $user->current_team_id;

    posCheckoutWarehouse($teamId);
    $product = posCheckoutProduct($teamId, 'POS-EDC-KASBON', 10, 5000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 1]],
            'payment_method' => 'edc',
        ])
        ->assertCreated()
        ->assertJsonPath('transaction.payment_method', 'edc')
        ->assertJsonPath('total_price', 5000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 1]],
            'payment_method' => 'kasbon',
        ])
        ->assertCreated()
        ->assertJsonPath('transaction.payment_method', 'kasbon')
        ->assertJsonPath('total_price', 5000);

    expect((int) $product->fresh()->stock)->toBe(8);
});

test('POST /transaksi uses an explicit discount_amount over the flat member discount', function () {
    $user = posCheckoutUser();
    $teamId = $user->current_team_id;

    posCheckoutWarehouse($teamId);
    $product = posCheckoutProduct($teamId, 'POS-DISC-EXPLICIT', 10, 10000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 2]],
            'payment_method' => 'cash',
            'cash_received' => 20000,
            'member_discount' => true,
            'discount_amount' => 1500,
        ])
        ->assertCreated()
        ->assertJsonPath('transaction.discount', 1500)
        ->assertJsonPath('total_price', 18500)
        ->assertJsonPath('transaction.change_amount', 1500);
});

test('POST /transaksi rejects a discount_amount greater than the subtotal', function () {
    $user = posCheckoutUser();
    $teamId = $user->current_team_id;

    posCheckoutWarehouse($teamId);
    $product = posCheckoutProduct($teamId, 'POS-DISC-OVER', 10, 10000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 1]],
            'payment_method' => 'cash',
            'cash_received' => 50000,
            'discount_amount' => 15000,
        ])
        ->assertUnprocessable()
        ->assertHeader('Content-Type', 'application/problem+json');

    expect((int) $product->fresh()->stock)->toBe(10);

    $this->assertDatabaseCount('sales_transactions', 0);
});

test('POST /transaksi rejects insufficient cash with a structured 422', function () {
    $user = posCheckoutUser();
    $teamId = $user->current_team_id;

    posCheckoutWarehouse($teamId);
    $product = posCheckoutProduct($teamId, 'POS-CASH-SHORT', 10, 10000);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/transaksi', [
            'items' => [['sku' => $product->sku, 'quantity' => 1]],
            'payment_method' => 'cash',
            'cash_received' => 5000,
        ])
        ->assertUnprocessable()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('detail', 'UANG_TIDAK_CUKUP: diterima Rp5000, total Rp10000');

    expect((int) $product->fresh()->stock)->toBe(10);

    $this->assertDatabaseCount('sales_transactions', 0);
});
