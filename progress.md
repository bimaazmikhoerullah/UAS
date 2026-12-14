# Progress Integrasi Frontend <-> Backend (Folder `UTS/`)

> **Untuk siapa file ini:** AI/agent yang akan mengerjakan tugas integrasi ini.
> File ini adalah daftar kerja utama. Setiap selesai mengerjakan 1 tugas, ubah
> checkbox-nya menjadi `- [x]`, tulis tanggal + bukti verifikasi di bawah tugas
> tersebut, lalu lanjut ke tugas berikutnya sesuai urutan fase di Level 11.
>
> **Terakhir diaudit:** 2026-12-13 (audit kode statis + build, bukan tes runtime live)
> **Update 2026-12-13:** Level 1 selesai diverifikasi runtime di level API/HTTP terhadap stack Docker yang
> menyala (Laravel :8000, Keycloak :8180, frontend :3000) — lihat blok bukti di Level 1 dan checklist
> Level 12. Bagian browser murni (12.1, 12.4 penuh, tombol Back 12.14, 12.15) belum dites karena mesin
> ini tidak punya browser.
> **Ruang lingkup:** frontend React di folder `frontend/` <-> backend Laravel di folder `UTS/`

---

## Level 0. Cara Memakai File Ini (Baca Dulu Sebelum Coding)

### Level 0.1 Legenda status

| Status                 | Arti                                                                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ SUDAH TERSAMBUNG    | Frontend memanggil endpoint backend, data mengalir dua arah, tidak ada yang perlu dikerjakan kecuali verifikasi runtime                              |
| ⚠️ SETENGAH TERSAMBUNG | Ada sebagian yang ke backend, sebagian hanya disimpan lokal / lewat dokumen `/app-data`. Perlu dilanjutkan sampai ke endpoint domain yang sebenarnya |
| ❌ BELUM TERSAMBUNG    | Endpoint backend sudah ada, frontend belum memakainya sama sekali, ATAU halaman frontend ada tapi tidak terhubung/tidak bisa diakses                 |
| 🗑️ KODE MATI           | File/route yang tidak dipakai. Tugasnya: perbaiki menjadi hidup, atau hapus sekalian (jangan dibiarkan menggantung)                                  |

### Level 0.2 Aturan wajib untuk semua tugas di file ini

1. **Selalu pakai client resmi** `frontend/src/lib/api.ts` (`api.get/post/put/patch/delete` atau `apiFetch`).
   DILARANG `fetch('/api/v1/...')` mentah dan DILARANG membaca `localStorage.getItem('access_token')`.
   Alasan: token asli disimpan di key `warungpos.auth.tokens` (format JSON berisi
   `access_token`, `refresh_token`, `expires_in`, `obtained_at`), dan `apiFetch`
   yang otomatis memasang header `Authorization: Bearer ...` + `X-Team-Id` + refresh token saat 401.
   Semua endpoint di grup `team.context` akan **403 tanpa `X-Team-Id`** dan **401 tanpa Bearer** bila pakai fetch mentah.
2. **Baca backend dulu sebelum coding frontend.** Urutan baca per modul:
   `UTS/routes/api.php` -> Controller di `UTS/app/Http/Controllers/Api/` -> FormRequest
   di `UTS/app/Http/Requests/Api/` (atau `UTS/app/Http/Requests/`) -> Resource di
   `UTS/app/Http/Resources/` -> Policy bila ada (`UTS/app/Policies/`).
   Nama field backend adalah snake_case (`harga`, `minimum_stock`, `loyalty_points`, dst).
   Bila bentuknya beda dengan tipe UI frontend (camelCase), tambahkan fungsi mapping baru di
   `frontend/src/lib/backendAdapter.ts` (jangan ubah bentuk data backend seenaknya).
3. **Jangan merusak pola yang sudah jalan** di `frontend/src/context/PosFlowContext.tsx`:
   - `loadBackendData()` memakai `Promise.allSettled` — gagal satu endpoint tidak boleh membatalkan endpoint lain.
   - Field kanonik (harga, stok, nama produk) menang dari endpoint domain (`GET /produk` dst);
     dari `/app-data` hanya field UI yang boleh dipakai (`imagePreviewUrl`, `sellInPos`, `sellOnline`, label kategori).
   - Penyimpanan `/app-data` bersifat debounce 150ms — jangan diubah jadi per-keystroke tanpa alasan.
4. **Format error backend** adalah RFC 9457 `application/problem+json` (`detail`/`title`).
   Tangani lewat `ApiError` dari `api.ts`, tampilkan `error.message` ke user, jangan `console.log` saja.
5. **Task integrasi = fungsional, bukan redesign.** Jangan mengubah teks/style/layout UI kecuali
   tugasnya memang menambah tombol/form/daftar baru yang diperlukan endpoint tersebut.
6. **Setelah selesai 1 tugas:** jalankan verifikasi di sub-bab "Verifikasi" tugas itu, lalu
   `cd frontend && npm run build && npm run lint` dan bila menyentuh backend `cd UTS && php artisan test --filter=<terkait>`.
   Catat hasilnya di file ini.
7. **Hati-hati git:** folder `UTS/` adalah git repo sendiri. Folder `frontend/` dan folder root
   ini BUKAN git repo yang sehat (`.git` di root kosong). Cek `git -C UTS status` sebelum commit backend,
   dan jangan asumsikan perubahan di `frontend/` ikut ter-commit.

### Level 0.3 Cara menjalankan aplikasi (untuk verifikasi manual)

```bash
# Terminal 1 - backend Laravel (UTS), termasuk MySQL, Keycloak, RabbitMQ via Sail/Docker
cd UTS
./vendor/bin/sail up            # atau: docker compose up
# .env UTS: APP_PORT=8000, Keycloak di port 8180, realm "warung", client "warung-app"

# Terminal 2 - frontend React (port 3000)
cd frontend
npm run dev                     # vite --port=3000 --host=0.0.0.0

# Browser: http://localhost:3000  (login pakai user Keycloak)
```

Koneksi dev berjalan lewat proxy Vite (`frontend/vite.config.ts`), BUKAN CORS langsung:
`/api` -> `http://localhost:8000`, `/keycloak` -> `http://localhost:8180` (prefix `/keycloak` di-rewrite hilang).
Config CORS backend (`UTS/config/cors.php`) sudah mengizinkan origin `localhost:3000` dan `localhost:5173`.

### Level 0.4 Bukti audit awal (2026-12-13)

- [x] `cd frontend && npm run build` — lolos (hanya warning chunk > 500 kB).
- [x] `cd frontend && npm run lint` (`tsc --noEmit`) — lolos tanpa error.
- [x] `cd UTS && php artisan route:list --path=api` — 73 route API terdaftar, tidak ada error.
- [x] Tes runtime live — **dilakukan 2026-12-13 di level API/HTTP** (stack Docker sudah menyala: Laravel :8000,
      Keycloak :8180; frontend :3000 dijalankan dari `frontend/`). Login Keycloak benar/salah, 9 endpoint inti
      200, tambah produk/pelanggan, penyesuaian stok, transaksi POS + idempotency replay, laporan penjualan,
      PIN, dan roundtrip `/app-data` terbukti lewat panggilan API yang sama persis dengan yang dikirim frontend.
      Batasannya: tidak ada browser di mesin ini, jadi item browser murni di Level 12 (12.1, kelanjutan 12.4
      sampai tuntas, tombol Back 12.14, 12.15) masih terbuka. Detail & temuan (IdP Google belum terkonfigurasi,
      token logout tidak tercabut server-side, README UTS soal user demo sudah tidak akurat) ada di Level 1 & 12.

### Level 0.5 Peta arsitektur singkat

```
Browser (frontend/ :3000)
  |
  |-- fetch ke Keycloak langsung (via proxy /keycloak)
  |     POST .../protocol/openid-connect/token   (login password, refresh, tukar code Google)
  |     GET  .../protocol/openid-connect/auth    (redirect login Google + PKCE)
  |
  |-- fetch ke Laravel (via proxy /api)  ----  UTS/ (Laravel, port 8000)
        header: Authorization: Bearer <token Keycloak>   (guard "api" = driver "keycloak")
        header: X-Team-Id: <id workspace>                (middleware ResolveTeamContext)
        semua route bisnis di grup prefix "v1" + middleware auth:api + team.context

Penyimpanan data:
  - Data domain  : tabel MySQL per team_id (produk, transaksi, pelanggan, dst) via endpoint khusus
  - Data UI sisa : dokumen JSON di company_settings (key "app:workspace") via GET/PUT/DELETE /app-data
  - File kunci   : frontend/src/lib/api.ts (client), frontend/src/lib/backendAdapter.ts (mapping),
                   frontend/src/context/PosFlowContext.tsx (state global + semua panggilan inti)
```

---

## Level 1. SUDAH TERSAMBUNG (Tidak Perlu Dikerjakan, Hanya Perlu Diverifikasi Runtime)

> **Bukti verifikasi runtime — 2026-12-13 (tanpa perubahan kode; stack Docker menyala + frontend :3000):**
> Klaim 1.1–1.16 terkonfirmasi statis (file/fungsi persis tertulis) dan ujung kritisnya terbukti lewat HTTP:
> proxy `/api`+`/keycloak` (1.1); login benar 200/salah 401 `invalid_grant` (1.3 = 12.2/12.3); `/auth/me`,
> `/auth/pin`, `/produk`, `/customers`, `/transaksi?limit=50`, `/kategori`, `/satuan`, `/app-data` semua 200
> (1.7 = 12.5); tambah produk 201 & persisten di GET sesudahnya (1.10 = 12.6); penyesuaian stok +5 -> stok
> 10→15 (1.11 = 12.8); `POST /pos/transaksi` potong stok 15→14, idempotency-key sama di-replay tanpa potong
> stok kedua (1.12 = 12.9); tambah pelanggan 201 & persisten (1.13 = 12.11); `GET /reports/sales?period=day`
> = 10000/2 transaksi, persis 2 penjualan smoke (1.14 = 12.12); PUT→GET→DELETE `/app-data` utuh lalu kembali
> kosong (1.15 = 12.13); PIN simpan 200, verifikasi benar `valid:true`, salah 403 problem+json (1.8).
> `npm run build` + `npm run lint` lolos; `route:list --path=api` = 73 route.
>
> **Temuan selama verifikasi (dicatat, tidak dikerjakan di Level 1):**
>
> 1. **Google (1.4/12.4) belum bisa jalan di stack ini:** kode frontend benar (PKCE S256) dan redirect URI
>    `localhost:3000/*` terdaftar, tetapi realm live **tidak punya IdP `google`** — probe `idp_hint=google`
>    menampilkan halaman login Keycloak biasa, bukan redirect ke Google (`realm-warung.json`: `identityProviders: []`).
>    12.4 baru bisa lulus setelah IdP google ditambahkan di Keycloak.
> 2. **Logout (1.9) tidak mencabut token Keycloak di server:** `POST /auth/logout` 200, tetapi Bearer token yang
>    sama masih diterima `GET /auth/me` (200) sesudahnya — `KeycloakGuard::logout()` hanya menghapus token
>    Sanctum. Logout di browser tetap berfungsi karena frontend menghapus token lokal.
> 3. **README UTS (§5) soal user demo sudah tidak akurat:** `admin/kasir/supplier` tidak ada di realm live;
>    yang ada `bima` + 2 user lain. Smoke ini login sebagai `bima`.
> 4. Bug lama terkonfirmasi runtime: PUT/DELETE produk = 405 & harga tetap (2.1 = 12.7); POS selalu `cash`,
>    diskon 0, pajak 0 walau QRIS (2.6 = 12.10).
> 5. Baseline backend `sail artisan test --compact` = **216/218 lulus, 2 gagal pre-existing**
>    (`AdvancedModulesTest` restaurant tables 405 vs 201; `FreshSchemaIntegrityTest`). Tidak diubah di sini.
>
> **Data smoke tertinggal di team `bima` (id 3), hapus manual bila tidak perlu:** produk `SMK-L1-222104`
> (stok akhir 13), pelanggan `Smoke Level1`, 2 transaksi POS smoke, dan **PIN kasir team ini sekarang
> terkonfigurasi dari smoke test (ganti dari aplikasi; PIN-nya sengaja tidak ditulis di file ini)**.
> `/app-data` sudah dikembalikan kosong. Hapus produk/pelanggan via API belum bisa (2.1/2.3) — via tinker/DB.

- [x] **1.1 Proxy dev + CORS**
  - Frontend: `frontend/vite.config.ts` (proxy `/api`, `/keycloak`), `frontend/.env`
    (`VITE_API_URL=` kosong = relatif, `VITE_API_PROXY_TARGET=http://localhost:8000`,
    `VITE_KEYCLOAK_PROXY_TARGET=http://localhost:8180`, realm `warung`, client `warung-app`).
  - Backend: `UTS/config/cors.php` mengizinkan `localhost:3000`/`127.0.0.1:3000`/`localhost:5173`.
  - Tugas lanjutan: tidak ada untuk dev. Untuk production lihat Level 9.

- [x] **1.2 API client pusat** — `frontend/src/lib/api.ts`
  - Menyimpan token di `localStorage` key `warungpos.auth.tokens`, team aktif di `warungpos.active.team_id`.
  - `loginWithPassword()` (grant `password` langsung ke Keycloak), `refreshAccessToken()` dengan
    penguncian 1 request bersamaan, retry otomatis 1x setelah refresh bila kena 401.
  - Retry khusus 403 "workspace aktif" dengan membersihkan team id basi lalu kirim ulang.
  - Event `warungpos:session-expired` -> `PosFlowContext` mereset state dan redirect ke `auth/login`.
  - Helper `api.get/post/patch/put/delete`. Semua tugas baru WAJIB memakai ini (lihat aturan 0.2 poin 1).

- [x] **1.3 Login username/password**
  - Frontend: `frontend/src/pages/auth/LoginPage.tsx` -> `loginWithPassword()` ke endpoint token Keycloak,
    lalu cek `GET /auth/pin` + `GET /auth/me` untuk menentukan redirect (buat PIN bila admin & belum ada PIN).
  - Backend: guard Keycloak di `UTS/config/auth.php` + `UTS/app/Auth/KeycloakGuard.php` +
    validator JWT/JWKS di `UTS/app/Services/Auth/`. Token yang diterbitkan Keycloak-lah yang valid,
    BUKAN token manual dari endpoint Laravel (lihat tugas ❌ E5).

- [x] **1.4 Login Google (OIDC + PKCE S256)**
  - Frontend: `redirectToGoogle()` / `exchangeOAuthCode()` di `api.ts`, penanganan callback `?code=&state=`
    di `PosFlowContext.tsx`, tombol di `LoginPage.tsx` dan `RegisterPage.tsx`.
  - Syarat: Keycloak harus punya IdP broker `google` dan redirect URI frontend terdaftar di realm.
    Bila gagal, error diteruskan lewat sessionStorage `warungpos.oauth.error` + event `warungpos:oauth-error`.

