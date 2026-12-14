<?php

namespace App\Services;

use Illuminate\Contracts\Support\Responsable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Error bisnis checkout yang dirender sebagai RFC 9457 problem+json.
 */
class CheckoutException extends RuntimeException implements Responsable
{
    /**
     * @param  array<string, mixed>  $extensions
     */
    private function __construct(
        string $message,
        private readonly int $status,
        private readonly string $title,
        private readonly array $extensions = [],
    ) {
        parent::__construct($message);
    }

    public static function minimumOrder(int $minimum, int $actual, int $shortfall): self
    {
        return new self(
            message: 'Transaksi tidak memenuhi syarat minimum order.',
            status: Response::HTTP_UNPROCESSABLE_ENTITY,
            title: 'Unprocessable Entity',
            extensions: [
                'minimum' => $minimum,
                'actual' => $actual,
                'shortfall' => $shortfall,
                'invalid_params' => [[
                    'name' => 'items',
                    'reason' => "Minimum order {$minimum} belum terpenuhi; kurang {$shortfall}.",
                ]],
                'invalid-params' => [[
                    'name' => 'items',
                    'reason' => "Minimum order {$minimum} belum terpenuhi; kurang {$shortfall}.",
                ]],
            ],
        );
    }

    public static function insufficientStock(string $sku): self
    {
        return new self(
            message: "STOK_TIDAK_CUKUP: {$sku}",
            status: Response::HTTP_CONFLICT,
            title: 'Conflict',
        );
    }

    public static function productNotFound(string $sku): self
    {
        return new self(
            message: "PRODUK_TIDAK_DITEMUKAN: {$sku}",
            status: Response::HTTP_NOT_FOUND,
            title: 'Product Not Found',
        );
    }

    public static function warehouseNotFound(): self
    {
        return new self(
            message: 'GUDANG_TIDAK_DITEMUKAN: pilih gudang yang aktif di workspace ini.',
            status: Response::HTTP_NOT_FOUND,
            title: 'Warehouse Not Found',
        );
    }

    public static function invalidDiscount(int $discountAmount, int $subtotal): self
    {
        return new self(
            message: "DISKON_TIDAK_VALID: diskon Rp{$discountAmount} melebihi subtotal Rp{$subtotal}",
            status: Response::HTTP_UNPROCESSABLE_ENTITY,
            title: 'Unprocessable Entity',
        );
    }

    public static function insufficientCash(int $cashReceived, int $totalPrice): self
    {
        return new self(
            message: "UANG_TIDAK_CUKUP: diterima Rp{$cashReceived}, total Rp{$totalPrice}",
            status: Response::HTTP_UNPROCESSABLE_ENTITY,
            title: 'Unprocessable Entity',
        );
    }

    /**
     * @param  Request  $request
     */
    public function toResponse($request): JsonResponse
    {
        return response()->json(array_merge([
            'type' => 'about:blank',
            'title' => $this->title,
            'status' => $this->status,
            'detail' => $this->getMessage(),
            'instance' => $request->fullUrl(),
        ], $this->extensions), $this->status, ['Content-Type' => 'application/problem+json']);
    }
}
