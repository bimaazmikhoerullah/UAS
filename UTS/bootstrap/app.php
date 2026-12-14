<?php

use App\Http\Middleware\EnsureApiKey;
use App\Http\Middleware\FormatJsonResponse;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\ResolveTeamContext;
use App\Http\Middleware\SetTeamUrlDefaults;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Middleware\HandleCors;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->prepend(HandleCors::class);

        $middleware->api(append: [
            FormatJsonResponse::class,
        ]);

        $middleware->alias([
            'team.context' => ResolveTeamContext::class,
            'api.key' => EnsureApiKey::class,
        ]);

        $middleware->web(append: [
            HandleInertiaRequests::class,
            SetTeamUrlDefaults::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api') || $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->render(function (NotFoundHttpException $e, Request $request) {
            if ($request->is('api') || $request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'type' => 'about:blank',
                    'title' => 'Not Found',
                    'status' => 404,
                    'detail' => 'Route atau resource yang diminta tidak ditemukan.',
                    'instance' => $request->fullUrl(),
                ], 404, ['Content-Type' => 'application/problem+json']);
            }
        });

        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api') || $request->is('api/*') || $request->expectsJson()) {
                $reason = $request->attributes->get('keycloak_auth_error');

                $detail = match ($reason) {
                    'missing_token' => 'Header Authorization: Bearer <token> wajib diisi.',
                    'expired_token' => 'Token akses sudah kedaluwarsa.',
                    'malformed_token' => 'Format token akses tidak valid.',
                    'jwks_unavailable' => 'Layanan identitas sedang tidak tersedia.',
                    'unknown_key' => 'Kunci penandatangan token tidak dikenal.',
                    'user_not_found' => 'User tidak terdaftar di aplikasi.',
                    default => 'Autentikasi diperlukan untuk mengakses resource ini.',
                };

                return response()->json([
                    'type' => 'about:blank',
                    'title' => 'Unauthorized',
                    'status' => 401,
                    'detail' => $detail,
                    'instance' => $request->fullUrl(),
                ], 401, [
                    'Content-Type' => 'application/problem+json',
                    'WWW-Authenticate' => 'Bearer',
                ]);
            }
        });

        $exceptions->render(function (AuthorizationException $e, Request $request) {
            if ($request->is('api') || $request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'type' => 'about:blank',
                    'title' => 'Forbidden',
                    'status' => 403,
                    'detail' => 'Anda tidak memiliki izin untuk melakukan aksi ini.',
                    'instance' => $request->fullUrl(),
                ], 403, ['Content-Type' => 'application/problem+json']);
            }
        });

        $exceptions->render(function (AccessDeniedHttpException $e, Request $request) {
            if ($request->is('api') || $request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'type' => 'about:blank',
                    'title' => 'Forbidden',
                    'status' => 403,
                    'detail' => $e->getMessage() !== '' ? $e->getMessage() : 'Anda tidak memiliki izin untuk melakukan aksi ini.',
                    'instance' => $request->fullUrl(),
                ], 403, ['Content-Type' => 'application/problem+json']);
            }
        });

        $exceptions->render(function (ThrottleRequestsException $e, Request $request) {
            if ($request->is('api') || $request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'type' => 'about:blank',
                    'title' => 'Too Many Requests',
                    'status' => 429,
                    'detail' => 'Terlalu banyak request. Silakan coba lagi nanti.',
                    'instance' => $request->fullUrl(),
                ], 429, array_merge($e->getHeaders(), [
                    'Content-Type' => 'application/problem+json',
                ]));
            }
        });

        $exceptions->render(function (ValidationException $e, Request $request) {
            if ($request->is('api') || $request->is('api/*') || $request->expectsJson()) {
                $invalidParams = [];
                foreach ($e->errors() as $field => $messages) {
                    $invalidParams[] = [
                        'name' => $field,
                        'reason' => $messages[0] ?? 'Nilai tidak valid.',
                    ];
                }

                return response()->json([
                    'type' => 'about:blank',
                    'title' => 'Unprocessable Entity',
                    'status' => 422,
                    'detail' => 'Format payload atau parameter tidak memenuhi validasi.',
                    'instance' => $request->fullUrl(),
                    'invalid_params' => $invalidParams,
                    'invalid-params' => $invalidParams,
                ], 422, ['Content-Type' => 'application/problem+json']);
            }
        });
    })->create();
