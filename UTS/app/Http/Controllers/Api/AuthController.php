<?php

namespace App\Http\Controllers\Api;

use App\Enums\TeamPermission;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\CompanySetting;
use App\Models\Team;
use App\Models\User;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

/**
 * @resourceCollectionPaths("/api/v1/auth")
 */
class AuthController extends Controller
{
    /**
     * Login dengan email/password menggunakan Keycloak.
     *
     * POST /api/v1/auth/login
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $email = $request->validated('email');
        $password = $request->validated('password');

        // Cari user berdasarkan email
        $user = User::where('email', strtolower($email))->first();

        if ($user === null) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Unauthorized',
                'status' => 401,
                'detail' => 'Email atau password salah.',
            ], 401, ['Content-Type' => 'application/problem+json']);
        }

        // Validasi password menggunakan Hash::check
        // Password di-hash oleh Keycloak saat auto-provisioning (bcrypt)
        if (! Hash::check($password, $user->password)) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Unauthorized',
                'status' => 401,
                'detail' => 'Email atau password salah.',
            ], 401, ['Content-Type' => 'application/problem+json']);
        }

        // Login berhasil! Buat token manual untuk user ini
        // Gunakan UUID sebagai payload token sederhana
        $tokenId = bin2hex(random_bytes(32));
        $ttl = config('auth.token_ttl', 1440); // menit

        // Simpan token manual ke database atau gunakan Laravel's built-in token system
        // Jika menggunakan Laravel's session-based approach:
        Auth::login($user);

        // Buat token access manual dengan ID unik
        $accessToken = $tokenId; // Token sederhana, bisa pakai JWT library jika perlu

        return response()->json([
            'status' => 'success',
            'data' => [
                'user' => new UserResource($user),
                'access_token' => $accessToken,
                'token_type' => 'Bearer',
                'expires_in' => $ttl * 60, // konversi menit ke detik
            ],
        ]);
    }

    /**
     * Logout dan cabut token.
     *
     * POST /api/v1/auth/logout
     */
    public function logout(Request $request): JsonResponse
    {
        Auth::logout();

        return response()->json([
            'status' => 'success',
            'message' => 'Logout berhasil.',
        ]);
    }

    /**
     * Dapatkan data user yang sedang terautentikasi.
     *
     * GET /api/v1/auth/me
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        $team = app(TeamContext::class)->team();
        $role = $team ? $user->teamRole($team) : null;
        $permissions = $role !== null
            ? array_map(fn ($permission) => $permission->value, $role->permissions())
            : [];

        return response()->json([
            'status' => 'success',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'email_verified_at' => $user->email_verified_at?->toISOString(),
                'keycloak_linked' => $user->keycloak_id !== null,
                'created_at' => $user->created_at?->toISOString(),
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'keycloak_linked' => $user->keycloak_id !== null,
                ],
                'team' => $team ? [
                    'id' => $team->id,
                    'name' => $team->name,
                    'slug' => $team->slug,
                    'is_personal' => (bool) $team->is_personal,
                    'role' => $role?->value,
                    'role_label' => $role?->label(),
                    'permissions' => $permissions,
                    'is_current' => true,
                ] : null,
                'role' => $role?->value,
                'permissions' => $permissions,
            ],
        ]);
    }

    /**
     * Daftar workspace milik user terautentikasi.
     *
     * GET /api/v1/auth/teams
     */
    public function teams(Request $request): JsonResponse
    {
        $user = $request->user();
        $teams = $user->teams()->get();

        return response()->json([
            'status' => 'success',
            'data' => $teams->map(fn (Team $team) => [
                'id' => $team->id,
                'name' => $team->name,
                'slug' => $team->slug,
                'role' => $team->members()->first()->pivot->role,
                'is_personal' => $team->is_personal,
            ]),
        ]);
    }

