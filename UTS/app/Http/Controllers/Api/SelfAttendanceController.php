<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Employee;
use App\Services\Audit\AuditLogger;
use App\Services\Tenancy\TeamContext;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SelfAttendanceController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function show(): JsonResponse
    {
        $employee = $this->ownEmployee();

        if (! $employee) {
            return $this->unlinked();
        }

        $attendances = $employee->attendances()->latest('date')->limit(30)->get();

        return response()->json([
            'status' => 'sukses',
            'data' => [
                'employee' => [
                    'id' => $employee->id,
                    'name' => $employee->name,
                    'position' => $employee->position,
                ],
                'today_attendance' => $this->todayAttendance($employee),
                'attendances' => $attendances,
            ],
        ]);
    }

    public function clockIn(Request $request): JsonResponse
    {
        $employee = $this->ownEmployee();

        if (! $employee) {
            return $this->unlinked();
        }

        $validated = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
        ]);
        $date = $validated['date'] ?? Carbon::today()->toDateString();

        if ($this->attendanceOn($employee, $date)) {
            return $this->conflict('Anda sudah absen masuk pada tanggal tersebut.');
        }

        $attendance = Attendance::create([
            'employee_id' => $employee->id,
            'date' => $date,
            'clock_in' => now()->format('H:i:s'),
            'clock_out' => null,
            'status' => 'Hadir',
        ]);

        $this->auditLogger->log(
            'attendance.self_clocked_in',
            $attendance,
            [],
            ['employee_id' => $employee->id, 'date' => $date],
            description: 'Absen masuk mandiri dicatat.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Absen masuk berhasil dicatat.',
            'data' => $attendance,
        ], Response::HTTP_CREATED);
    }

    public function clockOut(Request $request): JsonResponse
    {
        $employee = $this->ownEmployee();

        if (! $employee) {
            return $this->unlinked();
        }

        $validated = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
        ]);
        $date = $validated['date'] ?? Carbon::today()->toDateString();

        $attendance = $this->attendanceOn($employee, $date);

        if (! $attendance) {
            return $this->conflict('Belum ada absen masuk pada tanggal tersebut.');
        }

        if ($attendance->clock_out !== null) {
            return $this->conflict('Anda sudah absen pulang pada tanggal tersebut.');
        }

        $attendance->update(['clock_out' => now()->format('H:i:s')]);

        $this->auditLogger->log(
            'attendance.self_clocked_out',
            $attendance,
            [],
            ['employee_id' => $employee->id, 'date' => $date],
            description: 'Absen pulang mandiri dicatat.',
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Absen pulang berhasil dicatat.',
            'data' => $attendance->refresh(),
        ]);
    }

    private function ownEmployee(): ?Employee
    {
        $team = app(TeamContext::class)->requireTeam();

        return Employee::where('team_id', $team->getKey())
            ->where('user_id', request()->user()?->getKey())
            ->first();
    }

    private function attendanceOn(Employee $employee, string $date): ?Attendance
    {
        return $employee->attendances()->whereDate('date', $date)->first();
    }

    private function todayAttendance(Employee $employee): ?Attendance
    {
        return $this->attendanceOn($employee, Carbon::today()->toDateString());
    }

    private function unlinked(): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Employee Not Linked',
            'status' => Response::HTTP_NOT_FOUND,
            'detail' => 'Akun Anda belum tertaut ke data karyawan (employees.user_id). Hubungi admin untuk menautkan.',
            'instance' => request()->fullUrl(),
        ], Response::HTTP_NOT_FOUND, ['Content-Type' => 'application/problem+json']);
    }

    private function conflict(string $detail): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Conflict',
            'status' => Response::HTTP_CONFLICT,
            'detail' => $detail,
            'instance' => request()->fullUrl(),
        ], Response::HTTP_CONFLICT, ['Content-Type' => 'application/problem+json']);
    }
}
