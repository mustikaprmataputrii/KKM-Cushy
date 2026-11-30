/* Shell bersama: topbar, menu bawah, dan laci menu yang terbang keluar dari pintu.
   Dipakai seluruh halaman setelah login supaya tampilannya identik. */
import { signOut } from './auth.js';

const IKON = {
  beranda: '<path d="M3 10.6 12 3.4l9 7.2"/><path d="M5.4 9.4V20.6h13.2V9.4"/>',
  presensi: '<circle cx="12" cy="12" r="8.6"/><path d="m8.2 12.2 2.6 2.6 5-5.4"/>',
  logbook:
    '<path d="M5 4.2h9.6a3 3 0 0 1 3 3v12.6H8a3 3 0 0 1-3-3z"/>' +
    '<path d="M8.6 8.4h6.4M8.6 12h6.4"/>',
  catatan:
    '<path d="M5.5 3.8h9.2l4 4v12.4H5.5z"/><path d="M14.4 3.9v4.1h4"/>' +
    '<path d="M8.4 12h7M8.4 15.6h5"/>',
  pintu:
    '<path d="M5.5 20.5V4.2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16.3"/>' +
    '<path d="M3.6 20.5h16.8"/><circle cx="13.2" cy="12" r=".9" fill="currentColor" stroke="none"/>',
};

const TAB = [
  { id: 'Beranda', href: '/beranda.html', label: 'Beranda', ikon: 'beranda' },
  { id: 'Presensi', href: '/presensi.html', label: 'Presensi', ikon: 'presensi' },
  { id: 'Logbook', href: '/logbook.html', label: 'Logbook', ikon: 'logbook' },
  { id: 'Catatan', href: '/policy-brief.html', label: 'Catatan', ikon: 'catatan' },
];

const MENU_ANGGOTA = [
  { aktif: 'Presensi', href: '/presensi.html', judul: 'Presensi', ket: 'Kehadiran H / I / S' },
  { aktif: 'Logbook', href: '/logbook.html', judul: 'Logbook', ket: 'Jurnal harian' },
  { aktif: 'Catatan', href: '/policy-brief.html', judul: 'Catatan', ket: 'Policy brief tim' },
];

const MENU_ADMIN = [
  { aktif: 'Anggota', href: '/admin/anggota.html', judul: 'Anggota', ket: 'Setujui & kelola' },
  { aktif: 'Rekap Presensi', href: '/admin/presensi.html', judul: 'Rekap Presensi', ket: 'Harian & mingguan' },
  { aktif: 'Logbook Admin', href: '/admin/logbook.html', judul: 'Logbook', ket: 'Pantau & kunci' },
  { aktif: 'Checklist', href: '/admin/checklist.html', judul: 'Checklist', ket: 'Tagihan dokumen' },
  { aktif: 'Policy Brief Admin', href: '/admin/policy-brief.html', judul: 'Policy Brief', ket: 'Semua proker' },
  { aktif: 'Ekspor', href: '/admin/ekspor.html', judul: 'Ekspor', ket: 'Cadangan & PDF' },
];

function svg(nama, kelas = '') {
  return `<svg class="${kelas}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
    `stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `${IKON[nama]}</svg>`;
}

function kartu(judul, ket, href, sekarang, admin) {
  const a = document.createElement('a');
  a.className = `menu-kartu${admin ? ' menu-kartu--admin' : ''}`;
  a.href = href;
  a.innerHTML = `<strong>${judul}</strong><span>${ket}</span>`;
  if (sekarang) a.setAttribute('aria-current', 'page');
  return a;
}

