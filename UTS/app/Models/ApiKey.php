<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTeam;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * @property string|null $key_hash
 * @property list<string>|null $scopes
 */
class ApiKey extends Model
{
    use BelongsToTeam;

    public const PREFIX = 'wrg_live_';

    public const SCOPE_DEVELOPER_KEYS_READ = 'developer.keys.read';

    public const SCOPE_DEVELOPER_KEYS_WRITE = 'developer.keys.write';

    public const SCOPE_DEVELOPER_WEBHOOKS_READ = 'developer.webhooks.read';

    public const SCOPE_DEVELOPER_WEBHOOKS_WRITE = 'developer.webhooks.write';

    /** @var list<string> */
    public const AVAILABLE_SCOPES = [
        self::SCOPE_DEVELOPER_KEYS_READ,
        self::SCOPE_DEVELOPER_KEYS_WRITE,
        self::SCOPE_DEVELOPER_WEBHOOKS_READ,
        self::SCOPE_DEVELOPER_WEBHOOKS_WRITE,
    ];

    protected $fillable = [
        'team_id',
        'name',
        'prefix',
        'key_hash',
        'scopes',
        'last_used_at',
        'revoked_at',
        'is_active',
    ];

    /** @var list<string> */
    protected $hidden = ['key', 'key_hash'];

    protected function casts(): array
    {
        return [
            'scopes' => 'array',
            'last_used_at' => 'datetime',
            'revoked_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @param  list<string>  $scopes
     * @return array{0: self, 1: string}
     */
    public static function issueForTeam(int $teamId, string $name, array $scopes): array
    {
        $plainTextKey = self::PREFIX.Str::random(40);
        $normalizedScopes = array_values(array_unique($scopes));

        if ($normalizedScopes === []) {
            $normalizedScopes = self::AVAILABLE_SCOPES;
        }

        $apiKey = static::create([
            'team_id' => $teamId,
            'name' => $name,
            'prefix' => self::publicPrefix($plainTextKey),
            'key_hash' => self::hash($plainTextKey),
            'scopes' => $normalizedScopes,
        ]);

        return [$apiKey, $plainTextKey];
    }

    public static function hash(string $plainTextKey): string
    {
        return hash('sha256', $plainTextKey);
    }

    public static function findByPlainTextKey(string $plainTextKey): ?self
    {
        // Lookup memakai hash sehingga API key lama yang tidak punya prefix
        // `wrg_live_` (hasil migrasi dari kolom `key`) tetap dapat dipakai.
        $providedHash = self::hash($plainTextKey);
        $candidate = static::query()->where('key_hash', $providedHash)->first();

        if ($candidate === null) {
            return null;
        }

        if (! hash_equals((string) $candidate->key_hash, $providedHash)) {
            return null;
        }

        return $candidate;
    }

    public function hasScope(string $scope): bool
    {
        return in_array($scope, $this->scopes ?? [], true);
    }

    public function isRevoked(): bool
    {
        return $this->revoked_at !== null;
    }

    public function markUsed(): void
    {
        $this->forceFill(['last_used_at' => now()])->save();
    }

    public function revoke(): bool
    {
        if ($this->isRevoked()) {
            return false;
        }

        return $this->forceFill(['revoked_at' => now()])->save();
    }

    /**
     * @return array{0: self, 1: string}
     */
    public function rotate(): array
    {
        $plainTextKey = self::PREFIX.Str::random(40);

        $this->forceFill([
            'prefix' => self::publicPrefix($plainTextKey),
            'key_hash' => self::hash($plainTextKey),
            'revoked_at' => null,
        ])->save();

        return [$this, $plainTextKey];
    }

    private static function publicPrefix(string $plainTextKey): string
    {
        return substr($plainTextKey, 0, 16);
    }
}
