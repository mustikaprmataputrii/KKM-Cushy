/* Admin — ekspor & cadangan */
import { supabase } from '../supabase.js';
import { requireAdmin } from '../guard.js';
import { $, setAlert, setBusy } from '../ui.js';
import { APP, PERSEN_MODE } from '../config.js';
import { pasangNavAdmin } from '../nav.js';
import { ambilSemua } from '../lib/data.js';
import {
  unduhBackupExcel, unduhDaftarAnggota, unduhRekapPeriode,
  selisih, tanggalPendek,
} from '../lib/export.js';

pasangNavAdmin('Ekspor');

const el = {
  alert: $('#alert'),
  ringkasan: $('#ringkasan'),
  namaAtas: $('#nama-atas'),
  btnBackup: $('#btn-backup'),
  btnPdfPresensi: $('#btn-pdf-presensi'),
  btnPdfAnggota: $('#btn-pdf-anggota'),
};

const state = {
  anggota: [],
  attendance: [],
  logbook: [],
  pbNotes: [],
  pbRangkuman: [],
  tagihan: [],
  peserta: [],
};

async function muatSemua() {
  const [anggota, attendance, logbook, pbNotes, pbRangkuman, tagihan, peserta] =
    await Promise.all([
      ambilSemua('profiles',
        'id, full_name, nim, email, prodi, divisi, proker, role, status, created_at',
        (q) => q.order('full_name')),
      ambilSemua('attendance', 'user_id, tanggal, status, catatan, updated_at',
        (q) => q.order('tanggal')),
      ambilSemua('logbook', 'user_id, tanggal, kegiatan, hasil, tindak_lanjut, terkunci',
        (q) => q.order('tanggal')),
      ambilSemua('pb_notes', 'tanggal, proker, author_name, judul_sementara, temuan, sumber, bukti',
        (q) => q.order('tanggal')),
      ambilSemua('pb_rangkuman', 'proker, masalah, solusi, pihak_dituju, updated_at'),
      ambilSemua('tagihan_checklist', 'jenis, cakupan, proker, user_id, sudah, tanggal_serah, keterangan'),
      supabase.rpc('admin_daftar_peserta'),
    ]);

  if (peserta.error) throw peserta.error;

  state.anggota = anggota;
  state.attendance = attendance;
  state.logbook = logbook;
  state.pbNotes = pbNotes;
  state.pbRangkuman = pbRangkuman;
  state.tagihan = tagihan;
  state.peserta = peserta.data || [];
}

function renderRingkasan() {
  const baris = [
    ['Anggota', state.anggota.length],
    ['Peserta terdaftar', state.peserta.length],
    ['Baris presensi', state.attendance.length],
    ['Entri logbook', state.logbook.length],
    ['Catatan policy brief', state.pbNotes.length],
    ['Baris checklist', state.tagihan.length],
  ];

  el.ringkasan.replaceChildren();
  for (const [label, nilai] of baris) {
    const div = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = String(nilai);
    div.append(dt, dd);
    el.ringkasan.appendChild(div);
  }
}

function hitungRingkasanPresensi() {
  const akhir = new Date().toLocaleDateString('en-CA', { timeZone: APP.zonaWaktu });
  const batas = akhir > APP.periodeSelesai ? APP.periodeSelesai : akhir;
  const hari = batas >= APP.periodeMulai ? selisih(APP.periodeMulai, batas) + 1 : 0;

  const hasil = new Map();
  for (const a of state.anggota) hasil.set(a.id, { H: 0, I: 0, S: 0, A: 0, belum: hari, persen: 0 });

  for (const r of state.attendance) {
    if (r.tanggal < APP.periodeMulai || r.tanggal > batas) continue;
    const h = hasil.get(r.user_id);
    if (!h || h[r.status] === undefined) continue;
    h[r.status] += 1;
    h.belum -= 1;
  }
  for (const h of hasil.values()) {
    if (h.belum < 0) h.belum = 0;
    const pembilang = PERSEN_MODE === 'HIS' ? h.H + h.I + h.S : h.H;
    h.persen = hari ? Math.round((pembilang / hari) * 100) : 0;
  }
  return { hasil, hari };
}

async function jalankan(btn, labelSibuk, fn) {
  setBusy(btn, true, labelSibuk);
  try {
    await fn();
    setAlert(el.alert, 'ok', 'Berkas berhasil dibuat dan diunduh.');
  } catch (e) {
    console.error(e);
    setAlert(el.alert, 'error',
      'Ekspor gagal. Periksa sinyal internet, lalu coba lagi.');
  } finally {
    setBusy(btn, false);
  }
}

el.btnBackup.addEventListener('click', () => jalankan(el.btnBackup, 'Menyiapkan…', async () => {
  await muatSemua();
  renderRingkasan();
  await unduhBackupExcel({
    anggota: state.anggota,
    attendance: state.attendance,
    logbook: state.logbook,
    pbNotes: state.pbNotes,
    pbRangkuman: state.pbRangkuman,
    tagihan: state.tagihan,
    peserta: state.peserta,
  });
}));

el.btnPdfPresensi.addEventListener('click', () => jalankan(el.btnPdfPresensi, 'Menyiapkan…', async () => {
  await muatSemua();
  const { hasil, hari } = hitungRingkasanPresensi();
  await unduhRekapPeriode({
    anggota: state.anggota.filter((a) => a.status === 'aktif'),
    ringkasan: hasil,
    hariBerjalan: hari,
  });
}));

el.btnPdfAnggota.addEventListener('click', () => jalankan(el.btnPdfAnggota, 'Menyiapkan…', async () => {
  await muatSemua();
  await unduhDaftarAnggota(state.anggota);
}));

(async () => {
  const ctx = await requireAdmin();
  if (!ctx) return;
  el.namaAtas.textContent = ctx.profile.full_name.split(' ')[0];

  try {
    await muatSemua();
    renderRingkasan();
  } catch {
    setAlert(el.alert, 'error', 'Gagal memuat ringkasan. Periksa sinyal lalu muat ulang.');
  }
})();
