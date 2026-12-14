<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Messaging\TransactionPublisher;
use App\Models\Order;
use App\Models\Product;
use App\Models\SaleTransaction;
use App\Services\Audit\AuditLogger;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class OrderIngestionController extends Controller
{
    public function __construct(
        protected TransactionPublisher $publisher,
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * Terima transaksi pembelian dari website.
     *
     * Endpoint ini dirancang untuk tetap dapat menerima transaksi
     * meskipun database utama sedang down. Transaksi akan diantrekan
     * ke RabbitMQ dan diproses secara asynchronous oleh consumer.
     */
    public function store(Request $request): JsonResponse
    {
        Gate::authorize('createOrders');

        $team = app(TeamContext::class)->requireTeam();

        // Validasi format dasar (TANPA bergantung pada database untuk exists check)
        $validated = $request->validate([
            'idempotency_key' => 'required|string|max:255',
            'customer_name' => 'nullable|string|max:255',
            'items' => 'required|array|min:1',
            'items.*.sku' => 'required|string|max:20',
            'items.*.quantity' => 'required|integer|min:1',
            'payment_method' => 'required|in:cash,qris',
            'cash_received' => 'required_if:payment_method,cash|nullable|integer|min:0',
        ]);

        $transactionId = 'ORD-'.date('Ymd').'-'.str_pad((string) random_int(1, 999), 3, '0', STR_PAD_LEFT);

        // Hitung total price dari items (jika harga tersedia, otherwise akan dihitung oleh consumer)
        $totalPrice = 0;
        foreach ($validated['items'] as $item) {
            // Total price akan dihitung ulang oleh consumer berdasarkan harga produk terbaru
            $totalPrice += 0; // Akan dihitung oleh consumer
        }

        $transactionData = [
            'team_id' => $team->getKey(),
            'transaction_id' => $transactionId,
            'message_id' => (string) Str::uuid(),
            'idempotency_key' => $validated['idempotency_key'],
            'customer_name' => $validated['customer_name'] ?? null,
            'items' => $validated['items'],
            'payment_method' => $validated['payment_method'],
            'cash_received' => (int) ($validated['cash_received'] ?? 0),
            'total_price' => $totalPrice,
            'discount' => 0,
            'tax_amount' => 0,
            'received_at' => now()->toIso8601String(),
        ];

        // Coba simpan ke database dengan status QUEUED (jika DB tersedia).
        // Order memakai global scope team, sehingga idempotency_key unik per workspace.
        $dbSaved = false;
        try {
            $existing = Order::where('idempotency_key', $validated['idempotency_key'])->first();
            if ($existing) {
                return response()->json([
                    'status' => 'duplicate',
                    'transaction_id' => $existing->transaction_id,
                    'message' => 'Transaksi dengan idempotency key ini sudah diterima sebelumnya.',
                    'status_url' => '/api/v1/orders/'.$existing->transaction_id.'/status',
                    'received_at' => $existing->created_at->toIso8601String(),
                ], 409);
            }

            $order = DB::transaction(function () use ($transactionId, $validated, $totalPrice, $team) {
                $order = Order::createQueued([
                    'transaction_id' => $transactionId,
                    'idempotency_key' => $validated['idempotency_key'],
                    'customer_name' => $validated['customer_name'] ?? null,
                    'items' => $validated['items'],
                    'payment_method' => $validated['payment_method'],
                    'cash_received' => (int) ($validated['cash_received'] ?? 0),
                    'total_price' => $totalPrice,
                ]);

                // Persist items agar bisa dimonitor dan di-checklist di UI.
                // Produk yang tidak ditemukan dilewati: consumer akan
                // menggagalkannya nanti dengan pesan yang jelas.
                foreach ($validated['items'] as $item) {
                    $product = Product::where('sku', $item['sku'])->first();

                    if ($product) {
                        $order->items()->create([
                            'team_id' => $team->getKey(),
                            'product_id' => $product->id,
                            'name' => $product->name,
                            'quantity' => (int) $item['quantity'],
                            'price' => (int) $product->harga,
                            'subtotal' => (int) $product->harga * (int) $item['quantity'],
                        ]);
                    }
                }

                return $order;
            });
            $dbSaved = true;
        } catch (\Throwable $e) {
            // Database tidak tersedia, lanjutkan publish ke RabbitMQ tanpa simpan ke DB
            Log::warning('Database tidak tersedia, transaksi hanya akan diantrekan ke RabbitMQ.', [
                'transaction_id' => $transactionId,
                'error' => $e->getMessage(),
            ]);
        }

        // Publish ke RabbitMQ dengan publisher confirms
        $publishResult = $this->publisher->publishTransaction($transactionData);

        if (! $publishResult['success']) {
            // Jika RabbitMQ juga gagal, transaksi benar-benar hilang
            // Ini adalah batas jaminan sistem (tidak ada zero data loss tanpa RabbitMQ)
            Log::error('RabbitMQ tidak tersedia, transaksi tidak dapat diantrekan.', [
                'transaction_id' => $transactionId,
                'error' => $publishResult['error'],
            ]);

            $this->auditLogger->log(
                'order.publish_failed',
                null,
                [],
                ['transaction_id' => $transactionId, 'error' => $publishResult['error']],
                description: 'Transaksi gagal diantrekan ke RabbitMQ.',
            );

            return response()->json([
                'error' => 'service_unavailable',
                'message' => 'Sistem antrean tidak tersedia saat ini. Transaksi tidak dapat diterima.',
                'transaction_id' => $transactionId,
                'retry_after' => 30,
            ], Response::HTTP_SERVICE_UNAVAILABLE, ['Content-Type' => 'application/problem+json']);
        }

        // Setelah pesan dikonfirmasi oleh RabbitMQ, kembalikan transaction_id dan status QUEUED
        Log::info('Transaksi berhasil diantrekan ke RabbitMQ.', [
            'transaction_id' => $transactionId,
            'message_id' => $publishResult['messageId'],
            'db_saved' => $dbSaved,
        ]);

        $this->auditLogger->log(
            'order.queued',
            $dbSaved ? $order : null,
            [],
            [
                'transaction_id' => $transactionId,
                'idempotency_key' => $validated['idempotency_key'],
                'items' => $validated['items'],
                'payment_method' => $validated['payment_method'],
                'db_saved' => $dbSaved,
            ],
            description: 'Transaksi pembelian diantrekan.',
        );

        return response()->json([
            'status' => 'QUEUED',
            'transaction_id' => $transactionId,
            'message' => 'Transaksi telah diterima dan akan diproses secara asynchronous.',
            'status_url' => '/api/v1/orders/'.$transactionId.'/status',
            'received_at' => $transactionData['received_at'],
            'db_saved' => $dbSaved,
        ], Response::HTTP_ACCEPTED, ['Content-Type' => 'application/json']);
    }

    /**
     * Daftar pesanan antrean (ingestion) workspace aktif untuk monitoring.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewOrders');

        $limit = max(1, min(100, (int) $request->query('limit', 50)));

        $orders = Order::query()
            ->with('items.product')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();

        return response()->json([
            'data' => $orders->map(fn (Order $order): array => [
                'transaction_id' => $order->transaction_id,
                'status' => $order->status,
                'fulfillment_status' => $order->fulfillment_status ?? $this->derivedFulfillmentStatus((string) $order->status),
                'customer_name' => $order->customer_name,
                'payment_method' => $order->payment_method,
                'cash_received' => (int) $order->cash_received,
                'total_price' => (int) $order->total_price,
                'discount' => (int) $order->discount,
                'tax_amount' => (int) $order->tax_amount,
                'error_message' => $order->error_message,
                'items' => $order->items->map(fn ($item): array => [
                    'id' => $item->id,
                    'sku' => $item->product?->sku ?? $item->name,
                    'name' => $item->name,
                    'quantity' => (int) $item->quantity,
                    'price' => (int) $item->price,
                    'subtotal' => (int) $item->subtotal,
                    'checked' => (bool) $item->checked,
                ])->values()->all(),
                'created_at' => $order->created_at?->toIso8601String(),
                'updated_at' => $order->updated_at?->toIso8601String(),
            ])->values()->all(),
        ]);
    }

    /**
     * Ubah status pemenuhan (fulfillment) dan/atau checklist item pesanan.
     *
     * Sumber kebenaran: baris penjualan (sales_transactions.fulfillment_status
     * + order_items.checked) bila transaksi sudah tercatat sebagai penjualan;
     * untuk pesanan ingestion murni, status diturunkan/ditulis kembali ke
     * orders.status dan checklist disimpan di order_items milik order.
     */
    public function updateStatus(Request $request, string $transactionId): JsonResponse
    {
        Gate::authorize('viewOrders');

        $sale = SaleTransaction::where('transaction_id', $transactionId)->first();
        $order = Order::where('transaction_id', $transactionId)->first();

        if (! $sale && ! $order) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Transaction Not Found',
                'status' => Response::HTTP_NOT_FOUND,
                'detail' => "Transaksi dengan transaction_id {$transactionId} tidak ditemukan.",
                'instance' => request()->fullUrl(),
            ], Response::HTTP_NOT_FOUND, ['Content-Type' => 'application/problem+json']);
        }

        $validated = $request->validate([
            'status' => ['nullable', 'string', 'in:new,preparing,ready,completed,cancelled'],
            'items' => ['nullable', 'array', 'min:1'],
            'items.*.id' => ['required_with:items', 'integer'],
            'items.*.checked' => ['required_with:items', 'boolean'],
        ]);

        $newStatus = $validated['status'] ?? null;
        $checklist = $validated['items'] ?? [];

        if ($newStatus === null && $checklist === []) {
            return $this->unprocessable('Minimal satu perubahan (status atau checklist) harus dikirim.');
        }

        $currentStatus = $sale
            ? (string) ($sale->fulfillment_status ?? 'completed')
            : (string) ($order->fulfillment_status ?? $this->derivedFulfillmentStatus((string) $order->status));

        $transitions = [
            'new' => ['preparing', 'cancelled'],
            'preparing' => ['ready', 'cancelled'],
            'ready' => ['completed', 'cancelled'],
            'completed' => [],
            'cancelled' => [],
        ];

        if ($newStatus !== null && $newStatus !== $currentStatus
            && ! in_array($newStatus, $transitions[$currentStatus] ?? [], true)) {
            return $this->unprocessable("Transisi status dari {$currentStatus} ke {$newStatus} tidak diizinkan.");
        }

        $targetItems = collect();
        if ($checklist !== []) {
            $query = $sale ? $sale->items() : $order->items();
            $targetItems = $query->whereIn('id', collect($checklist)->pluck('id'))->get();

            if ($targetItems->count() !== count($checklist)) {
                return $this->unprocessable('Sebagian item checklist tidak ditemukan pada pesanan ini.');
            }
        }

        $effectiveStatus = DB::transaction(function () use ($sale, $order, $newStatus, $targetItems, $checklist, $currentStatus) {
            if ($sale && $newStatus !== null) {
                $sale->update(['fulfillment_status' => $newStatus]);
            }

            $checkedById = collect($checklist)->keyBy(fn ($entry) => (int) $entry['id']);
            foreach ($targetItems as $item) {
                $item->update(['checked' => (bool) $checkedById->get($item->id)['checked']]);
            }

            if ($order && $newStatus !== null) {
                $orderAttributes = ['fulfillment_status' => $newStatus];

                if (in_array($order->status, [Order::STATUS_QUEUED, Order::STATUS_PROCESSING], true)) {
                    $mapped = match ($newStatus) {
                        'completed' => Order::STATUS_SUCCESS,
                        'cancelled' => Order::STATUS_FAILED,
                        'preparing', 'ready' => Order::STATUS_PROCESSING,
                        default => null,
                    };

                    if ($mapped !== null && $mapped !== $order->status) {
                        $orderAttributes['status'] = $mapped;
                        if (in_array($mapped, [Order::STATUS_SUCCESS, Order::STATUS_FAILED], true)) {
                            $orderAttributes['processed_at'] = now();
                        }
                    }
                }

                $order->update($orderAttributes);
            }

            return $newStatus ?? $currentStatus;
        });

        $this->auditLogger->log(
            'order.fulfillment_updated',
            $sale ?? $order,
            ['fulfillment_status' => $currentStatus],
            [
                'fulfillment_status' => $effectiveStatus,
                'items_changed' => count($checklist),
            ],
            description: 'Status pemenuhan pesanan diperbarui.',
        );

        $effectiveItems = $sale
            ? $sale->items()->orderBy('id')->get()
            : $order->items()->orderBy('id')->get();

        return response()->json([
            'transaction_id' => $transactionId,
            'fulfillment_status' => $effectiveStatus,
            'ingestion_status' => $order?->status,
            'items' => $effectiveItems->map(fn ($item): array => [
                'id' => $item->id,
                'checked' => (bool) $item->checked,
            ])->values()->all(),
        ]);
    }

    private function derivedFulfillmentStatus(string $ingestionStatus): string
    {
        return match ($ingestionStatus) {
            Order::STATUS_SUCCESS => 'completed',
            Order::STATUS_FAILED => 'cancelled',
            Order::STATUS_PROCESSING => 'preparing',
            default => 'new',
        };
    }

    private function unprocessable(string $detail): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Unprocessable Entity',
            'status' => Response::HTTP_UNPROCESSABLE_ENTITY,
            'detail' => $detail,
            'instance' => request()->fullUrl(),
        ], Response::HTTP_UNPROCESSABLE_ENTITY, ['Content-Type' => 'application/problem+json']);
    }

    /**
     * Cek status transaksi.
     */
    public function showStatus(string $transactionId): JsonResponse
    {
        Gate::authorize('viewOrders');

        $order = Order::where('transaction_id', $transactionId)->first();

        if (! $order) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Transaction Not Found',
                'status' => Response::HTTP_NOT_FOUND,
                'detail' => "Transaksi dengan transaction_id {$transactionId} tidak ditemukan.",
                'instance' => request()->fullUrl(),
            ], Response::HTTP_NOT_FOUND, ['Content-Type' => 'application/problem+json']);
        }

        Gate::authorize('view', $order);

        return response()->json([
            'transaction_id' => $order->transaction_id,
            'status' => $order->status,
            'customer_name' => $order->customer_name,
            'items' => $order->items,
            'payment_method' => $order->payment_method,
            'total_price' => $order->total_price,
            'discount' => $order->discount,
            'tax_amount' => $order->tax_amount,
            'retry_count' => $order->retry_count,
            'error_message' => $order->error_message,
            'created_at' => $order->created_at->toIso8601String(),
            'processed_at' => $order->processed_at?->toIso8601String(),
            'updated_at' => $order->updated_at->toIso8601String(),
        ]);
    }
}
