# Web Administrasi KKM — Desa Sumbersari

Aplikasi web internal untuk menggantikan lembar presensi, logbook, catatan policy
brief, dan checklist tagihan KKM Mandiri Integrasi UIN Maulana Malik Ibrahim Malang
di Desa Sumbersari, Kec. Udanawu, Kab. Blitar.

| | |
|---|---|
| **Periode KKM** | 27 Desember 2026 – 5 Februari 2027 (41 hari, 6 minggu) |
| **Peserta** | 15 mahasiswa (13 Teknik Informatika, 2 Hukum Keluarga Islam) |
| **DPL** | Shoffin Nahwa Utama, S.Kom., M.T. |
| **Admin** | Sri Mustika Indah Permata Putri (Sekretaris) |
| **Ketua** | Muhammad Faiz Lidinillah |
| **Stack** | HTML + CSS + JavaScript (ES modules, tanpa build) · Supabase · Cloudflare Pages |
| **Status** | Fase 0–4 selesai — semua modul aplikasi jadi |

---

## 1. Keputusan yang sudah final

| # | Keputusan | Nilai |
|---|---|---|
| 1 | Hosting | **Cloudflare Pages** (gratis, bandwidth tak terbatas, 500 build/bulan) |
| 2 | Database & Auth | **Supabase** (PostgreSQL + Auth + RLS), region **Singapore** |
| 3 | Lokasi proyek | `D:\SEMESTER 5\KKM` |
| 4 | Nama proker | Istilah laporan PDF: Development Desa / Pendidikan / Development dan Pertanian |
| 5 | Program studi | `2406…` = Teknik Informatika · `2402…` = Hukum Keluarga Islam |
| 6 | NIM Nadya | **240605110166** (template sempat salah tulis …183) |
| 7 | Berita Acara / Surat Mitra / Form Penilaian Mitra | **Tidak masuk web** (butuh tanda tangan basah & cap) |
| 8 | Status "A" | Hanya Admin. Anggota tidak bisa menimpa A di hari yang sama |
| 9 | "Belum mengisi" | Status terpisah dari A, ditampilkan di rekap Admin |
| 10 | Verifikasi email Supabase | **Tidak diaktifkan** (hindari batas kirim); ganti dengan persetujuan Admin |
| 11 | Foto/video | Tidak disimpan di web; hanya tautan Google Drive di kolom "bukti" |
| 12 | Ekspor PDF/Excel | Dibuat di browser (jsPDF + AutoTable, SheetJS) |

### Belum final (menunggu DPL)
- Rumus persentase kehadiran (usulan awal: H ÷ hari berjalan).
- Apakah rekap digital diterima menggantikan lembar bertanda tangan.
- Nama domain (subdomain `*.pages.dev` sudah cukup).

---

## 2. Struktur folder

```
D:\SEMESTER 5\KKM\
├─ README.md                 ← file ini
├─ supabase\
│   ├─ 01_schema.sql         ← tabel + RLS (jalankan pertama)
│   ├─ 02_seed.sql           ← referensi, checklist, rangkuman
│   ├─ 02_seed_peserta.local.sql  ← 15 peserta (LOKAL, tidak di-commit)
│   ├─ 03_admin.sql          ← angkat Sekretaris jadi Admin
│   └─ 99_reset.sql          ← ⚠️ hapus semua (hanya saat pengembangan)
└─ site\                     ← folder yang di-deploy ke Cloudflare Pages
    ├─ index.html            (masuk)                  ✅
    ├─ daftar.html           (registrasi)             ✅
    ├─ menunggu.html         (menunggu persetujuan)   ✅
    ├─ beranda.html                                   ✅
    ├─ presensi.html                                  ✅
    ├─ logbook.html                                   ✅
    ├─ _headers              (header keamanan)        ✅
    ├─ robots.txt                                     ✅
    ├─ assets\logo-trivela.png, logo-mark.png, icon-128.png  ✅
    ├─ css\style.css         (warna TRIVELA, mobile)  ✅
    └─ js\
        ├─ config.js         ← isi URL & anon key di sini
        ├─ supabase.js, auth.js, guard.js, ui.js, nav.js  ✅
        ├─ lib\data.js, export.js                        ✅
        └─ pages\login.js, daftar.js, menunggu.js, beranda.js,
                  presensi.js, logbook.js, policy-brief.js   ✅
                  admin-anggota.js, admin-presensi.js, admin-ekspor.js,
                  admin-logbook.js, admin-checklist.js,
                  admin-policy-brief.js                      ✅

Halaman admin (semua aktif):
    admin\anggota.html        setujui & kelola akun      ✅
    admin\presensi.html       harian/mingguan/periode    ✅
    admin\logbook.html        pantau & kunci entri       ✅
    admin\policy-brief.html   catatan semua proker       ✅
    admin\checklist.html      tagihan dokumen            ✅
    admin\ekspor.html         cadangan & dokumen         ✅
```

