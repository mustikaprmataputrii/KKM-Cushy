/* Admin · catatan policy brief semua proker + rangkuman */
import { supabase } from '../supabase.js';
import { requireAdmin } from '../guard.js';
import { $, setAlert, setBusy, clearAlert, tanggalPendek } from '../ui.js';
import { ambilSemua } from '../lib/data.js';
import { unduhPolicyBrief } from '../lib/export.js';
import { pasangShell } from '../shell.js';


const el = {
  ringkas: $('#ringkas'),
  alert: $('#alert'),
  formR: $('#form-rangkuman'),
  rMasalah: $('#r-masalah'),
  rSolusi: $('#r-solusi'),
  rPihak: $('#r-pihak'),
  btnSimpanR: $('#btn-simpan-rangkuman'),
  daftar: $('#tp'),
  term: $('#tm'),
  btnUnduh: $('#btn-unduh'),
};

const state = {
  proker: '',
  catatan: [],
  jenis: [],
};

async function muatProker() {
  const { data, error } = await supabase.from('ref_proker').select('nama').order('urutan');
  if (error) throw error;
  state.semuaProker = (data || []).map((r) => r.nama);
  state.proker = state.semuaProker[0] || '';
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
  el.ringkas.textContent =
    `Klik kaset untuk memasukkannya ke komputer · ${n} catatan dari ${penulis} penulis`;

  el.daftar.replaceChildren();
  for (const nama of state.semuaProker || []) {
    const k = document.createElement('button');
    k.type = 'button';
    k.className = 'cas' + (nama === state.proker ? ' in' : '');
    k.innerHTML = `<div>${nama}</div>POLICY BRIEF`;
    k.addEventListener('click', async () => {
      state.proker = nama;
      await muatSemua();
      el.term.textContent = `> ${nama}\n\n` + (state.catatan.length
        ? state.catatan.map((c) => `${c.tanggal} · ${c.author_name}\n  ${c.temuan}`).join('\n\n')
        : 'Belum ada catatan.');
    });
    el.daftar.appendChild(k);
  }

  const kaset = document.createElement('button');
  kaset.type = 'button';
  kaset.className = 'cas';
  kaset.dataset.i = '0';
  kaset.innerHTML = `<div>${state.proker}</div>POLICY BRIEF`;
  kaset.addEventListener('click', () => {
    el.daftar.querySelectorAll('.cas').forEach((x) => x.classList.toggle('in', x === kaset));
    el.term.textContent = 'MEMBACA KASET ...';
    setTimeout(() => {
      const daftar = state.catatan.slice().reverse().map((c) => {
        const judul = c.judul_sementara ? `[${c.judul_sementara}] ` : '';
        return `${c.tanggal} · ${c.author_name}\n  ${judul}${c.temuan}` +
          (c.sumber ? `\n  sumber: ${c.sumber}` : '') +
          (c.bukti ? `\n  bukti: ${c.bukti}` : '');
      });
      el.term.textContent = `> ${state.proker}\n\n` +
        (daftar.length ? daftar.join('\n\n') : 'Belum ada catatan untuk proker ini.');
    }, 700);
  });
  el.daftar.querySelector('.cas')?.remove();
}

async function muatSemua() {
  await muatCatatan();
  await muatRangkuman();
  render();
}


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
  pasangShell({ profile: ctx.profile, aktif: 'Policy Brief Admin', dalam: true });

  try {
    await muatProker();
    await muatSemua();
  } catch {
    setAlert(el.alert, 'error', 'Data gagal dimuat. Periksa sinyal lalu muat ulang.');
    el.daftar.innerHTML = '<li class="empty">Tidak dapat memuat data.</li>';
  }
})();
