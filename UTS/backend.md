# WARUNG — Backend Implementation Prompts

> Dokumen ini adalah panduan prompt bertahap untuk mengembangkan backend WARUNG dari repository yang sudah ada.
> Kerjakan **satu level dalam satu waktu**. Jangan lanjut ke level berikutnya sebelum acceptance criteria level saat ini lulus.

## Aturan umum untuk AI coding agent

1. Audit struktur repository dan implementasi yang sudah ada sebelum mengubah kode. Jangan membuat ulang fitur yang sudah berfungsi.
2. Pertahankan stack dan konvensi project yang sudah ditetapkan: Laravel 13, PHP 8.5, MySQL 8.4, Redis, RabbitMQ, Laravel Reverb, REST API `/api/v1`, dan OpenAPI 3.x.
3. Backend adalah sumber kebenaran data. Frontend/client tidak boleh menentukan `workspace_id`, harga final, diskon final, pajak final, status pembayaran, atau saldo stok sebagai bukti otorisasi.
4. Semua data bisnis harus terisolasi berdasarkan workspace/tenant. Pastikan juga pembatasan outlet, warehouse, dan kepemilikan resource.
5. Gunakan Form Request untuk validasi, Policy/Gate atau permission service untuk otorisasi, Service/Action untuk business logic, API Resource untuk response, dan database transaction untuk operasi multi-tabel.
6. Gunakan decimal dengan presisi yang sesuai untuk uang dan kuantitas. Jangan gunakan floating point untuk perhitungan uang.
7. Tambahkan migration, factory, seeder bila diperlukan, automated tests, dokumentasi API, dan update `.env.example` untuk setiap fitur baru.
8. Hindari breaking changes. Jika perubahan kontrak API atau skema diperlukan, dokumentasikan strategi kompatibilitas dan migrasi.
9. Semua operasi yang dapat dikirim ulang harus idempotent. Gunakan UUID/ULID atau idempotency key dan unique constraint yang tepat.
10. Jangan menganggap RabbitMQ sebagai database. MySQL tetap menjadi sumber data utama; gunakan outbox/inbox dan consumer yang aman terhadap duplikasi.
11. Jangan menaruh secret, token, credential, atau data pribadi sensitif di log.
12. Setelah setiap level, jalankan formatter, static analysis yang tersedia, seluruh test terkait, dan test suite yang relevan. Laporkan file yang berubah, migration, endpoint, hasil test, dan risiko yang tersisa.
13. Jangan membuat endpoint palsu atau mengembalikan data hardcoded untuk membuat test terlihat lulus.
14. Jika requirement ambigu atau ada keputusan bisnis yang berdampak besar, tuliskan asumsi dan minta konfirmasi sebelum mengunci desain.

---

## Level 0 — Repository Audit & Baseline

**Prompt untuk AI agent**

Audit repository WARUNG secara menyeluruh sebelum implementasi. Petakan struktur aplikasi, route, middleware, model, migration, service, job, event, listener, queue, consumer, test, dan dokumentasi API. Identifikasi fitur yang sudah ada, setengah jadi, duplikat, atau belum ada.

Periksa secara khusus:

- API authentication dan authorization.
- Isolasi tenant/workspace dan scope outlet.
- Product, category, unit, transaksi POS, inventory movement, stock opname.
- Outbox, publisher RabbitMQ, consumer, retry, DLQ, publisher confirms, ACK/NACK.
- Idempotency transaksi dan perlindungan duplicate request.
- Pagination, filtering, sorting, validasi, response format, dan error handling.
- Konsistensi dokumentasi dengan konfigurasi aktual, terutama MySQL 8.4.
- Kualitas test dan konfigurasi Docker.

Jangan mengubah fitur bisnis pada level ini. Perbaiki hanya blocker audit yang disepakati.

**Acceptance criteria**

- Tersedia laporan audit: implemented, partial, missing, bug/risk.
- Tersedia daftar dependency dan urutan implementasi.
- Baseline test dijalankan dan hasilnya dicatat.
- Tidak ada perubahan besar tanpa alasan dan persetujuan.

## Level 1 — Authentication, Authorization & Multi-Tenancy

Bangun fondasi autentikasi API dan tenant isolation.

Cakupan:

- Authentication token berbasis mekanisme Laravel yang sesuai dengan repository.
- Workspace/business, membership, invitation, dan status membership.
- Role dan permission granular, termasuk role owner, admin, manager, cashier, inventory, purchasing, finance, dan auditor.
- Workspace context ditentukan dari principal/token yang terautentikasi, bukan dari `workspace_id` bebas yang dikirim client.
- Policy untuk setiap resource penting.
- Audit log untuk login, perubahan role, perubahan permission, dan aktivitas sensitif.
- Rate limiting, revoke token, expiry, dan proteksi brute force.

**Acceptance criteria**

- User tidak dapat membaca atau mengubah data workspace lain.
- User tanpa permission menerima HTTP 403.
- Resource yang tidak dimiliki tenant tidak membocorkan keberadaan data tenant lain.
- Test positif dan negatif tersedia untuk seluruh role penting.

## Level 2 — Business Profile, Outlet, Warehouse & Register

Bangun struktur operasional bisnis.

Cakupan:

- Business profile dan business type.
- Outlet/cabang dengan timezone, alamat, kontak, status, dan konfigurasi pajak.
- Warehouse/gudang yang terhubung ke outlet.
- Register/terminal kasir dan device registration.
- Pengaturan default outlet dan warehouse per user.
- Relasi workspace → outlet → warehouse/register.
- Validasi akses user terhadap outlet yang dipilih.

**Acceptance criteria**

- Satu workspace dapat memiliki beberapa outlet dan warehouse.
- User hanya dapat mengakses outlet sesuai permission.
- Semua transaksi operasional menyimpan referensi outlet dan register yang valid.

## Level 3 — Product Catalog, Variant, Unit & Pricing

Bangun katalog produk yang dapat digunakan lintas jenis bisnis.

Cakupan:

- Product, category, brand, SKU, barcode, deskripsi, gambar, status aktif.
- Product variant dan atribut seperti ukuran/warna.
- Unit dan konversi unit, misalnya karton → pack → pcs.
- Modifier/add-on untuk F&B.
- Harga jual, harga grosir, harga per outlet, price list, dan riwayat perubahan harga.
- Pajak produk dan aturan harga.
- Product bundle/package bila relevan.
- Validasi SKU/barcode unik dalam scope bisnis yang tepat.

**Acceptance criteria**

- Produk dan varian memiliki identitas yang konsisten.
- Konversi unit tidak menghasilkan kuantitas stok yang salah.
- Perubahan harga tercatat dan tidak mengubah transaksi historis.
- Semua query katalog tenant-scoped.

## Level 4 — Inventory & Stock Control

Bangun sistem persediaan yang konsisten dan dapat diaudit.

Cakupan:

- Stock balance per product/variant, warehouse, dan unit.
- Inventory ledger/movement sebagai jejak mutasi stok.
- Stock adjustment, stock opname, transfer antarwarehouse, dan stock reservation.
- Minimum stock/reorder point dan notifikasi stok rendah.
- Batch/lot, serial number, tanggal kedaluwarsa bila business type memerlukannya.
- Inventory valuation dan dasar perhitungan COGS.
- Locking/atomic update untuk mencegah overselling.
- Kebijakan negative stock yang dapat dikonfigurasi.
- Riwayat siapa, kapan, dan mengapa stok berubah.

**Acceptance criteria**

- Setiap perubahan stok memiliki ledger entry.
- Dua transaksi bersamaan tidak menyebabkan saldo stok korup.
- Transfer memiliki sisi keluar dan masuk yang seimbang.
- Stok per warehouse dapat direkonsiliasi dengan ledger.

## Level 5 — POS, Sales Order, Minimum Order & Payment

Bangun domain penjualan dan checkout. Pisahkan draft/cart, sales order, invoice/receipt, payment, dan refund agar status transaksi jelas.

Cakupan:

- Create/update/hold/resume/cancel sales order.
- Checkout dengan validasi harga, diskon, pajak, stok, outlet, dan permission di server.
- Multi-item, variant, modifier, bundle, catatan item, dan harga khusus.
- Cash, bank transfer, QRIS, e-wallet, kartu, split payment, dan payment reference.
- Partial payment/deposit jika diaktifkan.
- Refund, void, retur penjualan, dan pembatalan dengan alasan serta audit trail.
- Idempotency key/client transaction UUID untuk mencegah transaksi ganda.
- Shift kasir, cash opening/closing, cash in/out, dan rekonsiliasi kas.
- Receipt number yang aman dari race condition.
- Held order dan reprint receipt dengan audit log.

### Fitur Minimum Order (wajib)

Implementasikan aturan minimum order untuk penjualan, bukan hanya validasi di frontend.

Cakupan:

- Pengaturan minimum order pada level workspace dan override opsional pada outlet/customer group.
- Jenis batas minimum yang dapat dikonfigurasi:
    - minimum nilai subtotal;
    - minimum total kuantitas item;
    - minimum kuantitas per produk/varian bila diperlukan.
- Tentukan apakah pajak, ongkir, biaya layanan, diskon, dan voucher dihitung atau tidak dalam dasar minimum. Simpan aturan ini sebagai konfigurasi eksplisit.
- Validasi minimum order saat membuat/memperbarui order dan sekali lagi saat checkout.
- Kembalikan error terstruktur berisi nilai minimum, nilai aktual, dan kekurangan yang harus dipenuhi.
- Dukungan pengecualian hanya untuk role/permission tertentu dan wajib tercatat di audit log.
- Minimum order harus dapat dinonaktifkan per workspace/outlet.
- Jangan mengizinkan client memanipulasi subtotal atau melewati validasi melalui endpoint alternatif.

**Acceptance criteria**

- Order di bawah minimum ditolak saat checkout, kecuali ada pengecualian yang sah.
- Aturan workspace dan outlet diterapkan dengan prioritas yang terdokumentasi.
- Split payment tidak mengubah validasi minimum order.
- Request checkout yang dikirim ulang tidak membuat transaksi atau pembayaran ganda.
- Refund tidak menghapus histori order awal.

## Level 6 — Supplier, Purchasing, Purchase Order & Receiving

Bangun manajemen supplier dan siklus pengadaan dari permintaan pembelian sampai barang diterima.

### Supplier Management (wajib)

Cakupan:

- Supplier terikat pada workspace.
- Profil supplier: nama/legal name, kode supplier, kontak, alamat, email, telepon, NPWP/identitas pajak bila diperlukan, catatan, status aktif/nonaktif.
- Kontak supplier lebih dari satu bila diperlukan.
- Informasi pembayaran: termin pembayaran, rekening pembayaran, mata uang, dan batas kredit bila digunakan.
- Supplier dapat memasok banyak produk; satu produk dapat memiliki beberapa supplier.
- Supplier product mapping: kode SKU supplier, nama produk supplier, harga beli terakhir, lead time, minimum order quantity (MOQ), kelipatan order, dan satuan pembelian.
- Riwayat perubahan harga beli dan histori transaksi supplier.
- Supplier returns/retur pembelian dan alasan retur.
- Status supplier: active, inactive, blocked; supplier blocked tidak dapat dipilih untuk PO baru tanpa izin khusus.

### Minimum Order Pembelian / Supplier MOQ (wajib)

Bedakan minimum order penjualan pada Level 5 dengan minimum order pembelian ke supplier di level ini.

Cakupan:

- MOQ per supplier-product, bukan hanya satu angka global.
- Minimum nilai Purchase Order per supplier (minimum order value/MOV) bila supplier menetapkannya.
- Order multiple/kelipatan pembelian, misalnya harus kelipatan 6 pcs atau 1 karton.
- Lead time dan estimasi tanggal kedatangan.
- Aturan MOQ/MOV dapat memiliki masa berlaku dan riwayat perubahan.
- Validasi pada draft dan saat PO dikirim/di-approve.
- Tampilkan kekurangan kuantitas/nilai dengan error yang jelas.
- Override hanya oleh role yang berwenang dan harus mencatat alasan, user, waktu, serta nilai sebelum/sesudah.
- MOQ dapat berbeda untuk tiap produk dari supplier yang sama.

### Purchasing workflow

Cakupan:

- Purchase request/requisition bila dibutuhkan.
- Purchase Order dengan nomor unik, status draft/submitted/approved/ordered/partially_received/received/cancelled.
- Approval berdasarkan nominal dan permission.
- Goods receiving/receiving note; penerimaan parsial dan beberapa kali pengiriman.
- Pemeriksaan selisih jumlah, harga, barang rusak, dan barang kurang.
- Update inventory hanya berdasarkan receiving yang sah, bukan sekadar PO dibuat.
- Supplier invoice, purchase payment, hutang usaha/accounts payable, dan payment status.
- Purchase return dan debit note bila relevan.
- Lampiran dokumen dan audit trail.

**Acceptance criteria**

- Supplier tidak dapat diakses lintas workspace.
- Satu produk dapat dipetakan ke beberapa supplier dengan MOQ masing-masing.
- PO di bawah MOQ/MOV ditolak atau memerlukan override yang tercatat.
- Penerimaan parsial menambah stok sesuai jumlah yang benar-benar diterima.
- PO tidak otomatis menambah stok sebelum receiving.
- Perubahan harga beli tidak mengubah histori PO yang sudah disetujui.
- Test untuk duplicate receiving, partial receiving, supplier blocked, MOQ, MOV, dan order multiple tersedia.

## Level 7 — Customer, CRM, Membership & Loyalty

Cakupan:

- Customer profile, kontak, alamat, segmentasi, dan consent.
- Customer group dan price rules.
- Membership, point ledger, tier, reward, voucher, coupon, dan promo.
- Store credit dan customer balance bila digunakan.
- Customer transaction history dan retur.
- Proteksi data pribadi, masking, retention, dan akses berbasis permission.

**Acceptance criteria**

- Poin dan saldo memiliki ledger; tidak hanya angka yang dapat diedit.
- Redeem point/voucher atomic dan tidak dapat digunakan dua kali.
- Data customer terisolasi tenant dan aksesnya tercatat.

## Level 8 — Finance & Cash Management