- [x] **1.5 Register akun**
  - Frontend: `frontend/src/pages/auth/RegisterPage.tsx` -> `POST /auth/register`
    (`full_name`, `username`, `email`, `phone`, `password`), lalu auto-login dan cek PIN/me seperti login.
  - Backend: `POST /api/v1/auth/register` -> `KeycloakAccountController@register` (publik, throttle 20/menit).

- [x] **1.6 Lupa password & verifikasi email**
  - Frontend: `ForgotPasswordPage.tsx` -> `POST /auth/forgot-password {email}`;
    `VerifyEmailPage.tsx` -> `POST /auth/verify-email/resend`, `POST /auth/email`, `POST /auth/verify-email`,
    lalu cek ulang `GET /auth/pin`.
  - Backend: `KeycloakAccountController` (forgotPassword/resendVerification/updateEmail/verifyEmail).
    Semua route ini butuh sesi login kecuali forgot-password.

- [x] **1.7 Muat data inti setelah login** — fungsi `loadBackendData()` di `PosFlowContext.tsx`
      Memanggil 9 endpoint paralel (`Promise.allSettled`), mapping lewat `backendAdapter.ts`:
  - `GET /auth/me` -> profil user, role team (dipetakan owner/admin->Admin (Owner), cashier->Kasir, manager->Supervisor), team aktif.
  - `GET /auth/teams` -> daftar outlet (mapping `toOutlet`).
  - `GET /produk` -> produk POS (mapping `toPosProduct`: `nama->name`, `harga->price`, `stock->stock`, dst).
  - `GET /customers` -> pelanggan (mapping `toMemberCustomer`, ditambah pelanggan default "Walk-in").
  - `GET /transaksi?limit=50` -> pesanan/transaksi (mapping `toOnlineOrder`).
  - `GET /kategori` dan `GET /satuan` -> disimpan sebagai lookup `backendCategories`/`backendUnits`
    untuk menerjemahkan label kategori/satuan form produk menjadi `kategori_id`/`unit_id` saat tambah produk.
  - `GET /auth/pin` -> status `pin_configured`, dipakai guard route (admin tanpa PIN dipaksa ke `onboarding/pin-setup`).
  - `GET /app-data` -> dokumen UI (lihat Level 2), diterapkan terakhir dan menimpa state awal/mock.

- [x] **1.8 PIN kasir (simpan + verifikasi)**
  - Frontend: `verifyAndCompletePin()` -> `POST /auth/pin {pin}`; `verifyPinCode()` -> `POST /auth/pin/verify {pin}`.
  - Backend: `AuthController@getPin/savePin/verifyPin`. PIN hanya dicek bila ada sesi; tanpa sesi selalu `false` (tidak ada bypass).

- [x] **1.9 Logout**
  - Frontend: `logoutFromBackend()` di `api.ts` -> `POST /auth/logout` (best-effort) lalu hapus token lokal.
  - Backend: `AuthController@logout` (cabut/revoke token + audit).

- [x] **1.10 Tambah produk baru**
  - Frontend: `addProduct()` di `PosFlowContext.tsx` -> `POST /produk` dengan payload `toBackendProductPayload()`
    (`sku`, `nama`, `kategori_id`, `unit_id`, `deskripsi`, `harga`, `stock`, `minimum_stock`, `cost`),
    lalu produk hasil sinkron dari backend ditampilkan lagi (id lokal dipertahankan, gambar/flag UI lokal dipertahankan).
  - Backend: `ProdukController@store` + `StoreProductRequest` (SKU unik per team, harga & stok integer >= 0).
  - Catatan: bila backend mati, produk tetap tampil di UI tapi hanya hidup di state + `/app-data` (lihat Level 2).
    Ini perilaku fallback yang disengaja, jangan dihapus tanpa menggantinya dengan error yang jelas ke user.

- [x] **1.11 Penyesuaian stok manual**
  - Frontend: `adjustProductStock()` -> `POST /produk/{sku}/penyesuaian-stok {quantity (delta), alasan}`,
    KECUALI untuk tipe `sale` (stok penjualan sudah dipotong oleh endpoint transaksi, tidak dikirim dua kali).
  - Backend: `ProdukController@adjustStock` + `AdjustStockRequest`.

- [x] **1.12 Transaksi POS dasar** (sebagian — payload lengkapnya belum, lihat ⚠️ 2.6)
  - Frontend: `submitPosSale(items, amountPaid, method)` dari `PosCashierPage.tsx`
    -> `POST /pos/transaksi {items:[{sku, quantity}]}`.
  - Backend: `PosController@processTransaction` (penguncian stok, potong stok, simpan transaksi + item, audit log).

- [x] **1.13 Tambah pelanggan**
  - Frontend: `addCustomer()` -> `POST /customers {name, phone, email, loyalty_points}`, lalu sinkron balik seperti produk.
  - Backend: `CustomerController@store`.

- [x] **1.14 Laporan penjualan di halaman Reports**
  - Frontend: `ReportsPage.tsx` -> `GET /reports/sales?period=day|week|month`, hasilnya digabung dengan total lokal
    shift_summary memakai `Math.max` (backend menang bila lebih besar).
  - Backend: `ReportController@sales`. Endpoint laporan lain belum dipakai (lihat ❌ 3.5).

- [x] **1.15 Sinkronisasi dokumen UI `/app-data`**
  - Frontend: `GET /app-data` saat load; `PUT /app-data {data: workspace}` debounce 150ms setiap state berubah
    (setelah `appDataReady`); `DELETE /app-data` saat `resetAllDemoState()`.
  - Backend: `AppDataController` menyimpan JSON di `company_settings` key `app:workspace` per team.
  - Isinya: outlets, profile, staffProfiles, onboardingCompleted, shiftSummary, stockMutations,
    staffShifts, swap requests, audit logs lokal, shiftRules, selfAttendance, products, customers, onlineOrders, uiState.
  - Status: mekanisme ini SUDAH jalan, tapi secara arsitektur ini "jalan pintas" — lihat Level 2 untuk migrasi bertahap.

- [x] **1.16 Pemilihan outlet/workspace aktif (sebagian)**
  - Frontend: `selectOutlet()` mengganti state + `setActiveTeamId()` (header `X-Team-Id` berikutnya),
    lalu refetch `GET /auth/pin` untuk team tersebut.
  - Backend: middleware `ResolveTeamContext` memvalidasi header itu terhadap membership aktif user.
  - Catatan: endpoint `POST /auth/switch-team` BELUM dipanggil frontend (tugas ❌ 3.1).

  ***

  ## Level 2. SETENGAH TERSAMBUNG - Berjalan via `/app-data`, Belum via Endpoint Domain (⚠️)

  Umum: data-data di bawah ini TERSIMPAN di database, tapi hanya sebagai potongan
  dokumen JSON `app:workspace`. Artinya: (a) tidak bisa dicari/difilter/query oleh
  backend, (b) tidak ada validasi/otorisasi per field, (c) bentrok antar perangkat
  tidak terdeteksi (last-write-wins), (d) tim lain tidak bisa melihatnya secara
  terstruktur. Tugas di level ini adalah MEMINDAHKANNYA satu per satu ke endpoint
  domain yang sesuai, sambil mempertahankan `/app-data` hanya untuk field UI murni
  (imagePreviewUrl, sellInPos, sellOnline, label tampilan).

  Susunan pengerjaan yang disarankan sudah diurutkan di Level 11 (jangan loncat fase).

- [x] **2.1 Edit harga/nama/stok produk belum permanen** 🔴 PRIORITAS TINGGI
  - Gejala: ubah harga/nama di `InventoryPage` / `AdminControlPage` (memakai `updateProduct()`),
    refresh halaman -> harga kembali ke nilai `GET /produk`. Produk yang dihapus lokal
    (`deleteProducts()`) muncul lagi setelah refresh.
  - Penyebab: `updateProduct()` dan `deleteProducts()` di `PosFlowContext.tsx` hanya `setProducts` lokal.
    Backend memang TIDAK punya `PUT/PATCH/DELETE /produk/{sku}` — `Route::apiResource('produk', ...)`
    di `routes/api.php` hanya `only(['index','store','show'])`.
  - Yang harus dikerjakan:
    1. Backend: tambah `ProdukController@update` + `UpdateProductRequest`
       (field sama seperti `StoreProductRequest`, SKU tidak boleh diganti ke nilai yang sudah dipakai team lain;
       barcode unik per team bila diisi). Tambah route:
       `PUT /api/v1/produk/{sku}` dan/atau `PATCH /api/v1/produk/{sku}`.
       Boleh juga tambah `DELETE /api/v1/produk/{sku}` (soft delete lebih aman bila ada relasi transaksi).
       Tambah test feature untuk update + delete.
    2. Frontend: di `updateProduct()` kirim payload backend (pakai `toBackendProductPayload` yang sudah ada,
       sesuaikan bila perlu field parsial) ke endpoint baru; sinkronkan hasil seperti pola `addProduct()`;
       bila gagal, tampilkan error `ApiError.message` dan kembalikan state (optimistic rollback).
       Di `deleteProducts()` kirim DELETE per produk terpilih, jangan hanya filter lokal.
    3. Merge `/app-data` untuk produk: pastikan setelah endpoint update aktif, harga/nama/stok TIDAK lagi
       ditimpa dari dokumen app-data (saat ini merge hanya mengambil field UI — pertahankan itu).
  - Verifikasi: edit harga produk -> refresh -> harga tetap. Hapus produk -> refresh -> produk tetap hilang.
    Tes backend terkait lulus.
  - ✅ **2026-12-13 selesai.** Backend: `ProdukController@update/destroy` + `UpdateProductRequest`
    (semua field parsial `sometimes` untuk PUT/PATCH; SKU/barcode unik per team dengan ignore diri sendiri),
    route `PUT/PATCH/DELETE /produk/{sku}`, Gate `update`/`delete` dari `ProductPolicy` yang sudah ada.
    **Soft delete** (migrasi `*_add_deleted_at_to_products_table` + trait `SoftDeletes`) karena FK item
    transaksi `cascadeOnDelete` — hard delete akan menghapus riwayat penjualan; SKU produk terhapus tetap
    tidak bisa dipakai ulang dalam team yang sama. Perubahan stok lewat PUT menerbitkan event
    `StokDisesuaikan` (outbox + RabbitMQ) seperti penyesuaian biasa. Test: `ProdukApiTest` 19/19 lulus
    (8 baru). Frontend: `updateProduct()` kirim PUT via `toBackendProductPayload` (`kategori_id`/`unit_id`
    dihilangkan bila label tidak ada di backend, bukan dikirim null), optimistic rollback, error `ApiError`
    ditampilkan di Inventory/Admin dan form edit tetap terbuka; `deleteProducts()` DELETE per SKU via
    `Promise.allSettled`, produk yang gagal dikembalikan + pesan error; bulk kategori/margin kini juga lewat
    `updateProduct()`. Merge `/app-data` produk tidak diubah (backend tetap menang untuk field kanonik).
    Runtime di stack yang melayani browser: PUT harga 5000→7500 tetap di GET sesudahnya, PATCH
    `minimum_stock` 200, SKU duplikat 422, DELETE produk smoke (sisa sesi Level 1) 200 → GET 404, dan
    2 transaksi historis tetap utuh. `npm run build` + `lint` lolos.
    ⚠️ **Catatan lingkungan penting:** ada **dua stack Docker dengan database berbeda** yang sama-sama
    me-mount folder `UTS/` ini (terverifikasi `@@server_uuid` MySQL berbeda). Browser/vite proxy
    (`localhost:8000`) dilayani stack di sisi Windows (Docker Desktop) — dari WSL, daemon ini **tidak
    terjangkau docker CLI mana pun**, jadi migrasi kolom `deleted_at` diterapkan ke DB tersebut lewat
    koneksi TCP langsung (DDL persis migrasi + baris `migrations`), sedangkan `sail` dari WSL menunjuk
    stack lain (DB hasil seed baru yang kosong). Disarankan memakai **satu stack saja** dan mematikan
    satunya agar data tidak bercabang. Pint: file baru/berubah lolos `pint --test` (hanya file sesi ini).

- [x] **2.2 Buat outlet baru hanya lokal; backend belum punya endpoint outlet**
  - Gejala: `CreateOutletPage` -> `addLocalOutlet()` membuat id `out-local-<timestamp>`,
    halaman sendiri menulis "belum disimpan ke database server".
  - Penyebab: backend tidak punya `OutletController`/route outlet; model `UTS/app/Models/Outlet.php`
    kosong (tidak ada `$fillable`, tidak ada relasi). Yang ada hanya konsep **team/workspace**
    (`GET /auth/teams`, `GET /team`) yang di frontend DIMAPPNG jadi "outlet" lewat `toOutlet()`.
  - Keputusan arsitektur yang harus diambil dulu (tanya pemilik tugas bila ragu):
    - Opsi A (disarankan): "outlet" frontend = team/workspace backend. Membuat outlet baru =
      membuat team baru lewat backend. Perlu endpoint baru `POST /api/v1/team` (atau pakai
      `CreateTeam` action yang sudah dipakai middleware `ResolveTeamContext` untuk auto-provision).
    - Opsi B: outlet adalah entitas sendiri di bawah team (tabel `outlets` sudah direferensikan
      `StoreTransactionRequest.outlet_id` dan `ProdukController`, jadi skema mungkin sudah ada —
      cek migration `UTS/database/migrations/` sebelum memutuskan). Perlu `OutletController`
      CRUD penuh + policy.
  - Setelah keputusan: frontend `addLocalOutlet()` diganti panggilan API asli; `id` lokal diganti id backend;
    teks "Simulasi Lokal" di `CreateOutletPage` dihapus; `selectOutlet()` memakai id backend.
  - Verifikasi: buat outlet -> refresh/login perangkat lain -> outlet tetap ada dan bisa dipilih
    (`X-Team-Id` valid, tidak kena 403).
  - ✅ **2026-12-13 selesai — Opsi A dipilih pemilik tugas** (outlet frontend = team/workspace backend;
    konsisten dengan kondisi existing: id outlet = team id, `X-Team-Id`, isolasi stok/transaksi per team).
    Backend: `POST /api/v1/team` (`TeamController@store` + `StoreTeamRequest` dengan rule `TeamName`
    yang sama seperti `SaveTeamRequest`) memakai action `CreateTeam` yang sudah ada — user langsung
    menjadi owner team baru, slug dibuat otomatis, audit `team.created` dicatat, respons 201 berbentuk
    `TeamResource` yang sama dengan `GET /auth/teams`. Frontend: `addLocalOutlet()` diganti
    `createOutlet()` (async, `POST /team`); id lokal `out-local-*` hilang — outlet baru memakai id team
    dari backend dan langsung dipilih (`setActiveTeamId` + refetch PIN seperti `selectOutlet`), error
    `ApiError` ditampilkan di form. Teks "Simulasi Lokal"/"belum disimpan ke database" di
    `CreateOutletPage` dihapus/diganti sesuai perilaku baru. Field formulir selain nama (kode, kontak,
    alamat) tetap field UI outlet yang disimpan lewat `/app-data` seperti sebelumnya — backend team
    memang hanya menyimpan nama/slug. Test: `TeamManagementTest` 12/12 (8 lama + 4 baru: buat team 201
    - muncul di `/auth/teams`, nama kosong 422, nama reserved 422, tamu 401). Runtime stack browser:
      POST /team 201 (id 4, slug terbuat, role owner) → muncul di `GET /auth/teams` → `GET /auth/me`
      dengan `X-Team-Id` baru 200. Team smoke tersebut sudah dibersihkan (membership dihapus +
      soft-delete) agar tidak tertinggal di daftar workspace user. `npm run build` + `lint` lolos.