export function pasangShell({ profile, aktif, launcher = null }) {
  const namaDepan = String(profile?.full_name || '').split(' ')[0] || 'Anggota';
  const isAdmin = profile?.role === 'admin';

  /* topbar */
  const topbar = document.getElementById('topbar');
  if (topbar) {
    topbar.className = 'topbar';
    topbar.innerHTML =
      '<div class="topbar__inner">' +
      '<a class="topbar__brand" href="/beranda.html" style="text-decoration:none">' +
      '<img src="/assets/logo-trivela.png" alt="TRIVELA" width="104" height="27"></a>' +
      '<div class="topbar__spacer"></div>' +
      '<div class="topbar__user">' +
      `<strong>${namaDepan}</strong><span>${isAdmin ? 'Admin' : 'Anggota'}</span>` +
      '</div></div>';
  }

  /* laci menu */
  const laci = document.createElement('div');
  laci.className = 'laci';
  laci.id = 'laci';
  laci.setAttribute('aria-hidden', 'true');
  laci.innerHTML =
    '<div class="laci__tirai" id="tirai"></div>' +
    '<div class="laci__panel" role="dialog" aria-modal="true" aria-labelledby="laci-judul">' +
    '<div class="laci__kepala">' +
    '<h2 id="laci-judul">Menu</h2>' +
    '<button class="laci__tutup" id="tutup-laci" type="button">Tutup</button>' +
    '</div><div class="laci__grid" id="laci-anggota"></div>' +
    '<div id="laci-admin-wrap" hidden><p class="laci__sub">Ruang admin</p>' +
    '<div class="laci__grid" id="laci-admin"></div></div>' +
    '<p class="laci__sub">Sesi</p>' +
    '<button class="btn btn--ghost" type="button" id="laci-keluar" ' +
    'style="background:transparent;color:#FDF9F0;border-color:rgba(253,249,240,.4)">Keluar</button>' +
    '</div>';
  document.body.appendChild(laci);

  const isiAnggota = laci.querySelector('#laci-anggota');
  MENU_ANGGOTA.forEach((m) => {
    isiAnggota.appendChild(kartu(m.judul, m.ket, m.href, m.aktif === aktif, false));
  });

  if (isAdmin) {
    laci.querySelector('#laci-admin-wrap').hidden = false;
    const isiAdmin = laci.querySelector('#laci-admin');
    MENU_ADMIN.forEach((m) => {
      isiAdmin.appendChild(kartu(m.judul, m.ket, m.href, m.aktif === aktif, true));
    });
  }

  /* menu bawah */
  const tabbar = document.getElementById('tabbar');
  let tombolPintu = null;

  if (tabbar) {
    tabbar.className = 'tabbar';
    tabbar.setAttribute('aria-label', 'Navigasi utama');
    const inner = document.createElement('div');
    inner.className = 'tabbar__inner';

    for (const t of TAB) {
      const a = document.createElement('a');
      a.href = t.href;
      if (t.id === aktif) a.setAttribute('aria-current', 'page');
      a.innerHTML = `${svg(t.ikon, 'tabbar__icon')}<span>${t.label}</span>`;
      inner.appendChild(a);
    }

    tombolPintu = document.createElement('button');
    tombolPintu.type = 'button';
    tombolPintu.className = 'tabbar__pintu';
    tombolPintu.id = 'tombol-pintu';
    tombolPintu.setAttribute('aria-expanded', 'false');
    tombolPintu.setAttribute('aria-controls', 'laci');
    tombolPintu.innerHTML = `${svg('pintu', 'tabbar__icon')}<span>Menu</span>`;
    inner.appendChild(tombolPintu);

    tabbar.replaceChildren(inner);
    tabbar.hidden = false;
    document.body.classList.add('has-tabbar');
  }

  /* buka dan tutup */
  const pemicu = launcher || tombolPintu;
  const tutup = laci.querySelector('#tutup-laci');
  const tirai = laci.querySelector('#tirai');
  const keluar = laci.querySelector('#laci-keluar');
  let fokusSebelumnya = null;

  const animasi = (sumber) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const kotak = sumber.getBoundingClientRect();
    const cx = kotak.left + kotak.width / 2;
    const cy = kotak.top + kotak.height / 2;

    const kartuSemua = laci.querySelectorAll('.menu-kartu');
    kartuSemua.forEach((k, i) => {
      const r = k.getBoundingClientRect();
      k.style.setProperty('--dx', `${cx - (r.left + r.width / 2)}px`);
      k.style.setProperty('--dy', `${cy - (r.top + r.height / 2)}px`);
      k.style.setProperty('--i', String(i));
      k.style.animation = 'none';
      void k.offsetWidth;
      k.style.animation = '';
    });
  };

  const buka = () => {
    fokusSebelumnya = document.activeElement;
    laci.classList.add('buka');
    laci.setAttribute('aria-hidden', 'false');
    if (pemicu) {
      pemicu.classList.add('op');
      if (pemicu.setAttribute) pemicu.setAttribute('aria-expanded', 'true');
    }
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => animasi(pemicu || laci));
    setTimeout(() => tutup.focus(), 80);
  };

  const tutupLaci = () => {
    laci.classList.remove('buka');
    laci.setAttribute('aria-hidden', 'true');
    if (pemicu) {
      pemicu.classList.remove('op');
      if (pemicu.setAttribute) pemicu.setAttribute('aria-expanded', 'false');
    }
    document.body.style.overflow = '';
    if (fokusSebelumnya && typeof fokusSebelumnya.focus === 'function') {
      fokusSebelumnya.focus();
    }
  };

  const toggle = (sumber) => () => {
    if (laci.classList.contains('buka')) tutupLaci();
    else buka(sumber);
  };

  if (launcher) launcher.addEventListener('click', toggle(launcher));
  if (tombolPintu) tombolPintu.addEventListener('click', toggle(tombolPintu));
  tutup.addEventListener('click', tutupLaci);
  tirai.addEventListener('click', tutupLaci);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && laci.classList.contains('buka')) tutupLaci();
  });

  keluar.addEventListener('click', async () => {
    keluar.disabled = true;
    keluar.textContent = 'Keluar...';
    await signOut();
    window.location.replace('/index.html');
  });

  return { buka, tutup: tutupLaci };
}
