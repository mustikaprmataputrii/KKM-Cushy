/* Penjaga halaman: memastikan pengguna sudah masuk dan berstatus aktif. */
import { isConfigured, PESAN_CONFIG } from './supabase.js';
import { getSession, getProfile, signOut } from './auth.js';
import { setAlert, tampilkanHalaman } from './ui.js';
import { kedaluwarsa, catatAktivitas } from './sesi.js';

const EMBED = new URLSearchParams(location.search).has('embed');

/* Sembunyikan isi halaman sampai sesi dipastikan sah, supaya data tidak
   sempat berkedip tampil sebelum pengalihan ke halaman masuk. */
document.documentElement.classList.add('js-loading');

export function arahkan(url) {
  if (EMBED) { parent.postMessage({ kkm: 'tutup' }, location.origin); return; }
  window.location.replace(url);
}

/** Tampilkan pesan bila config.js belum diisi, lalu hentikan eksekusi. */
export function gagalConfig() {
  tampilkanHalaman();
  const box = document.getElementById('alert');
  if (box) setAlert(box, 'warn', PESAN_CONFIG);
  else window.alert(PESAN_CONFIG);
}

/**
 * Wajib sudah login. Bila belum, dialihkan ke halaman masuk.
 * @returns {Promise<object|null>} session Supabase
 */
export async function requireSession({ redirect = '/index.html' } = {}) {
  if (!isConfigured) {
    gagalConfig();
    return null;
  }
  const session = await getSession().catch(() => null);
  if (!session) {
    arahkan(redirect);
    return null;
  }
  /* Sesi tersimpan tapi sudah ditinggal terlalu lama: wajib login ulang. */
  if (kedaluwarsa()) {
    await signOut().catch(() => {});
    if (EMBED) {
      parent.postMessage({ kkm: 'keluar' }, location.origin);
      return null;
    }
    window.location.replace(redirect);
    return null;
  }
  catatAktivitas();
  return session;
}

/**
 * Wajib login DAN berstatus 'aktif'.
 * Akun pending/nonaktif dialihkan ke halaman menunggu.
 * @returns {Promise<{session: object, profile: object}|null>}
 */
export async function requireAktif() {
  const session = await requireSession();
  if (!session) return null;

  const profile = await getProfile(session.user.id).catch(() => null);
  if (!profile) {
    await signOut();
    arahkan('/index.html');
    return null;
  }
  if (profile.status !== 'aktif') {
    arahkan('/menunggu.html');
    return null;
  }
  /* Baru sekarang isi halaman boleh tampil. */
  tampilkanHalaman();
  return { session, profile };
}

/** Wajib Admin aktif. Anggota biasa dialihkan ke beranda. */
export async function requireAdmin() {
  const ctx = await requireAktif();
  if (!ctx) return null;
  if (ctx.profile.role !== 'admin') {
    arahkan('/beranda.html');
    return null;
  }
  return ctx;
}

/** Arahkan pengguna ke halaman yang sesuai dengan statusnya. */
export function arahkanSesuaiStatus(profile) {
  if (!profile) return arahkan('/menunggu.html');
  return arahkan(profile.status === 'aktif' ? '/beranda.html' : '/menunggu.html');
}
