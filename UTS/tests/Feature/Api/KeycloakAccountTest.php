<?php

use App\Models\User;
use App\Services\Auth\AccountVerificationTokenManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

$tokenUrl = 'http://keycloak:8080/realms/master/protocol/openid-connect/token';
$usersUrl = 'http://keycloak:8080/admin/realms/warung/users';
$userUrl = $usersUrl.'/user-1';

beforeEach(function () {
    Http::preventStrayRequests();
});

/**
 * @return User principal lokal yang terhubung ke subject Keycloak tertentu
 */
function accountTestUser(string $email, string $keycloakId): User
{
    return User::factory()->create([
        'email' => $email,
        'keycloak_id' => $keycloakId,
    ]);
}

test('pendaftaran membuat pengguna dan mengirim email verifikasi melalui Keycloak', function () use ($tokenUrl, $usersUrl, $userUrl) {
    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $userUrl.'/reset-password' => Http::response([], 204),
        $userUrl.'/execute-actions-email' => Http::response([], 204),
        $userUrl => Http::response([
            'id' => 'user-1',
            'email' => 'baru@warungpos.id',
            'username' => 'baru@warungpos.id',
            'enabled' => true,
            'emailVerified' => false,
        ], 200),
        $usersUrl.'?*' => Http::response([['id' => 'user-1', 'email' => 'baru@warungpos.id', 'emailVerified' => false]], 200),
        $usersUrl => Http::response([], 201, ['Location' => $userUrl]),
    ]);

    $response = $this->postJson('/api/v1/auth/register', [
        'full_name' => 'Warung Baru',
        'email' => 'baru@warungpos.id',
        'password' => 'rahasia123',
    ]);

    $response->assertCreated()
        ->assertJsonPath('status', 'sukses')
        ->assertJsonPath('data.email', 'baru@warungpos.id')
        ->assertJsonMissingPath('data.user_id');

    Http::assertSent(fn ($request) => $request->method() === 'POST'
        && $request->url() === $usersUrl
        && $request['email'] === 'baru@warungpos.id');
    Http::assertSent(fn ($request) => $request->method() === 'PUT'
        && str_ends_with($request->url(), '/user-1/reset-password')
        && $request['value'] === 'rahasia123');
    Http::assertSent(fn ($request) => $request->method() === 'PUT'
        && str_ends_with($request->url(), '/user-1/execute-actions-email'));
});

test('pendaftaran tetap mengembalikan respons generik untuk email yang sudah terdaftar', function () use ($tokenUrl, $usersUrl) {
    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $usersUrl => Http::response([], 409),
    ]);

    $this->postJson('/api/v1/auth/register', [
        'full_name' => 'Warung Duplikat',
        'email' => 'sudah@warungpos.id',
        'password' => 'rahasia123',
    ])->assertCreated()
        ->assertJsonPath('status', 'sukses')
        ->assertJsonPath('data.email', 'sudah@warungpos.id')
        ->assertJsonMissingPath('data.user_id')
        ->assertJsonMissingPath('detail');
});

test('lupa sandi mengirim aksi UPDATE_PASSWORD ke Keycloak', function () use ($tokenUrl, $usersUrl, $userUrl) {
    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $usersUrl.'?*' => Http::response([['id' => 'user-1', 'email' => 'bima@bima.com', 'emailVerified' => true]], 200),
        $userUrl.'/execute-actions-email' => Http::response([], 204),
    ]);

    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'bima@bima.com'])
        ->assertOk()
        ->assertJsonPath('status', 'sukses');

    Http::assertSent(fn ($request) => $request->method() === 'PUT'
        && str_ends_with($request->url(), '/user-1/execute-actions-email')
        && $request->data() === ['UPDATE_PASSWORD']);
});

test('lupa sandi tetap mengembalikan sukses saat email belum dapat dikirim', function () use ($tokenUrl, $usersUrl, $userUrl) {
    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $usersUrl.'?*' => Http::response([['id' => 'user-1', 'email' => 'bima@bima.com', 'emailVerified' => true]], 200),
        $userUrl.'/execute-actions-email' => Http::response([], 500),
    ]);

    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'bima@bima.com'])
        ->assertOk()
        ->assertExactJson([
            'status' => 'sukses',
            'data' => ['email' => 'bima@bima.com'],
        ]);
});

test('lupa sandi memberi respons generik untuk email yang tidak ditemukan', function () use ($tokenUrl, $usersUrl) {
    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $usersUrl.'?*' => Http::response([], 200),
    ]);

    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'tidak-ada@warungpos.id'])
        ->assertOk()
        ->assertExactJson([
            'status' => 'sukses',
            'data' => ['email' => 'tidak-ada@warungpos.id'],
        ]);
});

test('mutasi akun tanpa token ditolak 401', function () {
    $this->postJson('/api/v1/auth/email', ['email' => 'baru@warungpos.id'])
        ->assertStatus(401)
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('title', 'Unauthorized');

    $this->postJson('/api/v1/auth/verify-email', ['email' => 'bima@bima.com'])
        ->assertStatus(401)
        ->assertJsonPath('title', 'Unauthorized');

    $this->postJson('/api/v1/auth/verify-email/resend', [])
        ->assertStatus(401)
        ->assertJsonPath('title', 'Unauthorized');
});

