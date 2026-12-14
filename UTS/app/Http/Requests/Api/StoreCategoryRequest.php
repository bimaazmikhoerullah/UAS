<?php

namespace App\Http\Requests\Api;

use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCategoryRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $teamId = app(TeamContext::class)->id();

        return [
            'name' => [
                'required', 'string', 'max:100',
                Rule::unique('categories', 'name')->where('team_id', $teamId),
            ],
            'slug' => [
                'required', 'string', 'max:100',
                Rule::unique('categories', 'slug')->where('team_id', $teamId),
            ],
            'description' => ['nullable', 'string'],
        ];
    }
}
