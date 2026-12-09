-- Più foto per gadget: "foto" resta la copertina, "foto_extra" le altre (massimo 7, totale 8).
alter table public.gadget
  add column foto_extra text[] not null default '{}'
  check (cardinality(foto_extra) <= 7);

-- La vista elenca le colonne al momento della creazione: va ricreata per includere foto_extra.
create or replace view public.gadget_scorte with (security_invoker = true) as
select g.id, g.nome, g.descrizione, g.categoria, g.codice, g.costo_unitario, g.prezzo_vendita,
  g.soglia_minima, g.visibile_catalogo, g.archiviato, g.foto, g.creato_il,
  coalesce((select sum(m.delta) from public.movimenti m where m.gadget_id = g.id), 0)::integer as giacenza,
  coalesce((
    select sum(p.quantita) - coalesce(sum((
      select sum(r.quantita) from public.movimenti r where r.tipo = 'reso' and r.prestito_id = p.id
    )), 0)
    from public.movimenti p where p.tipo = 'prestito' and p.gadget_id = g.id
  ), 0)::integer as in_prestito,
  g.foto_extra
from public.gadget g;
revoke all on public.gadget_scorte from anon;

-- Il catalogo pubblico restituisce anche le foto aggiuntive (cambia il tipo di ritorno: si ricrea).
drop function public.catalogo();
create function public.catalogo()
returns table (id bigint, nome text, descrizione text, categoria text, prezzo_vendita numeric, foto text,
  stato text, foto_extra text[])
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
    end,
    g.foto_extra
  from public.gadget g
  cross join lateral (select public._giacenza(g.id) as giacenza) s
  where g.visibile_catalogo and not g.archiviato
  order by lower(g.nome);
$$;
revoke execute on function public.catalogo() from public;
grant execute on function public.catalogo() to anon, authenticated;
