<?php

namespace App\Http\Requests\Api;

use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePosTransactionRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $headerKey = trim((string) $this->header('Idempotency-Key', ''));

        if ($headerKey !== '') {
            $this->merge(['idempotency_key' => $headerKey]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $teamId = app(TeamContext::class)->id();

        return [
            'items' => ['required', 'array', 'min:1'],
            'items.*.sku' => [
                'required', 'string', 'max:20',
                Rule::exists('products', 'sku')->where('team_id', $teamId),
            ],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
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
}
