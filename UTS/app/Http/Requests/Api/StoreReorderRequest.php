<?php

namespace App\Http\Requests\Api;

use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreReorderRequest extends FormRequest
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
                Rule::exists('products', 'sku')->where('team_id', $teamId),
            ],
            'quantity' => ['required', 'integer', 'min:1'],
            'supplier' => ['sometimes', 'nullable', 'string', 'max:255'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ];
    }
}
