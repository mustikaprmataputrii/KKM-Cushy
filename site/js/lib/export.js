/* =====================================================================
   Ekspor PDF & Excel
   Pustaka dimuat saat pertama kali dipakai (lazy), supaya halaman tetap ringan.
   Versi dikunci; jangan diganti tanpa menguji ulang.
   ===================================================================== */
import { APP } from '../config.js';

const URL_JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@3.0.4/+esm';
const URL_AUTOTABLE = 'https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.9/+esm';
const URL_XLSX = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';

const NAVY = [26, 45, 66];
const SAGE = [170, 183, 183];
const ABU = [90, 105, 106];

let _pdf = null;
let _xlsx = null;

async function muatPdf() {
  if (!_pdf) {
    const [lib, tabel] = await Promise.all([import(URL_JSPDF), import(URL_AUTOTABLE)]);
    _pdf = { jsPDF: lib.jsPDF, autoTable: tabel.autoTable || tabel.default };
  }
  return _pdf;
}

async function muatXlsx() {
  if (!_xlsx) _xlsx = await import(URL_XLSX);
  return _xlsx;
}

/* ----------------------------- tanggal ----------------------------- */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI3 = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function pecah(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}
export function tanggalPendek(iso) {
  if (!iso) return '-';
  const { y, m, d } = pecah(iso);
  return `${d} ${BULAN[m - 1]} ${y}`;
}
export function tanggalPanjang(iso) {
  if (!iso) return '-';
  const { y, m, d, wd } = pecah(iso);
  return `${HARI[wd]}, ${d} ${BULAN_PANJANG[m - 1]} ${y}`;
}
export function angkaTanggal(iso) {
  const { d, m } = pecah(iso);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}
export function namaHariSingkat(iso) {
  return HARI3[pecah(iso).wd];
}
export function geser(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
export function selisih(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

function capWaktu() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/* ----------------------------- kerangka PDF ----------------------------- */
function kop(doc, { judul, sub, sub2, margin }) {
  const lebar = doc.internal.pageSize.getWidth();
  let y = margin;
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(judul, lebar / 2, y, { align: 'center' });
  y += 5.5;

  if (sub) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(sub, lebar / 2, y, { align: 'center' });
    y += 4.6;
  }
  if (sub2) {
    doc.setFontSize(8.5);
    doc.setTextColor(...ABU);
    doc.text(sub2, lebar / 2, y, { align: 'center' });
    y += 4.4;
  }
  doc.setTextColor(0);
  return y + 2;
}

function nomorHalaman(doc) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...ABU);
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();
    doc.text(`Hal. ${i} dari ${total}`, w - 12, h - 7, { align: 'right' });
    doc.text(`Dicetak ${new Date().toLocaleDateString('id-ID')}`, 12, h - 7);
  }
}

function ruangTandaTangan(doc, y, kiri, kanan) {
  const h = doc.internal.pageSize.getHeight();
  let posisi = y + 14;
  if (posisi > h - 55) {
    doc.addPage();
    posisi = 30;
  }
  const w = doc.internal.pageSize.getWidth();
  const margin = 15;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(0);

  const kolomKiri = margin;
  const kolomKanan = w / 2 + 10;

  if (kiri) {
    doc.text(kiri.jabatan, kolomKiri, posisi);
    doc.setFont('helvetica', 'bold');
    doc.text(kiri.nama, kolomKiri, posisi + 24);
  }
  if (kanan) {
    doc.text(kanan.jabatan, kolomKanan, posisi);
    doc.setFont('helvetica', 'bold');
    doc.text(kanan.nama, kolomKanan, posisi + 24);
  }
  return posisi + 28;
}

/* =====================================================================
   1. LOG SHEET PRIBADI (format Panduan KKM)
   ===================================================================== */
/* =====================================================================
   7. CATATAN KASAR POLICY BRIEF
   ===================================================================== */
