# Carga rápida y mucha gente a la vez (24 dic 2026)

Pedido de Eduard: quitar lo que se carga y no sirve, que lo demás cargue con sentido y que, si entra
mucha gente a la vez, nada falle. El diseño no cambia.

## Cómo carga ahora
1. `assets/cam-red.js` va el primero en `<head>`. Todas las peticiones a Supabase pasan por él
   (`createClient(..., {...window.camRed?.options})`). Los módulos piden sus datos como siempre.
2. Sin cuenta, pide `cam_portada('inicio')`: una respuesta con todo lo que Inicio necesita. Al entrar en
   NFL, Fútbol o Takes, `cam_portada('deportes')`. Con cuenta, cada dato va en directo.
3. Lo que piden varios módulos a la vez sale una sola vez (4 s; «¿quién soy?», 10 s).
4. Guardar, votar o publicar pasa tal cual, una sola vez, y borra lo leído antes.
5. Si la base no contesta: un reintento y, si sigue mal, la copia de emergencia (la del navegador o
   `assets/respaldo/*.json`, que se genera al publicar). Solo sin cuenta.
6. `cam-live-updates.js` hace la única pregunta por minuto. El canal `site` avisa de textos, fotos y tamaños.

## La base (`20261224120107_cam_portada_rapida.sql`)
- `cam_rapida.lecturas`: qué se prepara. `clave` es el nombre que arma `nameOf()` en `cam-red.js`.
- `cam_rapida.preparar()`: tarea `cam-portada-rapida`, cada minuto; no hace nada si no hubo cambios
  (como mucho cada 4,5 min). Lee como visitante sin cuenta (`role anon`): nunca entra nada privado.
- `public.cam_portada(parte)`: entrega lo preparado. Si tiene más de 10 minutos, `null` y la web pide directo.
- Los partidos avisan de cambios solo si algo cambió de verdad (antes, en cada sincronización).

**Si cambias una consulta de la web** (columnas, orden, límite) y es de las preparadas, actualiza su fila en
`cam_rapida.lecturas` con una migración. Si se olvida no se rompe nada: esa consulta vuelve a salir directa.
Una función RPC nueva de solo lectura se añade a `READS` en `cam-red.js`; si no, se trata como si guardara.

Ver si va bien: `select parte, hecha, length(cuerpo), avisos from cam_rapida.portadas;` (`avisos` debe ser `[]`).

Quitarla: `select cron.unschedule('cam-portada-rapida'); drop function public.cam_portada(text); drop schema
cam_rapida cascade;`. La web sigue funcionando con las consultas de siempre.

## Lo que se publica (`scripts/build-publicacion.mjs`)
«Publish CAM Sports» lo ejecuta sobre una copia: JavaScript sin comentarios, estilos sin reglas que ya no
pueden aplicarse (`scripts/css-podar.mjs`), huella de contenido en cada archivo, copia de emergencia y sin
pruebas, SQL ni documentos. Si falla, se publica la versión normal. **El código fuente no se toca**: se
sigue editando igual. Una clase de CSS cuenta como viva si su nombre aparece en el HTML o el JS, entero o
armado por trozos (`'ae-' + algo`). Si viene solo de la base de datos, menciónala en el JS.

## Picks › Resultados (31 dic 2026)
Ya no se lee en Inicio: `loadSettleHistory()` espera a que se abra Picks y, hecho eso, no repite la lectura
entera en un minuto (votar solo actualiza «Los tuyos»). De la portada aprovecha la lista de días y el récord
(la consulta del antiguo «Pick histórico»). La fila `picks_historial` aún prepara los Picks del último día, que
ahora se piden por varios días a la vez: sobra y se puede quitar en la próxima migración que toque `lecturas`.

## No volver a hacer
- Leer medidas (`getClientRects`, `scrollLeft`, `getComputedStyle`) dentro de un `MutationObserver` o de un
  bucle que también escribe: `ae-site-images.js` recalculaba la página entera más de 30 veces por visita.
- Logotipo de 1760 px (433 KB) en la página: `cam-sports-logo-carga.webp` (704 px, 54 KB). El grande queda para
  las imágenes que se comparten.
- Un `setInterval` que consulte la base: usa `cam:live-*`.

## Pruebas
`node tests/cam-red.mjs` (compartir, portada, escribir una vez, base caída, avisos) y `npm run test:performance`.
