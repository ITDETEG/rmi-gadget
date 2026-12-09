export type TipoMovimento = 'carico' | 'vendita' | 'prestito' | 'reso' | 'omaggio' | 'rettifica';

export type Ruolo = 'admin' | 'acquirente';

export interface Gadget {
  id: number;
  nome: string;
  descrizione: string;
  categoria: string;
  codice: string;
  costo_unitario: number; // costo di realizzazione per unità (default per i nuovi carichi)
  prezzo_vendita: number;
  soglia_minima: number;
  visibile_catalogo: number; // 0/1
  foto: string; // copertina: URL (o data URI se appena scelta), '' se assente
  foto_extra: string[]; // altre foto, nell'ordine scelto
  archiviato: number; // 0/1
  creato_il: string;
}

/** Gadget con la giacenza calcolata dai movimenti. */
export interface GadgetConScorta extends Gadget {
  giacenza: number;
  in_prestito: number;
}

export interface Movimento {
  id: number;
  gadget_id: number;
  tipo: TipoMovimento;
  quantita: number; // sempre positiva
  delta: number; // effetto sulla giacenza (+/-)
  prezzo_unitario: number; // per vendite
  costo_unitario: number; // costo di realizzazione unitario al momento del movimento
  destinatario: string;
  note: string;
  data: string; // YYYY-MM-DD
  prestito_id: number | null;
  richiesta_id: number | null;
  creato_il: string;
  creato_da: string;
}

export interface MovimentoEsteso extends Movimento {
  gadget_nome: string;
}

export interface PrestitoAperto extends MovimentoEsteso {
  restituiti: number;
  da_restituire: number;
}

export interface Spesa {
  id: number;
  descrizione: string;
  importo: number;
  data: string;
  gadget_id: number | null;
  creato_il: string;
}

export type StatoRichiesta = 'in_attesa' | 'evasa' | 'rifiutata';

export interface Richiesta {
  id: number;
  gadget_id: number;
  quantita: number;
  nome: string;
  contatto: string;
  note: string;
  stato: StatoRichiesta;
  data: string;
  movimento_id: number | null;
  creato_il: string;
}

export interface RichiestaEstesa extends Richiesta {
  gadget_nome: string;
  prezzo_vendita: number;
  giacenza: number;
}

export interface Utente {
  id: number;
  username: string;
  ruolo: Ruolo;
  creato_il: string;
}

export interface Statistiche {
  ricavi: number;
  pezziVenduti: number;
  costoVenduto: number;
  margineVendite: number;
  speseRealizzazione: number;
  pezziCaricati: number;
  speseExtra: number;
  speseTotali: number;
  utileNetto: number;
  pezziOmaggio: number;
  costoOmaggi: number;
  pezziPrestatiAperti: number;
  valoreMagazzinoCosto: number;
  valoreMagazzinoPrezzo: number;
  pezziInMagazzino: number;
}

export interface Periodo {
  da?: string; // YYYY-MM-DD incluso
  a?: string; // YYYY-MM-DD incluso
}
