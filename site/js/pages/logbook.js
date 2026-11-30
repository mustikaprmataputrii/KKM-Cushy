/* Halaman Logbook harian */
import { supabase } from '../supabase.js';
import { requireAktif } from '../guard.js';
import {
  $, setAlert, clearAlert, setBusy, hariIniWIB, tanggalPendek,
} from '../ui.js';
import { APP } from '../config.js';
import { pasangTabbar } from '../nav.js';
import { unduhLogSheet } from '../lib/export.js';

pasangTabbar('Logbook');

const el = {
  form: $('#form-logbook'),
  panel: $('#panel-form'),
  judulForm: $('#judul-form'),
  tanggal: $('#tanggal'),
  tanggalTeks: $('#tanggal-teks'),
  kegiatan: $('#kegiatan'),
  hasil: $('#hasil'),
  tindak: $('#tindak_lanjut'),
  btnSimpan: $('#btn-simpan'),
  btnBatal: $('#btn-batal'),
  infoKunci: $('#info-kunci'),
  alert: $('#alert'),
  daftar: $('#daftar'),
  infoMinggu: $('#info-minggu'),
  namaAtas: $('#nama-atas'),
  peran: $('#peran'),
  btnUnduh: $('#btn-unduh'),
};

const state = {
  profile: null,
  hariIni: hariIniWIB(),
  entri: [],
  editId: null,
};

const kunciDraf = () => `kkm-draft-logbook-${state.profile?.id || 'x'}`;

