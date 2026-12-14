<?php

namespace Tests\Feature\Api;

use App\Models\Employee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EmployeeApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user, 'api');
    }

    public function test_it_can_create_and_list_employees()
    {
        $this->postJson('/api/v1/employees', [
            'name' => 'Karyawan Test',
            'position' => 'Kasir',
            'salary' => 3500000,
            'status' => 'Aktif',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Karyawan Test');

        $this->getJson('/api/v1/employees')
            ->assertStatus(200)
            ->assertJsonFragment(['name' => 'Karyawan Test'])
            ->assertJsonPath('data.0.attendances', []);
    }

    public function test_it_can_record_attendance_and_list_it_nested_under_employee()
    {
        $this->postJson('/api/v1/employees', [
            'name' => 'Karyawan Absen',
            'position' => 'Barista',
            'salary' => 3000000,
        ])->assertStatus(201);
        $employee = Employee::query()->firstOrFail();

        $this->postJson('/api/v1/employees/'.$employee->id.'/attendances', [
            'date' => '2026-12-14',
            'clock_in' => '08:00:00',
            'clock_out' => '16:00:00',
            'status' => 'Hadir',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'Hadir');

        $this->getJson('/api/v1/employees')
            ->assertStatus(200)
            ->assertJsonPath('data.0.attendances.0.status', 'Hadir')
            ->assertJsonPath('data.0.attendances.0.employee_id', $employee->id);
    }

    public function test_recording_attendance_for_another_workspaces_employee_is_not_found()
    {
        $other = User::factory()->create();
        $foreign = Employee::create([
            'team_id' => $other->current_team_id,
            'name' => 'Karyawan Team Lain',
            'position' => 'Kasir',
            'salary' => 1000000,
        ]);

        $this->postJson('/api/v1/employees/'.$foreign->id.'/attendances', [
            'date' => '2026-12-14',
            'status' => 'Hadir',
        ])->assertStatus(404);

        $this->assertDatabaseCount('attendances', 0);
    }

    public function test_employee_list_is_isolated_per_workspace()
    {
        $other = User::factory()->create();
        Employee::create([
            'team_id' => $other->current_team_id,
            'name' => 'Rahasia Team Lain',
            'position' => 'Kasir',
            'salary' => 1000000,
        ]);

        $this->getJson('/api/v1/employees')
            ->assertStatus(200)
            ->assertJsonMissing(['name' => 'Rahasia Team Lain']);
    }

    public function test_creating_employee_validates_required_fields()
    {
        $this->postJson('/api/v1/employees', [])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json');
    }
}
