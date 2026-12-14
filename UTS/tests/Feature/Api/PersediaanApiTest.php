<?php

namespace Tests\Feature\Api;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PersediaanApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user, 'api');
    }

    private function makeProduct(string $sku, int $stock, int $minimumStock, int $cost): Product
    {
        return Product::create([
            'team_id' => $this->user->current_team_id,
            'sku' => $sku,
            'name' => 'Produk '.$sku,
            'harga' => 10000,
            'stock' => $stock,
            'minimum_stock' => $minimumStock,
            'cost' => $cost,
        ]);
    }

    public function test_reorder_creation_writes_an_audit_log_entry()
    {
        $this->makeProduct('PERSED-AUDIT', stock: 1, minimumStock: 5, cost: 8000);

        $this->postJson('/api/v1/persediaan/reorder', [
            'sku' => 'PERSED-AUDIT',
            'quantity' => 12,
            'supplier' => 'PT Sumber Jaya',
        ])->assertStatus(201);

        $this->assertDatabaseHas('audit_logs', [
            'team_id' => $this->user->current_team_id,
            'action' => 'purchase.reorder_created',
        ]);
    }

    public function test_inventory_analytics_restock_estimated_cost_multiplies_suggested_quantity_by_cost()
    {
        // Stok 3, minimum 10 → suggested_restock 7; cost 2000 → estimated_cost 14000.
        $this->makeProduct('PERSED-EST', stock: 3, minimumStock: 10, cost: 2000);

        $this->getJson('/api/v1/reports/inventory-analytics')
            ->assertStatus(200)
            ->assertJsonPath('restock_list.0.suggested_restock', 7)
            ->assertJsonPath('restock_list.0.estimated_cost', 14000);
    }

    public function test_stock_report_restock_list_marks_out_of_stock_products()
    {
        $this->makeProduct('PERSED-OOS', stock: 0, minimumStock: 4, cost: 1000);

        $this->getJson('/api/v1/reports/stock')
            ->assertStatus(200)
            ->assertJsonPath('restock_list.0.sku', 'PERSED-OOS')
            ->assertJsonPath('restock_list.0.status', 'out_of_stock')
            ->assertJsonPath('restock_list.0.suggested_restock', 4);
    }
}