    /**
     * Ganti workspace aktif.
     *
     * POST /api/v1/auth/switch-team
     */
    public function switchTeam(Request $request): JsonResponse
    {
        $request->validate([
            'team' => ['required', 'string'],
        ]);

        $user = $request->user();
        $team = Team::where('slug', $request->input('team'))->first();

        if ($team === null || ! $user->belongsToTeam($team)) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Forbidden',
                'status' => 403,
                'detail' => 'Anda tidak berasal dari workspace ini.',
            ], 403, ['Content-Type' => 'application/problem+json']);
        }

        $user->switchTeam($team);

        $role = $user->teamMemberships()
            ->where('team_id', $team->id)
            ->first()?->role;

        return response()->json([
            'status' => 'success',
            'data' => [
                'slug' => $team->slug,
                'name' => $team->name,
                'role' => $role,
            ],
        ]);
    }

    /**
     * Cek status apakah PIN kasir sudah dikonfigurasi pada workspace aktif.
     *
     * GET /api/v1/auth/pin
     */
    public function getPin(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $user = $request->user();

        $setting = CompanySetting::query()
            ->where('team_id', $team->getKey())
            ->where('key', 'cashier_pin_hash')
            ->first();

        if (($setting === null || (string) $setting->value === '') && $user !== null) {
            $teamIds = $user->teams()->pluck('teams.id');
            if ($teamIds->isNotEmpty()) {
                $setting = CompanySetting::query()
                    ->whereIn('team_id', $teamIds)
                    ->where('key', 'cashier_pin_hash')
                    ->orderByDesc('updated_at')
                    ->first();
            }
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'pin_configured' => $setting !== null && (string) $setting->value !== '',
            ],
        ]);
    }

    /**
     * Simpan atau perbarui PIN kasir (6 digit) pada workspace aktif & cabang milik user.
     *
     * POST /api/v1/auth/pin
     */
    public function savePin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pin' => ['required', 'string', 'digits:6'],
        ]);

        $team = app(TeamContext::class)->requireTeam();
        $user = $request->user();

        if ($user === null || ! $user->hasTeamPermission($team, TeamPermission::ManageSettings)) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Forbidden',
                'status' => 403,
                'detail' => 'Hanya Admin atau Owner yang dapat mengatur PIN kasir.',
            ], 403, ['Content-Type' => 'application/problem+json']);
        }

        $hashedPin = Hash::make($validated['pin']);

        $teamIds = collect([$team->getKey()]);
        if ($user !== null) {
            $teamIds = $teamIds->merge($user->teams()->pluck('teams.id'))->unique()->values();
        }

        foreach ($teamIds as $teamId) {
            CompanySetting::updateOrCreate(
                [
                    'team_id' => $teamId,
                    'key' => 'cashier_pin_hash',
                ],
                [
                    'value' => $hashedPin,
                ]
            );
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'pin_configured' => true,
            ],
            'message' => 'PIN kasir berhasil disimpan.',
        ]);
    }

    /**
     * Verifikasi PIN kasir 6 digit terhadap hash yang tersimpan di database.
     *
     * POST /api/v1/auth/pin/verify
     */
    public function verifyPin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pin' => ['required', 'string', 'digits:6'],
        ]);

        $team = app(TeamContext::class)->requireTeam();
        $user = $request->user();

        $setting = CompanySetting::query()
            ->where('team_id', $team->getKey())
            ->where('key', 'cashier_pin_hash')
            ->first();

        if (($setting === null || (string) $setting->value === '') && $user !== null) {
            $teamIds = $user->teams()->pluck('teams.id');
            if ($teamIds->isNotEmpty()) {
                $setting = CompanySetting::query()
                    ->whereIn('team_id', $teamIds)
                    ->where('key', 'cashier_pin_hash')
                    ->orderByDesc('updated_at')
                    ->first();
            }
        }

        if ($setting === null || (string) $setting->value === '') {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Not Found',
                'status' => 404,
                'detail' => 'PIN kasir belum diatur. Silakan atur PIN terlebih dahulu.',
                'data' => ['valid' => false, 'pin_configured' => false],
            ], 404, ['Content-Type' => 'application/problem+json']);
        }

        if (! Hash::check($validated['pin'], (string) $setting->value)) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Forbidden',
                'status' => 403,
                'detail' => 'PIN kasir tidak sesuai. Silakan coba lagi.',
                'data' => ['valid' => false],
            ], 403, ['Content-Type' => 'application/problem+json']);
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'valid' => true,
            ],
            'message' => 'PIN kasir terverifikasi.',
        ]);
    }
}
