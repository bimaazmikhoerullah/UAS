<?php

namespace App\Http\Requests\Api;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCustomerRequest extends FormRequest
{
    /**
     * Semua field parsial ("sometimes") agar request yang sama melayani
     * PUT (form edit pelanggan) maupun PATCH (delta poin dari transaksi).
     * `loyalty_points` adalah nilai absolut; `loyalty_points_delta` adalah
     * perubahan relatif yang diterapkan controller ke poin saat ini.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'loyalty_points' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'loyalty_points_delta' => ['sometimes', 'integer'],
        ];
    }
}
