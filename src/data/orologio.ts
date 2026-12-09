/**
 * Compensazione dell'orologio del dispositivo.
 *
 * Supabase decide se la sessione è scaduta confrontando la scadenza con Date.now().
 * Se l'orologio del computer è avanti di oltre un'ora, la sessione appare subito scaduta:
 * il client la rinnova di continuo, Supabase blocca i rinnovi (429) e l'utente viene disconnesso.
 *
 * Qui misuriamo lo scarto con l'ora del server e correggiamo Date.now(), così l'app funziona
 * anche con l'orologio sbagliato. Lo scarto viene ricordato (su web) per correggere subito
 * anche la sessione salvata al prossimo avvio, prima che Supabase la controlli.
 */
import { Platform } from 'react-native';

const CHIAVE = 'gadget-rmi:scarto-orologio';
const SOGLIA_MS = 60_000; // sotto un minuto non correggiamo nulla

const nowOriginale = Date.now.bind(Date);
let scarto = 0;

function leggiScartoSalvato(): number {
  if (Platform.OS !== 'web') return 0;
  try {
    const v = Number(globalThis.localStorage?.getItem(CHIAVE) ?? 0);
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

function salvaScarto(v: number) {
  if (Platform.OS !== 'web') return;
  try {
    if (v) globalThis.localStorage?.setItem(CHIAVE, String(v));
    else globalThis.localStorage?.removeItem(CHIAVE);
  } catch {
    // storage non disponibile: pazienza, verrà rimisurato
  }
}

scarto = leggiScartoSalvato();
Date.now = () => nowOriginale() + scarto;

/** Scarto attuale in millisecondi (positivo = l'orologio del dispositivo è indietro). */
export function scartoOrologio(): number {
  return scarto;
}

/**
 * Misura lo scarto chiamando la funzione pubblica ora_server() senza passare dal client Supabase
 * (che potrebbe già tentare rinnovi di sessione con l'orologio sbagliato).
 */
export async function sincronizzaOrologio(url: string, chiave: string): Promise<number> {
  try {
    const t0 = nowOriginale();
    const res = await fetch(`${url}/rest/v1/rpc/ora_server`, {
      method: 'POST',
      headers: { apikey: chiave, 'Content-Type': 'application/json' },
      body: '{}',
    });
    const t1 = nowOriginale();
    if (!res.ok) return scarto;
    const server = Number(await res.json());
    if (!Number.isFinite(server)) return scarto;
    const misurato = server - (t0 + t1) / 2;
    scarto = Math.abs(misurato) > SOGLIA_MS ? Math.round(misurato) : 0;
    salvaScarto(scarto);
  } catch {
    // rete assente: si tiene lo scarto precedente
  }
  return scarto;
}
