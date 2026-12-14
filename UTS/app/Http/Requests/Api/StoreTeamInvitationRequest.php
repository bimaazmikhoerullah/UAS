<?php

namespace App\Http\Requests\Api;

use App\Enums\TeamPermission;
use App\Enums\TeamRole;
use App\Rules\UniqueTeamInvitation;
use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTeamInvitationRequest extends FormRequest
{
    /**
     * Otorisasi dijalankan sebelum validasi agar aktor tanpa izin
     * mendapat 403, bukan 422 dari aturan role yang bergantung pada aktor.
     */
    public function authorize(): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null
            && $this->user()?->hasTeamPermission($team, TeamPermission::CreateInvitation) === true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $team = app(TeamContext::class)->requireTeam();
        $actorRole = $this->user()->teamRole($team) ?? TeamRole::Member;

        return [
            'email' => ['required', 'string', 'email', 'max:255', new UniqueTeamInvitation($team)],
            'role' => [
                'required', 'string',
                Rule::in(array_column(TeamRole::assignableBy($actorRole), 'value')),
            ],
        ];
    }
}
