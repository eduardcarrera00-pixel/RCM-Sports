# Redacción · publicar todo a partir de una frase (9 dic 2026)

Página solo para los administradores: **https://camsports.github.io/redaccion/**
(también desde «Publicar» → «Redacción: dictar y publicar todo»). Se puede añadir
a la pantalla de inicio del teléfono como app.

## Qué hace
1. El administrador escribe o dicta lo que quiere publicar («Power Rankings de la
   semana 14: 1. 49ers…», una noticia o una opinión). Puede añadir una foto.
2. **Preparar**: con la cuenta gratis de Cloudflare (o la clave de Claude, opcional y
   de pago) conectada, la función `cam-redaccion` convierte el texto en un paquete
   (título, entradilla, nota, frases del carrusel, textos de X/Instagram/TikTok).
   Sin nada conectado, el modo guiado entiende listas
   numeradas y notas con el título en la primera línea. Si falta algo (un puesto del
   ranking), pregunta solo eso.
3. **Vista previa** en una pantalla: portada de la nota, carrusel (Instagram 4:5 y
   TikTok 9:16), los diez del ranking o las ideas del carrusel, textos de cada red,
   redes y hora. Todo se puede tocar; las fotos se redibujan solas.
4. **Publicar**: sube las fotos a `article-images/redaccion/<id>/`, publica la nota
   (y el Power Ranking, si lo es) y deja las redes en la cola de `cam_social` para
   10 minutos después (o la hora programada). Mientras no salgan, **Deshacer redes**;
   también **Quitar de la web** (si era un ranking y nadie lo cambió, vuelve el anterior).

## Todo gratis con Cloudflare Workers AI (12 dic, «No dinero»)
- Una cuenta gratis de Cloudflare (sin tarjeta) da 10.000 «neuronas» al día, que se
  renuevan a medianoche UTC. Una publicación gasta unas 700 (≈400 la escritura con
  Llama 3.3 70B y ≈335 las dos ilustraciones con FLUX.2 [klein]): unas 13 al día.
- Se conecta en Redacción → Conexiones → «Cloudflare · gratis»: Account ID + token de
  Workers AI (dash.cloudflare.com → Workers AI → «Use REST API» → «Create a Workers AI
  API Token»). Se comprueba con `/ai/models/search` y se guarda en Vault como
  `cam_cloudflare_ai` = `accountId:token`.
- Si se acaba el cupo del día, la página lo dice y se puede publicar con las plantillas
  (sin ilustración) y con el modo guiado.
- Claude queda **opcional** (de pago): si su clave está, escribe Claude en vez de Llama.
- Google/Gemini se quitó (no tiene nivel gratis para imágenes). La clave
  `cam_gemini_api_key` ya no se usa.

## Redactar como nota o dejarla como se escribió (12 dic)
- En la página: «El texto de la nota» → **Que la redacte como nota** (por defecto; la
  escribe con estilo periodístico de CAM Sports, con la opinión y los datos del admin) o
  **Dejarla como la escribí** (las palabras del admin tal cual; solo se escriben título,
  frases del carrusel y textos de redes). La elección se recuerda en el teléfono.
- En modo literal la página además fuerza el texto: el cuerpo de la nota son los párrafos
  escritos (sin la primera línea si es el título); en rankings, el texto de cada equipo del
  modo guiado si coincide el equipo.

## Ilustración al óleo (12 dic)
- Con Cloudflare conectado, al llegar a la vista previa se pinta sola la ilustración
  **tomando como base las pinturas de CAM Sports** (pedido de Eduard, 12 dic: «que las
  fotos que hay sean la base»): FLUX.2 [klein] 4B con referencias de
  `assets/redaccion-base/` (≤512 px: `terraza-noche`, `arco-noche`, `arco-balones`;
  `terraza-dia` queda lista para un modo de día). Se pinta una ancha 1536×864 y una alta
  1024×1536 (≈335 neuronas) con la misma terraza de arcos y balaustrada, y entre los
  arcos la escena de la nota. Si FLUX.2 falla, respaldo con FLUX.1 schnell sin base.
- Escena: la propone quien escribe (`escena`, en inglés: lo que se ve desde la terraza)
  o una genérica por deporte. Sin texto, logos, colores de equipos ni personas
  reconocibles (siluetas lejanas de espaldas).
- Va de fondo en la portada y el cierre del carrusel (con velo azul) y como foto de la nota
  (limpia; en rankings con velo, título y podio). La foto propia del admin tiene prioridad.
- «Otra ilustración», «Quitarla/Ponerla». La función no guarda nada: devuelve base64.

## Fotos (`assets/cam-redaccion-slides.js`)
Plantillas fijas: azul noche con montañas, crema y dorado, Playfair Display y Libre
Baskerville. Sin colores de equipos (regla del 3 dic).
- Power Rankings (6): portada con podio · n.º 1 · 2–4 · 5–7 · 8–10 · cierre.
- Noticia / Opinión (4–6): portada (con la foto, si hay) · una idea por foto · cierre.
- Portada 16:9 (1600×900) para la nota y para X. Con foto propia, la foto limpia.
- Escudos de ESPN/UEFA solo si llegan con permiso CORS; si no, la abreviatura.

## Base de datos (`supabase/migrations/20261209152652_cam_redaccion.sql`)
- `cam_redaccion.publicaciones`: cada paquete (quién, lo que dijo, fotos, textos, redes).
- `cam_redaccion_publicar(p)`, `cam_redaccion_deshacer(id, quitar_web)`,
  `cam_redaccion_estado()`: solo editores (`rcm_is_editor()`).
- `cam_redaccion_secret(_set)`: solo `service_role` (la función). Claves en Vault:
  `cam_anthropic_api_key`, `cam_buffer_api_key` y `cam_cloudflare_ai` (migración
  `20261212200001_cam_redaccion_cloudflare.sql`). Guardar la de Buffer reactiva
  `cam_social.settings.enabled` y cancela lo que llevaba más de 6 h en cola.
- Cola de redes: `x_only_delivery` deja pasar Instagram/TikTok **solo** para eventos
  `redaccion:%` (lo automático sigue siendo solo X, decisión del 9 nov);
  `dispatch()` envía a Buffer las fotos en orden (Instagram `type: post`, TikTok
  con `title`); `capture()` no duplica el aviso automático cuando publica la Redacción.
- `{enlace}` en los textos se cambia por el enlace de la nota (X lo cuenta como 23).

## Función `cam-redaccion` (verify_jwt = false; comprueba la sesión y `editors`)
- `preparar`: Claude (`claude-sonnet-5-5`, con respaldo) con la herramienta `paquete`
  si su clave está; si no, Llama 3.3 70B de Cloudflare en modo JSON con el mismo esquema
  (y un segundo intento pidiendo el JSON en texto). Contexto: equipos NFL, clubes de
  Champions y rankings vigentes. Regla: no inventar datos.
- `ilustrar`: FLUX.2 [klein] 4B (multipart, con las bases de CAM Sports) y respaldo FLUX.1
  schnell; aviso claro si se acabó el cupo del día (429).
- `conectar`: comprueba la clave (Cloudflare `/ai/models/search`, Buffer `account`,
  Anthropic `/v1/models`) y la guarda.

## Pruebas
`python3 -B tests/redaccion.py [--shots DIR]` (Chromium, Supabase falso, sin red).
