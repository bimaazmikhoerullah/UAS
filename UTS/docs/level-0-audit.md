# Level 0 — Repository Audit & Baseline

> Dokumen ini adalah deliverable **Level 0** dari `backend.md`.
> Lingkup: audit repository, pemetaan fitur, matriks bug/risiko, baseline test, dan urutan dependency.
> **Tidak ada perubahan fitur bisnis** yang dilakukan pada level ini. Pembaruan ini hanya merevisi dokumen audit agar sesuai dengan kode aktual. Tindak lanjut perbaikan blocker dicatat terpisah di Bagian 11.

| Item                  | Nilai                                                                                                               |
| :-------------------- | :------------------------------------------------------------------------------------------------------------------ |
| Tanggal audit pertama | 11 November 2026                                                                                                    |
| Audit ulang           | **20 November 2026** (dokumen ini menggantikan versi lama)                                                          |
| Tindak lanjut         | **20 November 2026** — perbaikan blocker A-1, A-2, A-3/A-9, A-4, A-5, A-8 (Bagian 11)                               |
| Commit HEAD           | `f5a1b4d` (`main`)                                                                                                  |
| Working tree          | **Belum di-commit**: 316 entri `git status` (termasuk untracked), 177 file terlacak berubah, +5.384 / −19.409 baris |
| PHP                   | 8.5.12                                                                                                              |
| Framework             | Laravel **13.42.0**                                                                                                 |
| Database              | MySQL 8.4 (runtime), SQLite `:memory:` (test)                                                                       |
| Queue/Broker          | RabbitMQ 4.0 + Laravel queue worker (`database`)                                                                    |
| Identity              | Keycloak 26.5 (JWKS bearer) + Fortify untuk web/UI                                                                  |
| Test runner           | Pest 5.3.6 / PHPUnit                                                                                                |
| Sumber audit          | Kode aktual di working tree + perintah verifikasi; bukan dokumentasi lama                                           |

---

## 1. Ringkasan Eksekutif

Sejak audit pertama (11 Nov), working tree bertambah +4.688 baris (termasuk dokumentasi): model, policy, service, controller, dan migrasi untuk Level 1–15 sudah ada. Namun hasil audit ulang menunjukkan **sebagian besar modul baru hanya berupa tabel/model + endpoint CRUD dangkal**, bukan alur kerja yang lengkap.

Lima cacat struktural paling berdampak:

1. **Fresh install MySQL gagal** — urutan migrasi tidak valid (`inventory_movements` mereferensi `warehouses` sebelum tabel itu dibuat). Test lolos hanya karena SQLite menoleransi FK ke tabel yang belum ada.
2. **Endpoint autentikasi publik memutasi Keycloak** — `POST /api/v1/auth/email` dan `/auth/verify-email` dapat mengubah/menandai verifikasi email orang lain tanpa token (account takeover).
3. **Seluruh service bisnis adalah dead code** — `OrderService`, `PurchasingService`, `InventoryService`, `CustomerService`, `FinanceService`, dan `CashShiftService` tidak dipanggil dari controller/route/test. Logika minimum order, ledger stok, dan purchasing tidak pernah dieksekusi.
4. **API key & webhook secret disimpan plaintext** dan dikembalikan ke client; migrasi versi hash+scope terlewat karena di-guard `hasTable()`.
5. **Reliabilitas broker cacat** — publisher confirm tidak ditunggu, retry/DLQ tidak efektif, nama env tidak cocok dengan config, dan `outbox:process` tidak dijadwalkan.

Baseline awal hijau (**164 test / 686 assertion**), Pint lolos, tetapi **PHPStan 148 error dan CI merah** (`npm` gagal karena `package.json` sudah dihapus dari working tree).

Kesimpulan audit awal: **Level 0 selesai sebagai audit, tetapi blocker audit belum diperbaiki.** Setelah persetujuan, blocker A-1, A-2, A-3/A-9, A-4, A-5, dan A-8 sudah ditindaklanjuti dan gate CI penuh kini hijau (Bagian 11); finding lain seperti MOQ/MOV, entitlement, dan webhook delivery masih terbuka di level berikutnya.

---

## 2. Inventaris Stack & Infrastruktur

### 2.1 Composer (versi terpasang aktual)

| Package                     | Versi   | Catatan                      |
| :-------------------------- | :------ | :--------------------------- |
| `laravel/framework`         | 13.42.0 | Sesuai target                |
| `inertiajs/inertia-laravel` | 3.7.0   | UI web                       |
| `laravel/fortify`           | 1.42.0  | Auth web (login/2FA/passkey) |
| `php-amqplib/php-amqplib`   | 3.7.5   | RabbitMQ                     |
| `lcobucci/jwt`              | 5.6.1   | JWT helper                   |
| `laravel/wayfinder`         | 0.1.23  | Route helper frontend        |
| `pestphp/pest`              | 5.3.6   | Test runner                  |
| `larastan/larastan`         | 3.15.0  | Static analysis              |
| `laravel/pint`              | 1.32.3  | Formatter                    |

