<?php

namespace App\Services;

use App\Models\CashShift;
use Illuminate\Support\Facades\DB;

class CashShiftService
{
    /**
     * Membuka shift kasir baru.
     */
    public function openShift(
        int $teamId,
        int $outletId,
        int $registerId,
        int $userId,
        int $openingBalance,
        ?string $notes = null
    ): CashShift {
        return DB::transaction(function () use ($teamId, $outletId, $registerId, $userId, $openingBalance, $notes) {
            // Pastikan tidak ada shift yang masih open untuk register ini
            $existing = CashShift::where('register_id', $registerId)
                ->where('status', 'open')
                ->first();

            if ($existing) {
                throw new \RuntimeException('Register masih memiliki shift yang terbuka.');
            }

            return CashShift::create([
                'team_id' => $teamId,
                'outlet_id' => $outletId,
                'register_id' => $registerId,
                'user_id' => $userId,
                'opening_balance' => $openingBalance,
                'started_at' => now(),
                'status' => 'open',
                'notes' => $notes,
            ]);
        });
    }

    /**
     * Menutup shift kasir.
     */
    public function closeShift(int $cashShiftId, int $closingBalance, ?string $notes = null): CashShift
    {
        return DB::transaction(function () use ($cashShiftId, $closingBalance, $notes) {
            $shift = CashShift::findOrFail($cashShiftId);

            if ($shift->status !== 'open') {
                throw new \RuntimeException('Shift sudah ditutup.');
            }

            $shift->update([
                'closing_balance' => $closingBalance,
                'ended_at' => now(),
                'status' => 'closed',
                'notes' => $notes,
            ]);

            return $shift;
        });
    }
}
