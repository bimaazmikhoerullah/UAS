<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AssetController extends Controller
{
    public function index(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        return response()->json(['status' => 'sukses', 'data' => Asset::where('team_id', $team->id)->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'category' => 'required|string|max:100',
            'purchase_cost' => 'required|numeric|min:0',
            'purchase_date' => 'nullable|date',
            'status' => 'nullable|string',
        ]);
        $validated['team_id'] = $team->id;
        $asset = Asset::create($validated);

        return response()->json(['status' => 'sukses', 'pesan' => 'Aset berhasil didaftarkan.', 'data' => $asset], Response::HTTP_CREATED);
    }
}
