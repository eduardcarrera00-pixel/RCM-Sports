-- Liga CAM · mínimo de las quinielas: 10 partidos al mes (23 dic 2026, pedido de Eduard).
-- Antes: la mitad de los partidos ya terminados, sin tope (el 23 dic, 22 en NFL y 49 en
-- Fútbol). Quien llegaba a mitad de mes ya no podía clasificar. Ahora esa mitad tiene un
-- tope de 10: los primeros días basta con la mitad de lo jugado y desde el partido 20 son
-- siempre 10. La tabla ordena por puntos totales, así que jugar poco no da ventaja.
-- Picks no cambia (5). Los puntos, los ascensos y los descensos, tampoco.
--
-- Se cambia solo esa línea de cam_competitive.refresh_month, sobre la función que está en
-- producción (así no se pisa nada más), y se rehace la tabla del mes abierto.
begin;

do $migration$
declare
  v_def text := pg_get_functiondef('cam_competitive.refresh_month(date)'::regprocedure);
  v_old constant text := 'needed:=greatest(c.minimum,ceil(n*.5));';
  v_new constant text := 'needed:=greatest(c.minimum,least(10,ceil(n*.5)));';
begin
  -- Las dos quinielas (NFL y Fútbol) llevan la misma línea.
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 2 then
    raise exception 'refresh_month no es la esperada: revisar antes de aplicar';
  end if;
  execute replace(v_def, v_old, v_new);
end
$migration$;

select cam_competitive.refresh_month(date_trunc('month', now() at time zone 'America/Toronto')::date);

commit;

-- Deshacer: el mismo bloque con v_old y v_new cambiados de sitio.
