-- =====================================================================
--  ⚠️  HAPUS SEMUA TABEL & FUNGSI PROYEK INI
--  Hanya untuk membangun ulang dari nol saat masih tahap pengembangan.
--  JANGAN dijalankan setelah ada data asli anggota.
--
--  Objek auth.users TIDAK dihapus oleh file ini.
--  Untuk pengujian ulang, hapus juga user di Dashboard > Authentication.
-- =====================================================================

begin;

drop trigger if exists profiles_seed_tagihan on public.profiles;
drop trigger if exists tagihan_upd   on public.tagihan_checklist;
drop trigger if exists pbr_upd       on public.pb_rangkuman;
drop trigger if exists pbn_upd       on public.pb_notes;
drop trigger if exists log_upd       on public.logbook;
drop trigger if exists att_upd       on public.attendance;

drop table if exists public.tagihan_checklist  cascade;
drop table if exists public.pb_rangkuman       cascade;
drop table if exists public.pb_notes           cascade;
drop table if exists public.logbook            cascade;
drop table if exists public.attendance         cascade;
drop table if exists public.profiles           cascade;
drop table if exists public.peserta_terdaftar  cascade;
drop table if exists public.ref_jenis_tagihan  cascade;
drop table if exists public.ref_proker         cascade;
drop table if exists public.ref_divisi         cascade;
drop table if exists public.ref_prodi          cascade;

drop function if exists public.admin_daftar_peserta()  cascade;
drop function if exists public.trg_seed_tagihan()      cascade;
drop function if exists public.handle_new_user()       cascade;
drop function if exists public.set_updated_at()        cascade;
drop function if exists public.my_proker()             cascade;
drop function if exists public.is_aktif()              cascade;
drop function if exists public.is_admin()              cascade;
drop function if exists public.hari_ini()              cascade;
drop function if exists public.periode_selesai()       cascade;
drop function if exists public.periode_mulai()         cascade;

drop trigger if exists on_auth_user_created on auth.users;

commit;
