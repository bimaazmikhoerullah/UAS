<?php

namespace Tests\Feature\Api;

use App\Models\PaymentGateway;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PaymentGatewayTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user, 'api');
    }

    public function test_it_can_store_and_list_a_payment_gateway()
    {
        $this->postJson('/api/v1/payments/gateways', [
            'gateway_name' => 'midtrans',
            'is_active' => true,
            'credentials' => ['api_key' => 'sb-key-1', 'secret_key' => 'sb-secret-1'],
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.gateway_name', 'midtrans')
            ->assertJsonPath('data.is_active', true);

        $this->getJson('/api/v1/payments/gateways')
            ->assertStatus(200)
            ->assertJsonFragment(['gateway_name' => 'midtrans']);
    }

    public function test_updating_same_gateway_name_does_not_duplicate_and_merges_credentials()
    {
        $this->postJson('/api/v1/payments/gateways', [
            'gateway_name' => 'xendit',
            'is_active' => true,
            'credentials' => ['api_key' => 'key-lama', 'secret_key' => 'secret-lama'],
        ])->assertStatus(201);

        $this->postJson('/api/v1/payments/gateways', [
            'gateway_name' => 'xendit',
            'is_active' => false,
            'credentials' => ['secret_key' => 'secret-baru'],
        ])->assertStatus(201);

        $this->assertDatabaseCount('payment_gateways', 1);

        $gateway = PaymentGateway::query()->firstOrFail();
        $this->assertFalse((bool) $gateway->is_active);
        $this->assertSame('key-lama', $gateway->credentials['api_key'] ?? null);
        $this->assertSame('secret-baru', $gateway->credentials['secret_key'] ?? null);
    }

    public function test_gateway_list_is_isolated_per_workspace()
    {
        $other = User::factory()->create();
        PaymentGateway::create([
            'team_id' => $other->current_team_id,
            'gateway_name' => 'midtrans',
            'is_active' => true,
            'credentials' => ['api_key' => 'milik-team-lain'],
        ]);

        $this->getJson('/api/v1/payments/gateways')
            ->assertStatus(200)
            ->assertJsonMissing(['gateway_name' => 'midtrans']);
    }

    public function test_storing_without_gateway_name_is_rejected()
    {
        $this->postJson('/api/v1/payments/gateways', [])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');
    }
}
