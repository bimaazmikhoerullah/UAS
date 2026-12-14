<?php

namespace App\Services\Audit;

use App\Models\AuditLog;
use App\Models\Team;
use App\Models\User;
use App\Services\Tenancy\TeamContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Throwable;

class AuditLogger
{
    /**
     * Catat aktivitas sensitif tanpa pernah menggagalkan operasi bisnis.
     *
     * @param  array<string, mixed>  $oldValues
     * @param  array<string, mixed>  $newValues
     */
    public function log(
        string $action,
        ?Model $subject = null,
        array $oldValues = [],
        array $newValues = [],
        ?Team $team = null,
        ?User $user = null,
        ?string $description = null,
    ): ?AuditLog {
        try {
            $request = request();
            $actor = $user ?? Auth::user();

            return AuditLog::create([
                'team_id' => $team?->getKey() ?? app(TeamContext::class)->id(),
                'user_id' => $actor?->getKey(),
                'action' => $action,
                'subject_type' => $subject !== null ? $subject::class : null,
                'subject_id' => $subject?->getKey() !== null ? (string) $subject->getKey() : null,
                'description' => $description,
                'old_values' => $oldValues !== [] ? $oldValues : null,
                'new_values' => $newValues !== [] ? $newValues : null,
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (Throwable $exception) {
            Log::warning('Gagal menulis audit log.', [
                'action' => $action,
                'error' => $exception->getMessage(),
            ]);

            return null;
        }
    }
}
