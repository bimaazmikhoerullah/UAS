<?php

namespace Tests\Feature\Api;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CustomerApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user, 'api');
    }

    private function createCustomer(array $overrides = []): array
    {
        $data = array_merge([
            'name' => 'Pelanggan Test',
            'phone' => '081200000000',
            'email' => 'pelanggan@test.local',
            'loyalty_points' => 20,
        ], $overrides);

        $this->postJson('/api/v1/customers', $data)->assertStatus(201);

        return $data;
    }

    public function test_it_can_update_a_customer_via_put()
    {
        $this->createCustomer();
        $customer = Customer::query()->firstOrFail();

        $this->putJson('/api/v1/customers/'.$customer->id, [
            'name' => 'Pelanggan Revisi',
            'phone' => '081299999999',
            'email' => 'revisi@test.local',
            'loyalty_points' => 75,
        ])
            ->assertStatus(200)
            ->assertJsonFragment([
                'name' => 'Pelanggan Revisi',
                'phone' => '081299999999',
                'email' => 'revisi@test.local',
                'loyalty_points' => 75,
            ]);

        $this->assertDatabaseHas('customers', [
            'id' => $customer->id,
            'name' => 'Pelanggan Revisi',
            'loyalty_points' => 75,
        ]);
    }

    public function test_it_can_partially_update_a_customer_via_patch()
    {
        $this->createCustomer();
        $customer = Customer::query()->firstOrFail();

        $this->patchJson('/api/v1/customers/'.$customer->id, ['phone' => '081211112222'])
            ->assertStatus(200)
            ->assertJsonFragment([
                'name' => 'Pelanggan Test',
                'phone' => '081211112222',
                'loyalty_points' => 20,
            ]);
    }

    public function test_it_can_apply_a_loyalty_points_delta()
    {
        $this->createCustomer(['loyalty_points' => 20]);
        $customer = Customer::query()->firstOrFail();

        $this->patchJson('/api/v1/customers/'.$customer->id, ['loyalty_points_delta' => 30])
            ->assertStatus(200)
            ->assertJsonFragment(['loyalty_points' => 50]);

        $this->assertDatabaseHas('customers', [
            'id' => $customer->id,
            'loyalty_points' => 50,
        ]);
    }

    public function test_loyalty_points_delta_cannot_make_points_negative()
    {
        $this->createCustomer(['loyalty_points' => 20]);
        $customer = Customer::query()->firstOrFail();

        $this->patchJson('/api/v1/customers/'.$customer->id, ['loyalty_points_delta' => -25])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');

        $this->assertDatabaseHas('customers', [
            'id' => $customer->id,
            'loyalty_points' => 20,
        ]);
    }

    public function test_it_returns_404_when_updating_a_nonexistent_customer()
    {
        $this->putJson('/api/v1/customers/999999', ['name' => 'Hantu'])
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonFragment([
                'type' => 'about:blank',
                'title' => 'Customer Not Found',
                'status' => 404,
            ]);
    }

    public function test_updating_another_workspaces_customer_is_not_found()
    {
        $otherUser = User::factory()->create();
        $foreign = Customer::create([
            'team_id' => $otherUser->current_team_id,
            'name' => 'Pelanggan Team Lain',
            'loyalty_points' => 10,
        ]);

        $this->putJson('/api/v1/customers/'.$foreign->id, ['name' => 'Dibajak'])
            ->assertStatus(404);

        $this->assertDatabaseHas('customers', [
            'id' => $foreign->id,
            'name' => 'Pelanggan Team Lain',
        ]);
    }

    public function test_updating_with_invalid_email_is_rejected()
    {
        $this->createCustomer();
        $customer = Customer::query()->firstOrFail();

        $this->patchJson('/api/v1/customers/'.$customer->id, ['email' => 'bukan-email'])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');
    }

    public function test_it_can_soft_delete_a_customer()
    {
        $this->createCustomer();
        $customer = Customer::query()->firstOrFail();

        $this->deleteJson('/api/v1/customers/'.$customer->id)
            ->assertStatus(200)
            ->assertJsonFragment([
                'status' => 'sukses',
                'pesan' => 'Pelanggan berhasil dihapus.',
            ]);

        $this->getJson('/api/v1/customers')
            ->assertStatus(200)
            ->assertJsonMissing(['name' => 'Pelanggan Test']);

        $this->assertSoftDeleted('customers', ['id' => $customer->id]);
    }

    public function test_it_returns_404_when_deleting_a_nonexistent_customer()
    {
        $this->deleteJson('/api/v1/customers/999999')
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonFragment([
                'type' => 'about:blank',
                'title' => 'Customer Not Found',
                'status' => 404,
            ]);
    }
}
