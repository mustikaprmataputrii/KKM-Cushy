/* Admin — pantau dan kunci logbook */
import { supabase } from '../supabase.js';
import { requireAdmin } from '../guard.js';
import { $, setAlert, tanggalPendek, tanggalSekarang } from '../ui.js';
import { APP } from '../config.js';
import { pasangNavAdmin } from '../nav.js';
import { ambilSemua } from '../lib/data.js';
import { unduhLogbookGabungan } from '../lib/export.js';

pasangNavAdmin('Logbook');

const el = {
  ringkas: $('#ringkas'),
  alert: $('#alert'),
  fAnggota: $('#f-anggota'),
  fHari: $('#f-hari'),
  stat: $('#stat'),
  kosong: $('#kosong'),
  kosongInfo: $('#kosong-info'),
  daftar: $('#daftar'),
  aksiEkspor: $('#aksi-ekspor'),
  namaAtas: $('#nama-atas'),
};

const state = {
  anggota: [],
  entri: [],
  filterAnggota: '',
  filterHari: 7,
  hariIni: '',
};

/* ----------------------------- bantu ----------------------------- */
function geser(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function batasAwal() {
  if (!state.filterHari) return APP.periodeMulai;
  const calon = geser(state.hariIni, -(state.filterHari - 1));
  return calon < APP.periodeMulai ? APP.periodeMulai : calon;
}

function anggotaTampil() {
  return state.filterAnggota
    ? state.anggota.filter((a) => a.id === state.filterAnggota)
    : state.anggota;
}

function entriTampil() {
  const awal = batasAwal();
  return state.entri
    .filter((e) => e.tanggal >= awal)
    .filter((e) => !state.filterAnggota || e.user_id === state.filterAnggota)
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id);
}

/* ----------------------------- muat ----------------------------- */
async function muat() {
  const [anggota, entri] = await Promise.all([
    ambilSemua('profiles', 'id, full_name, nim, proker, status',
      (q) => q.eq('status', 'aktif').order('full_name')),
    ambilSemua('logbook',
      'id, user_id, tanggal, kegiatan, hasil, tindak_lanjut, terkunci',
      (q) => q.order('tanggal', { ascending: false }).order('id', { ascending: false })),
  ]);

  state.anggota = anggota;
  state.entri = entri;

  if (el.fAnggota.options.length === 1) {
    for (const a of anggota) {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = `${a.full_name} (${a.nim})`;
      el.fAnggota.appendChild(o);
    }
  }
}

/* ----------------------------- render ----------------------------- */
function renderStat() {
  const awal = batasAwal();
  const daftar = anggotaTampil();
  const jumlah = new Map();
  for (const e of state.entri) {
    if (e.tanggal < awal) continue;
    jumlah.set(e.user_id, (jumlah.get(e.user_id) || 0) + 1);
  }

  const total = [...jumlah.entries()]
    .filter(([id]) => !state.filterAnggota || id === state.filterAnggota)
    .reduce((n, [, v]) => n + v, 0);

  const terkunci = state.entri.filter((e) => e.terkunci
    && e.tanggal >= awal
    && (!state.filterAnggota || e.user_id === state.filterAnggota)).length;

  const belum = daftar.filter((a) => !jumlah.get(a.id)).length;

  el.stat.replaceChildren();
  for (const [label, nilai] of [
    ['Entri', total],
    ['Sudah mengisi', daftar.length - belum],
    ['Belum mengisi', belum],
    ['Terkunci', terkunci],
  ]) {
    const div = document.createElement('span');
    div.className = 'pill';
    const b = document.createElement('strong');
    b.textContent = String(nilai);
    div.append(b, document.createTextNode(` ${label}`));
    el.stat.appendChild(div);
  }

  el.ringkas.textContent = `Sejak ${tanggalPendek(awal)} · ${daftar.length} anggota aktif`;
}

function renderKosong() {
  const awal = batasAwal();
  const daftar = anggotaTampil();
  const punya = new Set(state.entri.filter((e) => e.tanggal >= awal).map((e) => e.user_id));
  const belum = daftar.filter((a) => !punya.has(a.id));

  el.kosong.replaceChildren();
  if (!belum.length) {
    el.kosongInfo.textContent = 'Semua anggota sudah mengisi pada rentang ini.';
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Tidak ada yang tertinggal.';
    el.kosong.appendChild(li);
    return;
  }
  el.kosongInfo.textContent = `${belum.length} anggota belum mengisi pada rentang ini.`;
  for (const a of belum) {
    const li = document.createElement('li');
    li.className = 'list__item';
    const utama = document.createElement('div');
    utama.className = 'list__main';
    const nama = document.createElement('div');
    nama.className = 'list__text';
    nama.textContent = a.full_name;
    const meta = document.createElement('div');
    meta.className = 'list__note';
    meta.textContent = `${a.nim} · ${a.proker || '—'}`;
    utama.append(nama, meta);
    li.appendChild(utama);
    el.kosong.appendChild(li);
  }
}