export async function unduhPolicyBrief(notes, rangkuman, proker, opsi = {}) {
  const { jsPDF, autoTable } = await muatPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 15;

  let y = kop(doc, {
    judul: 'CATATAN KASAR POLICY BRIEF KKM',
    sub: `${APP.desa} - KKM ${tanggalPendek(APP.periodeMulai)} s.d. ${tanggalPendek(APP.periodeSelesai)}`,
    sub2: `Program kerja: ${proker}` + (opsi.penulis ? `  -  Dicatat oleh: ${opsi.penulis}` : ''),
    margin,
  });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(...ABU);
  doc.text(
    'Catatan lapangan apa adanya. Dirapikan saat penyusunan policy brief.',
    margin, y,
  );
  doc.setFont('helvetica', 'normal');
  y += 5;

  if (opsi.judul) {
    doc.setFontSize(9.5);
    doc.setTextColor(0);
    doc.text(`Judul sementara: ${opsi.judul}`, margin, y);
    y += 4;
  }

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 26 },
    head: [['No', 'Tanggal', 'Temuan / catatan', 'Sumber / narasumber', 'Bukti']],
    body: notes.length
      ? notes.map((n, i) => [
          String(i + 1),
          angkaTanggal(n.tanggal),
          n.temuan + (opsi.tampilkanPenulis && n.author_name ? `\n(${n.author_name})` : ''),
          n.sumber || '-',
          n.bukti || '-',
        ])
      : [['', '', 'Belum ada catatan', '', '']],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.8, valign: 'top', overflow: 'linebreak', lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center', fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 16, halign: 'center' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 42 },
      4: { cellWidth: 30 },
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 7;

  if (y > doc.internal.pageSize.getHeight() - 70) {
    doc.addPage();
    y = 25;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  doc.text('Rangkuman kasar', margin, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 24 },
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, valign: 'top', overflow: 'linebreak', lineColor: [190, 200, 200] },
    columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold', fillColor: [239, 243, 243] }, 1: { cellWidth: 'auto' } },
    body: [
      ['Masalah utama', rangkuman?.masalah || '-'],
      ['Ide solusi / rekomendasi', rangkuman?.solusi || '-'],
      ['Pihak yang dituju', rangkuman?.pihak_dituju || '-'],
    ],
  });

  ruangTandaTangan(doc, (doc.lastAutoTable?.finalY ?? y), {
    jabatan: 'Disusun oleh,\nSekretaris KKM',
    nama: APP.sekretarisNama,
  }, {
    jabatan: 'Mengetahui,\nDosen Pembimbing Lapangan,',
    nama: APP.dpl,
  });

  nomorHalaman(doc);
  const akhiran = opsi.penulis ? `-${opsi.penulis.split(' ')[0]}` : '';
  doc.save(`PolicyBrief-${proker.replace(/\s+/g, '')}${akhiran}-${capWaktu()}.pdf`);
}

/* =====================================================================
   8. CHECKLIST TAGIHAN
   ===================================================================== */
export async function unduhChecklist({ kelompok, anggota, cek, jenisLabel }) {
  const { jsPDF, autoTable } = await muatPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 14;
  const lebar = doc.internal.pageSize.getWidth();

  let y = kop(doc, {
    judul: 'CHECKLIST DOKUMEN LAPORAN (TAGIHAN) KKM',
    sub: `${APP.kelompok} - ${APP.semester}`,
    sub2: `Lokasi: ${APP.desa}   ·   Periode: ${tanggalPendek(APP.periodeMulai)} s.d. ${tanggalPendek(APP.periodeSelesai)}   ·   DPL: ${APP.dpl}`,
    margin,
  });

  const label = (j) => jenisLabel[j] || j;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['No', 'Kumpulan Dokumen Laporan', 'Sudah', 'Belum', 'Ket.']],
    body: kelompok.map((r, i) => [
      String(i + 1),
      label(r.jenis),
      r.sudah ? 'v' : '',
      r.sudah ? '' : 'v',
      [r.tanggal_serah ? tanggalPendek(r.tanggal_serah) : '', r.keterangan || '']
        .filter(Boolean).join(' - ') || '-',
    ]),
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2, lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 16, halign: 'center' },
      4: { cellWidth: 46 },
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 4;
  doc.setFontSize(8);
  doc.setTextColor(...ABU);
  doc.text(
    'Soft file diunggah ke siam.uin-malang.ac.id setelah disahkan DPL. Tautan video diserahkan paling lambat 7 hari setelah kegiatan berakhir.',
    margin, y,
  );
  y += 6;

  if (y > doc.internal.pageSize.getHeight() - 60) {
    doc.addPage();
    y = 22;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...NAVY);
  doc.text('REKAP KELENGKAPAN TAGIHAN PER ANGGOTA', margin, y);
  doc.setFont('helvetica', 'normal');
  y += 3;

  const kolom = ['logbook', 'video', 'publikasi', 'sertifikat', 'kontribusi_pb', 'paraf_dpl'];
  const head = [['No', 'Nama', ...kolom.map((k) => label(k))]];
  const body = anggota.map((a, i) => [
    String(i + 1),
    a.full_name,
    ...kolom.map((k) => {
      if (k === 'paraf_dpl') return '';
      const v = cek.get(`${a.id}|${k}`);
      return v?.sudah ? (v.tanggal_serah ? `v\n${angkaTanggal(v.tanggal_serah)}` : 'v') : '';
    }),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 24 },
    head,
    body,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 1.6, halign: 'center', valign: 'middle', lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center', fontSize: 7 },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 'auto', halign: 'left' },
      3: { cellWidth: 18 },
      4: { cellWidth: 18 },
      5: { cellWidth: 20 },
      6: { cellWidth: 20 },
      7: { cellWidth: 22 },
      8: { cellWidth: 18 },
    },
  });

  ruangTandaTangan(doc, (doc.lastAutoTable?.finalY ?? y), {
    jabatan: 'Mengetahui cek dokumen oleh\nDosen Pembimbing Lapangan,',
    nama: APP.dpl,
  }, {
    jabatan: 'Disusun oleh,\nSekretaris KKM,',
    nama: APP.sekretarisNama,
  });

  nomorHalaman(doc);
  doc.save(`ChecklistTagihan-${capWaktu()}.pdf`);
}

