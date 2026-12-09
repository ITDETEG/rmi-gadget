-- =====================================================================
-- Gadget RMI — schema Supabase
-- Magazzino gadget: giacenze (somma dei movimenti), vendite, prestiti,
-- omaggi, spese, richieste dal catalogo, amministratori.
--
-- Sicurezza
--   * anon (acquirenti): solo le funzioni catalogo(), catalogo_articolo()
--     e invia_richiesta(). Nessun accesso diretto alle tabelle: costi,
--     margini e quantità esatte non sono mai esposti.
--   * amministratori: utenti autenticati con email confermata presente in
--     public.admin_email. Le scritture che toccano la giacenza passano solo
--     dalle funzioni, che bloccano la riga del gadget e controllano le scorte.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tabelle
-- ---------------------------------------------------------------------

create table public.admin_email (
  email text primary key check (email = lower(trim(email)) and email like '%@%'),
  creato_il timestamptz not null default now()
);

create table public.gadget (
  id bigint generated always as identity primary key,
  nome text not null check (length(trim(nome)) between 1 and 120),
  descrizione text not null default '' check (length(descrizione) <= 2000),
  categoria text not null default '' check (length(categoria) <= 60),
  codice text not null default '' check (length(codice) <= 40),
  costo_unitario numeric(12,2) not null default 0 check (costo_unitario >= 0),
  prezzo_vendita numeric(12,2) not null default 0 check (prezzo_vendita >= 0),
  soglia_minima integer not null default 5 check (soglia_minima >= 0),
  visibile_catalogo boolean not null default true,
  archiviato boolean not null default false,
  foto text not null default '',
  creato_il timestamptz not null default now()
);

create table public.richieste (
  id bigint generated always as identity primary key,
  gadget_id bigint not null references public.gadget(id),
  quantita integer not null check (quantita between 1 and 100),
  nome text not null check (length(trim(nome)) between 1 and 120),
  contatto text not null check (length(trim(contatto)) between 1 and 160),
  note text not null default '' check (length(note) <= 500),
  stato text not null default 'in_attesa' check (stato in ('in_attesa', 'evasa', 'rifiutata')),
  data date not null default current_date,
  movimento_id bigint,
  creato_il timestamptz not null default now()
);

create table public.movimenti (
  id bigint generated always as identity primary key,
  gadget_id bigint not null references public.gadget(id),
  tipo text not null check (tipo in ('carico', 'vendita', 'prestito', 'reso', 'omaggio', 'rettifica')),
  quantita integer not null check (quantita > 0),
  delta integer not null,
  prezzo_unitario numeric(12,2) not null default 0 check (prezzo_unitario >= 0),
  costo_unitario numeric(12,2) not null default 0 check (costo_unitario >= 0),
  destinatario text not null default '' check (length(destinatario) <= 160),
  note text not null default '' check (length(note) <= 500),
  data date not null,
  prestito_id bigint references public.movimenti(id),
  richiesta_id bigint references public.richieste(id),
  creato_il timestamptz not null default now(),
  creato_da text not null default ''
);

alter table public.richieste
  add constraint richieste_movimento_fk foreign key (movimento_id) references public.movimenti(id) on delete set null;

create index movimenti_gadget_idx on public.movimenti(gadget_id);
create index movimenti_data_idx on public.movimenti(data);
create index movimenti_prestito_idx on public.movimenti(prestito_id);
create index movimenti_richiesta_idx on public.movimenti(richiesta_id);
create index richieste_gadget_idx on public.richieste(gadget_id);
create index richieste_stato_idx on public.richieste(stato);

create table public.spese (
  id bigint generated always as identity primary key,
  descrizione text not null check (length(trim(descrizione)) between 1 and 200),
  importo numeric(12,2) not null check (importo > 0),
  data date not null,
  gadget_id bigint references public.gadget(id),
  creato_il timestamptz not null default now()
);
create index spese_gadget_idx on public.spese(gadget_id);

create table public.impostazioni (
  chiave text primary key,
  valore text not null
);
insert into public.impostazioni (chiave, valore) values ('valuta', 'USD'), ('notifiche', '1');