- [x] **2.3 Edit/hapus pelanggan belum ke backend**
  - Gejala: `updateCustomer()`, `deleteCustomers()`, `bulkUpdateCustomerDiscount()`,
    `bulkAddCustomerPoints()`, `awardCustomerPurchase()` di context hanya mengubah state lokal.
    `awardCustomerPurchase` (poin = `floor(amountPaid/10000)`) tidak pernah dikirim ke server.
  - Penyebab: `CustomerController` hanya punya `index` + `store`; tidak ada route update/delete.
  - Yang harus dikerjakan:
    1. Backend: tambah `PUT/PATCH /customers/{customer}` dan `DELETE /customers/{customer}`
       pada `CustomerController` + route di `routes/api.php`. Validasi ikut pola `store`
       (`name` required, `phone` nullable max 50, `email` nullable email, `loyalty_points` integer >= 0).
       Pastikan query selalu dibatasi `team_id` milik team aktif (cegah edit pelanggan team lain).
       Pertimbangkan: pelanggan yang sudah punya transaksi mungkin sebaiknya tidak boleh hard-delete.
    2. Frontend: panggil endpoint baru dari fungsi-fungsi di atas; untuk poin dari pembelian,
       kirim delta poin sebagai field eksplisit (mis. `loyalty_points_delta`) ATAU hitung ulang di backend
       dari transaksi — jangan kirim angka mutlak dari client tanpa validasi.
    3. Bulk operations: bila memungkinkan, kirim satu request per batch; bila tidak, kirim paralel
       dengan `Promise.allSettled` dan laporkan berapa yang gagal.
  - Verifikasi: edit nomor telepon pelanggan -> refresh tetap. Hapus pelanggan -> hilang permanen.
    Poin bertambah setelah transaksi kasir -> refresh tetap.
  - ✅ **2026-12-13 selesai.** Backend: `PUT/PATCH/DELETE /customers/{customer}` di `CustomerController`
    - `UpdateCustomerRequest` (validasi pola `store`; `loyalty_points_delta` diterapkan ke poin saat ini
      dan ditolak 422 bila hasilnya negatif — client tidak lagi mengirim angka mutlak untuk poin pembelian),
      Gate `update`/`delete` (`delete` ditambahkan ke `CustomerPolicy`, pola sama dengan `update`),
      query selalu dalam scope team aktif (pelanggan team lain = 404, teruji). **Soft delete** (migrasi
      `deleted_at` + trait) karena ledger/piutang pelanggan ber-FK `cascadeOnDelete` — pelanggan lama
      (sudah punya transaksi) tetap bisa dihapus dari daftar tanpa menghancurkan riwayatnya. Audit
      `customer.updated`/`customer.deleted` dicatat. Test: `CustomerApiTest` baru 9/9 lulus.
      Frontend: `MemberCustomer.backendId` ditambahkan (diisi `toMemberCustomer`; `addCustomer` otomatis
      ikut tersimpan karena sync mempertahankan id lokal + backendId dari server). `updateCustomer()` PUT
      hanya field domain (nama/kontak/poin) + optimistic rollback + error `ApiError` tampil di halaman
      Customers; `deleteCustomers()` DELETE per pelanggan via `allSettled`, yang gagal dikembalikan;
      `bulkAddCustomerPoints()` kirim delta per pelanggan via PATCH, yang gagal di-rollback poinnya;
      `awardCustomerPurchase()` kini mengirim `loyalty_points_delta = floor(amountPaid/10000)` ke backend
      (rollback poin+total lokal bila gagal). Merge saat muat data diubah mengikuti pola produk: nama/
      kontak/poin selalu dari backend, `/app-data` hanya menyumbang field UI (diskon, tier, catatan, total
      belanja...), pelanggan lokal offline dipertahankan, pelanggan yang sudah terhapus di server tidak
      dihidupkan lagi dari `/app-data`. Diskon massal tetap UI-only (backend tidak punya kolom diskon —
      bukan bagian endpoint ini) dan persisten lewat `/app-data` seperti sebelumnya.
      Runtime di stack browser: PUT telepon pelanggan smoke 200, PATCH delta +50 -> poin 60, delta -999
      ditolak 422, DELETE 200 -> hilang dari daftar (sekalian membersihkan sisa smoke Level 1).
      `npm run build` + `lint` lolos. Migrasi `deleted_at` customers diterapkan ke kedua DB stack
      (catatan dua-stack di 2.1).

- [x] **2.4 Status & checklist pesanan online hanya lokal**
  - 📌 Status 2026-12-13: terblokir Level 3. **Selesai 2026-12-14 setelah 3.6** (lihat bukti di bawah).
  - Gejala: `toggleOnlineOrderItemCheck()`, `checkAllOnlineOrderItems()`, `updateOnlineOrderStatus()`
    di `OrdersPage` hanya mengubah state + `/app-data`. Status pesanan tidak pernah dikirim ke backend,
    dan menyelesaikan pesanan tidak memotong stok lewat API (hanya menambah ringkasan shift lokal).
  - Backend yang tersedia tapi belum dipakai: `POST /orders` + `GET /orders/{transactionId}/status`
    (`OrderIngestionController`, antrean RabbitMQ) dan daftar transaksi `GET /transaksi`.
    Lihat juga tugas ❌ 3.6 — level ini dan 3.6 adalah satu rangkaian, kerjakan berurutan.
  - Yang harus dikerjakan (setelah 3.6 selesai):
    1. Tentukan sumber kebenaran status pesanan: tabel `orders` (hasil consumer RabbitMQ) atau `sale_transactions`.
    2. Bila perlu endpoint ubah status: tambah `PATCH /orders/{transactionId}/status` di backend
       (validasi transisi status yang sah, hanya role tertentu, catat audit).
       Bila tidak perlu: status di UI diturunkan dari hasil `GET /orders/{id}/status` (polling),
       bukan disimpan lokal.
    3. Frontend: kirim perubahan status/checklist ke endpoint; tampilkan status server, bukan status lokal.
  - Verifikasi: ubah status pesanan di satu browser -> refresh / buka browser lain -> status sama.
  - ✅ **2026-12-14 selesai.** Sumber kebenaran dua lapis yang disepakati implementasinya: status
    **pemenuhan** (new→preparing→ready→completed, cancelled di tengah jalan) dan checklist disimpan di
    `sales_transactions.fulfillment_status` + `order_items.checked` (kolom baru, migrasi diterapkan ke
    kedua DB stack) untuk pesanan yang tercatat sebagai penjualan, dan di `orders.fulfillment_status` +
    `order_items` yang sama untuk pesanan ingestion murni. Endpoint baru
    `PATCH /orders/{transactionId}/status` (Gate `viewOrders`, validasi transisi sah + kepemilikan item,
    audit `order.fulfillment_updated`) menyelesaikan sale bila ada dan menyinkronkan status ingestion
    (completed→SUCCESS, cancelled→FAILED) tanpa menimpa status terminal consumer. Frontend:
    `toggleOnlineOrderItemCheck`/`checkAllOnlineOrderItems`/`updateOnlineOrderStatus` kini async —
    optimistic di layar, PATCH ke endpoint, rollback + error terlihat di halaman bila server menolak
    (ringkasan shift dari penyelesaian hanya dicatat setelah sukses). Status dan checklist dimuat dari
    backend (`GET /transaksi` kini mengembalikan fulfillment_status + checked per item; GET /orders untuk
    antrean), jadi refresh/browser lain menampilkan keadaan yang sama. Test: `OrderStatusApiTest` 8/8
    (transisi sah, lompatan & terminal ditolak, checklist by id, item asing 422, ingestion-only sync,
    list ingestion, 404, payload kosong 422). Runtime stack browser: checklist ingestion & kasir
    tersimpan, preparing pada order ingestion 200 dengan ingestion tetap SUCCESS, transisi dari completed
    ditolak 422.

- [x] **2.5 Shift, absensi mandiri, tukar shift, profil staf, pengaturan — masih dokumen JSON**
  - 📌 Status 2026-12-13: terblokir Level 3. **Selesai 2026-12-14** setelah 3.1/3.2/3.3/3.7/3.8 beres
    (bukti di bawah).
  - Data yang tersimpan hanya di `/app-data`: `staffShifts`, `shiftSwapRequests`, `shiftAuditLogs`,
    `shiftRules`, `selfAttendance`, `staffProfiles`, `profile`, `shiftSummary`, dan seluruh state
    halaman `SettingsPage` (nama outlet, pajak, printer, QRIS, dsb).
  - Endpoint backend yang SEHARUSNYA dipakai ada di ❌ Level 3:
    `GET/POST /settings` (termasuk upload QRIS), `GET/POST /employees`, `POST /employees/{id}/attendances`,
    `GET/PATCH/DELETE /team/members`, `GET/POST/DELETE /team/invitations`, `GET /audit-logs`.
  - Tugas ini selesai hanya bila Level 3 (3.1, 3.2, 3.3, 3.7, 3.8) selesai — jangan kerjakan
    sebelum endpoint-endpoint itu dipakai frontend.
  - Catatan khusus `SettingsPage`: saat ini TIDAK ADA satu pun panggilan API di file tersebut
    (semua lewat `usePosFlow` + `/app-data`). Upload gambar QRIS di backend memakai
    `multipart/form-data` field `qris_image` — frontend harus memakai `FormData`, bukan JSON,
    dan **tidak boleh** lewat helper `api.post` yang otomatis JSON. Tambahkan helper khusus
    atau pakai `apiFetch` dengan header manual tanpa `Content-Type` JSON.
  - ✅ **2026-12-14 selesai.** Syarat teks tugas ini (3.1/3.2/3.3/3.7/3.8) kini terpenuhi dan dipakai
    frontend: pengaturan bisnis `SettingsPage` tersinkron ke `GET/POST /settings` (+ upload QRIS
    multipart sungguhan), payment gateway ke `/payments/gateways`, karyawan/absensi resmi ke halaman
    Karyawan/Absensi berbasis `/employees`, manajemen tim ke `/team/*` (tab staf Admin tidak lagi
    memakai `staffProfiles` lokal), dan tab audit menampilkan `GET /audit-logs` dari server.
    **Sengaja tetap di `/app-data` (keputusan pemilik tugas 2026-12-13, opsi 4.5):** domain shift
    terjadwal — `staffShifts`, `shiftSwapRequests`, `shiftAuditLogs`, `shiftRules`, `selfAttendance`,
    `shiftSummary` (cache UI shift, sesuai 2.6 poin 4), roster `staffProfiles` yang masih dipakai
    halaman Shift untuk penugasan, overlay UI `profile`, field UI produk/pelanggan/pesanan, serta
    preferensi perangkat/UI `SettingsPage` (printer, tampilan struk, notifikasi, sinkron). Artinya
    `/app-data` kini hanya menyimpan domain shift + field UI murni; semua yang punya endpoint domain
    sudah dipindahkan dan terverifikasi di item masing-masing. Membangun endpoint domain shift
    lengkap adalah pekerjaan lanjutan opsional (4.5), bukan syarat 2.5 menurut teksnya.

