// Prova dello schema Supabase su PostgreSQL (PGlite), con auth e ruoli simulati.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
const ADMIN = '11111111-1111-1111-1111-111111111111';
const ESTRANEO = '22222222-2222-2222-2222-222222222222';

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  insert into auth.users values
    ('${ADMIN}', 'ITDETF35EglinAFB@gmail.com', now()),
    ('${ESTRANEO}', 'curioso@example.com', now());
`);
await db.exec(readFileSync(new URL('../migrations/0001_gadget_rmi.sql', import.meta.url), 'utf8'));
for (const f of ['0003_ora_server.sql', '0004_foto_multiple.sql'])
  await db.exec(readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8'));
await db.exec(`insert into public.admin_email (email) values ('itdetf35eglinafb@gmail.com');`);

async function come(ruolo, uid, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); set role ${ruolo};`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
}
const admin = (sql, p) => come('authenticated', ADMIN, sql, p);
const estraneo = (sql, p) => come('authenticated', ESTRANEO, sql, p);
const anon = (sql, p) => come('anon', null, sql, p);
const val = async (q) => Object.values((await q).rows[0])[0];

// Permessi
assert.equal(await val(admin('select public.is_admin()')), true);
assert.equal(await val(estraneo('select public.is_admin()')), false);
await assert.rejects(anon('select * from public.gadget'), /permission denied/);
await assert.rejects(estraneo(`select public.crea_gadget('{"nome":"X"}'::jsonb, 1, current_date)`), /riservata/);
await assert.rejects(anon(`select public.registra_movimento(1, 'vendita', 1)`), /permission denied/);

// Gadget e movimenti
const g = await val(admin(`select public.crea_gadget($1::jsonb, 20, '2026-01-10')`, [
  JSON.stringify({ nome: 'Patch F-35', categoria: 'Patch', costo_unitario: 2, prezzo_vendita: 10, soglia_minima: 5, visibile_catalogo: true }),
]));
let e = await val(admin(`select public.registra_movimento($1, 'vendita', 8, null, null, 'Magg. Rossi', '', '2026-02-01')`, [g]));
assert.equal(e.giacenzaDopo, 12);
assert.equal(e.scortaBassa, false);
const p = await val(admin(`select public.registra_movimento($1, 'prestito', 4, null, null, '33 FW', '', '2026-02-02')`, [g]));
await assert.rejects(admin(`select public.registra_movimento($1, 'omaggio', 50, null, null, 'X', '', '2026-02-03')`, [g]), /Scorta insufficiente/);
await assert.rejects(admin(`select public.registra_movimento($1, 'omaggio', 1, null, null, '', '', '2026-02-03')`, [g]), /a chi/);
e = await val(admin(`select public.registra_movimento($1, 'omaggio', 3, null, null, 'Delegazione', '', '2026-02-03')`, [g]));
assert.equal(e.giacenzaDopo, 5);
assert.equal(e.scortaBassa, true);
await assert.rejects(admin(`select public.registra_movimento($1, 'reso', 5, null, null, '', '', '2026-02-05', $2)`, [g, p.id]), /restano solo 4/);
await admin(`select public.registra_movimento($1, 'reso', 3, null, null, '33 FW', '', '2026-02-05', $2)`, [g, p.id]);
let sc = (await admin('select giacenza, in_prestito from public.gadget_scorte where id = $1', [g])).rows[0];
assert.deepEqual(sc, { giacenza: 8, in_prestito: 1 });
assert.equal((await admin('select da_restituire from public.prestiti_aperti')).rows[0].da_restituire, 1);
await admin(`select public.registra_movimento($1, 'rettifica', -1, null, null, '', 'Persa', '2026-02-06')`, [g]);
await admin(`select public.registra_movimento($1, 'carico', 10, null, 3, 'Tipografia', '', '2026-03-01')`, [g]);
await admin(`insert into public.spese (descrizione, importo, data) values ('Grafica', 15, '2026-01-05')`);

const s = await val(admin('select public.statistiche()'));
assert.equal(Number(s.ricavi), 80);
assert.equal(Number(s.speseRealizzazione), 70);
assert.equal(Number(s.speseExtra), 15);
assert.equal(Number(s.utileNetto), -5);
assert.equal(Number(s.margineVendite), 64);
assert.equal(Number(s.costoOmaggi), 6);
assert.equal(Number(s.pezziInMagazzino), 17);
assert.equal(Number(s.pezziPrestatiAperti), 1);
const sFeb = await val(admin(`select public.statistiche('2026-02-01', '2026-02-28')`));
assert.equal(Number(sFeb.ricavi), 80);
assert.equal(Number(sFeb.speseTotali), 0);

