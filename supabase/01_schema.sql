-- =====================================================================
--  WEB ADMINISTRASI KKM MANDIRI INTEGRASI - DESA SUMBERSARI
--  Skema database + Row Level Security
--
--  Versi    : 1.1
--  Dasar    : Laporan Perancangan v1.0, Lampiran A (direvisi)
--  Tanggal  : 30 November 2026
--
--  CARA PAKAI
--  1. Supabase > SQL Editor > New query
--  2. Tempel SELURUH isi file ini, klik Run
--  3. Lanjutkan dengan 02_seed.sql, lalu 03_admin.sql
--
--  Yang direvisi dari Lampiran A v1.0:
--   [R1] Tabel referensi (prodi/divisi/proker/jenis tagihan) menggantikan
--        CHECK yang di-hardcode di 4 tabel.
--   [R2] Daftar peserta resmi (whitelist NIM) -> nama/prodi/divisi/proker
--        tidak lagi diketik sendiri saat registrasi.
--   [R3] Trigger updated_at untuk tagihan_checklist (hilang di v1.0).
--   [R4] pb_rangkuman tidak lagi memakai FOR ALL (anggota tidak bisa hapus).
--   [R5] role dikunci lewat hak kolom: Admin tidak bisa mengangkat admin lain.
--   [R6] Semua kebijakan anggota memeriksa is_aktif(); akun nonaktif = 0 akses.
--   [R7] Logbook tidak boleh bertanggal masa depan.
--   [R8] Status A tidak bisa ditimpa anggota pada hari yang sama.
--   [R9] Izin/Sakit wajib beralasan (constraint di database).
--   [R10] Periode KKM disimpan di 2 fungsi, bukan diulang di 6 kebijakan.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. TABEL REFERENSI
-- ---------------------------------------------------------------------
create table if not exists public.ref_prodi (
  nama   text primary key,
  urutan int  not null default 0
);

create table if not exists public.ref_divisi (
  nama   text primary key,
  urutan int  not null default 0
);

create table if not exists public.ref_proker (
  nama   text primary key,
  urutan int  not null default 0
);

-- cakupan: daftar cakupan yang berlaku untuk jenis tagihan ini
--   '{kelompok}'         -> hanya baris kelompok
--   '{anggota}'          -> satu baris per anggota (dibuat otomatis saat disetujui)
--   '{kelompok,anggota}' -> keduanya
create table if not exists public.ref_jenis_tagihan (
  nama    text primary key,
  cakupan text[] not null default '{}',
  urutan  int    not null default 0
);

-- Daftar peserta resmi (dari surat LP2M). Tidak dapat dibaca pengguna biasa.
create table if not exists public.peserta_terdaftar (
  nim         text primary key check (nim ~ '^[0-9]{12}$'),
  nama        text not null,
  prodi       text not null references public.ref_prodi(nama) on update cascade,
  divisi      text not null references public.ref_divisi(nama) on update cascade,
  proker      text not null references public.ref_proker(nama) on update cascade,
  sudah_daftar boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. TABEL PROFIL
--    Dibuat lebih dulu karena is_admin() / is_aktif() / my_proker()
--    membaca tabel ini, dan PostgreSQL memvalidasi isi fungsi saat dibuat.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null,
  nim        text not null unique check (nim ~ '^[0-9]{12}$'),
  email      text not null unique,
  prodi      text references public.ref_prodi(nama)  on update cascade,
  divisi     text references public.ref_divisi(nama) on update cascade,
  proker     text references public.ref_proker(nama) on update cascade,
  role       text not null default 'anggota' check (role in ('anggota','admin')),
  status     text not null default 'pending' check (status in ('pending','aktif','nonaktif')),
  created_at timestamptz not null default now(),
  constraint email_uin check (email = nim || '@student.uin-malang.ac.id')
);

-- ---------------------------------------------------------------------
-- 3. FUNGSI BANTU
-- ---------------------------------------------------------------------
create or replace function public.periode_mulai() returns date
language sql immutable as $$ select date '2026-12-27' $$;

create or replace function public.periode_selesai() returns date
language sql immutable as $$ select date '2027-02-05' $$;

-- Tanggal WIB (bukan tanggal perangkat pengguna)
create or replace function public.hari_ini() returns date
language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role = 'admin' and status = 'aktif'
  );
$$;

create or replace function public.is_aktif() returns boolean
language sql security definer stable set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and status = 'aktif'
  );
$$;

create or replace function public.my_proker() returns text
language sql security definer stable set search_path = ''
as $$
  select proker from public.profiles
   where id = auth.uid() and status = 'aktif';
