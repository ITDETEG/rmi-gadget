/**
 * Accesso ai dati su Supabase. Le operazioni che toccano la giacenza passano da funzioni SQL
 * (supabase/migrations/0001_gadget_rmi.sql) che controllano permessi e scorte sul server.
 * Ogni funzione riceve il client come primo argomento, così le schermate restano indipendenti
 * dal backend.
 */
import type {
  Gadget,
  GadgetConScorta,
  MovimentoEsteso,
  Periodo,
  PrestitoAperto,
  RichiestaEstesa,
  Spesa,
  Statistiche,
  StatoRichiesta,
  TipoMovimento,
} from '@/lib/types';
import type { Backend } from './supabase';

/* ------------------------------------------------------------------ */
/* Tipi di movimento ed errori                                         */
/* ------------------------------------------------------------------ */

export const TIPI_MOVIMENTO: Record<
  TipoMovimento,
  { label: string; breve: string; segno: 1 | -1 | 0; descrizione: string }
> = {
  carico: {
    label: 'Carico / Rifornimento',
    breve: 'Carico',
    segno: 1,
    descrizione: 'Nuovi pezzi realizzati o acquistati. Il costo entra nelle spese di realizzazione.',
  },
  vendita: { label: 'Vendita', breve: 'Vendita', segno: -1, descrizione: 'Pezzi ceduti a pagamento. Genera ricavo.' },
  prestito: {
    label: 'Prestito',
    breve: 'Prestito',
    segno: -1,
    descrizione: 'Pezzi dati temporaneamente: restano da restituire finché non registri il reso.',
  },
  reso: { label: 'Reso prestito', breve: 'Reso', segno: 1, descrizione: 'Pezzi prestati che rientrano in magazzino.' },
  omaggio: {
    label: 'Omaggio / Regalo',
    breve: 'Omaggio',
    segno: -1,
    descrizione: 'Pezzi regalati (delegazioni, cerimonie, visite).',
  },
  rettifica: {
    label: 'Rettifica inventario',
    breve: 'Rettifica',
    segno: 0,
    descrizione: 'Correzione dopo una conta fisica (pezzi persi, danneggiati o ritrovati).',
  },
};

export class ErroreValidazione extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErroreValidazione';
  }
}

export function isErroreValidazione(e: unknown): e is ErroreValidazione {
  return e instanceof Error && e.name === 'ErroreValidazione';
}

/** Trasforma gli errori di Supabase in messaggi leggibili. */
function controlla<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    const { message, code } = res.error;
    if (code === '42501' || /permission denied|riservata/i.test(message))
      throw new ErroreValidazione('Operazione riservata agli amministratori: accedi di nuovo.');
    if (code === 'P0001' || code === '23514') throw new ErroreValidazione(message);
    if (/Failed to fetch|Network request failed|NetworkError/i.test(message))
      throw new ErroreValidazione('Connessione assente: controlla la rete e riprova.');
    throw new Error(message);
  }
  return res.data;
}

const n = (v: unknown) => Number(v ?? 0);
const b = (v: unknown) => (v ? 1 : 0);

function mapGadget<T extends Record<string, unknown>>(r: T) {
  return {
    ...r,
    costo_unitario: n(r.costo_unitario),
    prezzo_vendita: n(r.prezzo_vendita),
    soglia_minima: n(r.soglia_minima),
    visibile_catalogo: b(r.visibile_catalogo),
    archiviato: b(r.archiviato),
    foto: (r.foto as string) ?? '',
    foto_extra: Array.isArray(r.foto_extra) ? (r.foto_extra as string[]) : [],
    giacenza: n(r.giacenza),
    in_prestito: n(r.in_prestito),
  } as unknown as GadgetConScorta;
}

function mapMovimento<T extends Record<string, unknown>>(r: T) {
  return {
    ...r,
    quantita: n(r.quantita),
    delta: n(r.delta),
    prezzo_unitario: n(r.prezzo_unitario),
    costo_unitario: n(r.costo_unitario),
  } as unknown as MovimentoEsteso;
}

/* ------------------------------------------------------------------ */
/* Gadget                                                              */
/* ------------------------------------------------------------------ */

export async function listGadget(
  db: Backend,
  opts: { includiArchiviati?: boolean } = {},
): Promise<GadgetConScorta[]> {
  let q = db.from('gadget_scorte').select('*').order('nome');
  if (!opts.includiArchiviati) q = q.eq('archiviato', false);
  return (controlla(await q) ?? []).map(mapGadget);
}

