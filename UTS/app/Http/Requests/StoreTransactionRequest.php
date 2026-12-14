<?php

namespace App\Http\Requests;

use App\Services\Tenancy\TeamContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTransactionRequest extends FormRequest
{
    /**
     * The valid payment methods supported by the POS.
     */
    public const PAYMENT_METHODS = ['cash', 'qris', 'edc', 'kasbon'];

    /**
     * The flat member discount percentage applied when the loyalty discount is enabled.
     *
     * @var int
     */
    public const MEMBER_DISCOUNT_PERCENT = 10;

    /**
     * The PPN (VAT) percentage applied when tax is enabled.
     *
     * @var int
     */
    public const TAX_PERCENT = 11;

    protected function prepareForValidation(): void
    {
        $headerKey = trim((string) $this->header('Idempotency-Key', ''));

        if ($headerKey !== '') {
            $this->merge(['idempotency_key' => $headerKey]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $teamId = app(TeamContext::class)->id();

        return [
            'items' => 'required|array|min:1',
            'items.*.sku' => [
                'required', 'string', 'max:20',
                Rule::exists('products', 'sku')->where('team_id', $teamId),
            ],
            'items.*.quantity' => 'required|integer|min:1',
            'payment_method' => 'required|in:'.implode(',', self::PAYMENT_METHODS),
            'member_discount' => 'boolean',
            // Diskon eksplisit (mis. tarif per member/voucher dari UI kasir).
            // Bila diisi, nilai ini dipakai apa adanya dan didahulukan atas
            // diskon flat member_discount; validasi terhadap subtotal
            // dilakukan controller setelah harga produk dikunci.
            'discount_amount' => 'nullable|integer|min:0',
            'apply_tax' => 'boolean',
            'cash_received' => 'required_if:payment_method,cash|nullable|integer|min:1',
            'idempotency_key' => ['nullable', 'string', 'max:255'],
            'outlet_id' => [
                'nullable', 'integer',
                Rule::exists('outlets', 'id')->where('team_id', $teamId),
            ],
            'warehouse_id' => [
                'nullable', 'integer',
                Rule::exists('warehouses', 'id')->where('team_id', $teamId),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'items.*.sku.exists' => 'Salah satu SKU tidak ditemukan di katalog produk workspace ini.',
            'payment_method.required' => 'Metode pembayaran wajib dipilih.',
            'cash_received.required_if' => 'Jumlah uang tunai yang diterima wajib diisi untuk metode tunai.',
            'cash_received.integer' => 'Jumlah uang tunai harus berupa bilangan bulat.',
            'cash_received.min' => 'Jumlah uang tunai tidak valid.',
        ];
    }
}