- [x] **2.6 Payload transaksi POS belum lengkap (metode bayar, diskon, pajak, idempotency)** 🔴 PRIORITAS TINGGI
  - Gejala: kasir memilih QRIS/kasbon, diskon member, PPN, uang diterima & kembalian di UI,
    tetapi backend hanya menerima `{items:[{sku,quantity}]}`. Akibatnya backend meng-hardcode
    `payment_method=cash`, `discount=0`, `tax_amount=0` (lihat `PosController@processTransaction`),
    dan data pembayaran yang benar hanya ada di state lokal frontend.
  - Penyebab: `submitPosSale()` di `PosFlowContext.tsx` hanya mengirim sku+quantity.
    Padahal backend sudah punya endpoint yang LENGKAP untuk ini: `POST /transaksi`
    (`TransaksiController@createTransaction`) yang menerima:
    `items[].sku`, `items[].quantity`, `payment_method` (`cash|qris|...`), `member_discount` (bool, diskon member flat 10%),
    `apply_tax` (bool, PPN 11% dari subtotal-diskon), `cash_received` (wajib >= total bila cash),
    `outlet_id`, `warehouse_id`, dan header `Idempotency-Key` (atau body `idempotency_key`).
    Baca `UTS/app/Http/Requests/StoreTransactionRequest.php` untuk daftar persisnya sebelum coding.
  - Yang harus dikerjakan:
    1. Pilih SATU endpoint transaksi untuk kasir. Rekomendasi: migrasi kasir ke `POST /transaksi`
       (payment/diskon/pajak/idempotency lengkap), atau lengkapi `POST /pos/transaksi` sampai setara.
       Jangan biarkan dua endpoint dipakai bergantian tanpa alasan.
    2. Frontend: kirim `payment_method` sesuai pilihan modal pembayaran (`PosPaymentModal`),
       `cash_received` dari `amountPaid`, `member_discount`/`apply_tax` dari toggle UI yang sudah ada,
       `outlet_id` dari outlet terpilih bila valid di backend, dan `Idempotency-Key` unik per percobaan bayar
       (generate sekali per submit; retry memakai key yang sama agar tidak double-charge stok).
       Tambahkan dukungan header kustom di `apiFetch` bila perlu (saat ini `api.post` belum bisa header bebas).
    3. Samakan hitungan frontend vs backend (subtotal, diskon 10%, PPN 11%, kembalian) — tampilkan hasil
       hitung backend sebagai kebenaran, frontend hanya pratinjau. Bila backend menolak (422/409 stok kurang),
       tampilkan `detail` error-nya dan JANGAN tetap menampilkan transaksi sebagai berhasil.
       Saat ini `submitPosSale` menelan error diam-diam (`.catch(() => {})`) — ubah menjadi error yang terlihat user.
    4. `recordPosSale()` (ringkasan shift lokal) boleh dipertahankan sebagai cache UI, tapi angka laporan
       resmi harus dari `GET /reports/sales` / `GET /transaksi` (lihat 1.14).
  - Verifikasi: transaksi QRIS tercatat sebagai QRIS di backend. Transaksi dengan PPN & diskon member
    menghasilkan `discount`/`tax_amount`/`change_amount` yang benar di DB. Double-click bayar tidak
    membuat transaksi ganda (idempotency). Stok berkurang tepat sekali.
  - ✅ **2026-12-13 selesai — kasir bermigrasi ke `POST /transaksi`** (satu-satunya endpoint kasir;
    frontend tidak lagi memanggil `POST /pos/transaksi` — endpoint lama dibiarkan untuk klien lain,
    tidak dihapus). Backend dilengkapi dulu: enum `payment_method` diperluas `cash|qris|edc|kasbon`
    (kolom sudah `string(20)`) dan field impor `discount_amount` — alasan: diskon UI kasir ternyata
    **bukan** flat 10% dan **bukan** toggle, melainkan tarif per-member (diskon member 0–30% yang diatur
    di halaman Pelanggan) atau voucher 5%; tanpa field eksplisit, total backend akan berbeda dari yang
    tampil di layar. `discount_amount` didahulukan atas `member_discount` flat bila diisi; melebihi
    subtotal ditolak 422 `DISKON_TIDAK_VALID`. Frontend: `submitPosSale()` kini mengirim
    `payment_method`, `discount_amount` (dari hitungan kasir yang sama dengan pratinjau), `apply_tax`,
    `cash_received` (tunai yang diterima dari modal, bukan total), header `Idempotency-Key`, dan
    **melempar `ApiError`** alih-alih menelan error — halaman kasir menampilkan `detail`-nya, modal
    tetap terbuka, dan alur sukses (struk, ringkasan shift, poin, potong stok lokal) hanya jalan
    setelah backend menerima. Toggle **PPN 11%** ditambahkan di ringkasan kasir (default mati;
    teks tugas menyebut toggle ini sudah ada — ternyata belum ada, jadi ditambahkan sebagai elemen
    UI baru yang memang diperlukan endpoint ini); pratinjau pajak memakai rumus backend persis
    (`floor((subtotal-diskon)*11%)`). Kunci idempotency dibuat sekali per isi keranjang (ref di
    halaman kasir, direset saat keranjang/member/pajak berubah) + penjaga klik-ganda saat submit
    sedang berjalan, jadi retry setelah kegagalan jaringan memakai kunci yang sama. Angka resmi
    (total/diskon/pajak/kembalian/poin) diambil dari respons backend. `outlet_id`/`warehouse_id`
    sengaja tidak dikirim: id "outlet" frontend adalah id team/workspace, bukan baris `outlets`;
    backend menyelesaikan outlet/gudang default workspace sendiri. Test: `PosCheckoutTest` 9/9
    (+5 baru: QRIS+diskon+PPN, edc/kasbon diterima, discount_amount mengalahkan flat 10%, diskon >
    subtotal 422, tunai kurang 422) dan `TransaksiIdempotencyTest`+`NewRestApiFeatureTest` 20/20.
    Runtime stack browser: QRIS diskon 1500+PPN → total 20535, replay key sama tanpa potong stok
    kedua, EDC & kasbon tercatat benar, tunai kurang → 422 `UANG_TIDAK_CUKUP` tanpa mengubah stok,
    tunai Rp25.000 → kembalian 15000 di DB. Batas: klik bayar di browser sungguhan belum dites
    (tidak ada browser di mesin) — alur modal→API diverifikasi lewat panggilan API yang identik.

---

## Level 3. BELUM TERSAMBUNG - Endpoint Backend Sudah Ada, Frontend Belum Memakai (❌)

Semua route di bawah ini sudah terdaftar di `UTS/routes/api.php` (prefix `api/v1`,
grup `auth:api` + `throttle:api` + `team.context`). Artinya: butuh Bearer Keycloak
yang valid **dan** header `X-Team-Id` yang sesuai membership aktif. Kerjakan dengan
`api.ts` (aturan 0.2 poin 1) — fetch mentah pasti 401/403.

Daftar route lengkap (73 route) bisa dilihat dengan:
`cd UTS && php artisan route:list --path=api`

- [x] **3.1 Manajemen tim & workspace**
  - Endpoint:
    - `GET    /api/v1/team` -> `TeamController@show` (detail + `members_count`, `pending_invitations_count`)
    - `GET    /api/v1/team/members` -> `TeamController@members`
    - `PATCH  /api/v1/team/members/{user}` -> `TeamController@updateMember` (ubah role; Gate `updateMember`)
    - `DELETE /api/v1/team/members/{user}` -> `TeamController@removeMember` (owner tidak bisa dikeluarkan)
    - `GET    /api/v1/team/invitations` -> `TeamController@invitations` (Gate `inviteMember`)
    - `POST   /api/v1/team/invitations` -> `TeamController@storeInvitation` (kirim email undangan, berlaku 3 hari)
    - `DELETE /api/v1/team/invitations/{invitation}` -> `TeamController@destroyInvitation`
      (catatan: name route-nya tertukar jadi `team.members.destroy` — bug kecil di `routes/api.php`,
      perbaiki nama rutenya sekalian menjadi `team.invitations.destroy` bila menyentuh file itu)
    - `POST   /api/v1/auth/switch-team` -> `AuthController@switchTeam`
    - `GET    /api/v1/auth/teams` -> SUDAH dipakai untuk daftar outlet (1.7), tidak perlu diulang.
  - Frontend saat ini: halaman Admin (`AdminControlPage.tsx`) mengelola staf & cabang dari state lokal
    (`staffProfiles`, edit outlet lokal) — tidak ada satu pun panggilan ke endpoint di atas.
    Ganti outlet hanya mengganti `setActiveTeamId` lokal; `switch-team` tidak pernah dipanggil.
  - Yang harus dikerjakan:
    1. Baca request/resource terkait: `StoreTeamInvitationRequest`, `UpdateTeamMemberRequest`,
       `TeamResource`, `TeamMemberResource`, `TeamInvitationResource` di `UTS/app/Http/...`.
    2. Tab "Manajemen Karyawan & Role" di Admin: muat dari `GET /team/members`, ubah role via PATCH,
       keluarkan anggota via DELETE, undang via POST invitations (form email + role), batalkan undangan via DELETE.
       Tampilkan error Gate (403) dengan jelas ke user non-admin.
    3. Panggil `POST /auth/switch-team` saat user berganti workspace/outlet (kirim team id terpilih),
       sinkronkan hasilnya ke `setActiveTeamId`. Pertahankan fallback lokal bila endpoint gagal?
       — TIDAK: bila switch gagal, tampilkan error dan kembalikan pilihan outlet sebelumnya.
    4. `GET /team` dipakai untuk header/info workspace (jumlah anggota, undangan pending) bila diperlukan UI.
  - Verifikasi: undang email baru -> undangan muncul di daftar & email terkirim (cek log/antrian).
    Ubah role anggota -> refresh tetap. Keluarkan anggota -> anggota tidak bisa login ke workspace itu lagi.
    Ganti workspace -> request berikutnya memakai team yang benar (cek Network tab / audit).
  - ✅ **2026-12-13 selesai.** Tab "Manajemen Karyawan & Role" di `AdminControlPage` kini memakai backend
    sungguhan: daftar dari `GET /team/members`, ubah role via PATCH (modal khusus role; nama/email
    tampil read-only karena tidak ada endpoint ubah profil user), keluarkan via DELETE (owner terlindungi
    backend 403), undang via POST invitations (form email + role sesuai `TeamRole::assignableBy`), dan
    daftar undangan + batalkan via DELETE by code. Error Gate/validasi (termasuk 403) ditampilkan sebagai
    toast `ApiError.message`; kegagalan muat undangan ditampilkan di seksi undangan tanpa menyembunyikan
    daftar anggota. `staffProfiles` lokal tidak lagi dipakai halaman ini (tetap ada di `/app-data` untuk
    halaman shift/absensi mandiri — lihat 2.5). `selectOutlet()` kini memanggil
    `POST /auth/switch-team {team: slug}` (slug ditambahkan ke `OutletItem`/`toOutlet`, fallback lookup
    `/auth/teams` untuk outlet lama), lalu memuat ulang seluruh data workspace baru via
    `loadBackendData()`; bila gagal, pilihan outlet dikembalikan ke sebelumnya dan error tampil sebagai
    alert melayang dari provider. Nama route duplikat diperbaiki sekalian (6.3).
    Runtime stack browser: members 200 (owner), `GET /team` counts benar, switch-team by slug 200,
    invite smoke 201 → muncul di daftar → cancel by code 200 → bersih, PATCH role owner 422 dan DELETE
    owner 403 sesuai guard backend. `TeamManagementTest` 12/12, `npm run build`+`lint` lolos.
    Batas: ubah role/keluarkan anggota bukan-owner dan penerimaan undangan oleh user baru belum dites
    end-to-end (butuh user kedua sungguhan); jalur API-nya identik dengan yang dites `TeamManagementTest`.

- [x] **3.2 Audit log backend**
  - Endpoint: `GET /api/v1/audit-logs` -> `AuditLogController@index`
    (query: `per_page`, `action`, `user_id`, `subject_type`, `subject_id`, `from`, `to`; Gate `viewAny` AuditLog;
    respons `AuditLogResource` collection ter-pagination).
  - Frontend saat ini: tab audit di `AdminControlPage` menampilkan `shiftAuditLogs` + `stockMutations` lokal.
  - Yang harus dikerjakan: muat `GET /audit-logs` (mulai dengan `per_page=25`), tampilkan di tab audit
    (minimal: waktu, aktor/user, aksi, deskripsi). Boleh tetap menampilkan log shift lokal sebagai
    tambahan, tapi beri label mana yang dari server. Tambahkan filter waktu/aksi bila ruang UI memungkinkan.
  - Verifikasi: lakukan aksi tercatat (mis. tambah produk / transaksi POS) -> baris baru muncul di audit backend setelah refresh.
  - ✅ **2026-12-14 selesai.** Tab audit Admin kini memuat `GET /audit-logs?per_page=25` di panel
    "Log Audit Aktivitas" dengan label tegas **"Server — Audit Backend"** (waktu, aktor, aksi, deskripsi),
    filter aksi exact-match + tombol muat ulang; dua seksi lama tetap di bawahnya dengan label
    **"Shift (lokal)"** dan **"Stok (lokal)"** agar tidak tertukar dengan data server. Error Gate
    (`ViewAuditLog`) ditampilkan sebagai alert di panelnya. Runtime stack browser: 21 baris audit dari
    aksi-aksi sesi Level 2/3 (terbaru `team.invitation.cancelled` dst) muncul terurut terbaru, filter
    `action=product.updated` menyaring benar. `npm run build`+`lint` lolos.

- [x] **3.3 Pengaturan perusahaan & upload QRIS**
  - Endpoint: `GET /api/v1/settings` -> `SettingController@index`
    (mengembalikan semua `company_settings` team ini + `qris_image_path` khusus);
    `POST /api/v1/settings` -> `SettingController@update` dengan 3 mode:
    (a) JSON `{key, value}` untuk setting umum,
    (b) multipart file `qris_image` (jpeg/jpg/png/webp, maks 5MB) untuk pasang gambar QRIS,
    (c) `{delete_qris_image: true}` untuk hapus gambar QRIS.
  - Frontend saat ini: `SettingsPage.tsx` tidak memanggil API sama sekali (semua lokal + `/app-data`).
  - Yang harus dikerjakan:
    1. Pada halaman Settings, muat `GET /settings` saat halaman dibuka; petakan key setting yang relevan
       (baca dulu key apa saja yang dipakai UI saat ini di `SettingsPage` dan `PosFlowContext`).
    2. Simpan setting umum per-key via POST JSON `{key, value}` (value harus string — stringify nilai non-string).
    3. Upload QRIS: pakai `FormData` (`qris_image`), kirim dengan `apiFetch` TANPA header `Content-Type` JSON
       (biarkan browser mengisi boundary). Tampilkan `qris_image_url` dari respons sebagai pratinjau.
       Hapus QRIS via mode (c).
    4. Jaga agar setting UI murni (tema, layout) tetap di `/app-data`, hanya setting bisnis yang pindah ke `/settings`.
  - Verifikasi: ubah setting -> refresh tetap. Upload QRIS -> file muncul di storage public & bisa dilihat.
    Hapus QRIS -> gambar hilang. User team lain tidak bisa melihat/mengubah setting team ini.
  - ✅ **2026-12-13 selesai.** `SettingsPage` kini memuat `GET /settings` saat dibuka dan menyimpan
    pengaturan **bisnis** per-key via `POST /settings {key, value}` (debounce 800ms, hanya key yang
    berubah dari baseline server): identitas outlet, pajak (PPN/service charge/rounding), metode
    pembayaran & data merchant (QRIS/EDC/kasbon), kebijakan PIN, nomor WA owner. Field perangkat/UI
    lokal (printer, tampilan struk, preferensi notifikasi & sinkron) tetap di `/app-data` seperti
    sebelumnya. Prioritas muat: nilai `/settings` menang atas `/app-data` untuk field bisnis (baseline
    server dicatat agar tidak ada POST ulang sia-sia); bila server tak terjangkau, halaman tetap memakai
    nilai `/app-data` (fallback graceful, tanpa error). Upload QRIS sungguhan: file dikirim sebagai
    `FormData` (`apiFetch` tanpa Content-Type JSON — boundary multipart oleh browser), pratinjau memakai
    `qris_image_url` dari respons, hapus via `{delete_qris_image: true}`. Sekalian jalankan
    `artisan storage:link` (symlink `public/storage` sebelumnya tidak ada sehingga URL gambar 403).
    Runtime stack browser: GET keys benar, POST key bisnis persisten di GET sesudahnya, upload PNG 201
    → URL bisa dibuka (200 image/png), hapus → path null & file hilang. Data smoke sudah dibersihkan.
    `npm run build`+`lint` lolos. Catatan: `SettingController` memang tanpa Gate tambahan (semua anggota
    team bisa membaca/mengubah setting team-nya — perilaku backend existing, isolasi antar-team via
    `team_id` dari konteks token).

