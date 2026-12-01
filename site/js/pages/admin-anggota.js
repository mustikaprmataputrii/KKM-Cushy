/* Admin · persetujuan & pengelolaan anggota */
import { supabase } from '../supabase.js';
import { requireAdmin } from '../guard.js';
import { $, $$, setAlert, clearAlert, setBusy } from '../ui.js';
import { pasangShell } from '../shell.js';


const el = {
  ringkas: $('#ringkas'),
  alert: $('#alert'),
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
  lPending: $('#laci-pending'),
  lAktif: $('#laci-aktif'),
  lNonaktif: $('#laci-nonaktif'),
  lBelum: $('#laci-belum'),
};

const state = {
  profil: [],
  peserta: [],
  ubahId: null,
  edit: null,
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

function kartu(data, aksi, catatan) {
  const crd = document.createElement('div');
  crd.className = 'crd';

  const nama = document.createElement('strong');
  nama.textContent = data.nama;
  crd.appendChild(nama);

  const ket = document.createElement('div');
  ket.style.fontSize = '12px';
  ket.style.marginTop = '2px';
  ket.textContent = catatan;
  crd.appendChild(ket);

  if (aksi.length) {
    const baris = document.createElement('div');
    baris.className = 'row-actions';
    aksi.forEach((b) => baris.appendChild(b));
    crd.appendChild(baris);
  }

  return crd;
}

function isiLaci(host, daftar, pesanKosong) {
  host.replaceChildren();
  if (!daftar.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.style.width = '100%';
    p.textContent = pesanKosong;
    host.appendChild(p);
    return;
  }
  daftar.forEach((k) => host.appendChild(k));
}

function render() {
  hitung();
  const p = state.profil;

  const pending = p.filter((x) => x.status === 'pending').map((x) => kartu(
    { nama: x.full_name },
    [
      tombol('Setujui', 'btn--primary', () => ubahStatus(x, 'aktif', 'Akun disetujui.')),
      tombol('Tolak', 'btn--danger', () => ubahStatus(x, 'nonaktif', 'Akun ditolak.')),
      ...(x.role === 'admin' ? [] : [tombol('Ubah', 'btn--secondary', () => bukaUbah(x))]),
    ],
    `${x.nim} · ${x.proker || '-'}`,
  ));

  const aktif = p.filter((x) => x.status === 'aktif').map((x) => kartu(
    { nama: x.full_name },
    [
      ...(x.role === 'admin' ? [] : [
        tombol('Nonaktifkan', 'btn--ghost', () => ubahStatus(x, 'nonaktif', 'Akun dinonaktifkan.')),
        tombol('Ubah', 'btn--secondary', () => bukaUbah(x)),
      ]),
    ],
    `${x.nim} · ${x.proker || '-'}${x.role === 'admin' ? ' · Admin' : ''}`,
  ));

  const nonaktif = p.filter((x) => x.status === 'nonaktif').map((x) => kartu(
    { nama: x.full_name },
    [tombol('Aktifkan', 'btn--secondary', () => ubahStatus(x, 'aktif', 'Akun diaktifkan kembali.'))],
    `${x.nim} · ${x.proker || '-'}`,
  ));

  const belum = state.peserta.filter((x) => !x.sudah_daftar).map((x) => kartu(
    { nama: x.nama },
    [
      tombol('Salin email', 'btn--secondary',
        () => salin(`${x.nim}@student.uin-malang.ac.id`)),
    ],
    `${x.nim} · ${x.divisi} · ${x.proker}`,
  ));

  isiLaci(el.lPending, pending, 'Tidak ada akun yang menunggu persetujuan.');
  isiLaci(el.lAktif, aktif, 'Belum ada akun aktif.');
  isiLaci(el.lNonaktif, nonaktif, 'Tidak ada akun nonaktif.');
  isiLaci(el.lBelum, belum, 'Semua 15 peserta sudah memiliki akun.');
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

/* ----------------------------- mulai ----------------------------- */
(async () => {
  const ctx = await requireAdmin();
  if (!ctx) return;
  pasangShell({ profile: ctx.profile, aktif: 'Anggota', dalam: true });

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