/* =====================================================================
   9. LOGBOOK SELURUH ANGGOTA / PER ANGGOTA (admin)
   ===================================================================== */
export async function unduhLogbookGabungan({ anggota, entri }) {
  const { jsPDF, autoTable } = await muatPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 13;

  const y = kop(doc, {
    judul: 'LOGBOOK HARIAN SELURUH ANGGOTA',
    sub: `${APP.kelompok} - ${APP.desa}`,
    sub2: `Periode ${tanggalPendek(APP.periodeMulai)} s.d. ${tanggalPendek(APP.periodeSelesai)}`,
    margin,
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 22 },
    head: [['No', 'Hari/Tanggal', 'Nama', 'Kegiatan', 'Hasil', 'Tindak Lanjut']],
    body: entri.length
      ? entri.map((e, i) => [
          String(i + 1),
          `${namaHariSingkat(e.tanggal)}, ${tanggalPendek(e.tanggal)}`,
          e.nama,
          e.kegiatan,
          e.hasil || '-',
          e.tindak_lanjut || '-',
        ])
      : [['', '', '', 'Belum ada entri', '', '']],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 1.5, valign: 'top', overflow: 'linebreak', lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center', fontSize: 7.5 },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 26 },
      2: { cellWidth: 34 },
      3: { cellWidth: 'auto' },
      4: { cellWidth: 38 },
      5: { cellWidth: 32 },
    },
  });

  ruangTandaTangan(doc, (doc.lastAutoTable?.finalY ?? y), {
    jabatan: 'Mengetahui,\nDosen Pembimbing Lapangan,',
    nama: APP.dpl,
  }, {
    jabatan: 'Sekretaris KKM,',
    nama: APP.sekretarisNama,
  });

  nomorHalaman(doc);
  doc.save(`LogbookSemuaAnggota-${capWaktu()}.pdf`);
}

