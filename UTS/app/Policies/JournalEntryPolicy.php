<?php

namespace App\Policies;

use App\Enums\TeamPermission;
use App\Models\JournalEntry;
use App\Models\User;
use App\Services\Tenancy\TeamContext;

class JournalEntryPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ViewFinance);
    }

    public function view(User $user, JournalEntry $entry): bool
    {
        return $this->allowed($user, TeamPermission::ViewFinance) && $this->owns($entry);
    }

    public function create(User $user): bool
    {
        return $this->allowed($user, TeamPermission::ManageFinance);
    }

    private function allowed(User $user, TeamPermission $permission): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null && $user->hasTeamPermission($team, $permission);
    }

    private function owns(JournalEntry $entry): bool
    {
        return (int) $entry->team_id === app(TeamContext::class)->id();
    }
}
