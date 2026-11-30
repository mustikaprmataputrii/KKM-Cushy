/* Halaman Presensi (anggota) */
import { supabase } from '../supabase.js';
import { requireAktif } from '../guard.js';
import {
  $, $$, setAlert, clearAlert, setBusy, hariIniWIB, tanggalPendek,
  LABEL_STATUS,
} from '../ui.js';
import { APP, PERSEN_MODE } from '../config.js';
import { pasangTabbar } from '../nav.js';
import { unduhPresensiPribadi } from '../lib/export.js';

pasangTabbar('Presensi');

const el = {
  tanggal: $('#tanggal-hari-ini'),
  alert: $('#alert'),
  segment: $('#segment'),
  tombol: () => $$('#segment .segment__btn'),
  catatan: $('#catatan'),
  catatanWajib: $('#catatan-wajib'),
  infoKunci: $('#info-kunci'),
  btnSimpan: $('#btn-simpan'),
  nH: $('#n-h'), nI: $('#n-i'), nS: $('#n-s'), nA: $('#n-a'), nB: $('#n-b'),
  persen: $('#persen-teks'),
  riwayat: $('#riwayat'),
  namaAtas: $('#nama-atas'),
  peran: $('#peran'),
  infoPeriode: $('#info-periode'),
  btnUnduh: $('#btn-unduh'),
};

const state = {
  profile: null,
  hariIni: hariIniWIB(),
  rows: new Map(),      // tanggal -> { status, catatan }
  dipilih: null,
  bisaUbah: false,
};

const kunciDraf = () => `kkm-draft-presensi-${state.profile?.id || 'x'}`;

