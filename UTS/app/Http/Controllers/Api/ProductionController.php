<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ProductionOrder;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ProductionController extends Controller
{
    public function index(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        return response()->json(['status' => 'sukses', 'data' => ProductionOrder::where('team_id', $team->id)->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $validated = $request->validate([
            'product_sku' => 'required|string|max:100',
            'quantity' => 'required|integer|min:1',
            'status' => 'nullable|string',
        ]);
        $validated['team_id'] = $team->id;
        $order = ProductionOrder::create($validated);

        return response()->json(['status' => 'sukses', 'pesan' => 'Perintah produksi berhasil dibuat.', 'data' => $order], Response::HTTP_CREATED);
    }
}
