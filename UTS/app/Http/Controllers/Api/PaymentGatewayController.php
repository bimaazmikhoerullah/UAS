<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PaymentGateway;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PaymentGatewayController extends Controller
{
    public function index(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        return response()->json(['status' => 'sukses', 'data' => PaymentGateway::where('team_id', $team->id)->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $validated = $request->validate([
            'gateway_name' => 'required|string|max:50',
            'is_active' => 'boolean',
            'credentials' => 'nullable|array',
        ]);
        $validated['team_id'] = $team->id;

        // Gabungkan kredensial baru di atas yang tersimpan: field yang
        // dikosongkan pada form tidak menghapus secret yang sudah ada
        // (UI sengaja tidak pernah menampilkan nilai kredensial tersimpan).
        $submittedCredentials = array_filter(
            $validated['credentials'] ?? [],
            fn ($value) => $value !== null && $value !== ''
        );
        $existing = PaymentGateway::where('team_id', $team->id)
            ->where('gateway_name', $validated['gateway_name'])
            ->first();
        $validated['credentials'] = array_merge($existing?->credentials ?? [], $submittedCredentials);

        $gateway = PaymentGateway::updateOrCreate(
            ['team_id' => $team->id, 'gateway_name' => $validated['gateway_name']],
            $validated
        );

        return response()->json(['status' => 'sukses', 'pesan' => 'Payment gateway berhasil dikonfigurasi.', 'data' => $gateway], Response::HTTP_CREATED);
    }
}
