<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;

class SubscriptionController extends Controller
{
    public function show(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $subscription = Subscription::firstOrCreate(
            ['team_id' => $team->id],
            ['plan_name' => 'Enterprise Pro', 'status' => 'active', 'expires_at' => now()->addYear()]
        );

        return response()->json([
            'status' => 'sukses',
            'data' => $subscription,
        ]);
    }
}