test('perubahan email hanya memakai identitas principal yang terautentikasi', function () use ($tokenUrl, $usersUrl, $userUrl) {
    $user = accountTestUser('lama@warungpos.id', 'user-1');

    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $usersUrl.'?*' => Http::response([], 200),
        $userUrl => Http::sequence()
            ->push(['id' => 'user-1', 'email' => 'lama@warungpos.id', 'enabled' => true], 200)
            ->push([], 204),
    ]);

    $response = $this->actingAs($user, 'api')
        ->postJson('/api/v1/auth/email', [
            'current_email' => 'korban@warungpos.id',
            'email' => 'baru@warungpos.id',
        ])
        ->assertOk()
        ->assertJsonPath('data.email', 'baru@warungpos.id')
        ->assertJsonStructure(['status', 'data' => ['email', 'verification_token']]);

    $plainToken = $response->json('data.verification_token');
    expect($plainToken)->toBeString()->not->toBeEmpty();

    $this->assertDatabaseHas('account_verification_tokens', [
        'user_id' => $user->getKey(),
        'email' => 'baru@warungpos.id',
        'token_hash' => hash('sha256', $plainToken),
        'used_at' => null,
    ]);
    $this->assertDatabaseMissing('account_verification_tokens', ['token_hash' => $plainToken]);

    Http::assertSent(fn ($request) => $request->method() === 'PUT'
        && $request->url() === $userUrl
        && $request['email'] === 'baru@warungpos.id');
    Http::assertNotSent(fn ($request) => str_contains((string) json_encode($request->data()), 'korban@warungpos.id'));
});

test('principal tidak dapat mengambil email milik pengguna lain', function () use ($tokenUrl, $usersUrl) {
    $user = accountTestUser('lama@warungpos.id', 'user-1');

    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $usersUrl.'?*' => Http::response([['id' => 'victim-1', 'email' => 'korban@warungpos.id', 'emailVerified' => true]], 200),
    ]);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/auth/email', ['email' => 'korban@warungpos.id'])
        ->assertStatus(422)
        ->assertJsonPath('detail', 'Email baru sudah digunakan.');

    Http::assertNotSent(fn ($request) => $request->method() === 'PUT');
});

test('verifikasi email memakai token sekali pakai milik principal', function () use ($tokenUrl, $userUrl) {
    $user = accountTestUser('bima@bima.com', 'user-1');
    $plainToken = app(AccountVerificationTokenManager::class)->issue($user, 'bima@bima.com');

    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $userUrl => Http::sequence()
            ->push(['id' => 'user-1', 'email' => 'bima@bima.com', 'enabled' => true], 200)
            ->push([], 204),
    ]);

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/auth/verify-email', [
            'token' => $plainToken,
            'email' => 'korban@warungpos.id',
        ])
        ->assertOk()
        ->assertJsonPath('data.email', 'bima@bima.com');

    Http::assertSent(fn ($request) => $request->method() === 'PUT'
        && $request->url() === $userUrl
        && $request['emailVerified'] === true);

    expect(DB::table('account_verification_tokens')
        ->where('token_hash', hash('sha256', $plainToken))
        ->value('used_at'))->not->toBeNull();

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/auth/verify-email', ['token' => $plainToken])
        ->assertStatus(422)
        ->assertJsonPath('detail', 'Token verifikasi tidak valid atau sudah kedaluwarsa.');
});

test('token verifikasi milik principal lain tidak dapat dipakai', function () {
    $victim = accountTestUser('korban@warungpos.id', 'victim-1');
    $attacker = accountTestUser('penyerang@warungpos.id', 'user-1');
    $plainToken = app(AccountVerificationTokenManager::class)->issue($victim, 'korban@warungpos.id');

    Http::fake();

    $this->actingAs($attacker, 'api')
        ->postJson('/api/v1/auth/verify-email', ['token' => $plainToken])
        ->assertStatus(422)
        ->assertJsonPath('detail', 'Token verifikasi tidak valid atau sudah kedaluwarsa.');

    Http::assertNothingSent();
});

test('token verifikasi yang kedaluwarsa ditolak', function () {
    $user = accountTestUser('bima@bima.com', 'user-1');
    $plainToken = app(AccountVerificationTokenManager::class)->issue($user, 'bima@bima.com');

    DB::table('account_verification_tokens')
        ->where('token_hash', hash('sha256', $plainToken))
        ->update(['expires_at' => now()->subMinute()]);

    Http::fake();

    $this->actingAs($user, 'api')
        ->postJson('/api/v1/auth/verify-email', ['token' => $plainToken])
        ->assertStatus(422);

    Http::assertNothingSent();
});

test('kirim ulang verifikasi hanya untuk principal dan menerbitkan token baru', function () use ($tokenUrl, $userUrl) {
    $user = accountTestUser('bima@bima.com', 'user-1');

    Http::fake([
        $tokenUrl => Http::response(['access_token' => 'admin-token'], 200),
        $userUrl.'/execute-actions-email' => Http::response([], 204),
    ]);

    $response = $this->actingAs($user, 'api')
        ->postJson('/api/v1/auth/verify-email/resend')
        ->assertOk()
        ->assertJsonPath('status', 'sukses')
        ->assertJsonPath('data.email', 'bima@bima.com')
        ->assertJsonPath('data.delivered', true);

    expect($response->json('data.verification_token'))->toBeString()->not->toBeEmpty();

    Http::assertSent(fn ($request) => $request->method() === 'PUT'
        && $request->url() === $userUrl.'/execute-actions-email'
        && $request->data() === ['VERIFY_EMAIL']);
});
