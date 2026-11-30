/* Admin · persetujuan & pengelolaan anggota */
import { supabase } from '../supabase.js';
import { requireAdmin } from '../guard.js';
import { $, $$, setAlert, clearAlert, setBusy } from '../ui.js';
import { pasangNavAdmin } from '../nav.js';

pasangNavAdmin('Anggota');

const el = {
  ringkas: $('#ringkas'),
  alert: $('#alert'),
  daftar: $('#daftar'),
  tabs: $('#tabs'),
  namaAtas: $('#nama-atas'),
  dlg: $('#dlg-ubah'),
  dlgNama: $('#dlg-nama'),
  form: $('#form-ubah'),
  fProdi: $('#f-prodi'),
  fDivisi: $('#f-divisi'),
  fProker: $('#f-proker'),
  dlgBatal: $('#dlg-batal'),
  dlgSimpan: $('#dlg-simpan'),
  cPending: $('#c-pending'),
  cAktif: $('#c-aktif'),
  cNonaktif: $('#c-nonaktif'),
  cBelum: $('#c-belum'),
};

const state = {
  profil: [],
  peserta: [],
  tab: 'pending',
  ubahId: null,
};

/* ----------------------------- muat ----------------------------- */
async function muat() {
  const [profil, peserta] = await Promise.all([
    supabase.from('profiles')
      .select('id, full_name, nim, email, prodi, divisi, proker, role, status, created_at')
      .order('full_name'),
    supabase.rpc('admin_daftar_peserta'),
  ]);

  if (profil.error) throw profil.error;
  if (peserta.error) throw peserta.error;

  state.profil = profil.data || [];
  state.peserta = peserta.data || [];
}

async function muatOpsi() {
  const [prodi, divisi, proker] = await Promise.all([
    supabase.from('ref_prodi').select('nama').order('urutan'),
    supabase.from('ref_divisi').select('nama').order('urutan'),
    supabase.from('ref_proker').select('nama').order('urutan'),
  ]);
  const isi = (sel, daftar, nilai) => {
    sel.replaceChildren();
    const kosong = document.createElement('option');
    kosong.value = '';
    kosong.textContent = '- belum diisi -';
    sel.appendChild(kosong);
    for (const r of daftar.data || []) {
      const o = document.createElement('option');
      o.value = r.nama;
      o.textContent = r.nama;
      if (r.nama === nilai) o.selected = true;
      sel.appendChild(o);
    }
  };
  isi(el.fProdi, prodi, state.edit?.prodi);
  isi(el.fDivisi, divisi, state.edit?.divisi);
  isi(el.fProker, proker, state.edit?.proker);
}

/* ----------------------------- render ----------------------------- */
function hitung() {
  const p = state.profil;
  const belum = state.peserta.filter((x) => !x.sudah_daftar).length;
  el.cPending.textContent = p.filter((x) => x.status === 'pending').length;
  el.cAktif.textContent = p.filter((x) => x.status === 'aktif').length;
  el.cNonaktif.textContent = p.filter((x) => x.status === 'nonaktif').length;
  el.cBelum.textContent = belum;

  el.ringkas.textContent =
    `${p.length} akun terdaftar dari 15 peserta · ${belum} belum mendaftar`;
}

