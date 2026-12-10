# ATLAS (Aplikasi Terpadu pengeLolaan dAta SDG's)

**ATLAS** (*Aplikasi Terpadu pengeLolaan dAta SDG's*) adalah aplikasi web untuk pengelolaan data indikator, target tahunan (2025-2030), realisasi semesteran (2026-2030), penerbitan dokumen eviden resmi (PDF dan Word `.docx`), serta ekspor data terstandar bagi **Badan Kepegawaian dan Pengembangan Sumber Daya Manusia (BKPSDM) Kota Pekalongan**.

Aplikasi ini dibangun dengan **Next.js (App Router) + TypeScript + Tailwind CSS**, siap di-push ke GitHub dan di-deploy langsung ke **Vercel**.

---

## Fitur Utama

1. **Dashboard Perbandingan Lintas Tahun & Semester**
   - Perbandingan **antar semester dalam tahun terpilih** (Semester 1 vs Semester 2) dilengkapi persentase **capaian dari target** dan tabel scrollable dengan sticky header.
   - Perbandingan **antar tahun (2025-2030)** per indikator maupun rekap lintas tahun.
   - Ringkasan kelengkapan indikator aktif per Bidang dan per Tujuan SDG's.
2. **Pembatasan Hak Akses Admin vs Operator Bidang**
   - **Admin Renval**: akses penuh ke seluruh halaman (Dashboard, Input Realisasi, Target & Master, Dokumen Eviden, Ekspor & Integrasi, dan Pengaturan), membuka/menutup periode penginputan, serta mengatur status aktif/nonaktif indikator.
   - **Operator Bidang** (`mp`, `pip`, `bangkom`, `renval`): hanya dapat mengakses **Dashboard**, **Input Realisasi** (khusus bidangnya pada periode yang dibuka Admin), dan **Target** (bisa diizinkan atau ditutup oleh Admin dari menu Pengaturan).
3. **Kontrol Periode Aktif & Status Indikator Aktif/Nonaktif**
   - Admin dapat mengaktifkan atau menonaktifkan periode input (`2026 Semester 1` s.d. `2030 Semester 2`) dari menu Pengaturan maupun langsung dari bilah kontrol di halaman Input Realisasi.
   - Admin dapat menandai indikator sebagai **Aktif** atau **Nonaktif** (beserta alasan tidak relevan) agar operator tahu indikator mana yang perlu diisi.
4. **Input Realisasi Ringkas (1 Keterangan) & Detail**
   - Tersedia tampilan **Tabel Ringkas** (input inline dengan sticky header, 1 kolom keterangan per indikator, dan tombol **Simpan Semua**) maupun tampilan **Kartu Detail**.
   - Mendukung perhitungan otomatis untuk satuan `Persen`, `Orang`, `Rupiah`, `Rasio`, dan `Ada/Tidak Ada`.
5. **Generator Dokumen Eviden Resmi (Khusus Admin)**
   - Format A4 resmi dengan Kop BKPSDM, tabel `#0F2958`, highlight `#FCD269`, sumber data, dan blok tanda tangan Kepala BKPSDM.
   - Mendukung cetak **PDF** serta unduh **Word (`.docx`)** satuan maupun bundel, dengan pilihan mode **TTE SRIKANDI (`${ttd_pengirim}`)**, **Tanda Tangan Basah**, dan **Preview QR BSrE**.
6. **Ekspor, Quick-Copy & Kesiapan Chrome Extension (Khusus Admin)**
   - **Quick-Copy 1-Klik** dengan tabel sticky header untuk menyalin Pembilang, Penyebut, Hasil, Definisi, dan Keterangan.
   - **Payload JSON Terstandar** (`sip-sdgs-bkpsdm-extension-v1`) yang juga tersedia pada `window.__SDGS_EXTENSION_PAYLOAD__` untuk integrasi Chrome Extension.
   - **Ekspor/Impor Excel (`.xlsx`) 3 Sheet**, **CSV**, dan **Backup JSON**.

---

## Akun Default

Semua akun awal menggunakan PIN **`1234`** (dapat diubah oleh Admin di menu **Pengaturan**):

| Peran / Bidang | Username | PIN | Akses |
|---|---|---|---|
| Admin Renval | `admin` | `1234` | Semua menu, kontrol periode, status indikator, eviden, ekspor, akun |
| Operator Bidang MP | `mp` | `1234` | Dashboard, Input Realisasi `Bidang MP`, Target (sesuai izin Admin) |
| Operator Bidang PIP | `pip` | `1234` | Dashboard, Input Realisasi `Bidang PIP`, Target (sesuai izin Admin) |
| Operator Bidang Bangkom | `bangkom` | `1234` | Dashboard, Input Realisasi `Bidang Bangkom`, Target (sesuai izin Admin) |
| Operator Renval | `renval` | `1234` | Dashboard, Input Realisasi `Renval`, Target (sesuai izin Admin) |

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.

---

## Deploy ke GitHub & Vercel (dengan Supabase Cloud)

1. Push seluruh repository ini ke GitHub (file `.env.local` otomatis diabaikan oleh `.gitignore`).
2. Buka [Vercel](https://vercel.com), pilih **Add New Project**, lalu hubungkan ke repository GitHub Anda.
3. Pada bagian **Environment Variables**, tambahkan 2 variabel berikut:
   - `NEXT_PUBLIC_SUPABASE_URL` = URL proyek Supabase Anda
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = Publishable Key proyek Supabase Anda
4. Klik **Deploy**.

### Arsitektur Keamanan Database Supabase

- Seluruh tabel publik (`atlas_settings`, `atlas_indicators`, `atlas_targets`, `atlas_realisasi`) mengaktifkan **Row Level Security (RLS)** dengan akses baca saja dari API publik.
- Akun (`private.atlas_accounts` dengan hashing PIN `bcrypt`) dan sesi (`private.atlas_sessions`) disimpan pada skema `private` yang tidak terekspos ke Data API.
- Seluruh operasi tulis/ubah data diproses melalui fungsi RPC PostgreSQL terverifikasi sesi dan peran (`Admin Renval` vs `Operator Bidang`) serta periode input aktif.
