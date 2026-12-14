<?php

namespace App\Services\Auth;

use App\Actions\Teams\CreateTeam;
use App\Exceptions\Auth\InvalidTokenException;
use App\Models\Team;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class KeycloakUserResolver
{
    public function __construct(private readonly CreateTeam $createTeam) {}

    /**
     * Temukan atau buat user lokal dari claims Keycloak.
     *
     * @param  array<string, mixed>  $claims
     *
     * @throws InvalidTokenException
     */
    public function resolve(array $claims): User
    {
        $subject = (string) ($claims['sub'] ?? '');

        if ($subject === '') {
            throw InvalidTokenException::invalid('Token tidak memiliki subjek (sub).');
        }

        $email = isset($claims['email']) ? strtolower(trim((string) $claims['email'])) : null;
        $name = trim((string) ($claims['name'] ?? $claims['preferred_username'] ?? ''));

        if ($name === '') {
            $name = $email !== null ? Str::before($email, '@') : 'Keycloak User';
        }

        $user = User::query()->where('keycloak_id', $subject)->first();

        if ($user === null && $email !== null) {
            $user = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();
        }

        if ($user === null) {
            if (! config('keycloak.auto_provision', true)) {
                throw InvalidTokenException::userNotFound();
            }

            $user = $this->provision($subject, $email, $name);
        }

        $this->syncProfile($user, $subject, $email, $name);
        $this->ensureTeam($user, $name);

        return $user->refresh();
    }

    private function provision(string $subject, ?string $email, string $name): User
    {
        return DB::transaction(function () use ($subject, $email, $name): User {
            $user = User::create([
                'keycloak_id' => $subject,
                'name' => $name,
                'email' => $email ?? $subject.'@keycloak.local',
                'email_verified_at' => now(),
                'password' => Str::random(64),
            ]);

            $this->createTeam->handle($user, $name."'s Team", isPersonal: true);

            return $user;
        });
    }

    private function syncProfile(User $user, string $subject, ?string $email, string $name): void
    {
        $updates = [];

        if ($user->keycloak_id !== $subject) {
            $updates['keycloak_id'] = $subject;
        }

        if ($name !== '' && $user->name !== $name) {
            $updates['name'] = $name;
        }

        if ($email !== null && strtolower((string) $user->email) !== $email) {
            $emailTaken = User::query()
                ->whereRaw('LOWER(email) = ?', [$email])
                ->whereKeyNot($user->getKey())
                ->exists();

            if (! $emailTaken) {
                $updates['email'] = $email;
            }
        }

        if ($user->email_verified_at === null) {
            $updates['email_verified_at'] = now();
        }

        if ($updates !== []) {
            $user->forceFill($updates)->save();
        }
    }

    private function ensureTeam(User $user, string $name): void
    {
        $team = $user->teams()->first();

        if ($team === null) {
            $this->createTeam->handle(
                $user,
                config('keycloak.default_team_name', $name."'s Team"),
                isPersonal: true,
            );

            return;
        }

        if ($user->current_team_id === null) {
            $user->switchTeam($team);

            return;
        }

        $currentTeam = Team::query()->find($user->current_team_id);

        if ($currentTeam === null || ! $user->belongsToTeam($currentTeam)) {
            $user->switchTeam($team);
        }
    }
}
