/* Menu navigasi bawah, dipakai bersama oleh halaman anggota. */

const IKON = {
  beranda:
    '<path d="M3 10.6 12 3.4l9 7.2"/><path d="M5.4 9.4V20.6h13.2V9.4"/>',
  presensi:
    '<circle cx="12" cy="12" r="8.6"/><path d="m8.2 12.2 2.6 2.6 5-5.4"/>',
  logbook:
    '<path d="M5 4.2h9.6a3 3 0 0 1 3 3v12.6H8a3 3 0 0 1-3-3z"/>' +
    '<path d="M8.6 8.4h6.4M8.6 12h6.4"/>',
  catatan:
    '<path d="M5.5 3.8h9.2l4 4v12.4H5.5z"/><path d="M14.4 3.9v4.1h4"/>' +
    '<path d="M8.4 12h7M8.4 15.6h5"/>',
};

const ADMIN = [
  { id: 'Anggota', href: '/admin/anggota.html', siap: true },
  { id: 'Presensi', href: '/admin/presensi.html', siap: true },
  { id: 'Logbook', href: '/admin/logbook.html', siap: true },
  { id: 'Policy Brief', href: '/admin/policy-brief.html', siap: true },
  { id: 'Checklist', href: '/admin/checklist.html', siap: true },
  { id: 'Ekspor', href: '/admin/ekspor.html', siap: true },
];

/**
 * Pasang menu admin horizontal ke elemen <nav id="adminnav">.
 * @param {string} aktif
 */
export function pasangNavAdmin(aktif) {
  const host = document.getElementById('adminnav');
  if (!host) return;

  host.className = 'adminnav';
  const inner = document.createElement('div');
  inner.className = 'adminnav__inner';

  for (const t of ADMIN) {
    const a = document.createElement('a');
    a.textContent = t.id;
    if (t.siap) {
      a.href = t.href;
      if (t.id === aktif) a.setAttribute('aria-current', 'page');
    } else {
      a.href = '#';
      a.setAttribute('aria-disabled', 'true');
      a.title = 'Tersedia pada fase berikutnya';
      a.addEventListener('click', (e) => e.preventDefault());
    }
    inner.appendChild(a);
  }

  host.replaceChildren(inner);
}

const TAB = [
  { id: 'Beranda', href: '/beranda.html', label: 'Beranda', ikon: 'beranda' },
  { id: 'Presensi', href: '/presensi.html', label: 'Presensi', ikon: 'presensi' },
  { id: 'Logbook', href: '/logbook.html', label: 'Logbook', ikon: 'logbook' },
  { id: 'Catatan', href: '/policy-brief.html', label: 'Catatan', ikon: 'catatan' },
];

/**
 * Pasang menu bawah ke elemen <nav id="tabbar">.
 * @param {'Beranda'|'Presensi'|'Logbook'|'Catatan'} aktif
 */
export function pasangTabbar(aktif) {
  const host = document.getElementById('tabbar');
  if (!host) return;

  /* Beranda sudah memuat menu balai; menu bawah hanya untuk halaman lain. */
  if (aktif === 'Beranda') {
    host.remove();
    return;
  }

  document.body.classList.add('has-tabbar');
  host.className = 'tabbar';
  host.setAttribute('aria-label', 'Navigasi utama');

  const inner = document.createElement('div');
  inner.className = 'tabbar__inner';

  for (const t of TAB) {
    const a = document.createElement('a');
    a.href = t.href;
    if (t.id === aktif) a.setAttribute('aria-current', 'page');
    a.innerHTML =
      `<svg class="tabbar__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
      `stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
      `${IKON[t.ikon]}</svg><span>${t.label}</span>`;
    inner.appendChild(a);
  }

  host.replaceChildren(inner);
}