// Lettura negata a chi non è admin, anche se autenticato
assert.equal((await estraneo('select * from public.gadget_scorte')).rows.length, 0);
assert.equal((await estraneo('select * from public.movimenti')).rows.length, 0);
await assert.rejects(estraneo('select public.statistiche()'), /riservata/);
await assert.rejects(admin(`insert into public.movimenti (gadget_id, tipo, quantita, delta, data) values (1, 'carico', 5, 5, current_date)`), /permission denied/);

// Catalogo pubblico e richieste
const cat = (await anon('select * from public.catalogo()')).rows;
assert.equal(cat.length, 1);
assert.equal(cat[0].stato, 'disponibile');
assert.ok(!('costo_unitario' in cat[0]) && !('giacenza' in cat[0]));
await assert.rejects(anon(`select public.invia_richiesta($1, 99, 'Y', 'y@x')`, [g]), /Disponibili al momento: 17/);
await assert.rejects(anon(`select public.invia_richiesta($1, 1, '', 'y@x')`, [g]), /nome/);
const rq = await val(anon(`select public.invia_richiesta($1, 2, 'Ten. Bianchi', 'b@x', 'Taglia L')`, [g]));
await assert.rejects(anon('select * from public.richieste'), /permission denied/);
await assert.rejects(estraneo(`select public.evadi_richiesta($1, 10)`, [rq]), /riservata/);
e = await val(admin(`select public.evadi_richiesta($1, 10, '2026-03-03')`, [rq]));
assert.equal(e.giacenzaDopo, 15);
await assert.rejects(admin(`select public.evadi_richiesta($1, 10)`, [rq]), /già stata gestita/);
const rqRow = (await admin('select stato, movimento_id from public.richieste_estese where id = $1', [rq])).rows[0];
assert.equal(rqRow.stato, 'evasa');
assert.ok(rqRow.movimento_id);

// Una richiesta che non si può evadere non lascia tracce
const rq2 = await val(anon(`select public.invia_richiesta($1, 15, 'Y', 'y@x')`, [g]));
await admin(`select public.registra_movimento($1, 'omaggio', 1, null, null, 'Z', '', '2026-03-04')`, [g]);
await assert.rejects(admin(`select public.evadi_richiesta($1, 10)`, [rq2]), /Scorta/);
assert.equal((await admin(`select count(*)::int as n from public.richieste where stato = 'in_attesa'`)).rows[0].n, 1);
assert.equal(Number((await admin('select giacenza from public.gadget_scorte where id = $1', [g])).rows[0].giacenza), 14);

// Eliminazioni protette
await assert.rejects(admin('select public.elimina_movimento($1)', [p.id]), /resi/);
const ultimo = (await admin(`select id from public.movimenti where tipo = 'omaggio' order by id desc limit 1`)).rows[0].id;
await admin('select public.elimina_movimento($1)', [ultimo]);
assert.equal(Number((await admin('select giacenza from public.gadget_scorte where id = $1', [g])).rows[0].giacenza), 15);

// Destinatari e amministratori
const dest = (await admin('select * from public.riepilogo_destinatari()')).rows.map((r) => r.destinatario);
assert.ok(dest.includes('Ten. Bianchi') && dest.includes('Magg. Rossi'));
assert.ok((await admin('select * from public.destinatari_recenti(5)')).rows.length > 0);
await assert.rejects(admin(`select public.rimuovi_admin('itdetf35eglinafb@gmail.com')`), /te stesso/);
await admin(`select public.aggiungi_admin('Curioso@Example.com')`);
assert.equal(await val(estraneo('select public.is_admin()')), true);
await admin(`select public.rimuovi_admin('curioso@example.com')`);
assert.equal(await val(estraneo('select public.is_admin()')), false);

// Email non confermata = niente diritti
await db.exec(`update auth.users set email_confirmed_at = null where id = '${ADMIN}'`);
assert.equal(await val(admin('select public.is_admin()')), false);
await db.exec(`update auth.users set email_confirmed_at = now() where id = '${ADMIN}'`);

// Impostazioni
await admin(`update public.impostazioni set valore = 'EUR' where chiave = 'valuta'`);
assert.equal((await admin(`select valore from public.impostazioni where chiave = 'valuta'`)).rows[0].valore, 'EUR');

assert.equal(await val(anon('select public.valuta()')), 'EUR');
// Foto multiple
await admin(`update public.gadget set foto = 'a.jpg', foto_extra = array['b.jpg','c.jpg'] where id = $1`, [g]);
assert.deepEqual((await anon('select foto_extra from public.catalogo()')).rows[0].foto_extra, ['b.jpg', 'c.jpg']);
assert.deepEqual((await admin('select foto_extra from public.gadget_scorte where id = $1', [g])).rows[0].foto_extra, ['b.jpg', 'c.jpg']);
await assert.rejects(admin(`update public.gadget set foto_extra = array['1','2','3','4','5','6','7','8'] where id = $1`, [g]), /check/);
assert.ok(Number(await val(anon('select public.ora_server()'))) > 1.7e12);
console.log('SCHEMA SUPABASE: TUTTI I TEST OK');
