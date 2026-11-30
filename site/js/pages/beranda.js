import { supabase } from '../supabase.js';
import { requireAktif } from '../guard.js';
import { signOut } from '../auth.js';
import {
  $, setAlert, setBusy, hariIniWIB, tanggalPendek, LABEL_STATUS, badgeStatus,
} from '../ui.js';
import { APP } from '../config.js';

const el = {
  salam: $('#salam'),
  tanggal: $('#tanggal-hari-ini'),
  alert: $('#alert'),
  statusNilai: $('#status-nilai'),
  statusBadge: $('#status-badge'),
  statusHari: $('#status-hari'),
  statusCatatan: $('#status-catatan'),
  statusInfo: $('#status-info'),
  tautanPresensi: $('#tautan-presensi'),
  namaAtas: $('#nama-atas'),
  peran: $('#peran'),
  namaPapan: $('#nama-papan'),
  nim: $('#d-nim'),
  prodi: $('#d-prodi'),
  divisi: $('#d-divisi'),
  proker: $('#d-proker'),
  peranD: $('#d-peran'),
  notaLogbook: $('#nota-logbook'),
  notaAdmin: $('#nota-admin'),
  notaAdminTeks: $('#nota-admin-teks'),
  menuAdmin: $('#menu-admin'),
  infoPeriode: $('#info-periode'),
  infoDpl: $('#info-dpl'),
  btnKeluar: $('#btn-keluar'),
  pintu: $('#pintu'),
  laci: $('#laci'),
  tutupLaci: $('#tutup-laci'),
  tirai: $('#tirai'),
};

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function salamWIB() {
  const jam = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: APP.zonaWaktu, hour: '2-digit', hour12: false,
  }).format(new Date()));
  if (jam >= 4 && jam < 11) return 'Selamat pagi';
  if (jam >= 11 && jam < 15) return 'Selamat siang';
  if (jam >= 15 && jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function tanggalPanjang(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const hari = HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${hari}, ${d} ${BULAN[m - 1]} ${y}`;
}

function selisihHari(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

function geser(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/* ----------------------------- laci menu ----------------------------- */
let fokusSebelumnya = null;

function bukaLaci() {
  fokusSebelumnya = document.activeElement;
  el.laci.classList.add('buka');
  el.laci.setAttribute('aria-hidden', 'false');
  el.pintu.classList.add('op');
  el.pintu.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
  setTimeout(() => el.tutupLaci.focus(), 60);
}

function tutupLaci() {
  el.laci.classList.remove('buka');
  el.laci.setAttribute('aria-hidden', 'true');
  el.pintu.classList.remove('op');
  el.pintu.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
  if (fokusSebelumnya && typeof fokusSebelumnya.focus === 'function') {
    fokusSebelumnya.focus();
  }
}

el.pintu.addEventListener('click', () => {
  if (el.laci.classList.contains('buka')) tutupLaci();
  else bukaLaci();
});
el.tutupLaci.addEventListener('click', tutupLaci);
el.tirai.addEventListener('click', tutupLaci);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && el.laci.classList.contains('buka')) tutupLaci();
});

el.btnKeluar.addEventListener('click', async () => {
  setBusy(el.btnKeluar, true, 'Keluar…');
  await signOut();
  window.location.replace('/index.html');
});

/* ----------------------------- isi papan ----------------------------- */
(async () => {
  const ctx = await requireAktif();
  if (!ctx) return;

  const { profile } = ctx;
  const hariIni = hariIniWIB();
  const namaDepan = profile.full_name.split(' ')[0];

  el.salam.textContent = `${salamWIB()}, ${namaDepan}`;
  el.tanggal.textContent = tanggalPanjang(hariIni);
  el.namaAtas.textContent = namaDepan;
  el.peran.textContent = profile.role === 'admin' ? 'Admin' : 'Anggota';
  el.namaPapan.textContent = profile.full_name;

  el.nim.textContent = profile.nim;
  el.prodi.textContent = profile.prodi || '-';
  el.divisi.textContent = profile.divisi || '-';
  el.proker.textContent = profile.proker || '-';
  el.peranD.textContent = profile.role === 'admin' ? 'Admin (Sekretaris)' : 'Anggota';

  el.infoPeriode.textContent =
    `${tanggalPendek(APP.periodeMulai)} - ${tanggalPendek(APP.periodeSelesai)}`;
  el.infoDpl.textContent = `DPL: ${APP.dpl}`;

  const dalamPeriode = hariIni >= APP.periodeMulai && hariIni <= APP.periodeSelesai;

  if (!dalamPeriode) {
    el.statusNilai.textContent = 'Di luar periode';
    el.statusBadge.className = 'badge';
    el.statusBadge.textContent = 'Tutup';
    el.statusHari.textContent = '-';
    el.statusInfo.hidden = false;
    el.statusInfo.textContent =
      `Presensi dibuka ${tanggalPendek(APP.periodeMulai)} sampai ${tanggalPendek(APP.periodeSelesai)}.`;
    el.tautanPresensi.hidden = true;
  } else {
    const hariKe = selisihHari(APP.periodeMulai, hariIni) + 1;
    el.statusHari.textContent = `ke-${hariKe} dari 41`;
    el.statusInfo.hidden = true;

    try {
      const { data, error } = await supabase
        .from('attendance')
        .select('status, catatan')
        .eq('user_id', profile.id)
        .eq('tanggal', hariIni)
        .maybeSingle();
      if (error) throw error;

      if (data) {
        const baris = Array.isArray(data) ? data[0] : data;
        el.statusNilai.textContent = LABEL_STATUS[baris.status] || baris.status;
        el.statusBadge.className = badgeStatus(baris.status);
        el.statusBadge.textContent = baris.status;
        el.tautanPresensi.textContent = 'Ubah presensi hari ini';
        if (baris.catatan) {
          el.statusCatatan.hidden = false;
          el.statusCatatan.textContent = baris.catatan;
        }
        if (baris.status === 'A') {
          el.statusCatatan.hidden = false;
          el.statusCatatan.textContent =
            'Status Alpa ditetapkan Admin dan tidak dapat diubah sendiri.';
        }
      } else {
        el.statusNilai.textContent = 'Belum diisi';
        el.statusBadge.className = 'badge badge--warn';
        el.statusBadge.textContent = 'Belum';
        el.tautanPresensi.textContent = 'Isi presensi sekarang';
      }
    } catch {
      el.statusNilai.textContent = 'Gagal dimuat';
      el.statusBadge.className = 'badge';
      el.statusBadge.textContent = '-';
      setAlert(el.alert, 'error',
        'Data presensi hari ini tidak dapat dimuat. Periksa sinyal lalu muat ulang halaman.');
    }
  }

  /* logbook terakhir milik sendiri */
  try {
    const { data } = await supabase
      .from('logbook')
      .select('tanggal, kegiatan')
      .eq('user_id', profile.id)
      .order('tanggal', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      const baris = Array.isArray(data) ? data[0] : data;
      const potong = String(baris.kegiatan).length > 46
        ? `${String(baris.kegiatan).slice(0, 46)}...`
        : baris.kegiatan;
      el.notaLogbook.textContent = `${tanggalPendek(baris.tanggal)} · ${potong}`;
    }
  } catch { /* biarkan teks awal */ }

  /* ringkasan admin */
  if (profile.role === 'admin') {
    el.menuAdmin.hidden = false;
    el.notaAdmin.hidden = false;

    try {
      const awalMinggu = geser(APP.periodeMulai,
        Math.max(0, Math.floor(selisihHari(APP.periodeMulai, hariIni) / 7)) * 7);
      const akhirMinggu = geser(awalMinggu, 6);

      const [anggota, presensi, logbook] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'aktif'),
        supabase.from('attendance').select('user_id', { count: 'exact', head: true }).eq('tanggal', hariIni),
        supabase.from('logbook').select('id', { count: 'exact', head: true })
          .gte('tanggal', awalMinggu).lte('tanggal', akhirMinggu),
      ]);

      const total = anggota.count ?? 0;
      const sudah = presensi.count ?? 0;
      const belum = Math.max(0, total - sudah);
      const entri = logbook.count ?? 0;

      el.notaAdminTeks.textContent =
        `${belum} belum presensi, ${entri} entri logbook minggu ini`;
    } catch {
      el.notaAdminTeks.textContent = 'Ringkasan tidak dapat dimuat.';
    }
  }
})();
