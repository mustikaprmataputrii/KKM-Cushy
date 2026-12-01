/* Shell bersama: topbar, menu bawah, menu kantung ajaib, dan auto-logout. */
import { signOut } from './auth.js';
import { MENU, RUTE, AKTIF, svg48 } from './icons.js';

const MENIT_IDLE = 10;
const IDLE_MS = MENIT_IDLE * 60 * 1000;
const PERINGATAN_MS = 60 * 1000;

function labelPendek(label) {
  return label
    .replace('Catatan Policy Brief', 'Catatan')
    .replace('Rekap Presensi', 'Rekap')
    .replace('Logbook Anggota', 'Logbook')
    .replace('Kaset Policy Brief', 'Kaset')
    .replace('Checklist Tagihan', 'Checklist')
    .replace('Ekspor dan Cadangan', 'Ekspor');
}

/* ------------------------------ auto-logout ------------------------------ */
function pasangIdle() {
  const kotak = document.createElement('div');
  kotak.className = 'sesi-peringatan';
  kotak.id = 'sesi-peringatan';
  kotak.hidden = true;
  kotak.setAttribute('role', 'alertdialog');
  kotak.innerHTML =
    '<div class="sesi-peringatan__isi">' +
    '<h2>Sesi akan berakhir</h2>' +
    '<p>Karena tidak ada aktivitas, Anda akan keluar otomatis dalam ' +
    '<strong id="sesi-detik">60</strong> detik.</p>' +
    '<button class="btn btn--primary" type="button" id="sesi-lanjut">Tetap masuk</button>' +
    '<button class="btn btn--ghost" type="button" id="sesi-keluar">Keluar sekarang</button>' +
    '</div>';
  document.body.appendChild(kotak);

  const detik = kotak.querySelector('#sesi-detik');
  const lanjut = kotak.querySelector('#sesi-lanjut');
  const keluarSekarang = kotak.querySelector('#sesi-keluar');

  let timerUtama = null;
  let timerPeringatan = null;
  let hitung = null;
  let sisa = 0;

  const bersihkan = () => {
    clearTimeout(timerUtama);
    clearTimeout(timerPeringatan);
    clearInterval(hitung);
    hitung = null;
    kotak.hidden = true;
  };

  const keluar = async () => {
    bersihkan();
    await signOut();
    if (EMBED) { parent.postMessage({ kkm: 'keluar' }, location.origin); return; }
    window.location.replace('/index.html?sesi=berakhir');
  };

  const peringatkan = () => {
    sisa = Math.round(PERINGATAN_MS / 1000);
    detik.textContent = String(sisa);
    kotak.hidden = false;
    clearInterval(hitung);
    hitung = setInterval(() => {
      sisa -= 1;
      detik.textContent = String(Math.max(0, sisa));
      if (sisa <= 0) clearInterval(hitung);
    }, 1000);
  };

  const mulai = () => {
    bersihkan();
    timerPeringatan = setTimeout(peringatkan, IDLE_MS - PERINGATAN_MS);
    timerUtama = setTimeout(keluar, IDLE_MS);
  };

  lanjut.addEventListener('click', mulai);
  keluarSekarang.addEventListener('click', keluar);

  const aktivitas = () => {
    if (kotak.hidden) mulai();
  };

  ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'].forEach((nama) => {
    window.addEventListener(nama, aktivitas, { passive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') aktivitas();
  });

  mulai();
  return { mulai, keluar };
}

/* ------------------------------ shell ------------------------------ */
const EMBED = new URLSearchParams(location.search).has('embed');