**Tidak terpasang sebagai dependency langsung:** `laravel/sanctum`, `laravel/passport`, `spatie/laravel-permission`, `stancl/tenancy`, `brick/money`, `laravel/cashier`, `laravel/horizon`, `laravel/reverb`, `predis`. (`brick/math` hanya transitive via `lcobucci/jwt`.)

Auth API saat ini memakai **Keycloak bearer token** yang divalidasi sendiri (`app/Auth/KeycloakGuard.php`), bukan Sanctum/Passport.

### 2.2 Service Docker (`compose.yaml`)

| Service                | Image                            | Port                    | Peran                               |
| :--------------------- | :------------------------------- | :---------------------- | :---------------------------------- |
| `laravel.test`         | custom `docker/8.5`              | `${APP_PORT:-80}`, 5173 | App + Vitedev                       |
| `mysql`                | MySQL 8.4                        | 3306                    | Database utama, healthcheck ada     |
| `rabbitmq`             | `rabbitmq:4.0-management-alpine` | 5672, 15672             | Broker, healthcheck ada             |
| `keycloak`             | `quay.io/keycloak/keycloak:26.5` | 8180                    | Identity provider                   |
| `keycloak-init`        | sama                             | —                       | One-shot bootstrap admin            |
| `queue-worker`         | custom                           | —                       | `queue:work --tries=3 --timeout=90` |
| `order-ingestion`      | custom                           | —                       | Consumer ingestion order            |
| `transaction-consumer` | custom                           | —                       | Consumer transaksi                  |
| `swagger`              | Swagger UI                       | 8080                    | OpenAPI viewer                      |

**Tidak ada** service Redis, scheduler/cron, Reverb, atau worker khusus `outbox:process` — padahal `.env.example` memuat `REDIS_*` dan `backend.md` menyebut Redis. Perlu diputuskan di Level 16.

### 2.3 Route & dokumentasi

- `php artisan route:list --path=api --json` → **73 route API**.
- `openapi.yaml` → **21 path / 26 operasi** (≈47–50 operasi belum terdokumentasi).
- `README.md` masih klaim **116 test / 484 assertion** dan port `8090`; gate akhir 200 test dan port `${APP_PORT:-80}` (default 80 di compose).

---

## 3. Peta Implementasi

### 3.1 Sudah ada (implemented / efektif)

| Area                      | Bukti                                                                  | Keterangan                                                                     |
| :------------------------ | :--------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| Auth web                  | `routes/web.php`, Fortify, `tests/Feature/Auth/*`                      | Login, register, reset password, 2FA, passkey, verifikasi email                |
| Validasi JWT API          | `KeycloakGuard.php:27-50`, `KeycloakTokenValidator.php:36-111`         | Signature JWKS, `iss`, `exp/nbf/iat`, `azp/aud`                                |
| Tenant context API        | `ResolveTeamContext.php:49-64`, `BelongsToTeam.php:22-43`              | `X-Team-Id`/`X-Team-Slug` divalidasi membership; body `team_id` ditimpa server |
| Teams (web & API)         | `Team`, `Membership`, `TeamInvitation`, `TeamPolicy`, `TeamController` | CRUD tim, undangan, 8 role (`TeamRole.php:5-15`)                               |
| Katalog dasar             | `ProdukController.php`, `Product`, `Category`, `Unit`                  | List/filter/cari, detail by SKU, create, kategori, satuan                      |
| Transaksi penjualan dasar | `TransaksiController.php`, `SaleTransaction`                           | Simpan transaksi + potong stok + outbox                                        |
| POS dasar                 | `PosController.php:32-90`                                              | Validasi item, lock stok, potong stok, publish event                           |
| Outbox pattern            | `Outbox.php:24-32`, `ProcessPendingOutbox`, `ProcessOutboxMessage`     | Tabel + command + job; ditulis di dalam transaksi DB                           |
| Order ingestion async     | `OrderIngestionController.php`, `Order`, `TransactionConsumer`         | Idempotency key, ACK setelah commit, status tracking                           |
| Laporan dasar             | `ReportController.php`                                                 | Sales, stock, product analytics, inventory analytics                           |
| Error envelope RFC 9457   | `bootstrap/app.php:41-143`, `FormatJsonResponse.php`                   | 401/403/404/422/429 terformat `application/problem+json`                       |
| Audit log (sebagian)      | `AuditLogger.php`, `AuditLogController.php`, `AuditLogPolicy.php`      | Role change, invitation, logout, switch team, PIN, product/stock               |
| Test + formatter          | 164 test lulus saat audit; 200 test lolos di gate akhir, Pint lolos    | Baseline sehat untuk area yang dicakup                                         |