- [x] **3.4 Persediaan: monitor stok & pemesanan ulang (reorder)**
  - Endpoint:
    - `GET  /api/v1/persediaan/monitor` -> `PersediaanController@monitorStock`
      (Gate `viewInventory`; respons: `generated_at`, `total_products`, `out_of_stock_count`,
      `low_stock_count`, `total_inventory_value`, `data[]` berisi sku/name/stock/minimum_stock/
      status `out_of_stock|low_stock|healthy`/inventory_value).
    - `GET  /api/v1/persediaan/reorder` -> `listReorders` (filter `?status=&sku=`, maks 100, terbaru dulu)
    - `POST /api/v1/persediaan/reorder` -> `createReorder` (Gate `createOrders`;
      body dari `StoreReorderRequest`: sku, quantity, supplier opsional, notes opsional).
  - Frontend saat ini: TIDAK ADA referensi ke kata "persediaan" sama sekali.
    Halaman Inventory hanya membaca stok dari `GET /produk` + mutasi lokal.
  - Yang harus dikerjakan:
    1. Tambahkan tampilan/section pemantauan stok (boleh di halaman Inventory yang sudah ada,
       tab/section baru "Stok Menipis & Pemesanan Ulang") yang memuat `GET /persediaan/monitor`.
    2. Tombol "Pesan Ulang" per produk berstatus low/out-of-stock -> form supplier + jumlah + catatan
       -> `POST /persediaan/reorder`.
    3. Daftar reorder dari `GET /persediaan/reorder`, dengan filter status & SKU bila memungkinkan.
    4. Mapping respons ke tipe UI lewat `backendAdapter.ts` bila perlu field baru.
  - Verifikasi: produk yang stoknya <= minimum_stock tampil sebagai low_stock; buat reorder ->
    muncul di daftar reorder (refresh tetap), audit `purchase.reorder_created` tercatat.
  - ✅ **2026-12-14 selesai.** Sub-view baru "Stok Menipis & Pesan Ulang" di halaman Inventory
    (`InventoryReorderView`): kartu ringkasan monitor, tabel pemantauan dengan badge
    Habis/Menipis/Aman, tombol "Pesan Ulang" per produk low/out-of-stock membuka form
    (jumlah — terisi saran minimum−stok — supplier, catatan) ke `POST /persediaan/reorder`, dan daftar
    reorder dari `GET /persediaan/reorder` dengan filter status + SKU. Error Gate/validasi tampil apa
    adanya. Perbaikan kecil backend sekalian: `estimated_cost` di inventory-analytics yang salah kurung
    (sekarang `(minimum−stok) × cost`, teruji di `PersediaanApiTest`). Runtime stack browser: produk
    low_stock tampil benar di monitor, reorder 201 muncul di daftar terfilter, dan audit
    `purchase.reorder_created` tercatat. Test terkait: `PersediaanApiTest` 3/3 (estimasi & audit)
    ditambah cakupan lama di `NewRestApiFeatureTest`. `npm run build`+`lint` lolos.

- [x] **3.5 Laporan tambahan: stok, analitik produk, analitik inventori**
  - Endpoint (semua di `ReportController`, grup `team.context`):
    - `GET /api/v1/reports/stock` -> `stock`
    - `GET /api/v1/reports/product-analytics` -> `productAnalytics`
    - `GET /api/v1/reports/inventory-analytics` -> `inventoryAnalytics`
    - (`GET /api/v1/reports/sales` sudah dipakai, lihat 1.14.)
  - Baca dulu masing-masing method di `UTS/app/Http/Controllers/Api/ReportController.php`
    untuk nama field & parameter query-nya — JANGAN menebak nama field dari frontend.
  - Yang harus dikerjakan: tampilkan data ini di halaman Reports yang sudah ada
    (tab/section baru), memakai `apiFetch`. Bila field backend tidak cocok dengan yang UI butuhkan,
    tambah mapping di `backendAdapter.ts`, jangan memaksa UI membaca field yang tidak ada.
  - Verifikasi: ubah periode/filter -> angka di UI berubah sesuai respons API (bandingkan lewat tab Network).
  - ✅ **2026-12-14 selesai.** `ReportsPage` mendapat dua tab baru yang mengikuti filter periode yang
    sudah ada (today/yesterday/7days/month diterjemahkan ke `start_date`/`end_date`): **Stok & Restock**
    (`GET /reports/stock` — kartu total produk/unit, nilai stok harga jual & inventori modal, tabel
    daftar restock, dan produk stok terbanyak) dan **Analitik Produk** (`GET /reports/product-analytics`
    — terlaris by revenue & by quantity dengan margin, daftar belum terjual; plus
    `GET /reports/inventory-analytics` — sebaran nilai stok per rentang harga dan tren pembaruan stok
    7 hari). Semua field dibaca persis seperti respons backend (diverifikasi dari controller, termasuk
    `profit`/`margin_pct` yang bisa null bila data modal kosong). Perbaikan backend sekalian:
    `estimated_cost` di inventory-analytics sebelumnya salah kurung (minimum−stok×cost), sekarang
    `(minimum−stok) × cost` dan teruji (`PersediaanApiTest`). Runtime stack browser dengan produk +
    penjualan smoke: stock report (restock 9 untuk stok 1/min 10), product analytics (revenue 20000,
    margin 80%), inventory analytics (estimated_cost 18000 = 9×2000) — semua cocok. `npm run build`+
    `lint` lolos. Produk smoke di-soft-delete sesudahnya.

- [x] **3.6 Order ingestion (pesanan online via RabbitMQ)**
  - Endpoint: `POST /api/v1/orders` -> `OrderIngestionController@store`
    (Gate `createOrders`; body: `idempotency_key` WAJIB, `customer_name` opsional,
    `items[].sku`, `items[].quantity`, `payment_method` hanya `cash|qris`,
    `cash_received` wajib bila cash. Respons 202 `QUEUED` + `transaction_id` + `status_url`;
    409 bila idempotency_key duplikat; 503 bila RabbitMQ mati).
    `GET /api/v1/orders/{transactionId}/status` -> `showStatus` (status proses async dari tabel orders).
  - Frontend saat ini: `OrdersPage` hanya mengolah `onlineOrders` dari `/transaksi` + `/app-data`;
    tidak ada satupun panggilan ke `/orders`.
  - Yang harus dikerjakan:
    1. Tentukan alur bisnisnya dengan pemilik tugas: apakah halaman Orders adalah antrian pesanan
       masuk (maka frontend CTA "pesanan baru" memanggil POST /orders lalu polling status_url),
       atau pesanan ditampilkan dari `GET /transaksi` saja (maka endpoint ini hanya untuk client eksternal
       seperti website pelanggan, dan halaman Orders cukup difungsikan sebagai monitoring status).
    2. Implementasikan sesuai keputusan: form kirim pesanan (generate `idempotency_key` per pesanan,
       simpan agar retry tidak dobel) -> POST -> tampilkan `transaction_id` -> polling
       `GET /orders/{id}/status` dengan interval masuk akal (mis. berhenti setelah status final / timeout),
       bersihkan interval saat komponen unmount.
    3. Tangani 409 (duplikat) dengan menampilkan pesan "sudah diterima" bukan error keras; tangani 503
       dengan pesan antrean tidak tersedia.
    4. Infrastruktur: pastikan stack Docker `UTS/compose.yaml` berjalan (rabbitmq, transaction-consumer,
       order-ingestion) — bila RabbitMQ mati, endpoint memang mengembalikan 503 by design.
  - Verifikasi: kirim pesanan uji -> respons 202 QUEUED -> status berubah setelah consumer memproses ->
    pesanan tampil di daftar. Kirim ulang idempotency_key yang sama -> 409, tidak dobel.
  - ✅ **2026-12-14 selesai — keputusan pemilik: monitoring** (bukan form pesanan baru di UI; POST /orders
    tetap untuk client eksternal). Yang ditambahkan agar monitoring benar-benar bisa jalan:
    `GET /api/v1/orders` (daftar pesanan antrean workspace + item) dan — bersama 2.4 —
    `PATCH /orders/{id}/status`. Item pesanan kini **dipersist** sebagai baris `order_items` saat order
    diterima (dan oleh consumer bila order dibuat di sana); sebelumnya item hanya hidup di pesan RabbitMQ.
    Frontend: pesanan antrean dimuat di `loadBackendData()` (digabung dengan transaksi kasir, dedupe by
    transaction_id), badge "Antrian: QUEUED/PROCESSING/..." tampil di detail pesanan, dan status antrean
    di-polling tiap 8 detik dari context (hanya order QUEUED/PROCESSING; interval dibersihkan saat
    provider unmount; SUCCESS/FAILED memajukan status tampil bila masih dalam tahap awal).
    Runtime stack browser: POST /orders → 202 QUEUED (ORD-20261214-287), idempotency sama → 409,
    consumer memproses → SUCCESS, tampil di GET /orders dengan item terpersist. Artefak smoke dibersihkan.
    ⚠️ Temuan (tidak diubah di tugas ini): consumer ingestion **tidak membuat baris `sales_transactions`** —
    stok berkurang dan status order menjadi SUCCESS tanpa record penjualan, sehingga order ingestion
    tidak masuk laporan penjualan/GET /transaksi. Disarankan consumer menulis sale row agar akuntansi
    ingestion utuh; saat ini monitoring berjalan lewat tabel `orders`.

- [x] **3.7 Karyawan & absensi (HR)**
  - Endpoint: `GET /api/v1/employees` -> `EmployeeController@index` (daftar + relasi `attendances`),
    `POST /api/v1/employees` -> `store` (`name`, `position`, `salary` wajib; `status` opsional),
    `POST /api/v1/employees/{employee}/attendances` -> `storeAttendance`
    (`date` wajib, `clock_in`/`clock_out` nullable, `status` wajib).
  - Frontend saat ini: halaman orphan `EmployeesPage`/`AttendancePage` (Level 5.2) — tidak ter-route
    dan salah auth. Halaman utama memakai `staffShifts`/`staffProfiles` lokal (dari Level 2.5).
  - Yang harus dikerjakan: setelah keputusan Level 5.A / 5.2 (hidupkan halaman orphan ATAU buat halaman baru
    di dashboard utama), perbaiki halaman tersebut memakai `api.ts`:
    `api.get('/employees')`, `api.post('/employees', {...})`, dan absensi memakai
    `POST /employees/{id}/attendances` dengan id karyawan dari backend (bukan id lokal).
    Perhatikan: respons `index` berbentuk `{status:'sukses', data:[...]}` dengan `attendances` menempel
    per karyawan — sesuaikan parsing, jangan mengharapkan `data.attendances` seperti kode orphan saat ini.
  - Verifikasi: tambah karyawan -> refresh tetap. Catat absensi -> muncul di daftar karyawan (relasi attendances).
  - ✅ **2026-12-14 selesai — keputusan 5.2: HIDUPKAN halaman orphan** (dipilih pemilik tugas).
    `EmployeesPage` & `AttendancePage` ditulis ulang dengan pola UI aplikasi (shell dashboard, Button/
    Input/Alert, tombol Kembali), auth diperbaiki penuh ke `api.ts` (`apiFetch`/`api.post` — tidak ada
    lagi fetch mentah), parsing absensi diperbaiki mengikuti bentuk backend sebenarnya
    (`data[]` karyawan dengan `attendances` menempel per karyawan, di-flatten untuk tabel absensi),
    dan AttendancePage mendapat formulir catat absensi (`POST /employees/{id}/attendances` dengan id
    backend). Keduanya kini ter-route (`#/employees`, `#/attendance` — AppRoute + VALID_ROUTES + App.tsx)
    dan punya entri menu di dashboard (Karyawan khusus admin karena memuat gaji; Absensi untuk semua staf).
    Perbaikan backend kecil: `storeAttendance` kini memverifikasi team employee secara eksplisit
    (route binding berjalan sebelum konteks team dipasang sehingga scope BelongsToTeam saja tidak cukup —
    pola sama dengan `destroyInvitation`). Test: `EmployeeApiTest` baru 5/5 (buat+list, absensi nested,
    lintas-team 404, isolasi daftar, validasi 422). Runtime stack browser: buat karyawan 201, catat
    absensi 201, muncul nested di GET /employees; data smoke dibersihkan. `npm run build`+`lint` lolos.
    Halaman utama masih memakai `staffShifts`/`staffProfiles` lokal untuk jadwal shift — itu ranah 2.5
    (keputusan pemilik: data shift tetap di `/app-data`), bukan bagian 3.7.

- [x] **3.8 Payment gateway**
  - Endpoint: `GET /api/v1/payments/gateways` -> `PaymentGatewayController@index`,
    `POST /api/v1/payments/gateways` -> `store` (`gateway_name` wajib maks 50, `is_active` boolean,
    `credentials` array opsional; updateOrCreate per team+gateway_name).
  - Frontend saat ini: folder `frontend/src/pages/payments/` KOSONG; tidak ada UI sama sekali.
  - Yang harus dikerjakan: buat halaman/form pengaturan gateway (boleh di dalam Settings, sub-bab pembayaran)
    yang memuat daftar gateway dan form simpan (nama, aktif/nonaktif, credentials).
    JANGAN pernah menampilkan/menyimpan secret credentials di UI lebih dari yang backend kembalikan —
    cek dulu apakah backend mengembalikan credentials apa adanya di `index`; bila ya, pertimbangkan
    masking di UI atau minta backend menyamarkan (catat sebagai temuan keamanan bila perlu).
  - Verifikasi: simpan gateway -> refresh tetap; perbarui gateway yang sama -> tidak dobel (updateOrCreate).
  - ✅ **2026-12-14 selesai.** Sub-bab "Payment Gateway" di seksi Pajak & Pembayaran `SettingsPage`:
    daftar gateway dari `GET /payments/gateways` (nama, status aktif, indikator "Kredensial tersimpan"),
    form simpan (nama, aktif/nonaktif, api_key/secret_key/client_key/merchant_id) via POST.
    **Keamanan (sesuai peringatan tugas):** backend `index` memang mengembalikan `credentials` apa
    adanya — frontend **menghapus nilai secret dari state segera setelah dimuat** (hanya menyimpan nama
    field-nya) dan tidak pernah menampilkannya; input kredensial saat edit selalu kosong dengan
    placeholder "Kosongkan bila tidak diubah". Agar edit satu field tidak menghapus secret lain,
    `store` kini **menggabungkan** kredensial baru di atas yang tersimpan (field kosong diabaikan
    backend) — dicakup test baru. Temuan lanjutan yang disarankan: pertimbangkan backend menyamarkan
    credentials di `index` (saat ini siapa pun anggota team yang membuka Settings menerima secret
    se-team dalam respons; UI baru ini tidak menampilkannya, tetapi respons jaringan tetap ada).
    Runtime stack browser: buat gateway smoke 201 → list benar → update hanya secret → api_key lama
    utuh (merge terbukti di DB) → baris smoke dibersihkan. `PaymentGatewayTest` 4/4, build+lint lolos.
    Folder kosong `pages/payments/` dibiarkan (diganti sub-bab Settings ini; lihat juga 5.11).

---

## Level 4. BELUM TERSAMBUNG - Endpoint Backend Juga Belum Ada (Perlu Dibangun Dua Sisi) (❌)

Endpoint di Level 3 sudah jadi di backend. Yang di level ini BELUM ADA di backend sama sekali,
jadi tugasnya dua sisi (backend dulu, baru frontend). Sub-tugasnya dirinci di Level 2 item terkait:

