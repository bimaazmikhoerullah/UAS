<?php

namespace App\Http\Requests\Api;

use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUnitRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $teamId = app(TeamContext::class)->id();

        return [
            'name' => [
                'required', 'string', 'max:50',
                Rule::unique('units', 'name')->where('team_id', $teamId),
            ],
            'symbol' => [
                'required', 'string', 'max:10',
                Rule::unique('units', 'symbol')->where('team_id', $teamId),
            ],
        ];
    }
}
