/* Halaman Menunggu Persetujuan */
import { isConfigured, PESAN_CONFIG } from '../supabase.js';
import { getProfile, signOut } from '../auth.js';
import { requireSession } from '../guard.js';
import { $, setAlert, setBusy, tampilkanHalaman } from '../ui.js';
import { APP } from '../config.js';

$('#kontak-admin').textContent = `${APP.adminNama} · ${APP.adminEmail}`;

const el = {
  judul: $('#judul'),
  pesan: $('#pesan'),
  spinner: $('#spinner'),
  identitas: $('#identitas'),
  nama: $('#nama'),
  nim: $('#nim'),
  proker: $('#proker'),
  alert: $('#alert'),
  btnCek: $('#btn-cek'),
  btnKeluar: $('#btn-keluar'),
};

let userId = null;

async function periksa({ senyap = false } = {}) {
  if (!senyap) setBusy(el.btnCek, true, 'Memeriksa…');
  try {
    const profile = await getProfile(userId);

    if (!profile) {
      await signOut();
      window.location.replace('/index.html');
      return;
    }
    if (profile.status === 'aktif') {
      window.location.replace('/beranda.html');
      return;
    }

    el.spinner.hidden = true;
    el.identitas.hidden = false;
    el.nama.textContent = profile.full_name;
    el.nim.textContent = profile.nim;
    el.proker.textContent = profile.proker || '-';

    if (profile.status === 'nonaktif') {
      el.judul.textContent = 'Akun dinonaktifkan';
      el.pesan.textContent =
        'Akun Anda tidak aktif. Hubungi Admin (Sekretaris KKM) bila menurut Anda ini keliru.';
      setAlert(el.alert, 'warn', 'Status: nonaktif');
    } else {
      el.judul.textContent = 'Menunggu persetujuan Admin';
      el.pesan.textContent =
        'Pendaftaran Anda sudah tercatat. Akun dapat dipakai setelah Sekretaris KKM menyetujui. ' +
        'Halaman ini akan berpindah sendiri begitu akun disetujui.';
      setAlert(el.alert, 'info', 'Status: menunggu persetujuan');
    }
  } catch {
    el.spinner.hidden = true;
    el.judul.textContent = 'Gagal memeriksa status';
    el.pesan.textContent = 'Periksa sinyal internet, lalu tekan "Periksa lagi".';
    setAlert(el.alert, 'error', 'Tidak dapat menghubungi server.');
  } finally {
    setBusy(el.btnCek, false);
  }
}

el.btnCek.addEventListener('click', () => periksa());
el.btnKeluar.addEventListener('click', async () => {
  setBusy(el.btnKeluar, true, 'Keluar…');
  await signOut();
  window.location.replace('/index.html');
});

/* Pemeriksaan berkala: hanya saat tab terlihat. */
let timer = null;
function mulaiPantau() {
  hentikanPantau();
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') periksa({ senyap: true });
  }, 30000);
}
function hentikanPantau() {
  if (timer) clearInterval(timer);
  timer = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') periksa({ senyap: true });
});

(async () => {
  if (!isConfigured) {
    el.spinner.hidden = true;
    el.judul.textContent = 'Belum terhubung';
    el.pesan.textContent = PESAN_CONFIG;
    el.btnCek.disabled = true;
    tampilkanHalaman();
    return;
  }
  const session = await requireSession();
  if (!session) return;
  userId = session.user.id;
  tampilkanHalaman();
  await periksa();
  mulaiPantau();
})();
