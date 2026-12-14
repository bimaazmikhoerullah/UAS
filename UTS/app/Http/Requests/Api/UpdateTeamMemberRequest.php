<?php

namespace App\Http\Requests\Api;

use App\Enums\TeamPermission;
use App\Enums\TeamRole;
use App\Models\Team;
use App\Models\User;
use App\Services\Tenancy\TeamContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateTeamMemberRequest extends FormRequest
{
    /**
     * Otorisasi dijalankan sebelum validasi agar aktor tanpa izin
     * mendapat 403, bukan 422 dari aturan role yang bergantung pada aktor.
     */
    public function authorize(): bool
    {
        $team = app(TeamContext::class)->team();

        return $team !== null
            && $this->user()?->hasTeamPermission($team, TeamPermission::UpdateMember) === true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $team = app(TeamContext::class)->requireTeam();
        $actorRole = $this->user()->teamRole($team) ?? TeamRole::Member;

        return [
            'role' => [
                'required', 'string',
                Rule::in(array_column(TeamRole::assignableBy($actorRole), 'value')),
            ],
        ];
    }

    /**
     * Pastikan target adalah anggota tim aktif dan bukan owner.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Team $team */
            $team = app(TeamContext::class)->requireTeam();
            $target = $this->route('user');

            if (! $target instanceof User) {
                return;
            }

            $membership = $team->memberships()->where('user_id', $target->id)->first();

            if ($membership === null) {
                $validator->errors()->add('user', 'User bukan anggota workspace ini.');

                return;
            }

            if ($membership->role === TeamRole::Owner) {
                $validator->errors()->add('user', 'Role owner tidak dapat diubah melalui endpoint ini.');
            }
        });
    }
}
