/* =====================================================================
   KONFIGURASI
   ---------------------------------------------------------------------
   Isi dua nilai di bawah dari dashboard Supabase:
     Project Settings > API
       - Project URL          -> SUPABASE_URL
       - anon / publishable   -> SUPABASE_ANON_KEY

   Kunci "anon" memang dirancang untuk publik. Keamanan data dijaga
   oleh Row Level Security di database, BUKAN oleh kerahasiaan kunci ini.

   JANGAN PERNAH menempelkan kunci "service_role" di file mana pun
   dalam folder ini.
   ===================================================================== */

export const SUPABASE_URL = 'https://hsuzoluxctsrdwbolqmr.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhzdXpvbHV4Y3RzcmR3Ym9scW1yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMjMzNDcsImV4cCI6MjExMTU5OTM0N30.dr3oCrIK-mBLXUMyZ0So5tz4kV_jh_K6Emtwzj2vAqI';

/* ---------------------------------------------------------------------
   Identitas kegiatan. Dipakai di header, PDF, dan pesan.
   --------------------------------------------------------------------- */
export const APP = {
  nama: 'Web Administrasi KKM',
  kelompok: 'KKM Mandiri Integrasi',
  kampus: 'UIN Maulana Malik Ibrahim Malang',
  desa: 'Desa Sumbersari, Kec. Udanawu, Kab. Blitar',
  dpl: 'Shoffin Nahwa Utama, S.Kom., M.T.',
  ketuaNama: 'Muhammad Faiz Lidinillah',
  sekretarisNama: 'Sri Mustika Indah Permata Putri',
  semester: 'Semester Ganjil 2026/2027',
  periodeMulai: '2026-12-27',
  periodeSelesai: '2027-02-05',
  adminNama: 'Sri Mustika Indah Permata Putri',
  adminEmail: '240605110159@student.uin-malang.ac.id',
  zonaWaktu: 'Asia/Jakarta',
};

/* Rumus persentase kehadiran. Menunggu konfirmasi DPL.
   'H'   -> hanya status H yang dihitung hadir
   'HIS' -> H, I, dan S dihitung hadir
   Jangan diubah sebelum DPL menjawab. */
export const PERSEN_MODE = 'H';
