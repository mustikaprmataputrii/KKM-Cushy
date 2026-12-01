/* Admin · rekap presensi harian, mingguan, periode + koreksi */
import { supabase } from '../supabase.js';
import { requireAdmin } from '../guard.js';
import { $, $$, setAlert, clearAlert, setBusy } from '../ui.js';
import { pasangShell } from '../shell.js';
import { APP, PERSEN_MODE } from '../config.js';
import { ambilSemua } from '../lib/data.js';
import {
  tanggalPendek, geser, selisih, namaHariSingkat, angkaTanggal,
  unduhPresensiMingguan, unduhRekapPeriode, unduhRekapExcel,
} from '../lib/export.js';


const el = {
  ringkas: $('#ringkas'),
  alert: $('#alert'),
  tabs: $('#tabs'),
  tabel: $('#tabel'),
  papan: $('#papan-rekap'),
  aksiEkspor: $('#aksi-ekspor'),
  catatan: $('#catatan-rumus'),
  fProker: $('#f-proker'),
  wrapTanggal: $('#wrap-tanggal'),
  fTanggal: $('#f-tanggal'),
  tanggalTeks: $('#tanggal-teks'),
  wrapMinggu: $('#wrap-minggu'),
  fMinggu: $('#f-minggu'),
  aksiHarian: $('#aksi-harian'),
  btnAlpa: $('#btn-alpa'),
  dlg: $('#dlg-edit'),
  dlgInfo: $('#dlg-info'),
  form: $('#form-edit'),
  fStatus: $('#f-status'),
  fCatatan: $('#f-catatan'),
  dlgBatal: $('#dlg-batal'),
  dlgSimpan: $('#dlg-simpan'),
};

const state = {
  anggota: [],
  peta: new Map(),      // `${user_id}|${tanggal}` -> { status, catatan }
  data: [],             // baris mentah
  view: 'harian',
  tanggal: APP.periodeMulai,
  minggu: 1,
  proker: '',
  edit: null,
  hariBerjalan: 0,
};

const LABEL = { H: 'Hadir', I: 'Izin', S: 'Sakit', A: 'Alpa' };
const MINGGU = 6;

/* ----------------------------- bantu ----------------------------- */
function dalamPeriode(t) {
  return t >= APP.periodeMulai && t <= APP.periodeSelesai;
}

function batasHariIni() {
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: APP.zonaWaktu });
  if (hariIni < APP.periodeMulai) return APP.periodeMulai;
  if (hariIni > APP.periodeSelesai) return APP.periodeSelesai;
  return hariIni;
}

function rentangMinggu(n) {
  const awal = geser(APP.periodeMulai, (n - 1) * 7);
  let akhir = geser(awal, 6);
  if (akhir > APP.periodeSelesai) akhir = APP.periodeSelesai;
  return { awal, akhir };
}

function hariMinggu(n) {
  const { awal, akhir } = rentangMinggu(n);
  const hasil = [];
  for (let t = awal; t <= akhir; t = geser(t, 1)) hasil.push(t);
  return hasil;
}

function anggotaTampil() {
  return state.proker
    ? state.anggota.filter((a) => a.proker === state.proker)
    : state.anggota;
}

function kunci(uid, tgl) {
  return `${uid}|${tgl}`;
}