/* ----------------------------- bantu tanggal ----------------------------- */
function geser(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function tanggalSampaiHariIni() {
  const akhir = state.hariIni < APP.periodeSelesai ? state.hariIni : APP.periodeSelesai;
  if (akhir < APP.periodeMulai) return [];
  const hasil = [];
  for (let t = akhir; t >= APP.periodeMulai; t = geser(t, -1)) hasil.push(t);
  return hasil;
}

/* ----------------------------- pemuatan data ----------------------------- */
async function muat() {
  const { data, error } = await supabase
    .from('attendance')
    .select('tanggal, status, catatan')
    .eq('user_id', state.profile.id)
    .gte('tanggal', APP.periodeMulai)
    .lte('tanggal', APP.periodeSelesai)
    .order('tanggal', { ascending: false });

  if (error) throw error;

  state.rows = new Map((data || []).map((r) => [r.tanggal, r]));
}

/* ----------------------------- tampilan ----------------------------- */
function renderRingkasan() {
  const tanggal = tanggalSampaiHariIni();
  const hitung = { H: 0, I: 0, S: 0, A: 0 };

  for (const t of tanggal) {
    const baris = state.rows.get(t);
    if (baris && hitung[baris.status] !== undefined) hitung[baris.status] += 1;
  }

  const belum = tanggal.length - (hitung.H + hitung.I + hitung.S + hitung.A);
  el.nH.textContent = hitung.H;
  el.nI.textContent = hitung.I;
  el.nS.textContent = hitung.S;
  el.nA.textContent = hitung.A;
  el.nB.textContent = Math.max(0, belum);

  if (!tanggal.length) {
    el.persen.textContent = 'Belum memasuki periode KKM.';
    return;
  }
  const pembilang = PERSEN_MODE === 'HIS'
    ? hitung.H + hitung.I + hitung.S
    : hitung.H;
  const persen = Math.round((pembilang / tanggal.length) * 100);
  el.persen.textContent =
    `Kehadiran ${persen}% · ${pembilang} dari ${tanggal.length} hari berjalan. ` +
    `Perhitungan mengikuti rumus sementara dan dapat disesuaikan setelah DPL menetapkan.`;
}

/** Angka ringkasan untuk keperluan ekspor. */
function hitungAngka() {
  const tanggal = tanggalSampaiHariIni();
  const h = { H: 0, I: 0, S: 0, A: 0 };
  for (const t of tanggal) {
    const b = state.rows.get(t);
    if (b && h[b.status] !== undefined) h[b.status] += 1;
  }
  const belum = Math.max(0, tanggal.length - (h.H + h.I + h.S + h.A));
  const pembilang = PERSEN_MODE === 'HIS' ? h.H + h.I + h.S : h.H;
  return {
    ...h,
    belum,
    hari: tanggal.length,
    persen: tanggal.length ? Math.round((pembilang / tanggal.length) * 100) : 0,
  };
}

function renderRiwayat() {
  const tanggal = tanggalSampaiHariIni();
  const gabungan = new Set([...tanggal, ...state.rows.keys()]);
  const daftar = Array.from(gabungan).sort();

  el.riwayat.replaceChildren();

  if (!daftar.length) {
    const kosong = document.createElement('p');
    kosong.className = 'empty';
    kosong.textContent = `Belum ada riwayat. Periode KKM dimulai ${tanggalPendek(APP.periodeMulai)}.`;
    el.riwayat.appendChild(kosong);
    return;
  }

  /* sel kosong di awal supaya tanggal jatuh pada kolom hari yang benar */
  const hariPertama = new Date(`${daftar[0]}T00:00:00Z`).getUTCDay();
  for (let i = 0; i < hariPertama; i++) {
    const kosong = document.createElement('span');
    kosong.className = 'hari hari--luar';
    el.riwayat.appendChild(kosong);
  }

  for (const t of daftar) {
    const baris = state.rows.get(t);

    const sel = document.createElement('span');
    sel.className = 'hari';
    if (baris) sel.classList.add(`c-${baris.status}`);
    else sel.classList.add('hari--kosong');
    if (t === state.hariIni) sel.classList.add('hari--ini');

    const tgl = document.createElement('span');
    tgl.className = 'hari__tgl';
    tgl.textContent = String(Number(t.slice(8, 10)));
    sel.appendChild(tgl);

    const status = document.createElement('span');
    status.className = 'hari__status';
    status.textContent = baris ? baris.status : '·';
    sel.appendChild(status);

    const label = baris
      ? `${LABEL_STATUS[baris.status] || baris.status}${baris.catatan ? `: ${baris.catatan}` : ''}`
      : 'Belum mengisi';
    sel.title = `${tanggalPendek(t)} - ${label}`;
    sel.setAttribute('aria-label', `${tanggalPendek(t)}: ${label}`);

    el.riwayat.appendChild(sel);
  }
}

function pilih(status) {
  state.dipilih = status;
  for (const b of el.tombol()) {
    b.setAttribute('aria-pressed', String(b.dataset.status === status));
  }
  const wajib = status === 'I' || status === 'S';
  el.catatanWajib.textContent = wajib ? '(wajib untuk Izin/Sakit)' : '(opsional)';
  el.catatan.setAttribute('aria-required', String(wajib));
  simpanDraf();
}

function renderForm() {
  const dalamPeriode =
    state.hariIni >= APP.periodeMulai && state.hariIni <= APP.periodeSelesai;
  const baris = state.rows.get(state.hariIni);
  const alpa = baris?.status === 'A';

  state.bisaUbah = dalamPeriode && !alpa;

  const semuaTombol = el.tombol();
  for (const b of semuaTombol) b.disabled = !state.bisaUbah;
  el.catatan.disabled = !state.bisaUbah;
  el.btnSimpan.disabled = !state.bisaUbah;

  if (!dalamPeriode) {
    el.infoKunci.textContent =
      `Presensi hanya dibuka ${tanggalPendek(APP.periodeMulai)} sampai ` +
      `${tanggalPendek(APP.periodeSelesai)}.`;
    el.btnSimpan.textContent = 'Di luar periode';
    return;
  }

  if (alpa) {
    el.infoKunci.textContent =
      'Status Alpa hari ini ditetapkan oleh Admin dan tidak dapat diubah sendiri. ' +
      'Hubungi Admin bila ada kekeliruan.';
    el.btnSimpan.textContent = 'Terkunci oleh Admin';
    return;
  }

  el.btnSimpan.textContent = baris ? 'Perbarui presensi' : 'Simpan presensi';

  if (baris) {
    state.dipilih = baris.status;
    el.catatan.value = baris.catatan || '';
    el.infoKunci.textContent =
      'Presensi hari ini sudah tersimpan. Masih bisa diubah sampai tengah malam WIB.';
  } else {
    /* pulihkan draf bila ada dan masih untuk hari ini */
    const draf = bacaDraf();
    if (draf && draf.tanggal === state.hariIni) {
      state.dipilih = draf.status || null;
      el.catatan.value = draf.catatan || '';
      setAlert(el.alert, 'info',
        'Draf pilihan Anda dipulihkan. Tekan Simpan untuk mengirim ulang.');
    } else {
      state.dipilih = null;
      el.catatan.value = '';
    }
  }

  for (const b of el.tombol()) {
    b.setAttribute('aria-pressed', String(b.dataset.status === state.dipilih));
  }
  const wajib = state.dipilih === 'I' || state.dipilih === 'S';
  el.catatanWajib.textContent = wajib ? '(wajib untuk Izin/Sakit)' : '(opsional)';
}

/* ----------------------------- draf lokal ----------------------------- */
function simpanDraf() {
  if (!state.bisaUbah) return;
  try {
    localStorage.setItem(kunciDraf(), JSON.stringify({
      tanggal: state.hariIni,
      status: state.dipilih,
      catatan: el.catatan.value,
    }));
  } catch { /* penyimpanan penuh: abaikan */ }
}

function bacaDraf() {
  try {
    const mentah = localStorage.getItem(kunciDraf());
    return mentah ? JSON.parse(mentah) : null;
  } catch { return null; }
}

function hapusDraf() {
  try { localStorage.removeItem(kunciDraf()); } catch { /* abaikan */ }
}

/* ----------------------------- aksi ----------------------------- */
el.segment.addEventListener('click', (e) => {
  const btn = e.target.closest('.segment__btn');
  if (!btn || btn.disabled) return;
  pilih(btn.dataset.status);
});

el.catatan.addEventListener('input', simpanDraf);

el.btnSimpan.addEventListener('click', async () => {
  clearAlert(el.alert);

  if (!state.bisaUbah) return;

  if (!state.dipilih) {
    setAlert(el.alert, 'error', 'Pilih status kehadiran terlebih dahulu (H, I, atau S).');
    return;
  }

  const catatan = el.catatan.value.trim();
  if ((state.dipilih === 'I' || state.dipilih === 'S') && !catatan) {
    setAlert(el.alert, 'error', 'Catatan wajib diisi untuk status Izin atau Sakit.');
    el.catatan.focus();
    return;
  }

  setBusy(el.btnSimpan, true, 'Menyimpan…');
  try {
    const { error } = await supabase.from('attendance').upsert(
      {
        user_id: state.profile.id,
        tanggal: state.hariIni,
        status: state.dipilih,
        catatan: catatan || null,
      },
      { onConflict: 'user_id,tanggal' },
    );
    if (error) throw error;

    hapusDraf();
    await muat();
    renderRingkasan();
    renderForm();
    renderRiwayat();

    setAlert(el.alert, 'ok',
      `Presensi tersimpan: ${LABEL_STATUS[state.dipilih]} ` +
      `(${tanggalPendek(state.hariIni)}).`);
  } catch (err) {
    const pesan = String(err?.message || '');
    if (pesan.includes('row-level security') || pesan.includes('violates row-level')) {
      setAlert(el.alert, 'error',
        'Presensi tidak dapat disimpan. Kemungkinan tanggal sudah berganti atau ' +
        'status Alpa sudah ditetapkan Admin. Muat ulang halaman.');
    } else {
      setAlert(el.alert, 'error',
        'Gagal menyimpan. Periksa sinyal internet lalu coba lagi.');
    }
  } finally {
    setBusy(el.btnSimpan, false);
    el.btnSimpan.textContent = state.rows.get(state.hariIni)
      ? 'Perbarui presensi'
      : 'Simpan presensi';
  }
});

/* ----------------------------- unduh PDF ----------------------------- */
el.btnUnduh.addEventListener('click', async () => {
  if (!state.profile) return;
  setBusy(el.btnUnduh, true, 'Menyiapkan…');
  try {
    const tanggal = tanggalSampaiHariIni().slice().reverse();
    const baris = tanggal.map((t) => {
      const r = state.rows.get(t);
      return { tanggal: t, status: r?.status || null, catatan: r?.catatan || null };
    });
    await unduhPresensiPribadi(state.profile, baris, hitungAngka());
  } catch {
    setAlert(el.alert, 'error', 'Gagal membuat PDF. Periksa sinyal lalu coba lagi.');
  } finally {
    setBusy(el.btnUnduh, false);
  }
});

/* ----------------------------- mulai ----------------------------- */
(async () => {
  const ctx = await requireAktif();
  if (!ctx) return;

  state.profile = ctx.profile;
  el.namaAtas.textContent = ctx.profile.full_name.split(' ')[0];
  el.peran.textContent = ctx.profile.role === 'admin' ? 'Admin' : 'Anggota';
  el.tanggal.textContent = tanggalPendek(state.hariIni);
  el.infoPeriode.textContent =
    `Periode ${tanggalPendek(APP.periodeMulai)} – ${tanggalPendek(APP.periodeSelesai)}`;

  try {
    await muat();
  } catch {
    setAlert(el.alert, 'error',
      'Data presensi gagal dimuat. Periksa sinyal lalu muat ulang halaman.');
    el.riwayat.replaceChildren();
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Tidak dapat memuat data.';
    el.riwayat.appendChild(li);
    return;
  }

  renderRingkasan();
  renderForm();
  renderRiwayat();
})();