function tombol(label, kelas, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn ${kelas}`;
  b.textContent = label;
  b.addEventListener('click', async () => {
    b.disabled = true;
    try { await onClick(); } finally { b.disabled = false; }
  });
  return b;
}

function kartu(data, aksi, statusBadge) {
  const li = document.createElement('li');
  li.className = 'list__item';

  const utama = document.createElement('div');
  utama.className = 'list__main';

  const nama = document.createElement('div');
  nama.className = 'list__text';
  nama.textContent = data.full_name || data.nama || '(tanpa nama)';
  utama.appendChild(nama);

  const meta = document.createElement('div');
  meta.className = 'list__note';
  meta.textContent = `${data.nim} · ${data.prodi || '-'} · ${data.divisi || '-'} · ${data.proker || '-'}`;
  utama.appendChild(meta);

  if (aksi.length) {
    const baris = document.createElement('div');
    baris.className = 'row-actions';
    aksi.forEach((b) => baris.appendChild(b));
    utama.appendChild(baris);
  }

  const sisi = document.createElement('div');
  sisi.className = 'list__side';
  const badge = document.createElement('span');
  badge.className = statusBadge.kelas;
  badge.textContent = statusBadge.teks;
  sisi.appendChild(badge);

  li.append(utama, sisi);
  return li;
}

function render() {
  hitung();
  el.daftar.replaceChildren();

  if (state.tab === 'belum') {
    const belum = state.peserta.filter((x) => !x.sudah_daftar);
    if (!belum.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Semua 15 peserta sudah memiliki akun.';
      el.daftar.appendChild(li);
      return;
    }
    for (const p of belum) {
      el.daftar.appendChild(kartu(
        { nama: p.nama, nim: p.nim, prodi: p.prodi, divisi: p.divisi, proker: p.proker },
        [tombol('Salin email', 'btn--secondary', () => salin(`${p.nim}@student.uin-malang.ac.id`))],
        { kelas: 'badge badge--warn', teks: 'Belum daftar' },
      ));
    }
    return;
  }

  const daftar = state.profil.filter((x) => x.status === state.tab);
  if (!daftar.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = state.tab === 'pending'
      ? 'Tidak ada akun yang menunggu persetujuan.'
      : 'Tidak ada data pada kategori ini.';
    el.daftar.appendChild(li);
    return;
  }

  for (const p of daftar) {
    const aksi = [];
    if (p.status === 'pending') {
      aksi.push(tombol('Setujui', 'btn--primary', () => ubahStatus(p, 'aktif', 'Akun disetujui.')));
      aksi.push(tombol('Tolak', 'btn--danger', () => ubahStatus(p, 'nonaktif', 'Akun ditolak.')));
    } else if (p.status === 'aktif') {
      aksi.push(tombol('Nonaktifkan', 'btn--ghost', () => ubahStatus(p, 'nonaktif', 'Akun dinonaktifkan.')));
    } else {
      aksi.push(tombol('Aktifkan', 'btn--secondary', () => ubahStatus(p, 'aktif', 'Akun diaktifkan kembali.')));
    }
    if (p.role !== 'admin') {
      aksi.push(tombol('Ubah data', 'btn--secondary', () => bukaUbah(p)));
    }

    const badge = p.role === 'admin'
      ? { kelas: 'badge badge--ok', teks: 'Admin' }
      : p.status === 'pending'
        ? { kelas: 'badge badge--warn', teks: 'Menunggu' }
        : p.status === 'aktif'
          ? { kelas: 'badge', teks: 'Aktif' }
          : { kelas: 'badge badge--danger', teks: 'Nonaktif' };

    el.daftar.appendChild(kartu(p, aksi, badge));
  }
}

/* ----------------------------- aksi ----------------------------- */
async function salin(teks) {
  try {
    await navigator.clipboard.writeText(teks);
    setAlert(el.alert, 'ok', `Email disalin: ${teks}`);
  } catch {
    setAlert(el.alert, 'info', teks);
  }
}

async function ubahStatus(p, status, pesan) {
  clearAlert(el.alert);
  if (status === 'nonaktif' && p.status === 'pending') {
    if (!window.confirm(`Tolak pendaftaran ${p.full_name}?`)) return;
  }
  const { error } = await supabase.from('profiles').update({ status }).eq('id', p.id);
  if (error) {
    setAlert(el.alert, 'error', 'Gagal mengubah status. Periksa sinyal lalu coba lagi.');
    return;
  }
  await muat();
  render();
  setAlert(el.alert, 'ok', pesan);
}

function bukaUbah(p) {
  state.ubahId = p.id;
  state.edit = p;
  el.dlgNama.textContent = `${p.full_name} · ${p.nim}`;
  muatOpsi();
  el.dlg.showModal();
}

el.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = {
    prodi: el.fProdi.value || null,
    divisi: el.fDivisi.value || null,
    proker: el.fProker.value || null,
  };
  setBusy(el.dlgSimpan, true, 'Menyimpan…');
  const { error } = await supabase.from('profiles').update(data).eq('id', state.ubahId);
  setBusy(el.dlgSimpan, false);
  if (error) {
    setAlert(el.alert, 'error', 'Data gagal disimpan.');
    return;
  }
  el.dlg.close();
  await muat();
  render();
  setAlert(el.alert, 'ok', 'Data anggota diperbarui.');
});

el.dlgBatal.addEventListener('click', () => el.dlg.close());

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
  el.namaAtas.textContent = ctx.profile.full_name.split(' ')[0];

  try {
    await muat();
    render();
  } catch {
    setAlert(el.alert, 'error', 'Data anggota gagal dimuat. Periksa sinyal lalu muat ulang.');
    el.daftar.replaceChildren();
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Tidak dapat memuat data.';
    el.daftar.appendChild(li);
  }
})();
