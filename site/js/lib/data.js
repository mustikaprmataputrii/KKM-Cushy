/* Pengambilan data dengan pagination (batas bawaan Supabase 1.000 baris). */
import { supabase } from '../supabase.js';

/**
 * Ambil seluruh baris sebuah tabel, melewati batas 1.000 baris per permintaan.
 * @param {string} tabel
 * @param {string} kolom
 * @param {(q:any)=>any} atur  penambah filter/urutan
 */
export async function ambilSemua(tabel, kolom, atur = (q) => q, ukuran = 1000) {
  const hasil = [];
  let dari = 0;

  for (;;) {
    let q = supabase.from(tabel).select(kolom).range(dari, dari + ukuran - 1);
    q = atur(q);
    const { data, error } = await q;
    if (error) throw error;

    hasil.push(...(data || []));
    if (!data || data.length < ukuran) break;

    dari += ukuran;
    if (dari >= 50000) break;      // pengaman
  }
  return hasil;
}
