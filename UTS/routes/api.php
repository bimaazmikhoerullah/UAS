<?php

use App\Http\Controllers\Api\AppDataController;
use App\Http\Controllers\Api\AssetController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DeveloperController;
use App\Http\Controllers\Api\EmployeeController;
use App\Http\Controllers\Api\FinanceController;
use App\Http\Controllers\Api\KeycloakAccountController;
use App\Http\Controllers\Api\OrderIngestionController;
use App\Http\Controllers\Api\PaymentGatewayController;
use App\Http\Controllers\Api\PersediaanController;
use App\Http\Controllers\Api\PosController;
use App\Http\Controllers\Api\ProductionController;
use App\Http\Controllers\Api\ProdukController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SelfAttendanceController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\ShiftController;
use App\Http\Controllers\Api\ShiftRuleController;
use App\Http\Controllers\Api\ShiftSwapRequestController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\TeamController;
use App\Http\Controllers\Api\TransaksiController;
use Illuminate\Support\Facades\Route;

Route::middleware(['api'])->group(function () {
    Route::get('/', function () {
        return response()->json([
            'name' => 'Layanan Katalog dan Stok Warung Kelontong Pak Hendy API',
            'version' => 'v1',
            'status' => 'active',
            'auth' => [
                'type' => 'oauth2',
                'flow' => 'authorization_code',
                'issuer' => config('keycloak.issuer'),
                'client_id' => config('keycloak.client_id'),
            ],
            'endpoints' => [
                'me' => url('/api/v1/auth/me'),
                'teams' => url('/api/v1/auth/teams'),
                'switch_team' => url('/api/v1/auth/switch-team'),
                'logout' => url('/api/v1/auth/logout'),
                'workspace' => url('/api/v1/team'),
                'audit_logs' => url('/api/v1/audit-logs'),
                'list_produk' => url('/api/v1/produk'),
                'tambah_produk' => url('/api/v1/produk'),
                'detail_produk' => url('/api/v1/produk/{sku}'),
                'penyesuaian_stok' => url('/api/v1/produk/{sku}/penyesuaian-stok'),
                'pos_transaksi' => url('/api/v1/pos/transaksi'),
                'transaksi_penjualan' => url('/api/v1/transaksi'),
                'transaksi_detail' => url('/api/v1/transaksi/{transactionId}'),
                'pemantauan_stok' => url('/api/v1/persediaan/monitor'),
                'pemesanan_ulang' => url('/api/v1/persediaan/reorder'),
                'daftar_pemesanan_ulang' => url('/api/v1/persediaan/reorder'),
                'laporan_penjualan' => url('/api/v1/reports/sales'),
                'laporan_stok' => url('/api/v1/reports/stock'),
            ],
        ]);
    });

    Route::prefix('v1')->group(function () {
        Route::get('/', function () {
            return response()->json([
                'name' => 'Layanan Katalog dan Stok Warung Kelontong Pak Hendy API',
                'version' => '1.0.0',
                'status' => 'active',
                'auth' => [
                    'type' => 'oauth2',
                    'flow' => 'authorization_code',
                    'issuer' => config('keycloak.issuer'),
                    'client_id' => config('keycloak.client_id'),
                ],
                'endpoints' => [
                    'me' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/auth/me'),
                        'description' => 'Profil principal dan workspace aktif',
                    ],
                    'teams' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/auth/teams'),
                        'description' => 'Daftar workspace yang dapat diakses',
                    ],
                    'switch_team' => [
                        'method' => 'POST',
                        'url' => url('/api/v1/auth/switch-team'),
                        'description' => 'Ganti workspace aktif',
                    ],
                    'logout' => [
                        'method' => 'POST',
                        'url' => url('/api/v1/auth/logout'),
                        'description' => 'Cabut token akses dan catat audit',
                    ],
                    'workspace' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/team'),
                        'description' => 'Detail workspace aktif',
                    ],
                    'audit_logs' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/audit-logs'),
                        'description' => 'Audit log workspace aktif',
                    ],
                    'list_produk' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/produk'),
                        'description' => 'Daftar semua produk',
                    ],
                    'tambah_produk' => [
                        'method' => 'POST',
                        'url' => url('/api/v1/produk'),
                        'description' => 'Tambah produk baru',
                    ],
                    'detail_produk' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/produk/{sku}'),
                        'description' => 'Detail produk berdasarkan SKU',
                    ],
                    'penyesuaian_stok' => [
                        'method' => 'POST',
                        'url' => url('/api/v1/produk/{sku}/penyesuaian-stok'),
                        'description' => 'Sesuaikan stok (bisa juga via POST /api/v1/produk/{sku})',
                    ],
                    'pos_transaksi' => [
                        'method' => 'POST',
                        'url' => url('/api/v1/pos/transaksi'),
                        'description' => 'Proses transaksi penjualan (POS)',
                    ],
                    'transaksi_penjualan' => [
                        'method' => 'POST',
                        'url' => url('/api/v1/transaksi'),
                        'description' => 'Catat transaksi penjualan dan kurangi stok',
                    ],
                    'transaksi_list' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/transaksi'),
                        'description' => 'Daftar transaksi penjualan terbaru',
                    ],
                    'transaksi_detail' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/transaksi/{transactionId}'),
                        'description' => 'Detail transaksi penjualan berdasarkan transaction_id',
                    ],
                    'pemantauan_stok' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/persediaan/monitor'),
                        'description' => 'Pemantauan stok dan status produk',
                    ],
                    'pemesanan_ulang' => [
                        'method' => 'POST',
                        'url' => url('/api/v1/persediaan/reorder'),
                        'description' => 'Buat pemesanan ulang ke supplier',
                    ],
                    'daftar_pemesanan_ulang' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/persediaan/reorder'),
                        'description' => 'Daftar pemesanan ulang (filter: ?status=, ?sku=)',
                    ],
                    'laporan_penjualan' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/reports/sales'),
                        'description' => 'Laporan penjualan (revenue, jumlah transaksi, produk terlaris)',
                    ],
                    'laporan_stok' => [
                        'method' => 'GET',
                        'url' => url('/api/v1/reports/stock'),
                        'description' => 'Laporan persediaan (total stok, nilai stok, status)',
                    ],
                ],
            ]);
        });

        // Alur akun publik: pendaftaran dan pemulihan sandi. Respons generik
        // agar tidak membocorkan keberadaan akun, tetap dibatasi lajunya.
        Route::middleware('throttle:20,1')->group(function () {
            Route::post('auth/register', [KeycloakAccountController::class, 'register'])
                ->name('auth.register');
            Route::post('auth/login', [AuthController::class, 'login'])
                ->name('auth.login');
            Route::post('auth/forgot-password', [KeycloakAccountController::class, 'forgotPassword'])
                ->name('auth.forgot-password');
        });

        Route::middleware(['auth:api', 'throttle:api'])->group(function () {
            Route::get('auth/teams', [AuthController::class, 'teams'])
                ->name('auth.teams');

            // Mutasi akun Keycloak: identitas selalu berasal dari principal token.
            Route::post('auth/verify-email/resend', [KeycloakAccountController::class, 'resendVerification'])
                ->name('auth.verify-email.resend');
            Route::post('auth/verify-email', [KeycloakAccountController::class, 'verifyEmail'])
                ->name('auth.verify-email');
            Route::post('auth/email', [KeycloakAccountController::class, 'updateEmail'])
                ->name('auth.email.update');

            Route::middleware('team.context')->group(function () {
                // Identitas & workspace
                Route::get('auth/me', [AuthController::class, 'me'])
                    ->name('auth.me');
                Route::post('auth/switch-team', [AuthController::class, 'switchTeam'])
                    ->name('auth.switch-team');
                Route::post('auth/logout', [AuthController::class, 'logout'])
                    ->name('auth.logout');
                Route::get('auth/pin', [AuthController::class, 'getPin'])
                    ->name('auth.pin.status');
                Route::post('auth/pin', [AuthController::class, 'savePin'])
                    ->name('auth.pin.save');
                Route::post('auth/pin/verify', [AuthController::class, 'verifyPin'])
                    ->name('auth.pin.verify');

                Route::get('team', [TeamController::class, 'show'])
                    ->name('team.show');
                Route::post('team', [TeamController::class, 'store'])
                    ->name('team.store');
                Route::get('team/members', [TeamController::class, 'members'])
                    ->name('team.members.index');
                Route::patch('team/members/{user}', [TeamController::class, 'updateMember'])
                    ->name('team.members.update');
                Route::delete('team/members/{user}', [TeamController::class, 'removeMember'])
                    ->name('team.members.destroy');
                Route::get('team/invitations', [TeamController::class, 'invitations'])
                    ->name('team.invitations.index');
                Route::post('team/invitations', [TeamController::class, 'storeInvitation'])
                    ->name('team.invitations.store');
                Route::delete('team/invitations/{invitation}', [TeamController::class, 'destroyInvitation'])
                    ->name('team.invitations.destroy');

                Route::get('audit-logs', [AuditLogController::class, 'index'])
                    ->name('audit-logs.index');

                // Shift & absensi mandiri (domain-driven, Level 4.5)
                Route::get('shifts', [ShiftController::class, 'index'])->name('shifts.index');
                Route::post('shifts', [ShiftController::class, 'store'])->name('shifts.store');
                Route::patch('shifts/{shift}', [ShiftController::class, 'update'])->name('shifts.update');
                Route::delete('shifts/{shift}', [ShiftController::class, 'destroy'])->name('shifts.destroy');
                Route::delete('shifts', [ShiftController::class, 'destroyAll'])->name('shifts.destroyAll');
                Route::get('shift-swap-requests', [ShiftSwapRequestController::class, 'index'])->name('shift-swap-requests.index');
                Route::post('shift-swap-requests', [ShiftSwapRequestController::class, 'store'])->name('shift-swap-requests.store');
                Route::patch('shift-swap-requests/{shiftSwapRequest}', [ShiftSwapRequestController::class, 'update'])->name('shift-swap-requests.update');
                Route::get('shift-rules', [ShiftRuleController::class, 'show'])->name('shift-rules.show');
                Route::put('shift-rules', [ShiftRuleController::class, 'update'])->name('shift-rules.update');
                Route::get('shift-self-attendance', [SelfAttendanceController::class, 'show'])->name('shift-self.show');
                Route::post('shift-self-attendance/clock-in', [SelfAttendanceController::class, 'clockIn'])->name('shift-self.clock-in');
                Route::post('shift-self-attendance/clock-out', [SelfAttendanceController::class, 'clockOut'])->name('shift-self.clock-out');

                // Katalog
                Route::apiResource('produk', ProdukController::class)
                    ->only(['index', 'store', 'show']);

                Route::put('produk/{sku}', [ProdukController::class, 'update'])
                    ->name('produk.update');

                Route::patch('produk/{sku}', [ProdukController::class, 'update'])
                    ->name('produk.patch');

                Route::delete('produk/{sku}', [ProdukController::class, 'destroy'])
                    ->name('produk.destroy');

                Route::post('produk/{sku}/penyesuaian-stok', [ProdukController::class, 'adjustStock'])
                    ->name('produk.adjustStock');

                Route::post('produk/{sku}', [ProdukController::class, 'adjustStock'])
                    ->name('produk.adjustStockDirect');

                // Kategori
                Route::get('kategori', [ProdukController::class, 'categories'])
                    ->name('kategori.index');
                Route::post('kategori', [ProdukController::class, 'storeCategory'])
                    ->name('kategori.store');

                // Satuan
                Route::get('satuan', [ProdukController::class, 'units'])
                    ->name('satuan.index');
                Route::post('satuan', [ProdukController::class, 'storeUnit'])
                    ->name('satuan.store');

                // POS & penjualan
                Route::post('pos/transaksi', [PosController::class, 'processTransaction'])
                    ->name('pos.transaction');

                Route::get('transaksi', [TransaksiController::class, 'index'])
                    ->name('transaksi.index');
                Route::post('transaksi', [TransaksiController::class, 'createTransaction'])
                    ->name('transaksi.store');
                Route::get('transaksi/{transactionId}', [TransaksiController::class, 'show'])
                    ->name('transaksi.show');

                // Persediaan
                Route::get('persediaan/monitor', [PersediaanController::class, 'monitorStock'])
                    ->name('persediaan.monitor');
                Route::get('persediaan/reorder', [PersediaanController::class, 'listReorders'])
                    ->name('persediaan.reorder.index');
                Route::post('persediaan/reorder', [PersediaanController::class, 'createReorder'])
                    ->name('persediaan.reorder.store');

                // Laporan
                Route::get('reports/sales', [ReportController::class, 'sales'])
                    ->name('reports.sales');
                Route::get('reports/stock', [ReportController::class, 'stock'])
                    ->name('reports.stock');
                Route::get('reports/product-analytics', [ReportController::class, 'productAnalytics'])
                    ->name('reports.product-analytics');
                Route::get('reports/inventory-analytics', [ReportController::class, 'inventoryAnalytics'])
                    ->name('reports.inventory-analytics');

                // Keuangan & Akuntansi (Level 6)
                Route::get('finance/coa', [FinanceController::class, 'indexCoa'])
                    ->name('finance.coa.index');
                Route::post('finance/coa', [FinanceController::class, 'storeCoa'])
                    ->name('finance.coa.store');
                Route::get('finance/journals', [FinanceController::class, 'indexJournals'])
                    ->name('finance.journals.index');
                Route::post('finance/journals', [FinanceController::class, 'storeJournal'])
                    ->name('finance.journals.store');
                Route::get('finance/reports/profit-loss', [FinanceController::class, 'profitLoss'])
                    ->name('finance.reports.profit-loss');
                Route::get('finance/reports/balance-sheet', [FinanceController::class, 'balanceSheet'])
                    ->name('finance.reports.balance-sheet');

                // Karyawan & Absensi (Level 10)
                Route::get('employees', [EmployeeController::class, 'index'])->name('employees.index');
                Route::post('employees', [EmployeeController::class, 'store'])->name('employees.store');
                Route::post('employees/{employee}/attendances', [EmployeeController::class, 'storeAttendance'])->name('employees.attendances.store');

                // Developer Platform (Level 13)
                Route::get('developer/keys', [DeveloperController::class, 'indexKeys'])->name('developer.keys.index');
                Route::post('developer/keys', [DeveloperController::class, 'storeKey'])->name('developer.keys.store');
                Route::get('developer/webhooks', [DeveloperController::class, 'indexWebhooks'])->name('developer.webhooks.index');
                Route::post('developer/webhooks', [DeveloperController::class, 'storeWebhook'])->name('developer.webhooks.store');

                // SaaS Subscription (Level 15)
                Route::get('subscription', [SubscriptionController::class, 'show'])->name('subscription.show');

                // CRM & Customers (Level 8)
                Route::get('customers', [CustomerController::class, 'index'])->name('customers.index');
                Route::post('customers', [CustomerController::class, 'store'])->name('customers.store');
                Route::put('customers/{customer}', [CustomerController::class, 'update'])->name('customers.update');
                Route::patch('customers/{customer}', [CustomerController::class, 'update'])->name('customers.patch');
                Route::delete('customers/{customer}', [CustomerController::class, 'destroy'])->name('customers.destroy');

                // Asset Management (Level 10)
                Route::get('assets', [AssetController::class, 'index'])->name('assets.index');
                Route::post('assets', [AssetController::class, 'store'])->name('assets.store');

                // Manufacturing & Production (Level 11)
                Route::get('manufacturing/orders', [ProductionController::class, 'index'])->name('manufacturing.orders.index');
                Route::post('manufacturing/orders', [ProductionController::class, 'store'])->name('manufacturing.orders.store');

                // Company Settings (Level 15)
                Route::get('settings', [SettingController::class, 'index'])->name('settings.index');
                Route::post('settings', [SettingController::class, 'update'])->name('settings.update');

                // Frontend workspace document (disimpan sebagai JSON di company_settings)
                Route::get('app-data', [AppDataController::class, 'index'])->name('app-data.index');
                Route::put('app-data', [AppDataController::class, 'update'])->name('app-data.update');
                Route::delete('app-data', [AppDataController::class, 'destroy'])->name('app-data.destroy');

                // Payment Gateways (Level 13)
                Route::get('payments/gateways', [PaymentGatewayController::class, 'index'])->name('payments.gateways.index');
                Route::post('payments/gateways', [PaymentGatewayController::class, 'store'])->name('payments.gateways.store');

                // Order ingestion (fault tolerance)
                Route::post('orders', [OrderIngestionController::class, 'store'])
                    ->name('orders.store');
                Route::get('orders', [OrderIngestionController::class, 'index'])
                    ->name('orders.index');
                Route::get('orders/{transactionId}/status', [OrderIngestionController::class, 'showStatus'])
                    ->name('orders.status');
                Route::patch('orders/{transactionId}/status', [OrderIngestionController::class, 'updateStatus'])
                    ->name('orders.status.update');
            });
        });
    });

    Route::fallback(function () {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Endpoint Not Found',
            'status' => 404,
            'detail' => 'Route API yang diminta tidak ditemukan.',
            'instance' => request()->fullUrl(),
        ], 404, ['Content-Type' => 'application/problem+json']);
    });
});
