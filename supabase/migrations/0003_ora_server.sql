-- Ora del server in millisecondi: l'app la usa per compensare l'orologio sbagliato del dispositivo.
create or replace function public.ora_server()
returns bigint
language sql
stable
set search_path = ''
as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint;
$$;
grant execute on function public.ora_server() to anon, authenticated;
-- is_admin() risponde false (invece di dare errore) anche a chi non ha una sessione valida.
grant execute on function public.is_admin() to anon;