export async function unduhLogSheet(profil, entri) {
  const { jsPDF, autoTable } = await muatPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 15;
  const lebar = doc.internal.pageSize.getWidth();

  let y = kop(doc, {
    judul: 'LOG SHEET KKM (LAPORAN KEGIATAN HARIAN)',
    sub: 'JURNAL HARIAN',
    sub2: `KKM Mandiri Integrasi - UIN Maulana Malik Ibrahim Malang - ${APP.semester}`,
    margin,
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 1.2 },
    columnStyles: {
      0: { cellWidth: 38, fontStyle: 'bold' },
      1: { cellWidth: 3 },
      2: { cellWidth: 'auto' },
    },
    body: [
      ['Nama Mahasiswa', ':', profil.full_name],
      ['NIM', ':', profil.nim],
      ['Jurusan/Fakultas', ':', profil.prodi || '-'],
      ['Lokasi KKM', ':', APP.desa],
    ],
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 6;

  const perHari = new Map();
  for (const e of entri) {
    if (!perHari.has(e.tanggal)) perHari.set(e.tanggal, []);
    perHari.get(e.tanggal).push(e);
  }
  const tanggalUrut = [...perHari.keys()].sort();

  const gabung = (daftar) => {
    const isi = daftar.filter((t) => t && String(t).trim()).map((t) => String(t).trim());
    if (isi.length <= 1) return isi[0] || '-';
    return isi.map((t, i) => `${i + 1}) ${t}`).join('\n');
  };

  const body = tanggalUrut.map((tgl, i) => {
    const daftar = perHari.get(tgl);
    return [
      String(i + 1),
      `${namaHariSingkat(tgl)}, ${tanggalPendek(tgl)}`,
      gabung(daftar.map((e) => e.kegiatan)),
      gabung(daftar.map((e) => e.hasil)),
      gabung(daftar.map((e) => e.tindak_lanjut)),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 28 },
    head: [['No', 'Hari/Tanggal', 'Kegiatan', 'Hasil', 'Tindak Lanjut']],
    body: body.length ? body : [['', '', 'Belum ada entri', '', '']],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, valign: 'top', overflow: 'linebreak', lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center', fontSize: 8.5 },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 30 },
      2: { cellWidth: 52 },
      3: { cellWidth: 42 },
      4: { cellWidth: 42 },
    },
  });

  ruangTandaTangan(doc, (doc.lastAutoTable?.finalY ?? y), null, {
    jabatan: 'Mengetahui,\nDosen Pembimbing Lapangan,',
    nama: APP.dpl,
  });
  nomorHalaman(doc);

  doc.save(`LogSheet-${profil.nim}-${capWaktu()}.pdf`);
}

/* =====================================================================
   2. PRESENSI PRIBADI
   ===================================================================== */
