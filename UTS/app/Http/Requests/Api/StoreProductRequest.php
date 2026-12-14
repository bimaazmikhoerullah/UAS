<?php

namespace App\Http\Requests\Api;

use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProductRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $teamId = app(TeamContext::class)->id();

        return [
            'sku' => [
                'required', 'string', 'max:20',
                Rule::unique('products', 'sku')->where('team_id', $teamId),
            ],
            'nama' => ['nullable', 'string', 'max:255'],
            'name' => ['required_without:nama', 'string', 'max:255'],
            'kategori_id' => [
                'nullable', 'integer',
                Rule::exists('categories', 'id')->where('team_id', $teamId),
            ],
            'unit_id' => [
                'nullable', 'integer',
                Rule::exists('units', 'id')->where('team_id', $teamId),
            ],
            'barcode' => [
                'nullable', 'string', 'max:50',
                Rule::unique('products', 'barcode')->where('team_id', $teamId),
            ],
            'deskripsi' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'harga' => ['required', 'integer', 'min:0'],
            'harga_grosir' => ['nullable', 'integer', 'min:0'],
            'min_qty_grosir' => ['nullable', 'integer', 'min:1'],
            'stock' => ['required', 'integer', 'min:0'],
            'minimum_stock' => ['nullable', 'integer', 'min:0'],
            'cost' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
