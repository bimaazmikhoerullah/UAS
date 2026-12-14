<?php

namespace Tests\Feature\Api;

use App\Models\Employee;
use App\Models\StaffShift;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShiftApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user, 'api');
    }

    private function makeShift(array $overrides = []): StaffShift
    {
        return StaffShift::create(array_merge([
            'team_id' => $this->user->current_team_id,
            'staff_name' => 'Staf Test',
            'role_title' => 'Kasir',
            'shift_period' => 'pagi',
            'attendance_status' => 'scheduled',
            'weekly_days' => ['Sen' => 'pagi', 'Sel' => 'pagi'],
        ], $overrides));
    }

    public function test_it_can_create_list_update_and_delete_shifts()
    {
        $this->postJson('/api/v1/shifts', [
            'staff_name' => 'Bima Staf',
            'role_title' => 'Kasir',
            'shift_period' => 'siang',
            'weekly_days' => ['Sen' => 'siang', 'Sel' => 'siang'],
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.staff_name', 'Bima Staf')
            ->assertJsonPath('data.initials', 'BS')
            ->assertJsonPath('data.shift_period', 'siang');

        $shift = StaffShift::query()->firstOrFail();

        $this->getJson('/api/v1/shifts')
            ->assertStatus(200)
            ->assertJsonFragment(['staff_name' => 'Bima Staf']);

        $this->patchJson('/api/v1/shifts/'.$shift->id, [
            'shift_period' => 'malam',
            'attendance_status' => 'working',
            'clock_in_time' => '22:00 WIB',
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.shift_period', 'malam')
            ->assertJsonPath('data.attendance_status', 'working');

        $this->deleteJson('/api/v1/shifts/'.$shift->id)->assertStatus(200);
        $this->assertDatabaseCount('staff_shifts', 0);
    }

    public function test_clearing_all_shifts_only_affects_own_workspace()
    {
        $this->makeShift();
        $other = User::factory()->create();
        StaffShift::create([
            'team_id' => $other->current_team_id,
            'staff_name' => 'Staf Lain',
            'shift_period' => 'pagi',
        ]);

        $this->deleteJson('/api/v1/shifts')->assertStatus(200);

        $this->assertDatabaseCount('staff_shifts', 1);
        $this->assertDatabaseHas('staff_shifts', ['staff_name' => 'Staf Lain']);
    }

    public function test_swap_request_lifecycle()
    {
        $create = $this->postJson('/api/v1/shift-swap-requests', [
            'requester_name' => 'Andi',
            'requester_shift_label' => 'Pagi',
            'target_peer_name' => 'Budi',
            'target_peer_role' => 'Kasir',
            'target_peer_shift_label' => 'Siang',
            'target_date' => 'Senin, 15 Des 2026',
            'reason' => 'Keperluan keluarga',
        ]);
        $create->assertStatus(201)->assertJsonPath('data.status', 'pending');
        $id = $create->json('data.id');

        $this->patchJson('/api/v1/shift-swap-requests/'.$id, [
            'status' => 'approved',
            'reviewer_name' => 'Owner (Admin)',
            'review_note' => 'Disetujui.',
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'approved');

        // Keputusan kedua atas pengajuan yang sama ditolak.
        $this->patchJson('/api/v1/shift-swap-requests/'.$id, ['status' => 'rejected'])
            ->assertStatus(422);
    }

    public function test_shift_rules_roundtrip_and_default_404()
    {
        $this->getJson('/api/v1/shift-rules')->assertStatus(404);

        $this->putJson('/api/v1/shift-rules', [
            'late_tolerance_minutes' => 10,
            'early_checkin_minutes' => 45,
            'require_swap_h1' => false,
            'gps_radius_meters' => 250,
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.late_tolerance_minutes', 10)
            ->assertJsonPath('data.require_swap_h1', false);

        $this->getJson('/api/v1/shift-rules')
            ->assertStatus(200)
            ->assertJsonPath('data.gps_radius_meters', 250);
    }

    public function test_self_attendance_clock_in_and_out_flow()
    {
        Employee::create([
            'team_id' => $this->user->current_team_id,
            'user_id' => $this->user->id,
            'name' => 'Saya Sendiri',
            'position' => 'Kasir',
            'salary' => 3000000,
        ]);

        $this->postJson('/api/v1/shift-self-attendance/clock-out')
            ->assertStatus(409);

        $this->postJson('/api/v1/shift-self-attendance/clock-in')
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'Hadir');

        $this->postJson('/api/v1/shift-self-attendance/clock-in')
            ->assertStatus(409);

        $this->postJson('/api/v1/shift-self-attendance/clock-out')
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'Hadir');

        $show = $this->getJson('/api/v1/shift-self-attendance')->assertStatus(200);
        $show->assertJsonPath('data.employee.name', 'Saya Sendiri');
        $this->assertNotNull($show->json('data.today_attendance.clock_out'));
    }

    public function test_self_attendance_requires_a_linked_employee()
    {
        $this->getJson('/api/v1/shift-self-attendance')
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json');
    }
}