- [x] **4.1** `PUT/PATCH + DELETE /api/v1/produk/{sku}` — selesai via 2.1 (2026-12-13).
- [x] **4.2** `POST /api/v1/team` (buat workspace/outlet baru) — selesai via 2.2 Opsi A (2026-12-13).
- [x] **4.3** `PUT/PATCH + DELETE /api/v1/customers/{customer}` — selesai via 2.3 (2026-12-13).
- [x] **4.4** (Opsional, tergantung keputusan 3.6/2.4) `PATCH /api/v1/orders/{transactionId}/status` — selesai via 3.6/2.4 (2026-12-14).
      untuk mengubah status pesanan dari UI. Nilai enum status harus mengikuti tabel `orders`
      yang dipakai `OrderIngestionController` — baca model `UTS/app/Models/Order.php` lebih dulu.
- [x] **4.5** (Opsional) Endpoint khusus shift/absensi terjadwal bila tim memutuskan data shift
      harus domain-driven (bukan lewat `POST /employees/{id}/attendances` yang sudah ada).
      Tanpa keputusan ini, shift tetap di `/app-data` (2.5) dan itu diterima sebagai utang teknis tercatat.
  - 📌 2026-12-14: diputuskan TIDAK dibangun untuk sekarang (keputusan pemilik tugas saat 2.5 ditutup).
  - ✅ **2026-12-14 dibangun (keputusan pemilik tugas dibalik saat masuk Level 4).** Domain shift kini
    tersimpan di backend per team: `staff_shifts` (roster harian: nama snapshot, periode
    pagi/siang/malam/off, jam & catatan absen, status, lembur, `weekly_days` JSON, `employee_id`
    tertaut opsional), `shift_swap_requests` (pengajuan + evaluasi), `shift_rules` (satu baris per team).
    Endpoint: `GET/POST/PATCH/DELETE /shifts` (+ `DELETE /shifts` kosongkan semua),
    `GET/POST/PATCH /shift-swap-requests` (keputusan kedua atas pengajuan yang sudah diputus ditolak 422),
    `GET/PUT /shift-rules`, dan absensi mandiri `GET /shift-self-attendance` +
    `POST .../clock-in|clock-out` (409 bila dobel/belum masuk; butuh employee tertaut `user_id`).
    Gate mengikuti preseden modul inventory (baca `viewInventory`, tulis `createOrders`, aturan
    `manageSettings`); semua aksi tercatat di audit backend (`shift.*`, `shift_swap.*`,
    `shift_rules.updated`, `attendance.self_clocked_*`). Migrasi diterapkan ke kedua DB stack.
    Frontend: `ShiftPage` tidak diubah tampilannya — fungsi-fungsi context-nya kini API-backed dengan
    optimistic update + rollback + toast error (tambah jadwal, pindah shift massal, otorisasi hadir,
    izin/cuti, preset/salin/kosongkan roster, tukar shift + evaluasi, aturan, absen mandiri); data shift
    dimuat dari backend di `loadBackendData()` dan **tidak lagi ditulis/dibaca dari `/app-data`**
    (log audit shift kini dari `GET /audit-logs`). Test: `ShiftApiTest` 6/6. Runtime stack browser:
    buat shift 201 (initials terhitung), PATCH working, swap approve→422 saat diputus ulang, rules
    PUT/GET, clock-in 201 → dobel 409 → clock-out 200 — semua artefak smoke dibersihkan sesudahnya.
    Suite penuh 268/270 (2 gagal pre-existing sama), build+lint+pint lolos.

---

## Level 5. Halaman Frontend Orphan (Ada File, Tidak Ter-route, Sebagian Rusak) (❌/🗑️)

### Level 5.A Masalah umum semua halaman di level ini

File-file berikut TIDAK di-import di `frontend/src/App.tsx`, tidak punya route di
`VALID_ROUTES` (`PosFlowContext.tsx`), dan tidak ada menu yang menunjuk ke sana.
Akibatnya halaman-halaman ini tidak bisa dibuka user sama sekali. Selain itu:

- `AssetsPage`, `DeveloperKeysPage`, `WebhooksPage`, `ManufacturingPage`, `SubscriptionPage`
  membaca token dari `localStorage.getItem('access_token')` — key ini tidak pernah ditulis
  aplikasi utama (token asli di `warungpos.auth.tokens`). Header yang terkirim selalu
  `Authorization: Bearer ` (kosong) -> backend membalas 401.
- `EmployeesPage`, `AttendancePage`, `CoAPage`, `JournalsPage`, `ProfitLossPage`, `BalanceSheetPage`
  TIDAK mengirim header Authorization sama sekali dan tidak memakai `api.ts`
  (jadi tidak ada refresh token, tidak ada `X-Team-Id`) -> 401/403 di semua route `team.context`.
- Semua halaman orphan memakai `fetch()` mentah langsung ke `/api/v1/...`.

**Keputusan yang harus diambil di awal fase ini (tanya pemilik tugas):**
untuk tiap halaman di 5.B — (1) HIDUPKAN: daftarkan route + menu, perbaiki auth-nya memakai `api.ts`;
atau (2) HAPUS file-nya bila fiturnya memang tidak masuk produk. Jangan biarkan status menggantung.
Bila memilih HIDUPKAN, kerjakan sub-tugas per halaman di bawah ini. Bila memilih HAPUS,
hapus file + verifikasi `npm run build` tetap lolos, lalu centang tugasnya dengan catatan "dihapus".
- 📌 **Keputusan 2026-12-14 (pemilik tugas): HIDUPKAN semua** halaman tersisa di 5.B (5.1, 5.3–5.10),
  ditambah penghapusan kode mati 5.11–5.13. Developer Keys/Webhooks: backend diizinkan juga untuk
  sesi user berizin `ManageSettings` (selain API key mesin) agar bisa dikelola dari UI admin;
  test lama yang mengunci kebijakan machine-only diperbarui mengikuti kebijakan baru ini.

### Level 5.B Per halaman

- [x] **5.1 Assets** — `frontend/src/pages/assets/AssetsPage.tsx`
  - Backend: `GET/POST /api/v1/assets` (`AssetController`; model `Asset` fillable:
    team_id, name, category, purchase_cost, purchase_date, status). Bentuk data frontend sudah cocok.
  - Kerjakan bila dihidupkan: ganti fetch mentah + `access_token` dengan `api.get('/assets')` / `api.post('/assets', {...})`;
    tambah route & menu; sesuaikan `purchase_cost` tetap number.
  - Verifikasi: halaman bisa dibuka dari menu, daftar aset termuat, tambah aset -> refresh tetap.
  - ✅ **2026-12-14 selesai (HIDUPKAN).** Halaman ditulis ulang dengan pola UI aplikasi + `api.ts`
    (`apiFetch`/`api.post`, tanpa lagi `access_token` lokal), ter-route `#/assets` dan ter-menu di
    dashboard. Runtime stack browser: tambah aset 201 → muncul di daftar dengan nilai terformat →
    baris smoke dibersihkan. Build+lint lolos.

- [x] **5.2 Employees & Attendance** — `frontend/src/pages/employees/EmployeesPage.tsx`, `AttendancePage.tsx`
  - Backend: lihat 3.7. Kerjakan sesuai 3.7 (termasuk perbaikan bentuk parsing attendances).
  - Catatan: `AttendancePage` saat ini membaca `data.attendances` yang tidak pernah ada di respons backend.
  - ✅ **2026-12-14 selesai via 3.7** (keputusan: HIDUPKAN) — kedua halaman ter-route, ter-menu, dan
    memakai `api.ts`; parsing attendances sesuai respons backend. Lihat bukti di 3.7.

- [x] **5.3 Finance: CoA** — `frontend/src/pages/finance/CoAPage.tsx`
  - Backend: `GET/POST /api/v1/finance/coa` (`FinanceController@indexCoa/storeCoa`; baca request-nya untuk field wajib).
  - Halaman saat ini hanya GET daftar (read-only) tanpa auth. Bila dihidupkan: pakai `api.get('/finance/coa')`,
    dan tambahkan form tambah akun bila UI mengizinkan (cek `storeCoa` validasinya dulu).
  - ✅ **2026-12-14 selesai (HIDUPKAN).** `api.ts` + formulir tambah akun (kode, nama, tipe, induk
    opsional, aktif) sesuai validasi `storeCoa`; ter-route `#/finance/coa` + menu admin. Runtime:
    dua akun smoke dibuat 201 dan tampil di daftar (dibersihkan sesudahnya).

- [x] **5.4 Finance: Journals** — `frontend/src/pages/finance/JournalsPage.tsx`
  - Backend: `GET/POST /api/v1/finance/journals` (`indexJournals/storeJournal`;
    baca `storeJournal` — jurnal double-entry, perlu baris debit/kredit; frontend orphan hanya menampilkan daftar).
  - Bila dihidupkan: sesuaikan tipe parsing dengan respons backend sebenarnya (orphan mengharapkan
    `data.data` + `meta.total` — verifikasi ke controller, kemungkinan mismatch).
    Form jurnal baru hanya bila pemilik tugas memintanya.
  - ✅ **2026-12-14 selesai (HIDUPKAN, read-only).** Parsing diverifikasi ke controller: respons
    sebenarnya `{status, data: <paginator {data, meta}>}` — cocok dengan ekspektasi orphan
    (`data.data`); baris jurnal kini menampilkan **nama akun** dari relasi `lines.account` (bukan
    account_id mentah) dan debit/kredit terformat rupiah. Tanpa formulir baru (pemilik tidak memintanya).
    Runtime: jurnal seimbang 201 tampil di daftar dengan 2 baris; jurnal timpang ditolak 422 oleh backend.

- [x] **5.5 Finance: Profit & Loss** — `frontend/src/pages/finance/ProfitLossPage.tsx`
  - Backend: `GET /api/v1/finance/reports/profit-loss?start_date=&end_date=` (`FinanceController@profitLoss`).
  - Bila dihidupkan: ganti fetch mentah dengan `api.get(...)` (parameter tanggal sudah benar bentuknya);
    verifikasi nama field respons (`data.*`) terhadap controller sebelum mengandalkan parsing orphan.
  - ✅ **2026-12-14 selesai (HIDUPKAN).** Field respons terverifikasi dari controller
    (`data.{revenues,total_revenue,expenses,total_expense,net_profit}` — parsing orphan sudah benar,
    hanya auth-nya yang mati); kini via `apiFetch` dengan semua angka terformat rupiah. Runtime:
    jurnal smoke mengalir ke laporan (beban 50000, laba bersih −50000 pada periode smoke).

- [x] **5.6 Finance: Balance Sheet** — `frontend/src/pages/finance/BalanceSheetPage.tsx`
  - Backend: `GET /api/v1/finance/reports/balance-sheet?date=` (`FinanceController@balanceSheet`).
  - Sama seperti 5.5: pakai `api.get`, verifikasi field respons ke controller.
  - ✅ **2026-12-14 selesai (HIDUPKAN).** Respons terverifikasi (`data.{assets,liabilities,equity,
    total_*}`); halaman kini juga menampilkan tabel rincian per kelompok akun (sebelumnya hanya total)
    dengan format rupiah. Runtime: total neraca mengikuti jurnal smoke (aset −50000 sisi kredit).

- [x] **5.7 Developer API Keys** — `frontend/src/pages/developer/DeveloperKeysPage.tsx`
  - Backend: `GET/POST /api/v1/developer/keys` (`DeveloperController@indexKeys/storeKey`).
    POST mengharapkan minimal `name` (+ `scopes` opsional). **PENTING:** periksa respons `storeKey` —
    bila kunci rahasia (secret) hanya ditampilkan sekali saat pembuatan, UI wajib menampilkan &
    menyalinnya saat itu juga dan tidak mengharapkannya muncul lagi di daftar.
  - Bila dihidupkan: ganti auth ke `api.ts`, tambah route/menu (kemungkinan di area Settings/Admin).
  - ✅ **2026-12-14 selesai (HIDUPKAN).** Ter-route `#/developer/keys` + menu admin. Backend:
    `EnsureApiKey` kini juga menerima sesi user berizin `ManageSettings` untuk pengelolaan dari UI
    (akses mesin via `X-API-Key` + scope tidak berubah; bootstrap pembuatan key pertama tetap ada) —
    test lama yang mengunci kebijakan machine-only diperbarui, ditambah `DeveloperSessionAccessTest`
    (manager sesi boleh, member 401). UI: form nama + checkbox scope backend yang sah
    (`developer.keys.read/write`, `developer.webhooks.read/write` — halaman orphan lama mengirim scope
    tak dikenal `developer.read` yang akan 422); **plaintext `api_key` ditampilkan sekali** dengan
    tombol salin dan peringatan, daftar hanya berisi prefix. Runtime: buat key via sesi JWT 201,
    plaintext terverifikasi tidak bocor di respons daftar.

- [x] **5.8 Developer Webhooks** — `frontend/src/pages/developer/WebhooksPage.tsx`
  - Backend: `GET/POST /api/v1/developer/webhooks` (`indexWebhooks/storeWebhook`;
    validasi URL & event ada di `webhookUrlRules()` pada controller — baca dulu daftar event-nya).
  - Bila dihidupkan: ganti auth ke `api.ts`; dropdown event harus mengikuti daftar event sah dari backend.
  - ✅ **2026-12-14 selesai (HIDUPKAN).** Event kini dropdown berisi empat event sah backend
    (`stok.penyesuaian`, `stok.penjualan`, `order.created`, `transaction.created`) menggantikan input
    teks bebas lama; `secret` webhook ditampilkan sekali dengan tombol salin, daftar tidak memuatnya.
    Runtime: buat webhook via sesi 201, secret tampil sekali, daftar bersih dari secret.

- [x] **5.9 Manufacturing** — `frontend/src/pages/manufacturing/ManufacturingPage.tsx`
  - Backend: `GET/POST /api/v1/manufacturing/orders` (`ProductionController`;
    body: `product_sku`, `quantity`, `status` opsional). Model: `ProductionOrder`.
  - Bila dihidupkan: ganti auth (`access_token` lokal yang salah) ke `api.ts`, tambah route/menu.
  - ✅ **2026-12-14 selesai (HIDUPKAN).** Ter-route `#/manufacturing` + menu; form kini punya pilihan
    status awal (pending/in_progress/completed/cancelled). Runtime: buat order 201 → tampil di daftar.

- [x] **5.10 Subscription** — `frontend/src/pages/subscription/SubscriptionPage.tsx`
  - Backend: `GET /api/v1/subscription` (`SubscriptionController@show`; note: `firstOrCreate`
    plan "Enterprise Pro" aktif 1 tahun — perilaku backend saat ini, jangan diubah frontend).
  - Bila dihidupkan: ganti auth ke `api.ts`; halaman ini read-only by design backend.
  - ✅ **2026-12-14 selesai (HIDUPKAN).** Ter-route `#/subscription` + menu admin, read-only sesuai
    backend (`firstOrCreate` Enterprise Pro tidak diubah). Runtime: paket aktif team tampil benar.

### Level 5.C Folder kosong (tanda fitur direncanakan tapi belum dibuat)

