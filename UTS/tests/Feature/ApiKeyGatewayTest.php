<?php

use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Models\ApiKey;
use App\Models\Team;
use App\Models\User;
use App\Models\WebhookSubscription;
use Illuminate\Support\Facades\Schema;

beforeEach(function () {
    config([
        'keycloak.api_rate_limit' => 1000,
        'developer.api_key_rate_limit' => 60,
    ]);
});

/** @return array{0: Team, 1: User} */
function apiKeyGatewayPrincipal(): array
{
    $team = Team::factory()->create();
    $user = User::factory()->create();
    $team->members()->attach($user, [
        'role' => TeamRole::Admin->value,
        'status' => MembershipStatus::Active->value,
    ]);
    $user->switchTeam($team);

    return [$team, $user];
}

test('the hash migration can be replayed on an already migrated database', function () {
    $migration = require database_path('migrations/2026_11_21_000001_hash_api_keys_and_webhooks.php');

    $migration->up();
    $migration->up();

    expect(Schema::hasColumn('api_keys', 'key_hash'))->toBeTrue();
    expect(Schema::hasColumn('api_keys', 'scopes'))->toBeTrue();
    expect(Schema::hasColumn('webhook_subscriptions', 'secret_hash'))->toBeTrue();
});

test('it stores only a hash of the api key and returns the plaintext once', function () {
    [$team, $user] = apiKeyGatewayPrincipal();

    $response = $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->getKey())
        ->postJson('/api/v1/developer/keys', [
            'name' => 'Mobile POS',
            'scopes' => ApiKey::AVAILABLE_SCOPES,
        ]);

    $response->assertCreated()
        ->assertJsonFragment(['name' => 'Mobile POS']);

    $plainTextKey = $response->json('api_key');
    $storedKey = ApiKey::query()->findOrFail($response->json('data.id'));

    expect(str_starts_with($plainTextKey, ApiKey::PREFIX))->toBeTrue();
    expect($storedKey->key_hash)->toBe(hash('sha256', $plainTextKey));
    expect($storedKey->prefix)->toBe(substr($plainTextKey, 0, 16));
    expect($storedKey->scopes)->toBe(ApiKey::AVAILABLE_SCOPES);
    expect(array_key_exists('key_hash', $response->json('data')))->toBeFalse();
    expect(array_key_exists('key', $response->json('data')))->toBeFalse();
    expect(str_contains(json_encode($response->json('data')), $plainTextKey))->toBeFalse();

    $this->assertDatabaseMissing('api_keys', ['key' => $plainTextKey]);
});

test('it authenticates developer requests by key hash and records last use', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    [$apiKey, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Warehouse Sync',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );

    $response = $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $plainTextKey,
        ])
        ->getJson('/api/v1/developer/keys');

    $response->assertOk();
    expect(array_key_exists('key_hash', $response->json('data.0')))->toBeFalse();
    expect(array_key_exists('key', $response->json('data.0')))->toBeFalse();
    expect(str_contains(json_encode($response->json('data')), $plainTextKey))->toBeFalse();
    expect($apiKey->fresh()->last_used_at)->not->toBeNull();
});

test('it rejects an unknown api key with 401', function () {
    [$team, $user] = apiKeyGatewayPrincipal();

    $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => 'wrg_live_unknown-key-value',
        ])
        ->getJson('/api/v1/developer/keys')
        ->assertUnauthorized()
        ->assertHeader('Content-Type', 'application/problem+json');
});

test('it rejects a revoked api key with 401', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    [$apiKey, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Revoked Client',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );
    $apiKey->revoke();

    $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $plainTextKey,
        ])
        ->getJson('/api/v1/developer/keys')
        ->assertUnauthorized();
});

test('it returns 403 when the api key lacks the required scope', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    [, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Webhook Only',
        scopes: [ApiKey::SCOPE_DEVELOPER_WEBHOOKS_READ],
    );

    $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $plainTextKey,
        ])
        ->getJson('/api/v1/developer/keys')
        ->assertForbidden();
});

test('it returns 401 when the api key belongs to another team', function () {
    [$sourceTeam] = apiKeyGatewayPrincipal();
    [$otherTeam, $otherUser] = apiKeyGatewayPrincipal();
    [, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $sourceTeam->getKey(),
        name: 'Source Team Key',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );

    $this->actingAs($otherUser, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $otherTeam->getKey(),
            'X-API-Key' => $plainTextKey,
        ])
        ->getJson('/api/v1/developer/keys')
        ->assertUnauthorized();
});

test('it returns 429 when a key exceeds its rate limit', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    config(['developer.api_key_rate_limit' => 2]);
    [, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Rate Limited Key',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );

    $client = $this->actingAs($user, 'api')->withHeaders([
        'X-Team-Id' => (string) $team->getKey(),
        'X-API-Key' => $plainTextKey,
    ]);

    $client->getJson('/api/v1/developer/keys')->assertOk();
    $client->getJson('/api/v1/developer/keys')->assertOk();
    $client->getJson('/api/v1/developer/keys')
        ->assertStatus(429)
        ->assertHeader('Content-Type', 'application/problem+json');
});

