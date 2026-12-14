<?php

namespace App\Services;

use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\ReceivingNote;
use App\Models\ReceivingNoteItem;
use Illuminate\Support\Facades\DB;

class PurchasingService
{
    public function __construct(private InventoryService $inventoryService) {}

    /**
     * Membuat Purchase Order baru.
     *
     * @param  array{
     *     items: array<int, array{product_id: int, quantity: int, price: int}>,
     *     total_amount: int,
     *     po_number?: string,
     *     notes?: string|null
     * }  $data
     */
    public function createPO(int $teamId, int $supplierId, array $data): PurchaseOrder
    {
        return DB::transaction(function () use ($teamId, $supplierId, $data) {
            $po = PurchaseOrder::create([
                'team_id' => $teamId,
                'supplier_id' => $supplierId,
                'po_number' => $data['po_number'] ?? 'PO-'.date('YmdHis'),
                'total_amount' => $data['total_amount'],
                'status' => 'approved', // Langsung approved untuk penyederhanaan level ini
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                PurchaseOrderItem::create([
                    'purchase_order_id' => $po->id,
                    'product_id' => $item['product_id'],
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'subtotal' => $item['quantity'] * $item['price'],
                ]);
            }

            return $po;
        });
    }

    /**
     * Menerima barang berdasarkan PO.
     *
     * @param  array{
     *     items: array<int, array{product_id: int, quantity_received: int}>,
     *     rn_number?: string,
     *     notes?: string|null
     * }  $data
     */
    public function receiveGoods(int $teamId, int $poId, int $warehouseId, array $data): ReceivingNote
    {
        return DB::transaction(function () use ($teamId, $poId, $warehouseId, $data) {
            $po = PurchaseOrder::where('team_id', $teamId)->findOrFail($poId);

            $rn = ReceivingNote::create([
                'team_id' => $teamId,
                'purchase_order_id' => $po->id,
                'rn_number' => $data['rn_number'] ?? 'RN-'.date('YmdHis'),
                'received_at' => now(),
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                ReceivingNoteItem::create([
                    'receiving_note_id' => $rn->id,
                    'product_id' => $item['product_id'],
                    'quantity_received' => $item['quantity_received'],
                ]);

                // Tambah stok ke gudang
                $this->inventoryService->adjustStock(
                    $teamId,
                    $warehouseId,
                    $item['product_id'],
                    $item['quantity_received'],
                    'in',
                    'purchase',
                    (string) $rn->id,
                    "Penerimaan barang dari PO {$po->po_number}"
                );
            }

            $po->update(['status' => 'received']);

            return $rn;
        });
    }
}
