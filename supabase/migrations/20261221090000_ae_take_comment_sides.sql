-- 21 dic 2026 (pedido de Eduard): en la conversación de un Take, cada comentario dice
-- con quién iba quien lo escribe («iba con Va a pasar» / «iba con No va a pasar»).
-- Devuelve solo el voto (1 / -1) de quienes comentaron ese Take; nada de quien no comentó.
-- Solo lectura, sin acceso directo a las tablas.

create or replace function public.ae_take_comment_sides(p_take_id uuid)
returns table(user_id uuid, value smallint)
language sql
stable
security definer
set search_path to ''
as $$
  select v.user_id, v.value
  from public.ae_free_take_votes v
  join public.ae_free_takes t on t.id = v.take_id and not t.hidden
  where v.take_id = p_take_id
    and v.value in (1, -1)
    and exists (
      select 1 from public.ae_take_replies r
      where r.take_id = p_take_id and r.user_id = v.user_id and not r.hidden
    );
$$;

comment on function public.ae_take_comment_sides(uuid) is
  'Con quién iba cada comentarista de un Take (1 = Va a pasar, -1 = No va a pasar). Solo quienes comentaron.';

revoke all on function public.ae_take_comment_sides(uuid) from public;
grant execute on function public.ae_take_comment_sides(uuid) to anon, authenticated;
