/* Sesi & keamanan: batas tidak aktif, batas antar-kunjungan, validasi email kampus. */

export const DOMAIN_KAMPUS = '@student.uin-malang.ac.id';

/**
 * Validasi email kampus: wajib NIM 12 angka + domain kampus.
 * @returns {{ok: boolean, nim?: string, email?: string, pesan?: string}}
 */
export function validasiEmailKampus(email) {
  const bersih = String(email || '').trim().toLowerCase();
  if (!bersih) return { ok: false, pesan: 'Email kampus wajib diisi.' };
  if (!bersih.endsWith(DOMAIN_KAMPUS)) {
    return { ok: false, pesan: `Email harus berakhiran ${DOMAIN_KAMPUS}.` };
  }
  const nim = bersih.slice(0, -DOMAIN_KAMPUS.length);
  if (!/^\d{12}$/.test(nim)) {
    return { ok: false, pesan: 'Bagian sebelum @ harus NIM 12 angka.' };
  }
  return { ok: true, nim, email: bersih };
}

/* Batas tidak aktif selama halaman terbuka, dan batas saat ditinggal. */
export const MENIT_IDLE = 10;
export const IDLE_MS = MENIT_IDLE * 60 * 1000;
const PERINGATAN_MS = 60 * 1000;
const KUNCI_AKTIF = 'kkm-aktif-terakhir';

/** Catat waktu aktivitas terakhir, dipakai untuk cek antar-kunjungan. */
export function catatAktivitas() {
  try { localStorage.setItem(KUNCI_AKTIF, String(Date.now())); } catch { /* abaikan */ }
}

/** Benar bila pengguna meninggalkan aplikasi lebih lama dari batas. */
export function kedaluwarsa(ms = IDLE_MS) {
  try {
    const t = Number(localStorage.getItem(KUNCI_AKTIF) || 0);
    if (!t) return false;
    return Date.now() - t > ms;
  } catch { return false; }
}

/** Hapus penanda aktivitas, dipakai saat keluar. */
export function lupakanAktivitas() {
  try { localStorage.removeItem(KUNCI_AKTIF); } catch { /* abaikan */ }
}

/**
 * Pengawas tidak aktif.
 * @param {{onKeluar: () => void|Promise<void>, aktif?: () => boolean}} opsi
 */
export function pasangIdle({ onKeluar, aktif = () => true }) {
  const kotak = document.createElement('div');
  kotak.className = 'sesi-peringatan';
  kotak.id = 'sesi-peringatan';
  kotak.hidden = true;
  kotak.setAttribute('role', 'alertdialog');
  kotak.innerHTML =
    '<div class="sesi-peringatan__isi">' +
    '<h2>Sesi akan berakhir</h2>' +
    '<p>Tidak ada aktivitas. Anda akan keluar otomatis dalam ' +
    '<strong id="sesi-detik">60</strong> detik.</p>' +
    '<button class="btn btn--primary" type="button" id="sesi-lanjut">Tetap masuk</button>' +
    '<button class="btn btn--ghost" type="button" id="sesi-keluar">Keluar sekarang</button>' +
    '</div>';
  document.body.appendChild(kotak);

  const detik = kotak.querySelector('#sesi-detik');
  const lanjut = kotak.querySelector('#sesi-lanjut');
  const keluarSekarang = kotak.querySelector('#sesi-keluar');

  let timerUtama = null;
  let timerPeringatan = null;
  let hitung = null;
  let sisa = 0;
  let berjalan = false;

  const bersihkan = () => {
    clearTimeout(timerUtama);
    clearTimeout(timerPeringatan);
    clearInterval(hitung);
    hitung = null;
    timerUtama = timerPeringatan = null;
    berjalan = false;
    kotak.hidden = true;
  };

  const keluar = async () => {
    bersihkan();
    await onKeluar();
  };

  const peringatkan = () => {
    sisa = Math.round(PERINGATAN_MS / 1000);
    detik.textContent = String(sisa);
    kotak.hidden = false;
    clearInterval(hitung);
    hitung = setInterval(() => {
      sisa -= 1;
      detik.textContent = String(Math.max(0, sisa));
      if (sisa <= 0) clearInterval(hitung);
    }, 1000);
  };

  const mulai = () => {
    bersihkan();
    if (!aktif()) return;
    catatAktivitas();
    berjalan = true;
    timerPeringatan = setTimeout(peringatkan, IDLE_MS - PERINGATAN_MS);
    timerUtama = setTimeout(keluar, IDLE_MS);
  };

  lanjut.addEventListener('click', mulai);
  keluarSekarang.addEventListener('click', keluar);

  const aktivitas = () => {
    if (!aktif()) return;
    /* Peringatan sedang tampil dan pengguna bergerak: batalkan hitungan mundur. */
    if (!berjalan || !kotak.hidden) mulai();
    else catatAktivitas();
  };

  ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'].forEach((nama) => {
    window.addEventListener(nama, aktivitas, { passive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (kedaluwarsa()) { keluar(); return; }
      aktivitas();
    }
  });

  return { mulai, keluar, bersihkan, aktif: berjalan };
}
