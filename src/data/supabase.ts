import 'react-native-url-polyfill/auto';
// Deve essere caricato prima del client Supabase: corregge Date.now() se l'orologio è sbagliato.
import { sincronizzaOrologio } from './orologio';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

/**
 * Connessione al database Supabase.
 * URL e chiave pubblica arrivano dalle variabili EXPO_PUBLIC_* (file .env o GitHub Actions):
 * la chiave "publishable" è pensata per stare nell'app; i dati sono protetti dalle regole RLS.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
export const configurato = !!SUPABASE_URL && !!SUPABASE_KEY;

export type Backend = SupabaseClient;

/** Si risolve quando lo scarto dell'orologio è stato misurato (o la misura è fallita). */
export const orologioPronto: Promise<number> = configurato
  ? sincronizzaOrologio(SUPABASE_URL, SUPABASE_KEY)
  : Promise.resolve(0);

if (configurato) {
  void orologioPronto.then(() => supabase.auth.startAutoRefresh());
}

export const supabase: Backend = createClient(
  SUPABASE_URL || 'https://configurazione-mancante.supabase.co',
  SUPABASE_KEY || 'chiave-mancante',
  {
    auth: {
      // Su web la sessione resta nel browser (localStorage); su iPhone/Android in AsyncStorage.
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      // Il rinnovo automatico parte solo dopo aver misurato l'orologio (vedi sotto).
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  },
);

/** Indirizzo della web app, usato nei link delle email di conferma e recupero password. */
export function indirizzoApp(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');
    return `${window.location.origin}${base}/`;
  }
  return process.env.EXPO_PUBLIC_SITE_URL ?? '';
}
