-- Takes sin máximo de caracteres (14 dic 2026). Eduard: «Quita el máximo de caracteres
-- en el take».
--
-- El texto de un Take ya no tiene el tope de 1800: solo el mínimo de 15 y un tope de
-- seguridad muy alto (50.000, unas 8.000 palabras) para que nadie llene la web pegando
-- textos enormes. El título sigue igual (5 a 160).
-- La función se cambia sobre su definición actual (replace); si no encuentra el texto,
-- la migración se para sin tocar nada. El tope de 1800 de los Takes automáticos de la
-- redacción (cam_editorial.enqueue) y los recortes de las redes no cambian.

do $migration$
declare
  d text;
  old_check constant text := $$or p_body is null or length(trim(p_body)) not between 15 and 1800 then$$;
  new_check constant text := $$or p_body is null or length(trim(p_body)) not between 15 and 50000 then$$;
begin
  d := pg_get_functiondef('public.ae_post_free_take(text,text,text,text)'::regprocedure);
  if position(old_check in d) = 0 then
    raise exception 'ae_post_free_take: no se encontró el tope de 1800';
  end if;
  execute replace(d, old_check, new_check);
end
$migration$;

alter table public.ae_free_takes drop constraint ae_free_takes_body_check;
alter table public.ae_free_takes add constraint ae_free_takes_body_check
  check (length(btrim(body)) between 15 and 50000);