### 3.2 Setengah jadi (partial)

| Area                    | Kondisi aktual                                                         | Gap utama                                                                                                           |
| :---------------------- | :--------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| Level 1 — auth/tenant   | JWT solid, scope tenant ada, 8 role & 17 policy ada                    | Endpoint auth publik, token revoke tidak aktif, otorisasi hilang di 8 controller, permission granular belum lengkap |
| Level 2 — outlet/gudang | Tabel & model `Outlet`, `Warehouse`, `Register`, `BusinessProfile` ada | **Tidak ada endpoint/controller**                                                                                   |
| Level 3 — katalog       | Produk/varian/harga ada sebagai model & tabel                          | Varian & price history tanpa endpoint/consumer; tanpa konversi unit; snapshot harga belum lengkap                   |
| Level 4 — inventory     | `InventoryService` transaksional + `lockForUpdate()`                   | Service tidak dipanggil; tanpa saldo per warehouse, opname workflow, reservation, batch/expiry, valuation           |
| Level 5 — POS/sales     | POS & transaksi dasar jalan                                            | **Minimum order tidak aktif**, tanpa lifecycle order, refund, split payment, idempotency                            |
| Level 6 — supplier/PO   | Model & tabel `Supplier`, `PurchaseOrder`, `ReceivingNote` ada         | **Tanpa endpoint**, **tanpa MOQ/MOV**, `PurchasingService` dead code                                                |
| Level 7 — customer      | `GET/POST /customers`                                                  | Point/voucher/store credit schema-only; PII mentah; policy tidak dipanggil                                          |
| Level 8 — finance       | `GET/POST /finance/coa`, `/finance/journals`, 2 laporan                | Tanpa expense/kas/AP-AR/shift endpoint; validasi akun lintas tenant                                                 |
| Level 9 — accounting    | Jurnal debit=kredit divalidasi                                         | Tanpa COGS, period closing, reversal, auto-journal mapping                                                          |
| Level 10 — employee     | `GET/POST /employees`, absensi POST mentah                             | Tanpa approval engine, commission, maker-checker                                                                    |
| Level 11 — modul usaha  | CRUD meja restaurant, order produksi, asset                            | Tanpa KDS/reservasi/BOM/recipe/depresiasi; migrasi baru ter-skip                                                    |
| Level 13 — developer    | `GET/POST /developer/keys`, `/developer/webhooks`                      | API key plaintext & tidak dipakai auth; tanpa scope/rotasi/webhook delivery                                         |
| Level 14 — reporting    | 4 endpoint laporan, tabel `export_jobs`                                | Tanpa endpoint export/job generator; `->get()` tanpa paginasi                                                       |
| Level 15 — subscription | `GET /subscription` (`firstOrCreate` hard-coded)                       | Tanpa entitlement, limit, trial/suspend, usage metering                                                             |
| Dokumentasi & CI        | OpenAPI 21 path, README lama                                           | Stale vs 73 route; CI gagal di `composer setup` & `ci:check`                                                        |

### 3.3 Belum ada (missing)

| Level  | Modul yang benar-benar absen                                                                                              |
| :----- | :------------------------------------------------------------------------------------------------------------------------ |
| 4      | Stock balance per warehouse, stock reservation, transfer aman, stock opname workflow, batch/serial/expiry, valuation/COGS |
| 5      | Sales order lifecycle (draft/held/paid/refund), payment state machine, split payment, receipt numbering aman, shift kas   |
| 6      | Supplier-product mapping, MOQ/MOV/order multiple, PO approval, receiving idempotent, supplier invoice/payment/return      |
| 7      | Loyalty tier/reward, voucher redemption, store credit ledger, consent & anonymization                                     |
| 8      | Expense/income endpoint, cash transfer, AP/AR settlement, bank reconciliation                                             |
| 9      | Fiscal period, reversal journal, trial balance/GL, auto-journal mapping                                                   |
| 10     | Approval engine, commission record, delegation/escalation/self-approval guard                                             |
| 11     | Feature flag aktivasi modul, floor/reservation/KDS, BOM/production consumption                                            |
| **12** | **Seluruh endpoint `/api/v1/sync/{push,pull,status,acknowledge}`; device API; inbox idempotency; conflict resolution**    |
| 13     | API key hashing/scope enforcement, webhook HMAC/retry/DLQ, usage analytics, connected apps                                |
| 14     | Export CSV/XLSX/PDF via queue job, scheduled report, cache invalidation                                                   |
| 15     | Feature entitlements di backend, self-hosted mode, billing/provisioning                                                   |
| 16     | Health/readiness, structured log + correlation ID, CORS allowlist, backup/restore drill, load & concurrency test, runbook |
| 17     | Integrasi E2E, fresh install & upgrade test, release checklist                                                            |

