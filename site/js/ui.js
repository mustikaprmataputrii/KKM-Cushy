/* Fungsi kecil yang dipakai banyak halaman. */
import { APP } from './config.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ---------------------------- pesan ---------------------------- */
export function setAlert(box, jenis, teks) {
  if (!box) return;
  box.className = `alert alert--${jenis}`;
  box.textContent = teks;
  box.hidden = false;
}

export function clearAlert(box) {
  if (!box) return;
  box.hidden = true;
  box.textContent = '';
}

/* ---------------------------- tombol ---------------------------- */
export function setBusy(btn, sibuk, labelSibuk = 'Memproses…') {
  if (!btn) return;
  if (sibuk) {
    if (!btn.dataset.labelAsli) btn.dataset.labelAsli = btn.textContent;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = labelSibuk;
  } else {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    if (btn.dataset.labelAsli) btn.textContent = btn.dataset.labelAsli;
  }
}

/* ---------------------------- tanggal ---------------------------- */
const fmtWIB = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP.zonaWaktu,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Tanggal hari ini menurut WIB, format YYYY-MM-DD. */
export function hariIniWIB() {
  return fmtWIB.format(new Date());
}

export function tanggalSekarang() {
  return fmtWIB.format(new Date());
}

/** '2026-12-27' -> 'Min, 27 Des 2026'. */
export function tanggalPendek(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export const LABEL_STATUS = {
  H: 'Hadir',
  I: 'Izin',
  S: 'Sakit',
  A: 'Alpa',
};

/** Kelas badge untuk status presensi. */
export function badgeStatus(status) {
  if (!status) return 'badge';
  if (status === 'H') return 'badge badge--ok';
  if (status === 'A') return 'badge badge--danger';
  return 'badge badge--warn';
}

/* ---------------------------- kata sandi ---------------------------- */
/** Tambahkan tombol Lihat/Sembunyikan pada input kata sandi. */
export function initPasswordToggles(root = document) {
  $$('[data-toggle="password"]', root).forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target || 'password');
      if (!input) return;
      const tampil = input.type === 'password';
      input.type = tampil ? 'text' : 'password';
      btn.textContent = tampil ? 'Sembunyi' : 'Lihat';
      btn.setAttribute('aria-label', tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    });
  });
}

/* ---------------------------- navigasi ---------------------------- */
export function tampilkanHalaman() {
  document.documentElement.classList.remove('js-loading');
}
