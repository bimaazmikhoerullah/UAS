<?php

namespace App\Services;

use App\Models\InventoryMovement;
use App\Models\Product;
use Illuminate\Support\Facades\DB;

class InventoryService
{
    /**
     * Menyesuaikan stok produk secara atomik.
     *
     * @throws CheckoutException
     */
    public function adjustStock(
        int $teamId,
        int $warehouseId,
        int $productId,
        int $quantityChange,
        string $movementType,
        string $referenceType,
        string $referenceId,
        ?string $notes = null,
        ?int $userId = null
    ): Product {
        return DB::transaction(function () use ($teamId, $warehouseId, $productId, $quantityChange, $movementType, $referenceType, $referenceId, $notes, $userId) {
            /** @var Product $product */
            $product = Product::where('team_id', $teamId)
                ->where('id', $productId)
                ->lockForUpdate()
                ->firstOrFail();

            $before = (int) $product->stock;
            $after = $before + $quantityChange;

            if ($after < 0) {
                throw CheckoutException::insufficientStock($product->sku);
            }

            $product->update(['stock' => $after]);

            InventoryMovement::create([
                'team_id' => $teamId,
                'warehouse_id' => $warehouseId,
                'product_id' => $productId,
                'movement_type' => $movementType,
                'quantity_before' => $before,
                'quantity_change' => $quantityChange,
                'quantity_after' => $after,
                'reference_type' => $referenceType,
                'reference_id' => $referenceId,
                'notes' => $notes,
                'user_id' => $userId,
            ]);

            return $product;
        });
    }

    /**
     * Melakukan transfer stok antar gudang secara atomik.
     */
    public function transferStock(
        int $teamId,
        int $fromWarehouseId,
        int $toWarehouseId,
        int $productId,
        int $quantity,
        string $referenceId,
        ?string $notes = null,
        ?int $userId = null
    ): void {
        DB::transaction(function () use ($teamId, $fromWarehouseId, $toWarehouseId, $productId, $quantity, $referenceId, $notes, $userId) {
            $product = Product::where('team_id', $teamId)
                ->where('id', $productId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($product->stock < $quantity) {
                throw new \RuntimeException('Stok tidak cukup untuk transfer.');
            }

            // Catat mutasi keluar (from)
            $this->adjustStock(
                $teamId,
                $fromWarehouseId,
                $productId,
                -$quantity,
                'out',
                'transfer',
                $referenceId,
                "Transfer ke gudang {$toWarehouseId}. ".$notes,
                $userId
            );

            // Catat mutasi masuk (to)
            $this->adjustStock(
                $teamId,
                $toWarehouseId,
                $productId,
                $quantity,
                'in',
                'transfer',
                $referenceId,
                "Transfer dari gudang {$fromWarehouseId}. ".$notes,
                $userId
            );
        });
    }
}
