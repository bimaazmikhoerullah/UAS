<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Outlet;
use App\Services\Tenancy\TeamContext;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderService
{
    public function __construct(
        private InventoryService $inventoryService,
        private TeamContext $teamContext,
    ) {}

    /**
     * @param  array{
     *     items: array<int, array{product_id: int, quantity: int, price: int, name: string}>,
     *     warehouse_id: int,
     *     total_price: int,
     *     transaction_id?: string,
     *     idempotency_key?: string
     * }  $data
     */
    public function processCheckout(int $teamId, int $outletId, array $data): Order
    {
        if ($this->teamContext->hasTeam() && $this->teamContext->id() !== $teamId) {
            throw new \RuntimeException('Workspace tidak sesuai dengan konteks aktif.');
        }

        return DB::transaction(function () use ($teamId, $outletId, $data) {
            // 1. Idempotency Check
            $idempotencyKey = $data['idempotency_key'] ?? Str::uuid();
            $existingOrder = Order::where('team_id', $teamId)
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existingOrder) {
                return $existingOrder;
            }

            // 2. Validate Minimum Order
            /** @var Outlet $outlet */
            $outlet = Outlet::where('team_id', $teamId)->findOrFail($outletId);
            $this->validateMinimumOrder($outlet, $data);

            // 3. Create Order
            $order = Order::create([
                'team_id' => $teamId,
                'outlet_id' => $outletId,
                'transaction_id' => $data['transaction_id'] ?? 'ORD-'.date('YmdHis'),
                'idempotency_key' => (string) $idempotencyKey,
                'total_price' => $data['total_price'],
                'status' => Order::STATUS_PROCESSING,
            ]);

            // 4. Process Items & Inventory
            foreach ($data['items'] as $item) {
                OrderItem::create([
                    'team_id' => $teamId,
                    'order_id' => $order->id,
                    'product_id' => $item['product_id'],
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'subtotal' => $item['quantity'] * $item['price'],
                    'name' => $item['name'],
                ]);

                // Reduce stock
                $this->inventoryService->adjustStock(
                    $teamId,
                    $data['warehouse_id'],
                    $item['product_id'],
                    -$item['quantity'],
                    'out',
                    'sale',
                    (string) $order->id
                );
            }

            $order->markSuccess();

            return $order;
        });
    }

    /**
     * Melakukan refund atau pembatalan order.
     */
    public function refundOrder(int $teamId, int $orderId, string $reason, int $warehouseId, ?int $userId = null): Order
    {
        return DB::transaction(function () use ($teamId, $orderId, $reason, $warehouseId, $userId) {
            $order = Order::where('team_id', $teamId)
                ->where('id', $orderId)
                ->with('items')
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->status !== Order::STATUS_SUCCESS) {
                throw new \RuntimeException('Hanya order sukses yang dapat di-refund.');
            }

            // Kembalikan stok
            foreach ($order->items as $item) {
                $this->inventoryService->adjustStock(
                    $teamId,
                    $warehouseId,
                    $item->product_id,
                    $item->quantity,
                    'in',
                    'refund',
                    (string) $order->id,
                    "Refund order {$order->transaction_id}. Alasan: {$reason}",
                    $userId
                );
            }

            $order->markFailed("Refunded: {$reason}");

            return $order;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws CheckoutException
     */
    public function validateMinimumOrder(Outlet $outlet, array $data): void
    {
        $minimum = (int) ($outlet->min_order_amount ?? 0);

        if ($minimum <= 0) {
            return;
        }

        $actual = $outlet->min_order_type === 'quantity'
            ? (int) array_sum(array_column($data['items'], 'quantity'))
            : (int) ($data['total_price'] ?? 0);

        if ($actual >= $minimum) {
            return;
        }

        throw CheckoutException::minimumOrder($minimum, $actual, max(0, $minimum - $actual));
    }
}
