/* Catatan kasar policy brief (anggota) */
import { supabase } from '../supabase.js';
import { requireAktif } from '../guard.js';
import { $, setAlert, clearAlert, setBusy, hariIniWIB, tanggalPendek } from '../ui.js';
import { APP } from '../config.js';
import { pasangTabbar } from '../nav.js';
import { unduhPolicyBrief } from '../lib/export.js';

pasangTabbar('Policy Brief');

const el = {
  namaAtas: $('#nama-atas'),
  prokerAtas: $('#proker-atas'),
  alert: $('#alert'),
  rMasalah: $('#r-masalah'),
  rSolusi: $('#r-solusi'),
  rPihak: $('#r-pihak'),
  rInfo: $('#r-info'),
  panel: $('#panel-form'),
  judulForm: $('#judul-form'),
  form: $('#form-catatan'),
  tanggal: $('#tanggal'),
  tanggalTeks: $('#tanggal-teks'),
  judul: $('#judul'),
  temuan: $('#temuan'),
  sumber: $('#sumber'),
  bukti: $('#bukti'),
  btnSimpan: $('#btn-simpan'),
  btnBatal: $('#btn-batal'),
  daftar: $('#daftar'),
  jumlah: $('#jumlah'),
  btnUnduh: $('#btn-unduh'),
};

const state = {
  profil: null,
  catatan: [],
  rangkuman: null,
  editId: null,
  hariIni: hariIniWIB(),
};

const isAdmin = () => state.profil?.role === 'admin';

function batasTanggal() {
  const h = state.hariIni;
  if (h < APP.periodeMulai) return APP.periodeMulai;
  if (h > APP.periodeSelesai) return APP.periodeSelesai;
  return h;
}

function aturTanggal() {
  el.tanggal.min = APP.periodeMulai;
  el.tanggal.max = batasTanggal();
  if (!el.tanggal.value) el.tanggal.value = batasTanggal();
  perbaruiLabelTanggal();
}

function perbaruiLabelTanggal() {
  el.tanggalTeks.textContent = el.tanggal.value
    ? `Terpilih: ${tanggalPendek(el.tanggal.value)}`
    : 'Pilih tanggal pencatatan.';
}

/* ----------------------------- muat ----------------------------- */
async function muat() {
  const [catatan, rangkuman] = await Promise.all([
    supabase.from('pb_notes')
      .select('id, proker, author_id, author_name, judul_sementara, tanggal, temuan, sumber, bukti')
      .order('tanggal', { ascending: false })
      .order('id', { ascending: false }),
    supabase.from('pb_rangkuman')
      .select('proker, masalah, solusi, pihak_dituju, updated_at')
      .eq('proker', state.profil.proker)
      .maybeSingle(),
  ]);
  if (catatan.error) throw catatan.error;
  if (rangkuman.error) throw rangkuman.error;

  state.catatan = catatan.data || [];
  state.rangkuman = rangkuman.data || null;
}

/* ----------------------------- render ----------------------------- */
function renderRangkuman() {
  const r = state.rangkuman;
  const isi = (target, teks) => {
    const ada = Boolean(teks && String(teks).trim());
    target.textContent = ada ? teks : 'Belum diisi';
    target.className = ada ? '' : 'kosong';
  };
  isi(el.rMasalah, r?.masalah);
  isi(el.rSolusi, r?.solusi);
  isi(el.rPihak, r?.pihak_dituju);

  if (isAdmin()) {
    el.rInfo.textContent =
      'Anda Admin: rangkuman dapat diubah lewat menu Admin → Policy Brief.';
  } else {
    el.rInfo.textContent = r?.updated_at
      ? `Terakhir diperbarui ${tanggalPendek(String(r.updated_at).slice(0, 10))} oleh Admin.`
      : 'Rangkuman diisi oleh Admin menjelang akhir KKM.';
  }
}

function renderDaftar() {
  el.daftar.replaceChildren();
  el.jumlah.textContent = String(state.catatan.length);

  if (!state.catatan.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Belum ada catatan. Mulai catat temuan pertama tim Anda.';
    el.daftar.appendChild(li);
    return;
  }

  for (const c of state.catatan) {
    const milikku = c.author_id === state.profil.id;

    const li = document.createElement('li');
    li.className = 'list__item';

    const utama = document.createElement('div');
    utama.className = 'list__main';

    const tanggalEl = document.createElement('div');
    tanggalEl.className = 'list__date';
    tanggalEl.textContent = `${tanggalPendek(c.tanggal)} · ${c.author_name}`;
    utama.appendChild(tanggalEl);

    if (c.judul_sementara) {
      const j = document.createElement('div');
      j.className = 'list__text';
      j.style.fontWeight = '600';
      j.textContent = c.judul_sementara;
      utama.appendChild(j);
    }

    const temuan = document.createElement('div');
    temuan.className = 'list__text';
    temuan.textContent = c.temuan;
    utama.appendChild(temuan);

    if (c.sumber) {
      const s = document.createElement('div');
      s.className = 'list__note';
      s.textContent = `Sumber: ${c.sumber}`;
      utama.appendChild(s);
    }
    if (c.bukti) {
      const b = document.createElement('div');
      b.className = 'list__note';
      b.textContent = `Bukti: ${c.bukti}`;
      utama.appendChild(b);
    }

    if (milikku) {
      const aksi = document.createElement('div');
      aksi.className = 'row-actions';

      const ubah = document.createElement('button');
      ubah.type = 'button';
      ubah.className = 'btn btn--secondary';
      ubah.textContent = 'Ubah';
      ubah.addEventListener('click', () => mulaiUbah(c));

      const hapus = document.createElement('button');
      hapus.type = 'button';
      hapus.className = 'btn btn--danger';
      hapus.textContent = 'Hapus';
      hapus.addEventListener('click', () => hapusCatatan(c));

      aksi.append(ubah, hapus);
      utama.appendChild(aksi);
    }

    const sisi = document.createElement('div');
    sisi.className = 'list__side';
    if (milikku) {
      const b = document.createElement('span');
      b.className = 'badge';
      b.textContent = 'Milik saya';
      sisi.appendChild(b);
    }

    li.append(utama, sisi);
    el.daftar.appendChild(li);
  }
}

