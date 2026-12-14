<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\UpdateShiftRuleRequest;
use App\Http\Resources\ShiftRuleResource;
use App\Models\ShiftRule;
use App\Services\Audit\AuditLogger;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class ShiftRuleController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function show(): JsonResponse
    {
        Gate::authorize('viewInventory');

        $team = app(TeamContext::class)->requireTeam();
        $rules = ShiftRule::where('team_id', $team->getKey())->first();

        if (! $rules) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Shift Rules Not Found',
                'status' => Response::HTTP_NOT_FOUND,
                'detail' => 'Aturan shift workspace ini belum dikonfigurasi.',
                'instance' => request()->fullUrl(),
            ], Response::HTTP_NOT_FOUND, ['Content-Type' => 'application/problem+json']);
        }

        return response()->json([
            'status' => 'sukses',
            'data' => (new ShiftRuleResource($rules))->resolve(),
        ]);
    }

    public function update(UpdateShiftRuleRequest $request): JsonResponse
    {
        Gate::authorize('manageSettings');

        $team = app(TeamContext::class)->requireTeam();
        $validated = $request->validated();

        $existing = ShiftRule::where('team_id', $team->getKey())->first();
        $oldValues = $existing?->only([
            'late_tolerance_minutes',
            'early_checkin_minutes',
            'require_swap_h1',
            'gps_radius_meters',
        ]) ?? [];

        $rules = ShiftRule::updateOrCreate(
            ['team_id' => $team->getKey()],
            $validated
        );

        $this->auditLogger->log(
            'shift_rules.updated',
            $rules,
            $oldValues,
            $rules->only([
                'late_tolerance_minutes',
                'early_checkin_minutes',
                'require_swap_h1',
                'gps_radius_meters',
            ]),
            description: 'Aturan shift workspace diperbarui.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Aturan shift berhasil disimpan.',
            'data' => (new ShiftRuleResource($rules))->resolve(),
        ]);
    }
}
