<?php

namespace App\Models\Concerns;

use App\Models\Team;
use App\Services\Tenancy\TeamContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Membatasi query dan pembuatan model ke workspace (team) yang aktif.
 *
 * Scope hanya aktif jika TeamContext memiliki team. Saat console command
 * (misalnya outbox processor) berjalan tanpa konteks, scope tidak dipasang
 * agar semua data tetap bisa diproses.
 */
trait BelongsToTeam
{
    public static function bootBelongsToTeam(): void
    {
        static::addGlobalScope('team', function (Builder $builder): void {
            $context = app(TeamContext::class);

            if ($context->hasTeam()) {
                $builder->where(
                    $builder->getModel()->getTable().'.team_id',
                    $context->id(),
                );
            }
        });

        static::creating(function (Model $model): void {
            if ($model->getAttribute('team_id') !== null) {
                return;
            }

            $context = app(TeamContext::class);

            if ($context->hasTeam()) {
                $model->setAttribute('team_id', $context->id());
            }
        });
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    /**
     * @param  Builder<static>  $query
     * @return Builder<static>
     */
    public function scopeForTeam(Builder $query, Team|int $team): Builder
    {
        $teamId = $team instanceof Team ? $team->getKey() : $team;

        return $query->withoutGlobalScope('team')->where($query->getModel()->getTable().'.team_id', $teamId);
    }
}
