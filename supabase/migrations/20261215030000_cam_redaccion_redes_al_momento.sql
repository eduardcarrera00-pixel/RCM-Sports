-- Redacción: redes al momento y sin canción (15 dic 2026). Eduard: «cuando hagamos una
-- publicación, que se comparta en todas las redes sociales y que no tenga ninguna música…
-- se suba tanto a Instagram como a TikTok y ya luego nosotros podemos agregarle la música…
-- cuando pongamos publicar desde la página de CAM Sports, tiene que publicarse también en
-- directo en las redes sociales».
--
-- 1. Sin aviso de Buffer al teléfono: Instagram y TikTok salen siempre solos (el aviso para
--    elegir la canción fallaba porque ningún teléfono tiene la app de Buffer con avisos).
-- 2. «Ahora» ya no espera 10 minutos: las redes quedan listas al publicar y la cola
--    (cam-social-dispatch, cada minuto) las manda enseguida. Programar sigue igual.

create or replace function cam_redaccion.aviso(p jsonb, p_networks text[])
returns jsonb
language sql
immutable
set search_path to ''
as $$
  select '[]'::jsonb
$$;

do $migration$
declare
  fn text;
  d text;
  f jsonb;
begin
  foreach fn in array array['public.cam_redaccion_publicar(jsonb)', 'public.cam_redaccion_publicar_quiniela(jsonb)'] loop
    d := pg_get_functiondef(fn::regprocedure);
    for f in select * from jsonb_array_elements(jsonb_build_array(
      jsonb_build_array(
        $$v_at := coalesce(nullif(p->>'social_at', '')::timestamptz, now() + interval '10 minutes');$$,
        $$v_at := coalesce(nullif(p->>'social_at', '')::timestamptz, now());$$),
      jsonb_build_array(
        $$if v_at < now() + interval '2 minutes' then v_at := now() + interval '2 minutes'; end if;$$,
        $$if v_at < now() then v_at := now(); end if;$$)
    )) loop
      if (char_length(d) - char_length(replace(d, f->>0, ''))) / char_length(f->>0) <> 1 then
        raise exception 'cam_redaccion_redes_al_momento: en % el texto no aparece una sola vez: %', fn, left(f->>0, 90);
      end if;
      d := replace(d, f->>0, f->>1);
    end loop;
    execute d;
  end loop;
end
$migration$;

-- Lo que esté todavía en cola con aviso sale también solo.
update cam_social.events e
   set payload = jsonb_set(e.payload, '{aviso}', '[]'::jsonb)
 where e.source_table = 'redaccion'
   and coalesce(e.payload->'aviso', '[]'::jsonb) <> '[]'::jsonb
   and exists (select 1 from cam_social.deliveries d where d.event_key = e.event_key and d.status = 'queued');
