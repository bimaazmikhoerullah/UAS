<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreReorderRequest;
use App\Http\Resources\ReorderResource;
use App\Models\OrderStatus;
use App\Models\Product;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class PersediaanController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function monitorStock(): JsonResponse
    {
        Gate::authorize('viewInventory');

        $products = Product::query()->get();

        $products = $products->map(function ($product) {
            $minimumStock = (int) ($product->minimum_stock ?? 5);
            $stock = (int) $product->stock;

            return [
                'sku' => $product->sku,
                'name' => $product->name,
                'stock' => $stock,
                'minimum_stock' => $minimumStock,
                'status' => match (true) {
                    $stock === 0 => 'out_of_stock',
                    $stock <= $minimumStock => 'low_stock',
                    default => 'healthy',
                },
                'inventory_value' => $stock * (int) ($product->harga ?? 0),
            ];
        });

        return response()->json([
            'generated_at' => now()->toIso8601String(),
            'total_products' => $products->count(),
            'out_of_stock_count' => $products->where('status', 'out_of_stock')->count(),
            'low_stock_count' => $products->where('status', 'low_stock')->count(),
            'total_inventory_value' => $products->sum('inventory_value'),
            'data' => $products->values(),
        ]);
    }

    public function createReorder(StoreReorderRequest $request): JsonResponse
    {
        Gate::authorize('createOrders');

        $validated = $request->validated();

        $order = DB::transaction(function () use ($validated) {
            $product = Product::where('sku', $validated['sku'])->lockForUpdate()->first();

            if (! $product) {
                abort(Response::HTTP_NOT_FOUND, 'Produk tidak ditemukan di workspace ini.');
            }

            $order = OrderStatus::buatPemesananUlang(
                sku: $product->sku,
                quantity: (int) $validated['quantity'],
                supplier: $validated['supplier'] ?? null,
            );

            if (! empty($validated['notes'])) {
                $order->notes = $validated['notes'];
                $order->save();
            }

            return $order;
        });

        $this->auditLogger->log(
            'purchase.reorder_created',
            $order,
            [],
            $order->only(['sku', 'quantity', 'supplier', 'status']),
            description: 'Pemesanan ulang ke supplier dibuat.',
        );

        return response()->json((new ReorderResource($order))->resolve(), Response::HTTP_CREATED);
    }

    public function listReorders(Request $request): JsonResponse
    {
        Gate::authorize('viewOrders');

        $status = $request->query('status');
        $sku = $request->query('sku');

        $orders = OrderStatus::query()
            ->when($status, fn ($query) => $query->where('status', $status))
            ->when($sku, fn ($query) => $query->where('sku', $sku))
            ->latest()
            ->limit(100)
            ->get();

        return response()->json([
            'data' => ReorderResource::collection($orders)->resolve(),
            'total' => $orders->count(),
            'filters' => [
                'status' => $status,
                'sku' => $sku,
            ],
        ]);
    }
}
