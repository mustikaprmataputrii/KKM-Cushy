/* =====================================================================
   PING DATABASE SUPABASE
   ---------------------------------------------------------------------
   Supabase gratis MENJEDA proyek setelah 7 hari tanpa aktivitas database.
   Query di bawah ini adalah aktivitas database sungguhan, jadi cukup
   untuk mencegah jeda. Datanya bukan data pribadi (hanya tabel referensi
   prodi/divisi/proker/jenis tagihan yang memang terbuka untuk publik).

   Cara pakai:
     1. Buka Supabase Dashboard -> SQL Editor -> New query.
     2. Tempel seluruh isi file ini.
     3. Klik Run. Hasil terakhir harus "aktif".

   Penjadwalan otomatis: .github/workflows/jaga-supabase.yml
   ===================================================================== */

select 'aktivitas' as sumber, now() as waktu_jalan;

select 'ref_prodi'         as tabel, count(*) as jumlah_baris from public.ref_prodi
union all
select 'ref_divisi'        as tabel, count(*) as jumlah_baris from public.ref_divisi
union all
select 'ref_proker'        as tabel, count(*) as jumlah_baris from public.ref_proker
union all
select 'ref_jenis_tagihan' as tabel, count(*) as jumlah_baris from public.ref_jenis_tagihan;

select 'aktif' as status, 'database terjaga' as keterangan;