$$;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. PENDAFTARAN & KEBIJAKAN PROFIL
-- ---------------------------------------------------------------------
-- Profil dibuat otomatis saat registrasi.
-- Nama, prodi, divisi, proker diambil dari daftar peserta resmi,
-- BUKAN dari isian pengguna. Role selalu 'anggota', status selalu 'pending'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_email   text := lower(btrim(new.email));
  v_nim     text;
  v_peserta public.peserta_terdaftar%rowtype;
begin
  if v_email !~ '^[0-9]{12}@student\.uin-malang\.ac\.id$' then
    raise exception 'Email harus berformat NIM(12 digit)@student.uin-malang.ac.id';
  end if;

  v_nim := split_part(v_email, '@', 1);

  select * into v_peserta
    from public.peserta_terdaftar
   where nim = v_nim;

  if not found then
    raise exception 'NIM % tidak terdaftar sebagai peserta KKM Sumbersari', v_nim;
  end if;

  if v_peserta.sudah_daftar then
    raise exception 'NIM % sudah pernah mendaftar', v_nim;
  end if;

  insert into public.profiles (id, full_name, nim, email, prodi, divisi, proker)
  values (new.id, v_peserta.nama, v_nim, v_email,
          v_peserta.prodi, v_peserta.divisi, v_peserta.proker);

  update public.peserta_terdaftar
     set sudah_daftar = true
   where nim = v_nim;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

drop policy if exists profil_select on public.profiles;
create policy profil_select on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists profil_admin_update on public.profiles;
create policy profil_admin_update on public.profiles
  for update using (public.is_admin())
  with check (public.is_admin());

-- [R5] Admin boleh mengubah data keanggotaan, TIDAK boleh mengubah role/nim/email.
-- Perubahan role hanya lewat SQL Editor (lihat 03_admin.sql).
revoke insert, update, delete on public.profiles from authenticated;
grant  update (full_name, prodi, divisi, proker, status)
  on public.profiles to authenticated;
grant  select on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 5. PRESENSI
-- ---------------------------------------------------------------------
create table if not exists public.attendance (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  tanggal    date not null,
  status     text not null check (status in ('H','I','S','A')),
  catatan    text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, tanggal),
  -- [R9] Izin/Sakit wajib punya alasan. Hadir/Alpa tidak wajib.
  constraint catatan_wajib check (
    status in ('H','A') or length(btrim(coalesce(catatan, ''))) > 0
  )
);

create index if not exists attendance_tanggal_idx on public.attendance (tanggal);
create index if not exists attendance_user_idx    on public.attendance (user_id, tanggal);

drop trigger if exists att_upd on public.attendance;
create trigger att_upd before update on public.attendance
  for each row execute function public.set_updated_at();

alter table public.attendance enable row level security;

drop policy if exists att_select on public.attendance;
create policy att_select on public.attendance
  for select using (
    public.is_admin()
    or (user_id = auth.uid() and public.is_aktif())
  );

drop policy if exists att_insert on public.attendance;
create policy att_insert on public.attendance
  for insert with check (
    (public.is_admin()
     and tanggal between public.periode_mulai() and public.periode_selesai())
    or (
      public.is_aktif()
      and user_id = auth.uid()
      and tanggal = public.hari_ini()
      and tanggal between public.periode_mulai() and public.periode_selesai()
      and status in ('H','I','S')
    )
  );

-- [R6][R8] Anggota tidak bisa mengubah baris milik orang lain, tidak bisa
-- mengubah tanggal, tidak bisa membuat status A, dan tidak bisa menimpa
-- status A yang sudah ditetapkan Admin pada hari yang sama.
drop policy if exists att_update on public.attendance;
create policy att_update on public.attendance
  for update
  using (
    (public.is_admin()
     and tanggal between public.periode_mulai() and public.periode_selesai())
    or (
      public.is_aktif()
      and user_id = auth.uid()
      and tanggal = public.hari_ini()
      and status <> 'A'
    )
  )
  with check (
    (public.is_admin()
     and tanggal between public.periode_mulai() and public.periode_selesai())
    or (
      public.is_aktif()
      and user_id = auth.uid()
      and tanggal = public.hari_ini()
      and tanggal between public.periode_mulai() and public.periode_selesai()
      and status in ('H','I','S')
    )
  );

drop policy if exists att_delete on public.attendance;
create policy att_delete on public.attendance
  for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- 6. LOGBOOK