export async function unduhPresensiPribadi(profil, baris, ringkasan) {
  const { jsPDF, autoTable } = await muatPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 15;

  let y = kop(doc, {
    judul: 'REKAP PRESENSI PRIBADI',
    sub: `${APP.kelompok} - ${APP.desa}`,
    sub2: `Periode ${tanggalPendek(APP.periodeMulai)} s.d. ${tanggalPendek(APP.periodeSelesai)}`,
    margin,
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 1.1 },
    columnStyles: { 0: { cellWidth: 34, fontStyle: 'bold' }, 1: { cellWidth: 3 }, 2: { cellWidth: 'auto' } },
    body: [
      ['Nama', ':', profil.full_name],
      ['NIM', ':', profil.nim],
      ['Divisi / Proker', ':', `${profil.divisi || '-'} / ${profil.proker || '-'}`],
    ],
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 5;

  const body = baris.map((r, i) => [
    String(i + 1),
    tanggalPendek(r.tanggal),
    namaHariSingkat(r.tanggal),
    r.status ? r.status : 'Belum',
    r.catatan || '-',
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 28 },
    head: [['No', 'Tanggal', 'Hari', 'Status', 'Catatan']],
    body: body.length ? body : [['', '', '', '', 'Belum ada data']],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 30 },
      2: { cellWidth: 22 },
      3: { cellWidth: 18, halign: 'center' },
      4: { cellWidth: 'auto' },
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 8;

  doc.setFontSize(9);
  doc.setTextColor(0);
  doc.text(
    `H: ${ringkasan.H}   I: ${ringkasan.I}   S: ${ringkasan.S}   A: ${ringkasan.A}   ` +
    `Belum: ${ringkasan.belum}   Kehadiran: ${ringkasan.persen}%`,
    margin, y,
  );

  nomorHalaman(doc);
  doc.save(`Presensi-${profil.nim}-${capWaktu()}.pdf`);
}

/* =====================================================================
   3. PRESENSI MINGGUAN (matriks, landscape)
   ===================================================================== */
export async function unduhPresensiMingguan({ anggota, hari, data, minggu, awal, akhir, filterLabel }) {
  const { jsPDF, autoTable } = await muatPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const margin = 10;

  let y = kop(doc, {
    judul: 'DAFTAR HADIR (PRESENSI) PESERTA KKM MANDIRI INTEGRASI',
    sub: `${APP.kampus} - ${APP.desa}`,
    sub2: `Minggu ke-${minggu} (${tanggalPanjang(awal)} s.d. ${tanggalPanjang(akhir)})` +
      (filterLabel ? `  -  ${filterLabel}` : ''),
    margin,
  });

  const head = [['No', 'Nama', 'NIM', ...hari.map((t) => `${namaHariSingkat(t)}\n${angkaTanggal(t)}`)]];
  const body = anggota.map((a, i) => [
    String(i + 1),
    a.full_name,
    a.nim,
    ...hari.map((t) => {
      const r = data.get(`${a.id}|${t}`);
      return r ? r.status : '';
    }),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 20 },
    head,
    body,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.6, halign: 'center', lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center', fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 66, halign: 'left' },
      2: { cellWidth: 28, halign: 'left' },
    },
    didParseCell: (dataCell) => {
      if (dataCell.section !== 'body' || dataCell.column.index < 3) return;
      const v = dataCell.cell.raw;
      if (v === 'A') dataCell.cell.styles.textColor = [163, 35, 27];
      else if (v === 'I' || v === 'S') dataCell.cell.styles.textColor = [122, 82, 0];
      else if (v === 'H') dataCell.cell.styles.textColor = [27, 107, 75];
      dataCell.cell.styles.fontStyle = 'bold';
    },
  });

  const akhirTabel = doc.lastAutoTable?.finalY ?? y;
  doc.setFontSize(8);
  doc.setTextColor(...ABU);
  doc.text('Keterangan: H = Hadir, I = Izin, S = Sakit, A = Alpa. Sel kosong = belum mengisi.',
    margin, Math.min(akhirTabel + 5, doc.internal.pageSize.getHeight() - 18));

  ruangTandaTangan(doc, akhirTabel + 4, {
    jabatan: 'Mengetahui,\nKetua KKM',
    nama: APP.ketuaNama,
  }, {
    jabatan: 'Sekretaris,',
    nama: APP.sekretarisNama,
  });

  nomorHalaman(doc);
  doc.save(`Presensi-Minggu${minggu}-${capWaktu()}.pdf`);
}

/* =====================================================================
   4. REKAP PERIODE (landscape)
   ===================================================================== */
export async function unduhRekapPeriode({ anggota, ringkasan, filterLabel, hariBerjalan }) {
  const { jsPDF, autoTable } = await muatPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const margin = 10;

  const y = kop(doc, {
    judul: 'REKAP PRESENSI PERIODE KKM',
    sub: `${APP.kampus} - ${APP.desa}`,
    sub2: `Periode ${tanggalPendek(APP.periodeMulai)} s.d. ${tanggalPendek(APP.periodeSelesai)}` +
      `  -  ${hariBerjalan} hari berjalan` + (filterLabel ? `  -  ${filterLabel}` : ''),
    margin,
  });

  const body = anggota.map((a, i) => {
    const r = ringkasan.get(a.id) || { H: 0, I: 0, S: 0, A: 0, belum: 0, persen: 0 };
    return [
      String(i + 1), a.full_name, a.nim, a.divisi || '-', a.proker || '-',
      String(r.H), String(r.I), String(r.S), String(r.A), String(r.belum), `${r.persen}%`,
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 20 },
    head: [['No', 'Nama', 'NIM', 'Divisi', 'Proker', 'H', 'I', 'S', 'A', 'Belum', '%']],
    body,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.6, lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 62 },
      2: { cellWidth: 28 },
      3: { cellWidth: 24 },
      4: { cellWidth: 48 },
      5: { cellWidth: 10, halign: 'center' },
      6: { cellWidth: 10, halign: 'center' },
      7: { cellWidth: 10, halign: 'center' },
      8: { cellWidth: 10, halign: 'center' },
      9: { cellWidth: 14, halign: 'center' },
      10: { cellWidth: 14, halign: 'center' },
    },
  });

  const akhirTabel = doc.lastAutoTable?.finalY ?? y;
  doc.setFontSize(8);
  doc.setTextColor(...ABU);
  doc.text(
    'Persentase dihitung dari jumlah Hadir dibagi hari berjalan. Angka dapat berubah setelah DPL menetapkan rumus final.',
    margin, Math.min(akhirTabel + 5, doc.internal.pageSize.getHeight() - 18),
  );

  ruangTandaTangan(doc, akhirTabel + 4, {
    jabatan: 'Mengetahui,\nKetua KKM',
    nama: APP.ketuaNama,
  }, {
    jabatan: 'Sekretaris,',
    nama: APP.sekretarisNama,
  });

  nomorHalaman(doc);
  doc.save(`RekapPresensi-${capWaktu()}.pdf`);
}