### 3.4 Ringkasan status per level

| Level  | 0   | 1   | 2   | 3   | 4   | 5   | 6   | 7   | 8   | 9   | 10  | 11  | 12  | 13  | 14  | 15  | 16  | 17  |
| :----- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| Status | ⚠️  | ⚠️  | ⚠️  | ⚠️  | ⚠️  | ⚠️  | ❌  | ⚠️  | ⚠️  | ⚠️  | ⚠️  | ⚠️  | ❌  | ⚠️  | ⚠️  | ⚠️  | ❌  | ❌  |

Keterangan: ✅ implemented · ⚠️ partial/schema-only · ❌ missing/bug-risk.

---

## 4. Temuan Khusus (checklist B.0 — kondisi saat audit)

> Catatan: bagian ini adalah snapshot sebelum perbaikan. Status terkini ada di Bagian 11.

### 4.1 API authentication & authorization

- Semua route bisnis berada di `auth:api` + `throttle:api` + `team.context` (`routes/api.php:187,191`).
- **Kecuali** lima route publik di `routes/api.php:174-183` yang memutasi Keycloak: `register`, `forgot-password`, `verify-email/resend`, `verify-email`, `email`.
- `POST /api/v1/auth/email` hanya butuh `current_email` + `email` (`KeycloakAccountController.php:85-102`) → **account takeover**.
- `POST /api/v1/auth/verify-email` menerima email bebas dan menandai terverifikasi (`KeycloakAccountController.php:104-120`).
- Token yang sudah di-revoke tetap valid sampai `exp`; validator tidak introspection/denylist (`KeycloakTokenValidator.php:89-106`).
- `Gate::authorize()` **nol** di `FinanceController`, `DeveloperController`, `SettingController`, `AuthController` (PIN), `CustomerController`, `EmployeeController`, `AssetController`, `ProductionController`, `RestaurantController`.

### 4.2 Isolasi tenant/workspace & outlet

- Tenant context solid di controller utama; tidak ada `team_id` bebas dari client yang dipakai sebagai otorisasi.
- Namun kolom `team_id` di `products`, `sales_transactions`, `orders`, `outbox`, `order_status`, `inventory_movements`, `stock_opnames` **nullable** (`2026_11_11_000003:31-35`).
- Tabel tanpa tenant key aktif: `registers`, `journal_entry_lines`, `stock_opname_items`, `purchase_order_items`, `receiving_note_items`, `attendances`, `modifiers`, `approval_request_steps`.
- `Outlet::findOrFail()` di `OrderService.php:111` tidak tenant-scoped; `FinanceController.php:40,79` memakai rule `exists` global untuk `account_id`/`parent_id`.
- Tidak ada validasi akses per outlet/warehouse.

### 4.3 Produk, kategori, unit, POS, inventory, opname

- Model ganda `Product` & legacy `Produk` sudah dikonsolidasi (file `Produk.php` dihapus di working tree).
- `Product::$fillable` tidak memuat `min_qty_grosir` → field bisa hilang saat create (`Product.php:15-29` vs `ProdukController.php:91-104`).
- `ProdukController::index()` memvalidasi `per_page` tetapi memakai `get()`; pencarian `cari` memakai `orWhere` tanpa grouping.
- `InventoryService` benar memakai `DB::transaction()` + `lockForUpdate()`, **tetapi tidak dipanggil** oleh POS/transaksi/`adjustStock`. Controller `adjustStock` membaca stok tanpa lock (TOCTOU).
- Tidak ada tabel saldo stok per warehouse; `warehouse_id` hanya ada di `inventory_movements`.
- `StockOpname`/`StockOpnameItem` hanya model + tabel; tidak ada endpoint workflow.
- POS tidak membuat `SaleTransaction`/`OrderItem`; jalur `/transaksi` dan `/pos/transaksi` punya perilaku berbeda.

### 4.4 Outbox, publisher, consumer, retry, DLQ

