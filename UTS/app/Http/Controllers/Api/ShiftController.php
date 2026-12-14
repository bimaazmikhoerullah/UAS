<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreStaffShiftRequest;
use App\Http\Requests\Api\UpdateStaffShiftRequest;
use App\Http\Resources\StaffShiftResource;
use App\Models\StaffShift;
use App\Services\Audit\AuditLogger;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class ShiftController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(): JsonResponse
    {
        Gate::authorize('viewInventory');

        $shifts = StaffShift::query()->orderBy('id')->get();

        return response()->json([
            'status' => 'sukses',
            'data' => StaffShiftResource::collection($shifts)->resolve(),
        ]);
    }

    public function store(StoreStaffShiftRequest $request): JsonResponse
    {
        Gate::authorize('createOrders');

        $validated = $request->validated();
        $validated['team_id'] = app(TeamContext::class)->requireTeam()->getKey();
        $validated['attendance_status'] ??= 'scheduled';

        $shift = StaffShift::create($validated);

        $this->auditLogger->log(
            'shift.created',
            $shift,
            [],
            $shift->only(['staff_name', 'shift_period', 'attendance_status']),
            description: 'Jadwal shift karyawan ditambahkan.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Jadwal shift berhasil ditambahkan.',
            'data' => (new StaffShiftResource($shift))->resolve(),
        ], Response::HTTP_CREATED);
    }

    public function update(UpdateStaffShiftRequest $request, StaffShift $shift): JsonResponse
    {
        Gate::authorize('createOrders');
        $this->ensureOwnTeam($shift);

        $oldValues = $shift->only(['staff_name', 'shift_period', 'attendance_status', 'overtime_hours']);
        $shift->update($request->validated());
        $shift->refresh();

        $this->auditLogger->log(
            'shift.updated',
            $shift,
            $oldValues,
            $shift->only(['staff_name', 'shift_period', 'attendance_status', 'overtime_hours']),
            description: 'Jadwal shift karyawan diperbarui.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Jadwal shift berhasil diperbarui.',
            'data' => (new StaffShiftResource($shift))->resolve(),
        ]);
    }

    public function destroy(StaffShift $shift): JsonResponse
    {
        Gate::authorize('createOrders');
        $this->ensureOwnTeam($shift);

        $oldValues = $shift->only(['staff_name', 'shift_period', 'attendance_status']);
        $shift->delete();

        $this->auditLogger->log(
            'shift.deleted',
            $shift,
            $oldValues,
            [],
            description: 'Jadwal shift karyawan dihapus.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Jadwal shift berhasil dihapus.',
        ]);
    }

    public function destroyAll(): JsonResponse
    {
        Gate::authorize('createOrders');

        $count = StaffShift::query()->count();
        StaffShift::query()->delete();

        $this->auditLogger->log(
            'shift.cleared',
            null,
            ['count' => $count],
            [],
            description: 'Seluruh jadwal shift workspace dikosongkan.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Seluruh jadwal shift berhasil dikosongkan.',
            'deleted' => $count,
        ]);
    }

    private function ensureOwnTeam(StaffShift $shift): void
    {
        $team = app(TeamContext::class)->requireTeam();
        abort_unless((int) $shift->team_id === (int) $team->getKey(), Response::HTTP_NOT_FOUND);
    }
}