/* =====================================================================
   5. EXCEL
   ===================================================================== */
function lebarkan(ws, daftar) {
  ws['!cols'] = daftar.map((w) => ({ wch: w }));
}

export async function unduhRekapExcel({ anggota, ringkasan, attendance, filterLabel }) {
  const XLSX = await muatXlsx();
  const wb = XLSX.utils.book_new();
  const nama = new Map(anggota.map((a) => [a.id, a]));

  const rekap = [['No', 'Nama', 'NIM', 'Divisi', 'Proker', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Belum', '% Hadir']];
  anggota.forEach((a, i) => {
    const r = ringkasan.get(a.id) || {};
    rekap.push([i + 1, a.full_name, a.nim, a.divisi || '', a.proker || '',
      r.H || 0, r.I || 0, r.S || 0, r.A || 0, r.belum || 0, `${r.persen || 0}%`]);
  });
  const ws1 = XLSX.utils.aoa_to_sheet(rekap);
  lebarkan(ws1, [5, 34, 15, 12, 26, 8, 8, 8, 8, 8, 10]);
  XLSX.utils.book_append_sheet(wb, ws1, 'Rekap');

  const detail = [['Tanggal', 'Hari', 'Nama', 'NIM', 'Divisi', 'Proker', 'Status', 'Catatan']];
  for (const r of attendance) {
    const a = nama.get(r.user_id) || {};
    detail.push([r.tanggal, namaHariSingkat(r.tanggal), a.full_name || '', a.nim || '',
      a.divisi || '', a.proker || '', r.status, r.catatan || '']);
  }
  const ws2 = XLSX.utils.aoa_to_sheet(detail);
  lebarkan(ws2, [12, 8, 34, 15, 12, 26, 8, 40]);
  XLSX.utils.book_append_sheet(wb, ws2, 'Detail Harian');

  XLSX.writeFile(wb, `RekapPresensi-${capWaktu()}.xlsx`);
}

export async function unduhBackupExcel({ anggota, attendance, logbook, pbNotes, pbRangkuman, tagihan, peserta }) {
  const XLSX = await muatXlsx();
  const wb = XLSX.utils.book_new();
  const nama = new Map(anggota.map((a) => [a.id, a]));

  const aAnggota = [['Nama', 'NIM', 'Email', 'Prodi', 'Divisi', 'Proker', 'Peran', 'Status', 'Terdaftar']];
  anggota.forEach((a) => aAnggota.push([a.full_name, a.nim, a.email, a.prodi || '', a.divisi || '',
    a.proker || '', a.role, a.status, a.created_at || '']));
  const wsA = XLSX.utils.aoa_to_sheet(aAnggota);
  lebarkan(wsA, [34, 15, 40, 22, 12, 26, 10, 10, 22]);
  XLSX.utils.book_append_sheet(wb, wsA, 'Anggota');

  const aPresensi = [['Tanggal', 'Nama', 'NIM', 'Status', 'Catatan', 'Diperbarui']];
  for (const r of attendance) {
    const a = nama.get(r.user_id) || {};
    aPresensi.push([r.tanggal, a.full_name || '', a.nim || '', r.status, r.catatan || '', r.updated_at || '']);
  }
  const wsP = XLSX.utils.aoa_to_sheet(aPresensi);
  lebarkan(wsP, [12, 34, 15, 8, 40, 22]);
  XLSX.utils.book_append_sheet(wb, wsP, 'Presensi');

  const aLog = [['Tanggal', 'Nama', 'NIM', 'Kegiatan', 'Hasil', 'Tindak Lanjut', 'Terkunci']];
  for (const r of logbook) {
    const a = nama.get(r.user_id) || {};
    aLog.push([r.tanggal, a.full_name || '', a.nim || '', r.kegiatan, r.hasil || '', r.tindak_lanjut || '',
      r.terkunci ? 'ya' : 'tidak']);
  }
  const wsL = XLSX.utils.aoa_to_sheet(aLog);
  lebarkan(wsL, [12, 34, 15, 50, 40, 40, 10]);
  XLSX.utils.book_append_sheet(wb, wsL, 'Logbook');

  const aPb = [['Tanggal', 'Proker', 'Penulis', 'Judul Sementara', 'Temuan', 'Sumber', 'Bukti']];
  for (const r of pbNotes) {
    aPb.push([r.tanggal, r.proker, r.author_name, r.judul_sementara || '', r.temuan, r.sumber || '', r.bukti || '']);
  }
  const wsPb = XLSX.utils.aoa_to_sheet(aPb);
  lebarkan(wsPb, [12, 26, 34, 30, 60, 34, 34]);
  XLSX.utils.book_append_sheet(wb, wsPb, 'Policy Brief');

  const aRangkuman = [['Proker', 'Masalah', 'Solusi', 'Pihak Dituju', 'Diperbarui']];
  for (const r of pbRangkuman) {
    aRangkuman.push([r.proker, r.masalah || '', r.solusi || '', r.pihak_dituju || '', r.updated_at || '']);
  }
  const wsR = XLSX.utils.aoa_to_sheet(aRangkuman);
  lebarkan(wsR, [26, 60, 60, 30, 22]);
  XLSX.utils.book_append_sheet(wb, wsR, 'Rangkuman PB');

  const aTagihan = [['Jenis', 'Cakupan', 'Proker', 'Nama', 'Sudah', 'Tanggal Serah', 'Keterangan']];
  for (const r of tagihan) {
    const a = r.user_id ? nama.get(r.user_id) : null;
    aTagihan.push([r.jenis, r.cakupan, r.proker || '', a?.full_name || '', r.sudah ? 'ya' : 'tidak',
      r.tanggal_serah || '', r.keterangan || '']);
  }
  const wsT = XLSX.utils.aoa_to_sheet(aTagihan);
  lebarkan(wsT, [18, 10, 26, 34, 8, 14, 40]);
  XLSX.utils.book_append_sheet(wb, wsT, 'Checklist');

  const aPeserta = [['NIM', 'Nama', 'Prodi', 'Divisi', 'Proker', 'Sudah Daftar']];
  for (const r of peserta) {
    aPeserta.push([r.nim, r.nama, r.prodi, r.divisi, r.proker, r.sudah_daftar ? 'ya' : 'belum']);
  }
  const wsPe = XLSX.utils.aoa_to_sheet(aPeserta);
  lebarkan(wsPe, [15, 34, 22, 12, 26, 12]);
  XLSX.utils.book_append_sheet(wb, wsPe, 'Daftar Peserta');

  XLSX.writeFile(wb, `Backup-KKM-${capWaktu()}.xlsx`);
}

/* =====================================================================
   6. DAFTAR ANGGOTA (PDF)
   ===================================================================== */
export async function unduhDaftarAnggota(anggota) {
  const { jsPDF, autoTable } = await muatPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 14;

  const y = kop(doc, {
    judul: 'DAFTAR ANGGOTA KKM MANDIRI INTEGRASI',
    sub: `${APP.kampus} - ${APP.desa}`,
    sub2: `Periode ${tanggalPendek(APP.periodeMulai)} s.d. ${tanggalPendek(APP.periodeSelesai)}`,
    margin,
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 24 },
    head: [['No', 'Nama', 'NIM', 'Prodi', 'Divisi', 'Proker', 'Status']],
    body: anggota.map((a, i) => [String(i + 1), a.full_name, a.nim, a.prodi || '-',
      a.divisi || '-', a.proker || '-', a.status]),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.6, lineColor: [190, 200, 200] },
    headStyles: { fillColor: NAVY, textColor: 255, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 52 },
      2: { cellWidth: 25 },
      3: { cellWidth: 30 },
      4: { cellWidth: 20 },
      5: { cellWidth: 33 },
      6: { cellWidth: 15, halign: 'center' },
    },
  });

  nomorHalaman(doc);
  doc.save(`DaftarAnggota-${capWaktu()}.pdf`);
}