- [x] **5.11** `frontend/src/pages/audit-logs/`, `customers/`, `orders/`, `payments/`, `settings/` kosong.
      Halaman penggantinya sudah ada di `pages/dashboard/` (CustomersPage, OrdersPage, SettingsPage)
      kecuali audit-logs & payments (kerjakan lewat 3.2 dan 3.8, boleh di dashboard yang ada).
      Hapus folder kosong ini bila tidak dipakai, agar tidak membingungkan AI berikutnya.
  - ✅ **2026-12-14 selesai:** kelima folder kosong dihapus; pengganti fungsionalnya memang sudah
    hidup di `pages/dashboard/` (Customers/Orders/Settings) dan via tab audit Admin (3.2) +
    sub-bab Payment Gateway di Settings (3.8).

### Level 5.D Kode mati lain

- [x] **5.12** `frontend/src/pages/Login.tsx` — halaman login alternatif yang tidak ter-route
      (aplikasi memakai `pages/auth/LoginPage.tsx`). Hapus file ini.
  - ✅ **2026-12-14 selesai:** file dihapus setelah grep memastikan tidak ada pengimport; build lolos.
- [x] **5.13** `frontend/src/utils/auth.ts` — helper token berbasis key `access_token` yang salah & tidak dipakai
      jalur utama. Hapus file ini (atau bila ada yang meng-import, migrasikan ke `lib/api.ts` dulu).
      Cek dengan `grep -rn "utils/auth" frontend/src` sebelum menghapus.
  - ✅ **2026-12-14 selesai:** grep menunjukkan tidak ada pengimport; file dihapus, build+lint lolos.

---

## Level 6. Auth: Hal yang Perlu Diluruskan (⚠️/❌)

- [ ] **6.1 Endpoint Laravel `POST /api/v1/auth/login` praktis mati** (`AuthController@login`)
  - Frontend TIDAK memanggilnya (login langsung ke Keycloak).
  - Isi endpoint ini bermasalah untuk dipakai sebagai auth API:
    membuat token manual acak (`bin2hex(random_bytes(32))`) yang BUKAN JWT Keycloak,
    sehingga token itu akan ditolak `KeycloakTokenValidator` di request berikutnya (401).
  - Tugas: putuskan — (a) hapus route+method ini agar tidak disalahgunakan, atau
    (b) pertahankan hanya bila ada client lama yang terbukti memakainya (cek dulu pemanggilnya).
    Rekomendasi: hapus, dan pastikan tidak ada test yang bergantung padanya
    (`grep -rn "auth/login" UTS/tests`).
  - Tidak ada perubahan frontend dalam tugas ini.

- [ ] **6.2 Pastikan tidak ada jalur login yang melewati Keycloak tanpa disengaja**
  - `setLoginSession()` di `PosFlowContext.tsx` punya cabang demo `MOCK_ADMIN_ACCOUNT`
    yang mengisi profil dari mock bila identifier cocok. Cabang ini hanya menyentuh tampilan;
    token tetap dari Keycloak. Pastikan tidak ada cabang yang membuat `hasSession()` bernilai true
    tanpa token asli, dan pastikan guard PIN (1.8) tidak bisa dilewati dengan memanipulasi route hash.

- [x] **6.3 Backend `routes/api.php`: perbaiki duplikasi nama route invitas**
  - `DELETE team/invitations/{invitation}` saat ini bernama `team.members.destroy` (sama dengan hapus member).
  - Ubah menjadi `team.invitations.destroy`, lalu cek tidak ada kode yang memakai nama lama
    (`grep -rn "team.members.destroy" UTS/app UTS/routes UTS/tests`).
  - ✅ **2026-12-13 selesai** (dikerjakan bersama 3.1): nama route DELETE undangan kini
    `team.invitations.destroy`; grep memastikan tidak ada pemakai nama lama di app/routes/tests.

---

## Level 7. Dua Frontend di Repo Ini (Jangan Tertukar) (ℹ️)

- [ ] **7.1 Pisahkan dengan jelas: frontend aktif vs frontend Inertia lama**
  - Frontend AKTIF: folder `frontend/` (React+Vite standalone, port 3000). Inilah yang diintegrasikan file ini.
  - Frontend LAMA di dalam backend: `UTS/resources/js/` (Inertia + React, di-serve Laravel routes `web.php`).
    Sebagian rutenya menunjuk halaman yang TIDAK ADA (`kasir/index`, `produk/index`, `produk/tambah`,
    `produk/kategori`, `produk/satuan` di `UTS/routes/web.php`) — membuka route itu akan error.
  - Tugas: (a) dokumentasikan di README masing-masing folder mana yang aktif; (b) putuskan nasib
    `UTS/resources/js` — dipertahankan sebagai dashboard internal Laravel, atau diarsipkan/dihapus.
    Jangan mengintegrasikan fitur baru ke keduanya sekaligus.
  - Selama keputusan belum diambil: JANGAN sentuh `UTS/resources/js`, kerjakan semua di `frontend/`.

---

## Level 8. Kualitas Data & Konsistensi yang Perlu Dijaga Saat Migrasi (⚠️)

Istilah "tersambung" di file ini berarti data mengalir PERSISTEN ke domain backend.
Selama migrasi Level 2-3, awasi hal-hal ini:

- [ ] **8.1 Merge `/app-data` vs data domain:** begitu endpoint domain untuk suatu entitas aktif
      (mis. `PUT /produk/{sku}`, `GET /team/members`), entitas itu di `loadBackendData()` dan effect
      penyimpanan `PUT /app-data` harus berhenti saling menimpa. Pola acuan yang benar sudah ada di produk:
      data domain menang untuk field kanonik; app-data hanya menyumbang field UI.
      Terapkan pola yang sama untuk pelanggan, staf, pesanan.
- [ ] **8.2 Jangan menyimpan field UI ke endpoint domain** (mis. `imagePreviewUrl`, `sellInPos`)
      dan jangan menyimpan field domain hanya di `/app-data` (harga, stok, poin pelanggan).
- [ ] **8.3 Stok adalah milik backend:** kurangi stok HANYA lewat endpoint transaksi/penyesuaian,
      tidak pernah dengan mengirim `stock` absolut dari client untuk operasi penjualan.
      (Yang sekarang terjadi di edit produk lokal harus hilang lewat 2.1.)
- [ ] **8.4 Error backend harus terlihat:** tugas-tugas yang saat ini `.catch(() => {})` diam-diam
      (tambah produk, tambah pelanggan, transaksi POS, penyesuaian stok) perlu menampilkan
      pesan ke user dan, untuk operasi uang/stok, membatalkan tampilan "berhasil"-nya.
      Fallback offline boleh tetap ada untuk ketahanan, tapi tidak boleh menyamar sebagai sukses tersimpan.

---

## Level 9. Kesiapan Production (❌ Level ini belum dikerjakan sama sekali)

- [ ] **9.1 Konfigurasi production frontend**
  - `frontend/.env` saat ini: `VITE_API_URL=` & `VITE_KEYCLOAK_URL=` kosong.
    Hasil `npm run build` hanya akan bekerja bila disajikan SE-ORIGIN dengan reverse proxy
    yang meneruskan `/api` -> Laravel dan `/keycloak` -> Keycloak (meniru `vite.config.ts`).
  - Tugas: tambahkan contoh konfigurasi deployment (mis. snippet nginx/Caddy/Docker) yang:
    menyajikan `frontend/dist/`, mem-proxy `/api` dan `/keycloak` (rewrite prefix `/keycloak`),
    dan mendokumentasikan alternatifnya (isi `VITE_API_URL`/`VITE_KEYCLOAK_URL` absolut +
    sesuaikan CORS & redirect URI Keycloak).
  - Verifikasi: build production dibuka dari origin deployment -> login & muat produk berjalan tanpa proxy Vite.

- [ ] **9.2 Keycloak production**
  - Pastikan redirect URI client `warung-app` mencakup origin production (termasuk callback Google),
    dan IdP `google` aktif. Default admin bootstrap di `UTS/compose.yaml` (`admin`/`admin`,
    `bootstrap-admin`/`bootstrap123`) WAJIB diganti lewat `.env` production — jangan deploy dengan default ini.
  - Verifikasi: login password & Google berfungsi dari origin production.

- [ ] **9.3 CORS production**
  - `UTS/config/cors.php` saat ini hanya mengizinkan `localhost:3000` & `localhost:5173`.
    Bila frontend production beda origin, tambahkan originnya (atau pakai pola se-origin di 9.1).
  - Verifikasi: tidak ada error CORS di console browser production.

---

## Level 10. Testing & Verifikasi (⚠️ Belum ada tes integrasi frontend-backend)

- [ ] **10.1 Smoke test manual end-to-end** (kerjakan paling pertama, lihat checklist Level 12).
- [ ] **10.2 Tes backend untuk endpoint baru** — setiap endpoint baru di Level 4 (dan perbaikan nama route 6.3)
      wajib punya feature test di `UTS/tests/` yang meliputi: sukses, validasi gagal (422),
      tidak terotentikasi (401), team lain tidak bisa mengakses (403/404), sesuai pola test yang sudah ada.
- [ ] **10.3 Tidak ada test otomatis frontend** — minimal pertahankan gerbang `npm run build && npm run lint`
      di setiap tugas. Pertimbangkan menambah satu smoke script yang memeriksa halaman login termuat
      (tanpa login sungguhan pun membantu menangkap error bundling).
- [ ] **10.4 Catatan lingkungan:** `UTS/.env` menunjuk MySQL service Docker (`DB_HOST=mysql`).
      Menjalankan backend di luar Sail/Docker butuh `.env` lokal yang berbeda — jangan timpa `.env` Docker
      dengan nilai lokal tanpa mencatatnya; pakai `.env.example` sebagai acuan.

---

## Level 11. Urutan Pengerjaan yang Disarankan (Roadmap)

Kerjakan berurutan. Jangan melompat ke fase akhir sebelum fondasinya beres,
karena banyak tugas di fase akhir bergantung pada endpoint & pola dari fase awal.

| Fase               | Isi                                                                                                                          | Alasan urutan                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 0                  | Smoke test runtime (Level 12)                                                                                                | Membuktikan yang diklaim ✅ di Level 1 benar-benar jalan; catat kegagalan sebagai bug, pisahkan dari tugas integrasi |
| 1                  | 2.1 (edit/hapus produk permanen), 2.3 (edit/hapus pelanggan), 2.6 (payload transaksi lengkap + migrasi ke `POST /transaksi`) | Ini jalur uang & stok — risiko data paling tinggi; manfaatnya langsung terasa                                        |
| 2                  | 3.1 (tim & switch-team), 3.3 (settings + QRIS), 3.2 (audit log)                                                              | Fondasi multi-user & admin; membuka jalan untuk migrasi shift/staf (2.5)                                             |
| 3                  | 2.2 (outlet = team sungguhan), 3.4 (persediaan/reorder), 3.5 (laporan tambahan)                                              | Memakai fondasi fase 2; persediaan & laporan adalah nilai jual utama                                                 |
| 4                  | 3.6 + 2.4 (order ingestion & status pesanan), 3.8 (payment gateway)                                                          | Tergantung RabbitMQ & keputusan alur pesanan                                                                         |
| 5                  | Keputusan halaman orphan (5.A) lalu 5.1-5.10 sesuai pilihan hidupkan/hapus; 5.11-5.13 bersih-bersih                          | Membutuhkan keputusan pemilik tugas; jangan dikerjakan sebelum diputuskan                                            |
| 6                  | 3.7 (karyawan/absensi resmi) & penyelesaian 2.5 (migrasi shift/staf keluar dari `/app-data`)                                 | Terakhir karena menyentuh paling banyak state lokal                                                                  |
| Paralel kapan saja | 6.1 (endpoint login Laravel), 6.3 (nama route), 7.1 (nasib `UTS/resources/js`), 9.x (production), 10.x (testing)             | Kecil & tidak saling mengunci; bisa disela di sela fase lain                                                         |

---

## Level 12. Checklist Smoke Test Runtime (Kerjakan Pertama, Sebelum Ubah Kode)

Jalankan dengan stack menyala (Level 0.3), browser, dan user Keycloak yang valid.
Centang tiap baris; bila gagal, catat pesan error persisnya (status HTTP + `detail`)
dan jadikan bug baru di file ini — jangan langsung mengubah kode tanpa mencatat.

- [ ] 12.1 Buka `http://localhost:3000` -> diarahkan ke `#/auth/login` tanpa error console.
      — **2026-12-13 belum dites di browser** (mesin tidak punya browser/playwright). Terbukti parsial:
      `GET http://localhost:3000/` 200 + bundle termuat; guard statis mengarahkan sesi kosong/route tak dikenal
      ke `#/auth/login` (`PosFlowContext.tsx:132,354`).
- [x] 12.2 Login password benar -> masuk dashboard, tab Network menunjukkan token Keycloak + `GET /auth/me` 200.
      — 2026-12-13 ✅ via panggilan API identik frontend lewat proxy :3000 (tanpa browser): token terbit,
      `GET /auth/me` 200 (team 3, role owner).
- [x] 12.3 Login password salah -> pesan error dari Keycloak tampil, tidak masuk dashboard.
      — 2026-12-13 ✅ 401 `invalid_grant` / "Invalid user credentials"; frontend menampilkan ini via
      `error_description` (`api.ts` `exchangeToken`, statis).
- [ ] 12.4 Login Google (bila IdP dikonfigurasi) -> kembali ke frontend tanpa `?error=`, masuk seperti 12.2.
      — 2026-12-13 ❌ **IdP `google` tidak terkonfigurasi di realm live**: probe `idp_hint=google` -> halaman
      login Keycloak biasa (200), bukan redirect Google; `realm-warung.json` juga `identityProviders: []`.
      Kode 1.4 benar — perlu IdP google ditambahkan di Keycloak dulu.
- [x] 12.5 Setelah login: `GET /produk`, `/customers`, `/transaksi?limit=50`, `/kategori`, `/satuan`, `/auth/pin`, `/app-data` semuanya 200 di Network tab (bukan 401/403/404).
      — 2026-12-13 ✅ ketujuhnya 200 via proxy (team `bima` masih kosong sehingga isinya `[]` — yang teruji
      jalur Bearer + `X-Team-Id` + team context-nya).
- [x] 12.6 Tambah produk baru -> muncul di daftar; refresh halaman -> produk tetap ada (dari backend, 1.10).
      — 2026-12-13 ✅ `POST /produk` 201 (payload persis `toBackendProductPayload` frontend); GET show+list
      sesudahnya memuat produk (ekuivalen refresh di level API).
- [x] 12.7 Edit harga produk tersebut -> refresh -> **hasil yang diharapkan saat ini: harga kembali** (bug 2.1). Catat sebagai bukti, jangan kaget.
      — 2026-12-13 ✅ **bug terkonfirmasi runtime**: `PUT /produk/{sku}` 405, `DELETE` 405, harga tetap 5000.
- [x] 12.8 Penyesuaian stok (+/-) -> refresh -> stok sesuai delta.
      — 2026-12-13 ✅ `POST .../penyesuaian-stok {quantity:+5}` 200, stok 10→15 di GET sesudahnya.