Cakupan:

- Income, expense, expense category, dan attachment.
- Cash/bank accounts dan cash transfer.
- Cash flow.
- Accounts payable dan accounts receivable.
- Payment allocation, partial settlement, due date, dan reminder.
- Reconciliation transaksi payment gateway/bank.
- Cashier shift reconciliation.
- Approval untuk transaksi keuangan sesuai batas nominal.

**Acceptance criteria**

- Saldo kas/bank dapat ditelusuri ke transaksi sumber.
- Pembayaran tidak dapat dialokasikan melebihi saldo tagihan.
- Perubahan transaksi keuangan memiliki audit trail.

## Level 9 — Accounting & COGS

Cakupan:

- Chart of Accounts.
- Journal entry dan journal lines.
- General ledger.
- Period closing dan fiscal period.
- Trial balance, balance sheet, profit & loss, dan cash flow statement.
- Mapping transaksi POS, purchasing, inventory, expense, dan payment ke akun.
- COGS dan inventory valuation dengan metode yang dipilih dan terdokumentasi.
- Reversal journal; jangan menghapus jurnal posted secara diam-diam.

**Acceptance criteria**

- Total debit sama dengan total kredit untuk jurnal posted.
- Laporan dapat ditelusuri ke journal dan transaksi sumber.
- Periode yang ditutup terlindungi dari perubahan tanpa prosedur reopening yang diaudit.

## Level 10 — Employee, Attendance, Commission & Approval

Cakupan:

- Employee profile dan relasi user.
- Role/permission operasional.
- Attendance, shift schedule, timesheet, dan leave bila diperlukan.
- Komisi berdasarkan aturan yang dapat dikonfigurasi.
- Approval workflow untuk diskon besar, refund, stock adjustment, purchase order, expense, dan override minimum order.
- Delegation, approval history, rejection reason, dan escalation.

**Acceptance criteria**

- Approval tidak dapat dilakukan oleh pembuat sendiri jika segregation-of-duties mengharuskannya.
- Perubahan status approval atomik dan tercatat.
- Komisi dapat dihitung ulang secara deterministik dari aturan dan transaksi sumber.

## Level 11 — Business-Specific Modules

Aktifkan modul sesuai business type dan feature flags. Jangan memaksakan semua tabel/validasi ke seluruh jenis usaha.

Cakupan:

- Restaurant/F&B: table, floor, reservation, kitchen ticket, kitchen display workflow, QR menu/order, modifier, split bill, service charge, kitchen printer routing.
- Cafe: ukuran, topping, extra, recipe, modifier group.
- Services: service catalog, staff schedule, booking, duration, appointment, deposit, cancellation.
- Manufacturing: BOM/recipe, raw materials, work order, production, waste, yield, finished goods.
- Retail: serial number, warranty, layaway bila dibutuhkan.
- Pharmacy-like/expiry-sensitive inventory: batch, expiry, recall, dan kontrol sesuai regulasi yang berlaku; jangan mengklaim kepatuhan hukum tanpa audit khusus.
- Asset management untuk aset tetap dan depresiasi bila dibutuhkan.

**Acceptance criteria**

- Modul spesifik hanya aktif jika business type/feature flag mengizinkan.
- Data modul tetap tenant-scoped.
- Modul tidak merusak flow POS umum.

## Level 12 — Offline Sync & Fault Tolerance

Bangun sinkronisasi offline-first yang aman terhadap duplikasi dan konflik.

Arsitektur wajib:

- POS client menyimpan transaksi offline di IndexedDB local outbox.
- Saat backend/gateway tersedia, client mengirim batch ke endpoint sync.
- Jika backend utama mati, client tetap menyimpan data lokal dan retry ketika pulih.
- Jika backend/gateway masih hidup tetapi MySQL bermasalah, ingestion gateway dapat menerima event ke RabbitMQ durable queue dan hanya mengakui penerimaan setelah publisher confirm.
- Jika RabbitMQ tidak tersedia, client tetap menyimpan data di IndexedDB.
- Consumer menyimpan ke MySQL dalam transaction dan ACK hanya setelah commit.
- MySQL tetap sumber data utama; RabbitMQ bukan database.

Endpoint:

- `POST /api/v1/sync/push`
- `GET /api/v1/sync/pull`
- `GET /api/v1/sync/status`
- `POST /api/v1/sync/acknowledge`

Cakupan:

- Device registration dan device credentials.
- UUID transaksi dari client, idempotency, inbox/outbox.
- Cursor/version-based pull sync.
- Retry exponential backoff, dead-letter handling, replay aman, dan observability.
- Conflict resolution untuk stok, harga, order, dan perubahan data master.
- Kebijakan transaksi offline saat stok tidak cukup atau dua device menjual stok terakhir.
- Jangan hapus local outbox sebelum server memberi konfirmasi durable acceptance dan hasil sinkronisasi.
- Reconciliation dashboard/API dan status pending/failed/conflict/synced.

**Acceptance criteria**

- Transaksi offline tidak hilang ketika aplikasi ditutup atau jaringan terputus.
- Replay request tidak membuat transaksi ganda.
- ACK queue hanya dilakukan setelah data tersimpan dengan benar.
- Konflik memiliki hasil deterministik dan dapat diaudit.
- Dokumentasikan batas jaminan durability dan skenario kegagalan perangkat.

## Level 13 — API Gateway & Developer Platform

Bangun akses integrasi pihak ketiga tanpa akses langsung ke MySQL.

Cakupan:

- API key management dan hashing secret.
- OAuth 2.0 bila dibutuhkan oleh integrasi.
- Granular scopes, contoh `products:read`, `inventory:read`, `orders:write`.
- Rate limit per key/tenant dan quota.
- API request logs, usage analytics, revoke/rotate key.
- Connected applications.
- Webhook subscriptions, event delivery, retry, backoff, DLQ, HMAC signature, timestamp, event ID, deduplication.
- OpenAPI 3.x dan Swagger UI.
- Pagination, filtering, sorting, bulk limits, consistent error envelope, idempotency.
- API versioning dan deprecation policy.
- Endpoint resource: products, categories, inventory, customers, orders, transactions, payments, suppliers, purchases, outlets, warehouses, employees, expenses, reports.

**Acceptance criteria**

- API key tidak disimpan sebagai plaintext.
- Scope dan tenant isolation diuji pada setiap resource.
- Webhook dapat diverifikasi signature-nya dan aman dari replay/duplikasi.
- API docs sesuai dengan implementasi aktual.

## Level 14 — Reporting, Audit Trail & Export

Cakupan:

- Sales, product, inventory, purchasing, supplier, customer, cashier, employee, outlet, finance, dan accounting reports.
- Filter rentang tanggal, outlet, warehouse, category, supplier, cashier, dan payment method.
- Export CSV/XLSX/PDF melalui background job untuk dataset besar.
- Audit log immutable secara aplikasi untuk aktivitas sensitif.
- Scheduled report dan report permissions.
- Cache laporan dengan invalidation yang jelas.

**Acceptance criteria**

- Angka laporan dapat direkonsiliasi dengan transaksi sumber.
- Export besar tidak memblokir request web.
- User hanya dapat melihat laporan sesuai tenant dan outlet scope.

## Level 15 — SaaS Administration & Subscription

Cakupan:

- Plan, feature entitlements, subscription, billing cycle, invoice, payment status.
- Trial, upgrade, downgrade, cancellation, grace period, suspend/reactivate.
- Tenant provisioning dan onboarding.
- Usage metering: user, outlet, API calls, storage, transaksi bila relevan.
- SaaS admin terpisah dari admin tenant.
- Self-hosted mode tanpa ketergantungan pada SaaS billing.
- Feature limits ditegakkan di backend.

**Acceptance criteria**

- Tenant tidak dapat mengakses fitur di luar entitlement.
- Perubahan plan tidak menghapus data tenant.
- Self-hosted deployment tetap dapat beroperasi tanpa layanan billing SaaS.

## Level 16 — Production Hardening, Security & Observability

Cakupan:

- Security review: authentication, authorization, IDOR, injection, mass assignment, SSRF, file upload, secrets, CORS, CSRF sesuai konteks, rate limiting.
- Input validation dan output sanitization.
- Queue durability, publisher confirms, consumer prefetch/QoS, retry, DLQ, poison message handling.
- Structured logging, metrics, tracing, health/readiness checks.
- Backup dan restore test untuk MySQL serta data penting lainnya.
- Database index/query optimization, N+1 review, pagination.
- Retention policy dan privacy controls.
- Deployment configuration, secret management, migration strategy, rollback.
- Load/concurrency tests untuk checkout, stock deduction, payment, dan sync.
- Disaster recovery runbook.

**Acceptance criteria**

- Tidak ada critical/high security issue yang belum ditangani atau diterima secara eksplisit.
- Backup berhasil direstore dalam lingkungan uji.
- Queue failure dan database outage memiliki prosedur recovery.
- Load test dan concurrency test memiliki hasil yang terdokumentasi.

## Level 17 — Final Integration & Release Gate

Lakukan integrasi end-to-end seluruh modul.

Skenario minimum:

1. Buat workspace, outlet, warehouse, user, role, dan permission.
2. Buat produk/varian dan harga.
3. Buat supplier serta supplier-product mapping dengan MOQ/MOV.
4. Buat PO, uji minimum order, approval, receiving parsial, dan update stok.
5. Buat sales order, uji minimum order penjualan, checkout, split payment, dan receipt.
6. Uji refund/retur dan jurnal/ledger terkait.
7. Uji cash shift, expense, payable/receivable, dan laporan.
8. Uji offline checkout, sync retry, duplicate replay, dan conflict resolution.
9. Uji API key/scopes dan webhook pihak ketiga.
10. Uji isolasi tenant, outlet, dan role pada seluruh endpoint.
11. Jalankan migration dari database kosong dan upgrade dari versi sebelumnya.
12. Jalankan seluruh automated test dan dokumentasikan hasil.

**Acceptance criteria final**

- Semua endpoint terdokumentasi dan memiliki test.
- Tidak ada data lintas tenant yang bocor.
- Minimum order penjualan dan MOQ/MOV supplier bekerja sesuai konfigurasi.
- Receiving dan sales transaction memperbarui inventory secara konsisten.
- Idempotency, queue retry, dan offline sync teruji.
- Deployment fresh install dan upgrade berhasil.
- README, `.env.example`, OpenAPI, dan runbook diperbarui.
- Buat release checklist dan daftar known limitations.

---

## Aturan eksekusi per level

Gunakan instruksi ini setiap kali memulai level:

> Baca `backend.md` secara keseluruhan dan periksa status repository saat ini. Kerjakan **hanya Level N**. Sebelum coding, jelaskan rencana perubahan dan file yang akan disentuh. Implementasikan sesuai arsitektur dan konvensi yang sudah ada. Jangan mengerjakan level lain, jangan menghapus fitur yang sudah berjalan, dan jangan membuat asumsi yang mengubah aturan bisnis tanpa menyatakannya. Tambahkan migration, validation, authorization, tests, API documentation, serta update konfigurasi yang diperlukan. Setelah selesai, jalankan test dan laporkan: ringkasan, file berubah, endpoint/schema baru, hasil test, risiko, dan acceptance criteria yang lulus/gagal. Berhenti dan tunggu instruksi sebelum melanjutkan ke level berikutnya.

## Catatan desain penting

- **Minimum order penjualan** (Level 5) adalah aturan jumlah/nilai minimal yang harus dipenuhi customer saat membuat order.
- **Minimum order supplier** (Level 6) adalah MOQ per produk-supplier dan/atau minimum nilai PO (MOV) yang ditetapkan supplier.
- Kedua aturan tersebut berbeda dan tidak boleh digabung menjadi satu validasi generik.
- Supplier wajib menjadi entitas/domain tersendiri dan terhubung dengan purchase order, receiving, purchase invoice, payment, retur, serta histori harga beli.
- Nama field, enum status, dan struktur tabel final harus mengikuti audit repository dan konvensi yang ada; jangan membuat duplikasi tabel jika entitas sejenis sudah tersedia.

---

# Lampiran A — Spesifikasi Implementasi Rinci (Wajib Dibaca)

> Lampiran ini **melengkapi, bukan menggantikan** Level 0–17 di atas. Seluruh isi dokumen utama tetap berlaku. Jika terdapat detail yang belum disebut di bagian utama, gunakan lampiran ini sebagai checklist tambahan. Jangan menghapus atau melewati requirement hanya karena repository saat ini belum memiliki struktur pendukungnya.

## A.1 Standar hasil untuk setiap modul

Untuk setiap modul dan submodul, AI coding agent wajib memeriksa dan mengimplementasikan bagian yang relevan berikut. Jangan membuat komponen yang tidak diperlukan; jelaskan alasan jika suatu komponen memang tidak relevan.

1. **Domain dan aturan bisnis**
    - Definisi entitas, lifecycle, status, transisi status yang diizinkan, invariant, batasan, dan aturan pembatalan.
    - Aktor yang boleh melakukan setiap tindakan.
    - Relasi ke workspace, outlet, warehouse, user, device, dan transaksi sumber.
    - Kebijakan soft delete, archive, restore, dan retention.
    - Definisi sumber kebenaran untuk setiap nilai saldo, status, dan total.

2. **Database**
    - Migration up/down yang aman dan dapat dijalankan berulang sesuai praktik Laravel.
    - Primary key, foreign key, unique constraint, check constraint bila didukung, index, composite index, dan nullable/default yang tepat.
    - `workspace_id` pada seluruh tabel bisnis yang memerlukannya; jangan hanya mengandalkan relasi tidak langsung untuk keamanan.
    - Timestamp, actor/user ID, status, version/lock field bila dibutuhkan.
    - Decimal precision dan unit pengukuran yang eksplisit.
    - Strategi data historis/snapshot agar perubahan master tidak mengubah transaksi lama.
    - Foreign key dan delete behavior yang tidak menyebabkan kehilangan histori keuangan/stok.
    - Data sensitif dienkripsi atau dimasking sesuai kebutuhan.