export async function getGadget(db: Backend, id: number): Promise<GadgetConScorta | null> {
  const r = controlla(await db.from('gadget_scorte').select('*').eq('id', id).maybeSingle());
  return r ? mapGadget(r) : null;
}

export async function listScorteBasse(db: Backend): Promise<GadgetConScorta[]> {
  return (await listGadget(db)).filter((g) => g.giacenza <= g.soglia_minima);
}

export type GadgetInput = Pick<
  Gadget,
  | 'nome'
  | 'descrizione'
  | 'categoria'
  | 'codice'
  | 'costo_unitario'
  | 'prezzo_vendita'
  | 'soglia_minima'
  | 'visibile_catalogo'
  | 'foto'
  | 'foto_extra'
>;

function validaGadget(g: GadgetInput) {
  if (!g.nome.trim()) throw new ErroreValidazione('Il nome del gadget è obbligatorio.');
  if (!(g.costo_unitario >= 0)) throw new ErroreValidazione('Il costo di realizzazione non è valido.');
  if (!(g.prezzo_vendita >= 0)) throw new ErroreValidazione('Il prezzo di vendita non è valido.');
  if (!Number.isInteger(g.soglia_minima) || g.soglia_minima < 0)
    throw new ErroreValidazione('La soglia minima deve essere un numero intero ≥ 0.');
}

/** Carica una foto (data URI JPEG) su Supabase Storage e restituisce l'indirizzo pubblico. */
async function caricaFoto(db: Backend, gadgetId: number, dataUri: string): Promise<string> {
  const base64 = dataUri.slice(dataUri.indexOf(',') + 1);
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const percorso = `gadget-${gadgetId}-${Date.now()}.jpg`;
  controlla(await db.storage.from('foto').upload(percorso, bytes.buffer, { contentType: 'image/jpeg', upsert: false }));
  return db.storage.from('foto').getPublicUrl(percorso).data.publicUrl;
}

async function eliminaFotoVecchia(db: Backend, url: string) {
  const marker = '/storage/v1/object/public/foto/';
  const i = url.indexOf(marker);
  if (i < 0) return;
  await db.storage.from('foto').remove([decodeURIComponent(url.slice(i + marker.length))]);
}

/**
 * Salva l'elenco di foto: carica quelle nuove (data URI), tiene quelle già online (URL)
 * ed elimina dallo storage quelle tolte. Restituisce copertina e foto aggiuntive.
 */
async function salvaFoto(
  db: Backend,
  gadgetId: number,
  elenco: string[],
  precedenti: string[],
): Promise<{ foto: string; foto_extra: string[] }> {
  const finali: string[] = [];
  for (const f of elenco.filter(Boolean)) finali.push(f.startsWith('data:') ? await caricaFoto(db, gadgetId, f) : f);
  for (const vecchia of precedenti.filter(Boolean))
    if (!finali.includes(vecchia)) await eliminaFotoVecchia(db, vecchia).catch(() => {});
  return { foto: finali[0] ?? '', foto_extra: finali.slice(1) };
}

export async function createGadget(
  db: Backend,
  g: GadgetInput,
  quantitaIniziale: number,
  data: string,
): Promise<number> {
  validaGadget(g);
  if (!Number.isInteger(quantitaIniziale) || quantitaIniziale < 0)
    throw new ErroreValidazione('La quantità iniziale deve essere un numero intero ≥ 0.');
  const { foto, foto_extra, ...resto } = g;
  const id = Number(
    controlla(
      await db.rpc('crea_gadget', {
        p: { ...resto, visibile_catalogo: !!g.visibile_catalogo },
        p_quantita_iniziale: quantitaIniziale,
        p_data: data,
      }),
    ),
  );
  const elenco = [foto, ...foto_extra].filter(Boolean);
  if (elenco.length) controlla(await db.from('gadget').update(await salvaFoto(db, id, elenco, [])).eq('id', id));
  return id;
}

