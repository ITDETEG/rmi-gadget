export type Valuta = 'USD' | 'EUR';

export function formatMoney(value: number, valuta: Valuta = 'USD'): string {
  const v = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: valuta }).format(v);
  } catch {
    const sign = v < 0 ? '-' : '';
    const symbol = valuta === 'EUR' ? '€' : '$';
    return `${sign}${symbol} ${Math.abs(v).toFixed(2).replace('.', ',')}`;
  }
}

export function formatInt(value: number): string {
  try {
    return new Intl.NumberFormat('it-IT').format(value);
  } catch {
    return String(value);
  }
}

/** Data odierna in formato ISO locale (YYYY-MM-DD). */
export function today(): string {
  return toIsoDate(new Date(Date.now())); // Date.now() è corretto per l'orologio sfasato (data/orologio.ts)
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromIsoDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** YYYY-MM-DD → GG/MM/AAAA */
export function formatDate(s: string): string {
  if (!s) return '';
  const [y, m, d] = s.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** Converte un testo con virgola o punto in numero (es. "12,50" → 12.5). */
export function parseNumber(text: string): number {
  const cleaned = text.replace(/\s/g, '').replace(',', '.');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export function numberToInput(n: number): string {
  if (!Number.isFinite(n) || n === 0) return '';
  return String(n).replace('.', ',');
}
