import * as Crypto from 'expo-crypto';

const ITERAZIONI = 1000;

export function normalizzaUsername(u: string): string {
  return u.trim().toLowerCase();
}

export function generaSalt(): string {
  return Array.from(Crypto.getRandomBytes(16))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Hash della password: SHA-256 iterato con salt casuale per utente.
 * La password in chiaro non viene mai salvata.
 */
export async function hashPassword(password: string, salt: string): Promise<string> {
  let h = `${salt}:${password}`;
  for (let i = 0; i < ITERAZIONI; i++) {
    h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}${h}`);
  }
  return h;
}

export function confrontoSicuro(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function validaCredenziali(username: string, password: string): string | null {
  const u = normalizzaUsername(username);
  if (u.length < 3) return 'Il nome utente deve avere almeno 3 caratteri.';
  if (!/^[a-z0-9._-]+$/.test(u)) return 'Il nome utente può contenere solo lettere, numeri, punto, trattino e underscore.';
  if (password.length < 8) return 'La password deve avere almeno 8 caratteri.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'La password deve contenere lettere e numeri.';
  return null;
}
