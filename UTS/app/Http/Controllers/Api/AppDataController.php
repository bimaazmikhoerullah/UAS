<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CompanySetting;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Penyimpanan dokumen UI frontend di database workspace (company_settings).
 *
 * Data yang belum memiliki endpoint khusus (pengaturan tampilan, jadwal shift,
 * riwayat mutasi, dll.) disimpan sebagai JSON di bawah prefiks `app:`.
 * Kunci cadangan seperti `cashier_pin_hash` tidak pernah disentuh.
 */
class AppDataController extends Controller
{
    private const KEY_PREFIX = 'app:';

    private const WORKSPACE_KEY = 'workspace';

    public function index(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        $setting = CompanySetting::query()
            ->where('team_id', $team->getKey())
            ->where('key', self::KEY_PREFIX.self::WORKSPACE_KEY)
            ->first();

        $data = $this->decode($setting?->value);

        return response()->json([
            'status' => 'sukses',
            'data' => is_array($data) ? $data : [],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $validated = $request->validate([
            'data' => ['required', 'array'],
        ]);

        DB::transaction(function () use ($team, $validated) {
            CompanySetting::updateOrCreate(
                ['team_id' => $team->getKey(), 'key' => self::KEY_PREFIX.self::WORKSPACE_KEY],
                ['value' => json_encode($validated['data'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]
            );
        });

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Data aplikasi berhasil disimpan.',
        ]);
    }

    public function destroy(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        CompanySetting::query()
            ->where('team_id', $team->getKey())
            ->where('key', self::KEY_PREFIX.self::WORKSPACE_KEY)
            ->delete();

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Data aplikasi berhasil dihapus.',
        ]);
    }

    private function decode(mixed $value): mixed
    {
        if ($value === null) {
            return null;
        }

        $decoded = json_decode((string) $value, true);

        return json_last_error() === JSON_ERROR_NONE ? $decoded : $value;
    }
}