export async function updateGadget(db: Backend, id: number, g: GadgetInput): Promise<void> {
  validaGadget(g);
  const prima = await getGadget(db, id);
  const foto = await salvaFoto(
    db,
    id,
    [g.foto, ...g.foto_extra],
    prima ? [prima.foto, ...prima.foto_extra] : [],
  );
  controlla(
    await db
      .from('gadget')
      .update({
        nome: g.nome.trim(),
        descrizione: g.descrizione.trim(),
        categoria: g.categoria.trim(),
        codice: g.codice.trim(),
        costo_unitario: g.costo_unitario,
        prezzo_vendita: g.prezzo_vendita,
        soglia_minima: g.soglia_minima,
        visibile_catalogo: !!g.visibile_catalogo,
        ...foto,
      })
      .eq('id', id),
  );
}

export async function setArchiviato(db: Backend, id: number, archiviato: boolean): Promise<void> {
  controlla(await db.from('gadget').update({ archiviato }).eq('id', id));
}

export async function listCategorie(db: Backend): Promise<string[]> {
  const rows = controlla(await db.from('gadget').select('categoria').neq('categoria', '')) ?? [];
  return [...new Set(rows.map((r: { categoria: string }) => r.categoria))].sort((a, b) =>
    a.localeCompare(b, 'it', { sensitivity: 'base' }),
  );
}

/* ------------------------------------------------------------------ */
/* Movimenti                                                           */
/* ------------------------------------------------------------------ */

export interface MovimentoInput {
  gadget_id: number;
  tipo: TipoMovimento;
  /** Per la rettifica: quantità con segno. Per gli altri tipi: > 0. */
  quantita: number;
  prezzo_unitario?: number;
  costo_unitario?: number;
  destinatario?: string;
  note?: string;
  data: string;
  prestito_id?: number | null;
}

export interface EsitoMovimento {
  id: number;
  giacenzaPrima: number;
  giacenzaDopo: number;
  scortaBassa: boolean;
  gadget: { nome: string; soglia_minima: number };
}

function mapEsito(r: Record<string, unknown>): EsitoMovimento {
  return {
    id: n(r.id),
    giacenzaPrima: n(r.giacenzaPrima),
    giacenzaDopo: n(r.giacenzaDopo),
    scortaBassa: !!r.scortaBassa,
    gadget: { nome: String(r.nome ?? ''), soglia_minima: n(r.sogliaMinima) },
  };
}

export async function addMovimento(db: Backend, m: MovimentoInput): Promise<EsitoMovimento> {
  if (!Number.isInteger(m.quantita) || (m.tipo !== 'rettifica' && m.quantita <= 0) || m.quantita === 0)
    throw new ErroreValidazione('La quantità deve essere un numero intero maggiore di zero.');
  const r = controlla(
    await db.rpc('registra_movimento', {
      p_gadget_id: m.gadget_id,
      p_tipo: m.tipo,
      p_quantita: m.quantita,
      p_prezzo: m.prezzo_unitario ?? null,
      p_costo: m.costo_unitario ?? null,
      p_destinatario: m.destinatario ?? '',
      p_note: m.note ?? '',
      p_data: m.data,
      p_prestito_id: m.prestito_id ?? null,
    }),
  );
  return mapEsito(r as Record<string, unknown>);
}

export async function deleteMovimento(db: Backend, id: number): Promise<void> {
  controlla(await db.rpc('elimina_movimento', { p_id: id }));
}

export interface FiltroMovimenti {
  tipo?: TipoMovimento;
  gadgetId?: number;
  testo?: string;
  periodo?: Periodo;
  limite?: number;
}

export async function listMovimenti(db: Backend, f: FiltroMovimenti = {}): Promise<MovimentoEsteso[]> {
  let q = db.from('movimenti_estesi').select('*');
  if (f.tipo) q = q.eq('tipo', f.tipo);
  if (f.gadgetId) q = q.eq('gadget_id', f.gadgetId);
  if (f.periodo?.da) q = q.gte('data', f.periodo.da);
  if (f.periodo?.a) q = q.lte('data', f.periodo.a);
  const t = f.testo?.trim().replace(/[%,()*]/g, ' ');
  if (t) q = q.or(`destinatario.ilike.*${t}*,note.ilike.*${t}*,gadget_nome.ilike.*${t}*`);
  q = q.order('data', { ascending: false }).order('id', { ascending: false });
  if (f.limite) q = q.limit(f.limite);
  return (controlla(await q) ?? []).map(mapMovimento);
}

export async function listPrestitiAperti(db: Backend, gadgetId?: number): Promise<PrestitoAperto[]> {
  let q = db.from('prestiti_aperti').select('*').order('data');
  if (gadgetId) q = q.eq('gadget_id', gadgetId);
  return (controlla(await q) ?? []).map(
    (r: Record<string, unknown>) =>
      ({ ...mapMovimento(r), restituiti: n(r.restituiti), da_restituire: n(r.da_restituire) }) as PrestitoAperto,
  );
}