3. **Model dan relasi**
    - Relasi Eloquent, casts, guarded/fillable yang aman, scopes, dan helper domain.
    - Jangan memasukkan business logic kompleks ke controller atau model yang membuat perilaku sulit diuji.
    - Hindari mass assignment dari input client untuk kolom sensitif.
    - Jangan memakai global scope sebagai satu-satunya lapisan keamanan tenant; validasi authorization tetap wajib.

4. **API**
    - REST endpoint konsisten di `/api/v1`.
    - HTTP method dan status code yang benar.
    - Form Request, validasi nested payload, pagination, filtering, sorting, search, dan batas maksimum page size.
    - API Resource/response DTO; jangan mengembalikan model mentah atau kolom internal.
    - Error envelope konsisten: machine-readable code, message, field errors, trace/request ID.
    - Idempotency untuk operasi create/payment/receiving/refund/sync yang dapat diulang.
    - Authorization per endpoint dan per object.
    - OpenAPI schema, contoh request/response, status code, permission/scope, dan error.
    - Jangan mengungkap data internal melalui error SQL, stack trace, atau exception.

5. **Business services**
    - Gunakan service/action/use case yang punya satu tanggung jawab jelas.
    - Validasi ulang semua nilai yang menentukan uang, stok, diskon, pajak, minimum order, supplier MOQ/MOV, dan status.
    - Gunakan DB transaction untuk perubahan lintas tabel.
    - Gunakan row lock/optimistic concurrency untuk saldo dan resource yang rawan race condition.
    - Pisahkan kalkulasi murni dari efek samping eksternal.
    - Simpan snapshot harga, pajak, nama produk, satuan, alamat, dan data lain yang harus tetap historis pada dokumen transaksi.

6. **Events, queues, dan integrasi**
    - Event domain hanya diterbitkan setelah commit atau melalui transactional outbox.
    - Pesan harus memiliki event ID, aggregate ID, tenant ID, schema version, occurred_at, dan correlation ID.
    - Consumer harus idempotent, punya retry terukur, poison-message handling, DLQ, dan observability.
    - Tentukan ACK/NACK/requeue secara eksplisit; jangan ACK pesan invalid lalu menghilangkan jejak.
    - Jangan menahan DB transaction terbuka ketika memanggil layanan eksternal.
    - External API harus punya timeout, retry policy, circuit breaker bila sesuai, dan penanganan kegagalan.

7. **Security dan privacy**
    - Tenant isolation, object-level authorization, outlet/warehouse scoping.
    - Validasi file upload: ukuran, MIME, ekstensi, storage privat, signed URL, dan antivirus scanning bila tersedia.
    - Rate limiting, brute-force protection, secret rotation, token revocation.
    - Audit log untuk perubahan sensitif.
    - Redaksi PII/secret pada log dan error.
    - Proteksi SSRF pada URL eksternal/webhook, allow/deny policy, DNS rebinding consideration, dan blok akses metadata/internal network.
    - Jangan menyimpan password, API secret, webhook secret, atau token mentah.

8. **Testing**
    - Unit test untuk kalkulasi dan policy.
    - Feature/API test untuk endpoint.
    - Integration test untuk DB, queue, cache, dan payment adapter.
    - Tenant isolation test lintas workspace.
    - Authorization test per role/scope.
    - Negative test, boundary test, race/concurrency test, idempotency/replay test.
    - Test migration dari database kosong dan upgrade dari skema sebelumnya.
    - Test untuk timezone, pembulatan uang, desimal kuantitas, dan tanggal jatuh tempo.
    - Jangan menghapus test lama untuk membuat suite hijau.

9. **Operasional dan dokumentasi**
    - `.env.example`, config, Docker Compose/service dependency, health check, queue worker/scheduler.
    - Logging, metrics, alert threshold, tracing/correlation ID.
    - Runbook untuk retry, DLQ replay, restore, dan rekonsiliasi.
    - Update README, OpenAPI, changelog, dan diagram bila perubahan arsitektur signifikan.
    - Catat keputusan arsitektur (ADR) untuk keputusan yang sulit dibalik.

## A.2 Standar uang, pajak, kuantitas, dan waktu

- Gunakan `DECIMAL` dengan precision/scale yang dipilih berdasarkan mata uang dan kebutuhan kuantitas; jangan `FLOAT`/`DOUBLE` untuk uang.
- Tentukan rounding mode dan kapan pembulatan dilakukan: per item, per pajak, atau total dokumen. Aturan harus konsisten dan diuji.
- Simpan currency code ISO 4217 bila multi-currency diaktifkan. Jangan mengasumsikan semua mata uang memiliki dua angka desimal.
- Simpan nilai nominal dan currency pada transaksi; perubahan konfigurasi mata uang tidak boleh mengubah histori.
- Kuantitas stok dapat membutuhkan pecahan untuk berat/volume; validasi precision per unit.
- Simpan waktu secara konsisten (umumnya UTC di database) dan tampilkan sesuai timezone outlet/workspace.
- Rentang laporan harus memakai batas waktu yang eksplisit dan benar untuk timezone setempat.
- Pajak harus memiliki effective date, inclusive/exclusive setting, tax category, exemption, dan snapshot nilai/rate pada transaksi.
- Diskon harus memiliki tipe fixed/percentage, basis perhitungan, batas maksimum, kombinasi promo, approval, dan snapshot.

## A.3 Kontrak API dan pola response

Terapkan kontrak konsisten. Contoh struktur konseptual (sesuaikan standar repository, jangan menggandakan envelope yang sudah ada):

```json
{
    "data": {},
    "meta": {
        "request_id": "uuid",
        "timestamp": "ISO-8601"
    }
}
```

Error konseptual:

```json
{
    "error": {
        "code": "MINIMUM_ORDER_NOT_MET",
        "message": "Minimum order belum terpenuhi.",
        "details": {
            "minimum": "100000.00",
            "actual": "75000.00",
            "shortfall": "25000.00"
        },
        "request_id": "uuid"
    }
}
```

Ketentuan:

- Jangan memaksakan contoh di atas jika repository sudah memiliki response contract yang konsisten; pertahankan kontrak dan dokumentasikan.
- Gunakan `201` untuk resource baru, `200` untuk sukses, `202` hanya jika proses benar-benar diterima untuk diproses async, `204` untuk sukses tanpa body.
- Gunakan `400/401/403/404/409/422/429/500/503` sesuai kondisi.
- `404` dapat dipakai untuk resource lintas tenant agar keberadaan data tidak bocor.
- `409` untuk konflik state/idempotency/concurrency; `422` untuk validasi bisnis.
- Semua list endpoint memiliki pagination; batasi page size dan hindari query tidak terbatas.
- Search OR condition harus dikelompokkan agar filter tenant/category/outlet tidak terlewati.
- Filter dan sort hanya boleh menggunakan kolom yang di-allowlist.

---

# Lampiran B — Checklist Rinci per Level

## B.0 Level 0 — Audit repository

Audit file aktual, bukan hanya README. Cari:

- Semua route API/web, middleware, controller, request, resource, policy, model, migration, seeder, factory, service, action, repository, event, listener, notification, job, command, scheduler, queue consumer/publisher.
- Semua tabel dan foreign key; identifikasi tabel tanpa tenant key.
- Semua query yang mengambil/mengubah data tanpa tenant/outlet scope.
- Semua endpoint mutasi yang tidak memiliki authentication/authorization.
- Semua penggunaan `DB::table`, raw SQL, mass assignment, file upload, URL fetch, shell/process, dan serialization.
- Semua transaksi uang/stok yang tidak menggunakan DB transaction atau lock.
- Semua event eksternal yang dipublish sebelum commit.
- Semua queue yang tidak durable, publisher confirm yang tidak ditunggu, consumer ACK yang terlalu dini, retry loop tanpa batas, dan DLQ yang tidak dapat dioperasikan.
- Semua operasi create yang tidak idempotent.
- Semua endpoint list yang tidak paginate atau punya OR filter yang tidak dikelompokkan.
- N+1, missing indexes, query lambat, dan data loading berlebihan.
- Konflik dokumentasi dengan konfigurasi Docker dan `.env`.
- Test yang flaky, skipped, atau tidak mencakup negative path.

Hasil audit wajib berupa matriks: area, bukti file/line, status, risiko, prioritas, dependency, rekomendasi, dan test yang dibutuhkan. Jangan mengklaim sebuah fitur tidak ada sebelum menelusuri seluruh implementasi yang relevan.

## B.1 Level 1 — Authentication, authorization, tenancy

Rinci:

- Registration, login, logout, logout all sessions, refresh/renew bila mekanisme mendukung, forgot/reset password, email verification, password policy, session/token expiry.
- Account status: active, invited, suspended, deleted; blokir akses akun nonaktif.
- Workspace create, update, archive, switch active workspace, membership invitation, accept/reject invitation, revoke invitation, member removal, leave workspace, ownership transfer.
- Cegah workspace tanpa owner aktif.
- Role dapat berupa system role dan custom role; permission berbasis resource/action.
- Role assignment memiliki scope workspace/outlet bila diperlukan.
- Permission seperti `products.view/create/update/delete`, `inventory.adjust/transfer`, `orders.checkout/refund`, `purchases.approve/receive`, `finance.view/manage`, `reports.export`, `settings.manage`, `minimum_order.override`, `supplier_moq.override`.
- Pisahkan authentication, authorization, tenant resolution, dan feature entitlement.
- Cegah IDOR pada nested route dan relasi.
- Audit login sukses/gagal, logout, reset password, invitation, role changes, token/API key changes.
- Rate limit per IP/account/token; jangan membocorkan apakah email terdaftar.
- Test user multi-workspace, revoked membership, suspended account, role downgrade, dan token revoked.

## B.2 Level 2 — Business, outlet, warehouse, register, device

Rinci:

- Business profile: legal/trading name, business code, business type, logo, address, phone/email, tax identity, currency, timezone, locale, fiscal year, default receipt settings.
- Outlet: code unik per workspace, nama, alamat, kontak, timezone override, status, operating hours, tax configuration, receipt prefix.
- Warehouse: code, outlet parent, warehouse type, address, manager, status, allowed operations.
- Dukungan warehouse pusat yang memasok beberapa outlet bila dibutuhkan.
- Register/terminal: code, outlet, assigned cashier, device fingerprint, status, last seen, software version.
- Device registration, revoke device, device trust, device-specific token, last sync cursor.
- User default outlet/register; validasi tidak boleh mengalahkan permission.
- Archive outlet/warehouse hanya jika tidak ada transaksi aktif yang membutuhkan referensi; jangan cascade-delete histori.
- Test akses antaroutlet dan antarwarehouse.

## B.3 Level 3 — Product catalog, unit, price, tax

Rinci:

- Product type: stockable, non-stock/service, bundle/composite, variant parent.
- Category hierarchy, brand, tags, product attributes, media.
- SKU dan barcode per produk/varian; dukung lebih dari satu barcode bila diperlukan.
- Variant matrix dan variant-specific SKU, barcode, cost, selling price, weight, dimensions, status.
- Unit of measure: base unit, purchase unit, sales unit, conversion factor, rounding precision.
- Konversi harus tervalidasi agar tidak ada cycle/ambiguous conversion.
- Product modifier groups: required/optional, min/max selections, option price, availability.
- Bundle: fixed/dynamic component, quantity, stock deduction policy.
- Price list: default, wholesale, customer group, outlet-specific, effective start/end, priority.
- Price history immutable; snapshot item price pada order.
- Cost price dan selling price dipisahkan; akses cost dibatasi.
- Tax classes, tax inclusive/exclusive, exemption, effective date.
- Import/export produk dengan preview, validation report, batch limit, dan rollback strategy.
- Archive product tidak menghapus transaksi historis.
- Test duplicate SKU/barcode, variant mapping, unit conversion, price effective date, dan tax rounding.

## B.4 Level 4 — Inventory

Rinci:

- Stock ledger append-only; setiap movement memiliki source type/id, reference, actor, warehouse, product/variant, unit, quantity in/out, cost snapshot, occurred_at.
- Stock balance sebagai projection/cache yang dapat direbuild dari ledger.
- Movement type: purchase receive, sale, return, adjustment, transfer out/in, production consume/produce, damage, expired, opening balance, reservation/release.
- Stock reservation memiliki expiry dan release process.
- Stock opname: draft, counting, recount, approval, posted; simpan expected vs counted vs variance.
- Transfer: draft, approved, shipped, in transit, partially received, received, cancelled; jangan membuat stok tersedia di tujuan sebelum receiving jika kebijakan transit digunakan.
- Batch/lot: batch number, supplier, received date, expiry date, cost, quantity, status/quarantine.
- Serial number: unique per unit, status, warranty reference.
- FEFO/FIFO picking policy sesuai jenis barang.
- Reorder point, safety stock, reorder quantity, supplier lead time, low-stock alerts.
- Negative stock policy per workspace/outlet/product.
- Inventory valuation: weighted average/FIFO sesuai keputusan; dokumentasikan efek retur, transfer, adjustment.
- Concurrent deduction harus lock baris saldo atau memakai mekanisme concurrency yang benar.
- Rekonsiliasi ledger vs balance dan job perbaikan yang aman.
- Test overselling race, transfer partial, duplicate movement, reservation expiry, batch expiry, negative stock, dan valuation.

## B.5 Level 5 — POS, minimum order, payments

Rinci sales:

- Sales order lifecycle: draft, held, pending_payment, partially_paid, paid, fulfilled/completed, cancelled, refunded/partially_refunded.
- Simpan customer, cashier, outlet, register, warehouse, channel, device, timestamps, note, source, reference.
- Item snapshot: product name/SKU/barcode/variant, unit, qty, unit price, cost snapshot bila relevan, discount, tax, modifier, line total.
- Server menghitung ulang subtotal, line discount, order discount, tax, service charge, shipping, rounding, grand total, paid, due, change.
- Discount rules: fixed/percentage, per-item/order, coupon, customer group, schedule, usage limit, stacking, max discount, approval.
- Cart hold/resume, quote, draft, order expiration, cancellation reason.
- Return/refund per item atau sebagian; refer ke item transaksi asal dan jangan melebihi qty/amount refundable.
- Receipt numbering concurrency-safe; reprint log; receipt snapshot.
- Cash drawer movement: opening float, cash in/out, expected cash, counted cash, variance, closing.
- Shift hanya dapat ditutup dengan aturan outstanding transaction yang jelas.
- Payment adapter/interface agar provider dapat diganti; jangan hardcode satu provider.
- Payment state: initiated, pending, authorized, captured/paid, failed, expired, cancelled, partially_refunded, refunded.
- Webhook payment signature validation, idempotency, replay protection, reconciliation.
- Split payment dan partial payment harus mengalokasikan amount ke payment method/reference dengan total konsisten.
- Jangan menandai order paid hanya karena client mengirim status paid.
- Payment timeout dan late callback harus ditangani secara deterministik.

