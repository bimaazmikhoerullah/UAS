<?php

namespace App\Services\Auth;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Token verifikasi email sekali pakai untuk principal yang terautentikasi.
 *
 * Hanya hash SHA-256 yang disimpan di database. Token plaintext dikembalikan
 * sekali kepada pemiliknya dan tidak dapat dipulihkan dari database.
 */
class AccountVerificationTokenManager
{
    private const TTL_MINUTES = 30;

    /**
     * Terbitkan token baru untuk (email, principal) dan cabut token lama.
     */
    public function issue(User $user, string $email): string
    {
        $email = strtolower(trim($email));
        $plainToken = Str::random(64);
        $issuedAt = now();

        DB::transaction(function () use ($user, $email, $plainToken, $issuedAt): void {
            DB::table('account_verification_tokens')
                ->where('user_id', $user->getKey())
                ->delete();

            DB::table('account_verification_tokens')->insert([
                'team_id' => $user->current_team_id,
                'user_id' => $user->getKey(),
                'email' => $email,
                'token_hash' => $this->hash($plainToken),
                'expires_at' => $issuedAt->copy()->addMinutes(self::TTL_MINUTES),
                'used_at' => null,
                'created_at' => $issuedAt,
                'updated_at' => $issuedAt,
            ]);
        });

        return $plainToken;
    }

    /**
     * Konsumsi token hanya jika masih berlaku dan menjadi milik principal ini.
     *
     * @return string|null email yang diverifikasi, atau null jika token invalid
     */
    public function consume(User $user, string $plainToken): ?string
    {
        $hashedToken = $this->hash($plainToken);

        return DB::transaction(function () use ($user, $hashedToken): ?string {
            $record = DB::table('account_verification_tokens')
                ->where('token_hash', $hashedToken)
                ->where('user_id', $user->getKey())
                ->whereNull('used_at')
                ->where('expires_at', '>', now())
                ->lockForUpdate()
                ->first();

            if ($record === null) {
                return null;
            }

            DB::table('account_verification_tokens')
                ->where('id', $record->id)
                ->update(['used_at' => now()]);

            return strtolower(trim((string) $record->email));
        });
    }

    private function hash(string $plainToken): string
    {
        return hash('sha256', $plainToken);
    }
}