-- ---------------------------------------------------------------------
create table if not exists public.logbook (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  tanggal      date not null,
  kegiatan     text not null,
  hasil        text,
  tindak_lanjut text,
  terkunci     boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists logbook_user_tgl  on public.logbook (user_id, tanggal);
create index if not exists logbook_tanggal   on public.logbook (tanggal);

drop trigger if exists log_upd on public.logbook;
create trigger log_upd before update on public.logbook
  for each row execute function public.set_updated_at();

alter table public.logbook enable row level security;

drop policy if exists log_select on public.logbook;
create policy log_select on public.logbook
  for select using (
    public.is_admin()
    or (user_id = auth.uid() and public.is_aktif())
  );

-- [R7] Tanggal tidak boleh melewati hari ini.
drop policy if exists log_insert on public.logbook;
create policy log_insert on public.logbook
  for insert with check (
    public.is_admin()
    or (
      public.is_aktif()
      and user_id = auth.uid()
      and not terkunci
      and tanggal between public.periode_mulai() and public.periode_selesai()
      and tanggal <= public.hari_ini()
    )
  );

-- Anggota tidak bisa memindahkan entri keluar periode atau mengunci dirinya sendiri.
drop policy if exists log_update on public.logbook;
create policy log_update on public.logbook
  for update
  using (
    public.is_admin()
    or (user_id = auth.uid() and public.is_aktif() and not terkunci)
  )
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and public.is_aktif()
      and not terkunci
      and tanggal between public.periode_mulai() and public.periode_selesai()
    )
  );

drop policy if exists log_delete on public.logbook;
create policy log_delete on public.logbook
  for delete using (
    public.is_admin()
    or (user_id = auth.uid() and public.is_aktif() and not terkunci)
  );

