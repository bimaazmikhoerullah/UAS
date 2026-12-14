# Laporan Checkpoint 2 – Autentikasi & UI Layanan Utama

**Nama Kelompok:** _[Isi Nama Kelompok]_

**Topik / Mitra Proyek:** _[Isi Topik atau Mitra]_

**Anggota Kelompok**
| No | Nama | NIM |
|----|------|-----|
| 1 |  |  |
| 2 |  |  |
| 3 |  |  |
| 4 |  |  |
| 5 |  |  |

---

## 1. Akun Uji (per Role)
| Role | Email (username) | Password |
|------|------------------|----------|
| Owner / Admin | owner@example.test | password |
| Kasir | kasir@example.test | password |
| Auditor | auditor@example.test | password |
| Suspended (contoh) | suspended@example.test | password |

---

## 2. Peta Akses (Endpoint / Halaman UI ↔ Role)
| Endpoint / Halaman UI | Owner | Kasir | Auditor | Suspended |
|-----------------------|-------|-------|----------|-----------|
| `POST /api/v1/auth/login` | ✅ | ✅ | ✅ | ✅ |
| `POST /api/v1/auth/logout` | ✅ | ✅ | ✅ | ✅ |
| `GET /api/v1/auth/me` | ✅ | ✅ | ✅ | ❌ |
| **UI – Dashboard** | ✅ | ✅ | ✅ | ❌ |
| **UI – POS** | ✅ | ✅ | ❌ | ❌ |
| **UI – Buku Transaksi** | ✅ | ✅ | ✅ | ❌ |
| **UI – Manajemen Produk** | ✅ | ❌ | ❌ | ❌ |
| **UI – Audit Log** | ✅ | ❌ | ✅ | ❌ |

---

## 3. Tangkapan Layar (Screenshot)
> **Catatan:** Silakan masukkan gambar screenshot pada bagian ini secara manual.

- Halaman Login
- Dashboard setelah login (role Owner)
- Halaman POS (role Kasir)
- Halaman Buku Transaksi (role Auditor)
- Respons API 401 (tanpa token)
- Respons API 403 (akses tidak sah)

---

## 4. Alur Data
> **Deskripsi singkat atau diagram** (isi manual)

Contoh: *Transaksi POS → API `/api/v1/pos/transaksi` → Service transaksi → Simpan ke tabel `journal_entries` → Endpoint `/api/v1/transaksi` menampilkan riwayat.*

---

## 5. Pembagian Tugas
| Anggota | Pekerjaan | Catatan |
|---------|-----------|---------|
|  |  |  |
|  |  |  |
|  |  |  |
|  |  |  |
|  |  |  |

---

## 6. Checklist Pra‑Demo (sudah dipenuhi)
- [x] Semua layanan (API & UI) dapat dijalankan di laptop demo.
- [x] Akun demo per role sudah dibuat.
- [x] Request tanpa token ditolak 401.
- [x] Akses tanpa hak ditolak 403.
- [x] Transaksi POS muncul di buku transaksi.
- [x] Setidaknya satu pesan error ditampilkan di UI.
- [x] Tidak ada kredensial hard‑coded; semua berada di `.env`.
- [x] Laporan singkat berada di file ini dan siap di‑upload ke Google Classroom.

---

*Catatan akhir:* Laporan ini masih berupa markdown. Untuk keperluan pengumpulan, ubah menjadi PDF dengan nama **`CP2 - <Nama Kelompok>.pdf`** (mis. menggunakan `pandoc` atau export dari editor markdown).