test('it allows a settings manager session to create later keys without an api key', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    $client = $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->getKey());

    // Pembuatan pertama (bootstrap) dan berikutnya via sesi Admin
    // (ManageSettings) tanpa X-API-Key diizinkan untuk pengelolaan UI.
    $client->postJson('/api/v1/developer/keys', ['name' => 'First Key'])->assertCreated();
    $client->postJson('/api/v1/developer/keys', ['name' => 'Second Key'])->assertCreated();

    // Anggota biasa tanpa ManageSettings tetap ditolak tanpa API key.
    $member = User::factory()->create();
    $team->members()->attach($member, [
        'role' => TeamRole::Member->value,
        'status' => MembershipStatus::Active->value,
    ]);
    $member->switchTeam($team);

    $this->actingAs($member, 'api')
        ->withHeader('X-Team-Id', (string) $team->getKey())
        ->postJson('/api/v1/developer/keys', ['name' => 'Member Key'])
        ->assertUnauthorized();
});

test('it rotates an api key and invalidates the previous secret', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    [$apiKey, $previousKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Rotating Client',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );
    [, $rotatedKey] = $apiKey->rotate();

    $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $previousKey,
        ])
        ->getJson('/api/v1/developer/keys')
        ->assertUnauthorized();

    $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $rotatedKey,
        ])
        ->getJson('/api/v1/developer/keys')
        ->assertOk();
});

test('it stores only a hash of the webhook secret and returns it once', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    [, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Webhook Manager',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );

    $response = $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $plainTextKey,
        ])
        ->postJson('/api/v1/developer/webhooks', [
            'url' => 'https://example.com/hooks/stock',
            'event' => WebhookSubscription::EVENT_STOCK_ADJUSTMENT,
        ]);

    $response->assertCreated();

    $plainTextSecret = $response->json('secret');
    $storedWebhook = WebhookSubscription::query()->findOrFail($response->json('data.id'));

    expect($storedWebhook->secret_hash)->toBe(hash('sha256', $plainTextSecret));
    expect($storedWebhook->target_url)->toBe('https://example.com/hooks/stock');
    expect($storedWebhook->event_type)->toBe(WebhookSubscription::EVENT_STOCK_ADJUSTMENT);
    expect(array_key_exists('secret_hash', $response->json('data')))->toBeFalse();
    expect(str_contains(json_encode($response->json('data')), $plainTextSecret))->toBeFalse();

    $this->assertDatabaseMissing('webhook_subscriptions', ['secret' => $plainTextSecret]);
});

test('it does not return webhook secrets when listing subscriptions', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    [, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Webhook Reader',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );
    $plainTextSecret = 'webhook-secret-that-must-not-leak';

    WebhookSubscription::query()->create([
        'team_id' => $team->getKey(),
        'target_url' => 'https://example.com/hooks/orders',
        'event_type' => WebhookSubscription::EVENT_ORDER_CREATED,
        'secret_hash' => WebhookSubscription::hashSecret($plainTextSecret),
    ]);

    $response = $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $plainTextKey,
        ])
        ->getJson('/api/v1/developer/webhooks');

    $response->assertOk();
    expect(str_contains(json_encode($response->json()), $plainTextSecret))->toBeFalse();
    expect(array_key_exists('secret', $response->json('data.0')))->toBeFalse();
    expect(array_key_exists('secret_hash', $response->json('data.0')))->toBeFalse();
});

test('it returns 422 for a webhook event outside the allowlist', function () {
    [$team, $user] = apiKeyGatewayPrincipal();
    [, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Invalid Event',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );

    $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $plainTextKey,
        ])
        ->postJson('/api/v1/developer/webhooks', [
            'url' => 'https://example.com/hooks/all',
            'event' => 'semua.event',
        ])
        ->assertUnprocessable();

    $this->assertDatabaseCount('webhook_subscriptions', 0);
});

test('it returns 422 for a plaintext http webhook url in production', function () {
    app()->detectEnvironment(fn () => 'production');

    [$team, $user] = apiKeyGatewayPrincipal();
    [, $plainTextKey] = ApiKey::issueForTeam(
        teamId: $team->getKey(),
        name: 'Insecure Webhook',
        scopes: ApiKey::AVAILABLE_SCOPES,
    );

    $this->actingAs($user, 'api')
        ->withHeaders([
            'X-Team-Id' => (string) $team->getKey(),
            'X-API-Key' => $plainTextKey,
        ])
        ->postJson('/api/v1/developer/webhooks', [
            'url' => 'http://example.com/hooks/stock',
            'event' => WebhookSubscription::EVENT_STOCK_ADJUSTMENT,
        ])
        ->assertUnprocessable();

    $this->assertDatabaseCount('webhook_subscriptions', 0);
});