Rinci minimum order penjualan:

- Minimum order dapat diatur per workspace, outlet, channel penjualan, customer group, dan periode efektif sesuai prioritas konfigurasi yang didokumentasikan.
- Jenis rule: minimum subtotal, minimum total item quantity, minimum distinct item count bila dibutuhkan, minimum per product/variant, serta kombinasi rule bila diaktifkan.
- Definisikan quantity basis: unit dasar atau unit penjualan; konversi harus konsisten.
- Definisikan subtotal basis: sebelum/atau sesudah diskon; pajak/ongkir/service charge dikecualikan atau dimasukkan secara eksplisit.
- Rule dapat memiliki start/end time, hari aktif, channel, customer eligibility, dan currency.
- Validasi dilakukan saat add/update item sebagai feedback awal dan wajib diulang di server saat checkout.
- Perubahan cart, harga, promo, customer, outlet, atau channel harus memicu kalkulasi ulang.
- Minimum order tidak boleh dilewati dengan split payment, multiple endpoint, offline sync, API integration, atau manipulasi request.
- Override memerlukan permission spesifik, alasan wajib, approver jika kebijakan meminta, dan audit before/after.
- Response error berisi rule ID/type, minimum, actual, shortfall, currency/unit, dan pesan yang dapat ditampilkan.
- Catat rule snapshot pada order agar histori tetap konsisten ketika konfigurasi berubah.
- Definisikan perilaku untuk retur, refund, pembatalan, dan order yang sudah memenuhi minimum tetapi kemudian item dihapus.
- Test semua prioritas konfigurasi, boundary tepat minimum, satu unit di bawah, diskon, pajak, voucher, customer group, outlet override, permission override, dan replay.

## B.6 Level 6 — Supplier dan procurement

Rinci supplier master:

- Supplier code unik per workspace, legal name, display name, supplier type, status, kategori, tags.
- Kontak utama dan banyak kontak tambahan dengan jabatan, email, telepon.
- Alamat billing dan shipping; alamat pickup bila relevan.
- Identitas pajak/NPWP opsional sesuai kebutuhan dan aturan wilayah; batasi akses data sensitif.
- Currency, payment terms, credit limit, preferred payment method, bank account detail dengan masking/encryption.
- Supplier rating/performance: on-time delivery, defect rate, price history; metrik dihitung dari data transaksi.
- Attachment: kontrak, quotation, tax document, sertifikat; file privat dan audit akses.
- Duplicate detection berdasarkan kode, legal name, email, tax identity tanpa menggabungkan otomatis.
- Supplier status active/inactive/blocked; alasan block, tanggal berlaku, actor.
- Supplier archive tidak menghapus PO, invoice, pembayaran, atau retur terdahulu.

Rinci supplier-product catalog:

- Many-to-many supplier-product/variant.
- Supplier SKU/name, purchase unit, conversion to base unit, last purchase price, current quoted price, currency, effective date, lead time, MOQ, order multiple, preferred supplier, minimum value rule.
- Harga beli bertingkat berdasarkan quantity/date bila diperlukan.
- Histori quotation dan perubahan terms.
- Validasi produk yang dinonaktifkan atau supplier blocked.
- Perubahan supplier mapping tidak mengubah PO lama.

Rinci MOQ/MOV:

- MOQ adalah kuantitas minimum untuk kombinasi supplier-product/variant dan purchase unit.
- MOV adalah nilai minimum seluruh PO atau nilai minimum per currency yang ditetapkan supplier.
- Order multiple adalah kelipatan kuantitas yang harus dipenuhi setelah MOQ.
- Aturan dapat berbeda per produk, supplier, outlet/warehouse tujuan, currency, dan periode efektif jika bisnis memerlukannya.
- Jika supplier menetapkan MOQ per line, validasi tiap line; jika MOQ per supplier order, validasi total sesuai kontrak supplier. Jangan mengasumsikan keduanya sama.
- Perhitungan MOV harus menetapkan basis harga: sebelum/ sesudah diskon, pajak, freight, dan biaya lain.
- Multi-currency: jangan membandingkan MOV lintas mata uang tanpa exchange rate dan timestamp yang jelas.
- Draft PO boleh disimpan tidak lengkap jika kebijakan mengizinkan, tetapi tidak boleh submit/approve/send jika rule belum terpenuhi.
- Override harus permission-gated, alasan wajib, optional approval, audit trail, dan snapshot rule yang di-override.
- Test MOQ per line, MOQ per supplier order, MOV, order multiple, unit conversion, effective date, supplier blocked, currency mismatch, override, dan concurrency.

Rinci procurement lifecycle:

- Purchase requisition: requester, requested items, needed-by date, destination warehouse, justification, budget/cost center.
- RFQ/quotation comparison bila digunakan: supplier quote, price, lead time, validity, terms, attachments.
- Purchase order: unique number, supplier snapshot, ship-to/bill-to, currency, exchange rate, line snapshots, subtotal, tax, discount, freight, total, expected delivery.
- PO status transition dengan guard: draft → submitted → approved → sent/ordered → partially_received → received/closed; cancel/reopen dengan permission dan alasan.
- Approval matrix berdasarkan nominal, outlet, category, budget, atau risk.
- Partial delivery dan multiple receiving.
- Goods receipt: received qty, accepted qty, rejected/damaged qty, batch/serial, expiry, warehouse/bin, evidence/attachment.
- Over-receipt tolerance dan under-receipt handling harus configurable.
- Receiving idempotent dan tidak boleh menaikkan stok dua kali.
- Quality inspection/quarantine untuk barang yang perlu diperiksa.
- Supplier invoice matching ke PO dan goods receipt (2-way/3-way matching bila diaktifkan).
- Accounts payable dibuat dari invoice yang valid, bukan sekadar PO.
- Purchase payment mendukung partial payment, due date, payment reference, allocation, reconciliation.
- Purchase return mengacu ke receiving/invoice asal, mengurangi stok yang benar, dan membuat debit/credit adjustment yang sesuai.
- Backorder dan PO closure untuk sisa yang tidak akan dikirim.
- Test seluruh transisi status, partial receipt, over-receipt, duplicate receipt, price variance, invoice mismatch, partial payment, return, dan cancellation.

## B.7 Level 7 — Customer dan loyalty

Rinci:

- Customer code, name, contact, email, phone, addresses, date of birth bila relevan dan sah, tags, notes, status.
- Guest customer dan walk-in policy.
- Duplicate detection/merge dengan audit dan preservasi transaksi.
- Consent untuk marketing dan komunikasi; preference channel.
- Customer group, pricing, credit terms, spending limit.
- Loyalty points ledger: earn, redeem, expire, adjust, reverse.
- Tier qualification, effective period, downgrade/upgrade rules.
- Voucher/coupon: code, validity, usage limit, customer eligibility, minimum spend, product/category scope, stacking.
- Store credit/gift card ledger dan redemption atomic.
- Customer deletion/anonymization sesuai retention/legal needs tanpa menghapus financial record yang wajib disimpan.
- Test point race condition, coupon reuse, expiry timezone, merge, dan access control.

## B.8 Level 8 — Finance dan cash management

Rinci:

- Cash/bank account, account type, currency, opening balance, account ownership, outlet scope.
- Income/expense categories, recurring expenses, attachments, tax treatment.
- Cash transfer antar akun dengan debit/credit counterpart.
- AP/AR invoice, due date, installment, partial settlement, credit note/debit note.
- Payment allocation many-to-many jika satu pembayaran membayar beberapa invoice.
- Overpayment, advance payment, supplier deposit, customer deposit.
- Bank statement import dan reconciliation dengan matching rules serta manual review.
- Cash shift: opening float, cash sales, cash refunds, cash in/out, expected balance, counted balance, variance, approval.
- Jangan mengubah saldo akun langsung tanpa ledger transaction.
- Approval threshold dan segregation of duties.
- Test allocation, overpayment, partial settlement, currency, duplicate bank import, cash variance.

## B.9 Level 9 — Accounting

Rinci:

- Chart of Accounts bertingkat, account code, type, normal balance, active/locked.
- Fiscal year, accounting period, open/closed/locked state.
- Journal header dan lines, source reference, posted_by, posted_at.
- Draft journal dapat diedit; posted journal tidak boleh dihapus/diubah langsung.
- Debit/credit balance, account validation, period validation.
- Auto-journal mapping untuk sales, tax, payment fee, inventory, COGS, purchase, expense, refund, supplier return.
- Reversal journal dengan link ke jurnal asal.
- Trial balance, general ledger, P&L, balance sheet, cash flow.
- Multi-outlet consolidation bila dibutuhkan.
- Closing checklist dan reopening approval.
- Test balanced journal, closed period, reversal, mapping, report reconciliation.

## B.10 Level 10 — Employee, attendance, commission, approvals

Rinci:

- Employee code, profile, contact, employment status, hire/end date, outlet assignment.
- User account optional; employee record tidak otomatis memberi login.
- Attendance clock-in/out, break, late, overtime, correction request, approval.
- Shift schedule, roster, leave/absence bila diperlukan.
- Commission plan: basis gross/net sales, eligible products, returns, targets, tiers, period.
- Commission snapshot dan recalculation policy.
- Approval engine: request type, approver rules, thresholds, sequential/parallel approval, delegation, expiry, escalation.
- Maker-checker; pembuat tidak boleh approve tindakan sendiri jika policy melarang.
- Approval harus mengunci data penting atau memeriksa version agar tidak menyetujui dokumen yang sudah berubah.
- Test delegation, approver unavailable, concurrent approval, expired request, self-approval, commission reversal.

## B.11 Level 11 — Modul jenis usaha

F&B/restaurant:

- Floor/table management, table status, merge/split table, reservation, seating.
- Order course, kitchen station, ticket routing, kitchen status, void item dengan alasan.
- KDS queue, preparation time, ready/served, bump/reopen.
- QR menu/order dengan token aman, expiry, rate limit, dan kontrol outlet/table.
- Split bill per item/per seat, service charge, tip, tax.
- Printer routing per station dan retry print job.

Cafe:

- Size, temperature, sugar/ice level, add-ons, modifier groups, required selection.
- Recipe/BOM bahan per menu, stock deduction per modifier, recipe version snapshot.
- Availability menu berdasarkan stok bahan.

Services:

- Service catalog, duration, buffer time, staff skill, schedule, capacity.
- Appointment booking, reschedule, cancellation policy, deposit, no-show.
- Resource/room/equipment booking dan conflict prevention.

Manufacturing:

- BOM version, raw material, routing/work center, work order.
- Material reservation/issue, actual consumption, finished goods receipt.
- Yield, scrap, waste, by-product, production cost.
- Partial production dan rework.

Retail:

- Serial/IMEI, warranty, layaway/deposit, exchange, gift receipt bila dibutuhkan.

Expiry-sensitive:

- Batch/lot traceability, FEFO, quarantine, recall, expiry alert.
- Kebijakan legal harus diverifikasi untuk yurisdiksi dan kategori produk; jangan klaim compliance otomatis.

Asset:

- Asset register, acquisition, location, custodian, depreciation method, useful life, disposal, maintenance.

## B.12 Level 12 — Offline sync dan resilience

Rinci protokol:

- Setiap device punya device ID, credential, registered user, workspace, outlet, register, last_seen, app version.
- Client menghasilkan UUID unik untuk setiap command/transaction dan menyimpan payload, schema version, created_at, local sequence.
- Local outbox harus durable di IndexedDB; jangan mengandalkan memory/localStorage untuk transaksi.
- Push batch memiliki batch ID, per-item result, accepted/rejected/conflict status, retryable flag.
- Server menyimpan inbox/idempotency record dengan unique key (tenant, device, command ID).
- Pull menggunakan cursor/version dan tombstone untuk data yang dihapus/diarsipkan.
- Sync cursor hanya maju setelah data berhasil diproses.
- Konflik memiliki strategi per domain: immutable sales transaction, stock policy, master data versioning, last-write-wins hanya untuk field yang memang aman.
- Device revoke harus mencegah push berikutnya tetapi tidak menghapus data lokal yang belum tersinkron.
- Schema migration untuk payload offline lama.
- Clock skew tidak boleh menentukan urutan final transaksi secara tunggal; gunakan server sequence/received timestamp dan ID.
- Retry exponential backoff dengan jitter, max attempts policy, DLQ, manual replay.
- API backend mati berarti client menyimpan data lokal; jangan menulis seolah Laravel dapat menerima pesan ketika Laravel mati.
- RabbitMQ hanya dapat menjadi buffer jika komponen ingestion independen masih hidup dan publisher confirm berhasil.
- Jika MySQL down, consumer tidak ACK sebelum commit DB.
- Rekonsiliasi transaksi pending/failed/conflict dan operator action.
- Test airplane mode, app restart, browser crash recovery, duplicate batch, out-of-order events, schema version mismatch, backend outage, DB outage, broker outage, device revoke.

## B.13 Level 13 — API gateway, keys, OAuth, webhooks

Rinci:

- API client/app registration, owner, name, description, redirect URI allowlist, environment (test/live), status.
- API key secret ditampilkan sekali, disimpan hash, prefix untuk identifikasi, rotate/revoke, last_used_at.
- Scope granular per resource/action dan optional outlet restrictions.
- OAuth authorization code + PKCE bila digunakan; state validation, redirect URI exact match, token expiry/revocation.
- Per-key, per-tenant, per-IP rate limit dan quota; response headers untuk rate limit.
- API usage metering dan audit.
- Webhook event subscription, endpoint validation, secret rotation, delivery attempt, response status, latency.
- HMAC signature atas raw body, timestamp tolerance, event ID, replay prevention.
- Retry schedule dengan exponential backoff, max attempts, DLQ dan manual redelivery.
- Webhook payload versioning dan data minimization.
- Bulk API async job dengan max records, partial result, idempotency.
- API pagination cursor/offset yang konsisten; filter/sort allowlist.
- Test revoked key, scope denial, tenant leakage, signature mismatch, replay, endpoint timeout, retry, duplicate event.

## B.14 Level 14 — Reports, exports, audit

Rinci:

- Laporan sales per hari/bulan, outlet, cashier, product, category, payment method, customer.
- Inventory on hand, movement, valuation, low stock, expiry, stock opname variance.
- Purchasing per supplier, PO status, lead time, price variance, receiving variance, outstanding AP.
- Customer growth, retention, loyalty liability.
- Finance income/expense, cash flow, AP/AR aging, bank reconciliation.
- Accounting ledger, trial balance, P&L, balance sheet.
- Report timezone, currency, filters, permission, tenant/outlet scope.
- Export job status, file expiry, private download URL, cleanup policy.
- Audit log actor, action, resource, before/after diff (redact secrets), IP/device, request ID, timestamp.
- Audit records tidak dapat diedit oleh user biasa.
- Test report totals against source ledgers; test export permission and cross-tenant.

## B.15 Level 15 — SaaS dan self-hosted

Rinci:

- SaaS control plane terpisah dari tenant data plane.
- Plan/price/feature entitlement, trial, subscription state machine.
- Billing invoice, payment attempt, webhook, retry, dunning, grace period.
- Usage counters yang idempotent dan dapat direkonsiliasi.
- Limit enforcement untuk users/outlets/devices/API calls/storage/modules.
- Tenant provisioning, suspend/reactivate, export, deletion request.
- Self-hosted license/config mode yang tidak mematikan core POS jika SaaS control plane tidak tersedia.
- Tenant data export dan backup policy.
- Admin platform tidak otomatis punya akses isi data bisnis tenant; break-glass access harus terbatas dan diaudit.
- Test plan changes, failed billing, grace period, self-hosted disconnected mode.

## B.16 Level 16 — Production readiness

Rinci:

- Threat model dan security checklist.
- Dependency vulnerability scan, secret scan, static analysis.
- DB indexes, explain plans, N+1, slow query log.
- Cache invalidation dan stampede protection.
- Queue depth, consumer lag, retry/DLQ metrics.
- Health endpoints: liveness, readiness, dependency status tanpa membocorkan secret.
- Structured logs dengan request/correlation ID dan redaction.
- Metrics untuk checkout latency, failed payment, sync backlog, stock conflict.
- Backup encryption, retention, offsite copy, restore drills, RPO/RTO.
- Deployment rolling/maintenance strategy, migration compatibility, rollback.
- Load test dan race test realistis.
- Disaster recovery runbook, incident response, operator permissions.
- Test broker down, DB down, Redis down, provider timeout, disk full, worker crash.

## B.17 Level 17 — Release integration

Tambahkan skenario end-to-end:

- Multi-tenant user dengan beberapa workspace dan outlet.
- Supplier memiliki beberapa produk, tiap produk memiliki MOQ dan order multiple berbeda.
- Supplier memiliki MOV dan currency; PO diuji pada batas minimum, di bawah minimum, dan override.
- PO dibuat, disetujui, dikirim, diterima sebagian, diterima sisanya, invoice dicocokkan, dibayar sebagian, dan diretur sebagian.
- Penerimaan barang menghasilkan stock ledger tepat satu kali.
- Sales order diuji untuk minimum subtotal dan minimum quantity, outlet override, customer group, promo, pajak, dan permission override.
- Split payment, callback terlambat, duplicate webhook, refund sebagian, dan rekonsiliasi.
- Offline transaction disimpan lokal, disinkronkan setelah koneksi pulih, dan tidak terduplikasi.
- API third party hanya dapat mengakses scope dan outlet yang diberikan.
- Semua report direkonsiliasi terhadap ledger.
- Fresh install, upgrade, backup, restore, serta self-hosted startup.

---

# Lampiran C — Domain Data dan Relasi Minimum

> Nama tabel di bawah adalah panduan konseptual, bukan perintah untuk membuat duplikasi. Audit tabel yang sudah ada terlebih dahulu. Gunakan nama dan pola repository bila sudah konsisten.

## C.1 Identity dan tenancy

- users
- workspaces/businesses
- workspace_members
- workspace_invitations
- roles
- permissions
- role_permissions
- member_roles / member_permissions
- personal_access_tokens atau token store sesuai auth mechanism
- audit_logs

## C.2 Organization

- business_profiles
- outlets
- warehouses
- registers
- devices
- device_credentials / device_sessions

## C.3 Catalog

- products
- product_variants
- categories
- brands
- product_images/media
- product_barcodes
- units
- unit_conversions
- product_units
- modifier_groups
- modifier_options
- product_modifiers
- bundles / bundle_items
- price_lists
- product_prices
- tax_classes / tax_rates
- product_tax_rules
- product_price_histories

## C.4 Inventory

- stock_balances
- inventory_ledger / inventory_movements
- stock_reservations
- stock_adjustments
- stock_opnames / stock_opname_lines
- stock_transfers / stock_transfer_lines
- inventory_batches / lots
- serial_numbers
- stock_alert_rules
- inventory_cost_layers bila metode valuasi memerlukannya

## C.5 Sales

- sales_orders
- sales_order_items
- sales_order_item_modifiers
- sales_order_status_histories
- sales_order_discounts
- sales_order_taxes
- sales_order_minimum_order_snapshots
- invoices / receipts
- payments
- payment_allocations
- payment_attempts
- refunds
- refund_items
- sales_returns
- cashier_shifts
- cash_movements
- receipt_sequences
- idempotency_keys

## C.6 Minimum order configuration

- minimum_order_rules
- minimum_order_rule_conditions
- minimum_order_overrides
- minimum_order_evaluations / snapshots
- rule effective dates and scope references

Rule harus memiliki scope dan prioritas yang jelas. Jangan menganggap tabel terpisah wajib jika struktur config/rules engine yang ada sudah memadai; yang wajib adalah perilaku, audit, dan test-nya.

## C.7 Supplier dan procurement

- suppliers
- supplier_contacts
- supplier_addresses
- supplier_bank_accounts
- supplier_documents
- supplier_product_mappings
- supplier_price_histories / supplier_quotations
- supplier_terms / supplier_moq_rules
- purchase_requisitions
- purchase_requisition_items
- purchase_orders
- purchase_order_items
- purchase_order_approvals
- goods_receipts
- goods_receipt_items
- supplier_invoices
- supplier_invoice_items
- purchase_payments
- purchase_payment_allocations
- purchase_returns
- purchase_return_items
- supplier_credit_notes

## C.8 Customer

- customers
- customer_addresses
- customer_groups
- customer_group_members
- loyalty_accounts
- loyalty_point_ledger
- loyalty_tiers
- rewards
- vouchers / coupons
- voucher_redemptions
- store_credit_accounts
- store_credit_ledger

## C.9 Finance dan accounting

- financial_accounts
- income_transactions
- expenses
- expense_categories
- account_transfers
- receivables
- payables
- settlements
- bank_statement_imports
- bank_statement_lines
- bank_reconciliations
- chart_of_accounts
- fiscal_periods
- journal_entries
- journal_lines
- journal_source_mappings

## C.10 Employee dan approval

- employees
- employee_outlet_assignments
- attendance_records
- work_shifts
- leave_requests bila diperlukan
- commission_plans
- commission_records
- approval_workflows
- approval_requests
- approval_steps
- approval_actions

## C.11 Business-specific

- restaurant_floors, restaurant_tables, reservations
- kitchen_stations, kitchen_tickets, kitchen_ticket_items
- service_catalog, appointments, staff_schedules
- bills_of_materials, production_orders, production_consumptions, production_outputs
- assets, asset_depreciations, asset_maintenance

## C.12 Integration, sync, SaaS, operations

- outbox_messages
- inbox_messages
- webhook_endpoints
- webhook_subscriptions
- webhook_deliveries
- api_clients
- api_keys
- oauth_clients / oauth_tokens bila digunakan
- api_usage_records
- sync_batches
- sync_commands
- sync_cursors
- subscription_plans
- subscriptions
- billing_invoices
- billing_payments
- usage_records
- feature_entitlements
- export_jobs

---

# Lampiran D — Endpoint Inventory Konseptual

> Endpoint harus disesuaikan dengan route yang sudah ada. Ini adalah cakupan kontrak API yang perlu dipenuhi, bukan instruksi untuk menggandakan route yang sudah tersedia.

| Domain           | Endpoint konseptual                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Auth             | `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`, `/auth/password/*`                                                |
| Workspace        | `/workspaces`, `/workspaces/{id}/members`, `/workspaces/{id}/invitations`                                                      |
| Outlet           | `/outlets`, `/outlets/{id}`                                                                                                    |
| Warehouse        | `/warehouses`, `/warehouses/{id}/transfers`                                                                                    |
| Device/Register  | `/registers`, `/devices`, `/devices/{id}/revoke`                                                                               |
| Catalog          | `/products`, `/categories`, `/brands`, `/units`, `/price-lists`                                                                |
| Inventory        | `/inventory/balances`, `/inventory/movements`, `/inventory/adjustments`, `/inventory/opnames`, `/inventory/transfers`          |
| Minimum order    | `/minimum-order-rules`, `/minimum-order-rules/{id}`, `/orders/{id}/minimum-order-evaluation`                                   |
| POS              | `/sales-orders`, `/sales-orders/{id}/checkout`, `/sales-orders/{id}/cancel`, `/sales-orders/{id}/refund`                       |
| Payments         | `/payments`, `/payments/{id}`, `/payments/webhooks/{provider}`                                                                 |
| Supplier         | `/suppliers`, `/suppliers/{id}`, `/suppliers/{id}/products`, `/suppliers/{id}/price-history`                                   |
| Procurement      | `/purchase-requisitions`, `/purchase-orders`, `/purchase-orders/{id}/approve`, `/purchase-orders/{id}/send`, `/goods-receipts` |
| Supplier invoice | `/supplier-invoices`, `/purchase-payments`, `/purchase-returns`                                                                |
| Customer         | `/customers`, `/customer-groups`, `/loyalty/*`, `/vouchers`                                                                    |
| Finance          | `/expenses`, `/financial-accounts`, `/payables`, `/receivables`, `/reconciliations`                                            |
| Accounting       | `/accounting/accounts`, `/accounting/journals`, `/accounting/reports/*`                                                        |
| Employee         | `/employees`, `/attendance`, `/commissions`, `/approvals`                                                                      |
| Reports          | `/reports/sales`, `/reports/inventory`, `/reports/purchasing`, `/reports/finance`                                              |
| Sync             | `/sync/push`, `/sync/pull`, `/sync/status`, `/sync/acknowledge`                                                                |
| Developer        | `/developer/api-keys`, `/developer/apps`, `/developer/webhooks`, `/developer/usage`                                            |
| SaaS             | `/platform/plans`, `/platform/subscriptions`, `/platform/tenants`                                                              |

Untuk setiap endpoint dokumentasikan: method, path, auth requirement, scope/permission, tenant/outlet scope, request schema, response schema, status code, error codes, pagination/filter, idempotency, side effects, emitted events, dan test.

---

# Lampiran E — Event, Queue, dan Reliability Contract

## E.1 Event envelope

Setiap event minimal memuat:

- `event_id` unik.
- `event_type` dan `schema_version`.
- `workspace_id` dan scope outlet bila relevan.
- `aggregate_type`, `aggregate_id`, `aggregate_version`.
- `occurred_at`, `recorded_at`.
- `actor_id` atau system actor.
- `correlation_id`, `causation_id`.
- Payload minimal yang diperlukan; jangan kirim rahasia/PII berlebihan.

## E.2 Event domain yang perlu dipertimbangkan

- `workspace.created`, `member.invited`, `member.role_changed`.
- `product.created`, `product.updated`, `product.archived`, `price.changed`.
- `inventory.adjusted`, `inventory.transferred`, `inventory.low_stock`, `inventory.expiring`.
- `order.created`, `order.updated`, `order.cancelled`, `order.completed`.
- `payment.initiated`, `payment.completed`, `payment.failed`, `refund.created`.
- `minimum_order.rule_changed`, `minimum_order.override_used`.
- `supplier.created`, `supplier.updated`, `supplier.blocked`.
- `purchase_order.created`, `purchase_order.approved`, `purchase_order.sent`.
- `goods_receipt.created`, `goods_receipt.completed`, `supplier_invoice.created`, `purchase_return.created`.
- `customer.created`, `loyalty.points_earned`, `loyalty.points_redeemed`.
- `expense.created`, `journal.posted`.
- `sync.batch_received`, `sync.batch_completed`, `sync.conflict_detected`.
- `webhook.delivery_failed`, `subscription.changed`.

## E.3 Reliability rules

- Outbox row dibuat dalam DB transaction yang sama dengan perubahan bisnis.
- Dispatcher publish setelah commit; update status outbox hanya setelah publish confirmation.
- Publisher confirm harus benar-benar ditunggu dan kegagalannya ditangani.
- Message persistent dan queue durable sesuai kebutuhan.
- Consumer menggunakan prefetch/QoS dan bounded concurrency.
- Consumer idempotency berdasarkan event ID dan/atau aggregate version.
- ACK setelah DB commit; transient failure NACK/retry; permanent invalid payload ke DLQ dengan reason.
- Retry queue menggunakan TTL/DLX atau scheduler yang terukur; hindari hot loop.
- DLQ harus memiliki tooling inspect, replay, discard dengan approval, dan audit.
- Monitor queue depth, oldest message age, retry count, DLQ count, consumer lag.
- Jangan mem-publish event dari dalam transaksi DB sebelum commit tanpa outbox.

---

# Lampiran F — Definition of Done Global

Sebuah level hanya boleh dinyatakan selesai jika seluruh hal yang relevan terpenuhi:

- [ ] Requirement level dan lampiran terkait sudah dipetakan ke implementasi.
- [ ] Audit membuktikan tidak ada fitur lama yang terhapus atau rusak.
- [ ] Migration dan rollback ditinjau.
- [ ] Foreign key, unique constraint, index, dan tenant key benar.
- [ ] Validation dan authorization diterapkan di server.
- [ ] Business logic berada di service/action yang dapat diuji.
- [ ] API response dan error konsisten.
- [ ] Idempotency dan concurrency diuji untuk operasi kritis.
- [ ] Event/outbox/queue aman terhadap rollback dan duplikasi.
- [ ] Unit, feature, integration, negative, boundary, dan regression tests relevan lulus.
- [ ] OpenAPI dan contoh request/response diperbarui.
- [ ] `.env.example`, Docker, worker, scheduler, dan health check diperbarui bila diperlukan.
- [ ] Tidak ada secret atau PII sensitif dalam log.
- [ ] Dokumentasi operasional dan known limitations diperbarui.
- [ ] Hasil test dilaporkan apa adanya; test yang gagal tidak boleh disembunyikan.
- [ ] AI agent berhenti setelah level selesai dan menunggu instruksi berikutnya.

## Format laporan wajib setelah menyelesaikan level

```text
LEVEL:
STATUS: DONE / PARTIAL / BLOCKED

1. Audit awal
- Fitur yang sudah ada:
- Fitur yang belum ada:
- Risiko/bug yang ditemukan:

2. Implementasi
- Database/migrations:
- Models/relations:
- Services/actions:
- Controllers/requests/resources:
- Routes/endpoints:
- Jobs/events/queues:
- Permissions/policies:
- Documentation/configuration:

3. Files changed
- path — alasan perubahan

4. Tests
- Unit:
- Feature/API:
- Integration:
- Security/tenant:
- Concurrency/idempotency:
- Regression:
- Command yang dijalankan dan hasil aktual:

5. Acceptance criteria
- PASS:
- FAIL:
- NOT APPLICABLE (beserta alasan):

6. Risiko dan keputusan
- Known limitations:
- Assumptions:
- Decisions requiring owner approval:

7. Next step
- Jangan lanjut otomatis. Tunggu instruksi user.
```

## Instruksi final untuk AI coding agent

Baca seluruh `backend.md` dari awal sampai akhir, termasuk Lampiran A–F. Jangan hanya membaca level yang sedang dikerjakan. Pertahankan semua fitur yang telah ada dan semua requirement di dokumen ini. Mulai dengan Level 0 jika belum ada audit yang valid. Setelah audit, kerjakan level sesuai urutan dependency. Jangan melewati requirement, jangan mengurangi ruang lingkup diam-diam, jangan menandai fitur selesai hanya karena file/controller sudah dibuat, dan jangan melanjutkan ke level berikutnya tanpa instruksi. Jika batas konteks/token menghalangi pengerjaan, berhenti dengan laporan progres yang rinci dan daftar pekerjaan tersisa; jangan menghilangkan requirement untuk mempersingkat pekerjaan.

---

# Lampiran G — Ekspansi Fitur, Kontrak Operasional, dan Integrasi Dokumen Warung

> Lampiran ini ditambahkan tanpa menghapus atau mengganti isi sebelumnya. Tujuannya memperluas spesifikasi backend berdasarkan daftar fitur terbaru serta dokumen pendukung FLOW.md, PENJELASAN.md, TEXT.md, dan WORKFLOW.md. Nama tabel, endpoint, status, dan event tetap bersifat konseptual sampai diverifikasi terhadap repository dan migration aktual.

## G.1 Aturan integrasi dokumen pendukung

AI coding agent wajib membaca dan menyelaraskan seluruh bagian berikut sebelum implementasi:

- Diagram alur sistem, onboarding, POS, pembayaran, webhook, procurement, opname, bon, subscription, offline sync, notifikasi, dan deployment pada FLOW.
- Penjelasan ruang lingkup produk, batas Payment Orchestrator, model SaaS, reliability, security, dan keputusan terbuka pada PENJELASAN.
- Istilah domain, batas tenancy, entitas, status, endpoint konseptual, kontrak adapter pembayaran, validasi pembayaran, stok, akuntansi, event, error, dan acceptance criteria pada TEXT.
- Workflow onboarding, katalog, inventory, POS, metode pembayaran, webhook, finalisasi sale, bon, supplier, finance/accounting, HR, offline sync, notifikasi, reporting, subscription, dan production pada WORKFLOW.

Ketentuan:

1. Jangan menganggap rancangan dalam dokumen pendukung sudah diimplementasikan.
2. Audit repository dan migration terlebih dahulu; tandai setiap item `implemented`, `partial`, `missing`, atau `needs verification`.
3. Jangan membuat tabel, endpoint, service, atau event duplikat jika implementasi setara sudah tersedia.
4. Jika terdapat perbedaan istilah, gunakan istilah domain yang konsisten dan dokumentasikan mapping-nya.
5. Keputusan yang belum final—terutama harga paket, kuota, masa trial, kebijakan setelah trial, penerima notifikasi, provider pembayaran, pajak, dan Release A–E—harus tetap menjadi konfigurasi/keputusan terbuka, bukan hard-coded assumption.
6. Semua modul baru mengikuti aturan umum, Definition of Done, security, tenancy, audit, API, dan testing dari bagian sebelumnya.

## G.2 Ekspansi Core POS dan katalog

### G.2.1 Product catalog

Lengkapi katalog produk dengan:

- Produk barang, jasa, bahan baku, dan produk komposit sesuai tipe bisnis.
- Product variant dengan atribut yang dapat dikonfigurasi, misalnya ukuran, warna, rasa, berat, volume, atau tipe.
- SKU unik sesuai lingkup yang ditetapkan.
- Barcode untuk produk dan/atau variant; dukung lebih dari satu barcode bila aturan bisnis mengizinkan.
- Kategori bertingkat dan status aktif/nonaktif.
- Unit dasar, unit pembelian, unit penjualan, dan konversi unit.
- Multi-price / price list: harga retail, grosir, member, customer group, outlet, channel, dan periode berlaku.
- Harga modal/cost yang memiliki histori; perubahan cost tidak boleh mengubah transaksi lama.
- Bundling atau composite product dengan aturan komponen dan perhitungan stok yang jelas.
- Modifier/add-on untuk produk yang memerlukan pilihan tambahan, misalnya topping atau extra item.
- Gambar, deskripsi, atribut, dan metadata produk dengan validasi ukuran/jenis file.
- Import/export katalog dengan preview, validasi baris, error report, dan idempotent import.
- Arsip produk tanpa menghapus relasi transaksi historis.

Aturan:

- Harga dan ketersediaan yang dipakai saat transaksi harus disimpan sebagai snapshot.
- Variant harus menjadi unit transaksi dan stok apabila varian memiliki SKU/stok sendiri.
- Konversi unit harus presisi dan tidak menggunakan floating point untuk kuantitas yang memerlukan presisi tinggi.
- Barcode/SKU uniqueness harus mengikuti workspace dan aturan variant.
- Perubahan harga, pajak, SKU, barcode, dan status produk dicatat dalam audit log.

### G.2.2 POS transaction lifecycle

POS minimal mendukung:

- Cart dan cart item.
- Hold/parked transaction dan pemulihan transaksi.
- Multi-item checkout dan perubahan kuantitas.
- Validasi harga, variant, modifier, diskon, voucher, pajak, service fee, dan minimum order.
- Multi-payment/split payment.
- Pembayaran tunai dan perhitungan kembalian.
- Pembayaran manual yang diverifikasi petugas.
- Payment intent untuk metode online yang terhubung ke provider.
- Status sale dan payment yang terpisah.
- Receipt/struk dengan template per workspace/outlet/register.
- Reprint receipt dengan permission dan audit.
- Void/cancel dengan alasan dan approval sesuai kebijakan.
- Sales return, refund penuh/parsial, dan restock policy.
- Riwayat transaksi dan detail actor, register, outlet, customer, device, dan channel.
- Quotation/penawaran dan konversi menjadi sale jika diaktifkan.
- Pengiriman/delivery order bila model bisnis membutuhkannya.

Aturan finalisasi:

1. Backend menghitung ulang seluruh nominal; jangan percaya subtotal, pajak, diskon, atau total dari client.
2. Sale tidak otomatis `paid` hanya karena dibuat atau tersimpan offline.
3. Pembayaran online hanya `paid` setelah verifikasi provider sesuai kontrak.
4. Efek finalisasi—stock movement, finance, accounting, points, voucher redemption, dan event—harus idempotent.
5. Refund tidak menghapus sale/payment/journal asli; buat refund dan reversal/adjustment yang dapat diaudit.
6. Restock ditentukan berdasarkan kondisi barang dan keputusan operasional, bukan otomatis untuk semua refund.
7. Status legal dan transisi state machine hanya boleh dilakukan melalui domain service.

### G.2.3 Sales minimum order

Selain minimum order procurement pada Level 6, sistem wajib menyediakan minimum order penjualan:

- Minimum subtotal transaksi.
- Minimum total kuantitas item.
- Minimum kuantitas per produk/variant.
- Aturan dapat dibatasi per workspace, outlet, channel, customer group, atau periode berlaku.
- Dasar perhitungan harus eksplisit: sebelum/sesudah diskon, sebelum/sesudah pajak, dan apakah biaya layanan/pengiriman dihitung.
- Validasi dilakukan saat cart berubah dan wajib diulang di server saat checkout.
- Override hanya untuk permission tertentu, dengan alasan, actor, waktu, dan approval bila diwajibkan.
- Error response memuat rule yang gagal, minimum, aktual, dan shortfall.
- Snapshot aturan minimum order yang berlaku disimpan pada transaksi.
- Perubahan konfigurasi tidak mengubah transaksi historis.

### G.2.4 Discount, promotion, tax, and voucher engine

Pisahkan konsep:

- Manual discount oleh kasir.
- Promotion otomatis berdasarkan periode, produk, kategori, outlet, channel, atau customer group.
- Voucher dengan kode, kuota, masa berlaku, minimum spend, maksimum diskon, dan aturan stacking.
- Loyalty redemption.
- Tax rule dan service charge.
- Price override.

Setiap rule harus memiliki prioritas, kombinasi/stacking policy, rounding policy, batas maksimum, tanggal efektif, scope, dan audit. Backend harus menghasilkan rincian kalkulasi yang dapat direproduksi dan disimpan sebagai snapshot pada sale.

## G.3 Ekspansi Inventory dan warehouse

Tambahkan kemampuan berikut sesuai profil bisnis:

- Stock minimum/reorder point per product-variant dan lokasi.
- Stock reservation untuk order yang belum selesai.
- Stock availability yang membedakan on-hand, reserved, available, damaged, dan in-transit bila relevan.
- Stock valuation.
- Costing method yang dipilih dan didukung, misalnya weighted average atau FIFO; jangan mencampur metode tanpa aturan akuntansi.
- Batch/lot tracking.
- Expiry date dan FEFO bila produk memiliki masa kedaluwarsa.
- Serial number tracking untuk barang berserial.
- Multi-warehouse dan multi-outlet.
- Transfer request, approval, dispatch, in-transit, receiving, dan discrepancy.
- Inventory adjustment dengan reason code, evidence, maker-checker, dan audit.
- Stock card/history per item dan lokasi.
- Reconciliation antara stock ledger dan stock balance projection.
- Inventory aging dan slow-moving stock.
- Damage, shrinkage, waste, dan scrap.
- Reorder suggestion berdasarkan minimum stock, demand, dan lead time jika data mencukupi.

Invariant:

- Semua perubahan kuantitas berasal dari stock movement yang immutable atau dapat dikoreksi melalui reversal.
- Stock balance adalah projection/snapshot yang dapat direkonsiliasi terhadap ledger.
- Stok tidak negatif kecuali kebijakan overselling secara eksplisit mengizinkan.
- Penjualan, penerimaan, transfer, retur, adjustment, dan opname harus mencegah perubahan ganda.
- Transfer memiliki relasi movement keluar dan masuk; status in-transit tidak boleh dianggap tersedia di lokasi tujuan.
- Kuantitas disimpan dalam unit dasar dan mengikuti precision yang ditetapkan.

## G.4 Ekspansi Supplier dan Procurement

### G.4.1 Supplier master

Supplier menyimpan:

- Supplier code dan nama legal/display.
- Kontak, alamat, email, nomor telepon.
- NPWP/identitas bisnis bila diperlukan dan dasar penyimpanannya sah.
- Bank account dengan enkripsi/masking dan permission khusus.
- Payment terms, currency, tax profile, status, dan catatan.
- Dokumen supplier dengan akses terbatas.
- Supplier-product mapping, supplier SKU, unit pembelian, konversi unit, harga, lead time, MOQ, MOV, dan order multiple.
- Histori harga/quotation dan performa supplier.
- Status active, inactive, blocked, archived.
- Alasan blokir dan histori perubahan status.

Supplier yang diarsipkan atau diblokir tidak boleh menghilangkan histori PO, GR, invoice, payable, payment, atau retur.

### G.4.2 Procurement lifecycle

Sediakan alur opsional/konfigurable:

1. Purchase requisition dibuat oleh unit/outlet.
2. Requisition divalidasi dan disetujui.
3. RFQ dikirim ke satu atau beberapa supplier.
4. Quotation dicatat dan dibandingkan.
5. Supplier dipilih berdasarkan harga, kualitas, lead time, dan syarat.
6. PO dibuat dari requisition/quotation atau manual.
7. Validasi MOQ, MOV, order multiple, harga, pajak, currency, dan supplier status.
8. PO disubmit dan masuk approval bila diperlukan.
9. Supplier mengonfirmasi PO bila proses bisnis menggunakannya.
10. Barang diterima secara penuh atau parsial.
11. Goods receipt mencatat accepted, rejected, damaged, dan shortage.
12. Stok bertambah hanya berdasarkan kuantitas yang disetujui diterima.
13. Supplier invoice dicatat dan dicocokkan dengan PO/GR.
14. AP dibuat berdasarkan kebijakan invoice/receipt.
15. Pembayaran supplier dapat parsial atau penuh dan dialokasikan ke invoice.
16. Purchase return/credit note dibuat bila barang dikembalikan.
17. Rekonsiliasi dan laporan supplier diperbarui.

