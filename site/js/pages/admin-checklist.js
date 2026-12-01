/* Admin · checklist tagihan */
import { supabase } from '../supabase.js';
import { requireAdmin } from '../guard.js';
import { $, $$, setAlert, clearAlert } from '../ui.js';
import { ambilSemua } from '../lib/data.js';
import { unduhChecklist } from '../lib/export.js';
import { pasangShell } from '../shell.js';


const el = {
  ringkas: $('#ringkas'),
  alert: $('#alert'),
  tabs: $('#tabs'),
  kartuAnggota: $('#kartu-anggota'),
  daftarKelompok: $('#daftar-kelompok'),
  daftarAnggota: $('#daftar-anggota'),
  aksiEkspor: $('#aksi-ekspor'),
};

const LABEL = {
  policy_brief: 'Policy brief (kelompok) + berita acara & dokumentasi',
  video: 'Video pendek + foto kegiatan (5-7 menit)',
  publikasi: 'Publikasi media online',
  jurnal: 'Jurnal ilmiah (opsional)',
  sertifikat: 'Sertifikat karya KKM',
  logbook: 'Logbook harian',
  kontribusi_pb: 'Kontribusi policy brief',
};

const state = {
  baris: [],
  anggota: [],
  jenis: [],
  tab: 'kelompok',
  profilId: null,
};

/* ----------------------------- muat ----------------------------- */
async function muat() {
  const [baris, anggota, jenis] = await Promise.all([
    ambilSemua('tagihan_checklist',
      'id, jenis, cakupan, proker, user_id, sudah, tanggal_serah, keterangan'),
    ambilSemua('profiles', 'id, full_name, nim, proker, status',
      (q) => q.eq('status', 'aktif').order('full_name')),
    supabase.from('ref_jenis_tagihan').select('nama, cakupan, urutan').order('urutan'),
  ]);
  if (jenis.error) throw jenis.error;

  state.baris = baris;
  state.anggota = anggota;
  state.jenis = jenis.data || [];
}

function labelJenis(nama) {
  return LABEL[nama] || nama;
}

/* ----------------------------- render ----------------------------- */
function renderRingkas() {
  const kelompok = state.baris.filter((b) => b.cakupan !== 'anggota');
  const anggota = state.baris.filter((b) => b.cakupan === 'anggota');

  const selesaiK = kelompok.filter((b) => b.sudah).length;
  const selesaiA = anggota.filter((b) => b.sudah).length;
  const persenA = anggota.length ? Math.round((selesaiA / anggota.length) * 100) : 0;

  el.ringkas.textContent =
    `Kelompok ${selesaiK}/${kelompok.length} dokumen · ` +
    `Anggota ${selesaiA}/${anggota.length} (${persenA}%)`;
}

function barisCek(b, { tampilkanNama = false, nama = '' } = {}) {
  const div = document.createElement('div');
  div.className = 'checkrow';
  div.dataset.sudah = b.sudah ? '1' : '0';
  div.style.borderBottom = '1px solid #d9c79c';

  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = Boolean(b.sudah);
  cb.setAttribute('aria-label', `Tandai ${labelJenis(b.jenis)}`);

  const utama = document.createElement('div');
  utama.className = 'checkrow__main';

  const namaEl = document.createElement('div');
  namaEl.className = 'checkrow__nama';
  namaEl.style.color = '#3b2a1d';
  namaEl.textContent = tampilkanNama && nama
    ? `${nama} - ${labelJenis(b.jenis)}`
    : labelJenis(b.jenis);
  utama.appendChild(namaEl);

  const ket = document.createElement('div');
  ket.className = 'checkrow__ket';
  ket.style.color = '#6b5a3e';
  ket.textContent = b.keterangan || '';
  utama.appendChild(ket);

  const inputTanggal = document.createElement('input');
  inputTanggal.type = 'date';
  inputTanggal.value = b.tanggal_serah || '';
  inputTanggal.setAttribute('aria-label', 'Tanggal serah');
  utama.appendChild(inputTanggal);

  const simpan = async (data, pesan) => {
    cb.disabled = true;
    inputTanggal.disabled = true;
    const { error } = await supabase.from('tagihan_checklist').update(data).eq('id', b.id);
    cb.disabled = false;
    inputTanggal.disabled = false;
    if (error) {
      setAlert(el.alert, 'error', 'Perubahan gagal disimpan. Periksa sinyal lalu coba lagi.');
      cb.checked = Boolean(b.sudah);
      return;
    }
    Object.assign(b, data);
    div.dataset.sudah = b.sudah ? '1' : '0';
    renderRingkas();
    clearAlert(el.alert);
    setAlert(el.alert, 'ok', pesan);
  };

  cb.addEventListener('change', () => {
    const sudah = cb.checked;
    simpan(
      { sudah, tanggal_serah: sudah ? (inputTanggal.value || null) : null },
      sudah ? 'Ditandai sudah.' : 'Ditandai belum.',
    );
  });

  inputTanggal.addEventListener('change', () => {
    if (!cb.checked) return;
    simpan({ tanggal_serah: inputTanggal.value || null }, 'Tanggal serah disimpan.');
  });

  div.append(cb, utama);
  return div;
}