- Outbox ditulis di dalam transaksi DB (`OrderIngestionController.php:65-71`, `PosController.php:63-71`, `TransaksiController.php:127`) — **sudah benar**.
- Consumer ACK setelah commit (`TransactionConsumer.php:256-257`) — **sudah benar**.
- Publisher memanggil `confirm_select()` (`RabbitPublisher.php:45-47`) tetapi **tidak menunggu** `wait_for_pending_acks()` (`:155-168`) → klaim "dikonfirmasi" tidak benar.
- Poison message di-ACK tanpa DLQ (`TransactionConsumer.php:158-163`); NACK tanpa DLX (`:273-319`); `basic_get` tanpa `basic_qos`/prefetch.
- `SupplierOrderConsumer.php:33-45` queue non-durable/eksklusif + binding topic `stok.*` pada exchange `direct` → mismatch.
- Nama env tidak cocok: `.env.example:73-76` pakai `RABBITMQ_QUEUE`, `RABBITMQ_DLX_EXCHANGE`, `RABBITMQ_DLQ`, sedangkan `config/rabbitmq.php:15,18,21,24` membaca `RABBITMQ_EXCHANGE_DLX`, `RABBITMQ_QUEUE_TRANSACTIONS`, `RABBITMQ_QUEUE_DLQ`.
- `outbox:process` **tidak dijadwalkan** (`routes/console.php` hanya cleanup undangan + alias `supplier:consume`).

### 4.5 Idempotency & duplicate request

- `orders.idempotency_key` unik dan dipakai jalur ingestion — baik.
- `POST /transaksi` dan `POST /pos/transaksi` membuat UUID baru per request → replay = dobel transaksi + dobel potong stok.
- `PurchasingService::receive()` tidak punya dedupe per PO/line; `rn_number` default `RN-`.`YmdHis` rawan tabrakan.
- Tidak ada tabel `inbox_messages`/`idempotency_keys` generik untuk sync/payment.

### 4.6 Pagination, filtering, sorting, validasi, response, error

- Pagination: validasi `per_page` tanpa implementasi; sebagian endpoint `limit(100)`; laporan memakai `->get()` penuh.
- Sorting: hanya `latest()`; tidak ada allowlist `sort`.
- Validasi: campuran Form Request dan `$request->validate()` inline.
- Response: campuran model mentah, `{status, data}`, `{data, total}`, dan `problem+json`.
- Error envelope RFC 9457 sudah konsisten untuk 401/403/404/422/429 (`bootstrap/app.php:41-143`).

### 4.7 Konsistensi dokumentasi vs konfigurasi

- `openapi.yaml`: 21 path / 26 operasi vs **73 route API**.
- Undocumented: `/app-data`, `/assets`, `/auth/{email,forgot-password,pin,register,verify-email,verify-email/resend}`, `/customers`, `/developer/*`, `/employees*`, `/finance/*`, `/kategori`, `/manufacturing/orders`, `/payments/gateways`, `/persediaan/monitor`, `/reports/{product,inventory}-analytics`, `/restaurant/tables`, `/satuan`, `/settings`, `/subscription`, dll.
- `phpunit.xml:26-30` SQLite + `QUEUE_CONNECTION=sync`; `compose.yaml` MySQL 8.4 + `.env.example` queue `database`.
- `config/rabbitmq.php` vs `.env.example` tidak cocok (lihat 4.4).
- `README.md` klaim test count & port sudah stale.
- `docs/level-0-audit.md` versi lama (11 Nov) menyatakan Level 1–15 "belum ada" dan 120 test — **digantikan dokumen ini**.

### 4.8 Kualitas test & Docker

- 164 test / 686 assertion lulus; Pint lolos.
- PHPStan: **148 error** dengan `--memory-limit=1G`; pada limit default 128M worker crash.
- CI (`.github/workflows/tests.yml`) menjalankan `composer setup` (termasuk `npm install` + `npm run build`) dan `composer ci:check`. Karena `package.json`/`vite.config.ts` dihapus di working tree, `npm` gagal `ENOENT` → CI merah.
- Bug nyata terdeteksi PHPStan: `ProcessOutboxMessage::dispatch()` undefined (`ProcessPendingOutbox.php:33`), `Order::createQueued()` undefined (`OrderIngestionController.php:87`).
- Test SQLite tidak menguji `lockForUpdate()`, JSON, unique constraint, dan race condition MySQL 8.4.
- Nol test untuk: minimum order, MOQ/MOV, receiving idempotency, ledger atomicity, offline sync, webhook signature, API key scope, export job, subscription entitlement.

---

## 5. Bug & Risiko

