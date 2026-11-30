/* Ikon menu, disalin persis dari template
   "Balai Desa Sumbersari - Rumah KKM (2D)". Jangan diganti bentuknya. */

export const IKON = {
  presensi:
    '<rect x="8" y="8" width="32" height="34" fill="#fbf5e4" stroke="#8a7a5c"/>' +
    '<rect x="8" y="8" width="32" height="10" fill="#B3261E"/>' +
    '<path d="M14 26h6M22 26h6M30 26h6M14 33h6M22 33h6" stroke="#1F3A5F" stroke-width="2"/>',
  logbook:
    '<rect x="6" y="10" width="36" height="30" rx="2" fill="#7a3b1e"/>' +
    '<rect x="6" y="10" width="7" height="30" fill="#5a2a14"/>' +
    '<rect x="17" y="18" width="20" height="9" fill="none" stroke="#e9b949"/>',
  catatan:
    '<rect x="8" y="12" width="26" height="22" fill="#efe6cc" stroke="#b9a577" transform="rotate(-6 20 23)"/>' +
    '<rect x="14" y="10" width="26" height="24" fill="#fbf5e4" stroke="#b9a577" transform="rotate(5 27 22)"/>',
  anggota:
    '<rect x="7" y="8" width="34" height="32" fill="#8a5a34"/>' +
    '<rect x="11" y="12" width="26" height="8" fill="#d9c79c"/>' +
    '<rect x="11" y="24" width="26" height="8" fill="#d9c79c"/>',
  rekap:
    '<path d="M5 22h38l-5 18H10z" fill="#3b4a5c"/>' +
    '<rect x="11" y="10" width="26" height="14" fill="#fbf5e4" stroke="#b9a577"/>',
  lbanggota:
    '<rect x="6" y="6" width="36" height="36" fill="#4a2c16"/>' +
    '<path d="M10 22h28M10 38h28" stroke="#6b4226" stroke-width="3"/>' +
    '<path d="M13 10v12M18 12v10M23 9v13M28 12v10M14 26v12M20 28v10M26 25v13" stroke="#e9b949" stroke-width="3"/>',
  brief:
    '<rect x="5" y="12" width="38" height="26" rx="3" fill="#2b2b2b"/>' +
    '<rect x="10" y="16" width="28" height="10" fill="#f3e9d2"/>' +
    '<circle cx="18" cy="21" r="3" fill="#2b2b2b"/>' +
    '<circle cx="30" cy="21" r="3" fill="#2b2b2b"/>',
  tagihan:
    '<rect x="5" y="12" width="38" height="26" fill="#f4ead0" stroke="#b9a577"/>' +
    '<path d="M5 12l19 14 19-14" fill="none" stroke="#b9a577"/>',
  ekspor:
    '<rect x="16" y="6" width="16" height="14" fill="#fbf5e4" stroke="#b9a577"/>' +
    '<rect x="6" y="18" width="36" height="8" rx="3" fill="#1d2630"/>' +
    '<path d="M9 26h30l4 14H5z" fill="#26323f"/>',
  rumah:
    '<path d="M6 24L24 8l18 16v16H6z" fill="#ecdcb2"/>' +
    '<rect x="20" y="28" width="9" height="12" fill="#7a4a2a"/>',
  pintu:
    '<rect x="12" y="6" width="24" height="36" fill="#7a4a2a" stroke="#4a2c16" stroke-width="2"/>' +
    '<circle cx="30" cy="24" r="2" fill="#e9b949"/>',
};

/** Bingkai SVG 48x48 seperti di template. */
export function svg48(nama, kelas = '') {
  return `<svg class="${kelas}" viewBox="0 0 48 48" aria-hidden="true">${IKON[nama] || ''}</svg>`;
}

/* Daftar menu: [kunci, label, khususAdmin] - urutan sama dengan template. */
export const MENU = [
  ['presensi', 'Presensi', false],
  ['logbook', 'Logbook', false],
  ['catatan', 'Catatan Policy Brief', false],
  ['anggota', 'Anggota', true],
  ['rekap', 'Rekap Presensi', true],
  ['lbanggota', 'Logbook Anggota', true],
  ['brief', 'Kaset Policy Brief', true],
  ['tagihan', 'Checklist Tagihan', true],
  ['ekspor', 'Ekspor dan Cadangan', true],
];

export const RUTE = {
  presensi: '/presensi.html',
  logbook: '/logbook.html',
  catatan: '/policy-brief.html',
  anggota: '/admin/anggota.html',
  rekap: '/admin/presensi.html',
  lbanggota: '/admin/logbook.html',
  brief: '/admin/policy-brief.html',
  tagihan: '/admin/checklist.html',
  ekspor: '/admin/ekspor.html',
  rumah: '/beranda.html',
};

/* Halaman aktif -> kunci menu, supaya item yang sedang dibuka ditandai. */
export const AKTIF = {
  Beranda: 'rumah',
  Presensi: 'presensi',
  Logbook: 'logbook',
  Catatan: 'catatan',
  Anggota: 'anggota',
  'Rekap Presensi': 'rekap',
  'Logbook Admin': 'lbanggota',
  'Policy Brief Admin': 'brief',
  Checklist: 'tagihan',
  Ekspor: 'ekspor',
};
