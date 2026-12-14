<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Employee;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EmployeeController extends Controller
{
    public function index(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $employees = Employee::where('team_id', $team->id)->with('attendances')->get();

        return response()->json([
            'status' => 'sukses',
            'data' => $employees,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'position' => 'required|string|max:100',
            'salary' => 'required|numeric|min:0',
            'status' => 'nullable|string',
        ]);

        $validated['team_id'] = $team->id;
        $employee = Employee::create($validated);

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Karyawan berhasil ditambahkan.',
            'data' => $employee,
        ], Response::HTTP_CREATED);
    }

    public function storeAttendance(Request $request, Employee $employee): JsonResponse
    {
        // Route binding berjalan sebelum konteks team dipasang, jadi
        // kepemilikan team diverifikasi eksplisit di sini.
        $team = app(TeamContext::class)->requireTeam();
        abort_unless((int) $employee->team_id === (int) $team->id, 404);

        $validated = $request->validate([
            'date' => 'required|date',
            'clock_in' => 'nullable',
            'clock_out' => 'nullable',
            'status' => 'required|string',
        ]);

        $validated['employee_id'] = $employee->id;
        $attendance = Attendance::create($validated);

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Absensi berhasil dicatat.',
            'data' => $attendance,
        ], Response::HTTP_CREATED);
    }
}
