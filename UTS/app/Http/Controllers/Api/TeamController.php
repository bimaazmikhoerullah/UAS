<?php

namespace App\Http\Controllers\Api;

use App\Actions\Teams\CreateTeam;
use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreTeamInvitationRequest;
use App\Http\Requests\Api\StoreTeamRequest;
use App\Http\Requests\Api\UpdateTeamMemberRequest;
use App\Http\Resources\TeamInvitationResource;
use App\Http\Resources\TeamMemberResource;
use App\Http\Resources\TeamResource;
use App\Models\TeamInvitation;
use App\Models\User;
use App\Notifications\Teams\TeamInvitation as TeamInvitationNotification;
use App\Services\Audit\AuditLogger;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Notification;
use Symfony\Component\HttpFoundation\Response;

class TeamController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    /**
     * Detail workspace aktif.
     */
    public function show(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $user = $request->user();
        $membership = $user->teams()->whereKey($team->getKey())->first();

        return response()->json([
            'data' => array_merge((new TeamResource($membership))->resolve(), [
                'members_count' => $team->memberships()->where('status', MembershipStatus::Active->value)->count(),
                'pending_invitations_count' => $team->invitations()->whereNull('accepted_at')->count(),
            ]),
        ]);
    }

    /**
     * Buat workspace/outlet baru milik user yang login (ia menjadi owner).
     * Frontend memakai ini sebagai pembuatan outlet baru.
     */
    public function store(StoreTeamRequest $request): JsonResponse
    {
        $user = $request->user();
        $team = app(CreateTeam::class)->handle($user, (string) $request->validated('name'));

        $this->auditLogger->log(
            'team.created',
            $team,
            [],
            $team->only(['name', 'slug', 'is_personal']),
            description: 'Workspace/outlet baru dibuat.',
        );

        $teamWithPivot = $user->teams()->whereKey($team->getKey())->first();

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Outlet/workspace berhasil dibuat.',
            'data' => (new TeamResource($teamWithPivot))->resolve(),
        ], Response::HTTP_CREATED);
    }

    /**
     * Daftar anggota workspace aktif.
     */
    public function members(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        $members = $team->memberships()
            ->with('user')
            ->orderBy('id')
            ->get();

        return response()->json([
            'data' => TeamMemberResource::collection($members)->resolve(),
        ]);
    }

    /**
     * Ubah role anggota workspace.
     */
    public function updateMember(UpdateTeamMemberRequest $request, User $user): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        Gate::authorize('updateMember', $team);

        $membership = $team->memberships()->where('user_id', $user->getKey())->firstOrFail();
        $oldRole = $membership->role;
        $newRole = TeamRole::from((string) $request->validated('role'));

        $membership->update(['role' => $newRole]);

        $this->auditLogger->log(
            'team.member.role_changed',
            $membership,
            ['role' => $oldRole->value],
            ['role' => $newRole->value, 'user_id' => $user->getKey()],
            description: 'Role anggota workspace diubah.',
        );

        return response()->json([
            'message' => 'Role anggota berhasil diubah.',
            'data' => (new TeamMemberResource($membership->fresh('user')))->resolve(),
        ]);
    }

    /**
     * Keluarkan anggota dari workspace.
     */
    public function removeMember(Request $request, User $user): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        Gate::authorize('removeMember', $team);

        abort_if($team->owner()?->is($user), 403, 'Owner workspace tidak dapat dikeluarkan.');

        $membership = $team->memberships()->where('user_id', $user->getKey())->firstOrFail();
        $membership->delete();

        if ($user->isCurrentTeam($team)) {
            $fallback = $user->personalTeam() ?? $user->teams()->first();

            if ($fallback !== null) {
                $user->switchTeam($fallback);
            }
        }

        $this->auditLogger->log(
            'team.member.removed',
            $membership,
            ['user_id' => $user->getKey(), 'role' => $membership->role->value],
            [],
            description: 'Anggota dikeluarkan dari workspace.',
        );

        return response()->json([
            'message' => 'Anggota berhasil dikeluarkan dari workspace.',
        ]);
    }

    /**
     * Daftar undangan workspace aktif.
     */
    public function invitations(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        Gate::authorize('inviteMember', $team);

        $invitations = $team->invitations()
            ->with('inviter')
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'data' => TeamInvitationResource::collection($invitations)->resolve(),
        ]);
    }

    /**
     * Buat undangan baru.
     */
    public function storeInvitation(StoreTeamInvitationRequest $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        Gate::authorize('inviteMember', $team);

        $invitation = $team->invitations()->create([
            'email' => $request->validated('email'),
            'role' => TeamRole::from((string) $request->validated('role')),
            'invited_by' => $request->user()->getKey(),
            'expires_at' => now()->addDays(3),
        ]);

        Notification::route('mail', $invitation->email)
            ->notify(new TeamInvitationNotification($invitation));

        $this->auditLogger->log(
            'team.invitation.created',
            $invitation,
            [],
            ['email' => $invitation->email, 'role' => $invitation->role->value],
            description: 'Undangan anggota workspace dibuat.',
        );

        return response()->json([
            'message' => 'Undangan berhasil dikirim.',
            'data' => (new TeamInvitationResource($invitation->load('inviter')))->resolve(),
        ], Response::HTTP_CREATED);
    }

    /**
     * Batalkan undangan.
     */
    public function destroyInvitation(TeamInvitation $invitation): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        abort_unless((int) $invitation->team_id === (int) $team->getKey(), 404);

        Gate::authorize('cancelInvitation', $team);

        $invitation->delete();

        $this->auditLogger->log(
            'team.invitation.cancelled',
            $invitation,
            ['email' => $invitation->email, 'role' => $invitation->role->value],
            [],
            description: 'Undangan anggota workspace dibatalkan.',
        );

        return response()->json([
            'message' => 'Undangan berhasil dibatalkan.',
        ]);
    }
}
