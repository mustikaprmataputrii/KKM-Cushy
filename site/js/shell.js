/* Shell bersama. Tampilan menu dan animasi mengikuti template Balai Desa. */
import { signOut } from './auth.js';
import { IKON, MENU, RUTE, AKTIF, svg48 } from './icons.js';

const ANGGOTA_ITEM = MENU.filter(([, , admin]) => !admin);
const ADMIN_ITEM = MENU.filter(([, , admin]) => admin);

function kartuMenu(kunci, label, aktif, admin) {
  const a = document.createElement('a');
  a.className = `mi${admin ? ' mi--admin' : ''}`;
  a.href = RUTE[kunci];
  a.dataset.id = kunci;
  a.innerHTML = `${svg48(kunci)}<span>${label}</span>`;
  if (aktif) a.setAttribute('aria-current', 'page');
  return a;
}

export function pasangShell({ profile, aktif, launcher = null }) {
  const namaDepan = String(profile?.full_name || '').split(' ')[0] || 'Anggota';
  const isAdmin = profile?.role === 'admin';
  const kunciAktif = AKTIF[aktif] || null;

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

  /* papan menu: tirai + deretan kartu, sama seperti template */
  const papan = document.createElement('div');
  papan.className = 'menu-papan';
  papan.id = 'menu-papan';
  papan.setAttribute('aria-hidden', 'true');
  papan.innerHTML =
    '<div class="menu-papan__tirai" id="tirai"></div>' +
    '<div class="menu-papan__isi" role="dialog" aria-modal="true" aria-labelledby="menu-judul">' +
    '<div class="menu-papan__kepala">' +
    '<h2 id="menu-judul">Menu</h2>' +
    '<button class="menu-papan__tutup" type="button" id="tutup-menu">Tutup</button>' +
    '</div>' +
    '<div class="menu-papan__deret" id="deret-anggota"></div>' +
    '<div id="deret-admin-wrap" hidden>' +
    '<p class="menu-papan__sub">Khusus admin</p>' +
    '<div class="menu-papan__deret" id="deret-admin"></div>' +
    '</div>' +
    '<p class="menu-papan__sub">Sesi</p>' +
    '<button class="btn btn--ghost" type="button" id="menu-keluar" ' +
    'style="background:transparent;color:#f3e9d2;border-color:rgba(243,233,210,.45)">Keluar</button>' +
    '<p class="menu-papan__hint">Geser untuk melihat semua menu, ketuk di luar untuk menutup</p>' +
    '</div>';
  document.body.appendChild(papan);

  const deretAnggota = papan.querySelector('#deret-anggota');
  ANGGOTA_ITEM.forEach(([kunci, label]) => {
    deretAnggota.appendChild(kartuMenu(kunci, label, kunci === kunciAktif, false));
  });

  if (isAdmin) {
    papan.querySelector('#deret-admin-wrap').hidden = false;
    const deretAdmin = papan.querySelector('#deret-admin');
    ADMIN_ITEM.forEach(([kunci, label]) => {
      deretAdmin.appendChild(kartuMenu(kunci, label, kunci === kunciAktif, true));
    });
  }

  /* menu bawah: sama seperti template */
  const tabbar = document.getElementById('tabbar');
  let tombolPintu = null;

  if (tabbar) {
    tabbar.className = 'tabbar';
    tabbar.hidden = false;
    tabbar.setAttribute('aria-label', 'Navigasi utama');
    const inner = document.createElement('div');
    inner.className = 'tabbar__inner';

    const rumah = document.createElement('a');
    rumah.href = '/beranda.html';
    rumah.dataset.id = 'rumah';
    if (kunciAktif === 'rumah') rumah.setAttribute('aria-current', 'page');
    rumah.innerHTML = `${svg48('rumah')}<span>Rumah</span>`;
    inner.appendChild(rumah);

    /* daftar sama seperti template: Rumah + seluruh menu, admin ditandai */
    MENU.forEach(([kunci, label, admin]) => {
      const a = document.createElement('a');
      a.dataset.id = kunci;
      a.innerHTML = `${svg48(kunci)}<span>${label
        .replace('Catatan Policy Brief', 'Catatan')
        .replace('Rekap Presensi', 'Rekap')
        .replace('Logbook Anggota', 'Logbook')
        .replace('Kaset Policy Brief', 'Kaset')
        .replace('Checklist Tagihan', 'Checklist')
        .replace('Ekspor dan Cadangan', 'Ekspor')}</span>`;
      if (admin && !isAdmin) {
        a.className = 'dis';
        a.href = '#';
        a.title = 'Hanya Admin';
        a.addEventListener('click', (e) => e.preventDefault());
      } else {
        a.href = RUTE[kunci];
        if (kunci === kunciAktif) a.setAttribute('aria-current', 'page');
      }
      inner.appendChild(a);
    });

    tombolPintu = document.createElement('button');
    tombolPintu.type = 'button';
    tombolPintu.className = 'tabbar__menu';
    tombolPintu.id = 'tombol-pintu';
    tombolPintu.setAttribute('aria-expanded', 'false');
    tombolPintu.setAttribute('aria-controls', 'menu-papan');
    tombolPintu.innerHTML = `${svg48('pintu')}<span>Menu</span>`;
    inner.appendChild(tombolPintu);

    tabbar.replaceChildren(inner);
    document.body.classList.add('has-tabbar');
  }

  /* buka dan tutup dengan animasi terbang dari tombol */
  const pemicu = launcher || tombolPintu;
  const tutupBtn = papan.querySelector('#tutup-menu');
  const tirai = papan.querySelector('#tirai');
  const keluar = papan.querySelector('#menu-keluar');
  let fokusSebelumnya = null;

  const sebar = (sumber) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!sumber) return;

    const kotak = sumber.getBoundingClientRect();
    const cx = kotak.left + kotak.width / 2;
    const cy = kotak.top + kotak.height / 2;

    papan.querySelectorAll('.mi').forEach((k, i) => {
      const r = k.getBoundingClientRect();
      k.style.setProperty('--dx', `${cx - (r.left + r.width / 2)}px`);
      k.style.setProperty('--dy', `${cy - (r.top + r.height / 2)}px`);
      k.style.setProperty('--i', String(i));
      k.style.animation = 'none';
      void k.offsetWidth;
      k.style.animation = '';
    });
  };

  const buka = (sumber) => {
    fokusSebelumnya = document.activeElement;
    papan.classList.add('buka');
    papan.setAttribute('aria-hidden', 'false');
    if (pemicu) {
      pemicu.classList.add('op');
      if (pemicu.setAttribute) pemicu.setAttribute('aria-expanded', 'true');
    }
    document.body.style.overflow = 'hidden';
    const deret = papan.querySelector('.menu-papan__deret');
    if (deret) deret.scrollLeft = 0;
    requestAnimationFrame(() => sebar(sumber || pemicu));
    setTimeout(() => tutupBtn.focus(), 90);
  };

  const tutup = () => {
    papan.classList.remove('buka');
    papan.setAttribute('aria-hidden', 'true');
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
    if (papan.classList.contains('buka')) tutup();
    else buka(sumber);
  };

  if (launcher) launcher.addEventListener('click', toggle(launcher));
  if (tombolPintu) tombolPintu.addEventListener('click', toggle(tombolPintu));
  tutupBtn.addEventListener('click', tutup);
  tirai.addEventListener('click', tutup);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && papan.classList.contains('buka')) tutup();
  });

  keluar.addEventListener('click', async () => {
    keluar.disabled = true;
    keluar.textContent = 'Keluar...';
    await signOut();
    window.location.replace('/index.html');
  });

  return { buka, tutup };
}