function renderKelompok() {
  el.daftarKelompok.replaceChildren();
  const baris = state.baris
    .filter((b) => b.cakupan !== 'anggota')
    .sort((a, b) => {
      const ua = state.jenis.findIndex((j) => j.nama === a.jenis);
      const ub = state.jenis.findIndex((j) => j.nama === b.jenis);
      return ua - ub;
    });

  if (!baris.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Belum ada baris checklist kelompok.';
    el.daftarKelompok.appendChild(p);
    return;
  }

  for (const b of baris) {
    const amplop = document.createElement('div');
    amplop.className = 'en';

    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(b.sudah);
    cb.setAttribute('aria-label', `Tandai ${labelJenis(b.jenis)}`);
    label.appendChild(cb);
    label.appendChild(document.createTextNode(` ${labelJenis(b.jenis)}`));

    const cap = document.createElement('span');
    cap.className = 'st';
    cap.textContent = 'SUDAH';

    const tanggal = document.createElement('input');
    tanggal.type = 'date';
    tanggal.value = b.tanggal_serah || '';
    tanggal.setAttribute('aria-label', 'Tanggal serah');
    tanggal.style.marginTop = '10px';
    tanggal.style.width = '100%';
    tanggal.style.background = '#fffdf7';
    tanggal.style.border = '1px solid #b9a577';
    tanggal.style.padding = '6px';

    cb.addEventListener('change', async () => {
      cb.disabled = true;
      const data = {
        sudah: cb.checked,
        tanggal_serah: cb.checked ? (tanggal.value || null) : null,
      };
      const { error } = await supabase.from('tagihan_checklist').update(data).eq('id', b.id);
      cb.disabled = false;
      if (error) {
        cb.checked = Boolean(b.sudah);
        setAlert(el.alert, 'error', 'Perubahan gagal disimpan.');
        return;
      }
      Object.assign(b, data);
      renderRingkas();
      setAlert(el.alert, 'ok', cb.checked ? 'Ditandai sudah.' : 'Ditandai belum.');
    });

    tanggal.addEventListener('change', async () => {
      if (!cb.checked) return;
      const { error } = await supabase.from('tagihan_checklist')
        .update({ tanggal_serah: tanggal.value || null }).eq('id', b.id);
      if (error) {
        setAlert(el.alert, 'error', 'Tanggal serah gagal disimpan.');
        return;
      }
      b.tanggal_serah = tanggal.value || null;
    });

    amplop.append(label, cap, tanggal);
    el.daftarKelompok.appendChild(amplop);
  }
}

function renderAnggota() {
  el.daftarAnggota.replaceChildren();

  const kolom = state.jenis.filter((j) => j.cakupan.includes('anggota'));

  for (const a of state.anggota) {
    const judul = document.createElement('div');
    judul.className = 'group-title';
    judul.textContent = `${a.full_name} · ${a.nim}`;
    el.daftarAnggota.appendChild(judul);

    const milik = state.baris.filter((b) => b.cakupan === 'anggota' && b.user_id === a.id);
    const total = kolom.length || milik.length;
    const selesai = milik.filter((b) => b.sudah).length;
    const persen = total ? Math.round((selesai / total) * 100) : 0;

    const progres = document.createElement('div');
    progres.className = 'progress';
    const isi = document.createElement('span');
    isi.style.width = `${persen}%`;
    progres.appendChild(isi);
    el.daftarAnggota.appendChild(progres);

    if (!milik.length) {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'Belum ada baris checklist untuk anggota ini.';
      el.daftarAnggota.appendChild(p);
      continue;
    }

    milik.sort((x, y) => {
      const ux = state.jenis.findIndex((j) => j.nama === x.jenis);
      const uy = state.jenis.findIndex((j) => j.nama === y.jenis);
      return ux - uy;
    });
    for (const b of milik) el.daftarAnggota.appendChild(barisCek(b));
  }
}

function renderEkspor() {
  el.aksiEkspor.replaceChildren();
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn--primary btn--small';
  b.textContent = 'Unduh checklist (PDF)';
  b.addEventListener('click', async () => {
    const asli = b.textContent;
    b.disabled = true;
    b.textContent = 'Menyiapkan…';
    try {
      const kelompok = state.baris
        .filter((x) => x.cakupan !== 'anggota')
        .sort((x, y) => state.jenis.findIndex((j) => j.nama === x.jenis)
          - state.jenis.findIndex((j) => j.nama === y.jenis));
      const cek = new Map(
        state.baris.filter((x) => x.cakupan === 'anggota').map((x) => [`${x.user_id}|${x.jenis}`, x]),
      );
      await unduhChecklist({
        kelompok,
        anggota: state.anggota,
        cek,
        jenisLabel: { ...LABEL, paraf_dpl: 'Paraf DPL' },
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
  renderRingkas();
  if (state.tab === 'kelompok') {
    el.kartuAnggota.hidden = true;
    renderKelompok();
  } else {
    el.kartuAnggota.hidden = false;
    renderAnggota();
  }
  renderEkspor();
}

el.tabs.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  state.tab = b.dataset.tab;
  $$('#tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  render();
});

/* ----------------------------- mulai ----------------------------- */
(async () => {
  const ctx = await requireAdmin();
  if (!ctx) return;
  pasangShell({ profile: ctx.profile, aktif: 'Checklist', dalam: true });

  try {
    await muat();
    render();
  } catch {
    setAlert(el.alert, 'error', 'Checklist gagal dimuat. Periksa sinyal lalu muat ulang.');
    el.daftarKelompok.innerHTML = '<p class="empty">Tidak dapat memuat data.</p>';
  }
})();
