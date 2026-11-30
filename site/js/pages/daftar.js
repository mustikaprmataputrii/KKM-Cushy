/* Halaman Daftar */
import { isConfigured, PESAN_CONFIG } from '../supabase.js';
import {
  signUp, getSession, getProfile, pesanAuth, validasiEmailUIN,
} from '../auth.js';
import {
  $, setAlert, clearAlert, setBusy, initPasswordToggles, tampilkanHalaman,
} from '../ui.js';

tampilkanHalaman();
initPasswordToggles();

const form = $('#form-daftar');
const alertBox = $('#alert');
const btn = $('#btn-daftar');

/* Sudah punya sesi? Jangan daftar lagi. */
(async () => {
  if (!isConfigured) {
    setAlert(alertBox, 'warn', PESAN_CONFIG);
    btn.disabled = true;
    return;
  }
  const session = await getSession().catch(() => null);
  if (!session) return;
  const profile = await getProfile(session.user.id).catch(() => null);
  window.location.replace(profile?.status === 'aktif' ? '/beranda.html' : '/menunggu.html');
})();

/* Pratinjau NIM saat mengetik email */
const emailInput = $('#email');
const nimPreview = $('#nim-preview');
emailInput.addEventListener('input', () => {
  const cek = validasiEmailUIN(emailInput.value);
  nimPreview.textContent = cek.ok ? cek.nim : '-';
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert(alertBox);

  const email = emailInput.value;
  const pass = $('#password').value;
  const pass2 = $('#password2').value;
  const setuju = $('#setuju').checked;

  const cek = validasiEmailUIN(email);
  if (!cek.ok) {
    setAlert(alertBox, 'error', cek.pesan);
    emailInput.focus();
    return;
  }
  if (pass.length < 8) {
    setAlert(alertBox, 'error', 'Kata sandi minimal 8 karakter.');
    $('#password').focus();
    return;
  }
  if (pass !== pass2) {
    setAlert(alertBox, 'error', 'Konfirmasi kata sandi tidak sama.');
    $('#password2').focus();
    return;
  }
  if (!setuju) {
    setAlert(alertBox, 'error', 'Centang persetujuan penggunaan data terlebih dahulu.');
    $('#setuju').focus();
    return;
  }

  setBusy(btn, true, 'Mendaftarkan…');
  try {
    const hasil = await signUp(cek.email, pass);

    if (!hasil.session) {
      setAlert(alertBox, 'info',
        'Pendaftaran tercatat, tetapi akun belum aktif. Hubungi Sekretaris KKM untuk mengaktifkan akun Anda.');
      return;
    }
    window.location.replace('/menunggu.html');
  } catch (err) {
    setAlert(alertBox, 'error', pesanAuth(err));
  } finally {
    setBusy(btn, false);
  }
});
