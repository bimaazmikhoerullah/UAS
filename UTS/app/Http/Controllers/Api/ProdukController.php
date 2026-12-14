<?php

namespace App\Http\Controllers\Api;

use App\Events\StokDisesuaikan;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\AdjustStockRequest;
use App\Http\Requests\Api\StoreCategoryRequest;
use App\Http\Requests\Api\StoreProductRequest;
use App\Http\Requests\Api\StoreUnitRequest;
use App\Http\Requests\Api\UpdateProductRequest;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\ProductResource;
use App\Http\Resources\UnitResource;
use App\Messaging\RabbitPublisher;
use App\Models\Category;
use App\Models\Outbox;
use App\Models\Product;
use App\Models\Unit;
use App\Services\Audit\AuditLogger;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class ProdukController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    /**
     * Daftar semua produk dengan filter dan pencarian.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $validated = $request->validate([
            'kategori' => 'nullable|string',
            'cari' => 'nullable|string',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        $query = Product::query()
            ->with(['category', 'unit'])
            ->when($validated['kategori'] ?? null, fn ($q) => $q->whereHas('category', fn ($c) => $c->where('slug', $validated['kategori'])))
            ->when($validated['cari'] ?? null, function ($q) use ($validated) {
                $search = $validated['cari'];
                $q->where(function ($inner) use ($search) {
                    $inner->where('name', 'like', "%{$search}%")
                        ->orWhere('sku', 'like', "%{$search}%")
                        ->orWhere('barcode', 'like', "%{$search}%");
                });
            })
            ->latest();

        $products = $query->get();

        return response()->json(ProductResource::collection($products)->resolve());
    }

    /**
     * Detail satu produk berdasarkan SKU.
     */
    public function show(string $sku): JsonResponse
    {
        $product = Product::with(['category', 'unit'])->where('sku', $sku)->first();

        if (! $product) {
            return $this->productNotFound($sku);
        }

        Gate::authorize('view', $product);

        return response()->json([
            'status' => 'sukses',
            'data' => (new ProductResource($product))->resolve(),
        ]);
    }

    /**
     * Tambah produk baru.
     */
    public function store(StoreProductRequest $request): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $validated = $request->validated();

        $product = DB::transaction(function () use ($validated) {
            return Product::create([
                'sku' => $validated['sku'],
                'name' => $validated['nama'] ?? $validated['name'],
                'category_id' => $validated['kategori_id'] ?? null,
                'unit_id' => $validated['unit_id'] ?? null,
                'barcode' => $validated['barcode'] ?? null,
                'description' => $validated['deskripsi'] ?? $validated['description'] ?? null,
                'harga' => (int) $validated['harga'],
                'harga_grosir' => isset($validated['harga_grosir']) ? (int) $validated['harga_grosir'] : null,
                'min_qty_grosir' => $validated['min_qty_grosir'] ?? 10,
                'stock' => (int) $validated['stock'],
                'minimum_stock' => $validated['minimum_stock'] ?? 5,
                'cost' => isset($validated['cost']) ? (int) $validated['cost'] : null,
                'team_id' => app(TeamContext::class)->id(),
            ]);
        })->load(['category', 'unit']);

        $this->auditLogger->log(
            'product.created',
            $product,
            [],
            $product->only(['sku', 'name', 'harga', 'stock', 'minimum_stock']),
            description: 'Produk baru ditambahkan.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Produk berhasil ditambahkan.',
            'data' => (new ProductResource($product))->resolve(),
        ], Response::HTTP_CREATED, [
            'Location' => url('/api/v1/produk/'.$product->sku),
        ]);
    }

    /**
     * Perbarui produk berdasarkan SKU (PUT payload penuh / PATCH parsial).
     * Field yang tidak dikirim tidak diubah.
     */
    public function update(UpdateProductRequest $request, string $sku): JsonResponse
    {
        $product = Product::query()->where('sku', $sku)->first();

        if (! $product) {
            return $this->productNotFound($sku);
        }

        Gate::authorize('update', $product);

        $validated = $request->validated();
        $oldValues = $product->only(['sku', 'name', 'harga', 'stock', 'minimum_stock', 'cost']);
        $oldStock = (int) $product->stock;

        $attributes = [];

        if (array_key_exists('sku', $validated)) {
            $attributes['sku'] = $validated['sku'];
        }

        if (array_key_exists('nama', $validated) || array_key_exists('name', $validated)) {
            $attributes['name'] = $validated['nama'] ?? $validated['name'] ?? $product->name;
        }

        if (array_key_exists('deskripsi', $validated) || array_key_exists('description', $validated)) {
            $attributes['description'] = $validated['deskripsi'] ?? $validated['description'];
        }

        foreach (['kategori_id' => 'category_id', 'unit_id' => 'unit_id', 'harga_grosir' => 'harga_grosir', 'min_qty_grosir' => 'min_qty_grosir', 'minimum_stock' => 'minimum_stock'] as $inputKey => $column) {
            if (array_key_exists($inputKey, $validated)) {
                $attributes[$column] = $validated[$inputKey] === null ? null : (int) $validated[$inputKey];
            }
        }

        if (array_key_exists('barcode', $validated)) {
            $attributes['barcode'] = $validated['barcode'];
        }

        foreach (['harga', 'stock'] as $column) {
            if (array_key_exists($column, $validated)) {
                $attributes[$column] = (int) $validated[$column];
            }
        }

        if (array_key_exists('cost', $validated)) {
            $attributes['cost'] = $validated['cost'] === null ? null : (int) $validated['cost'];
        }

        DB::transaction(function () use ($product, $attributes, $oldStock) {
            $product->update($attributes);

            // Perubahan stok lewat edit produk diterbitkan seperti penyesuaian
            // stok biasa agar consumer RabbitMQ tetap menerima event-nya.
            if (array_key_exists('stock', $attributes) && (int) $attributes['stock'] !== $oldStock) {
                $event = new StokDisesuaikan(
                    sku: $product->sku,
                    perubahan: (int) $attributes['stock'] - $oldStock,
                    alasan: 'diperbarui',
                    stokSesudah: (int) $attributes['stock'],
                    harga: (int) $product->harga,
                );

                Outbox::catat($event);

                try {
                    app(RabbitPublisher::class)->publish(
                        routingKey: 'stok.diperbarui',
                        data: $event->payload(),
                        messageId: $event->id,
                        type: 'StokDisesuaikan',
                    );
                } catch (\Throwable) {
                    Log::warning('Gagal mempublikasikan event perubahan stok produk ke RabbitMQ.', [
                        'event' => $event->id,
                        'routing_key' => 'stok.diperbarui',
                    ]);
                }
            }
        });

        $product->refresh()->load(['category', 'unit']);

        $this->auditLogger->log(
            'product.updated',
            $product,
            $oldValues,
            $product->only(['sku', 'name', 'harga', 'stock', 'minimum_stock', 'cost']),
            description: 'Produk diperbarui.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Produk berhasil diperbarui.',
            'data' => (new ProductResource($product))->resolve(),
        ]);
    }

    /**
     * Hapus produk berdasarkan SKU (soft delete).
     *
     * Soft delete dipilih agar riwayat item transaksi (product_id
     * cascadeOnDelete) tidak ikut terhapus.
     */
    public function destroy(string $sku): JsonResponse
    {
        $product = Product::query()->where('sku', $sku)->first();

        if (! $product) {
            return $this->productNotFound($sku);
        }

        Gate::authorize('delete', $product);

        $oldValues = $product->only(['sku', 'name', 'harga', 'stock', 'minimum_stock', 'cost']);

        $product->delete();

        $this->auditLogger->log(
            'product.deleted',
            $product,
            $oldValues,
            [],
            description: 'Produk dihapus.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Produk berhasil dihapus.',
        ]);
    }

    /**
     * Sesuaikan stok produk.
     * Menerima 'stok' (nilai absolut) atau 'quantity' (delta/penyesuaian).
     */
    public function adjustStock(AdjustStockRequest $request, string $sku): JsonResponse
    {
        $product = Product::where('sku', $sku)->first();

        if (! $product) {
            return $this->productNotFound($sku);
        }

        Gate::authorize('adjustStock', $product);

        $validated = $request->validated();
        $oldStock = (int) $product->stock;
        $alasan = $validated['alasan'] ?? 'penyesuaian';
        $adjustment = $validated['quantity'] ?? $validated['perubahan'] ?? null;
        $newStock = $adjustment !== null
            ? $oldStock + (int) $adjustment
            : (int) ($validated['stok'] ?? 0);

        if ($newStock < 0) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Conflict',
                'status' => Response::HTTP_CONFLICT,
                'detail' => "Stok tidak cukup. Stok saat ini: {$oldStock}, permintaan pengurangan: ".abs((int) $adjustment),
                'instance' => request()->fullUrl(),
                'stok_tersedia' => $oldStock,
            ], Response::HTTP_CONFLICT, ['Content-Type' => 'application/problem+json']);
        }

        $event = new StokDisesuaikan(
            sku: $product->sku,
            perubahan: $newStock - $oldStock,
            alasan: $alasan,
            stokSesudah: $newStock,
            harga: (int) $product->harga,
        );

        DB::transaction(function () use ($product, $newStock, $validated, $event, $alasan) {
            $product->update([
                'stock' => $newStock,
                'minimum_stock' => $validated['minimum_stock'] ?? $product->minimum_stock,
            ]);

            // Outbox sisi tulis
            Outbox::catat($event);

            // Publisher sisi baca
            try {
                app(RabbitPublisher::class)->publish(
                    routingKey: "stok.{$alasan}",
                    data: $event->payload(),
                    messageId: $event->id,
                    type: 'StokDisesuaikan',
                );
            } catch (\Throwable) {
                Log::warning('Gagal mempublikasikan event penyesuaian stok ke RabbitMQ.', [
                    'event' => $event->id,
                    'routing_key' => "stok.{$alasan}",
                ]);
            }
        });

        $product->refresh()->load(['category', 'unit']);

        $this->auditLogger->log(
            'inventory.adjusted',
            $product,
            ['stock' => $oldStock],
            ['stock' => $newStock, 'alasan' => $alasan],
            description: 'Stok produk disesuaikan.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Stok produk berhasil disesuaikan.',
            'data' => (new ProductResource($product))->resolve(),
        ]);
    }

    /**
     * Daftar semua kategori.
     */
    public function categories(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $categories = Category::query()
            ->when($request->query('cari'), fn ($q) => $q->where('name', 'like', "%{$request->query('cari')}%"))
            ->latest()
            ->get();

        return response()->json([
            'status' => 'sukses',
            'total_data' => $categories->count(),
            'data' => CategoryResource::collection($categories)->resolve(),
        ]);
    }

    /**
     * Tambah kategori baru.
     */
    public function storeCategory(StoreCategoryRequest $request): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $category = Category::create($request->validated());

        $this->auditLogger->log(
            'category.created',
            $category,
            [],
            $category->only(['name', 'slug']),
            description: 'Kategori baru ditambahkan.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Kategori berhasil ditambahkan.',
            'data' => (new CategoryResource($category))->resolve(),
        ], Response::HTTP_CREATED);
    }

    /**
     * Daftar semua satuan.
     */
    public function units(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $units = Unit::query()
            ->when($request->query('cari'), fn ($q) => $q->where('name', 'like', "%{$request->query('cari')}%"))
            ->latest()
            ->get();

        return response()->json([
            'status' => 'sukses',
            'total_data' => $units->count(),
            'data' => UnitResource::collection($units)->resolve(),
        ]);
    }

    /**
     * Tambah satuan baru.
     */
    public function storeUnit(StoreUnitRequest $request): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $unit = Unit::create($request->validated());

        $this->auditLogger->log(
            'unit.created',
            $unit,
            [],
            $unit->only(['name', 'symbol']),
            description: 'Satuan baru ditambahkan.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Satuan berhasil ditambahkan.',
            'data' => (new UnitResource($unit))->resolve(),
        ], Response::HTTP_CREATED);
    }

    private function productNotFound(string $sku): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Product Not Found',
            'status' => Response::HTTP_NOT_FOUND,
            'detail' => "Produk dengan SKU {$sku} tidak ditemukan.",
            'instance' => request()->fullUrl(),
        ], Response::HTTP_NOT_FOUND, ['Content-Type' => 'application/problem+json']);
    }
}
