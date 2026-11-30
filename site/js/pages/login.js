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

/* ---------------------------------------------------------------
   Transisi masuk: butiran debu berputar lalu menyusun siluet rumah.
   Dilewati bila pengguna meminta gerak minimal.
   --------------------------------------------------------------- */
function terbangkanDebu(tujuan) {
  const kanvas = document.getElementById('debu');
  if (!kanvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.location.replace(tujuan);
    return;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  kanvas.width = Math.round(w * dpr);
  kanvas.height = Math.round(h * dpr);
  kanvas.style.width = `${w}px`;
  kanvas.style.height = `${h}px`;
  kanvas.classList.add('run');

  const ctx = kanvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const W = Math.min(300, w * 0.64);
  const cx = w / 2;
  const cy = h / 2 - 24;

  const A = { x: cx, y: cy - W * 0.56 };
  const K = { x: cx - W / 2, y: cy - W * 0.16 };
  const N = { x: cx + W / 2, y: cy - W * 0.16 };
  const KB = { x: cx - W / 2, y: cy + W * 0.44 };
  const NB = { x: cx + W / 2, y: cy + W * 0.44 };
  const PL = { x: cx - W * 0.13, y: cy + W * 0.44 };
  const PR = { x: cx + W * 0.13, y: cy + W * 0.44 };
  const PT = { x: cx + W * 0.13, y: cy + W * 0.06 };

  const garis = (a, b, n) => Array.from({ length: n }, (_, i) => ({
    x: a.x + ((b.x - a.x) * i) / (n - 1),
    y: a.y + ((b.y - a.y) * i) / (n - 1),
  }));

  const bentuk = [
    ...garis(A, N, 22), ...garis(A, K, 22),
    ...garis(K, KB, 14), ...garis(N, NB, 14),
    ...garis(KB, NB, 34),
    ...garis(PL, PR, 10), ...garis(PR, PT, 8), ...garis(PL, PT, 8),
  ];

  const form = document.getElementById('form-masuk');
  const kotak = form.getBoundingClientRect();

  const debu = bentuk.map((t, i) => {
    const warna = i % 5 === 0 ? '#6B4A2F' : i % 3 === 0 ? '#AAB7B7' : '#1A2D42';
    return {
      x0: kotak.left + kotak.width * (0.15 + Math.random() * 0.7),
      y0: kotak.top + kotak.height * (0.08 + Math.random() * 0.85),
      tx: t.x,
      ty: t.y,
      warna,
      tunda: (i % 9) * 14 + Math.random() * 90,
      sudut: Math.random() * Math.PI * 2,
      radius: 14 + Math.random() * 46,
      ukuran: 1 + Math.random() * 1.7,
    };
  });

  const mulai = performance.now();
  const durasi = 1500;

  const gambar = (sekarang) => {
    const t = Math.min(1, (sekarang - mulai) / durasi);
    ctx.clearRect(0, 0, w, h);

    for (const p of debu) {
      const lokal = Math.min(1, Math.max(0, (t - p.tunda / durasi) / (1 - p.tunda / durasi)));
      const e = lokal < 0.5 ? 2 * lokal * lokal : 1 - ((-2 * lokal + 2) ** 2) / 2;
      const sisa = 1 - e;
      const ang = p.sudut + e * 2.6;
      const x = p.x0 + (p.tx - p.x0) * e + Math.cos(ang) * p.radius * sisa;
      const y = p.y0 + (p.ty - p.y0) * e + Math.sin(ang) * p.radius * sisa * 0.65;

      ctx.globalAlpha = 0.25 + e * 0.75;
      ctx.fillStyle = p.warna;
      ctx.beginPath();
      ctx.arc(x, y, p.ukuran, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (t < 1) {
      requestAnimationFrame(gambar);
      return;
    }

    kanvas.style.transition = 'opacity .4s ease';
    kanvas.style.opacity = '0';
    setTimeout(() => window.location.replace(tujuan), 380);
  };

  requestAnimationFrame(gambar);
}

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
    const tujuan = profile.status === 'aktif' ? '/beranda.html' : '/menunggu.html';
    setBusy(btn, true, 'Membuka balai…');
    terbangkanDebu(tujuan);
  } catch (err) {
    setAlert(alertBox, 'error', pesanAuth(err));
    $('#password').value = '';
    $('#password').focus();
  } finally {
    setBusy(btn, false);
  }
});