export async function listDestinatariRecenti(db: Backend, limite = 8): Promise<string[]> {
  const rows = controlla(await db.rpc('destinatari_recenti', { p_limite: limite })) as string[] | null;
  return rows ?? [];
}

export async function riepilogoDestinatari(db: Backend, periodo: Periodo = {}) {
  const rows = controlla(
    await db.rpc('riepilogo_destinatari', { p_da: periodo.da ?? null, p_a: periodo.a ?? null }),
  ) as Record<string, unknown>[] | null;
  return (rows ?? []).map((r) => ({
    destinatario: String(r.destinatario),
    venduti: n(r.venduti),
    prestati: n(r.prestati),
    omaggi: n(r.omaggi),
    importo: n(r.importo),
  }));
}

/* ------------------------------------------------------------------ */
/* Spese extra                                                         */
/* ------------------------------------------------------------------ */

export async function listSpese(db: Backend, periodo: Periodo = {}): Promise<(Spesa & { gadget_nome: string | null })[]> {
  let q = db.from('spese').select('*, gadget(nome)');
  if (periodo.da) q = q.gte('data', periodo.da);
  if (periodo.a) q = q.lte('data', periodo.a);
  const rows = controlla(await q.order('data', { ascending: false }).order('id', { ascending: false })) ?? [];
  return rows.map((r: Record<string, unknown>) => ({
    ...(r as unknown as Spesa),
    importo: n(r.importo),
    gadget_nome: (r.gadget as { nome?: string } | null)?.nome ?? null,
  }));
}

export async function addSpesa(
  db: Backend,
  s: { descrizione: string; importo: number; data: string; gadget_id: number | null },
): Promise<void> {
  if (!s.descrizione.trim()) throw new ErroreValidazione('Descrivi la spesa.');
  if (!(s.importo > 0)) throw new ErroreValidazione("L'importo deve essere maggiore di zero.");
  controlla(await db.from('spese').insert({ ...s, descrizione: s.descrizione.trim() }));
}

export async function deleteSpesa(db: Backend, id: number): Promise<void> {
  controlla(await db.from('spese').delete().eq('id', id));
}

/* ------------------------------------------------------------------ */
/* Statistiche                                                         */
/* ------------------------------------------------------------------ */

export async function getStatistiche(db: Backend, periodo: Periodo = {}, gadgetId?: number): Promise<Statistiche> {
  const r = controlla(
    await db.rpc('statistiche', { p_da: periodo.da ?? null, p_a: periodo.a ?? null, p_gadget_id: gadgetId ?? null }),
  ) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, n(v)])) as unknown as Statistiche;
}

/* ------------------------------------------------------------------ */
/* Catalogo pubblico e richieste                                       */
/* ------------------------------------------------------------------ */

export interface ArticoloCatalogo {
  id: number;
  nome: string;
  descrizione: string;
  categoria: string;
  prezzo_vendita: number;
  foto: string;
  foto_extra: string[];
  stato: 'disponibile' | 'ultimi' | 'esaurito';
}

export async function listCatalogo(db: Backend): Promise<ArticoloCatalogo[]> {
  const rows = controlla(await db.rpc('catalogo')) as Record<string, unknown>[] | null;
  return (rows ?? []).map((r) => ({
    ...(r as unknown as ArticoloCatalogo),
    id: n(r.id),
    prezzo_vendita: n(r.prezzo_vendita),
    foto_extra: Array.isArray(r.foto_extra) ? (r.foto_extra as string[]) : [],
  }));
}

export async function getArticoloCatalogo(db: Backend, id: number): Promise<ArticoloCatalogo | null> {
  return (await listCatalogo(db)).find((a) => a.id === id) ?? null;
}

export async function createRichiesta(
  db: Backend,
  r: { gadget_id: number; quantita: number; nome: string; contatto: string; note: string },
): Promise<number> {
  if (!r.nome.trim()) throw new ErroreValidazione('Inserisci il tuo nome.');
  if (!r.contatto.trim()) throw new ErroreValidazione('Inserisci un recapito (email, telefono o ufficio).');
  if (!Number.isInteger(r.quantita) || r.quantita <= 0)
    throw new ErroreValidazione('La quantità deve essere un numero intero maggiore di zero.');
  return Number(
    controlla(
      await db.rpc('invia_richiesta', {
        p_gadget_id: r.gadget_id,
        p_quantita: r.quantita,
        p_nome: r.nome,
        p_contatto: r.contatto,
        p_note: r.note,
      }),
    ),
  );
}

