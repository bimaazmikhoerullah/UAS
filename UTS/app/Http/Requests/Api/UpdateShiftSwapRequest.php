<?php

namespace App\Http\Requests\Api;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateShiftSwapRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'status' => ['required', 'string', 'in:approved,delayed,rejected'],
            'reviewer_name' => ['nullable', 'string', 'max:255'],
            'review_note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
