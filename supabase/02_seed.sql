-- =====================================================================
--  DATA AWAL (SEED) - KKM DESA SUMBERSARI
--  Jalankan SETELAH 01_schema.sql
--
--  Sumber data:
--   - Nama, NIM, program studi : Template_Administrasi_KKM_Sumbersari.docx
--   - Divisi & proker          : Notulen Rapat Pertemuan 2
--   - Periode                  : 27 Des 2026 - 5 Feb 2027
--
--  Aman dijalankan ulang (ON CONFLICT). Tidak menghapus data yang ada.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. PROGRAM STUDI
-- ---------------------------------------------------------------------
insert into public.ref_prodi (nama, urutan) values
  ('Teknik Informatika',      1),
  ('Hukum Keluarga Islam',    2)
on conflict (nama) do nothing;

-- ---------------------------------------------------------------------
-- 2. DIVISI
-- ---------------------------------------------------------------------
insert into public.ref_divisi (nama, urutan) values
  ('Ketua',      1),
  ('Bendahara',  2),
  ('Sekretaris', 3),
  ('Acara',      4),
  ('Humas',      5),
  ('PDD',        6),
  ('Perkap',     7)
on conflict (nama) do nothing;

-- ---------------------------------------------------------------------
-- 3. PROGRAM KERJA
-- ---------------------------------------------------------------------
insert into public.ref_proker (nama, urutan) values
  ('Development Desa',            1),
  ('Pendidikan',                  2),
  ('Development dan Pertanian',   3)
on conflict (nama) do nothing;

-- ---------------------------------------------------------------------
-- 4. JENIS TAGIHAN
--    Mengikuti Checklist_Tagihan_KKM_Sumbersari.docx:
--      - halaman kelompok : 5 baris
--      - rekap anggota    : 5 kolom
-- ---------------------------------------------------------------------
insert into public.ref_jenis_tagihan (nama, cakupan, urutan) values
  ('policy_brief',   array['kelompok'],            1),
  ('video',          array['kelompok','anggota'],  2),
  ('publikasi',      array['kelompok','anggota'],  3),
  ('jurnal',         array['kelompok'],            4),
  ('sertifikat',     array['kelompok','anggota'],  5),
  ('logbook',        array['anggota'],             6),
  ('kontribusi_pb',  array['anggota'],             7)
on conflict (nama) do nothing;

-- 5. DAFTAR PESERTA
--    Data nama + NIM asli TIDAK disimpan di repositori publik.
--    Jalankan file lokal: 02_seed_peserta.local.sql

-- ---------------------------------------------------------------------
-- 6. BARIS CHECKLIST KELOMPOK (5 baris pertama dokumen checklist)
--    Baris per anggota dibuat otomatis oleh trigger saat akun disetujui.
-- ---------------------------------------------------------------------
insert into public.tagihan_checklist (jenis, cakupan)
select j.nama, 'kelompok'
  from public.ref_jenis_tagihan j
 where 'kelompok' = any (j.cakupan)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 7. RANGKUMAN POLICY BRIEF (satu baris per proker, isi menyusul)
-- ---------------------------------------------------------------------
insert into public.pb_rangkuman (proker)
select nama from public.ref_proker
on conflict (proker) do nothing;

commit;

-- ---------------------------------------------------------------------
-- VERIFIKASI
-- ---------------------------------------------------------------------
-- select proker, count(*) from public.peserta_terdaftar group by proker order by proker;
-- select divisi, count(*) from public.peserta_terdaftar group by divisi order by divisi;
-- select jenis, cakupan from public.ref_jenis_tagihan order by urutan;
-- select jenis, cakupan, count(*) from public.tagihan_checklist group by 1,2 order by 1;
