<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreShiftSwapRequest;
use App\Http\Requests\Api\UpdateShiftSwapRequest;
use App\Http\Resources\ShiftSwapRequestResource;
use App\Models\ShiftSwapRequest;
use App\Services\Audit\AuditLogger;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class ShiftSwapRequestController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(): JsonResponse
    {
        Gate::authorize('viewInventory');

        $requests = ShiftSwapRequest::query()->latest()->get();

        return response()->json([
            'status' => 'sukses',
            'data' => ShiftSwapRequestResource::collection($requests)->resolve(),
        ]);
    }

    public function store(StoreShiftSwapRequest $request): JsonResponse
    {
        Gate::authorize('createOrders');

        $validated = $request->validated();
        $validated['team_id'] = app(TeamContext::class)->requireTeam()->getKey();
        $validated['status'] = 'pending';

        $swapRequest = ShiftSwapRequest::create($validated);

        $this->auditLogger->log(
            'shift_swap.created',
            $swapRequest,
            [],
            $swapRequest->only(['requester_name', 'target_peer_name', 'status']),
            description: 'Pengajuan tukar shift dibuat.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Pengajuan tukar shift berhasil dibuat.',
            'data' => (new ShiftSwapRequestResource($swapRequest))->resolve(),
        ], Response::HTTP_CREATED);
    }

    public function update(UpdateShiftSwapRequest $request, ShiftSwapRequest $shiftSwapRequest): JsonResponse
    {
        Gate::authorize('createOrders');

        $team = app(TeamContext::class)->requireTeam();
        abort_unless((int) $shiftSwapRequest->team_id === (int) $team->getKey(), Response::HTTP_NOT_FOUND);

        if ($shiftSwapRequest->status !== 'pending') {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Unprocessable Entity',
                'status' => Response::HTTP_UNPROCESSABLE_ENTITY,
                'detail' => "Pengajuan tukar shift sudah berstatus {$shiftSwapRequest->status} dan tidak dapat diubah lagi.",
                'instance' => request()->fullUrl(),
            ], Response::HTTP_UNPROCESSABLE_ENTITY, ['Content-Type' => 'application/problem+json']);
        }

        $oldValues = $shiftSwapRequest->only(['status']);
        $shiftSwapRequest->update($request->validated());
        $shiftSwapRequest->refresh();

        $this->auditLogger->log(
            'shift_swap.decided',
            $shiftSwapRequest,
            $oldValues,
            $shiftSwapRequest->only(['status', 'reviewer_name']),
            description: 'Pengajuan tukar shift dievaluasi.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Pengajuan tukar shift berhasil diperbarui.',
            'data' => (new ShiftSwapRequestResource($shiftSwapRequest))->resolve(),
        ]);
    }
}
