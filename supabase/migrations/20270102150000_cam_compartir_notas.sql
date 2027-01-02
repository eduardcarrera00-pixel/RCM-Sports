-- Compartir las notas sin que nada se rompa (Eduard, 2 ene 2027: «asegúrate que cuando compartamos las
-- notas sea un buen formato y no se rompa en el futuro»). Cómo funciona: docs/compartir-notas.md.
--
-- 1. La nota puede nacer con una dirección para compartir que ya está publicada (compartir/noticias/<id>/):
--    la Redacción manda su id en «article_id». Sin él, o si ya está usado, el id sale solo, como siempre.
-- 2. Buffer tarda a veces más de 15 segundos en aceptar un carrusel de ocho fotos: la publicación salía,
--    pero la Redacción decía «revisar en Buffer» (21 y 30 dic). Ahora se le espera 45.
do $mig$
declare r record; def text;
begin
  for r in select * from (values
    ('public.cam_redaccion_publicar(jsonb)'::regprocedure, 1,
      $a$v_article uuid; v_opinion uuid; v_champ uuid;$a$,
      $b$v_article uuid; v_opinion uuid; v_champ uuid; v_reserved uuid;$b$),
    ('public.cam_redaccion_publicar(jsonb)'::regprocedure, 2,
      $a$  perform set_config('cam.redaccion', 'on', true);$a$,
      $b$  if coalesce(p->>'article_id', '') ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
     and not exists (select 1 from public.articles a where a.id = (p->>'article_id')::uuid) then
    v_reserved := (p->>'article_id')::uuid;
  end if;

  perform set_config('cam.redaccion', 'on', true);$b$),
    ('public.cam_redaccion_publicar(jsonb)'::regprocedure, 3,
      $a$insert into public.articles (title, category,$a$,
      $b$insert into public.articles (id, title, category,$b$),
    ('public.cam_redaccion_publicar(jsonb)'::regprocedure, 4,
      $a$values (v_title, v_category, v_author, v_cover,$a$,
      $b$values (coalesce(v_reserved, gen_random_uuid()), v_title, v_category, v_author, v_cover,$b$),
    ('cam_social.dispatch()'::regprocedure, 5,
      $a$'Bearer '||token),timeout_milliseconds:=15000);$a$,
      $b$'Bearer '||token),timeout_milliseconds:=45000);$b$)) t(fn, paso, viejo, nuevo) order by paso
  loop
    def := pg_get_functiondef(r.fn);
    if (length(def) - length(replace(def, r.viejo, ''))) / length(r.viejo) <> 1 then
      raise exception 'Paso %: no encontré una sola vez el trozo en %', r.paso, r.fn;
    end if;
    execute replace(def, r.viejo, r.nuevo);
  end loop;
end $mig$;
