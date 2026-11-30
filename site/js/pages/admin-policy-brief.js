/* Admin · catatan policy brief semua proker + rangkuman */
import { supabase } from '../supabase.js';
import { requireAdmin } from '../guard.js';
import { $, setAlert, setBusy, clearAlert, tanggalPendek } from '../ui.js';
import { pasangNavAdmin } from '../nav.js';
import { ambilSemua } from '../lib/data.js';
import { unduhPolicyBrief } from '../lib/export.js';

pasangNavAdmin('Policy Brief');

const el = {
  ringkas: $('#ringkas'),
  alert: $('#alert'),
  fProker: $('#f-proker'),
  formR: $('#form-rangkuman'),
  rMasalah: $('#r-masalah'),
  rSolusi: $('#r-solusi'),
  rPihak: $('#r-pihak'),
  btnSimpanR: $('#btn-simpan-rangkuman'),
  daftar: $('#daftar'),
  jumlah: $('#jumlah'),
  btnUnduh: $('#btn-unduh'),
  namaAtas: $('#nama-atas'),
};

const state = {
  proker: '',
  catatan: [],
  jenis: [],
};

async function muatProker() {
  const { data, error } = await supabase.from('ref_proker').select('nama').order('urutan');
  if (error) throw error;
  el.fProker.replaceChildren();
  for (const r of data || []) {
    const o = document.createElement('option');
    o.value = r.nama;
    o.textContent = r.nama;
    el.fProker.appendChild(o);
  }
  state.proker = data?.[0]?.nama || '';
  el.fProker.value = state.proker;
}

async function muatCatatan() {
  state.catatan = await ambilSemua('pb_notes',
    'id, proker, author_id, author_name, judul_sementara, tanggal, temuan, sumber, bukti',
    (q) => q.eq('proker', state.proker).order('tanggal'));
}

async function muatRangkuman() {
  const { data, error } = await supabase.from('pb_rangkuman')
    .select('masalah, solusi, pihak_dituju, updated_at')
    .eq('proker', state.proker)
    .maybeSingle();
  if (error) throw error;
  el.rMasalah.value = data?.masalah || '';
  el.rSolusi.value = data?.solusi || '';
  el.rPihak.value = data?.pihak_dituju || '';
}

function render() {
  const n = state.catatan.length;
  const penulis = new Set(state.catatan.map((c) => c.author_name)).size;
  el.jumlah.textContent = String(n);
  el.ringkas.textContent = `${state.proker} · ${n} catatan dari ${penulis} penulis`;

  el.daftar.replaceChildren();
  if (!n) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Belum ada catatan untuk proker ini.';
    el.daftar.appendChild(li);
    return;
  }

  for (const c of state.catatan.slice().reverse()) {
    const li = document.createElement('li');
    li.className = 'list__item';

    const utama = document.createElement('div');
    utama.className = 'list__main';

    const tgl = document.createElement('div');
    tgl.className = 'list__date';
    tgl.textContent = `${tanggalPendek(c.tanggal)} · ${c.author_name}`;
    utama.appendChild(tgl);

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

    li.appendChild(utama);
    el.daftar.appendChild(li);
  }
}

async function muatSemua() {
  await muatCatatan();
  await muatRangkuman();
  render();
}

el.fProker.addEventListener('change', async () => {
  state.proker = el.fProker.value;
  clearAlert(el.alert);
  try {
    await muatSemua();
  } catch {
    setAlert(el.alert, 'error', 'Data proker ini gagal dimuat.');
  }
});

el.formR.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert(el.alert);
  setBusy(el.btnSimpanR, true, 'Menyimpan…');

  const data = {
    masalah: el.rMasalah.value.trim() || null,
    solusi: el.rSolusi.value.trim() || null,
    pihak_dituju: el.rPihak.value.trim() || null,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('pb_rangkuman')
    .update(data)
    .eq('proker', state.proker);

  setBusy(el.btnSimpanR, false);
  if (error) {
    setAlert(el.alert, 'error', 'Rangkuman gagal disimpan.');
    return;
  }
  setAlert(el.alert, 'ok', `Rangkuman ${state.proker} tersimpan.`);
});

el.btnUnduh.addEventListener('click', async () => {
  if (!state.catatan.length) {
    setAlert(el.alert, 'info', 'Belum ada catatan untuk diekspor.');
    return;
  }
  setBusy(el.btnUnduh, true, 'Menyiapkan…');
  try {
    const { data } = await supabase.from('pb_rangkuman')
      .select('masalah, solusi, pihak_dituju')
      .eq('proker', state.proker)
      .maybeSingle();
    await unduhPolicyBrief(state.catatan, data, state.proker, { tampilkanPenulis: true });
  } catch {
    setAlert(el.alert, 'error', 'Gagal membuat PDF. Periksa sinyal lalu coba lagi.');
  } finally {
    setBusy(el.btnUnduh, false);
  }
});

(async () => {
  const ctx = await requireAdmin();
  if (!ctx) return;
  el.namaAtas.textContent = ctx.profile.full_name.split(' ')[0];

  try {
    await muatProker();
    await muatSemua();
  } catch {
    setAlert(el.alert, 'error', 'Data gagal dimuat. Periksa sinyal lalu muat ulang.');
    el.daftar.innerHTML = '<li class="empty">Tidak dapat memuat data.</li>';
  }
})();