/* ----------------------------- bantu ----------------------------- */
function geser(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function selisihHari(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

function dalamPeriode(t) {
  return t >= APP.periodeMulai && t <= APP.periodeSelesai;
}

/* ----------------------------- draf ----------------------------- */
let timerDraf = null;
function simpanDraf() {
  if (state.editId) return;            // draf hanya untuk entri baru
  clearTimeout(timerDraf);
  timerDraf = setTimeout(() => {
    try {
      localStorage.setItem(kunciDraf(), JSON.stringify({
        tanggal: el.tanggal.value,
        kegiatan: el.kegiatan.value,
        hasil: el.hasil.value,
        tindak_lanjut: el.tindak.value,
        ts: Date.now(),
      }));
    } catch { /* abaikan */ }
  }, 500);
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

/* ----------------------------- muat ----------------------------- */
async function muat() {
  const { data, error } = await supabase
    .from('logbook')
    .select('id, tanggal, kegiatan, hasil, tindak_lanjut, terkunci, created_at')
    .eq('user_id', state.profile.id)
    .order('tanggal', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw error;
  state.entri = data || [];
}

/* ----------------------------- render ----------------------------- */
function renderInfo() {
  const total = state.entri.length;
  const hari = state.hariIni;
  if (!dalamPeriode(hari)) {
    el.infoMinggu.textContent = `${total} entri tersimpan.`;
    return;
  }
  const minggu = Math.floor(selisihHari(APP.periodeMulai, hari) / 7);
  const awal = geser(APP.periodeMulai, minggu * 7);
  const akhir = geser(awal, 6);
  const jumlah = state.entri.filter((e) => e.tanggal >= awal && e.tanggal <= akhir).length;
  el.infoMinggu.textContent =
    `${total} entri total · ${jumlah} entri minggu ini (${tanggalPendek(awal)} – ${tanggalPendek(akhir)}).`;
}

function tombolAksi(label, kelas, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn ${kelas}`;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function renderDaftar() {
  el.daftar.replaceChildren();

  if (!state.entri.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Belum ada entri. Tambahkan catatan kegiatan pertama Anda.';
    el.daftar.appendChild(li);
    return;
  }

  for (const entri of state.entri) {
    const li = document.createElement('li');
    li.className = 'list__item';

    const utama = document.createElement('div');
    utama.className = 'list__main';

    const tanggalEl = document.createElement('div');
    tanggalEl.className = 'list__date';
    tanggalEl.textContent = tanggalPendek(entri.tanggal);
    utama.appendChild(tanggalEl);

    const kegiatan = document.createElement('div');
    kegiatan.className = 'list__text';
    kegiatan.textContent = entri.kegiatan;
    utama.appendChild(kegiatan);

    if (entri.hasil) {
      const p = document.createElement('div');
      p.className = 'list__note';
      p.textContent = `Hasil: ${entri.hasil}`;
      utama.appendChild(p);
    }
    if (entri.tindak_lanjut) {
      const p = document.createElement('div');
      p.className = 'list__note';
      p.textContent = `Tindak lanjut: ${entri.tindak_lanjut}`;
      utama.appendChild(p);
    }

    if (!entri.terkunci) {
      const aksi = document.createElement('div');
      aksi.className = 'row-actions';
      aksi.appendChild(tombolAksi('Ubah', 'btn--secondary', () => mulaiUbah(entri)));
      aksi.appendChild(tombolAksi('Hapus', 'btn--danger', () => hapus(entri)));
      utama.appendChild(aksi);
    }

    const sisi = document.createElement('div');
    sisi.className = 'list__side';
    if (entri.terkunci) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Terkunci';
      sisi.appendChild(badge);
    }

    li.append(utama, sisi);
    el.daftar.appendChild(li);
  }
}

/* ----------------------------- form ----------------------------- */
function perbaruiTanggalTeks() {
  el.tanggalTeks.textContent = el.tanggal.value
    ? `Terpilih: ${tanggalPendek(el.tanggal.value)}. Boleh tanggal yang terlewat, dalam periode KKM.`
    : 'Boleh memilih tanggal yang terlewat, dalam periode KKM.';
}

function aturBatasTanggal() {
  el.tanggal.min = APP.periodeMulai;
  el.tanggal.max = APP.periodeSelesai;

  let nilai;
  if (state.hariIni < APP.periodeMulai) nilai = APP.periodeMulai;
  else if (state.hariIni > APP.periodeSelesai) nilai = APP.periodeSelesai;
  else nilai = state.hariIni;

  el.tanggal.max = nilai;          // tidak boleh melewati hari ini
  if (!el.tanggal.value) el.tanggal.value = nilai;
  perbaruiTanggalTeks();
}

function resetForm() {
  state.editId = null;
  el.form.reset();
  el.tanggal.value = '';
  aturBatasTanggal();
  el.judulForm.textContent = 'Tambah entri';
  el.btnSimpan.textContent = 'Simpan entri';
  el.btnBatal.hidden = true;
  el.infoKunci.textContent = 'Entri dapat diubah selama belum dikunci Admin.';
  el.kegiatan.focus();
}

function mulaiUbah(entri) {
  state.editId = entri.id;
  el.panel.open = true;
  el.tanggal.value = entri.tanggal;
  el.kegiatan.value = entri.kegiatan || '';
  el.hasil.value = entri.hasil || '';
  el.tindak.value = entri.tindak_lanjut || '';
  el.judulForm.textContent = 'Ubah entri';
  el.btnSimpan.textContent = 'Simpan perubahan';
  el.btnBatal.hidden = false;
  perbaruiTanggalTeks();
  el.infoKunci.textContent = 'Mengubah entri yang sudah ada. Tekan Batal untuk membatalkan.';
  el.panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.kegiatan.focus();
}

async function hapus(entri) {
  if (!window.confirm(
    `Hapus entri tanggal ${tanggalPendek(entri.tanggal)}?\n\n` +
    `"${String(entri.kegiatan).slice(0, 80)}…"\n\nTindakan ini tidak dapat dibatalkan.`,
  )) return;

  try {
    const { error } = await supabase.from('logbook').delete().eq('id', entri.id);
    if (error) throw error;
    if (state.editId === entri.id) resetForm();
    await muat();
    renderDaftar();
    renderInfo();
    setAlert(el.alert, 'ok', 'Entri dihapus.');
  } catch {
    setAlert(el.alert, 'error',
      'Entri tidak dapat dihapus. Kemungkinan sudah dikunci Admin, atau sinyal terputus.');
  }
}

/* ----------------------------- aksi ----------------------------- */
el.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert(el.alert);

  const tanggal = el.tanggal.value;
  const kegiatan = el.kegiatan.value.trim();

  if (!tanggal) {
    setAlert(el.alert, 'error', 'Tanggal wajib diisi.');
    el.tanggal.focus();
    return;
  }
  if (!dalamPeriode(tanggal)) {
    setAlert(el.alert, 'error',
      `Tanggal harus di antara ${tanggalPendek(APP.periodeMulai)} dan ` +
      `${tanggalPendek(APP.periodeSelesai)}.`);
    el.tanggal.focus();
    return;
  }
  if (tanggal > state.hariIni) {
    setAlert(el.alert, 'error', 'Tidak dapat mengisi logbook untuk tanggal yang belum terjadi.');
    el.tanggal.focus();
    return;
  }
  if (!kegiatan) {
    setAlert(el.alert, 'error', 'Kolom Kegiatan wajib diisi.');
    el.kegiatan.focus();
    return;
  }

  const data = {
    tanggal,
    kegiatan,
    hasil: el.hasil.value.trim() || null,
    tindak_lanjut: el.tindak.value.trim() || null,
  };

  setBusy(el.btnSimpan, true, 'Menyimpan…');
  try {
    if (state.editId) {
      const { error } = await supabase.from('logbook').update(data).eq('id', state.editId);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('logbook').insert({ ...data, user_id: state.profile.id });
      if (error) throw error;
      hapusDraf();
    }

    await muat();
    renderDaftar();
    renderInfo();
    resetForm();
    setAlert(el.alert, 'ok', 'Entri tersimpan.');
  } catch (err) {
    const pesan = String(err?.message || '');
    if (pesan.includes('row-level security') || pesan.includes('violates row-level')) {
      setAlert(el.alert, 'error',
        'Entri tidak dapat disimpan. Kemungkinan tanggal di luar periode, tanggal ' +
        'masa depan, atau entri sudah dikunci Admin.');
    } else {
      setAlert(el.alert, 'error',
        'Gagal menyimpan. Periksa sinyal internet lalu coba lagi. Tulisan Anda ' +
        'tetap tersimpan sebagai draf di perangkat ini.');
    }
  } finally {
    setBusy(el.btnSimpan, false);
  }
});

el.btnBatal.addEventListener('click', () => {
  resetForm();
  clearAlert(el.alert);
});

for (const kolom of [el.kegiatan, el.hasil, el.tindak, el.tanggal]) {
  kolom.addEventListener('input', simpanDraf);
  kolom.addEventListener('change', simpanDraf);
}
el.tanggal.addEventListener('change', perbaruiTanggalTeks);

/* ----------------------------- unduh log sheet ----------------------------- */
el.btnUnduh.addEventListener('click', async () => {
  if (!state.profile) return;
  if (!state.entri.length) {
    setAlert(el.alert, 'info', 'Belum ada entri untuk diekspor.');
    return;
  }
  setBusy(el.btnUnduh, true, 'Menyiapkan…');
  try {
    await unduhLogSheet(state.profile, state.entri);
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

  aturBatasTanggal();

  /* pulihkan draf bila ada */
  const draf = bacaDraf();
  if (draf && !state.editId) {
    if (draf.tanggal && dalamPeriode(draf.tanggal)) el.tanggal.value = draf.tanggal;
    el.kegiatan.value = draf.kegiatan || '';
    el.hasil.value = draf.hasil || '';
    el.tindak.value = draf.tindak_lanjut || '';
    if (draf.kegiatan || draf.hasil || draf.tindak_lanjut) {
      setAlert(el.alert, 'info',
        'Draf tulisan sebelumnya dipulihkan dari perangkat ini.');
    }
  }

  try {
    await muat();
  } catch {
    setAlert(el.alert, 'error',
      'Daftar entri gagal dimuat. Periksa sinyal lalu muat ulang halaman.');
    el.daftar.replaceChildren();
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Tidak dapat memuat data.';
    el.daftar.appendChild(li);
    renderInfo();
    return;
  }

  renderDaftar();
  renderInfo();

  if (!dalamPeriode(state.hariIni)) {
    el.btnSimpan.disabled = true;
    el.infoKunci.textContent = state.hariIni < APP.periodeMulai
      ? `Logbook dibuka mulai ${tanggalPendek(APP.periodeMulai)}.`
      : `Periode KKM berakhir ${tanggalPendek(APP.periodeSelesai)}.`;
  }
})();
