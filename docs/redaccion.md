# Redacción · publicar todo a partir de una frase (9 dic 2026)

Página solo para los administradores: **https://camsports.github.io/redaccion/**
(también desde «Publicar» → «Redacción: dictar y publicar todo»). Se puede añadir
a la pantalla de inicio del teléfono como app.

## Qué hace
1. El administrador escribe o dicta lo que quiere publicar («Power Rankings de la
   semana 14: 1. 49ers…», una noticia o una opinión). Puede añadir una foto.
2. **Preparar**: con la clave de Claude conectada, la función `cam-redaccion`
   convierte el texto en un paquete (título, entradilla, nota, frases del carrusel,
   textos de X/Instagram/TikTok). Sin clave, el modo guiado entiende listas
   numeradas y notas con el título en la primera línea. Si falta algo (un puesto del
   ranking), pregunta solo eso.
3. **Vista previa** en una pantalla: portada de la nota, carrusel (Instagram 4:5 y
   TikTok 9:16), los diez del ranking o las ideas del carrusel, textos de cada red,
   redes y hora. Todo se puede tocar; las fotos se redibujan solas.
4. **Publicar**: sube las fotos a `article-images/redaccion/<id>/`, publica la nota
   (y el Power Ranking, si lo es) y deja las redes en la cola de `cam_social` para
   10 minutos después (o la hora programada). Mientras no salgan, **Deshacer redes**;
   también **Quitar de la web** (si era un ranking y nadie lo cambió, vuelve el anterior).

## Redactar como nota o dejarla como se escribió (12 dic)
- En la página: «El texto de la nota» → **Que la redacte como nota** (por defecto; Claude la
  escribe con estilo periodístico de CAM Sports, con la opinión y los datos del admin) o
  **Dejarla como la escribí** (las palabras del admin tal cual; Claude solo pone título,
  frases del carrusel y textos de redes). La elección se recuerda en el teléfono.
- En modo literal la página además fuerza el texto: el cuerpo de la nota son los párrafos
  escritos (sin la primera línea si es el título); en rankings, el texto de cada equipo del
  modo guiado si coincide el equipo.

## Ilustración al óleo (12 dic)
- Con la clave de Google (Gemini) en «Conexiones», al llegar a la vista previa se pinta
  sola una ilustración al óleo (2 imágenes: 16:9 y 9:16, unos 3 centavos de dólar cada
  una; Google no tiene nivel gratis para imágenes, hay que activar la facturación).
- Escena: la propone Claude (`escena`, en inglés) o una genérica por deporte. El prompt
  pide paleta azul noche/crema/dorado, calma, espacio para texto y **sin texto, logos ni
  personas reconocibles**. Las imágenes llevan la marca de agua invisible SynthID de Google.
- Va de fondo en la portada y el cierre del carrusel (con velo azul) y como foto de la nota
  (limpia; en rankings con velo, título y podio). La foto propia del admin tiene prioridad.
- «Otra ilustración», «Quitarla/Ponerla». La función no guarda nada: devuelve base64.
- Modelos (mismo precio): `gemini-nano-banana-3`, luego 2.1, 3.1-flash-lite-image…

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
  `cam_anthropic_api_key`, `cam_buffer_api_key` y `cam_gemini_api_key` (migración
  `20261212194811_cam_redaccion_imagenes.sql`). Guardar la de Buffer reactiva
  `cam_social.settings.enabled` y cancela lo que llevaba más de 6 h en cola.
- Cola de redes: `x_only_delivery` deja pasar Instagram/TikTok **solo** para eventos
  `redaccion:%` (lo automático sigue siendo solo X, decisión del 9 nov);
  `dispatch()` envía a Buffer las fotos en orden (Instagram `type: post`, TikTok
  con `title`); `capture()` no duplica el aviso automático cuando publica la Redacción.
- `{enlace}` en los textos se cambia por el enlace de la nota (X lo cuenta como 23).

## Función `cam-redaccion` (verify_jwt = false; comprueba la sesión y `editors`)
- `preparar`: Claude (`claude-sonnet-5-5`, con respaldo) con una herramienta
  `paquete` obligatoria; contexto: equipos NFL, clubes de Champions y rankings vigentes.
  Regla: no inventar datos.
- `ilustrar`: Gemini, dos imágenes en paralelo; errores claros si falta facturación.
- `conectar`: comprueba la clave (Anthropic `/v1/models`, Buffer `account`, Google
  `/v1beta/models`) y la guarda.

## Pruebas
`python3 -B tests/redaccion.py [--shots DIR]` (Chromium, Supabase falso, sin red).