---

## 3. Data peserta (sumber: surat LP2M + Notulen Rapat 2)

| No | Nama | NIM | Prodi | Divisi | Proker |
|---:|---|---|---|---|---|
| 1 | Muhammad Faiz Lidinillah | 240605110043 | TI | Ketua | Development Desa |
| 2 | Maulvi Ilmullah Faturrahman Al Afghani | 240605110114 | TI | Humas | Development Desa |
| 3 | Agni Galuh Essa Vandriya | 240605110183 | TI | Bendahara | Pendidikan |
| 4 | Moh. Azka Fariqi | 240605110257 | TI | Acara | Pendidikan |
| 5 | Mochammad Zidney Mas'ariellah | 240605110011 | TI | PDD | Development dan Pertanian |
| 6 | Alia Julyanti | 240605110165 | TI | Acara | Development dan Pertanian |
| 7 | Muhammad Irzya Tirtana | 240605110056 | TI | Perkap | Development dan Pertanian |
| 8 | Ahmad Zamroni | 240605110216 | TI | Perkap | Development dan Pertanian |
| 9 | **Sri Mustika Indah Permata Putri** | 240605110159 | TI | **Sekretaris** | Pendidikan |
| 10 | Rafiq Alhariri Andriansyah | 240605110178 | TI | Humas | Development dan Pertanian |
| 11 | Moh. Wirdiyan Wadudi | 240605110248 | TI | Perkap | Development Desa |
| 12 | Muhammad Refki Andesta | 240605110232 | TI | Acara | Pendidikan |
| 13 | Nadya Clarissa Azzahra | 240605110166 | TI | PDD | Development Desa |
| 14 | Donna Nathaniel Putri | 240205110295 | HKI | Humas | Development Desa |
| 15 | Maghfira Fasyadina | 240205110298 | HKI | PDD | Pendidikan |

Pembagian 5-5-5 per proker dan 1-1-1-3-3-3-3 per divisi sudah dicek konsisten.

---

## 4. Cara menyiapkan database (sekali saja)

1. Buat proyek Supabase baru → region **Southeast Asia (Singapore)**.
2. Buka **SQL Editor** → tempel isi `supabase/01_schema.sql` → **Run**.
3. Tempel `supabase/02_seed.sql` → **Run** (tabel referensi & checklist).
4. Tempel `supabase/02_seed_peserta.local.sql` → **Run** (15 peserta).
   File ini **tidak ada di GitHub** karena berisi nama + NIM asli; salin dari
   laptop Anda saat menyiapkan proyek di komputer lain.
5. Authentication → Providers → **Email**: matikan *Confirm email*.
   Authentication → **disable** provider Google/GitHub (jangan dipakai).
6. Daftarkan Sekretaris lewat halaman web (nanti setelah Fase 1), lalu jalankan
   `supabase/03_admin.sql` di SQL Editor.
7. Uji: `select count(*) from public.peserta_terdaftar;` harus 15 baris.

> Untuk mengulang dari nol: jalankan `99_reset.sql`, hapus user di
> Authentication, lalu ulangi langkah 2–5.

---

## 5. Menjalankan di komputer (pratinjau lokal)

Jalankan server statis sederhana — tidak perlu Node, build, atau XAMPP:

```powershell
cd "D:\SEMESTER 5\KKM\site"
python -m http.server 5500
```

Lalu buka <http://127.0.0.1:5500>. Selama `site/js/config.js` masih kosong,
halaman masuk akan menampilkan pesan "Aplikasi belum terhubung ke database".

### Mengisi koneksi database

1. Buka Supabase → **Project Settings → API**.
2. Salin **Project URL** dan kunci **anon / publishable**.
3. Isi di `site/js/config.js`:

```js
export const SUPABASE_URL = 'https://xxxxxxxx.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOi...';
```

Jangan pernah memakai kunci `service_role` di file ini.

### Deploy ke Cloudflare Pages

Situs produksi: **<https://kkm-cushy.pages.dev>**

Proyek Cloudflare Pages `kkm-cushy` (akun `mustikapermata17@gmail.com`) dibuat
lewat unggah langsung (*Direct Upload*), bukan lewat integrasi Git. Artinya
`git push` **tidak** otomatis memperbarui situs.

Untuk memperbarui situs setelah kode berubah:

```powershell
# sekali saja: pasang wrangler
npm install wrangler

# login (sekali per sesi; browser akan terbuka)
npx wrangler login

# unggah ulang folder site
npx wrangler pages deploy "D:\SEMESTER 5\KKM\site" `
  --project-name kkm-cushy --branch main --commit-dirty=true
