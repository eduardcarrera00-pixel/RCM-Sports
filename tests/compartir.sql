-- tests/compartir-sql.sh: la nota con dirección reservada, sin ella, repetida o mal escrita, y la espera de Buffer.
do $t$
declare base jsonb := jsonb_build_object('kind','noticia','title','Una nota de prueba','summary','x','body','<p>Texto de prueba suficiente.</p>','author','Eduard','category','NFL','networks','[]'::jsonb);
  reserva constant text := '11111111-2222-4333-8444-555555555555'; r jsonb; otra jsonb;
begin
  r := public.cam_redaccion_publicar(base || jsonb_build_object('article_id', reserva));
  assert r->>'article_id' = reserva and r->>'link' = 'https://camsports.github.io/?article=' || reserva, 'la reserva no se usó: ' || r;
  assert (select count(*) from public.articles where id = reserva::uuid and title = 'Una nota de prueba' and category = 'NFL' and is_public) = 1, 'la nota no quedó bien guardada';
  -- La misma otra vez: sale con otra dirección y la primera no cambia.
  otra := public.cam_redaccion_publicar(base || jsonb_build_object('article_id', reserva, 'title', 'Otra nota distinta'));
  assert otra->>'article_id' <> reserva and (select title from public.articles where id = reserva::uuid) = 'Una nota de prueba', 'pisó una nota publicada';
  -- Sin reserva, vacía o mal escrita: como siempre.
  assert (public.cam_redaccion_publicar(base)->>'article_id') is not null, 'sin reserva';
  assert (public.cam_redaccion_publicar(base || '{"article_id":null}')->>'article_id') is not null, 'reserva nula';
  assert (public.cam_redaccion_publicar(base || '{"article_id":"../../x"}')->>'article_id') is not null, 'reserva mal escrita';
  assert (select count(*) from public.articles) = 5, 'faltan notas';
  -- Redes: el enlace del texto es el de la nota y a Buffer se le espera 45 segundos.
  r := public.cam_redaccion_publicar(base || jsonb_build_object('article_id', '11111111-2222-4333-8444-666666666666', 'networks', '["instagram"]'::jsonb,
    'images', '{"instagram":["https://a/1.jpg","https://a/2.jpg"]}'::jsonb, 'texts', '{"instagram":"Léela en {enlace}"}'::jsonb));
  perform cam_social.dispatch();
  assert (select count(*) from net.enviado where espera = 45000 and url = 'https://api.buffer.com' and body->'variables'->'input'->>'text' = 'Léela en https://camsports.github.io/?article=11111111-2222-4333-8444-666666666666') = 1, 'Buffer: ' || coalesce((select json_agg(e)::text from net.enviado e), 'nada');
  assert (select status from cam_social.deliveries) = 'submitting', 'la entrega no salió';
end $t$;
