<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\AuditLog;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class AuditLogPolicy
{
    public function viewAny(User $user): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, TeamPermission::ViewAuditLog);
    }

    public function view(User $user, AuditLog $auditLog): bool
    {
        if (! $this->viewAny($user)) {
            return false;
        }

        return (int) $auditLog->team_id === app(TeamContext::class)->id();
    }
}
