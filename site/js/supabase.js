/* Koneksi Supabase.
   Versi pustaka dikunci agar hasilnya tidak berubah tiba-tiba. */
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const isConfigured =
  Boolean(SUPABASE_URL) && Boolean(SUPABASE_ANON_KEY) &&
  SUPABASE_URL.startsWith('https://');

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'kkm-auth',
      },
    })
  : null;

/** Pesan jelas bila config.js belum diisi. */
export const PESAN_CONFIG =
  'Aplikasi belum terhubung ke database. Isi SUPABASE_URL dan ' +
  'SUPABASE_ANON_KEY pada file site/js/config.js.';
