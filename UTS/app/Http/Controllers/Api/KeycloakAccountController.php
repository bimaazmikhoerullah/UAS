<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\AccountVerificationTokenManager;
use App\Services\Auth\KeycloakAdminClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * Alur akun (daftar, pulihkan sandi, verifikasi email) yang dijalankan
 * lewat Keycloak Admin API. Kredensial admin tidak pernah dikirim ke frontend.
 *
 * Endpoint yang memutar akun hanya menerima identitas dari principal token
 * (guard `api`); field identitas bebas di body tidak pernah dipakai.
 */
class KeycloakAccountController extends Controller
{
    public function __construct(
        private readonly KeycloakAdminClient $keycloak,
        private readonly AccountVerificationTokenManager $verificationTokens,
    ) {}

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        try {
            $this->keycloak->registerUser(
                $validated['email'],
                $validated['password'],
                $validated['full_name']
            );

            // Email verifikasi bersifat best-effort bila SMTP belum dikonfigurasi.
            try {
                $this->keycloak->sendVerifyEmail($validated['email']);
            } catch (RuntimeException) {
                // Akun tetap aktif; verifikasi bisa dikirim ulang dari UI.
            }
        } catch (RuntimeException $e) {
            if ((int) $e->getCode() === 409) {
                return $this->registrationResponse($validated['email']);
            }

            return $this->problem($e->getMessage(), 422);
        }

        return $this->registrationResponse($validated['email']);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ]);

        // Respons sengaja seragam, terlepas dari email terdaftar atau tidak.
        $this->trySend(fn () => $this->keycloak->sendPasswordResetEmail($validated['email']));

        return response()->json([
            'status' => 'sukses',
            'data' => ['email' => strtolower(trim($validated['email']))],
        ]);
    }

    public function resendVerification(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $subject = $this->keycloakSubject($user);
        if ($subject === null) {
            return $this->problem('Identitas Keycloak tidak ditemukan pada principal.', 422);
        }

        $email = strtolower(trim((string) $user->email));
        $verificationToken = $this->verificationTokens->issue($user, $email);

        return response()->json([
            'status' => 'sukses',
            'data' => [
                'email' => $email,
                'delivered' => $this->trySend(fn () => $this->keycloak->sendVerifyEmailById($subject)),
                'verification_token' => $verificationToken,
            ],
        ]);
    }

    public function updateEmail(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $subject = $this->keycloakSubject($user);
        if ($subject === null) {
            return $this->problem('Identitas Keycloak tidak ditemukan pada principal.', 422);
        }

        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ]);

        $newEmail = strtolower(trim($validated['email']));
        if ($newEmail === strtolower(trim((string) $user->email))) {
            return $this->problem('Email baru harus berbeda dari email saat ini.', 422);
        }

        try {
            $updated = $this->keycloak->setUserEmailById($subject, $newEmail);
        } catch (RuntimeException $e) {
            return $this->problem($e->getMessage(), 422);
        }

        $user->forceFill(['email' => $newEmail])->save();
        $verificationToken = $this->verificationTokens->issue($user, $newEmail);

        return response()->json([
            'status' => 'sukses',
            'data' => [
                'email' => (string) $updated['email'],
                'verification_token' => $verificationToken,
            ],
        ]);
    }

    public function verifyEmail(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $subject = $this->keycloakSubject($user);
        if ($subject === null) {
            return $this->problem('Identitas Keycloak tidak ditemukan pada principal.', 422);
        }

        $validated = $request->validate([
            'token' => ['required', 'string', 'max:255'],
        ]);

        $verifiedEmail = $this->verificationTokens->consume($user, $validated['token']);
        if ($verifiedEmail === null) {
            return $this->problem('Token verifikasi tidak valid atau sudah kedaluwarsa.', 422);
        }

        try {
            $this->keycloak->markEmailVerifiedById($subject);
        } catch (RuntimeException $e) {
            return $this->problem($e->getMessage(), 422);
        }

        $user->forceFill(['email' => $verifiedEmail, 'email_verified_at' => now()])->save();

        return response()->json([
            'status' => 'sukses',
            'data' => ['email' => $verifiedEmail],
        ]);
    }

    /**
     * Pengiriman email bersifat best-effort karena SMTP bisa belum dikonfigurasi.
     */
    private function trySend(callable $send): bool
    {
        try {
            $send();

            return true;
        } catch (RuntimeException) {
            return false;
        }
    }

    private function keycloakSubject(User $user): ?string
    {
        return is_string($user->keycloak_id) && $user->keycloak_id !== ''
            ? $user->keycloak_id
            : null;
    }

    /**
     * Respons pendaftaran sengaja identik untuk email baru maupun duplikat
     * agar tidak membocorkan apakah sebuah email terdaftar (B.1).
     */
    private function registrationResponse(string $email): JsonResponse
    {
        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Jika email belum terdaftar, tautan verifikasi telah dikirim.',
            'data' => ['email' => strtolower(trim($email))],
        ], 201);
    }

    private function problem(string $detail, int $status): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => $status === 422 ? 'Unprocessable Entity' : 'Bad Request',
            'status' => $status,
            'detail' => $detail,
            'instance' => request()->fullUrl(),
        ], $status, ['Content-Type' => 'application/problem+json']);
    }
}
