/* Halaman Masuk */
import { isConfigured, PESAN_CONFIG } from '../supabase.js';
import {
  signIn, getSession, getProfile, pesanAuth, validasiEmailUIN,
} from '../auth.js';
import {
  $, setAlert, clearAlert, setBusy, initPasswordToggles, tampilkanHalaman,
} from '../ui.js';
import { APP } from '../config.js';

tampilkanHalaman();
initPasswordToggles();

const form = $('#form-masuk');
const alertBox = $('#alert');
const btn = $('#btn-masuk');

/* Kontak admin pada dialog "Lupa kata sandi" */
const kontak = $('#kontak-admin');
if (kontak) kontak.textContent = `${APP.adminNama} · ${APP.adminEmail}`;

$('#lupa')?.addEventListener('click', (e) => {
  e.preventDefault();
  $('#dlg-lupa')?.showModal();
});

$('#salin-kontak')?.addEventListener('click', async (e) => {
  e.preventDefault();
  try {
    await navigator.clipboard.writeText(APP.adminEmail);
    e.currentTarget.textContent = 'Tersalin';
    setTimeout(() => { e.currentTarget.textContent = 'Salin email'; }, 1800);
  } catch {
    /* abaikan: pengguna bisa memilih teks secara manual */
  }
});

/* Bila sudah punya sesi, langsung ke halaman yang sesuai. */
(async () => {
  if (!isConfigured) {
    setAlert(alertBox, 'warn', PESAN_CONFIG);
    btn.disabled = true;
    return;
  }
  const session = await getSession().catch(() => null);
  if (!session) return;

  const profile = await getProfile(session.user.id).catch(() => null);
  if (!profile) return;                       // biarkan tetap di halaman masuk
  window.location.replace(profile.status === 'aktif' ? '/beranda.html' : '/menunggu.html');
})();

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert(alertBox);

  const email = $('#email').value;
  const password = $('#password').value;

  const cek = validasiEmailUIN(email);
  if (!cek.ok) {
    $('#email').setAttribute('aria-invalid', 'true');
    setAlert(alertBox, 'error', cek.pesan);
    $('#email').focus();
    return;
  }
  $('#email').removeAttribute('aria-invalid');

  if (!password) {
    setAlert(alertBox, 'error', 'Kata sandi wajib diisi.');
    $('#password').focus();
    return;
  }

  setBusy(btn, true, 'Memeriksa…');
  try {
    await signIn(cek.email, password);
    const session = await getSession();
    const profile = session ? await getProfile(session.user.id) : null;

    if (!profile) {
      setAlert(alertBox, 'error',
        'Akun Anda belum memiliki data peserta. Hubungi Sekretaris KKM.');
      return;
    }
    window.location.replace(
      profile.status === 'aktif' ? '/beranda.html' : '/menunggu.html'
    );
  } catch (err) {
    setAlert(alertBox, 'error', pesanAuth(err));
    $('#password').value = '';
    $('#password').focus();
  } finally {
    setBusy(btn, false);
  }
});
