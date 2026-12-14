<?php

namespace App\Http\Requests\Api;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateShiftRuleRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'late_tolerance_minutes' => ['sometimes', 'integer', 'min:0', 'max:480'],
            'early_checkin_minutes' => ['sometimes', 'integer', 'min:0', 'max:480'],
            'require_swap_h1' => ['sometimes', 'boolean'],
            'gps_radius_meters' => ['sometimes', 'integer', 'min:0', 'max:100000'],
        ];
    }
}
