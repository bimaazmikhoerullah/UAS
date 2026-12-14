<?php

namespace App\Http\Controllers\Api;

use App\Models\ApiKey;
use App\Models\WebhookSubscription;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class DeveloperController extends Controller
{
    public function __construct()
    {
        $this->middleware('api.key:'.ApiKey::SCOPE_DEVELOPER_KEYS_READ)->only('indexKeys');
        $this->middleware('api.key:'.ApiKey::SCOPE_DEVELOPER_KEYS_WRITE)->only('storeKey');
        $this->middleware('api.key:'.ApiKey::SCOPE_DEVELOPER_WEBHOOKS_READ)->only('indexWebhooks');
        $this->middleware('api.key:'.ApiKey::SCOPE_DEVELOPER_WEBHOOKS_WRITE)->only('storeWebhook');
    }

    public function indexKeys(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        return response()->json([
            'status' => 'sukses',
            'data' => ApiKey::where('team_id', $team->getKey())
                ->get(['id', 'team_id', 'name', 'prefix', 'scopes', 'last_used_at', 'revoked_at', 'created_at', 'updated_at']),
        ]);
    }

    public function storeKey(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'scopes' => ['sometimes', 'array', 'min:1'],
            'scopes.*' => ['string', Rule::in(ApiKey::AVAILABLE_SCOPES)],
        ]);

        [$apiKey, $plainTextKey] = ApiKey::issueForTeam(
            teamId: $team->getKey(),
            name: $validated['name'],
            scopes: $validated['scopes'] ?? ApiKey::AVAILABLE_SCOPES,
        );

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'API Key berhasil dibuat.',
            'data' => $apiKey,
            'api_key' => $plainTextKey,
        ], Response::HTTP_CREATED);
    }

    public function indexWebhooks(): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        return response()->json([
            'status' => 'sukses',
            'data' => WebhookSubscription::where('team_id', $team->getKey())
                ->get(['id', 'team_id', 'target_url', 'event_type', 'created_at', 'updated_at']),
        ]);
    }

    public function storeWebhook(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $validated = $request->validate([
            'url' => $this->webhookUrlRules(),
            'event' => ['required', 'string', Rule::in(WebhookSubscription::ALLOWED_EVENT_TYPES)],
        ]);

        $plainTextSecret = Str::random(32);
        $webhook = WebhookSubscription::create([
            'team_id' => $team->getKey(),
            'target_url' => $validated['url'],
            'event_type' => $validated['event'],
            'secret_hash' => WebhookSubscription::hashSecret($plainTextSecret),
        ]);

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Webhook berhasil didaftarkan.',
            'data' => $webhook,
            'secret' => $plainTextSecret,
        ], Response::HTTP_CREATED);
    }

    /** @return list<string> */
    private function webhookUrlRules(): array
    {
        $rules = ['required', 'url', 'max:2048'];

        if (app()->isProduction()) {
            $rules[] = 'regex:/^https:\/\//i';
        }

        return $rules;
    }
}
