<?php

namespace App\Http\Requests\Api;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

class AdjustStockRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'stok' => ['nullable', 'integer', 'min:0'],
            'quantity' => ['nullable', 'integer'],
            'perubahan' => ['nullable', 'integer'],
            'minimum_stock' => ['nullable', 'integer', 'min:0'],
            'alasan' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $hasValue = $this->has('stok') || $this->has('quantity') || $this->has('perubahan');

            if (! $hasValue) {
                $validator->errors()->add('stok', 'Stok, quantity, atau perubahan harus diisi.');
            }
        });
    }
}
