<?php

namespace App\Services\Tenancy;

use App\Models\Team;
use RuntimeException;

/**
 * Menyimpan workspace aktif untuk request saat ini.
 *
 * Nilai ini diisi oleh middleware ResolveTeamContext setelah memvalidasi
 * bahwa user benar-benar anggota aktif dari workspace tersebut.
 */
class TeamContext
{
    private ?Team $team = null;

    public function set(Team $team): void
    {
        $this->team = $team;
    }

    public function team(): ?Team
    {
        return $this->team;
    }

    public function id(): ?int
    {
        return $this->team?->getKey();
    }

    public function hasTeam(): bool
    {
        return $this->team !== null;
    }

    public function requireTeam(): Team
    {
        if ($this->team === null) {
            throw new RuntimeException('Workspace context belum ditetapkan.');
        }

        return $this->team;
    }

    public function clear(): void
    {
        $this->team = null;
    }
}