### G.4.3 MOQ, MOV, dan order multiple

Bedakan secara eksplisit:

- Line MOQ: minimum kuantitas satu item dari supplier.
- Supplier/order MOQ: minimum kuantitas keseluruhan order bila berlaku.
- MOV: minimum nilai PO dengan currency yang jelas.
- Order multiple: pembelian harus kelipatan tertentu.
- Lead time: estimasi hari pemenuhan.
- Purchase unit conversion: konversi karton, lusin, pack, dan satuan dasar.

MOV harus mendefinisikan basis perhitungan: sebelum/sesudah diskon, pajak, freight, dan biaya lain. Currency conversion hanya boleh dilakukan dengan exchange rate dan timestamp yang tercatat.

Override:

- Harus memiliki permission.
- Alasan wajib.
- Approval maker-checker bila kebijakan mewajibkan.
- Simpan nilai rule, nilai aktual, shortfall, actor, approver, dan waktu.
- PO menyimpan snapshot supplier terms dan rule yang digunakan.

### G.4.4 Goods receipt dan supplier invoice

- Mendukung partial receiving dan beberapa GR untuk satu PO.
- Cegah total received melampaui ordered quantity kecuali toleransi/over-receipt disetujui.
- Catat selisih, kerusakan, barang ditolak, dan bukti.
- Penerimaan tidak otomatis berarti invoice sudah dibayar.
- Three-way matching (PO, GR, supplier invoice) disediakan jika diaktifkan.
- AP dan due date mengikuti invoice/terms yang disetujui.
- Pembayaran dapat dialokasikan ke satu atau beberapa invoice.
- Purchase return harus membuat stock movement keluar dan credit note/adjustment AP yang sesuai.

## G.5 Ekspansi Finance, AR/AP, dan accounting

### G.5.1 Finance

- Financial accounts: cash, bank, e-wallet/clearing, petty cash, dan akun lain sesuai konfigurasi.
- Transfer antar akun dengan reference, fee, tanggal efektif, dan approval bila diperlukan.
- Income dan expense categories.
- Expense claim dan bukti transaksi jika dibutuhkan.
- Cash-in/cash-out.
- Cashier shift opening/closing dan expected-vs-counted reconciliation.
- Payment allocation.
- Bank statement import dan bank reconciliation.
- Cash flow operational report.
- Multi-currency hanya jika seluruh kurs, gain/loss, dan pembulatan ditentukan.
- Locking period untuk mencegah backdate tanpa otorisasi.

### G.5.2 Accounts Receivable

- Customer credit policy dan credit limit.
- Bon/sale on credit.
- Due date dan aging.
- Pembayaran penuh/parsial.
- Alokasi satu pembayaran ke beberapa invoice/receivable.
- Customer statement.
- Credit note, write-off, dan dispute dengan approval.
- Riwayat saldo dan rekonsiliasi ledger.
- Notifikasi jatuh tempo sesuai preference dan permission.

### G.5.3 Accounts Payable

- Supplier invoice dan payable.
- Due date dan aging.
- Pembayaran penuh/parsial.
- Alokasi pembayaran ke beberapa invoice.
- Debit note/credit note dan purchase return.
- Supplier statement dan reconciliation.
- Payment approval dan bukti pembayaran.

### G.5.4 Accounting

- Chart of Accounts dengan account type dan hierarchy.
- Journal entry dan journal lines.
- Double-entry debit-credit.
- Auto-posting rules dari sale, payment, refund, purchase, GR, invoice, expense, stock adjustment, dan transfer.
- General Ledger.
- Trial Balance.
- Profit & Loss.
- Balance Sheet.
- Cash Flow Statement.
- COGS dan inventory valuation integration.
- Reversal journal dan adjustment journal.
- Accounting period, closing, reopen dengan permission, dan audit.
- Tax accounts dan tax reporting sesuai konfigurasi/regulasi yang diverifikasi.
- Mapping akun per workspace dan business profile.

Jangan mengarang perlakuan pajak atau mapping akun. Semua jurnal harus seimbang, memiliki sumber transaksi, posting date, actor/system actor, dan idempotency key. Jurnal yang sudah diposting tidak dihapus diam-diam.

## G.6 Ekspansi Customer, CRM, dan loyalty

- Customer profile, contact, address, group, tags, notes, dan status.
- Customer purchase history dan statement.
- Customer credit limit dan outstanding balance.
- Customer segmentation.
- Loyalty tier dan rules.
- Points ledger immutable: earn, redeem, expire, reverse.
- Voucher issuance, redemption, quota, validity, stacking, and refund policy.
- Customer-specific price list.
- Consent/preference untuk notifikasi dan komunikasi.
- Data retention, export, dan deletion/anonymization sesuai kebijakan privasi yang berlaku.
- Blacklist/restriction harus memiliki alasan, scope, expiry bila relevan, dan audit; jangan menggunakan label yang merendahkan.

## G.7 Ekspansi HR, workforce, dan approval

- Employee profile dan employment status.
- Jabatan, department, outlet assignment, dan manager.
- Link ke user/membership bila karyawan memerlukan login.
- Work schedule, roster, shift, clock-in/out.
- Attendance correction dengan approval dan audit.
- Lokasi absensi hanya jika diperlukan, transparan, dan sesuai kebijakan privasi.
- Break, overtime, leave, permission, dan holiday calendar bila scope produk memerlukannya.
- Total hours dihitung dari aturan shift, break, timezone, dan koreksi yang disetujui.
- Commission plan berbasis gross/net sales, produk, kategori, target, atau periode.
- Aturan refund/cancel terhadap komisi.
- Payroll hanya jika benar-benar masuk scope; jangan mengklaim payroll lengkap hanya dari data absensi.
- Approval maker-checker untuk diskon, refund, void, stock adjustment, PO, perubahan harga, payment override, dan tindakan sensitif lainnya.
- Pembuat tidak boleh menyetujui permintaannya sendiri pada workflow maker-checker.
- Approval request menyimpan subject, requested action, payload snapshot, maker, checker, status, reason, timestamp, dan audit.

## G.8 Business-specific modules

Modul bisnis harus dapat diaktifkan berdasarkan business profile/entitlement. Jangan memaksa semua tenant memakai semua modul.

### Restaurant / Cafe

- Table, floor/area, table status.
- Reservation dan walk-in.
- QR menu dan QR ordering.
- Kitchen order ticket.
- Kitchen Display System (KDS).
- Preparation station dan routing item.
- Modifier, recipe, ingredient consumption.
- Split bill dan merge table bila dibutuhkan.
- Service charge/tax rules.
- Printer routing dan kitchen receipt.

### Service business

- Service catalog dan duration.
- Appointment/booking.
- Staff/resource scheduling.
- Availability calendar.
- Booking deposit/payment policy.
- Cancellation/reschedule policy.
- Customer service history.

### Manufacturing

- Bill of Materials (BOM)/recipe.
- Production order.
- Material reservation dan consumption.
- Finished goods receipt.
- By-product, waste, scrap.
- Production costing dan variance.
- Work center/operation jika dibutuhkan.

### Retail / Wholesale

- Wholesale tiers dan customer-specific price.
- Bulk order.
- Sales quotation.
- Delivery order/fulfillment.
- Credit terms dan customer limit.
- Multi-unit selling.

### Expiry-sensitive business

- Batch/lot.
- Expiry tracking.
- FEFO picking.
- Expiry alert dan disposal.
- Recall traceability jika dibutuhkan.

### Asset management

- Asset register.
- Asset category, location, custodian.
- Acquisition cost, useful life, depreciation policy bila accounting scope mendukung.
- Maintenance schedule dan service history.
- Disposal/transfer dengan approval.

## G.9 Payment Orchestrator, payment lifecycle, dan batas regulasi

Payment Orchestrator internal adalah software layer untuk menormalisasi provider; bukan bank, PJP, acquirer, atau penerbit QRIS. Integrasi pembayaran harus menggunakan API resmi dan kerja sama yang sesuai.

Komponen:

- Payment API.
- Payment intent manager.
- Provider registry dan capability matrix.
- Workspace provider configuration.
- Routing engine.
- Provider adapters.
- Credential vault/encryption.
- Webhook receiver dan signature verifier.
- Idempotency store.
- Reconciliation service.
- Payment attempt history.
- Audit dan observability.

Metode dan alur:

- Cash: amount received, change, cashier confirmation.
- QRIS statis: merchant QR yang sah dan verifikasi melalui kanal resmi; jangan menganggap otomatis ada callback atau nominal dinamis.
- QRIS dinamis: payment intent, provider response, webhook, signature verification, amount/currency/reference matching, finalization.
- Transfer manual: instruksi, verifikasi petugas, bukti/reference, audit.
- VA/e-wallet/card: hanya melalui provider/bank yang menyediakan akses resmi.
- Split payment: total alokasi harus sama dengan tagihan dan tiap komponen punya status.
- Refund: hanya jika provider/method mendukung; simpan refund reference dan status.

Validasi sebelum paid:

1. Authenticity/signature valid.
2. Provider account dan merchant sesuai workspace config.
3. Order/payment reference cocok.
4. Amount dan currency cocok.
5. Status final provider benar-benar sukses.
6. Payment belum expired/cancelled atau telah direkonsiliasi sesuai kebijakan.
7. Event belum diproses.
8. Tidak ada mismatch yang belum diselesaikan.

Jangan menganggap screenshot/bukti transfer pelanggan sebagai bukti pembayaran final tanpa prosedur verifikasi yang sah. Jangan melakukan scraping atau reverse engineering API mobile/bank.

## G.10 Webhook dan external API

Inbound webhook:

- Simpan event metadata secara aman.
- Verify signature/token sesuai provider.
- Replay protection/timestamp bila tersedia.
- Unique event key dan idempotency.
- Cocokkan provider account, merchant, reference, amount, currency, status.
- Update state dalam database transaction.
- Insert outbox event sebelum commit.
- Acknowledge sesuai kontrak setelah penerimaan aman.
- Retry, dead-letter, reconciliation untuk failure.
- Tangani duplicate, out-of-order, late callback, reversal, refund.

Outgoing webhook:

- Endpoint subscription per workspace.
- Event selection dan signing secret.
- HMAC/signature verification guide.
- Delivery attempt log.
- Retry exponential backoff.
- Dead-letter/paused state.
- Manual redelivery dengan permission.
- Secret rotation.
- SSRF protection dan destination validation.
- Idempotency key dan event version.
- Payload minimization dan data redaction.

External API:

- API key/token dengan scopes.
- Token hash/encryption sesuai kebutuhan; secret hanya ditampilkan sekali saat dibuat jika desain mendukung.
- Expiration, rotation, revoke.
- Rate limit dan quota.
- IP allowlist opsional.
- Audit request metadata tanpa mencatat secret.
- OpenAPI docs dan versioning.
- Jangan memberi third-party akses langsung ke MySQL.

## G.11 Offline-first, Outbox/Inbox, dan multi-node synchronization

Arsitektur wajib membedakan:

- POS local outbox (misalnya IndexedDB) sebagai durable buffer pertama saat backend/internet tidak tersedia.
- Sync API/ingestion service sebagai penerima operasi ketika service tersebut hidup.
- RabbitMQ sebagai broker untuk pekerjaan asynchronous, bukan database utama.
- MySQL sebagai authoritative business database.
- Redis sebagai cache/coordination sesuai kebutuhan, bukan sumber data transaksi.

Alur:

1. Client membuat UUID/client operation ID dan menyimpan operasi di IndexedDB.
2. UI menandai transaksi sebagai local/pending sync, bukan server-confirmed paid.
3. Saat online, client mengirim batch ke sync API.
4. Server mengautentikasi user/device/workspace dan memvalidasi permission.
5. Server memeriksa idempotency dan dependency ordering.
6. Operasi diproses langsung atau diterima ke durable broker sesuai kondisi.
7. Jika menggunakan RabbitMQ sebagai durable acceptance, wajib durable queue/message, publisher confirm, dan acknowledgement yang sesuai sebelum menyatakan diterima secara durable.
8. Consumer memproses pesan dan ACK hanya setelah database commit berhasil.
9. Failure sementara retry dengan exponential backoff; poison message masuk DLQ.
10. Server mengembalikan accepted/rejected/duplicate/conflict per item.
11. Client melakukan pull perubahan dan acknowledge cursor/version.
12. Conflict diselesaikan menurut domain policy, bukan last-write-wins untuk semua data.

Ketahanan:

- Backend mati: client tetap menyimpan di IndexedDB dan retry ketika backend pulih.
- Internet mati: POS melanjutkan operasi offline yang diizinkan dan menyimpan outbox lokal.
- Database mati tetapi ingestion/broker hidup: operasi dapat diterima broker hanya jika publisher confirm dan durability terpenuhi.
- RabbitMQ mati: client local outbox tetap menjadi buffer; jangan mengaku operasi sudah tersimpan server.
- Backend dan broker sama-sama mati: operasi tetap lokal.
- Consumer ACK hanya setelah commit.
- Sediakan reconciliation, monitoring backlog, retry count, DLQ, backup, dan alert.

Conflict policy wajib ditetapkan per entity:

- Sales: UUID dan idempotency mencegah duplikasi.
- Stock: cegah oversell; tentukan reservasi, negative stock policy, dan conflict resolution ketika dua device menjual stok terakhir.
- Product/price: tentukan versioning dan apakah perubahan server mengalahkan perubahan lokal.
- Customer: merge policy dan duplicate detection.
- Cash shift: satu register/shift harus punya aturan concurrency.
- Payment: jangan finalisasi paid berdasarkan event offline atau callback yang belum diverifikasi.

Jangan menjanjikan zero data loss untuk semua kerusakan perangkat keras. Dokumentasikan batas durability dan recovery point.

Endpoint konseptual:

