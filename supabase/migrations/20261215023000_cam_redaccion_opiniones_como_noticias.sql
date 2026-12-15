-- Opiniones de la Redacción como noticias (15 dic 2026). Eduard: «Cuando publico desde la
-- nueva feature de publicar no sale como las anteriores publicaciones con los likes…
-- haz que todas las noticias tengan las secciones que ya tenían».
--
-- La Redacción guardaba las opiniones en ae_opinions, que se leen en una ventana aparte sin
-- Me gusta, Copiar enlace, Comentarios ni «Sigue leyendo». Desde ahora una opinión se publica
-- en public.articles como cualquier noticia de su deporte (NFL, Fútbol…), con la firma del
-- admin, y se lee en el mismo lector que las demás.
--
-- Las opiniones que ya había publicado la Redacción pasan a articles con el MISMO id (así los
-- enlaces ?opinion=<id> que ya salieron en las redes abren la noticia), su fecha, su foto y
-- sus lecturas. La copia en ae_opinions se borra para que no salga dos veces.

-- Texto sin etiquetas → un párrafo por línea, igual que articleHtml() de la Redacción.
create or replace function cam_redaccion.texto_a_html(p text)
returns text
language sql
immutable
set search_path to ''
as $$
  select case
    when coalesce(p, '') ~ '^\s*<(p|h[1-6]|ul|ol|blockquote)[\s>]' then p
    else coalesce((
      select string_agg('<p>' || replace(replace(replace(btrim(l), '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || '</p>', '' order by n)
        from regexp_split_to_table(coalesce(p, ''), '\s*\n\s*') with ordinality t(l, n)
       where btrim(l) <> ''), '')
  end
$$;
revoke all on function cam_redaccion.texto_a_html(text) from public;

do $migration$
declare
  fn constant text := 'public.cam_redaccion_publicar(jsonb)';
  d text;
  f jsonb;
begin
  d := pg_get_functiondef(fn::regprocedure);
  for f in select * from jsonb_array_elements(jsonb_build_array(
    -- 1. La opinión toma la categoría de su deporte y su texto pasa a HTML.
    jsonb_build_array(
      $$    if v_sport is null or v_sport not in ('nfl', 'futbol', 'colegial', 'ciclismo', 'tenis') then
      raise exception 'Deporte de la opinión no válido';
    end if;
  end if;$$,
      $$    if v_sport is null or v_sport not in ('nfl', 'futbol', 'colegial', 'ciclismo', 'tenis') then
      raise exception 'Deporte de la opinión no válido';
    end if;
    -- 15 dic: la opinión sale como una noticia más de su deporte (Me gusta, Compartir,
    -- Copiar enlace, Comentarios y «Sigue leyendo»), con la firma del admin.
    v_category := case v_sport when 'nfl' then 'NFL' when 'futbol' then 'Fútbol'
      when 'colegial' then 'Fútbol Americano Colegial' when 'ciclismo' then 'Ciclismo' else 'Tenis' end;
    v_body := cam_redaccion.texto_a_html(v_body);
  end if;$$),
    -- 2. Ya no se usa ae_publish_opinion: todo va a public.articles.
    jsonb_build_array(
      $$  if v_kind = 'opinion' then
    v_opinion := public.ae_publish_opinion(v_sport, v_title, v_summary, v_body, v_author, v_cover,
      coalesce((p->>'image_focus_x')::int, 50), coalesce((p->>'image_focus_y')::int, 50), false, true);
    v_link := 'https://camsports.github.io/?opinion=' || v_opinion;
  else
    insert into public.articles$$,
      $$  begin
    insert into public.articles$$),
    jsonb_build_array(
      $$    v_link := 'https://camsports.github.io/?article=' || v_article;
  end if;$$,
      $$    v_link := 'https://camsports.github.io/?article=' || v_article;
  end;$$)
  )) loop
    if (char_length(d) - char_length(replace(d, f->>0, ''))) / char_length(f->>0) <> 1 then
      raise exception 'cam_redaccion_opiniones_como_noticias: el texto no aparece una sola vez: %', left(f->>0, 90);
    end if;
    d := replace(d, f->>0, f->>1);
  end loop;
  execute d;
end
$migration$;

-- Pasar las opiniones que ya publicó la Redacción.
do $mover$
declare
  r record;
begin
  -- Sin aviso automático en redes: ya salieron desde la Redacción.
  perform set_config('cam.redaccion', 'on', true);
  for r in
    select o.*, p.id as pub_id, p.created_by as pub_by
      from public.ae_opinions o
      join cam_redaccion.publicaciones p on p.opinion_id = o.id
     where p.kind = 'opinion' and p.undone_at is null and p.article_id is null
       and not exists (select 1 from public.articles a where a.id = o.id)
  loop
    insert into public.articles (id, title, category, author, image, summary, body, football_team, featured,
                                 is_public, image_focus_x, image_focus_y, created_by, created_at)
    values (r.id, r.title,
            case r.sport when 'nfl' then 'NFL' when 'futbol' then 'Fútbol'
              when 'colegial' then 'Fútbol Americano Colegial' when 'ciclismo' then 'Ciclismo' else 'Tenis' end,
            r.author, r.image, coalesce(r.summary, ''), cam_redaccion.texto_a_html(r.body), null, false,
            r.is_published, r.image_focus_x, r.image_focus_y, coalesce(r.created_by, r.pub_by), r.created_at);

    insert into public.ae_article_views (article_id, views, updated_at)
    select r.id, v.views, v.updated_at from public.ae_opinion_views v where v.opinion_id = r.id
    on conflict (article_id) do update set views = public.ae_article_views.views + excluded.views;

    update cam_redaccion.publicaciones
       set article_id = r.id, opinion_id = null, link = 'https://camsports.github.io/?article=' || r.id
     where id = r.pub_id;

    delete from public.ae_opinions where id = r.id;
  end loop;
end
$mover$;
