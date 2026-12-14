<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\IndexAuditLogRequest;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class AuditLogController extends Controller
{
    /**
     * Daftar audit log milik workspace aktif.
     */
    public function index(IndexAuditLogRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', AuditLog::class);

        $team = app(TeamContext::class)->requireTeam();
        $perPage = (int) ($request->validated('per_page') ?? 25);

        $logs = AuditLog::query()
            ->where('team_id', $team->getKey())
            ->with('user')
            ->when($request->validated('action'), fn ($query, $action) => $query->where('action', $action))
            ->when($request->validated('user_id'), fn ($query, $userId) => $query->where('user_id', $userId))
            ->when($request->validated('subject_type'), fn ($query, $type) => $query->where('subject_type', $type))
            ->when($request->validated('subject_id'), fn ($query, $id) => $query->where('subject_id', $id))
            ->when($request->validated('from'), fn ($query, $from) => $query->where('created_at', '>=', $from))
            ->when($request->validated('to'), fn ($query, $to) => $query->where('created_at', '<=', $to))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        return AuditLogResource::collection($logs)->response();
    }
}
