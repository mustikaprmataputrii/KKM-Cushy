/* Autentikasi: masuk, daftar, keluar, dan pesan kesalahan berbahasa Indonesia. */
import { supabase } from './supabase.js';

const DOMAIN = '@student.uin-malang.ac.id';

/** Validasi format email kampus. Tidak memeriksa apakah NIM terdaftar. */
export function validasiEmailUIN(email) {
  const bersih = String(email || '').trim().toLowerCase();
  if (!bersih) return { ok: false, pesan: 'Email wajib diisi.' };
  if (!bersih.endsWith(DOMAIN)) {
    return { ok: false, pesan: `Email harus berakhiran ${DOMAIN}.` };
  }
  const nim = bersih.slice(0, -DOMAIN.length);
  if (!/^\d{12}$/.test(nim)) {
    return { ok: false, pesan: 'Bagian sebelum @ harus NIM 12 angka.' };
  }
  return { ok: true, nim, email: bersih };
}

export async function getSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function getProfile(userId) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, nim, email, prodi, divisi, proker, role, status')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(email).trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({
    email: String(email).trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  try {
    if (supabase) await supabase.auth.signOut();
  } catch {
    /* tetap lanjut membersihkan penyimpanan lokal */
  }
  try {
    localStorage.removeItem('kkm-auth');
  } catch {
    /* abaikan */
  }
}

/* --------------------------- pesan error --------------------------- */
export function pesanAuth(err) {
  const pesan = String(err?.message || err || '').toLowerCase();

  if (pesan.includes('invalid login credentials')) {
    return 'Email atau kata sandi salah. Periksa kembali.';
  }
  if (pesan.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Hubungi Admin untuk mengaktifkan akun.';
  }
  if (pesan.includes('user already registered') || pesan.includes('already been registered')) {
    return 'Email ini sudah terdaftar. Gunakan menu Masuk, atau hubungi Admin bila lupa kata sandi.';
  }
  if (pesan.includes('database error saving new user')) {
    return 'Pendaftaran ditolak. Pastikan email memakai NIM Anda yang terdaftar sebagai peserta KKM. Bila yakin benar, hubungi Sekretaris.';
  }
  if (pesan.includes('password should be at least') || pesan.includes('weak password')) {
    return 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter.';
  }
  if (pesan.includes('rate limit') || pesan.includes('too many requests') || pesan.includes('for security purposes')) {
    return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
  }
  if (pesan.includes('failed to fetch') || pesan.includes('networkerror') || pesan.includes('network request failed')) {
    return 'Tidak dapat menghubungi server. Periksa sinyal internet lalu coba lagi.';
  }
  if (pesan.includes('jwt') || pesan.includes('invalid api key') || pesan.includes('no api key')) {
    return 'Koneksi database belum benar. Periksa SUPABASE_URL dan SUPABASE_ANON_KEY di site/js/config.js.';
  }
  return 'Terjadi kesalahan. Coba lagi sebentar lagi.';
}
