<?php

namespace Tests\Feature\Api;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\SaleTransaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class OrderStatusApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user, 'api');
    }

    private function makeProduct(string $sku = 'ORD-STAT-1'): Product
    {
        return Product::create([
            'team_id' => $this->user->current_team_id,
            'sku' => $sku,
            'name' => 'Produk Status',
            'harga' => 10000,
            'stock' => 10,
            'minimum_stock' => 1,
        ]);
    }

    private function makeSale(string $fulfillmentStatus = 'new'): SaleTransaction
    {
        $product = $this->makeProduct('ORD-STAT-'.Str::upper(Str::random(4)));

        $sale = SaleTransaction::create([
            'team_id' => $this->user->current_team_id,
            'transaction_id' => (string) Str::uuid(),
            'total_price' => 20000,
            'payment_method' => 'cash',
            'payment_amount' => 20000,
            'change_amount' => 0,
            'discount' => 0,
            'tax_amount' => 0,
            'fulfillment_status' => $fulfillmentStatus,
        ]);

        OrderItem::create([
            'team_id' => $this->user->current_team_id,
            'sale_transaction_id' => $sale->id,
            'product_id' => $product->id,
            'name' => $product->name,
            'quantity' => 2,
            'price' => 10000,
            'subtotal' => 20000,
        ]);

        return $sale;
    }

    public function test_fulfillment_status_transitions_follow_the_allowed_flow()
    {
        $sale = $this->makeSale('new');

        $this->patchJson('/api/v1/orders/'.$sale->transaction_id.'/status', ['status' => 'preparing'])
            ->assertStatus(200)
            ->assertJsonPath('fulfillment_status', 'preparing');

        $this->patchJson('/api/v1/orders/'.$sale->transaction_id.'/status', ['status' => 'ready'])
            ->assertStatus(200)
            ->assertJsonPath('fulfillment_status', 'ready');

        $this->patchJson('/api/v1/orders/'.$sale->transaction_id.'/status', ['status' => 'completed'])
            ->assertStatus(200)
            ->assertJsonPath('fulfillment_status', 'completed');

        $this->assertDatabaseHas('sales_transactions', [
            'id' => $sale->id,
            'fulfillment_status' => 'completed',
        ]);
    }

    public function test_skipping_states_and_leaving_terminal_states_are_rejected()
    {
        $sale = $this->makeSale('new');

        $this->patchJson('/api/v1/orders/'.$sale->transaction_id.'/status', ['status' => 'completed'])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');

        $completed = $this->makeSale('completed');
        $this->patchJson('/api/v1/orders/'.$completed->transaction_id.'/status', ['status' => 'preparing'])
            ->assertStatus(422);
    }

    public function test_checklist_can_be_updated_by_item_id()
    {
        $sale = $this->makeSale('preparing');
        $item = $sale->items()->firstOrFail();

        $this->patchJson('/api/v1/orders/'.$sale->transaction_id.'/status', [
            'items' => [['id' => $item->id, 'checked' => true]],
        ])
            ->assertStatus(200)
            ->assertJsonPath('items.0.checked', true);

        $this->assertDatabaseHas('order_items', [
            'id' => $item->id,
            'checked' => true,
        ]);
    }

    public function test_checklist_with_unknown_item_id_is_rejected()
    {
        $sale = $this->makeSale('preparing');

        $this->patchJson('/api/v1/orders/'.$sale->transaction_id.'/status', [
            'items' => [['id' => 999999, 'checked' => true]],
        ])->assertStatus(422);
    }

    public function test_ingestion_order_only_flow_syncs_ingestion_status()
    {
        $product = $this->makeProduct('ORD-STAT-ING');
        $order = Order::createQueued([
            'team_id' => $this->user->current_team_id,
            'transaction_id' => 'ORD-20261214-ING',
            'idempotency_key' => 'ing-status-test-1',
            'customer_name' => 'Pelanggan Web',
            'payment_method' => 'qris',
            'cash_received' => 0,
            'total_price' => 10000,
        ]);
        $item = $order->items()->create([
            'team_id' => $this->user->current_team_id,
            'product_id' => $product->id,
            'name' => $product->name,
            'quantity' => 1,
            'price' => 10000,
            'subtotal' => 10000,
        ]);

        $this->patchJson('/api/v1/orders/ORD-20261214-ING/status', [
            'status' => 'preparing',
            'items' => [['id' => $item->id, 'checked' => true]],
        ])
            ->assertStatus(200)
            ->assertJsonPath('fulfillment_status', 'preparing')
            ->assertJsonPath('ingestion_status', Order::STATUS_PROCESSING);

        $this->patchJson('/api/v1/orders/ORD-20261214-ING/status', ['status' => 'ready'])
            ->assertStatus(200);

        $this->patchJson('/api/v1/orders/ORD-20261214-ING/status', ['status' => 'completed'])
            ->assertStatus(200)
            ->assertJsonPath('ingestion_status', Order::STATUS_SUCCESS);

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => Order::STATUS_SUCCESS,
        ]);
        $this->assertDatabaseHas('order_items', [
            'id' => $item->id,
            'checked' => true,
        ]);
    }

    public function test_order_index_lists_ingestion_orders_with_items()
    {
        $product = $this->makeProduct('ORD-STAT-LIST');
        $order = Order::createQueued([
            'team_id' => $this->user->current_team_id,
            'transaction_id' => 'ORD-20261214-LIST',
            'idempotency_key' => 'ing-list-test-1',
            'customer_name' => 'Pelanggan Web',
            'payment_method' => 'cash',
            'cash_received' => 10000,
            'total_price' => 10000,
        ]);
        $order->items()->create([
            'team_id' => $this->user->current_team_id,
            'product_id' => $product->id,
            'name' => $product->name,
            'quantity' => 1,
            'price' => 10000,
            'subtotal' => 10000,
        ]);

        $this->getJson('/api/v1/orders')
            ->assertStatus(200)
            ->assertJsonPath('data.0.transaction_id', 'ORD-20261214-LIST')
            ->assertJsonPath('data.0.fulfillment_status', 'new')
            ->assertJsonPath('data.0.items.0.sku', 'ORD-STAT-LIST')
            ->assertJsonPath('data.0.items.0.checked', false);
    }

    public function test_unknown_transaction_returns_404()
    {
        $this->patchJson('/api/v1/orders/tidak-ada/status', ['status' => 'preparing'])
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json');
    }

    public function test_empty_patch_is_rejected()
    {
        $sale = $this->makeSale('new');

        $this->patchJson('/api/v1/orders/'.$sale->transaction_id.'/status', [])
            ->assertStatus(422);
    }
}