-- ---------------------------------------------------------------------
-- 7. CATATAN KASAR POLICY BRIEF
-- ---------------------------------------------------------------------
create table if not exists public.pb_notes (
  id               bigint generated always as identity primary key,
  proker           text not null references public.ref_proker(nama) on update cascade,
  author_id        uuid not null references public.profiles(id) on delete cascade,
  author_name      text not null,
  judul_sementara  text,
  tanggal          date not null default public.hari_ini(),
  temuan           text not null,
  sumber           text,
  bukti            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists pb_notes_proker on public.pb_notes (proker, tanggal);

drop trigger if exists pbn_upd on public.pb_notes;
create trigger pbn_upd before update on public.pb_notes
  for each row execute function public.set_updated_at();

alter table public.pb_notes enable row level security;

drop policy if exists pbn_select on public.pb_notes;
create policy pbn_select on public.pb_notes
  for select using (
    public.is_admin()
    or (public.is_aktif() and proker = public.my_proker())
  );

drop policy if exists pbn_insert on public.pb_notes;
create policy pbn_insert on public.pb_notes
  for insert with check (
    public.is_admin()
    or (
      public.is_aktif()
      and author_id = auth.uid()
      and proker = public.my_proker()
      and tanggal between public.periode_mulai() and public.periode_selesai()
    )
  );

drop policy if exists pbn_update on public.pb_notes;
create policy pbn_update on public.pb_notes
  for update
  using (public.is_admin() or (public.is_aktif() and author_id = auth.uid()))
  with check (
    public.is_admin()
    or (
      public.is_aktif()
      and author_id = auth.uid()
      and proker = public.my_proker()
    )
  );

drop policy if exists pbn_delete on public.pb_notes;
create policy pbn_delete on public.pb_notes
  for delete using (public.is_admin() or (public.is_aktif() and author_id = auth.uid()));

-- Satu rangkuman per proker.
create table if not exists public.pb_rangkuman (
  proker       text primary key references public.ref_proker(nama) on update cascade,
  masalah      text,
  solusi       text,
  pihak_dituju text,
  updated_by   uuid references public.profiles(id),
  updated_at   timestamptz not null default now()
);

drop trigger if exists pbr_upd on public.pb_rangkuman;
create trigger pbr_upd before update on public.pb_rangkuman
  for each row execute function public.set_updated_at();

alter table public.pb_rangkuman enable row level security;

-- [R4] Tidak ada kebijakan DELETE untuk anggota (dulu memakai FOR ALL).
drop policy if exists pbr_select on public.pb_rangkuman;
create policy pbr_select on public.pb_rangkuman
  for select using (
    public.is_admin()
    or (public.is_aktif() and proker = public.my_proker())
  );

drop policy if exists pbr_insert on public.pb_rangkuman;
create policy pbr_insert on public.pb_rangkuman
  for insert with check (
    public.is_admin()
    or (public.is_aktif() and proker = public.my_proker())
  );

drop policy if exists pbr_update on public.pb_rangkuman;
create policy pbr_update on public.pb_rangkuman
  for update
  using (public.is_admin() or (public.is_aktif() and proker = public.my_proker()))
  with check (public.is_admin() or (public.is_aktif() and proker = public.my_proker()));

drop policy if exists pbr_delete on public.pb_rangkuman;
create policy pbr_delete on public.pb_rangkuman
  for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- 8. CHECKLIST TAGIHAN (HANYA ADMIN)
-- ---------------------------------------------------------------------
create table if not exists public.tagihan_checklist (
  id           bigint generated always as identity primary key,
  jenis        text not null references public.ref_jenis_tagihan(nama) on update cascade,
  cakupan      text not null check (cakupan in ('kelompok','proker','anggota')),
  proker       text references public.ref_proker(nama) on update cascade,
  user_id      uuid references public.profiles(id) on delete cascade,
  sudah        boolean not null default false,
  tanggal_serah date,
  keterangan   text,
  diubah_oleh  uuid references public.profiles(id),
  updated_at   timestamptz not null default now(),
  constraint tagihan_cakupan_isi check (
    (cakupan =  'anggota' and user_id is not null) or
    (cakupan <> 'anggota' and user_id is null)
  )
);

create unique index if not exists tagihan_unik on public.tagihan_checklist
  (jenis, cakupan, coalesce(proker, ''),
   coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- [R3] Trigger yang hilang di v1.0.
drop trigger if exists tagihan_upd on public.tagihan_checklist;
create trigger tagihan_upd before update on public.tagihan_checklist
  for each row execute function public.set_updated_at();

alter table public.tagihan_checklist enable row level security;

drop policy if exists tagihan_admin on public.tagihan_checklist;
create policy tagihan_admin on public.tagihan_checklist
  for all using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 9. BARIS TAGIHAN OTOMATIS SAAT AKUN DISETUJUI
-- ---------------------------------------------------------------------
create or replace function public.trg_seed_tagihan()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'aktif' and coalesce(old.status, '') <> 'aktif' then
    insert into public.tagihan_checklist (jenis, cakupan, user_id)
    select j.nama, 'anggota', new.id
      from public.ref_jenis_tagihan j
     where 'anggota' = any (j.cakupan)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_seed_tagihan on public.profiles;
create trigger profiles_seed_tagihan
  after update of status on public.profiles
  for each row execute function public.trg_seed_tagihan();

-- ---------------------------------------------------------------------
-- 10. HAK AKSES
-- ---------------------------------------------------------------------
-- Tabel referensi boleh dibaca siapa saja (tidak mengandung data pribadi).
alter table public.ref_prodi          enable row level security;
alter table public.ref_divisi         enable row level security;
alter table public.ref_proker         enable row level security;
alter table public.ref_jenis_tagihan  enable row level security;

drop policy if exists ref_prodi_read on public.ref_prodi;
create policy ref_prodi_read on public.ref_prodi for select using (true);

drop policy if exists ref_divisi_read on public.ref_divisi;
create policy ref_divisi_read on public.ref_divisi for select using (true);

drop policy if exists ref_proker_read on public.ref_proker;
create policy ref_proker_read on public.ref_proker for select using (true);

drop policy if exists ref_jenis_read on public.ref_jenis_tagihan;
create policy ref_jenis_read on public.ref_jenis_tagihan for select using (true);

grant select on public.ref_prodi, public.ref_divisi, public.ref_proker,
                public.ref_jenis_tagihan
  to anon, authenticated;

-- Daftar peserta: tertutup total. Hanya fungsi admin di bawah yang bisa membuka.
alter table public.peserta_terdaftar enable row level security;
revoke all on public.peserta_terdaftar from anon, authenticated;

-- Fungsi khusus Admin untuk melihat siapa yang belum mendaftar.
create or replace function public.admin_daftar_peserta()
returns table (
  nim text, nama text, prodi text, divisi text, proker text, sudah_daftar boolean
)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak';
  end if;
  return query
    select p.nim, p.nama, p.prodi, p.divisi, p.proker, p.sudah_daftar
      from public.peserta_terdaftar p
     order by p.proker, p.divisi, p.nama;
end;
$$;

revoke execute on function public.admin_daftar_peserta() from public, anon;
grant  execute on function public.admin_daftar_peserta() to authenticated;

-- Beri hak dasar ke tabel baru (Supabase biasanya sudah melakukannya otomatis).
grant select, insert, update, delete
  on public.attendance, public.logbook, public.pb_notes,
     public.pb_rangkuman, public.tagihan_checklist
  to authenticated;

-- Pengguna yang belum login tidak boleh menyentuh tabel data sama sekali.
revoke all on public.profiles, public.attendance, public.logbook,
              public.pb_notes, public.pb_rangkuman, public.tagihan_checklist,
              public.peserta_terdaftar
  from anon;

commit;
