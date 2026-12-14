<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StorePosTransactionRequest;
use App\Models\SaleTransaction;
use App\Services\Audit\AuditLogger;
use App\Services\CheckoutService;
use App\Services\Tenancy\TeamContext;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class PosController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly CheckoutService $checkout,
        private readonly TeamContext $teamContext,
    ) {}

    public function processTransaction(StorePosTransactionRequest $request): JsonResponse
    {
        Gate::authorize('create', SaleTransaction::class);

        $teamId = $this->teamContext->requireTeam()->getKey();
        $idempotencyKey = $this->checkout->idempotencyKey(
            $request->header('Idempotency-Key'),
            $request->input('idempotency_key'),
        );

        $existing = $this->checkout->findByKey($teamId, $idempotencyKey);

        if ($existing !== null) {
            return $this->replay($existing);
        }

        $validated = $request->validated();
        $items = $validated['items'];
        $outletId = $validated['outlet_id'] ?? null;
        $warehouseId = $validated['warehouse_id'] ?? null;

        try {
            $result = DB::transaction(function () use ($teamId, $idempotencyKey, $items, $outletId, $warehouseId) {
                $duplicate = $this->checkout->findByKey($teamId, $idempotencyKey, true);

                if ($duplicate !== null) {
                    return ['replay' => $duplicate];
                }

                $outlet = $this->checkout->resolveOutlet($teamId, $outletId);
                $transactionId = (string) Str::uuid();

                $resolvedItems = [];
                $subtotal = 0;

                foreach ($items as $item) {
                    $product = $this->checkout->lockedProduct($teamId, $item['sku']);
                    $quantity = (int) $item['quantity'];

                    $subtotal += (int) $product->harga * $quantity;
                    $resolvedItems[] = ['product' => $product, 'quantity' => $quantity];
                }

                $this->checkout->validateMinimumOrder($outlet, $items, $subtotal);
                $stockLocationId = $this->checkout->warehouseId($teamId, $warehouseId);

                $updatedProducts = [];
                $orderItems = [];

                foreach ($resolvedItems as $resolved) {
                    $product = $this->checkout->adjustStockForSale(
                        $teamId,
                        $stockLocationId,
                        $resolved['product'],
                        $resolved['quantity'],
                        $transactionId,
                    );

                    $updatedProducts[] = $product;
                    $orderItems[] = [
                        'product_id' => $product->id,
                        'name' => $product->name,
                        'quantity' => $resolved['quantity'],
                        'price' => (int) $product->harga,
                        'subtotal' => (int) $product->harga * $resolved['quantity'],
                    ];
                }

                $response = [
                    'transaction_id' => $transactionId,
                    'total_price' => $subtotal,
                    'items' => array_map(fn ($product) => $product->toArray(), $updatedProducts),
                ];

                $transaction = $this->checkout->createSaleTransaction([
                    'team_id' => $teamId,
                    'transaction_id' => $transactionId,
                    'total_price' => $subtotal,
                    'payment_method' => 'cash',
                    'payment_amount' => $subtotal,
                    'change_amount' => 0,
                    'discount' => 0,
                    'tax_amount' => 0,
                    'outlet_id' => $outlet?->id,
                ], $idempotencyKey, $response);

                $this->checkout->storeItems($transaction, $orderItems);

                return ['response' => $response];
            });
        } catch (UniqueConstraintViolationException $e) {
            $existing = $this->checkout->findByKey($teamId, $idempotencyKey);

            if ($existing === null) {
                throw $e;
            }

            return $this->replay($existing);
        }

        if (isset($result['replay'])) {
            return $this->replay($result['replay']);
        }

        $response = $result['response'];

        $this->auditLogger->log(
            'sale.pos_processed',
            null,
            [],
            [
                'transaction_id' => $response['transaction_id'],
                'total_price' => $response['total_price'],
                'items' => collect($response['items'])->map(fn (array $item): array => [
                    'sku' => $item['sku'] ?? null,
                    'stock' => $item['stock'] ?? null,
                ])->all(),
            ],
            description: 'Transaksi POS diproses.',
        );

        return response()->json($response);
    }

    private function replay(SaleTransaction $transaction): JsonResponse
    {
        return response()->json($this->checkout->storedResponse($transaction), Response::HTTP_OK)
            ->header('Idempotent-Replay', 'true');
    }
}