/* ----------------------------- form ----------------------------- */
function resetForm() {
  state.editId = null;
  el.form.reset();
  el.tanggal.value = '';
  aturTanggal();
  el.judulForm.textContent = 'Tambah catatan';
  el.btnSimpan.textContent = 'Simpan catatan';
  el.btnBatal.hidden = true;
}

function mulaiUbah(c) {
  state.editId = c.id;
  el.panel.open = true;
  el.tanggal.value = c.tanggal;
  el.judul.value = c.judul_sementara || '';
  el.temuan.value = c.temuan || '';
  el.sumber.value = c.sumber || '';
  el.bukti.value = c.bukti || '';
  el.judulForm.textContent = 'Ubah catatan';
  el.btnSimpan.textContent = 'Simpan perubahan';
  el.btnBatal.hidden = false;
  perbaruiLabelTanggal();
  el.panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.temuan.focus();
}

async function hapusCatatan(c) {
  const potong = String(c.temuan).slice(0, 70);
  if (!window.confirm(`Hapus catatan ${tanggalPendek(c.tanggal)}?\n\n"${potong}…"`)) return;

  const { error } = await supabase.from('pb_notes').delete().eq('id', c.id);
  if (error) {
    setAlert(el.alert, 'error', 'Catatan gagal dihapus.');
    return;
  }
  if (state.editId === c.id) resetForm();
  await muat();
  renderDaftar();
  setAlert(el.alert, 'ok', 'Catatan dihapus.');
}

el.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert(el.alert);

  const tanggal = el.tanggal.value;
  const temuan = el.temuan.value.trim();

  if (!tanggal) {
    setAlert(el.alert, 'error', 'Tanggal wajib diisi.');
    return;
  }
  if (tanggal > state.hariIni) {
    setAlert(el.alert, 'error', 'Tidak dapat mencatat untuk tanggal yang belum terjadi.');
    return;
  }
  if (!temuan) {
    setAlert(el.alert, 'error', 'Kolom temuan wajib diisi.');
    el.temuan.focus();
    return;
  }

  const data = {
    tanggal,
    judul_sementara: el.judul.value.trim() || null,
    temuan,
    sumber: el.sumber.value.trim() || null,
    bukti: el.bukti.value.trim() || null,
  };

  setBusy(el.btnSimpan, true, 'Menyimpan…');
  try {
    if (state.editId) {
      const { error } = await supabase.from('pb_notes').update(data).eq('id', state.editId);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('pb_notes').insert({
        ...data,
        proker: state.profil.proker,
        author_id: state.profil.id,
        author_name: state.profil.full_name,
      });
      if (error) throw error;
    }
    await muat();
    renderDaftar();
    resetForm();
    setAlert(el.alert, 'ok', 'Catatan tersimpan.');
  } catch (err) {
    const pesan = String(err?.message || '');
    setAlert(el.alert, 'error',
      pesan.includes('row-level security')
        ? 'Catatan tidak dapat disimpan. Kemungkinan tanggal di luar periode KKM.'
        : 'Gagal menyimpan. Periksa sinyal lalu coba lagi.');
  } finally {
    setBusy(el.btnSimpan, false);
  }
});

el.btnBatal.addEventListener('click', () => {
  resetForm();
  clearAlert(el.alert);
});

el.tanggal.addEventListener('change', perbaruiLabelTanggal);

/* ----------------------------- unduh ----------------------------- */
el.btnUnduh.addEventListener('click', async () => {
  const milikku = state.catatan.filter((c) => c.author_id === state.profil.id);
  if (!milikku.length) {
    setAlert(el.alert, 'info', 'Anda belum memiliki catatan untuk diekspor.');
    return;
  }
  setBusy(el.btnUnduh, true, 'Menyiapkan…');
  try {
    await unduhPolicyBrief(
      milikku.slice().sort((a, b) => a.tanggal.localeCompare(b.tanggal)),
      state.rangkuman,
      state.profil.proker,
      { penulis: state.profil.full_name },
    );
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

  state.profil = ctx.profile;
  el.namaAtas.textContent = ctx.profile.full_name.split(' ')[0];
  el.prokerAtas.textContent = state.profil.proker || 'Anggota';

  aturTanggal();

  try {
    await muat();
    renderRangkuman();
    renderDaftar();
  } catch {
    setAlert(el.alert, 'error', 'Catatan gagal dimuat. Periksa sinyal lalu muat ulang.');
    el.daftar.replaceChildren();
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Tidak dapat memuat data.';
    el.daftar.appendChild(li);
  }
})();
