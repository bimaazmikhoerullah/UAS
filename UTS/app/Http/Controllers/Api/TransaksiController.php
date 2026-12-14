<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ListTransactionRequest;
use App\Http\Requests\StoreTransactionRequest;
use App\Http\Resources\SaleTransactionResource;
use App\Models\SaleTransaction;
use App\Services\Audit\AuditLogger;
use App\Services\CheckoutException;
use App\Services\CheckoutService;
use App\Services\Tenancy\TeamContext;
use Carbon\Carbon;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class TransaksiController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly CheckoutService $checkout,
        private readonly TeamContext $teamContext,
    ) {}

    public function index(ListTransactionRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', SaleTransaction::class);

        $validated = $request->validated();

        $tz = config('app.timezone', 'UTC');
        $limit = max(1, min(100, (int) ($validated['limit'] ?? 20)));

        $query = SaleTransaction::query()
            ->with('items.product')
            ->when($validated['start_date'] ?? null, fn ($q) => $q->where('created_at', '>=', Carbon::parse($validated['start_date'], $tz)->startOfDay()))
            ->when($validated['end_date'] ?? null, fn ($q) => $q->where('created_at', '<=', Carbon::parse($validated['end_date'], $tz)->endOfDay()))
            ->when($validated['payment_method'] ?? null, fn ($q) => $q->where('payment_method', $validated['payment_method']))
            ->latest('created_at');

        $transactions = $query->limit($limit)->get();

        return response()->json([
            'data' => SaleTransactionResource::collection($transactions)->resolve(),
            'total' => $transactions->count(),
            'limit' => $limit,
            'filters' => [
                'start_date' => $validated['start_date'] ?? null,
                'end_date' => $validated['end_date'] ?? null,
                'payment_method' => $validated['payment_method'] ?? null,
            ],
        ]);
    }

    public function show(string $transactionId): JsonResponse
    {
        $transaction = SaleTransaction::with('items.product')->where('transaction_id', $transactionId)->first();

        if (! $transaction) {
            return $this->transactionNotFound($transactionId);
        }

        Gate::authorize('view', $transaction);

        return response()->json((new SaleTransactionResource($transaction))->resolve());
    }

    public function createTransaction(StoreTransactionRequest $request): JsonResponse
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
        $paymentMethod = $validated['payment_method'];
        $memberDiscount = filter_var($validated['member_discount'] ?? false, FILTER_VALIDATE_BOOL);
        $discountAmount = isset($validated['discount_amount']) ? (int) $validated['discount_amount'] : null;
        $applyTax = filter_var($validated['apply_tax'] ?? false, FILTER_VALIDATE_BOOL);
        $cashReceived = (int) ($validated['cash_received'] ?? 0);
        $outletId = $validated['outlet_id'] ?? null;
        $warehouseId = $validated['warehouse_id'] ?? null;

        try {
            $result = DB::transaction(function () use ($teamId, $idempotencyKey, $items, $paymentMethod, $memberDiscount, $discountAmount, $applyTax, $cashReceived, $outletId, $warehouseId) {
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
                    $lineTotal = (int) $product->harga * $quantity;

                    $subtotal += $lineTotal;
                    $resolvedItems[] = [
                        'product' => $product,
                        'quantity' => $quantity,
                        'price' => (int) $product->harga,
                        'subtotal' => $lineTotal,
                    ];
                }

                $this->checkout->validateMinimumOrder($outlet, $items, $subtotal);
                $stockLocationId = $this->checkout->warehouseId($teamId, $warehouseId);

                $orderItems = [];

                foreach ($resolvedItems as $resolved) {
                    $product = $this->checkout->adjustStockForSale(
                        $teamId,
                        $stockLocationId,
                        $resolved['product'],
                        $resolved['quantity'],
                        $transactionId,
                    );

                    $orderItems[] = [
                        'product_id' => $product->id,
                        'sku' => $product->sku,
                        'name' => $product->name,
                        'quantity' => $resolved['quantity'],
                        'price' => $resolved['price'],
                        'subtotal' => $resolved['subtotal'],
                    ];
                }

                // Hitung diskon: nilai eksplisit dari kasir didahulukan;
                // bila tidak ada, pakai diskon flat member 10% dari subtotal.
                if ($discountAmount !== null) {
                    if ($discountAmount > $subtotal) {
                        throw CheckoutException::invalidDiscount($discountAmount, $subtotal);
                    }

                    $discount = $discountAmount;
                } else {
                    $discount = $memberDiscount
                        ? (int) floor($subtotal * StoreTransactionRequest::MEMBER_DISCOUNT_PERCENT / 100)
                        : 0;
                }

                // Hitung PPN 11% dari (subtotal - diskon).
                $taxBase = max(0, $subtotal - $discount);
                $tax = $applyTax ? (int) floor($taxBase * StoreTransactionRequest::TAX_PERCENT / 100) : 0;

                // Total akhir yang harus dibayar pembeli.
                $totalPrice = $taxBase + $tax;

                // Validasi uang tunai: harus >= total (kembalian tidak boleh negatif).
                if ($paymentMethod === 'cash' && $cashReceived < $totalPrice) {
                    throw CheckoutException::insufficientCash($cashReceived, $totalPrice);
                }

                $change = $paymentMethod === 'cash' ? $cashReceived - $totalPrice : 0;

                $transaction = $this->checkout->createSaleTransaction([
                    'team_id' => $teamId,
                    'transaction_id' => $transactionId,
                    'total_price' => $totalPrice,
                    'payment_method' => $paymentMethod,
                    'payment_amount' => $totalPrice,
                    'change_amount' => $change,
                    'discount' => $discount,
                    'tax_amount' => $tax,
                    'outlet_id' => $outlet?->id,
                ], $idempotencyKey, []);

                $this->checkout->storeItems($transaction, $orderItems);

                $response = [
                    'transaction' => Arr::except($transaction->toArray(), [
                        'idempotency_key',
                        'idempotency_response',
                    ]),
                    'subtotal' => $subtotal,
                    'total_price' => $totalPrice,
                    'items' => array_map(
                        fn (array $item): array => array_diff_key($item, ['product_id' => null]),
                        $orderItems,
                    ),
                ];

                $transaction->setAttribute('idempotency_response', json_encode($response, JSON_THROW_ON_ERROR));
                $transaction->save();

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
        $transaction = SaleTransaction::where('transaction_id', $response['transaction']['transaction_id'])->firstOrFail();

        $this->auditLogger->log(
            'sale.created',
            $transaction,
            [],
            [
                'transaction_id' => $transaction->transaction_id,
                'total_price' => $transaction->total_price,
                'payment_method' => $transaction->payment_method,
            ],
            description: 'Transaksi penjualan dibuat.',
        );

        return response()->json($response, Response::HTTP_CREATED);
    }

    private function replay(SaleTransaction $transaction): JsonResponse
    {
        return response()->json($this->checkout->storedResponse($transaction), Response::HTTP_CREATED)
            ->header('Idempotent-Replay', 'true');
    }

    private function transactionNotFound(string $transactionId): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Transaction Not Found',
            'status' => Response::HTTP_NOT_FOUND,
            'detail' => "Transaksi dengan transaction_id {$transactionId} tidak ditemukan.",
            'instance' => request()->fullUrl(),
        ], Response::HTTP_NOT_FOUND, ['Content-Type' => 'application/problem+json']);
    }
}