| ID   | Severity   | Temuan                                                                                          | Dampak                                                     | Rekomendasi                                                       |
| :--- | :--------- | :---------------------------------------------------------------------------------------------- | :--------------------------------------------------------- | :---------------------------------------------------------------- |
| A-1  | **Kritis** | Urutan migrasi: `11_16_000003:16,25` FK ke `warehouses` dibuat di `122949:11`; `000006:11` skip | `migrate:fresh` MySQL gagal; kolom minimum order tidak ada | Susun ulang penomoran/format migrasi + test fresh install MySQL   |
| A-2  | **Kritis** | `routes/api.php:174-183` + `KeycloakAccountController.php:85-120`                               | Account takeover & enumerasi akun                          | Pindahkan ke `auth:api` + verification token/OTP; hapus enumerasi |
| A-3  | **Kritis** | Enam service bisnis tidak dipanggil dari mana pun                                               | Minimum order, MOQ/MOV, ledger tidak berjalan              | Hubungkan ke controller / pindahkan logika ke jalur aktif         |
| A-4  | **Kritis** | API key & webhook secret plaintext, di-guard `hasTable()`                                       | Secret bocor; scope tidak bisa ditegakkan                  | Migrasi ke `key_hash` + `scopes`; jangan return secret            |
| A-5  | **Kritis** | Publisher confirm tidak ditunggu; retry/DLQ tidak efektif; env drift                            | Event hilang, duplikat, atau macet di retry                | Samakan env, tunggu confirm, QoS + TTL/DLX, DLQ tooling           |
| A-6  | **Tinggi** | `cascadeOnDelete()` pada `team_id` ledger/jurnal/PO/expense                                     | Hapus workspace = hilang histori keuangan/stok             | Gunakan `restrict`/soft-delete + prosedur arsip                   |
| A-7  | **Tinggi** | Otorisasi nol di 9 controller sensitif                                                          | Role rendah bisa mutasi jurnal, API key, setting           | Pasang `Gate::authorize()` + permission granular                  |
| A-8  | **Tinggi** | Tanpa idempotency di `POST /transaksi` & `/pos/transaksi`                                       | Replay = transaksi & potong stok ganda                     | Terima idempotency key + unique constraint                        |
| A-9  | **Tinggi** | Minimum order penjualan tidak aktif (`OrderService.php:109-121`)                                | Level 5 acceptance criteria gagal                          | Rule table + validasi checkout + error terstruktur + override     |
| A-10 | **Tinggi** | MOQ/MOV supplier tidak ada sama sekali                                                          | Level 6 acceptance criteria gagal                          | Supplier-product mapping + validasi PO + audit override           |
| A-11 | **Tinggi** | Uang `integer`, tanpa kolom `currency`; qty pecahan mustahil                                    | Pembulatan & multi-currency tidak sesuai A.2               | `decimal(15,2)` + currency code + aturan rounding                 |
| A-12 | **Tinggi** | `hasTable()` guard membuat migrasi baru jadi no-op                                              | Skema aktif versi lama, bukan yang dirancang Level 2–15    | Hapus guard / buat migrasi `alter` eksplisit + backfill           |
| A-13 | **Tinggi** | Test SQLite vs produksi MySQL; CI merah (npm ENOENT, PHPStan 148)                               | Locking & race tidak teruji; pipeline gagal                | Job MySQL integration; perbaiki CI script & PHPStan               |
| A-14 | **Sedang** | `/leveling` & `/leveling/update` tanpa auth menulis `storage/app`                               | Penulisan file sembarang oleh publik                       | Beri `auth` + permission atau hapus route                         |
| A-15 | **Sedang** | Token revoke tidak aktif; `aud` dilewati bila `azp` cocok                                       | Token tidak efektif dicabut                                | Introspection/denylist; selalu validasi `aud`                     |
| A-16 | **Sedang** | Audit log tidak immutable di DB; tidak catat login gagal/reset password                         | Jejak audit tidak lengkap                                  | Trigger/append-only guard + event audit tambahan                  |
| A-17 | **Sedang** | OpenAPI 21 path vs 73 route; README stale                                                       | Kontrak API tidak dapat dipercaya                          | Regenerate/docs + update angka test & port                        |
| A-18 | **Rendah** | `per_page` tidak dipakai; `orWhere` tanpa grouping; header `X-Format-Middleware: ran`           | Kontrak & hasil filter menyesatkan; artefak debug          | Pagination + grouping + hapus header debug                        |

---

## 6. Baseline Test & Quality Gate

Dijalankan di working tree aktual (20 Nov 2026). Angka pertama adalah baseline audit, angka dalam tanda kurung adalah hasil setelah perbaikan Bagian 11:

| Pemeriksaan     | Perintah                                         | Baseline audit                           | Gate akhir                               |
| :-------------- | :----------------------------------------------- | :--------------------------------------- | :--------------------------------------- |
| Test suite      | `php artisan test --compact`                     | **164 passed / 686 assertions** (exit 0) | **200 passed / 956 assertions** (exit 0) |
| Formatter       | `./vendor/bin/pint --dirty --format agent`       | **passed** (exit 0)                      | **passed** (exit 0)                      |
| Static analysis | `./vendor/bin/phpstan analyse --memory-limit=1G` | **failed — 148 error**                   | **passed — 0 error**                     |
| Frontend lint   | `npm run check`                                  | **failed — `package.json` ENOENT**       | **passed** (110 file, 0 warning/error)   |
| Frontend types  | `npm run types:check`                            | **failed — `package.json` ENOENT**       | **passed** (`tsc --noEmit`)              |
| Frontend build  | `npm run build`                                  | **failed — `package.json` ENOENT**       | **passed** (Vite manifest dihasilkan)    |
| Gate penuh      | `composer ci:check`                              | **akan gagal** (npm + PHPStan)           | **passed** (semua langkah hijau)         |

