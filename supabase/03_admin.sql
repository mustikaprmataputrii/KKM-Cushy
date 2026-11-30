-- =====================================================================
--  MENGANGKAT ADMIN
--  Jalankan SETELAH Sekretaris mendaftar lewat halaman Daftar.
--  Cukup sekali. Peran Admin TIDAK bisa diberikan lewat tampilan web.
-- =====================================================================

-- 1. Pastikan akunnya sudah ada dan berstatus pending/aktif
select nim, full_name, email, role, status
  from public.profiles
 where nim = '240605110159';     -- Sri Mustika Indah Permata Putri

-- 2. Angkat menjadi Admin sekaligus aktifkan
update public.profiles
   set role   = 'admin',
       status = 'aktif'
 where nim = '240605110159';

-- 3. Verifikasi
select nim, full_name, role, status
  from public.profiles
 where role = 'admin';

-- =====================================================================
--  Catatan:
--  - Setelah dijalankan, baris checklist 5 jenis tagihan per anggota
--    untuk Admin tidak dibuat otomatis (trigger hanya jalan saat status
--    berubah menjadi 'aktif' lewat UPDATE; langkah 2 di atas memang UPDATE,
--    jadi trigger TETAP berjalan dan 5 baris itu akan dibuat).
--  - Admin tetap bisa mengisi presensi & logbook seperti anggota biasa.
-- =====================================================================
