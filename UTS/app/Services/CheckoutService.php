<?php

namespace App\Services;

use App\Events\StokDisesuaikan;
use App\Messaging\RabbitPublisher;
use App\Models\Outbox;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\SaleTransaction;
use App\Models\Warehouse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * Orkestrasi checkout: idempotensi, minimum order, dan mutasi stok yang aman.
 */
class CheckoutService
{
    public function __construct(
        private readonly OrderService $orderService,
        private readonly InventoryService $inventoryService,
    ) {}

    public function idempotencyKey(?string $headerValue, ?string $bodyValue): string
    {
        $key = trim($headerValue ?? '');

        if ($key === '') {
            $key = trim($bodyValue ?? '');
        }

        return $key !== '' ? $key : (string) Str::uuid();
    }

    public function findByKey(int $teamId, string $key, bool $forUpdate = false): ?SaleTransaction
    {
        $query = SaleTransaction::where('team_id', $teamId)
            ->where('idempotency_key', $key);

        if ($forUpdate) {
            $query->lockForUpdate();
        }

        return $query->first();
    }

    /**
     * @return array<string, mixed>
     */
    public function storedResponse(SaleTransaction $transaction): array
    {
        $response = $transaction->getAttribute('idempotency_response');

        if (is_string($response) && $response !== '') {
            $decoded = json_decode($response, true);

            if (is_array($decoded)) {
                return $decoded;
            }
        }

        return ['transaction' => $transaction->toArray()];
    }

    public function resolveOutlet(int $teamId, ?int $outletId): ?Outlet
    {
        $query = Outlet::query()->where('team_id', $teamId);

        if ($outletId !== null) {
            return $query->whereKey($outletId)->first();
        }

        return $query->where('is_active', true)->orderBy('id')->first()
            ?? $query->orderBy('id')->first();
    }

    /**
     * @param  array<int, array<string, mixed>>  $items
     */
    public function validateMinimumOrder(?Outlet $outlet, array $items, int $subtotal): void
    {
        if ($outlet === null) {
            return;
        }

        $this->orderService->validateMinimumOrder($outlet, [
            'items' => $items,
            'total_price' => $subtotal,
        ]);
    }

    public function lockedProduct(int $teamId, string $sku): Product
    {
        /** @var Product|null $product */
        $product = Product::where('team_id', $teamId)
            ->where('sku', $sku)
            ->lockForUpdate()
            ->first();

        if ($product === null) {
            throw CheckoutException::productNotFound($sku);
        }

        return $product;
    }

    /**
     * Gudang eksplisit diverifikasi terhadap workspace; jika tidak ada,
     * gunakan gudang pertama workspace atau buat gudang utama sekali saja.
     */
    public function warehouseId(int $teamId, ?int $warehouseId): int
    {
        if ($warehouseId !== null) {
            $matched = Warehouse::where('team_id', $teamId)->whereKey($warehouseId)->value('id');

            if ($matched === null) {
                throw CheckoutException::warehouseNotFound();
            }

            return (int) $matched;
        }

        $existing = Warehouse::where('team_id', $teamId)->orderBy('id')->value('id');

        if ($existing !== null) {
            return (int) $existing;
        }

        $now = now();

        return (int) DB::table('warehouses')->insertGetId([
            'team_id' => $teamId,
            'name' => 'Gudang Utama',
            'location' => null,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function adjustStockForSale(
        int $teamId,
        int $warehouseId,
        Product $product,
        int $quantity,
        string $referenceId,
    ): Product {
        $updated = $this->inventoryService->adjustStock(
            $teamId,
            $warehouseId,
            $product->id,
            -$quantity,
            'out',
            'sale',
            $referenceId,
            "Penjualan {$referenceId}"
        );

        $event = new StokDisesuaikan(
            sku: $updated->sku,
            perubahan: -$quantity,
            alasan: 'penjualan',
            stokSesudah: (int) $updated->stock,
            harga: (int) $updated->harga,
        );

        Outbox::catat($event);

        try {
            app(RabbitPublisher::class)->publish(
                routingKey: 'stok.penjualan',
                data: $event->payload(),
                messageId: $event->id,
                type: 'StokDisesuaikan',
            );
        } catch (Throwable $e) {
            Log::warning('Gagal mempublikasikan event penjualan ke RabbitMQ.', [
                'event' => $event->id,
                'error' => $e->getMessage(),
            ]);
        }

        return $updated;
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @param  array<string, mixed>  $response
     */
    public function createSaleTransaction(array $attributes, string $idempotencyKey, array $response): SaleTransaction
    {
        $attributes['idempotency_key'] = $idempotencyKey;
        $attributes['idempotency_response'] = json_encode($response, JSON_THROW_ON_ERROR);

        $transaction = new SaleTransaction;
        $transaction->forceFill($attributes)->save();

        return $transaction;
    }

    /**
     * @param  array<int, array<string, mixed>>  $items
     */
    public function storeItems(SaleTransaction $transaction, array $items): void
    {
        foreach ($items as $item) {
            $transaction->items()->create([
                'team_id' => $transaction->getAttribute('team_id'),
                'product_id' => $item['product_id'],
                'name' => $item['name'],
                'quantity' => $item['quantity'],
                'price' => $item['price'],
                'subtotal' => $item['subtotal'],
            ]);
        }
    }
}
