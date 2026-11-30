/* Halaman Beranda */
import { supabase } from '../supabase.js';
import { requireAktif } from '../guard.js';
import { signOut } from '../auth.js';
import {
  $, setAlert, setBusy, hariIniWIB, tanggalPendek, LABEL_STATUS, badgeStatus,
} from '../ui.js';
import { APP } from '../config.js';
import { pasangTabbar } from '../nav.js';

pasangTabbar('Beranda');

const el = {
  salam: $('#salam'),
  tanggal: $('#tanggal-hari-ini'),
  alert: $('#alert'),
  statusTeks: $('#status-teks'),
  statusNilai: $('#status-nilai'),
  statusBadge: $('#status-badge'),
  statusCatatan: $('#status-catatan'),
  statusInfo: $('#status-info'),
  namaAtas: $('#nama-atas'),
  peran: $('#peran'),
  nim: $('#d-nim'),
  prodi: $('#d-prodi'),
  divisi: $('#d-divisi'),
  proker: $('#d-proker'),
  peranD: $('#d-peran'),
  kartuAdmin: $('#kartu-admin'),
  tautanPresensi: $('#tautan-presensi'),
  infoPeriode: $('#info-periode'),
  infoDpl: $('#info-dpl'),
  btnKeluar: $('#btn-keluar'),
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
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

el.btnKeluar.addEventListener('click', async () => {
  setBusy(el.btnKeluar, true, 'Keluar…');
  await signOut();
  window.location.replace('/index.html');
});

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

  el.nim.textContent = profile.nim;
  el.prodi.textContent = profile.prodi || '—';
  el.divisi.textContent = profile.divisi || '—';
  el.proker.textContent = profile.proker || '—';
  el.peranD.textContent = profile.role === 'admin' ? 'Admin (Sekretaris)' : 'Anggota';

  if (profile.role === 'admin') el.kartuAdmin.hidden = false;

  el.infoPeriode.textContent =
    `Periode KKM ${tanggalPendek(APP.periodeMulai)} – ${tanggalPendek(APP.periodeSelesai)}`;
  el.infoDpl.textContent = `DPL: ${APP.dpl}`;

  const dalamPeriode = hariIni >= APP.periodeMulai && hariIni <= APP.periodeSelesai;

  if (!dalamPeriode) {
    el.statusTeks.textContent = 'Di luar periode KKM';
    el.statusNilai.textContent = '—';
    el.statusBadge.className = 'badge';
    el.statusBadge.textContent = 'Tutup';
    el.statusInfo.hidden = false;
    el.statusInfo.textContent =
      `Presensi dibuka ${tanggalPendek(APP.periodeMulai)} sampai ${tanggalPendek(APP.periodeSelesai)}.`;
    el.tautanPresensi.hidden = true;
  } else {
    const hariKe = selisihHari(APP.periodeMulai, hariIni) + 1;
    el.statusInfo.hidden = false;
    el.statusInfo.textContent = `Hari ke-${hariKe} dari 41 hari kegiatan.`;

    try {
      const { data, error } = await supabase
        .from('attendance')
        .select('status, catatan')
        .eq('user_id', profile.id)
        .eq('tanggal', hariIni)
        .maybeSingle();
      if (error) throw error;

      if (data) {
        el.statusTeks.textContent = 'Sudah diisi';
        el.tautanPresensi.textContent = 'Ubah presensi hari ini';
        el.statusNilai.textContent = LABEL_STATUS[data.status] || data.status;
        el.statusBadge.className = badgeStatus(data.status);
        el.statusBadge.textContent = data.status;
        if (data.catatan) {
          el.statusCatatan.hidden = false;
          el.statusCatatan.textContent = `Catatan: ${data.catatan}`;
        }
        if (data.status === 'A') {
          el.statusCatatan.hidden = false;
          el.statusCatatan.textContent =
            'Status Alpa ditetapkan oleh Admin dan tidak dapat diubah sendiri.';
        }
      } else {
        el.statusTeks.textContent = 'Belum diisi';
        el.tautanPresensi.textContent = 'Isi presensi sekarang';
        el.statusNilai.textContent = '—';
        el.statusBadge.className = 'badge badge--warn';
        el.statusBadge.textContent = 'Belum';
        el.statusInfo.textContent += ' Isi sebelum tengah malam.';
      }
    } catch {
      el.statusTeks.textContent = 'Gagal memuat presensi';
      el.statusNilai.textContent = '—';
      el.statusBadge.className = 'badge';
      el.statusBadge.textContent = '—';
      setAlert(el.alert, 'error',
        'Data presensi hari ini tidak dapat dimuat. Periksa sinyal lalu muat ulang halaman.');
    }
  }
})();
