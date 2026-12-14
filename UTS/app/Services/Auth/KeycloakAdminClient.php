<?php

namespace App\Services\Auth;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class KeycloakAdminClient
{
    public function registerUser(string $email, string $password, string $fullName): string
    {
        $email = strtolower(trim($email));
        $parts = preg_split('/\s+/', trim($fullName), 2) ?: [];
        $firstName = $parts[0] ?? $email;
        $lastName = $parts[1] ?? '';

        $client = $this->adminHttp();
        $payload = [
            'username' => $email,
            'email' => $email,
            'firstName' => $firstName,
            'lastName' => $lastName,
            'enabled' => true,
            'emailVerified' => false,
        ];

        $response = $client->post($this->adminBaseUrl().'/admin/realms/'.rawurlencode($this->realm()).'/users', $payload);

        if ($response->status() === 409) {
            throw new RuntimeException('Email sudah terdaftar.', 409);
        }

        if (! $response->successful()) {
            throw new RuntimeException('Gagal membuat akun di Keycloak.');
        }

        $location = $response->header('Location');
        if ($location !== '' && preg_match('/\/users\/([^\/\?]+)$/', $location, $m)) {
            $userId = $m[1];
        } else {
            $user = $this->findUserByEmail($email);
            if ($user === null) {
                throw new RuntimeException('Akun dibuat tetapi ID pengguna tidak ditemukan.');
            }
            $userId = (string) $user['id'];
        }

        $this->setPassword($userId, $password);

        return $userId;
    }

    public function sendPasswordResetEmail(string $email): void
    {
        $user = $this->findUserByEmail($email);
        if ($user === null) {
            // Jangan bocorkan apakah email ada atau tidak.
            return;
        }

        $client = $this->adminHttp();
        $userId = (string) $user['id'];
        $response = $client->put(
            $this->adminBaseUrl().'/admin/realms/'.rawurlencode($this->realm()).'/users/'.$userId.'/execute-actions-email',
            ['UPDATE_PASSWORD']
        );

        if (! $response->successful()) {
            throw new RuntimeException('Gagal mengirim email reset password.');
        }
    }

    public function sendVerifyEmail(string $email): void
    {
        $user = $this->findUserByEmail($email);
        if ($user === null) {
            // Jangan bocorkan apakah email ada atau tidak.
            return;
        }

        $this->sendVerifyEmailById((string) $user['id']);
    }

    public function sendVerifyEmailById(string $userId): void
    {
        $client = $this->adminHttp();
        $response = $client->put(
            $this->adminBaseUrl().'/admin/realms/'.rawurlencode($this->realm()).'/users/'.rawurlencode($userId).'/execute-actions-email',
            ['VERIFY_EMAIL']
        );

        if (! $response->successful()) {
            throw new RuntimeException('Gagal mengirim email verifikasi.');
        }
    }

    /**
     * Perbarui email pengguna yang identitasnya berasal dari principal token.
     *
     * @return array<string, mixed>
     */
    public function setUserEmailById(string $userId, string $newEmail): array
    {
        $newEmail = strtolower(trim($newEmail));
        $owner = $this->findUserByEmail($newEmail);
        if ($owner !== null && $owner['id'] !== $userId) {
            throw new RuntimeException('Email baru sudah digunakan.');
        }

        // Username bersifat read-only di Keycloak 26; email dipakai untuk login.
        return $this->updateUser($userId, [
            'email' => $newEmail,
            'emailVerified' => false,
        ]);
    }

    public function markEmailVerifiedById(string $userId): void
    {
        $this->updateUser($userId, ['emailVerified' => true]);
    }

    /**
     * @param  array<string, mixed>  $patch
     * @return array<string, mixed>
     */
    private function updateUser(string $userId, array $patch): array
    {
        $client = $this->adminHttp();
        $url = $this->adminBaseUrl().'/admin/realms/'.rawurlencode($this->realm()).'/users/'.$userId;
        $current = $client->get($url)->json();
        $body = is_array($current) ? $current : [];
        $body = array_merge($body, $patch, ['id' => $userId]);
        unset($body['createdTimestamp'], $body['access']);

        $response = $client->put($url, $body);
        if (! $response->successful()) {
            throw new RuntimeException('Gagal memperbarui pengguna di Keycloak.');
        }

        return $body;
    }

    /**
     * @return array{id:string,email:string,emailVerified:bool}|null
     */
    public function findUserByEmail(string $email): ?array
    {
        $client = $this->adminHttp();
        $response = $client->get(
            $this->adminBaseUrl().'/admin/realms/'.rawurlencode($this->realm()).'/users',
            ['email' => strtolower(trim($email)), 'exact' => 'true', 'max' => 1]
        );

        if (! $response->successful()) {
            throw new RuntimeException('Gagal mencari pengguna di Keycloak.');
        }

        $data = $response->json();
        if (! is_array($data) || count($data) === 0) {
            return null;
        }

        $u = $data[0];

        return [
            'id' => (string) ($u['id'] ?? ''),
            'email' => (string) ($u['email'] ?? ''),
            'emailVerified' => (bool) ($u['emailVerified'] ?? false),
        ];
    }

    private function setPassword(string $userId, string $password): void
    {
        $client = $this->adminHttp();
        $response = $client->put(
            $this->adminBaseUrl().'/admin/realms/'.rawurlencode($this->realm()).'/users/'.$userId.'/reset-password',
            [
                'type' => 'password',
                'value' => $password,
                'temporary' => false,
            ]
        );

        if (! $response->successful()) {
            throw new RuntimeException('Gagal mengatur kata sandi.');
        }
    }

    private function adminHttp(): PendingRequest
    {
        $token = $this->getAdminToken();

        return Http::baseUrl($this->adminBaseUrl())
            ->withToken($token)
            ->acceptJson()
            ->asJson()
            ->timeout(15);
    }

    private function getAdminToken(): string
    {
        $response = Http::asForm()
            ->timeout(10)
            ->post($this->adminBaseUrl().'/realms/master/protocol/openid-connect/token', [
                'grant_type' => 'password',
                'client_id' => $this->adminClientId(),
                'username' => $this->adminUser(),
                'password' => $this->adminPassword(),
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Tidak dapat mengautentikasi admin Keycloak.');
        }

        $token = $response->json('access_token');
        if (! is_string($token) || $token === '') {
            throw new RuntimeException('Token admin Keycloak kosong.');
        }

        return $token;
    }

    private function adminBaseUrl(): string
    {
        return rtrim((string) config('services.keycloak.admin_base_url', 'http://keycloak:8080'), '/');
    }

    private function realm(): string
    {
        return (string) config('services.keycloak.realm', 'warung');
    }

    private function adminClientId(): string
    {
        return (string) config('services.keycloak.admin_client_id', 'admin-cli');
    }

    private function adminUser(): string
    {
        return (string) config('services.keycloak.admin_user', 'admin');
    }

    private function adminPassword(): string
    {
        return (string) config('services.keycloak.admin_password', 'admin');
    }
}
