<?php

namespace App\Http\Middleware;

use App\Actions\Teams\CreateTeam;
use App\Enums\MembershipStatus;
use App\Models\Team;
use App\Models\User;
use App\Services\Tenancy\TeamContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\Response;

class ResolveTeamContext
{
    public function __construct(private readonly CreateTeam $createTeam) {}

    /**
     * Tentukan workspace aktif dari principal yang terautentikasi.
     *
     * Header X-Team-Id / X-Team-Slug hanya dipakai sebagai pemilih,
     * dan selalu diverifikasi terhadap membership aktif. Client tidak
     * bisa memilih workspace yang bukan miliknya.
     */
    public function handle(Request $request, Closure $next): Response
    {
        /** @var User|null $user */
        $user = $request->user();

        abort_if($user === null, 401);

        $team = $this->resolveTeam($request, $user);

        abort_if($team === null, 403, 'User tidak memiliki workspace aktif.');

        app(TeamContext::class)->set($team);

        URL::defaults(['current_team' => $team->slug]);

        if (! $user->isCurrentTeam($team)) {
            $user->forceFill(['current_team_id' => $team->getKey()])->save();
        }

        $request->attributes->set('team', $team);

        return $next($request);
    }

    private function resolveTeam(Request $request, User $user): ?Team
    {
        $teamId = $request->header('X-Team-Id');
        $teamSlug = $request->header('X-Team-Slug');

        if (is_string($teamId) && $teamId !== '') {
            $team = Team::query()->whereKey($teamId)->first();

            return $team !== null && $user->hasActiveMembership($team) ? $team : null;
        }

        if (is_string($teamSlug) && $teamSlug !== '') {
            $team = Team::query()->where('slug', $teamSlug)->first();

            return $team !== null && $user->hasActiveMembership($team) ? $team : null;
        }

        if ($user->current_team_id !== null) {
            $currentTeam = Team::query()->find($user->current_team_id);

            if ($currentTeam !== null && $user->hasActiveMembership($currentTeam)) {
                return $currentTeam;
            }
        }

        $team = $user->teams()
            ->wherePivot('status', MembershipStatus::Active->value)
            ->orderBy('teams.id')
            ->first();

        if ($team !== null) {
            return $team;
        }

        if ($user->teams()->exists()) {
            return null;
        }

        return $this->createTeam->handle(
            $user,
            config('keycloak.default_team_name', $user->name."'s Team"),
            isPersonal: true,
        );
    }
}