export async function listRichieste(db: Backend, stato?: StatoRichiesta): Promise<RichiestaEstesa[]> {
  let q = db.from('richieste_estese').select('*');
  if (stato) q = q.eq('stato', stato);
  const rows = controlla(await q.order('data', { ascending: false }).order('id', { ascending: false })) ?? [];
  const ordine = (s: string) => (s === 'in_attesa' ? 0 : 1);
  return rows
    .map((r: Record<string, unknown>) => ({
      ...(r as unknown as RichiestaEstesa),
      id: n(r.id),
      gadget_id: n(r.gadget_id),
      quantita: n(r.quantita),
      prezzo_vendita: n(r.prezzo_vendita),
      giacenza: n(r.giacenza),
    }))
    .sort((a: RichiestaEstesa, b: RichiestaEstesa) => ordine(a.stato) - ordine(b.stato));
}

export async function contaRichiesteInAttesa(db: Backend): Promise<number> {
  const res = await db.from('richieste').select('id', { count: 'exact', head: true }).eq('stato', 'in_attesa');
  controlla(res);
  return res.count ?? 0;
}

export async function evadiRichiesta(db: Backend, id: number, prezzoUnitario: number, data: string): Promise<EsitoMovimento> {
  const r = controlla(await db.rpc('evadi_richiesta', { p_id: id, p_prezzo: prezzoUnitario, p_data: data }));
  return mapEsito(r as Record<string, unknown>);
}

export async function rifiutaRichiesta(db: Backend, id: number): Promise<void> {
  controlla(await db.rpc('rifiuta_richiesta', { p_id: id }));
}

/* ------------------------------------------------------------------ */
/* Impostazioni e amministratori                                       */
/* ------------------------------------------------------------------ */

export async function getImpostazioni(db: Backend): Promise<Record<string, string>> {
  const rows = controlla(await db.from('impostazioni').select('*')) ?? [];
  return Object.fromEntries(rows.map((r: { chiave: string; valore: string }) => [r.chiave, r.valore]));
}

export async function setImpostazione(db: Backend, chiave: string, valore: string): Promise<void> {
  controlla(await db.from('impostazioni').update({ valore }).eq('chiave', chiave));
}

export async function getValuta(db: Backend): Promise<string> {
  return String(controlla(await db.rpc('valuta')) ?? 'USD');
}

export async function listAdmin(db: Backend): Promise<{ email: string; creato_il: string }[]> {
  return controlla(await db.from('admin_email').select('*').order('email')) ?? [];
}

export async function aggiungiAdmin(db: Backend, email: string): Promise<void> {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) throw new ErroreValidazione('Indirizzo email non valido.');
  controlla(await db.rpc('aggiungi_admin', { p_email: email.trim() }));
}

export async function rimuoviAdmin(db: Backend, email: string): Promise<void> {
  controlla(await db.rpc('rimuovi_admin', { p_email: email }));
}

/* ------------------------------------------------------------------ */
/* Esportazione CSV                                                    */
/* ------------------------------------------------------------------ */

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function esportaMovimentiCsv(db: Backend, periodo: Periodo = {}): Promise<string> {
  const rows = await listMovimenti(db, { periodo });
  const header = [
    'Data',
    'Gadget',
    'Tipo',
    'Quantità',
    'Effetto giacenza',
    'Prezzo unitario',
    'Costo unitario',
    'Totale vendita',
    'Destinatario',
    'Note',
    'Registrato da',
  ];
  const euro = (x: number) => x.toFixed(2).replace('.', ',');
  const lines = rows.map((m) =>
    [
      m.data,
      m.gadget_nome,
      TIPI_MOVIMENTO[m.tipo].breve,
      m.quantita,
      m.delta,
      euro(m.prezzo_unitario),
      euro(m.costo_unitario),
      m.tipo === 'vendita' ? euro(m.quantita * m.prezzo_unitario) : '',
      m.destinatario,
      m.note,
      m.creato_da,
    ]
      .map(csvCell)
      .join(';'),
  );
  return [header.join(';'), ...lines].join('\n');
}
