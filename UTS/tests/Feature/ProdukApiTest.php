<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProdukApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user, 'api');
    }

    public function test_it_can_list_products()
    {
        $response = $this->getJson('/api/v1/produk');

        $response->assertStatus(200)
            ->assertJsonStructure([
                '*' => [
                    'sku',
                    'name',
                    'stock',
                ],
            ]);
    }

    public function test_it_can_create_a_product()
    {
        $productData = [
            'sku' => 'TEST001',
            'name' => 'Produk Test',
            'harga' => 10000,
            'stock' => 10,
        ];

        $response = $this->postJson('/api/v1/produk', $productData);

        $response->assertStatus(201)
            ->assertHeader('Location')
            ->assertJsonFragment($productData);
    }

    public function test_it_can_get_a_product_by_sku()
    {
        // First create a product
        $productData = [
            'sku' => 'TEST002',
            'name' => 'Produk Test 2',
            'harga' => 15000,
            'stock' => 5,
        ];
        $createResponse = $this->postJson('/api/v1/produk', $productData);
        $createResponse->assertStatus(201);

        // Then get it by SKU
        $response = $this->getJson('/api/v1/produk/TEST002');

        $response->assertStatus(200)
            ->assertJsonFragment([
                'sku' => 'TEST002',
                'name' => 'Produk Test 2',
                'stock' => 5,
            ]);
    }

    public function test_it_returns_404_for_nonexistent_product()
    {
        $response = $this->getJson('/api/v1/produk/NONEXISTENT');

        $response->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
            ])
            ->assertJsonFragment([
                'type' => 'about:blank',
                'title' => 'Product Not Found',
                'status' => 404,
            ]);
    }

    public function test_it_can_adjust_stock()
    {
        // Create a product with initial stock
        $productData = [
            'sku' => 'TEST003',
            'name' => 'Produk Test 3',
            'harga' => 20000,
            'stock' => 10,
        ];
        $this->postJson('/api/v1/produk', $productData)->assertStatus(201);

        // Increase stock by 5
        $adjustment = ['quantity' => 5];
        $response = $this->postJson('/api/v1/produk/TEST003/penyesuaian-stok', $adjustment);

        $response->assertStatus(200)
            ->assertJsonFragment([
                'sku' => 'TEST003',
                'name' => 'Produk Test 3',
                'stock' => 15,
            ]);

        // Decrease stock by 3
        $adjustment = ['quantity' => -3];
        $response = $this->postJson('/api/v1/produk/TEST003/penyesuaian-stok', $adjustment);

        $response->assertStatus(200)
            ->assertJsonFragment([
                'sku' => 'TEST003',
                'name' => 'Produk Test 3',
                'stock' => 12,
            ]);
    }

    public function test_it_returns_404_when_adjusting_stock_for_nonexistent_product()
    {
        $adjustment = ['quantity' => 5];
        $response = $this->postJson('/api/v1/produk/NONEXISTENT/penyesuaian-stok', $adjustment);

        $response->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonFragment([
                'type' => 'about:blank',
                'title' => 'Product Not Found',
                'status' => 404,
            ]);
    }

    public function test_it_returns_409_when_stock_would_go_negative()
    {
        // Create a product with stock 5
        $productData = [
            'sku' => 'TEST004',
            'name' => 'Produk Test 4',
            'harga' => 25000,
            'stock' => 5,
        ];
        $this->postJson('/api/v1/produk', $productData)->assertStatus(201);

        // Try to reduce stock by 10 (would go negative)
        $adjustment = ['quantity' => -10];
        $response = $this->postJson('/api/v1/produk/TEST004/penyesuaian-stok', $adjustment);

        $response->assertStatus(409)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
            ])
            ->assertJsonFragment([
                'type' => 'about:blank',
                'title' => 'Conflict',
                'status' => 409,
            ]);
    }

    public function test_it_validates_input_when_creating_product()
    {
        // Missing required fields
        $response = $this->postJson('/api/v1/produk', []);
        $response->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
                'invalid_params',
            ]);

        // Invalid stock (negative)
        $response = $this->postJson('/api/v1/produk', [
            'sku' => 'TEST005',
            'name' => 'Produk Test 5',
            'harga' => 10000,
            'stock' => -1,
        ]);
        $response->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');
    }

    public function test_it_validates_input_when_adjusting_stock()
    {
        // Create a product first
        $productData = [
            'sku' => 'TEST006',
            'name' => 'Produk Test 6',
            'harga' => 30000,
            'stock' => 10,
        ];
        $this->postJson('/api/v1/produk', $productData)->assertStatus(201);

        // Missing quantity
        $response = $this->postJson('/api/v1/produk/TEST006/penyesuaian-stok', []);
        $response->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
            ]);

        // Quantity not an integer
        $response = $this->postJson('/api/v1/produk/TEST006/penyesuaian-stok', ['quantity' => 'abc']);
        $response->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');
    }

    public function test_api_v1_root_returns_metadata()
    {
        $response = $this->getJson('/api/v1');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'name',
                'version',
                'status',
                'endpoints',
            ]);
    }

    public function test_it_can_adjust_stock_via_direct_sku_endpoint()
    {
        $productData = [
            'sku' => 'TEST007',
            'name' => 'Produk Test 7',
            'harga' => 35000,
            'stock' => 20,
        ];
        $this->postJson('/api/v1/produk', $productData)->assertStatus(201);

        $adjustment = ['quantity' => 10];
        $response = $this->postJson('/api/v1/produk/TEST007', $adjustment);

        $response->assertStatus(200)
            ->assertJsonFragment([
                'sku' => 'TEST007',
                'name' => 'Produk Test 7',
                'stock' => 30,
            ]);
    }

    public function test_it_can_update_a_product_via_put()
    {
        $this->postJson('/api/v1/produk', [
            'sku' => 'TEST008',
            'name' => 'Produk Test 8',
            'harga' => 10000,
            'stock' => 10,
        ])->assertStatus(201);

        $response = $this->putJson('/api/v1/produk/TEST008', [
            'sku' => 'TEST008',
            'nama' => 'Produk Test 8 Revisi',
            'harga' => 12500,
            'stock' => 8,
            'minimum_stock' => 3,
            'cost' => 9000,
        ]);

        $response->assertStatus(200)
            ->assertJsonFragment([
                'sku' => 'TEST008',
                'name' => 'Produk Test 8 Revisi',
                'harga' => 12500,
                'stock' => 8,
                'minimum_stock' => 3,
                'cost' => 9000,
            ]);

        $this->assertDatabaseHas('products', [
            'sku' => 'TEST008',
            'name' => 'Produk Test 8 Revisi',
            'harga' => 12500,
        ]);
    }

    public function test_it_can_partially_update_a_product_via_patch()
    {
        $this->postJson('/api/v1/produk', [
            'sku' => 'TEST009',
            'name' => 'Produk Test 9',
            'harga' => 10000,
            'stock' => 10,
        ])->assertStatus(201);

        $this->patchJson('/api/v1/produk/TEST009', ['harga' => 11000])
            ->assertStatus(200)
            ->assertJsonFragment([
                'sku' => 'TEST009',
                'name' => 'Produk Test 9',
                'harga' => 11000,
                'stock' => 10,
            ]);
    }

    public function test_it_can_rename_sku_to_a_free_value()
    {
        $this->postJson('/api/v1/produk', [
            'sku' => 'TEST010',
            'name' => 'Produk Test 10',
            'harga' => 10000,
            'stock' => 10,
        ])->assertStatus(201);

        $this->putJson('/api/v1/produk/TEST010', ['sku' => 'TEST010B'])
            ->assertStatus(200)
            ->assertJsonFragment(['sku' => 'TEST010B']);

        $this->getJson('/api/v1/produk/TEST010')->assertStatus(404);
        $this->getJson('/api/v1/produk/TEST010B')->assertStatus(200);
    }

    public function test_updating_to_an_existing_sku_is_rejected()
    {
        $this->postJson('/api/v1/produk', [
            'sku' => 'TEST011',
            'name' => 'Produk Test 11',
            'harga' => 10000,
            'stock' => 10,
        ])->assertStatus(201);

        $this->postJson('/api/v1/produk', [
            'sku' => 'TEST012',
            'name' => 'Produk Test 12',
            'harga' => 10000,
            'stock' => 10,
        ])->assertStatus(201);

        $this->putJson('/api/v1/produk/TEST011', ['sku' => 'TEST012'])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');
    }

    public function test_it_returns_404_when_updating_a_nonexistent_product()
    {
        $this->putJson('/api/v1/produk/NONEXISTENT', ['harga' => 5000])
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonFragment([
                'type' => 'about:blank',
                'title' => 'Product Not Found',
                'status' => 404,
            ]);
    }

    public function test_updating_with_negative_price_is_rejected()
    {
        $this->postJson('/api/v1/produk', [
            'sku' => 'TEST013',
            'name' => 'Produk Test 13',
            'harga' => 10000,
            'stock' => 10,
        ])->assertStatus(201);

        $this->putJson('/api/v1/produk/TEST013', ['harga' => -1])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');
    }

    public function test_it_can_soft_delete_a_product()
    {
        $this->postJson('/api/v1/produk', [
            'sku' => 'TEST014',
            'name' => 'Produk Test 14',
            'harga' => 10000,
            'stock' => 10,
        ])->assertStatus(201);

        $this->deleteJson('/api/v1/produk/TEST014')
            ->assertStatus(200)
            ->assertJsonFragment([
                'status' => 'sukses',
                'pesan' => 'Produk berhasil dihapus.',
            ]);

        $this->getJson('/api/v1/produk/TEST014')->assertStatus(404);

        $this->getJson('/api/v1/produk')
            ->assertStatus(200)
            ->assertJsonMissing(['sku' => 'TEST014']);

        $this->assertSoftDeleted('products', ['sku' => 'TEST014']);
    }

    public function test_it_returns_404_when_deleting_a_nonexistent_product()
    {
        $this->deleteJson('/api/v1/produk/NONEXISTENT')
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonFragment([
                'type' => 'about:blank',
                'title' => 'Product Not Found',
                'status' => 404,
            ]);
    }
}