-- ---------------------------------------------------------------------
-- Chi è amministratore
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.admin_email a on a.email = lower(u.email)
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;

create or replace function public.richiedi_admin()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if not public.is_admin() then
    raise exception 'Operazione riservata agli amministratori.' using errcode = '42501';
  end if;
  select email into v_email from auth.users where id = auth.uid();
  return coalesce(v_email, '');
end;
$$;

-- ---------------------------------------------------------------------
-- Regole di accesso (RLS)
-- ---------------------------------------------------------------------

alter table public.admin_email enable row level security;
alter table public.gadget enable row level security;
alter table public.richieste enable row level security;
alter table public.movimenti enable row level security;
alter table public.spese enable row level security;
alter table public.impostazioni enable row level security;

create policy admin_email_lettura on public.admin_email for select to authenticated using (public.is_admin());

create policy gadget_lettura on public.gadget for select to authenticated using (public.is_admin());
create policy gadget_modifica on public.gadget for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy richieste_lettura on public.richieste for select to authenticated using (public.is_admin());
create policy movimenti_lettura on public.movimenti for select to authenticated using (public.is_admin());

create policy spese_lettura on public.spese for select to authenticated using (public.is_admin());
create policy spese_inserimento on public.spese for insert to authenticated with check (public.is_admin());
create policy spese_eliminazione on public.spese for delete to authenticated using (public.is_admin());

create policy impostazioni_lettura on public.impostazioni for select to authenticated using (public.is_admin());
create policy impostazioni_modifica on public.impostazioni for update to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on public.admin_email, public.gadget, public.richieste, public.movimenti, public.spese, public.impostazioni from anon;
revoke insert, delete, truncate on public.gadget, public.richieste, public.movimenti, public.impostazioni, public.admin_email from authenticated;
revoke update on public.richieste, public.movimenti, public.spese, public.admin_email from authenticated;

-- ---------------------------------------------------------------------
-- Viste di lettura per gli amministratori (rispettano le RLS)
-- ---------------------------------------------------------------------

create view public.gadget_scorte with (security_invoker = true) as
select g.*,
  coalesce((select sum(m.delta) from public.movimenti m where m.gadget_id = g.id), 0)::integer as giacenza,
  coalesce((
    select sum(p.quantita) - coalesce(sum((
      select sum(r.quantita) from public.movimenti r where r.tipo = 'reso' and r.prestito_id = p.id
    )), 0)
    from public.movimenti p where p.tipo = 'prestito' and p.gadget_id = g.id
  ), 0)::integer as in_prestito
from public.gadget g;

create view public.movimenti_estesi with (security_invoker = true) as
select m.*, g.nome as gadget_nome
from public.movimenti m
join public.gadget g on g.id = m.gadget_id;

create view public.prestiti_aperti with (security_invoker = true) as
select x.*, (x.quantita - x.restituiti) as da_restituire
from (
  select p.*, g.nome as gadget_nome,
    coalesce((select sum(r.quantita) from public.movimenti r where r.prestito_id = p.id and r.tipo = 'reso'), 0)::integer as restituiti
  from public.movimenti p
  join public.gadget g on g.id = p.gadget_id
  where p.tipo = 'prestito'
) x
where x.quantita > x.restituiti;

create view public.richieste_estese with (security_invoker = true) as
select r.*, g.nome as gadget_nome, g.prezzo_vendita,
  coalesce((select sum(m.delta) from public.movimenti m where m.gadget_id = r.gadget_id), 0)::integer as giacenza
from public.richieste r
join public.gadget g on g.id = r.gadget_id;

revoke all on public.gadget_scorte, public.movimenti_estesi, public.prestiti_aperti, public.richieste_estese from anon;

-- ---------------------------------------------------------------------
-- Funzioni interne
-- ---------------------------------------------------------------------

create or replace function public._controlla_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Operazione riservata agli amministratori.' using errcode = '42501';
  end if;
end;
$$;

create or replace function public._giacenza(p_gadget_id bigint)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(delta), 0)::integer from public.movimenti where gadget_id = p_gadget_id;
$$;