function renderDaftar() {
  const daftar = entriTampil();
  const nama = new Map(state.anggota.map((a) => [a.id, a]));
  el.daftar.replaceChildren();

  if (!daftar.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Belum ada entri pada rentang ini.';
    el.daftar.appendChild(li);
    return;
  }

  for (const e of daftar) {
    const a = nama.get(e.user_id);
    const li = document.createElement('li');
    li.className = 'list__item';

    const utama = document.createElement('div');
    utama.className = 'list__main';

    const tanggalEl = document.createElement('div');
    tanggalEl.className = 'list__date';
    tanggalEl.textContent = `${tanggalPendek(e.tanggal)} · ${a?.full_name || 'Anggota'}`;
    utama.appendChild(tanggalEl);

    const keg = document.createElement('div');
    keg.className = 'list__text';
    keg.textContent = e.kegiatan;
    utama.appendChild(keg);

    if (e.hasil) {
      const h = document.createElement('div');
      h.className = 'list__note';
      h.textContent = `Hasil: ${e.hasil}`;
      utama.appendChild(h);
    }

    const aksi = document.createElement('div');
    aksi.className = 'row-actions';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = e.terkunci ? 'btn btn--ghost' : 'btn btn--secondary';
    b.textContent = e.terkunci ? 'Buka kunci' : 'Kunci';
    b.addEventListener('click', async () => {
      b.disabled = true;
      const { error } = await supabase.from('logbook')
        .update({ terkunci: !e.terkunci })
        .eq('id', e.id);
      b.disabled = false;
      if (error) {
        setAlert(el.alert, 'error', 'Gagal mengubah status kunci.');
        return;
      }
      e.terkunci = !e.terkunci;
      renderDaftar();
      renderStat();
      setAlert(el.alert, 'ok', e.terkunci ? 'Entri dikunci.' : 'Kunci dibuka.');
    });
    aksi.appendChild(b);
    utama.appendChild(aksi);

    const sisi = document.createElement('div');
    sisi.className = 'list__side';
    if (e.terkunci) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Terkunci';
      sisi.appendChild(badge);
    }

    li.append(utama, sisi);
    el.daftar.appendChild(li);
  }
}

function renderEkspor() {
  el.aksiEkspor.replaceChildren();
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn--primary btn--small';
  b.textContent = 'Unduh logbook gabungan (PDF)';
  b.addEventListener('click', async () => {
    const daftar = entriTampil().slice().sort((x, y) => x.tanggal.localeCompare(y.tanggal));
    if (!daftar.length) {
      setAlert(el.alert, 'info', 'Belum ada entri untuk diekspor.');
      return;
    }
    const nama = new Map(state.anggota.map((a) => [a.id, a]));
    const asli = b.textContent;
    b.disabled = true;
    b.textContent = 'Menyiapkan…';
    try {
      await unduhLogbookGabungan({
        anggota: anggotaTampil(),
        entri: daftar.map((e) => ({ ...e, nama: nama.get(e.user_id)?.full_name || 'Anggota' })),
      });
    } catch {
      setAlert(el.alert, 'error', 'Gagal membuat PDF. Periksa sinyal lalu coba lagi.');
    } finally {
      b.disabled = false;
      b.textContent = asli;
    }
  });
  el.aksiEkspor.appendChild(b);
}

function render() {
  renderStat();
  renderKosong();
  renderDaftar();
  renderEkspor();
}

/* ----------------------------- kontrol ----------------------------- */
el.fAnggota.addEventListener('change', () => {
  state.filterAnggota = el.fAnggota.value;
  render();
});

el.fHari.addEventListener('change', () => {
  state.filterHari = Number(el.fHari.value);
  render();
});

/* ----------------------------- mulai ----------------------------- */
(async () => {
  const ctx = await requireAdmin();
  if (!ctx) return;
  el.namaAtas.textContent = ctx.profile.full_name.split(' ')[0];
  state.hariIni = tanggalSekarang();

  try {
    await muat();
    render();
  } catch {
    setAlert(el.alert, 'error', 'Data logbook gagal dimuat. Periksa sinyal lalu muat ulang.');
    el.daftar.innerHTML = '<li class="empty">Tidak dapat memuat data.</li>';
  }
})();