function hitungRingkasan(daftarAnggota, dari, akhir) {
  const batas = akhir > batasHariIni() ? batasHariIni() : akhir;
  const hari = batas >= dari ? selisih(dari, batas) + 1 : 0;
  const hasil = new Map();

  for (const a of daftarAnggota) {
    hasil.set(a.id, { H: 0, I: 0, S: 0, A: 0, belum: hari, persen: 0 });
  }
  for (const r of state.data) {
    if (r.tanggal < dari || r.tanggal > batas) continue;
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

/* ----------------------------- muat ----------------------------- */
async function muat() {
  const [anggota, proker, data] = await Promise.all([
    ambilSemua('profiles',
      'id, full_name, nim, prodi, divisi, proker, role, status',
      (q) => q.eq('status', 'aktif').order('full_name')),
    supabase.from('ref_proker').select('nama').order('urutan'),
    ambilSemua('attendance',
      'user_id, tanggal, status, catatan',
      (q) => q.gte('tanggal', APP.periodeMulai).lte('tanggal', APP.periodeSelesai).order('tanggal')),
  ]);

  state.anggota = anggota;
  state.data = data;
  state.peta = new Map(data.map((r) => [kunci(r.user_id, r.tanggal), r]));

  if (!el.fProker.options.length || el.fProker.options.length === 1) {
    for (const r of proker.data || []) {
      const o = document.createElement('option');
      o.value = r.nama;
      o.textContent = r.nama;
      el.fProker.appendChild(o);
    }
  }
}

/* ----------------------------- render ----------------------------- */
function renderRingkas() {
  if (state.view === 'harian') {
    const daftar = anggotaTampil();
    const isi = daftar.map((a) => state.peta.get(kunci(a.id, state.tanggal))?.status || '');
    const h = { H: 0, I: 0, S: 0, A: 0, kosong: 0 };
    for (const s of isi) s ? h[s]++ : h.kosong++;
    el.ringkas.textContent =
      `${tanggalPendek(state.tanggal)} · ${h.H} hadir · ${h.I} izin · ${h.S} sakit · ` +
      `${h.A} alpa · ${h.kosong} belum mengisi`;
  } else if (state.view === 'mingguan') {
    const { awal, akhir } = rentangMinggu(state.minggu);
    el.ringkas.textContent = `Minggu ke-${state.minggu} · ${tanggalPendek(awal)} – ${tanggalPendek(akhir)}`;
  } else {
    el.ringkas.textContent = `Periode ${tanggalPendek(APP.periodeMulai)} – ${tanggalPendek(APP.periodeSelesai)}`;
  }
}

function renderPapanHarian() {
  const daftar = anggotaTampil();
  const status = daftar.map((a) => state.peta.get(kunci(a.id, state.tanggal))?.status || '');
  const h = { H: 0, I: 0, S: 0, A: 0, kosong: 0 };
  status.forEach((v) => (v ? h[v]++ : h.kosong++));

  el.papan.replaceChildren();
  if (state.view !== 'harian') return;

  const kepala = document.createElement('div');
  kepala.className = 'rk rk--kepala';
  kepala.innerHTML = '<i class="hh hh--nama">RINGKASAN</i>' +
    ['H', 'I', 'S', 'A', 'BELUM'].map((x) => `<i class="hh">${x}</i>`).join('');
  el.papan.appendChild(kepala);

  const baris = document.createElement('div');
  baris.className = 'rk';
  baris.innerHTML = '<span style="color:#f4e6b0;font-size:12px">Semua proker</span>' +
    [h.H, h.I, h.S, h.A, h.kosong].map((n) => `<i class="f">${n}</i>`).join('');
  el.papan.appendChild(baris);
}

function renderHarian() {
  const daftar = anggotaTampil();
  const table = document.createElement('table');
  table.className = 'table';

  const thead = document.createElement('thead');
  thead.innerHTML = '<tr><th>Nama</th><th>Divisi</th><th class="num">Status</th><th>Catatan</th><th></th></tr>';
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (const a of daftar) {
    const r = state.peta.get(kunci(a.id, state.tanggal));
    const tr = document.createElement('tr');

    const tdNama = document.createElement('td');
    tdNama.textContent = a.full_name;
    tr.appendChild(tdNama);

    const tdDiv = document.createElement('td');
    tdDiv.textContent = a.divisi || '-';
    tr.appendChild(tdDiv);

    const tdStatus = document.createElement('td');
    tdStatus.className = 'num';
    const badge = document.createElement('span');
    badge.className = r ? (r.status === 'H' ? 'badge badge--ok'
      : r.status === 'A' ? 'badge badge--danger' : 'badge badge--warn') : 'badge';
    badge.textContent = r ? r.status : '-';
    tdStatus.appendChild(badge);
    tr.appendChild(tdStatus);

    const tdCat = document.createElement('td');
    tdCat.textContent = r?.catatan || '';
    tr.appendChild(tdCat);

    const tdAksi = document.createElement('td');
    const b = document.createElement('button');
    b.className = 'btn btn--secondary btn--small';
    b.type = 'button';
    b.textContent = 'Ubah';
    b.addEventListener('click', () => bukaEdit(a, state.tanggal, r));
    tdAksi.appendChild(b);
    tr.appendChild(tdAksi);

    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  el.tabel.replaceChildren(table);
}

function renderMingguan() {
  const hari = hariMinggu(state.minggu);
  const daftar = anggotaTampil();

  const table = document.createElement('table');
  table.className = 'matrix';

  const thead = document.createElement('thead');
  const trh = document.createElement('tr');
  ['No', 'Nama', 'NIM', ...hari.map((t) => `${namaHariSingkat(t)}\n${angkaTanggal(t)}`)].forEach((teks, i) => {
    const th = document.createElement('th');
    th.textContent = teks;
    if (i >= 3) th.style.whiteSpace = 'pre';
    trh.appendChild(th);
  });
  thead.appendChild(trh);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  daftar.forEach((a, i) => {
    const tr = document.createElement('tr');
    const no = document.createElement('td');
    no.textContent = i + 1;
    tr.appendChild(no);

    const nm = document.createElement('td');
    nm.className = 'nama';
    nm.textContent = a.full_name;
    tr.appendChild(nm);

    const nim = document.createElement('td');
    nim.textContent = a.nim;
    tr.appendChild(nim);

    for (const t of hari) {
      const td = document.createElement('td');
      const r = state.peta.get(kunci(a.id, t));
      td.textContent = r ? r.status : '·';
      td.className = r ? `c-${r.status}` : 'c-kosong';
      td.style.cursor = 'pointer';
      td.title = 'Klik untuk mengisi/mengubah';
      td.addEventListener('click', () => bukaEdit(a, t, r));
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  el.tabel.replaceChildren(table);
}

function renderPeriode() {
  const daftar = anggotaTampil();
  const { hasil, hari } = hitungRingkasan(daftar, APP.periodeMulai, APP.periodeSelesai);
  state.hariBerjalan = hari;

  const table = document.createElement('table');
  table.className = 'table';
  table.innerHTML =
    '<thead><tr><th>Nama</th><th>Divisi</th><th class="num">H</th><th class="num">I</th>' +
    '<th class="num">S</th><th class="num">A</th><th class="num">Belum</th><th class="num">%</th></tr></thead>';

  const tbody = document.createElement('tbody');
  for (const a of daftar) {
    const h = hasil.get(a.id);
    const tr = document.createElement('tr');
    const sel = (teks, num) => {
      const td = document.createElement('td');
      td.textContent = teks;
      if (num) td.className = 'num';
      return td;
    };
    tr.append(
      sel(a.full_name), sel(a.divisi || '-'),
      sel(String(h.H), true), sel(String(h.I), true), sel(String(h.S), true),
      sel(String(h.A), true), sel(String(h.belum), true), sel(`${h.persen}%`, true),
    );
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  el.tabel.replaceChildren(table);

  el.catatan.textContent =
    `Dihitung dari ${hari} hari berjalan. Persentase memakai rumus sementara ` +
    `(${PERSEN_MODE === 'HIS' ? 'H+I+S' : 'H'} dibagi hari berjalan) sampai DPL menetapkan.`;
}

function labelFilter() {
  return state.proker ? `Proker ${state.proker}` : '';
}

function renderEkspor() {
  el.aksiEkspor.replaceChildren();

  const tombol = (label, fn, kelas = 'btn--secondary') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${kelas} btn--small`;
    b.textContent = label;
    b.addEventListener('click', async () => {
      const asli = b.textContent;
      b.disabled = true;
      b.textContent = 'Menyiapkan…';
      try { await fn(); } catch {
        setAlert(el.alert, 'error', 'Ekspor gagal. Periksa sinyal lalu coba lagi.');
      } finally {
        b.disabled = false;
        b.textContent = asli;
      }
    });
    return b;
  };

  if (state.view === 'harian') {
    el.aksiEkspor.appendChild(tombol('Excel tanggal ini', async () => {
      const daftar = anggotaTampil();
      const rows = state.data.filter((r) => r.tanggal === state.tanggal);
      const { hasil } = hitungRingkasan(daftar, state.tanggal, state.tanggal);
      await unduhRekapExcel({
        anggota: daftar, ringkasan: hasil, attendance: rows,
        filterLabel: `Tanggal ${tanggalPendek(state.tanggal)}`,
      });
    }));
  } else if (state.view === 'mingguan') {
    const { awal, akhir } = rentangMinggu(state.minggu);
    const hari = hariMinggu(state.minggu);

    el.aksiEkspor.appendChild(tombol('PDF mingguan', async () => {
      await unduhPresensiMingguan({
        anggota: anggotaTampil(),
        hari,
        data: state.peta,
        minggu: state.minggu,
        awal,
        akhir,
        filterLabel: labelFilter(),
      });
    }, 'btn--primary'));

    el.aksiEkspor.appendChild(tombol('Excel minggu ini', async () => {
      const daftar = anggotaTampil();
      const rows = state.data.filter((r) => r.tanggal >= awal && r.tanggal <= akhir);
      const { hasil } = hitungRingkasan(daftar, awal, akhir);
      await unduhRekapExcel({
        anggota: daftar, ringkasan: hasil, attendance: rows,
        filterLabel: `Minggu ke-${state.minggu}`,
      });
    }));
  } else {
    const daftar = anggotaTampil();
    const { hasil, hari } = hitungRingkasan(daftar, APP.periodeMulai, APP.periodeSelesai);

    el.aksiEkspor.appendChild(tombol('PDF periode', async () => {
      await unduhRekapPeriode({
        anggota: daftar,
        ringkasan: hasil,
        filterLabel: labelFilter(),
        hariBerjalan: hari,
      });
    }, 'btn--primary'));

    el.aksiEkspor.appendChild(tombol('Excel periode', async () => {
      await unduhRekapExcel({
        anggota: daftar, ringkasan: hasil,
        attendance: state.data, filterLabel: labelFilter(),
      });
    }));
  }
}

function render() {
  renderRingkas();
  renderPapanHarian();
  if (state.view === 'harian') renderHarian();
  else if (state.view === 'mingguan') renderMingguan();
  else renderPeriode();
  renderEkspor();
}

/* ----------------------------- koreksi ----------------------------- */
function bukaEdit(anggota, tanggal, baris) {
  state.edit = { uid: anggota.id, tanggal, nama: anggota.full_name, nim: anggota.nim };
  el.dlgInfo.textContent = `${anggota.full_name} (${anggota.nim}) · ${tanggalPendek(tanggal)}`;
  el.fStatus.value = baris?.status || 'H';
  el.fCatatan.value = baris?.catatan || '';
  el.dlg.showModal();
}

el.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert(el.alert);

  const status = el.fStatus.value;
  const catatan = el.fCatatan.value.trim();

  if ((status === 'I' || status === 'S') && !catatan) {
    setAlert(el.alert, 'error',
      'Catatan wajib diisi untuk Izin atau Sakit. Perubahan belum disimpan.');
    return;
  }

  setBusy(el.dlgSimpan, true, 'Menyimpan…');
  const { error } = await supabase.from('attendance').upsert(
    { user_id: state.edit.uid, tanggal: state.edit.tanggal, status, catatan: catatan || null },
    { onConflict: 'user_id,tanggal' },
  );
  setBusy(el.dlgSimpan, false);

  if (error) {
    setAlert(el.alert, 'error', 'Presensi gagal disimpan. Periksa sinyal lalu coba lagi.');
    return;
  }

  el.dlg.close();
  await muat();
  render();
  setAlert(el.alert, 'ok',
    `Presensi ${state.edit.nama} tanggal ${tanggalPendek(state.edit.tanggal)} disimpan (${LABEL[status]}).`);
});

el.dlgBatal.addEventListener('click', () => el.dlg.close());

el.btnAlpa.addEventListener('click', async () => {
  const daftar = anggotaTampil();
  const belum = daftar.filter((a) => !state.peta.has(kunci(a.id, state.tanggal)));
  if (!belum.length) {
    setAlert(el.alert, 'info', 'Semua anggota sudah mengisi pada tanggal ini.');
    return;
  }
  if (!window.confirm(
    `Tandai ALPA untuk ${belum.length} anggota yang belum mengisi tanggal ` +
    `${tanggalPendek(state.tanggal)}?\n\nTindakan ini tercatat sebagai A dan dapat diubah lagi.`,
  )) return;

  setBusy(el.btnAlpa, true, 'Memproses…');
  const { error } = await supabase.from('attendance').upsert(
    belum.map((a) => ({ user_id: a.id, tanggal: state.tanggal, status: 'A', catatan: null })),
    { onConflict: 'user_id,tanggal' },
  );
  setBusy(el.btnAlpa, false);

  if (error) {
    setAlert(el.alert, 'error', 'Gagal menandai Alpa. Periksa sinyal lalu coba lagi.');
    return;
  }
  await muat();
  render();
  setAlert(el.alert, 'ok', `${belum.length} anggota ditandai Alpa.`);
});

/* ----------------------------- kontrol ----------------------------- */
el.tabs.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-view]');
  if (!b) return;
  state.view = b.dataset.view;
  $$('#tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));

  el.wrapTanggal.hidden = state.view !== 'harian';
  el.wrapMinggu.hidden = state.view !== 'mingguan';
  el.aksiHarian.hidden = state.view !== 'harian';
  el.catatan.hidden = state.view !== 'periode';

  render();
});

el.fProker.addEventListener('change', () => {
  state.proker = el.fProker.value;
  render();
});

el.fTanggal.addEventListener('change', () => {
  if (!dalamPeriode(el.fTanggal.value)) {
    setAlert(el.alert, 'error',
      `Tanggal harus di antara ${tanggalPendek(APP.periodeMulai)} dan ${tanggalPendek(APP.periodeSelesai)}.`);
    el.fTanggal.value = state.tanggal;
    return;
  }
  state.tanggal = el.fTanggal.value;
  el.tanggalTeks.textContent = `Terpilih: ${tanggalPendek(state.tanggal)}`;
  clearAlert(el.alert);
  render();
});

el.fMinggu.addEventListener('change', () => {
  state.minggu = Number(el.fMinggu.value);
  state.view = 'mingguan';
  render();
});

/* ----------------------------- mulai ----------------------------- */
(async () => {
  const ctx = await requireAdmin();
  if (!ctx) return;
  pasangShell({ profile: ctx.profile, aktif: 'Rekap Presensi', dalam: true });

  const hariIni = batasHariIni();
  state.tanggal = hariIni;

  el.fTanggal.min = APP.periodeMulai;
  el.fTanggal.max = APP.periodeSelesai;
  el.fTanggal.value = hariIni;
  el.tanggalTeks.textContent = `Terpilih: ${tanggalPendek(hariIni)}`;

  for (let i = 1; i <= MINGGU; i++) {
    const { awal, akhir } = rentangMinggu(i);
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = `Minggu ${i} (${angkaTanggal(awal)} – ${angkaTanggal(akhir)})`;
    if (i === 1) o.selected = true;
    el.fMinggu.appendChild(o);
  }

  const mingguIni = Math.min(
    MINGGU,
    Math.max(1, Math.floor(selisih(APP.periodeMulai, hariIni) / 7) + 1),
  );
  state.minggu = mingguIni;
  el.fMinggu.value = String(mingguIni);

  try {
    await muat();
    render();
  } catch {
    setAlert(el.alert, 'error', 'Data presensi gagal dimuat. Periksa sinyal lalu muat ulang.');
    el.tabel.innerHTML = '<p class="empty">Tidak dapat memuat data.</p>';
  }
})();