export function pasangShell({ profile, aktif, launcher = null, dalam = false }) {
  dalam = dalam && !EMBED;
  const namaDepan = String(profile?.full_name || '').split(' ')[0] || 'Anggota';
  const isAdmin = profile?.role === 'admin';
  const kunciAktif = AKTIF[aktif] || null;
  const modePintu = Boolean(launcher);

  const topbar = document.getElementById('topbar');
  if (topbar && !dalam) {
    topbar.className = 'topbar';
    topbar.innerHTML =
      '<div class="topbar__inner">' +
      '<a class="topbar__brand" href="/index.html#home">' +
      '<img src="/assets/logo-trivela.png" alt="TRIVELA" width="104" height="27"></a>' +
      '<div class="topbar__spacer"></div>' +
      '<div class="topbar__user">' +
      '<span class="topbar__salam">Selamat datang,</span>' +
      `<strong>${namaDepan}</strong>` +
      `<span class="topbar__peran">${isAdmin ? 'Admin' : 'Anggota'}</span>` +
      '</div></div>';
  }
  if (topbar && dalam) topbar.remove();

  if (dalam && !EMBED && !document.querySelector('.bk')) {
    const bk = document.createElement('a');
    bk.className = 'bk';
    bk.href = '/index.html#home';
    bk.innerHTML = '&larr; Rumah';
    document.body.appendChild(bk);
  }

  /* papan menu */
  const papan = document.createElement('div');
  papan.className = `menu-papan${modePintu ? ' menu-papan--kantong' : ''}`;
  papan.id = 'menu-papan';
  papan.setAttribute('aria-hidden', 'true');
  papan.innerHTML =
    '<div class="menu-papan__tirai" id="tirai"></div>' +
    '<div class="menu-papan__isi" role="dialog" aria-modal="true" aria-labelledby="menu-judul">' +
    '<div class="menu-papan__kepala">' +
    '<h2 id="menu-judul">' + (modePintu ? 'Pilih menu' : 'Menu') + '</h2>' +
    '<button class="menu-papan__tutup" type="button" id="tutup-menu">Tutup</button>' +
    '</div>' +
    '<div class="menu-papan__deret" id="deret-menu"></div>' +
    '<p class="menu-papan__hint">' +
    (modePintu
      ? 'Geser ke samping untuk melihat semua ikon, ketuk ikon untuk membuka'
      : 'Geser untuk melihat semua menu, ketuk di luar untuk menutup') +
    '</p>' +
    '</div>';
  document.body.appendChild(papan);

  const deret = papan.querySelector('#deret-menu');

  MENU.forEach(([kunci, label, admin]) => {
    const a = document.createElement('a');
    a.className = 'mi';
    a.dataset.id = kunci;
    a.innerHTML = `${svg48(kunci)}<span>${labelPendek(label)}</span>`;

    const terkunci = admin && !isAdmin;
    if (terkunci) {
      a.classList.add('dis');
      a.href = '#';
      a.setAttribute('aria-disabled', 'true');
      a.title = 'Hanya Admin';
    } else {
      a.href = RUTE[kunci];
      if (kunci === kunciAktif) a.setAttribute('aria-current', 'page');
    }

    a.addEventListener('click', (e) => {
      if (terkunci) {
        e.preventDefault();
        return;
      }
      /* jangan berpindah bila tadi hanya menggeser deretan ikon */
      if (deret.dataset.geser === '1') {
        e.preventDefault();
        return;
      }
      /* ikon maju dulu, baru berpindah halaman */
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      e.preventDefault();
      deret.querySelectorAll('.mi').forEach((x) => x.classList.remove('pilih'));
      a.classList.add('pilih');
      setTimeout(() => window.location.assign(a.href), 230);
    });

    deret.appendChild(a);
  });

  /* menu bawah: dock gaya template */
  const tabbar = document.getElementById('tabbar');
  const dock = document.getElementById('bn');
  let tombolPintu = null;

  const isiDock = (wadah) => {
    const rumah = document.createElement('a');
    rumah.href = '/index.html#home';
    if (kunciAktif === 'rumah') rumah.setAttribute('aria-current', 'page');
    rumah.innerHTML = `${IKON24.rumah}<span>Rumah</span>`;
    wadah.appendChild(rumah);

    MENU.forEach(([kunci, label, admin]) => {
      const a = document.createElement('a');
      a.innerHTML = `${IKON24[kunci] || ''}<span>${labelPendek(label)}</span>`;
      if (admin && !isAdmin) {
        a.className = 'dis';
        a.href = '#';
        a.title = 'Hanya Admin';
        a.addEventListener('click', (e) => e.preventDefault());
      } else {
        a.href = RUTE[kunci];
        if (kunci === kunciAktif) a.setAttribute('aria-current', 'page');
      }
      wadah.appendChild(a);
    });
  };

  if (dock && dalam && !EMBED) {
    dock.hidden = false;
    dock.className = 'dock';
    dock.setAttribute('aria-label', 'Menu');
    isiDock(dock);
    document.body.classList.add('has-dock');
  }

  if (tabbar && !modePintu && !dalam) {
    tabbar.className = 'tabbar';
    tabbar.hidden = false;
    tabbar.setAttribute('aria-label', 'Navigasi utama');
    const inner = document.createElement('div');
    inner.className = 'tabbar__inner';
    isiDock(inner);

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
  } else if (tabbar) {
    tabbar.remove();
  }

  if (EMBED) {
    document.body.classList.add('embed');
    const host = document.getElementById('bn');
    if (host) host.remove();
  }

  /* animasi kantung ajaib dan gelombang geser */
  const gelombang = () => {
    const kotak = deret.getBoundingClientRect();
    if (!kotak.width) return;
    const tengah = kotak.left + kotak.width / 2;
    const setengah = Math.max(1, kotak.width / 2);

    deret.querySelectorAll('.mi').forEach((k) => {
      const r = k.getBoundingClientRect();
      const jarak = Math.abs(r.left + r.width / 2 - tengah) / setengah;
      const angkat = Math.max(0, 1 - jarak) ** 2 * 18;
      k.style.setProperty('--lift', `${-angkat}px`);
      k.classList.add('siap');
    });
  };

  let timerGelombang = null;
  deret.addEventListener('scroll', () => {
    clearTimeout(timerGelombang);
    timerGelombang = setTimeout(gelombang, 24);
  }, { passive: true });

  /* geser dengan mouse juga, bukan hanya trackpad/sentuh */
  let seret = false;
  let mulaiX = 0;
  let mulaiScroll = 0;
  deret.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    seret = true;
    mulaiX = e.clientX;
    mulaiScroll = deret.scrollLeft;
    deret.style.cursor = 'grabbing';
  });
  window.addEventListener('pointermove', (e) => {
    if (!seret) return;
    const geser = e.clientX - mulaiX;
    if (Math.abs(geser) > 3) deret.dataset.geser = '1';
    deret.scrollLeft = mulaiScroll - geser;
  });
  window.addEventListener('pointerup', () => {
    if (!seret) return;
    seret = false;
    deret.style.cursor = '';
    setTimeout(() => { delete deret.dataset.geser; }, 40);
  });

  const sebar = (sumber) => {
    const tanpaGerak = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const kotakSumber = sumber ? sumber.getBoundingClientRect() : null;
    const cx = kotakSumber ? kotakSumber.left + kotakSumber.width / 2 : window.innerWidth / 2;
    const cy = kotakSumber ? kotakSumber.top + kotakSumber.height / 2 : window.innerHeight / 2;

    deret.querySelectorAll('.mi').forEach((k, i) => {
      const r = k.getBoundingClientRect();
      k.style.setProperty('--dx', `${cx - (r.left + r.width / 2)}px`);
      k.style.setProperty('--dy', `${cy - (r.top + r.height / 2)}px`);
      k.style.setProperty('--i', String(i));
      k.classList.remove('siap', 'pilih');
      k.style.animation = 'none';
      void k.offsetWidth;
      k.style.animation = '';

      if (tanpaGerak) {
        k.classList.add('siap');
        return;
      }
      k.addEventListener('animationend', () => {
        k.classList.add('siap');
        gelombang();
      }, { once: true });
    });

    deret.scrollLeft = 0;
    requestAnimationFrame(() => {
      gelombang();
      setTimeout(gelombang, 700);
    });
  };

  const pemicu = launcher || tombolPintu;
  const tutupBtn = papan.querySelector('#tutup-menu');
  const tirai = papan.querySelector('#tirai');
  let fokusSebelumnya = null;

  const buka = (sumber) => {
    fokusSebelumnya = document.activeElement;
    papan.classList.add('buka');
    papan.setAttribute('aria-hidden', 'false');
    if (pemicu) {
      pemicu.classList.add('op');
      if (pemicu.setAttribute) pemicu.setAttribute('aria-expanded', 'true');
    }
    document.body.style.overflow = 'hidden';
    sebar(sumber || pemicu);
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

  pasangIdle();

  return { buka, tutup };
}
