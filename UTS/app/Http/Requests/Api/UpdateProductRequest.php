<?php

namespace App\Http\Requests\Api;

use App\Models\Product;
use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProductRequest extends FormRequest
{
    /**
     * Semua field bersifat parsial ("sometimes") agar request yang sama
     * melayani PUT (payload penuh dari frontend) maupun PATCH (sebagian).
     * SKU dan barcode tetap unik per team, kecuali untuk produk ini sendiri.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $teamId = app(TeamContext::class)->id();

        $productId = Product::query()
            ->where('team_id', $teamId)
            ->where('sku', $this->route('sku'))
            ->value('id');

        return [
            'sku' => [
                'sometimes', 'string', 'max:20',
                Rule::unique('products', 'sku')->where('team_id', $teamId)->ignore($productId),
            ],
            'nama' => ['sometimes', 'nullable', 'string', 'max:255'],
            'name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'kategori_id' => [
                'sometimes', 'nullable', 'integer',
                Rule::exists('categories', 'id')->where('team_id', $teamId),
            ],
            'unit_id' => [
                'sometimes', 'nullable', 'integer',
                Rule::exists('units', 'id')->where('team_id', $teamId),
            ],
            'barcode' => [
                'sometimes', 'nullable', 'string', 'max:50',
                Rule::unique('products', 'barcode')->where('team_id', $teamId)->ignore($productId),
            ],
            'deskripsi' => ['sometimes', 'nullable', 'string'],
            'description' => ['sometimes', 'nullable', 'string'],
            'harga' => ['sometimes', 'integer', 'min:0'],
            'harga_grosir' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'min_qty_grosir' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'minimum_stock' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'cost' => ['sometimes', 'nullable', 'integer', 'min:0'],
        ];
    }
}