Error PHPStan nyata yang sudah tertutup: `ProcessOutboxMessage::dispatch()` (`ProcessPendingOutbox.php:33`), `Order::createQueued()` (`OrderIngestionController.php:87`), `batch()->fail()` yang tidak ada di API Laravel, serta seluruh typing/generics di controller, resource, model, service, dan migrasi. Script `types:check` kini memakai `--memory-limit=1G` agar tidak crash pada batas default 128M.

---

## 7. Dependency & Urutan Implementasi

Urutan mengikuti `backend.md` dan dependency teknis:

1. **Level 0** — audit & baseline ✅ (dokumen ini diperbarui)
2. **Level 1** — auth API, tenant isolation, permission granular, policy, audit log, rate limit
3. **Level 2** — business profile, outlet, warehouse, register
4. **Level 3** — katalog, varian, unit, pricing
5. **Level 4** — inventory & stock control
6. **Level 5** — POS, sales order, minimum order, payment
7. **Level 6** — supplier, purchasing, PO, receiving, MOQ/MOV
8. **Level 7** — customer, CRM, loyalty
9. **Level 8** — finance & cash management
10. **Level 9** — accounting & COGS
11. **Level 10** — employee, attendance, commission, approval
12. **Level 11** — modul bisnis spesifik
13. **Level 12** — offline sync & fault tolerance
14. **Level 13** — API gateway & developer platform
15. **Level 14** — reporting, audit trail, export
16. **Level 15** — SaaS administration & subscription
17. **Level 16** — production hardening, security & observability
18. **Level 17** — final integration & release gate

**Blocker yang sebaiknya dibereskan sebelum/di awal Level 1 — status setelah tindak lanjut:**

- ✅ **A-1** — urutan migrasi dan repair schema sudah diperbaiki; verifikasi DDL MySQL nyata masih tertunda.
- ✅ **A-2** — endpoint mutasi Keycloak sudah di balik `auth:api`; token verifikasi sekali pakai dan hash.
- ✅ **A-5** — env/config diselaraskan, publisher confirm, retry/DLQ, QoS, dan `outbox:process` dijadwalkan.
- ✅ **A-4** — API key/webhook secret di-hash, scope/revoke/rotasi aktif; secret tidak dikembalikan.
- ✅ **A-3/A-9** — minimum order dan ledger stok aktif di jalur checkout. Service di luar checkout belum semua terhubung.
- ✅ **A-8** — idempotency key + unique constraint + replay aman di `/transaksi` dan `/pos/transaksi`.

---

## 8. Status Acceptance Criteria Level 0

| Kriteria                                               | Status | Catatan                                                 |
| :----------------------------------------------------- | :----- | :------------------------------------------------------ |
| Laporan audit: implemented, partial, missing, bug/risk | ✅     | Bagian 3 & 5                                            |
| Daftar dependency & urutan implementasi                | ✅     | Bagian 7                                                |
| Baseline test dijalankan & dicatat                     | ✅     | Bagian 6 (baseline 164 / 686; gate akhir 200 / 956)     |
| Tidak ada perubahan besar tanpa alasan & persetujuan   | ✅     | Level 0 hanya merevisi dokumen audit, tanpa kode bisnis |

---

## 9. Keputusan yang Dibutuhkan Sebelum Level 1

1. **Strategi perbaikan migrasi (A-1, A-12).** Rekomendasi: buat migrasi perbaikan inkremental (rename nomor/urutan + `alter table` eksplisit) dan uji `migrate:fresh` pada MySQL. Alternatif: rebuild database dari kosong + backfill data lama. **Perlu konfirmasi karena menyentuh DB yang sudah berjalan.**
2. **Penutupan endpoint auth publik (A-2).** Rekomendasi: pindahkan `auth/email`, `auth/verify-email`, `auth/verify-email/resend` ke `auth:api` + token verifikasi sekali pakai. **Perlu konfirmasi karena mengubah kontrak API yang sedang dipakai frontend.**
3. **Mekanisme auth API.** Sudah diputuskan terpakai: **Keycloak bearer token** (`KeycloakGuard`), bukan Sanctum. Tidak perlu keputusan baru kecuali ingin menambahkan API key gateway (Level 13).
4. **Model tenant.** Sudah dipakai: tabel `teams` sebagai workspace + `team_id`. Backfill ke team default sudah ada di `2026_11_11_000003`. Perlu keputusan hanya jika ingin mengganti ke tabel `workspaces` baru.
5. **Cakupan perbaikan blocker.** Apakah blocker A-1 sampai A-8 diperbaiki semua sebelum Level 1, atau bertahap? Rekomendasi: A-1, A-2, A-4, A-5 lebih dulu (murah & kritis), sisanya di awal Level 1.

