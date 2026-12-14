<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CompanySetting;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class SettingController extends Controller
{
    public function index(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $qrisImage = CompanySetting::where('team_id', $team->id)
            ->where('key', 'qris_image_path')
            ->first();

        return response()->json([
            'status' => 'sukses',
            'data' => CompanySetting::where('team_id', $team->id)->get(),
            'qris_image_path' => $qrisImage?->value ?? null,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        // Handle QRIS image upload
        if ($request->hasFile('qris_image')) {
            return $this->uploadQrisImage($request, $team);
        }

        // Handle QRIS image delete
        if ($request->has('delete_qris_image') && $request->boolean('delete_qris_image')) {
            return $this->deleteQrisImage($team);
        }

        $validated = $request->validate([
            'key' => 'required|string|max:100',
            'value' => 'nullable|string',
        ]);

        $setting = CompanySetting::updateOrCreate(
            ['team_id' => $team->id, 'key' => $validated['key']],
            ['value' => $validated['value']]
        );

        return response()->json(['status' => 'sukses', 'pesan' => 'Pengaturan berhasil diperbarui.', 'data' => $setting]);
    }

    private function uploadQrisImage(Request $request, $team): JsonResponse
    {
        $request->validate([
            'qris_image' => [
                'required',
                'image',
                'mimes:jpeg,jpg,png,webp',
                'max:5120', // 5MB
            ],
        ]);

        // Delete previous image if exists
        $previous = CompanySetting::where('team_id', $team->id)
            ->where('key', 'qris_image_path')
            ->first();

        if ($previous && $previous->value) {
            Storage::disk('public')->delete($previous->value);
        }

        $path = $request->file('qris_image')->store('qris_images', 'public');

        CompanySetting::updateOrCreate(
            ['team_id' => $team->id, 'key' => 'qris_image_path'],
            ['value' => $path]
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Gambar QRIS berhasil diunggah.',
            'qris_image_path' => $path,
            'qris_image_url' => Storage::disk('public')->url($path),
        ], Response::HTTP_CREATED);
    }

    private function deleteQrisImage($team): JsonResponse
    {
        $image = CompanySetting::where('team_id', $team->id)
            ->where('key', 'qris_image_path')
            ->first();

        if ($image && $image->value) {
            Storage::disk('public')->delete($image->value);
            $image->delete();
        }

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Gambar QRIS berhasil dihapus.',
        ]);
    }
}
