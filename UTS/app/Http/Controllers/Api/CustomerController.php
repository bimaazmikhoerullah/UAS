<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\UpdateCustomerRequest;
use App\Models\Customer;
use App\Services\Audit\AuditLogger;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class CustomerController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        return response()->json(['status' => 'sukses', 'data' => Customer::where('team_id', $team->id)->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'loyalty_points' => 'nullable|integer|min:0',
        ]);
        $validated['team_id'] = $team->id;
        $customer = Customer::create($validated);

        return response()->json(['status' => 'sukses', 'pesan' => 'Pelanggan berhasil disimpan.', 'data' => $customer], Response::HTTP_CREATED);
    }

    /**
     * Perbarui pelanggan (PUT payload penuh / PATCH parsial).
     * Query otomatis dibatasi team aktif oleh scope BelongsToTeam,
     * sehingga pelanggan team lain terbaca sebagai tidak ditemukan.
     */
    public function update(UpdateCustomerRequest $request, string $customer): JsonResponse
    {
        $model = Customer::query()->where('id', $customer)->first();

        if (! $model) {
            return $this->customerNotFound($customer);
        }

        Gate::authorize('update', $model);

        $validated = $request->validated();
        $oldValues = $model->only(['name', 'phone', 'email', 'loyalty_points']);

        $attributes = [];

        foreach (['name', 'phone', 'email'] as $field) {
            if (array_key_exists($field, $validated)) {
                $attributes[$field] = $validated[$field];
            }
        }

        // Delta poin (mis. dari transaksi kasir) diterapkan ke poin saat ini
        // dan didahulukan atas nilai absolut bila keduanya dikirim.
        if (array_key_exists('loyalty_points_delta', $validated)) {
            $newPoints = (int) $model->loyalty_points + (int) $validated['loyalty_points_delta'];

            if ($newPoints < 0) {
                return response()->json([
                    'type' => 'about:blank',
                    'title' => 'Unprocessable Entity',
                    'status' => Response::HTTP_UNPROCESSABLE_ENTITY,
                    'detail' => 'Poin loyalitas tidak boleh negatif. Poin saat ini: '.(int) $model->loyalty_points.'.',
                    'instance' => request()->fullUrl(),
                ], Response::HTTP_UNPROCESSABLE_ENTITY, ['Content-Type' => 'application/problem+json']);
            }

            $attributes['loyalty_points'] = $newPoints;
        } elseif (array_key_exists('loyalty_points', $validated) && $validated['loyalty_points'] !== null) {
            $attributes['loyalty_points'] = (int) $validated['loyalty_points'];
        }

        DB::transaction(function () use ($model, $attributes) {
            $model->update($attributes);
        });

        $model->refresh();

        $this->auditLogger->log(
            'customer.updated',
            $model,
            $oldValues,
            $model->only(['name', 'phone', 'email', 'loyalty_points']),
            description: 'Data pelanggan diperbarui.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Pelanggan berhasil diperbarui.',
            'data' => $model,
        ]);
    }

    /**
     * Hapus pelanggan (soft delete).
     *
     * Soft delete dipilih agar ledger poin, piutang, dan riwayat
     * transaksinya tidak ikut terhapus oleh FK cascadeOnDelete.
     */
    public function destroy(string $customer): JsonResponse
    {
        $model = Customer::query()->where('id', $customer)->first();

        if (! $model) {
            return $this->customerNotFound($customer);
        }

        Gate::authorize('delete', $model);

        $oldValues = $model->only(['name', 'phone', 'email', 'loyalty_points']);

        $model->delete();

        $this->auditLogger->log(
            'customer.deleted',
            $model,
            $oldValues,
            [],
            description: 'Pelanggan dihapus.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Pelanggan berhasil dihapus.',
        ]);
    }

    private function customerNotFound(string $customer): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Customer Not Found',
            'status' => Response::HTTP_NOT_FOUND,
            'detail' => "Pelanggan dengan ID {$customer} tidak ditemukan.",
            'instance' => request()->fullUrl(),
        ], Response::HTTP_NOT_FOUND, ['Content-Type' => 'application/problem+json']);
    }
}