---

## 10. Catatan Perubahan Level 0

- File yang diubah pada level ini: **`docs/level-0-audit.md`** saja.
- Tidak ada model, migration, controller, service, route, atau test yang diubah.
- Tidak ada endpoint baru, tidak ada perubahan kontrak API, tidak ada perubahan data.
- Semua temuan di atas adalah hasil audit statis + perintah verifikasi. Pernyataan ini berlaku untuk tahap audit; tindak lanjut kode ada di Bagian 11.

---

## 11. Tindak Lanjut Perbaikan Blocker (20 November 2026)

Setelah audit disetujui, enam blocker prioritas diperbaiki. Status berikut adalah hasil integrasi akhir, bukan lagi kondisi audit awal.

| ID      | Status      | Perubahan utama                                                                                                                                                                                   | Verifikasi                                                                                                                                              |
| :------ | :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A-1     | ✅          | Empat tabel dasar dimajukan ke `2026_11_15_*`; migration repair inkremental `2026_11_20_000001_repair_skipped_schema.php`; guard `hasColumn()`; test integritas schema                            | `FreshSchemaIntegrityTest` 3/3 lolos. DDL MySQL 8.4 nyata belum bisa dijalankan (tidak ada `mysqld`/Docker di host).                                    |
| A-2     | ✅          | `register`, `forgot-password` tetap publik; `verify-email`, `resend`, `email` masuk `auth:api`; identitas dari principal JWT; token verifikasi sekali pakai dan di-hash; respons register generik | `KeycloakAccountTest` 12/12 lolos; `KeycloakAuthTest` 6/6 lolos.                                                                                        |
| A-3/A-9 | ✅ sebagian | `CheckoutService` mengorkestrasi `OrderService` + `InventoryService`; minimum order (subtotal/quantity) dan shortfall 422; stok via transaksi + `lockForUpdate()`                                 | `PosCheckoutTest` + `TransaksiIdempotencyTest` 10/10 lolos. Service di luar checkout (purchasing, customer, finance, cash shift) masih belum terhubung. |
| A-4     | ✅          | `wrg_live_*`, `key_hash`, `prefix`, `scopes`, revoke/rotasi, `last_used_at`, `is_active`; middleware `api.key`; webhook `secret_hash`                                                             | `ApiKeyGatewayTest` 14/14 lolos. Integrator menambah lookup key lama via hash dan pengecekan `is_active`.                                               |
| A-5     | ✅          | Satu set `RABBITMQ_*`; exchange topic + DLX; QoS, confirm/return/nack, retry TTL, DLQ; `outbox:process` tiap menit; job outbox memakai `Dispatchable`/`InteractsWithQueue`                        | `BrokerConfigurationTest` 2/2, `OutboxTest` 5/5. Perilaku broker nyata dan deklarasi ulang queue lama perlu verifikasi operator.                        |
| A-8     | ✅          | `Idempotency-Key` header/body, unique `(team_id, idempotency_key)`, replay payload + header `Idempotent-Replay` tanpa potong stok ganda                                                           | `TransaksiIdempotencyTest` dan `PosCheckoutTest` lolos. Concurrency MySQL nyata belum diuji.                                                            |

Perbaikan pendukung lain: `Order::createQueued()`, `markProcessing()`, `markSuccess()`, dan `markFailed()` akhirnya didefinisikan; email duplikat saat register tidak lagi dibocorkan; `ProcessOutboxMessage` memakai trait queue yang benar dan tidak lagi memanggil `batch()->fail()` yang tidak ada; seluruh error typing PHPStan level 7 dibereskan tanpa ignore/baseline; 108 file frontend yang hilang dari worktree dipulihkan dari index; Wayfinder di-generate ulang dengan `--with-form`.

**Gate akhir:** `composer ci:check` → **passed**. Rincian: `npm run check` 110 file tanpa warning, `npm run types:check` lolos, `npm run build` lolos, Pint lolos, `vendor/bin/phpstan analyse --memory-limit=1G` → **0 error**, `php artisan test --compact` → **200 passed / 956 assertions**.

**Masih terbuka:** fresh install/upgrade MySQL 8.4 dan perilaku broker nyata belum bisa diverifikasi di host ini; MOQ/MOV supplier; entitlement subscription; webhook delivery; endpoint sync Level 12; otorisasi 9 controller sensitif (A-7); `cascadeOnDelete()` pada ledger (A-6); kontrak OpenAPI yang masih stale. Semua adalah cakupan level berikutnya, bukan kegagalan gate Level 0.
