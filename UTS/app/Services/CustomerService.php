<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\LoyaltyPointLedger;
use Illuminate\Support\Facades\DB;

class CustomerService
{
    /**
     * Menyesuaikan poin loyalitas pelanggan secara atomik.
     */
    public function adjustPoints(int $teamId, int $customerId, int $change, string $type, ?string $refId = null, ?string $notes = null): void
    {
        DB::transaction(function () use ($teamId, $customerId, $change, $type, $refId, $notes) {
            $customer = Customer::where('team_id', $teamId)->lockForUpdate()->findOrFail($customerId);

            $before = $customer->loyalty_points;
            $after = $before + $change;

            $customer->update(['loyalty_points' => $after]);

            LoyaltyPointLedger::create([
                'team_id' => $teamId,
                'customer_id' => $customerId,
                'points_before' => $before,
                'points_change' => $change,
                'points_after' => $after,
                'reference_type' => $type,
                'reference_id' => $refId,
                'notes' => $notes,
            ]);
        });
    }
}
