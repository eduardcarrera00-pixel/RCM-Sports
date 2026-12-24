-- Comentarios de noticias: nadie puede cambiar la firma ni la fecha (24 dic 2026).
-- Antes, una cuenta podía editar su propio comentario y poner otro nombre en `author`
-- u otra fecha en `created_at`: el disparador del nombre solo corre al publicar.
-- Ahora solo se puede editar el texto, y al publicar la fecha la pone la base.
revoke update on public.comments from authenticated;
grant update (body) on public.comments to authenticated;
revoke insert on public.comments from authenticated;
grant insert (article_id, parent_id, user_id, author, body) on public.comments to authenticated;
