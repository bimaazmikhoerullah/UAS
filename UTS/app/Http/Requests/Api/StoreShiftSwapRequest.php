<?php

namespace App\Http\Requests\Api;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreShiftSwapRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'requester_name' => ['required', 'string', 'max:255'],
            'requester_shift_label' => ['required', 'string', 'max:255'],
            'target_peer_name' => ['required', 'string', 'max:255'],
            'target_peer_role' => ['nullable', 'string', 'max:255'],
            'target_peer_shift_label' => ['required', 'string', 'max:255'],
            'target_date' => ['required', 'string', 'max:100'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