create or replace function public._email_utente()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select email from auth.users where id = auth.uid()), '');
$$;

-- Inserisce un movimento con tutti i controlli. Il chiamante deve aver già verificato i permessi.
create or replace function public._inserisci_movimento(
  p_gadget_id bigint,
  p_tipo text,
  p_quantita integer,
  p_prezzo numeric,
  p_costo numeric,
  p_destinatario text,
  p_note text,
  p_data date,
  p_prestito_id bigint,
  p_richiesta_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.gadget%rowtype;
  v_quantita integer;
  v_delta integer;
  v_prezzo numeric(12,2) := 0;
  v_costo numeric(12,2);
  v_dest text := trim(coalesce(p_destinatario, ''));
  v_prima integer;
  v_dopo integer;
  v_prestito_id bigint := null;
  v_da_restituire integer;
  v_id bigint;
begin
  -- Blocca il gadget: due movimenti contemporanei sullo stesso articolo non possono superare la scorta.
  select * into g from public.gadget where id = p_gadget_id for update;
  if not found then
    raise exception 'Gadget non trovato.';
  end if;
  if p_data is null then
    raise exception 'Data non valida.';
  end if;
  if p_tipo not in ('carico', 'vendita', 'prestito', 'reso', 'omaggio', 'rettifica') then
    raise exception 'Tipo di movimento non valido.';
  end if;

  if p_tipo = 'rettifica' then
    if p_quantita is null or p_quantita = 0 then
      raise exception 'Indica la differenza (es. -2 o +3), diversa da zero.';
    end if;
    v_quantita := abs(p_quantita);
    v_delta := p_quantita;
  else
    if p_quantita is null or p_quantita <= 0 then
      raise exception 'La quantità deve essere un numero intero maggiore di zero.';
    end if;
    v_quantita := p_quantita;
    v_delta := case when p_tipo in ('carico', 'reso') then p_quantita else -p_quantita end;
  end if;

  if p_tipo in ('vendita', 'prestito', 'omaggio') and v_dest = '' then
    raise exception 'Indica a chi vengono dati i pezzi.';
  end if;

  if p_tipo = 'vendita' then
    v_prezzo := coalesce(p_prezzo, g.prezzo_vendita);
    if v_prezzo < 0 then raise exception 'Prezzo non valido.'; end if;
  end if;
  v_costo := coalesce(p_costo, g.costo_unitario);
  if v_costo < 0 then raise exception 'Costo non valido.'; end if;

  v_prima := public._giacenza(p_gadget_id);
  v_dopo := v_prima + v_delta;
  if v_dopo < 0 then
    raise exception 'Scorta insufficiente: disponibili % pezzi, richiesti %.', v_prima, abs(v_delta);
  end if;

  if p_tipo = 'reso' then
    if p_prestito_id is null then
      raise exception 'Seleziona il prestito da chiudere.';
    end if;
    select p.quantita - coalesce((select sum(r.quantita) from public.movimenti r where r.prestito_id = p.id and r.tipo = 'reso'), 0)
      into v_da_restituire
    from public.movimenti p
    where p.id = p_prestito_id and p.tipo = 'prestito' and p.gadget_id = p_gadget_id;
    if v_da_restituire is null then
      raise exception 'Prestito non trovato.';
    end if;
    if v_quantita > v_da_restituire then
      raise exception 'Da restituire restano solo % pezzi.', v_da_restituire;
    end if;
    v_prestito_id := p_prestito_id;
  end if;

  insert into public.movimenti (gadget_id, tipo, quantita, delta, prezzo_unitario, costo_unitario,
    destinatario, note, data, prestito_id, richiesta_id, creato_da)
  values (p_gadget_id, p_tipo, v_quantita, v_delta, v_prezzo, v_costo,
    v_dest, trim(coalesce(p_note, '')), p_data, v_prestito_id, p_richiesta_id, public._email_utente())
  returning id into v_id;

  return jsonb_build_object(
    'id', v_id,
    'giacenzaPrima', v_prima,
    'giacenzaDopo', v_dopo,
    'scortaBassa', v_delta < 0 and v_dopo <= g.soglia_minima,
    'nome', g.nome,
    'sogliaMinima', g.soglia_minima
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Funzioni per gli amministratori
-- ---------------------------------------------------------------------

create or replace function public.crea_gadget(p jsonb, p_quantita_iniziale integer, p_data date)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  perform public._controlla_admin();
  if coalesce(p_quantita_iniziale, 0) < 0 then
    raise exception 'La quantità iniziale deve essere un numero intero ≥ 0.';
  end if;
  if length(trim(coalesce(p->>'nome', ''))) = 0 then
    raise exception 'Il nome del gadget è obbligatorio.';
  end if;
  insert into public.gadget (nome, descrizione, categoria, codice, costo_unitario, prezzo_vendita,
    soglia_minima, visibile_catalogo, foto)
  values (
    trim(p->>'nome'),
    trim(coalesce(p->>'descrizione', '')),
    trim(coalesce(p->>'categoria', '')),
    trim(coalesce(p->>'codice', '')),
    coalesce((p->>'costo_unitario')::numeric, 0),
    coalesce((p->>'prezzo_vendita')::numeric, 0),
    coalesce((p->>'soglia_minima')::integer, 5),
    coalesce((p->>'visibile_catalogo')::boolean, true),
    coalesce(p->>'foto', '')
  )
  returning id into v_id;

  if coalesce(p_quantita_iniziale, 0) > 0 then
    perform public._inserisci_movimento(v_id, 'carico', p_quantita_iniziale, null, null, '', 'Giacenza iniziale',
      coalesce(p_data, current_date), null, null);
  end if;
  return v_id;
end;
$$;

create or replace function public.registra_movimento(
  p_gadget_id bigint,
  p_tipo text,
  p_quantita integer,
  p_prezzo numeric default null,
  p_costo numeric default null,
  p_destinatario text default '',
  p_note text default '',
  p_data date default current_date,
  p_prestito_id bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._controlla_admin();
  return public._inserisci_movimento(p_gadget_id, p_tipo, p_quantita, p_prezzo, p_costo,
    p_destinatario, p_note, p_data, p_prestito_id, null);
end;
$$;

create or replace function public.elimina_movimento(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.movimenti%rowtype;
begin
  perform public._controlla_admin();
  select * into m from public.movimenti where id = p_id;
  if not found then return; end if;
  perform 1 from public.gadget where id = m.gadget_id for update;
  if m.tipo = 'prestito' and exists (select 1 from public.movimenti where prestito_id = p_id) then
    raise exception 'Questo prestito ha già dei resi: elimina prima quelli.';
  end if;
  if public._giacenza(m.gadget_id) - m.delta < 0 then
    raise exception 'Eliminandolo la giacenza diventerebbe negativa.';
  end if;
  update public.richieste set stato = 'in_attesa', movimento_id = null where movimento_id = p_id;
  delete from public.movimenti where id = p_id;
end;
$$;

create or replace function public.evadi_richiesta(p_id bigint, p_prezzo numeric, p_data date default current_date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.richieste%rowtype;
  v_esito jsonb;
begin
  perform public._controlla_admin();
  select * into r from public.richieste where id = p_id for update;
  if not found then raise exception 'Richiesta non trovata.'; end if;
  if r.stato <> 'in_attesa' then raise exception 'La richiesta è già stata gestita.'; end if;
  v_esito := public._inserisci_movimento(r.gadget_id, 'vendita', r.quantita, p_prezzo, null, r.nome,
    'Richiesta dal catalogo #' || r.id || case when r.contatto <> '' then ' — ' || r.contatto else '' end,
    coalesce(p_data, current_date), null, r.id);
  update public.richieste set stato = 'evasa', movimento_id = (v_esito->>'id')::bigint where id = p_id;
  return v_esito;
end;
$$;

create or replace function public.rifiuta_richiesta(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._controlla_admin();
  update public.richieste set stato = 'rifiutata' where id = p_id and stato = 'in_attesa';
end;
$$;

create or replace function public.statistiche(p_da date default null, p_a date default null, p_gadget_id bigint default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
  s numeric;
  mag record;
begin
  perform public._controlla_admin();
  select
    coalesce(sum(case when tipo = 'vendita' then quantita * prezzo_unitario end), 0) as ricavi,
    coalesce(sum(case when tipo = 'vendita' then quantita end), 0) as pezzi_venduti,
    coalesce(sum(case when tipo = 'vendita' then quantita * costo_unitario end), 0) as costo_venduto,
    coalesce(sum(case when tipo = 'carico' then quantita * costo_unitario end), 0) as spese_realizzazione,
    coalesce(sum(case when tipo = 'carico' then quantita end), 0) as pezzi_caricati,
    coalesce(sum(case when tipo = 'omaggio' then quantita end), 0) as pezzi_omaggio,
    coalesce(sum(case when tipo = 'omaggio' then quantita * costo_unitario end), 0) as costo_omaggi
  into mag
  from public.movimenti
  where (p_da is null or data >= p_da) and (p_a is null or data <= p_a)
    and (p_gadget_id is null or gadget_id = p_gadget_id);

  select coalesce(sum(importo), 0) into s
  from public.spese
  where (p_da is null or data >= p_da) and (p_a is null or data <= p_a)
    and (p_gadget_id is null or gadget_id = p_gadget_id);

  select jsonb_build_object(
    'valoreMagazzinoCosto', coalesce(sum(giacenza * costo_unitario), 0),
    'valoreMagazzinoPrezzo', coalesce(sum(giacenza * prezzo_vendita), 0),
    'pezziInMagazzino', coalesce(sum(giacenza), 0),
    'pezziPrestatiAperti', coalesce(sum(in_prestito), 0)
  ) into v
  from public.gadget_scorte
  where p_gadget_id is null or id = p_gadget_id;

  return v || jsonb_build_object(
    'ricavi', mag.ricavi,
    'pezziVenduti', mag.pezzi_venduti,
    'costoVenduto', mag.costo_venduto,
    'margineVendite', mag.ricavi - mag.costo_venduto,
    'speseRealizzazione', mag.spese_realizzazione,
    'pezziCaricati', mag.pezzi_caricati,
    'speseExtra', s,
    'speseTotali', mag.spese_realizzazione + s,
    'utileNetto', mag.ricavi - mag.spese_realizzazione - s,
    'pezziOmaggio', mag.pezzi_omaggio,
    'costoOmaggi', mag.costo_omaggi
  );
end;
$$;

create or replace function public.riepilogo_destinatari(p_da date default null, p_a date default null)
returns table (destinatario text, venduti bigint, prestati bigint, omaggi bigint, importo numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._controlla_admin();
  return query
  select min(m.destinatario),
    sum(case when m.tipo = 'vendita' then m.quantita else 0 end)::bigint,
    sum(case when m.tipo = 'prestito' then m.quantita else 0 end)::bigint,
    sum(case when m.tipo = 'omaggio' then m.quantita else 0 end)::bigint,
    sum(case when m.tipo = 'vendita' then m.quantita * m.prezzo_unitario else 0 end)
  from public.movimenti m
  where m.destinatario <> '' and m.tipo in ('vendita', 'prestito', 'omaggio')
    and (p_da is null or m.data >= p_da) and (p_a is null or m.data <= p_a)
  group by lower(m.destinatario)
  order by max(m.data) desc;
end;
$$;

create or replace function public.destinatari_recenti(p_limite integer default 8)
returns setof text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._controlla_admin();
  return query
  select min(destinatario) from public.movimenti
  where destinatario <> ''
  group by lower(destinatario)
  order by max(id) desc
  limit p_limite;
end;
$$;

-- Amministratori: elenco, aggiunta, rimozione (resta sempre almeno un indirizzo)
create or replace function public.aggiungi_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._controlla_admin();
  if p_email is null or position('@' in p_email) = 0 then
    raise exception 'Indirizzo email non valido.';
  end if;
  insert into public.admin_email (email) values (lower(trim(p_email))) on conflict do nothing;
end;
$$;

create or replace function public.rimuovi_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._controlla_admin();
  if lower(trim(p_email)) = lower(public._email_utente()) then
    raise exception 'Non puoi rimuovere te stesso.';
  end if;
  if (select count(*) from public.admin_email) <= 1 then
    raise exception 'Deve restare almeno un amministratore.';
  end if;
  delete from public.admin_email where email = lower(trim(p_email));
end;
$$;

-- ---------------------------------------------------------------------
-- Funzioni pubbliche (catalogo acquirenti)
-- ---------------------------------------------------------------------

create or replace function public.catalogo()
returns table (id bigint, nome text, descrizione text, categoria text, prezzo_vendita numeric, foto text, stato text)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.nome, g.descrizione, g.categoria, g.prezzo_vendita, g.foto,
    case
      when s.giacenza <= 0 then 'esaurito'
      when s.giacenza <= g.soglia_minima then 'ultimi'
      else 'disponibile'
    end
  from public.gadget g
  cross join lateral (select public._giacenza(g.id) as giacenza) s
  where g.visibile_catalogo and not g.archiviato
  order by lower(g.nome);
$$;

create or replace function public.valuta()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select valore from public.impostazioni where chiave = 'valuta'), 'USD');
$$;

create or replace function public.invia_richiesta(
  p_gadget_id bigint,
  p_quantita integer,
  p_nome text,
  p_contatto text,
  p_note text default ''
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.gadget%rowtype;
  v_giacenza integer;
  v_id bigint;
begin
  if length(trim(coalesce(p_nome, ''))) = 0 then raise exception 'Inserisci il tuo nome.'; end if;
  if length(trim(coalesce(p_contatto, ''))) = 0 then
    raise exception 'Inserisci un recapito (email, telefono o ufficio).';
  end if;
  if p_quantita is null or p_quantita <= 0 then
    raise exception 'La quantità deve essere un numero intero maggiore di zero.';
  end if;
  if p_quantita > 100 then raise exception 'Per quantità superiori a 100 contatta direttamente la RMI.'; end if;
  select * into g from public.gadget where id = p_gadget_id;
  if not found or not g.visibile_catalogo or g.archiviato then
    raise exception 'Articolo non disponibile.';
  end if;
  v_giacenza := public._giacenza(p_gadget_id);
  if p_quantita > v_giacenza then
    raise exception 'Disponibili al momento: % pezzi.', greatest(v_giacenza, 0);
  end if;
  -- Limite anti-abuso: al massimo 10 richieste in attesa per lo stesso recapito.
  if (select count(*) from public.richieste
      where lower(contatto) = lower(trim(p_contatto)) and stato = 'in_attesa') >= 10 then
    raise exception 'Hai già molte richieste in attesa: attendi che vengano gestite.';
  end if;
  insert into public.richieste (gadget_id, quantita, nome, contatto, note)
  values (p_gadget_id, p_quantita, trim(p_nome), trim(p_contatto), trim(coalesce(p_note, '')))
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Permessi sulle funzioni
-- ---------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.catalogo() to anon, authenticated;
grant execute on function public.valuta() to anon, authenticated;
grant execute on function public.invia_richiesta(bigint, integer, text, text, text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.richiedi_admin() to authenticated;
grant execute on function public.crea_gadget(jsonb, integer, date) to authenticated;
grant execute on function public.registra_movimento(bigint, text, integer, numeric, numeric, text, text, date, bigint) to authenticated;
grant execute on function public.elimina_movimento(bigint) to authenticated;
grant execute on function public.evadi_richiesta(bigint, numeric, date) to authenticated;
grant execute on function public.rifiuta_richiesta(bigint) to authenticated;
grant execute on function public.statistiche(date, date, bigint) to authenticated;
grant execute on function public.riepilogo_destinatari(date, date) to authenticated;
grant execute on function public.destinatari_recenti(integer) to authenticated;
grant execute on function public.aggiungi_admin(text) to authenticated;
grant execute on function public.rimuovi_admin(text) to authenticated;
