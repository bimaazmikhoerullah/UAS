<?php

use App\Services\Auth\KeycloakJwksProvider;
use Lcobucci\JWT\Configuration;
use Lcobucci\JWT\Signer\Key\InMemory;
use Lcobucci\JWT\Signer\Rsa\Sha256;

/**
 * @return array{0: string, 1: string} private PEM, public PEM
 */
function keycloakTestKeyPair(): array
{
    $resource = openssl_pkey_new([
        'private_key_bits' => 2048,
        'private_key_type' => OPENSSL_KEYTYPE_RSA,
    ]);

    if ($resource === false) {
        throw new RuntimeException('Gagal membuat kunci RSA untuk test.');
    }

    openssl_pkey_export($resource, $privatePem);
    $details = openssl_pkey_get_details($resource);

    return [$privatePem, $details['key']];
}

/**
 * @param  array<string, mixed>  $overrides
 */
function keycloakTestToken(string $privatePem, array $overrides = []): string
{
    $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));

    $configuration = Configuration::forAsymmetricSigner(
        new Sha256,
        InMemory::plainText($privatePem),
        InMemory::plainText($privatePem),
    );

    $builder = $configuration->builder()
        ->withHeader('kid', 'test-key')
        ->issuedBy((string) config('keycloak.issuer'))
        ->withClaim('azp', $overrides['azp'] ?? config('keycloak.client_id'))
        ->relatedTo($overrides['sub'] ?? 'kc-'.uniqid())
        ->withClaim('email', $overrides['email'] ?? 'keycloak-user@example.test')
        ->withClaim('name', $overrides['name'] ?? 'Keycloak User')
        ->issuedAt($now)
        ->expiresAt($overrides['exp'] ?? $now->add(new DateInterval('PT5M')));

    if (array_key_exists('aud', $overrides)) {
        $builder = $builder->permittedFor(...(array) $overrides['aud']);
    } else {
        $builder = $builder->permittedFor('account');
    }

    return $builder
        ->getToken($configuration->signer(), $configuration->signingKey())
        ->toString();
}

function mockKeycloakJwks(string $publicPem): void
{
    $mock = Mockery::mock(KeycloakJwksProvider::class);
    $mock->shouldReceive('publicKey')->andReturn($publicPem);

    app()->instance(KeycloakJwksProvider::class, $mock);
}

test('protected api rejects request without bearer token', function () {
    $this->getJson('/api/v1/auth/me')
        ->assertStatus(401)
        ->assertHeader('WWW-Authenticate', 'Bearer')
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonFragment([
            'title' => 'Unauthorized',
            'status' => 401,
        ]);
});

test('valid keycloak token authenticates and provisions local user', function () {
    [$privatePem, $publicPem] = keycloakTestKeyPair();
    mockKeycloakJwks($publicPem);

    $token = keycloakTestToken($privatePem, [
        'sub' => 'kc-user-1',
        'email' => 'keycloak-1@example.test',
        'name' => 'Keycloak One',
    ]);

    $this->withHeader('Authorization', 'Bearer '.$token)
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.user.email', 'keycloak-1@example.test')
        ->assertJsonPath('data.role', 'owner')
        ->assertJsonStructure([
            'data' => [
                'user' => ['id', 'name', 'email', 'keycloak_linked'],
                'team' => ['id', 'name', 'slug', 'role', 'permissions'],
                'role',
                'permissions',
            ],
        ]);

    $this->assertDatabaseHas('users', [
        'keycloak_id' => 'kc-user-1',
        'email' => 'keycloak-1@example.test',
    ]);
});

test('expired keycloak token is rejected', function () {
    [$privatePem, $publicPem] = keycloakTestKeyPair();
    mockKeycloakJwks($publicPem);

    $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
    $token = keycloakTestToken($privatePem, [
        'exp' => $now->sub(new DateInterval('PT2M')),
    ]);

    $this->withHeader('Authorization', 'Bearer '.$token)
        ->getJson('/api/v1/auth/me')
        ->assertStatus(401)
        ->assertJsonFragment(['status' => 401]);
});

test('token with invalid signature is rejected', function () {
    [$privatePem] = keycloakTestKeyPair();
    [, $otherPublicPem] = keycloakTestKeyPair();
    mockKeycloakJwks($otherPublicPem);

    $token = keycloakTestToken($privatePem);

    $this->withHeader('Authorization', 'Bearer '.$token)
        ->getJson('/api/v1/auth/me')
        ->assertStatus(401);
});

test('token for another client or audience is rejected', function () {
    [$privatePem, $publicPem] = keycloakTestKeyPair();
    mockKeycloakJwks($publicPem);

    $token = keycloakTestToken($privatePem, [
        'azp' => 'another-app',
        'aud' => 'another-app',
    ]);

    $this->withHeader('Authorization', 'Bearer '.$token)
        ->getJson('/api/v1/auth/me')
        ->assertStatus(401);
});

test('malformed token is rejected', function () {
    [$privatePem, $publicPem] = keycloakTestKeyPair();
    mockKeycloakJwks($publicPem);

    $this->withHeader('Authorization', 'Bearer not-a-jwt')
        ->getJson('/api/v1/auth/me')
        ->assertStatus(401);
});
