-- Redacción sin límite de texto (14 dic 2026). Eduard: «y que no haya límite de texto o
-- caracteres». Lo que escriben o dictan los admins (texto, título, entradilla, nota,
-- ideas) ya no tiene tope de caracteres; solo quedan los mínimos (título 5, nota 20) y
-- los límites de las propias redes (X 280, Instagram y TikTok 2.200).
--
-- Las opiniones también: la Redacción publica con ae_publish_opinion y se editan en la
-- web con ae_update_opinion, así que pierden a la vez el tope de 160 / 300 / 8.000.
-- Las funciones se cambian sobre su definición actual (replace), y si alguno de los
-- trozos no aparece, la migración se para sin tocar nada.

do $migration$
declare
  d text;
  fixes jsonb;
  f jsonb;
  fn text;
begin
  for fn, fixes in select * from (values
    ('public.cam_redaccion_publicar(jsonb)', jsonb_build_array(
      jsonb_build_array(
        $$  if char_length(v_title) not between 5 and 160 then raise exception 'El título debe tener entre 5 y 160 caracteres'; end if;$$,
        $$  if char_length(v_title) < 5 then raise exception 'El título necesita al menos 5 caracteres'; end if;$$),
      jsonb_build_array(
        $$  if char_length(v_body) not between 20 and 60000 then raise exception 'Falta el texto de la nota'; end if;$$,
        $$  if char_length(v_body) < 20 then raise exception 'Falta el texto de la nota'; end if;$$),
      jsonb_build_array(
        $$  if char_length(v_summary) > 300 then raise exception 'El resumen no puede pasar de 300 caracteres'; end if;$$,
        ''),
      jsonb_build_array(
        $$left(coalesce(p->>'prompt', ''), 12000)$$,
        $$coalesce(p->>'prompt', '')$$))),
    ('public.ae_publish_opinion(text,text,text,text,text,text,integer,integer,boolean,boolean)', jsonb_build_array(
      jsonb_build_array(
        $$  if p_title is null or char_length(btrim(p_title)) not between 5 and 160 then
    raise exception 'El título debe tener entre 5 y 160 caracteres';$$,
        $$  if p_title is null or char_length(btrim(p_title)) < 5 then
    raise exception 'El título necesita al menos 5 caracteres';$$),
      jsonb_build_array(
        $$  if p_body is null or char_length(btrim(p_body)) not between 20 and 8000 then
    raise exception 'El contenido debe tener entre 20 y 8000 caracteres';$$,
        $$  if p_body is null or char_length(btrim(p_body)) < 20 then
    raise exception 'El contenido necesita al menos 20 caracteres';$$),
      jsonb_build_array(
        $$  if p_summary is not null and char_length(p_summary) > 300 then
    raise exception 'El resumen no puede superar 300 caracteres';
  end if;$$,
        ''))),
    ('public.ae_update_opinion(uuid,text,text,text,text,text,text,integer,integer,boolean,boolean)', jsonb_build_array(
      jsonb_build_array(
        $$  if p_title is null or char_length(btrim(p_title)) not between 5 and 160 then
    raise exception 'El título debe tener entre 5 y 160 caracteres';$$,
        $$  if p_title is null or char_length(btrim(p_title)) < 5 then
    raise exception 'El título necesita al menos 5 caracteres';$$),
      jsonb_build_array(
        $$  if p_body is null or char_length(btrim(p_body)) not between 20 and 8000 then
    raise exception 'El contenido debe tener entre 20 y 8000 caracteres';$$,
        $$  if p_body is null or char_length(btrim(p_body)) < 20 then
    raise exception 'El contenido necesita al menos 20 caracteres';$$)))
  ) v(fn, fixes)
  loop
    d := pg_get_functiondef(fn::regprocedure);
    for f in select * from jsonb_array_elements(fixes) loop
      if position(f->>0 in d) = 0 then
        raise exception 'cam_redaccion_sin_limites: no encontré en % el texto: %', fn, left(f->>0, 90);
      end if;
      d := replace(d, f->>0, f->>1);
    end loop;
    execute d;
  end loop;
end
$migration$;

-- Tablas: solo los mínimos.
alter table cam_redaccion.publicaciones drop constraint if exists publicaciones_title_check;
alter table cam_redaccion.publicaciones add constraint publicaciones_title_check check (char_length(title) >= 3);
alter table cam_redaccion.publicaciones drop constraint if exists publicaciones_prompt_check;

alter table public.ae_opinions drop constraint if exists ae_opinions_title_check;
alter table public.ae_opinions add constraint ae_opinions_title_check check (char_length(btrim(title)) >= 5);
alter table public.ae_opinions drop constraint if exists ae_opinions_summary_check;
alter table public.ae_opinions drop constraint if exists ae_opinions_body_check;
alter table public.ae_opinions add constraint ae_opinions_body_check check (char_length(btrim(body)) >= 20);