- `POST /api/v1/sync/push`
- `GET /api/v1/sync/pull`
- `GET /api/v1/sync/status`
- `POST /api/v1/sync/acknowledge`
- `POST /api/v1/sync/batches`
- `GET /api/v1/sync/batches/{batch}`

Pilih satu kontrak kanonis atau buat alias/version mapping; jangan mengimplementasikan endpoint duplikat tanpa alasan.

## G.12 Notification

- In-app notification.
- Push notification melalui FCM atau provider yang dipilih.
- Email/SMS/WhatsApp hanya bila provider, consent, dan konfigurasi tersedia.
- Recipient resolver berdasarkan role, permission, outlet scope, dan preference.
- Event contoh: SalePaid, PaymentFailed, StockLow, PurchaseOrderSubmitted, GoodsReceiptApproved, ReceivableDue, SubscriptionTrialEnding, SubscriptionPaymentFailed.
- Notification preferences dan mute settings.
- Delivery status, retry, invalid device token handling.
- Deep link aman ke resource yang diotorisasi.
- Jangan menaruh informasi sensitif pada lock-screen.
- Penerima final per event masih keputusan produk; jangan mengasumsikan owner saja atau semua user.

## G.13 Reporting, export, dan analytics

Laporan minimum:

- Sales by period, outlet, cashier, product, category, payment method, customer.
- Sales return/refund/void.
- Product performance dan margin.
- Stock on hand, stock card, valuation, aging, low stock, expiry.
- Purchase/PO/GR dan supplier performance.
- AR/AP aging dan statement.
- Cash movement, shift reconciliation, bank reconciliation.
- General ledger, trial balance, P&L, balance sheet, cash flow.
- Employee attendance dan commission.
- Subscription, entitlement, usage, dan billing.

Export:

- Asynchronous export job untuk dataset besar.
- Format sesuai kebutuhan (CSV/XLSX/PDF) dengan permission.
- Workspace/outlet scope dan filter harus sama dengan report.
- File download URL harus berumur terbatas dan aksesnya diverifikasi.
- Status queued/processing/completed/failed.
- Row limit, timeout, chunking, dan audit.
- Jangan mengirim seluruh dataset besar dalam synchronous HTTP request.

## G.14 SaaS subscription dan entitlement — keputusan belum final

Sistem harus mendukung:

- Plan, plan features, subscription, invoice, payment, entitlement.
- Trial, active, past_due, grace, free, cancelled, expired, restricted sesuai state machine.
- Upgrade/downgrade.
- Renewal dan payment failure.
- Usage meter.
- Feature/quantity limits.
- Grace period dan cancellation policy yang configurable.
- Workspace data retention dan export saat subscription berakhir.
- Audit perubahan plan/entitlement.

Informasi produk yang pernah dibahas dan masih perlu konfirmasi:

- Target harga Rp30.000 per bulan.
- Trial 7 hari.
- Usulan Free: 1 admin, maksimal 2 employee, 1 outlet, 100 transaksi sukses/workspace/bulan.
- Trial berakhir: turun ke Free pernah direkomendasikan, tetapi belum menjadi keputusan final.
- Premium yang pernah diusulkan: multi-outlet, lebih banyak employee, advanced reports/export, offline sync, external API/webhook, advanced accounting, approval, advanced inventory, analytics.

Jangan hard-code angka atau menganggap harga final. Semua limit harus dihitung server-side. Histori transaksi tidak boleh dihapus ketika kuota habis. Definisi transaksi yang dihitung—termasuk refund, bon, partial payment, dan offline transaction—harus diputuskan dan didokumentasikan.

## G.15 Deployment, operations, dan release

Development:

- Laravel Sail / Docker Compose sesuai repository.
- Persistent volumes untuk database dan broker.
- Health checks dan dependency readiness.
- `.env` lokal; jangan commit secret.
- Jangan menghapus volume ketika membersihkan container tanpa konfirmasi dan backup.
- Migration dan seed harus repeatable pada environment baru.

Production:

- Image aplikasi hardened.
- TLS.
- Secret manager/environment secrets.
- Least privilege.
- Resource limits.
- Dedicated queue workers.
- Queue retry, timeout, DLQ, monitoring.
- Log rotation dan structured logging.
- Health/readiness/liveness checks.
- Database backup dan restore drill.
- Broker backup/recovery sesuai kebutuhan.
- Deployment rollback dan migration compatibility.
- Monitoring MySQL, Redis, RabbitMQ, worker, API latency, error rate, queue depth, sync backlog, webhook failure.
- Alert untuk payment mismatch, stuck outbox, DLQ growth, stock reconciliation mismatch, backup failure.

Release A–E pernah disebut tetapi definisi dan acceptance criteria belum dikunci. Jangan menebak isi release; minta keputusan produk atau petakan dari roadmap repository.

## G.16 Entitas konseptual tambahan untuk diaudit

Daftar berikut adalah kandidat domain, bukan instruksi membuat seluruh tabel secara membabi buta:

- product_attributes, product_attribute_values
- product_barcodes
- product_bundles, product_bundle_items
- product_modifiers, modifier_options
- price_lists, product_prices, price_rules
- promotions, promotion_conditions, promotion_actions
- tax_rules, tax_rates
- sale_returns, sale_return_items, refunds
- stock_reservations, stock_batches, stock_serials
- stock_transfer_approvals
- purchase_requisitions, purchase_requisition_items
- supplier_products, supplier_quotations, supplier_quotation_items
- goods_receipt_discrepancies
- supplier_invoices, supplier_invoice_items, supplier_credit_notes
- payment_allocations
- bank_statements, bank_reconciliations
- general_ledger_entries / ledger projections
- customer_segments, loyalty_tiers, loyalty_point_ledger
- employee_schedules, attendance_corrections, leave_requests
- commission_plans, commission_entries
- approval_policies, approval_steps
- restaurant_tables, reservations, kitchen_tickets, kitchen_ticket_items
- service_bookings, service_resources
- bills_of_materials, production_orders, production_consumptions
- assets, asset_maintenance_records
- device_registrations, sync_cursors, sync_conflicts
- webhook_subscriptions, webhook_delivery_attempts
- export_jobs
- notification_preferences
- subscription_invoices, subscription_payments, usage_counters

Sebelum migration:

1. Periksa apakah tabel/relasi setara sudah ada.
2. Tentukan aggregate ownership dan workspace scope.
3. Tentukan unique constraints, FK, indexes, soft-delete/archive policy.
4. Tentukan retention dan audit.
5. Hindari duplikasi tabel dengan nama berbeda tetapi fungsi sama.

## G.17 API contract inventory tambahan

Endpoint berikut bersifat konseptual. Ikuti pola route dan versioning repository; jangan membuat duplikat:

- Catalog: product variants, barcodes, price lists, promotions, modifiers, bundles.
- POS: hold/resume, cancel/void, returns, refunds, receipts, quotation.
- Inventory: reservations, batches, serials, valuation, low-stock alerts, transfers/approvals.
- Procurement: requisitions, RFQ, quotations, PO approvals, GR discrepancies, supplier invoices, supplier payments, purchase returns.
- Finance: financial accounts, transfers, expenses, cash-in/out, payment allocations, bank reconciliation.
- Accounting: COA, journals, ledger, trial balance, P&L, balance sheet, cash flow, period close.
- Customer: statements, credit policy, segments, loyalty tiers, points ledger, voucher redemption.
- HR: schedules, attendance, correction, leave, commission plans/entries.
- Business-specific: tables/KDS, bookings, BOM/production, assets.
- Integrations: API keys/scopes, webhook subscriptions/deliveries, provider configs, reconciliation.
- SaaS: plans, subscriptions, invoices, entitlements, usage, billing webhooks.
- Operations: export jobs, notifications/preferences, device registration, sync conflicts/status.

Setiap endpoint wajib memiliki:

- Authentication dan authorization.
- Workspace/outlet/warehouse scoping.
- Validation dan domain error code.
- Idempotency untuk operasi yang dapat diulang.
- Pagination/filter/sort yang aman.
- Rate limit sesuai risiko.
- OpenAPI schema dan contoh request/response.
- Audit untuk perubahan sensitif.

## G.18 Event domain tambahan

Pertimbangkan event berikut sesuai modul yang benar-benar diaktifkan:

- ProductVariantCreated, ProductPriceChanged, BarcodeAssigned.
- PromotionActivated, VoucherRedeemed.
- SaleHeld, SaleResumed, SaleVoided, SaleReturned, RefundCreated.
- StockReserved, StockReservationReleased, StockLow, StockExpired.
- StockTransferSubmitted, StockTransferApproved, StockTransferDispatched, StockTransferReceived.
- PurchaseRequisitionSubmitted, SupplierQuotationReceived, PurchaseOrderApproved.
- GoodsReceiptPartiallyApproved, GoodsReceiptApproved, SupplierInvoiceRecorded.
- SupplierPaymentRecorded, PurchaseReturnCreated.
- ReceivableCreated, ReceivablePaymentReceived, PayableDue.
- BankReconciliationCompleted, AccountingPeriodClosed.
- AttendanceRecorded, AttendanceCorrected, CommissionCalculated.
- ApprovalRequested, ApprovalApproved, ApprovalRejected.
- BookingCreated, KitchenTicketCreated, ProductionOrderCompleted.
- SyncBatchAccepted, SyncConflictDetected, SyncBatchCompleted.
- WebhookDeliveryFailed, ExportCompleted, ExportFailed.
- SubscriptionTrialEnding, SubscriptionChanged, UsageLimitReached.

Semua event:

- Memiliki event ID, aggregate ID, workspace ID, occurred_at, schema version, correlation/trace ID.
- Tidak membawa secret atau data sensitif yang tidak diperlukan.
- Diproses idempotently.
- Dipublikasikan melalui transactional outbox bila terkait commit database.
- Memiliki retry/DLQ/monitoring bila asynchronous.

## G.19 Acceptance criteria tambahan per domain

### POS dan katalog

- Harga, pajak, diskon, dan total dihitung server-side dan snapshot.
- Variant/barcode/unit diuji untuk validasi dan uniqueness.
- Split payment harus tepat sama dengan total tagihan.
- Hold/resume, cancel, void, return, refund, dan reprint memiliki permission dan audit.
- Minimum order diuji pada cart dan checkout server-side.
- Duplicate checkout tidak menghasilkan sale/payment/stock movement ganda.

### Inventory

- Ledger dan balance dapat direkonsiliasi.
- Transfer, receiving, adjustment, opname, reservation, batch, dan expiry memiliki state transition yang sah.
- Concurrency test mencegah oversell sesuai policy.
- Refund/restock mengacu pada kondisi barang dan approval.

### Procurement

- MOQ line, order MOQ, MOV, dan order multiple diuji terpisah.
- Partial receiving dan discrepancy tidak menaikkan stok melebihi accepted quantity.
- PO, GR, supplier invoice, AP, payment, dan return dapat direkonsiliasi.
- Override memiliki reason, permission, snapshot, dan approval jika diperlukan.

### Finance dan accounting

- AR/AP mendukung pembayaran parsial dan allocation jika diaktifkan.
- Journal debit = credit.
- General ledger dan laporan keuangan cocok dengan journal posted.
- Period close mencegah perubahan tanpa permission.
- Bank reconciliation menampilkan unmatched/matched/discrepancy.

### HR dan approval

- Clock-in/out menghitung durasi dengan timezone, shift, break, dan correction.
- Maker tidak dapat menjadi checker pada request yang sama.
- Commission diuji untuk gross/net, refund, void, dan periode.
- Lokasi absensi hanya dikumpulkan sesuai policy dan permission.

### Payment dan integration

- Invalid signature, amount mismatch, currency mismatch, replay, duplicate, late callback, dan out-of-order event diuji.
- Payment status dan sale status tidak tercampur.
- QRIS statis tidak dianggap otomatis memiliki callback.
- Provider hanya diakses melalui adapter dan API resmi.

### Offline dan operations

- Device offline menyimpan operasi lokal dengan UUID.
- Backend down tidak membuat client mengklaim server acceptance.
- RabbitMQ down tidak menghilangkan local outbox.
- Consumer ACK setelah DB commit.
- Retry, DLQ, reconciliation, sync conflict, dan duplicate batch diuji.
- Backup dapat direstore pada environment uji.

## G.20 Keputusan produk yang wajib tetap terbuka

Jangan mengunci melalui kode tanpa persetujuan:

1. Harga final dan basis penagihan subscription.
2. Trial 7 hari dan kebijakan setelah trial.
3. Kuota Free (admin, employee, outlet, transaksi).
4. Definisi transaksi yang dihitung untuk billing.
5. Provider pembayaran pertama, merchant ownership, biaya, dan kontrak.
6. Penerima setiap notifikasi.
7. Aturan pajak, service charge, rounding, dan settlement.
8. Kebijakan overselling, stock reservation, dan conflict offline.
9. Kebijakan refund/restock dan voucher/points reversal.
10. Metode costing inventory.
11. Aturan payroll dan lingkup HR.
12. Detail release A–E.
13. Modul bisnis mana yang masuk paket Free/Premium.
14. Retensi data dan kebijakan export saat subscription berakhir.

## G.21 Instruksi tambahan untuk coding agent

- Pertahankan semua fitur yang sudah ada dan jangan menghapus endpoint, migration, model, atau perilaku yang masih dipakai tanpa rencana migrasi yang disetujui.
- Mulai dengan audit; jangan langsung membangun ulang modul.
- Untuk setiap fitur, tulis status, file yang diubah, migration, API, permission, event, test, risiko, dan keputusan yang masih diperlukan.
- Implementasikan satu level pada satu waktu sesuai urutan dependency.
- Jangan mengklaim fitur selesai jika hanya ada model atau CRUD tanpa business rules, authorization, transaction consistency, tests, dan dokumentasi.
- Jangan membuat semua modul business-specific aktif secara default.
- Jangan menganggap daftar entitas dan endpoint konseptual sebagai instruksi membuat semuanya sekaligus.
- Jika spesifikasi bertentangan dengan repository, jelaskan konflik, dampak, dan opsi migrasi sebelum mengubah perilaku.
- Setelah level selesai, jalankan test yang relevan dan laporkan hasil aktual, termasuk test yang gagal atau belum dijalankan.