- [x] 12.9 Kasir: jual 1 produk tunai -> stok berkurang di backend; transaksi muncul di riwayat (`GET /transaksi`).
      — 2026-12-13 ✅ `POST /pos/transaksi` 200, stok 15→14, ada di `GET /transaksi`. Bonus: kirim ulang
      `Idempotency-Key` yang sama -> replay (header `Idempotent-Replay: true`), stok tidak berkurang lagi.
      (Frontend saat ini tidak mengirim key itu — lihat 2.6.)
- [x] 12.10 Kasir: jual dengan QRIS -> catat bahwa backend tetap mencatat `cash` (bug 2.6). Catat sebagai bukti.
      — 2026-12-13 ✅ **bug terkonfirmasi runtime**: `payment_method:"qris"` dikirim, tercatat `cash`,
      `discount 0`, `tax_amount 0`.
- [x] 12.11 Tambah pelanggan -> refresh tetap ada.
      — 2026-12-13 ✅ `POST /customers` 201; `GET /customers` sesudahnya memuat pelanggan smoke.
- [x] 12.12 Halaman Reports termuat; angka penjualan minimal sama dengan total kasir tercatat.
      — 2026-12-13 ✅ (API) `GET /reports/sales?period=day`: `total_revenue 10000`, `total_transactions 2` —
      persis 2 penjualan smoke. Penggabungan UI `Math.max` terverifikasi statis (1.14).
- [ ] 12.13 Ubah state apa pun (mis. profil) -> tunggu >150ms -> `PUT /app-data` terkirim; refresh -> perubahan utuh (1.15).
      — 2026-12-13 **sebagian besar terbukti di level API**: PUT marker -> GET sama -> DELETE -> `[]` lagi
      (semua 200); debounce 150ms terverifikasi statis. Belum: pemicu dari perubahan state di browser sungguhan.
- [ ] 12.14 Logout -> token terhapus, kembali ke login; tombol Back browser tidak menampilkan dashboard berisi data basi.
      — 2026-12-13 **sebagian**: `POST /auth/logout` 200, frontend menghapus token lokal (statis) — **tetapi
      token JWT yang sama masih diterima `GET /auth/me` setelah logout** (`KeycloakGuard::logout()` tidak
      mencabut JWT Keycloak; lihat temuan Level 1 #2). Tombol Back browser belum dites (tidak ada browser).
- [ ] 12.15 Hentikan backend sesaat (opsional) -> aplikasi tetap menampilkan UI dari cache/state, error tercatat di console (bukan layar putih).
      — 2026-12-13 **belum dites**: sengaja tidak menghentikan stack Docker yang sedang berjalan. Fallback
      frontend terverifikasi statis (`Promise.allSettled` di `loadBackendData`, `.catch` di tambah
      produk/pelanggan/transaksi/stok).

---

## Level 13. Ringkasan Cepat (Untuk Dibaca AI dalam 1 Menit)

**Sudah tersambung ✅** — Login password & Google (Keycloak langsung), register, lupa password,
verifikasi email, muat profil/team/produk/kategori/satuan/pelanggan/transaksi, PIN, logout,
tambah produk, penyesuaian stok, transaksi POS dasar, tambah pelanggan, laporan penjualan,
dan sinkronisasi dokumen UI lewat `/app-data`. Client pusatnya `frontend/src/lib/api.ts`.

**Setengah tersambung ⚠️** — Edit/hapus produk & pelanggan (lokal saja), buat outlet (lokal saja,
backend belum punya endpoint outlet), status pesanan online (lokal saja), shift/absensi/staf/settings
(masih JSON di `/app-data`), dan payload transaksi POS (backend mencatat semuanya tunai tanpa
diskon/pajak karena frontend hanya mengirim sku+quantity; endpoint lengkap `POST /transaksi` belum dipakai).

**Backend siap, frontend belum memakai ❌** — Manajemen tim & undangan (`/team/*`, `/auth/switch-team`),
audit log (`/audit-logs`), settings & upload QRIS (`/settings`), persediaan & reorder
(`/persediaan/*`), laporan stok/analitik (`/reports/stock`, `product-analytics`, `inventory-analytics`),
detail produk/transaksi, tambah kategori/satuan, payment gateway (`/payments/gateways`),
order ingestion RabbitMQ (`/orders`), absensi per karyawan (`/employees/{id}/attendances`).

**Frontend yatim ❌** — Halaman Assets, Finance (4 halaman), Developer Keys/Webhooks,
Employees/Attendance, Manufacturing, Subscription: tidak ter-route di `App.tsx`, dan auth-nya memakai
key `access_token` yang salah atau tanpa header sama sekali. Perlu keputusan HIDUPKAN (perbaiki ke `api.ts`)
atau HAPUS. File `pages/Login.tsx` dan `utils/auth.ts` adalah kode mati.

**Belum ada di backend (bangun dua sisi)** — Update/delete produk, buat team/outlet baru,
update/delete pelanggan, (opsional) ubah status pesanan.

**Production belum siap** — `VITE_API_URL`/`VITE_KEYCLOAK_URL` kosong (butuh reverse proxy se-origin
atau diisi absolut), CORS & redirect URI Keycloak production belum disiapkan, default password
Keycloak di compose wajib diganti.

---

## Level 14. Log Pengerjaan (Isi Setiap Selesai Tugas)

Format: `YYYY-MM-DD — <id tugas> — <apa yang diubah> — verifikasi: <perintah/hasil>`

- 2026-12-13 — Audit awal — file ini dibuat dari hasil audit kode (Level 1 ✅ terverifikasi statis
  - `npm run build`/`npm run lint` frontend lolos, `php artisan route:list` backend 73 route). Smoke test runtime 12.x BELUM dijalankan.
- 2026-12-13 — Level 1 — verifikasi runtime selesai di level API/HTTP, **tanpa perubahan kode** — stack Docker
  (Laravel :8000, Keycloak :8180, MySQL, RabbitMQ) + `npm run dev` frontend :3000; smoke memakai panggilan API
  yang sama persis dengan frontend (login benar 200/salah 401, 9 endpoint inti 200, produk/pelanggan/stok/POS/
  reports/PIN/app-data). Terkonfirmasi: bug 2.1 (PUT/DELETE produk 405) & 2.6 (QRIS tercatat cash).
  Temuan baru: IdP Google belum ada di realm live (12.4 gagal), token Keycloak tidak tercabut server-side saat
  logout (1.9 sebagian tidak akurat), README UTS user demo tidak akurat. Verifikasi: `npm run build`+`lint`
  lolos, `route:list` 73, `sail artisan test` 216/218 (2 gagal pre-existing). Keterbatasan: tidak ada browser
  di mesin — 12.1/12.13-pemicu-UI/12.14-Back/12.15 masih terbuka (lihat Level 12). Bukti: blok di Level 1.
- 2026-12-13 — Level 2 (2.1, 2.3, 2.6, 2.2-Opsi A) — tanpa redesign UI; backend dulu baru frontend, tiap item
  terverifikasi test + runtime di stack browser. 2.1: PUT/PATCH/DELETE produk (soft delete) + updateProduct/
  deleteProducts permanen. 2.3: PUT/PATCH/DELETE pelanggan (soft delete, loyalty_points_delta anti-negatif)
  - backendId & merge kanonik pelanggan. 2.6: kasir bermigrasi ke POST /transaksi (enum edc/kasbon,
    discount_amount eksplisit, toggle PPN baru default mati, Idempotency-Key per keranjang, error backend
    terlihat dan membatalkan alur sukses). 2.2: POST /team (CreateTeam) + createOutlet menggantikan lokal.
    2.4/2.5 ditandai terblokir Level 3 (belum dikerjakan). Verifikasi: ProdukApiTest 19/19, CustomerApiTest
    9/9, PosCheckoutTest 9/9, TeamManagementTest 12/12, suite penuh 242/244 (2 gagal pre-existing sama),
    frontend build+lint lolos tiap item, pint lolos pada file yang disentuh. Temuan lingkungan: DUA stack
    Docker/DB berbeda me-mount folder ini (browser dilayani stack sisi Windows yang tidak terjangkau docker
    CLI dari WSL; sail dari WSL menunjuk stack lain) — migrasi baru diterapkan ke kedua DB; disarankan
    memakai satu stack saja. Klik browser sungguhan tetap belum dites (tidak ada browser di mesin).
- 2026-12-14 — Level 3 parsial (3.1, 3.3) menuju 100% Level 2 — keputusan pemilik: 3.6 monitoring+PATCH
  status, 3.7 hidupkan halaman orphan, shift tetap di /app-data (4.5). 3.1: tab staf Admin berbasis
  GET/PATCH/DELETE /team/members + invitations (POST/DELETE by code), selectOutlet kini memanggil
  POST /auth/switch-team (slug) lalu reload data workspace, rollback + alert melayang bila gagal;
  route name 6.3 diperbaiki. 3.3: SettingsPage memuat/menyimpan pengaturan bisnis per-key ke /settings
  (debounce, baseline server) + upload/hapus QRIS multipart sungguhan (+ storage:link). Verifikasi:
  TeamManagementTest 12/12, runtime smoke invite/switch/settings/QRIS di stack browser lolos,
  build+lint lolos. **Sesi berhenti di sini atas permintaan user (istirahat)** — belum dikerjakan:
  3.2 audit log, 3.8 payment gateway, 3.7 employees/attendance, 3.6+2.4 orders, penutup 2.5.
  Lanjutkan dari 3.2 sesuai urutan itu.
- 2026-12-14 — Level 2 dituntaskan 100% (via 3.2, 3.8, 3.7, 3.6+2.4, penutup 2.5) — keputusan pemilik:
  Orders = monitoring + PATCH status; halaman orphan Karyawan/Absensi DIHIDUPKAN; domain shift tetap
  di /app-data (4.5 tidak dibangun, utang teknis tercatat). 3.2: tab audit menampilkan GET /audit-logs
  (label Server vs lokal). 3.8: sub-bab Payment Gateway di Settings (secret tidak pernah ditampilkan,
  store kini merge kredensial; temuan: backend masih mengembalikan credentials apa adanya di index).
  3.7: Employees/AttendancePage ter-route+ter-menu berbasis api.ts, parsing attendances diperbaiki,
  storeAttendance diverifikasi team secara eksplisit. 3.6+2.4: GET /orders monitoring + polling 8s di
  context, item ingestion dipersist saat diterima, PATCH /orders/{id}/status (fulfillment_status +
  checklist checked, transisi tervalidasi, sinkron ingestion), OrdersPage async dengan rollback.
  2.5 ditutup: semua endpoint domain yang ada sudah dipakai frontend; shift tetap /app-data per keputusan.
  Verifikasi: EmployeeApiTest 5/5, PaymentGatewayTest 4/4, OrderStatusApiTest 8/8, suite penuh
  259/261 (2 gagal pre-existing sama), frontend build+lint lolos, runtime smoke ingestion end-to-end
  (202 QUEUED → consumer SUCCESS → checklist & status PATCH) lolos di stack browser.
  Sisa di luar Level 2: 3.4 persediaan & 3.5 laporan tambahan masih terbuka; klik browser sungguhan
  tetap belum dites (tidak ada browser di mesin); peringatan dua-stack di 2.1 tetap berlaku.
- 2026-12-14 — Level 3 dituntaskan 100% (3.4 + 3.5 terakhir) — 3.4: sub-view "Stok Menipis & Pesan
  Ulang" di Inventory (`InventoryReorderView`) berbasis GET /persediaan/monitor + GET/POST
  /persediaan/reorder (filter status/SKU), audit purchase.reorder_created terverifikasi; bug kurung
  estimated_cost di inventory-analytics diperbaiki. 3.5: tab baru ReportsPage "Stok & Restock"
  (GET /reports/stock) dan "Analitik Produk" (product-analytics + inventory-analytics) mengikuti filter
  periode yang ada. Test: PersediaanApiTest 3/3; suite penuh 262/264 (2 gagal pre-existing sama);
  frontend build+lint lolos; runtime ketiga endpoint laporan cocok hitungannya dengan data smoke.
  Sisa file ini: Level 4.5 (opsional, diputuskan tidak dibangun), Level 5 (12: orphan selain 5.2),
  Level 6 (6.1, 6.2), Level 7 (7.1), Level 8 (8.1–8.4), Level 9 (9.1–9.3), Level 10 (10.1–10.4),
  Level 12 browser (12.1, 12.4, 12.13, 12.14, 12.15) — total 32 tugas. Level 0, 1, 2, 3 = 0 tersisa.
- 2026-12-14 — Level 4 dituntaskan 100% (4.5 dibangun atas keputusan pemilik tugas yang baru) —
  domain shift domain-driven: tabel staff_shifts/shift_swap_requests/shift_rules + endpoint CRUD,
  absensi mandiri clock-in/out tertaut employees.user_id, audit backend untuk semua aksi shift;
  frontend ShiftPage bermigrasi dari /app-data ke API lewat context (optimistic + rollback + toast),
  /app-data tidak lagi menyimpan kelima entitas shift. Migrasi ke kedua DB stack. Verifikasi:
  ShiftApiTest 6/6, suite penuh 268/270 (2 gagal pre-existing sama), build+lint+pint lolos,
  smoke runtime stack browser (shift CRUD, swap approve→422, rules, clock-in 201/dobel 409/clock-out)
  lolos dan artefak smoke dibersihkan. Sisa file: Level 5 (12), 6 (2), 7 (1), 8 (4), 9 (3), 10 (4),
  12 browser (5) = 31 tugas; Level 0–4 = 0 tersisa.
- 2026-12-14 — Level 5 dituntaskan 100% (keputusan pemilik: HIDUPKAN semua) — Kedelapan halaman orphan
  (Assets, CoA, Journals, Laba Rugi, Neraca, Developer Keys, Webhooks, Manufacturing, Subscription)
  ditulis ulang dengan pola aplikasi + api.ts, ter-route dan ter-menu; parsing diverifikasi ke
  controller masing-masing (Journals read-only sesuai teks tugas — tanpa form baru). Backend:
  EnsureApiKey kini juga menerima sesi ManageSettings untuk pengelolaan UI (akses mesin tak berubah;
  test lama diperbarui + DeveloperSessionAccessTest baru), secret API key/webhook tampil sekali saja
  dan tidak ada di daftar. 5.11 folder kosong dihapus; 5.12 Login.tsx dan 5.13 utils/auth.ts dihapus
  setelah grep memastikan tak ada pengimport. Verifikasi: suite penuh 271/273 (2 gagal pre-existing),
  build+lint+pint lolos, smoke runtime seluruh endpoint baru lolos di stack browser dan artefak smoke
  dibersihkan. Sisa file: Level 6 (2), 7 (1), 8 (4), 9 (3), 10 (4), 12 browser (5) = 19 tugas;
  Level 0–5 = 0 tersisa.