```

Bila muncul galat `Access to the path 'D:\node_modules\.cache\wrangler' is denied`
(Node dipasang di `D:\` yang hanya-baca), arahkan cache ke folder lain:

```powershell
$env:WRANGLER_CACHE_DIR = "$env:LOCALAPPDATA\wrangler-cache"
```

Deployment lama tetap tersimpan di tab *Deployments* dan bisa dikembalikan
(*Rollback*) kapan saja.

> Repo ini **publik**, karena itu `02_seed_peserta.local.sql` (nama + NIM asli)
> tidak ikut di-commit. Bila ingin repo privat: GitHub → **Settings** →
> **General** → *Danger Zone* → **Change visibility** → Private.

---

## 6. Aturan keamanan yang berlaku (ditegakkan database)

| Tabel | Anggota aktif | Admin |
|---|---|---|
| `profiles` | lihat diri sendiri; **tidak bisa** ubah apa pun | lihat & ubah data keanggotaan, **tidak bisa** ubah `role` |
| `attendance` | lihat sendiri; isi/ubah **hari ini** (H/I/S); tidak bisa A | semua tanggal, semua status |
| `logbook` | lihat sendiri; tambah ≤ hari ini; ubah/hapus jika belum dikunci | semua operasi, kunci logbook |
| `pb_notes` | lihat & tulis untuk proker sendiri; ubah/hapus milik sendiri | semua |
| `pb_rangkuman` | lihat & ubah proker sendiri; **tidak bisa hapus** | semua |
| `tagihan_checklist` | tidak ada akses | semua |
| `peserta_terdaftar` | tidak ada akses | lewat fungsi `admin_daftar_peserta()` |

Tambahan pengaman:
- Akun `pending` / `nonaktif` **tidak bisa** menulis atau membaca data orang lain.
- Izin/Sakit wajib punya alasan (constraint `catatan_wajib`).
- Tanggal presensi selalu **WIB** dari server, bukan jam perangkat.
- `service_role` key tidak pernah dipakai di web. Hanya `anon` key yang publik.

---

## 7. Rencana pengerjaan

| Fase | Isi | Hasil |
|---|---|---|
| **0** ✅ | Skema SQL + seed + RLS | Database siap, 15 peserta terdaftar |
| **1** ✅ | `config`, `guard`, CSS TRIVELA, masuk, daftar, menunggu, beranda | Bisa registrasi & login |
| **2** ✅ | Presensi (H/I/S, kunci harian, A oleh Admin) + logbook (draf otomatis) | Fitur harian jalan |
| **3** ✅ | Admin: persetujuan anggota, rekap harian/mingguan/periode, koreksi, ekspor PDF & Excel | Rekap & cetak |
| **4** ✅ | Policy brief (anggota + admin), checklist tagihan, pantau & kunci logbook | Semua modul lengkap |
| **5** | Uji 15 skenario, deploy Cloudflare, latihan anggota | Go-live |
| **5** | Uji 15 skenario, deploy, latihan anggota | Go-live |

Target go-live **27 Desember 2026**. Cadangan jika terlambat: Google Form/Sheets.

---

## 8. Catatan operasional

- **Backup mingguan wajib.** Paket gratis Supabase tidak punya backup otomatis.
  Admin menekan "Ekspor seluruh data" tiap minggu → simpan ke Google Drive.
- **Proyek Supabase dijeda setelah 7 hari tanpa aktivitas database.** Selama KKM
  aman karena dipakai harian. Supaya tetap hidup saat libur, ada penjaga
  otomatis: `.github/workflows/jaga-supabase.yml` mengirim query sungguhan
  setiap 5 hari lewat GitHub Actions (gratis untuk repo publik, jalan di
  server GitHub, laptop tidak perlu menyala).
  - Cek riwayat: tab **Actions** → *Jaga Supabase tetap aktif*.
  - Jalankan manual: **Actions** → *Jaga Supabase tetap aktif* → **Run workflow**.
  - Bila suatu saat workflow dinonaktifkan GitHub (repo sepi 60 hari), cukup
    buka aplikasi KKM sekali — login anggota sudah dihitung aktivitas database.
  - Bila proyek sudah telanjur dijeda: Supabase Dashboard → pilih proyek →
    **Resume project**. Data tidak hilang, tersedia sampai 1 tahun.
  - Query-nya hanya membaca tabel referensi publik (prodi, divisi, proker,
    jenis tagihan), jadi tidak menyentuh data peserta. Versi SQL manual:
    `supabase/ping.sql`.
- **Netlify/Cloudflare hanya menyajikan file statis** — tidak ada server yang
  harus menyala. Laptop hanya dipakai saat mengubah kode & deploy.
- Kunci `anon` boleh publik. **Jangan pernah** menaruh `service_role` di repo.

---

## 9. Aset yang masih ditunggu

- [ ] Logo TRIVELA (SVG/PNG) — ada di `LOGO RESMI TRIVELA.pdf`, perlu diekstrak
- [ ] Konfirmasi DPL: format PDF & rumus persentase
- [ ] Domain (opsional)
