# Redacción · publicar todo a partir de una frase (9 dic 2026)

Página solo para los administradores: **https://camsports.github.io/redaccion/**
(el botón «Publicar» (+) de la web lleva aquí directamente desde el 17 dic 2026; el
formulario viejo «Publicar Nuevo Artículo» ya no se usa para publicar, solo para
«Editar publicación» de una nota existente). Se puede añadir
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
   **al momento** desde el 15 dic (antes 10 minutos después; o la hora programada).
   La cola (`cam-social-dispatch`) las manda en menos de un minuto. Mientras no salgan, **Deshacer redes**;
   también **Quitar de la web** (si era un ranking y nadie lo cambió, vuelve el anterior).
5. **Compartir el enlace** (2 ene): en «Publicado», con su foto y su título desde el primer minuto (`docs/compartir-notas.md`).

## Opiniones = noticias (15 dic)
Pedido de Eduard: lo publicado desde la Redacción debe salir como las demás publicaciones
(Me gusta, Compartir, Copiar enlace, Comentarios y «Sigue leyendo»). Una **opinión** ya no
va a `ae_opinions` (ventana aparte, sin esas secciones): `cam_redaccion_publicar` la guarda
en `public.articles` con la categoría de su deporte (NFL, Fútbol…) y la firma del admin, y
devuelve un enlace `?article=`. El texto va en HTML (`articleHtml`); si llega sin etiquetas,
`cam_redaccion.texto_a_html` lo pasa a párrafos. Migración
`20261215023000_cam_redaccion_opiniones_como_noticias.sql`: también movió las 2 opiniones
ya publicadas (Bears/Soldier Field y Cruz Azul) a `articles` con el **mismo id**, fecha, foto
y lecturas. Los enlaces `?opinion=<id>` que ya salieron en redes abren esa noticia
(`openDeepLink` en `ae-opinions.js`); las dos primeras versiones que un admin borró al volver
a publicar la misma nota (Bears `bf6ac2ca…`, Cruz Azul `ad971667…`) llevan a la vigente
(`REPUBLISHED`), y su enlace del historial de la Redacción también; si no existe, «No encontramos esta publicación».
Prueba: `python3 -B tests/opinion-como-noticia.py`. Desde el 17 dic 2026 ya no hay
«Escribir opinión» en la web: las opiniones nuevas salen de la Redacción. El editor de
`ae_opinions` queda solo para Editar/Borrar las que ya existían. Prueba del botón:
`python3 -B tests/publicar-redaccion.py`.

## Todo gratis con Cloudflare Workers AI (12 dic, «No dinero»)
- Una cuenta gratis de Cloudflare (sin tarjeta) da 10.000 «neuronas» al día, que se
  renuevan a medianoche UTC. Desde el 13 dic una publicación gasta unas 200 (≈60–75 la
  escritura con Mistral Small 3.1 y ≈115 por ilustración con FLUX.2 [klein]): decenas al día.
- Se conecta en Redacción → Conexiones → «Cloudflare · gratis»: Account ID + token de
  Workers AI (dash.cloudflare.com → Workers AI → «Use REST API» → «Create a Workers AI
  API Token»). Se comprueba con `/ai/models/search` y se guarda en Vault como
  `cam_cloudflare_ai` = `accountId:token`.
- Si se acaba el cupo del día, la página lo dice y se puede publicar con las plantillas
  (sin ilustración) y con el modo guiado.
- **Nunca se queda en el error (13 dic)**: si la escritura gratis no contesta, tarda
  demasiado o se acabó el cupo, «Preparar publicación» sigue con el texto del admin tal
  cual (como el modo guiado) y lo avisa arriba de la vista previa. Solo la sesión o el
  permiso (401/403) paran con error.
- Claude queda **opcional** (de pago): si su clave está, escribe Claude en vez de los
  modelos gratis.
- Google/Gemini se quitó (no tiene nivel gratis para imágenes). La clave
  `cam_gemini_api_key` ya no se usa.

## Secciones (12 dic): Notas · Power Rankings · Quiniela · Partido (21 dic)
Pestañas arriba (se recuerdan en el teléfono: `cam_redaccion_seccion`).
- **Notas**: lo de siempre (escribir o dictar; noticia, opinión o ranking dictado).
- **Power Rankings**: NFL o Fútbol (Champions). Desde el 23 dic es «la mesa de los diez» (ver abajo).
- **Quiniela** (NFL, de los admins): migración `20261212203239_cam_redaccion_quiniela.sql`.
  - `cam_redaccion_quiniela(p_week)`: la jornada (por defecto la primera sin terminar),
    sus partidos (`open` = se puede elegir), y por admin sus elecciones, el récord de la
    semana previa, el de la jornada y el total antes/después.
  - Admins de la imagen: `cam_redaccion.quiniela_admins` (Eduard, Adrián, Marco, en ese orden).
  - Elegir: `cam_redaccion_quiniela_elegir(user, game, team)` guarda en `cam_nfl_picks`
    (cuenta en la clasificación, como las semanas 7–9) con las reglas de cierre de la web.
    Un admin puede elegir por otro (queda en `cam_nfl_audit`, acción `redaccion_admin_pick`).
  - Récord total: los admins llevan su propia cuenta. El total de la imagen (corregible a
    mano) se guarda en `cam_redaccion.quiniela_records` como «hasta la jornada N»
    (`cam_redaccion_quiniela_records`) y las jornadas siguientes suman desde ahí.
  - **17 dic** (migración `20261217140000_cam_redaccion_quiniela_semana.sql`): el récord de
    la semana (semana previa, o la jornada con resultados) es `cam_redaccion.nfl_week` =
    total hasta esa jornada − total hasta la anterior (sin récords guardados, igual que
    antes: lo de la web). Al descargar o publicar, la página manda también `week_won` /
    `week_lost` y la función guarda el total hasta la jornada anterior (total − semana).
    Base cargada a mano el 17 dic con la foto oficial de la jornada 14 (récords de la 13:
    8-6, 9-5, 9-5; totales 72-28, 60-40, 75-25) y sus resultados (Eduard 11-4, Adrián 11-4,
    Marco 12-3): filas de las jornadas 12, 13 y 14.
  - Imagen: `CamStandingsShare.adminWeek()` (en `assets/cam-standings-share.js`): la misma
    ficha que las publicaciones de Instagram («Quiniela NFL», «Pronósticos jornada N»,
    columnas EDUARD/ADRIÁN/MARCO, récord semana previa y total, «Participa con tus amigos
    para competir contra los Admins»). Con todos los partidos terminados: «Resultados» con ✓/✗.
  - En la foto de TikTok (1080 × 1920), la tabla aprovecha el espacio a la izquierda
    de los botones. El logo queda debajo del buscador y el enlace por encima de la
    descripción. El texto sugerido empieza con la pregunta porque TikTok ya muestra
    el título de la jornada. La vista previa, la descarga y la publicación usan la misma ficha.
  - Descargar (4:5 o 9:16) o publicar: `cam_redaccion_publicar_quiniela` (kind `quiniela`,
    sin nota en la web; 4:5 a Instagram y X, 9:16 a TikTok; misma cola y «Deshacer redes»).
  - **La publicación del grupo** (23 dic, Eduard: «cuando subamos la quiniela de los admins crea
    otra publicación… desliza para ver si les ganas a los admins»): al publicar la quiniela sale
    otra, cinco minutos después y en las mismas redes, con tres fotos: «¿Ya creaste tu grupo?»
    (el podio de Perfil › Grupo) → la quiniela de los admins → «Arma tu grupo» en tres pasos.
    A X van las dos primeras. Con la jornada terminada habla en pasado («les ganaste»).
    - Dibujo: `CamStandingsShare.adminGroup()` (mismo fondo y letras que `adminWeek`).
    - Casilla «Publicar también la del grupo» (encendida; se recuerda en el teléfono), textos
      editables y «Guardar las 3 fotos».
    - Usa `cam_redaccion_publicar_quiniela` (admite hasta 4 fotos) con `quiniela: {grupo: true}`:
      sin cambios en la base. Las fotos se suben antes de publicar nada; si la segunda falla,
      «Publicado» lo dice y deja reintentar solo esa. Cada una tiene su «Deshacer».

## Partido: las notas por líneas (21 dic)
Pestaña **Partido** (`assets/cam-redaccion-partido.js`, `kind: 'partido'`). Se escribe el
resultado, se ponen las notas en la cancha (abajo) o se pegan como salgan (nombre y nota en
una línea, el texto debajo; «Suplentes» a media lista; el entrenador al final; «MVP» junto a
la nota) y se elige el sistema. Sin función ni base nuevas: sale como noticia de Fútbol con `cam_redaccion_publicar`.
- **Fotos** (desde el 23 dic · Eduard: «que hasta la última foto la gente siga con la
  curiosidad», «de ahora en adelante cuando subamos las notas que sea este formato»; `plan`):
  1. Quién jugó («FC Barcelona vs Real Sociedad»), cada equipo con su camiseta y el resultado en
     medio (`scoreboard`), sin cancha, y tres camisetas de ese equipo con nota y sin nombre: una del medio, la más alta y la más baja (7 · 10 · 4 en
     el Barça 3-0). Son notas de verdad de ese partido (`teaserOf`). «¿Quiénes fueron las
     claves del partido?» (`ASK`) y «Swipe para ver las notas». Sin goleadores: delatan al mejor.
  2. La nota más baja, sola. 3. Portero y defensas. 4. Suplentes. 5. Medios y delanteros.
  6. El entrenador; con la nota más alta, «El primer diez no jugó». 7. Segundo y tercero, con
     el primero tapado. 8. El mejor, con el once en la pizarra y la pregunta en grande.
  - Cada foto cierra con lo que falta (`hintOf`) y al pie se llena el once (`knownAt`).
  - Los tres mejores no salen antes: su hueco es una camiseta con «?». Sin suplentes con nota
    propia o sin entrenador, esa foto no sale; con más de cinco medios y delanteros se parten
    en dos. `spread` separa nombres y camisetas en la pizarra final.
  - En las fotos y en los textos, el nombre completo del equipo (`FULL`).
- **Las camisetas de los equipos** (31 dic · Eduard: «que sean más obvios qué equipo son, pon las camisas
  de los equipos… para que se vea fácil quién juega contra quién»; `assets/cam-camisetas.js`):
  - Grandes en la primera foto y en la de X; en las demás y en la portada de la web, en el renglón de
    arriba (`matchLine`: nombre, camiseta, resultado, camiseta, nombre).
  - Las tres notas de la primera foto van en la camiseta del equipo, como un dorsal (`teamShirt`); en las
    demás fotos siguen en la dorada. Los nombres, en uno o dos renglones, lo que los deje más grandes
    (`teamNames`); la pregunta, en un renglón y más pequeña (Eduard, 31 dic, 15:20).
  - Dibujadas con código, planas, sin escudos, marcas ni publicidad. `LIST` tiene 172 equipos, un renglón
    por equipo con sus otros nombres; para añadir uno basta otro renglón. Un club nuevo en `CLUBS`
    (`cam-redaccion-once.js`) necesita el suyo: `test_partido_camisetas` avisa.
  - Va la de casa de siempre, aunque ese día jugara con otra. Si las dos se parecen (`alike`: Barça–Levante,
    Liverpool–United), cambia la del visitante: la que usó según ESPN (`boxscore.teams[].team.uniform`,
    en `partido.wear` → `pkg.uniforms`) o, sin ese dato, otra de sus colores.
  - Un equipo que no está en la lista sale liso con los colores de ESPN; escrito a mano y sin datos, crema.
- **Textos** (`syncPartido`): la misma pregunta y las notas, sin decir de quién son.
- **Diseño** (Eduard: «que no se sienta tan Claude, que sea más CAM Sports»): plano, azul
  noche, dorado y crema; camiseta con la nota (menos de 6, solo contorno), laurel para los
  mejores, greca al pie. Sin degradados, brillos, sombras ni perspectiva.
- **Vista previa**: nombre, nota, puesto (al cambiarlo se intercambia con quien estaba),
  frase de la foto y texto de la nota de cada uno; MVP; sistema (9). «✨ Mejorar los textos»
  usa `mejorar` con `para: 'nota'` y un «## Nombre» por jugador; si a uno le cambia cifras,
  le falta el subtítulo o sale larguísimo, se queda el original. Tiene «Deshacer».
- **Portada de la web** (22 dic · Eduard: «que la primera foto sea la foto con las notas ya
  puestas… al menos en la página»): la cancha tumbada en 16:9 con el once, su nota y su
  nombre (`cover`, puestos en `WIDE`). Desde el 31 dic lleva encima el renglón del partido. `wideLayout` separa las líneas si un laurel o un
  nombre largo pisa a otro y, si no caben, encoge las camisetas.
- A X van el resultado (`resultCover`, `x-1.jpg`) y la pizarra (`x-2.jpg`); a Instagram y
  TikTok, todas, con el resultado primero. En X las dos fotos se ven juntas: ahí no hay intriga.
- **Zona de TikTok** (`FORMATS.tiktok`, para todas las publicaciones): el teléfono solo
  enseña el 3:4 del centro de la foto 9:16 (y 240–1680), con el buscador encima hasta
  y 352 y los botones desde x 932. Todo va entre x 90–900 e y 384–1520.
- **La cancha y el dictado** (21 dic, tarde · Eduard: «que sea muy sencillo, que ponga por
  posición los números y que se pueda dictar también, sobre todo las alineaciones»):
  - `assets/cam-redaccion-once.js` (sin interfaz) y `showPartidoSection` (la pantalla).
    Se toca el equipo y entra su último partido con el once, el sistema, los que entraron,
    los goles y el resultado. Datos públicos de ESPN desde el teléfono (`site.api.espn.com`,
    CORS abierto): `all/teams/{id}/schedule`, `{liga}/summary?event=` y `{liga}/teams/{id}/roster`.
    Los rangos de fechas del marcador dan 400: no usarlos. El entrenador no viene: se
    recuerda por equipo en el teléfono (Barça, Flick).
  - Los sistemas de ESPN que no tenemos van al más parecido (`SHAPES`, 3-4-2-1 → 3-4-3). En el
    4-2-3-1 de ESPN el doble pivote viene como LM/RM: se reparte por líneas, no por etiqueta.
  - Un número por camiseta: «875» → 8.75 y salta al siguiente; Enter también avanza. Los
    suplentes y el entrenador sin número no salen; un titular sin número avisa una vez.
  - **Dictar alineación**: nombres del portero al delantero, o con el puesto («lateral derecho
    Koundé», «Koundé de lateral derecho»), sistema, «suplentes» y «entrenador». Menos de
    ocho nombres con el once puesto es un cambio, no un once nuevo. **Dictar notas**: nombre +
    número + lo que piensa, o solo los números en orden. Los nombres se buscan por cómo
    suenan en la plantilla (`sound`, `findName`); lo que no está sale con «?». Sin modelos.
  - La ventana enseña lo que entendió y no cambia nada hasta «Poner en la cancha».
  - Pegar las notas sigue ahí: cada una va a su jugador del once, aunque venga mal escrito.
  - El borrador se guarda en el teléfono 36 h y se borra al publicar.
- `micButton` (todas las pestañas): ya no repite palabras en Android, y al dictar jugadores
  elige, entre lo que propone el micrófono, la frase con más nombres de la plantilla.
- **NFL** (31 dic · Eduard: «tanto fútbol como NFL», «las camisas que tienen colores»): arriba, «Fútbol · NFL»; cada
  deporte con su borrador, y se recuerda el último (`showPartidoNfl`, `pkg.sport = 'nfl'`).
  - Se elige el equipo y entra su último partido (`cam_nfl_games`, cuyos ids son los de ESPN) con los que
    destacaron en la estadística (`Once.nflGame`): quarterback, dos corredores, tres receptores, los de más
    tacleadas y capturas, los que interceptaron y el pateador, con sus números al lado como ayuda (no se
    publican). La posición y el entrenador salen de la plantilla (`Once.nflSquad`). Sin número no salen.
  - También se añaden a mano, se pegan («Loveland: 8», con «(TE)» o bajo «Ataque», «Defensa», «Especiales»)
    o se dictan. Cinco con nota como mínimo; hasta ocho de ataque y ocho entre defensa y especiales.
  - Las mismas fotos: resultado con los jerseys · la nota más baja, entre los postes · defensa · ataque ·
    entrenador · segundo y tercero · el mejor, con todos en el campo (`fieldBoard`). La portada de la web es
    ese campo. Sale como noticia de NFL.
  - Los 32 jerseys, en `NFL_LIST` (`cam-camisetas.js`): los de casa de 2026 (Titans en azul claro, Falcons en
    rojo). Si se confunden (`alike`: Chiefs–49ers), el visitante va de blanco, como en la liga.
- Pruebas: `test_partido_nfl`, `test_partido`, `test_partido_intriga`, `test_partido_otros`, `test_partido_cancha`, `test_partido_dictado`,
  `test_partido_pegar_en_once`.

## Top 10: los diez mejores jugadores del mundo (29 dic)
Pedidos de Eduard: «añade que podamos elegir fácil los 10 mejores del mundo y que el formato sea
entretenido de compartir para luego añadirlo a la gente»; «que la publicación sea de los admins, cada
quien va a tener su top 10»; «un mini sistema de puntos que la votación de cada quien suma puntos y al
final que salga la lista de los 3».

Pestaña **Top 10** (`kind: 'top_jugadores'`). Sale como noticia de Fútbol con `cam_redaccion_publicar`,
firmada por los tres; listas y suma quedan en `publicaciones.slides` (`tipo: 'top_jugadores'`).

- **Una lista por admin** (`cam_redaccion.top10`, migración `20261229175227_cam_redaccion_top10.sql`):
  `cam_redaccion_top10()` las lee y `cam_redaccion_top10_guardar(user, lista)` guarda una; solo editores.
  Los admins son los de la quiniela y, como ahí, uno puede poner la de otro («Guardada por Eduard»). Se
  guarda sola al tocar; sin conexión se queda en el teléfono (`cam_redaccion_top10`) y se manda al
  volver. Sin temporizadores: las de los otros se leen al abrir, al volver a la página y al preparar.
  Después de publicar se quedan, para la próxima.
- **La suma** (`sum`): 10 puntos al 1.º, 9 al 2.º… 1 al 10.º. Empate: va antes el que está en más listas,
  luego el que llegó más arriba en una y, si sigue igual, el del Balón de Oro. La tabla se ve en la
  pestaña desde que hay dos listas empezadas.
- **Elegir**: diez camisetas en pirámide (1, 2, 3 y 4) y los jugadores debajo. Se toca a diez en orden.
  Tocar una camiseta la abre (subir, bajar, quitar, su porqué); con una abierta, tocar otra las cambia
  de sitio; tocar una vacía elige quién va ahí. Se busca por nombre, club o país; quien no está se añade
  con su nombre. También «Pegar mi lista» y «Dictarla».
- **8 fotos, como una gala** (30 dic, Eduard: «que sea un poco nuestro balón de oro, pon los puntos que
  decidieron al mejor hasta el final y que haya un 3, 2, 1»): «¿Quién gana nuestro Balón de Oro?» con el
  podio por descubrir · del 10 al 7 · del 6 al 4 · el 3 · el 2 · el 1 · los puntos (lo que dio cada admin y
  por cuánto ganó) · la pirámide vacía para hacer la tuya. El podio sube por una escalera que sigue de una
  foto a otra (`podium`): bronce, plata y, en el 1, oro con laurel y rayos. Si alguien escribió su porqué,
  sale en la foto del podio con su nombre (el del admin que más arriba lo puso).
- En los empates la foto de los puntos dice por qué va antes uno (`verdict`, el mismo orden de `sum`).
- **Nada se adelanta**: ni el podio ni los puntos salen antes de su foto, ni en la portada, la entradilla
  o las redes. Del 1 no se da ni una pista. El titular y la fecha se cambian en «Lo que dicen las fotos».
- El rótulo de las fotos sigue siendo «El top 10 de los admins», para que una foto suelta no se confunda con
  el premio de verdad.
- Si falta alguien, avisa y deja seguir con los que estén o publicar solo el de uno. El de uno tiene su
  propio carrusel: quién se queda fuera, del 10 al 7, del 6 al 4, el 3, el 2, el 1, los diez y la vacía.
- **`assets/cam-top-jugadores.js` y `.css` no saben nada de la Redacción**, para poder usarlos en la web
  con cualquier usuario: jugadores, `picker()`, `sum()`, `story()` y las fotos (`dueno: 'Sofi'`).
- Diseño: plano, sin caras, escudos ni colores de equipos.
- La nota también va del 10 al 1; después, los puntos y la lista de cada admin. Lleva «top 10» en el título:
  por eso `cam-nota-cierre.js` (que lee los puestos en los dos sentidos) deja al lector mover a un jugador. Si se cambia el título, conviene que
  siga diciendo «top 10».
- **Los clubes están escritos a mano** (`PLAYERS`, al 24 dic 2026): repasarlos al cerrar cada mercado, y el
  Balón de Oro (`BALON` y la última columna) cada octubre.
- Pruebas: `test_top_*` en `tests/redaccion.py`.

## La mesa de los diez (23 dic)
Pedido de Eduard: «Mejora la zona de power rankings de publicaciones, haz que sea más fácil
para los admins subirlos». Antes eran diez desplegables y diez cuadros: mover un equipo
obligaba a cambiar varios, salían repetidos y, si el teléfono recargaba, se perdía todo.

- **Una lista** con los diez del ranking vigente. Se arrastra por el asa (o flechas del
  teclado, o «Subir» / «Bajar») y los demás se recorren: nunca hay repetidos ni huecos. El
  número y el movimiento cambian mientras se arrastra. Debajo dice quién sale.
- **Tocar un equipo** abre su cuadro con el cursor puesto (30 dic, Eduard: «que cuando piquen en San
  Francisco puedan escribir el texto»): el título («1. San Francisco 49ers») sale solo y el admin pone la
  explicación. Sin texto, la fila dice «Escribe su explicación». También «Dictar», «Mejorar texto», «Cambiar equipo»
  (solo los que no están) y «Siguiente». El texto es del equipo, no del puesto: se mueve con él.
- **El cuadro de texto** (30 dic, Eduard: «que haya un cuadro de texto y se separe de una vez en el
  top 10») está siempre a la vista, encima de la lista (`#rdRankText`). **Al pegar se reparte solo**;
  si se escribe o se dicta, dice a quién va reconociendo y se reparte con «Separar en los diez».
  «Pegar mi texto» lee lo copiado de un toque. Lo repartido sale del cuadro y cada fila enseña el
  comienzo de su texto. Lo que quede en el cuadro se guarda con el borrador, y «Ver cómo queda» lo
  reparte antes de seguir. Con hasta cinco equipos y sin números solo pone su texto, sin tocar el
  orden; con número, los lleva a ese puesto. En la web, «Editar ranking» (solo el orden) trae aquí
  con `#power-rankings-nfl` / `-champions`. `guided()` entiende además: equipos como
  título y sin número (`unnumbered`), todo en un renglón (`splitInline`), solo el orden («49ers,
  Bears, Broncos…», sin tocar los textos) y del 10 al 1 sin números (se nota por el vigente).
  Si el texto es del otro deporte, cambia solo. Lo que falte lo ocupan los que ya estaban, con
  aviso; «Deshacer» vuelve a lo de antes.
- **NFL**: cada equipo enseña su resultado de esa semana y, al abrirlo, su siguiente partido
  (`cam_nfl_games`, lectura pública). La semana propuesta es la siguiente a la vigente o, si se
  saltó alguna, la última ya jugada.
- **Borrador** en el teléfono (`cam_redaccion_ranking_borrador`, por deporte) hasta publicar;
  avisa si otro admin publicó mientras tanto. Al publicar se borra.
- **Vista previa del ranking**: primero las fotos y dónde sale; la nota completa, el título y
  los textos de redes van plegados. «Cambiar los diez» vuelve a la mesa sin perder nada. Si
  falta algo al publicar, lo plegado se abre.
- En **Notas**, los botones de Power Rankings llevan a la mesa con lo ya escrito.
- Pruebas: `test_ranking_*` en `tests/redaccion.py`.

## El top 10 swipeando: formato fijo de los Power Rankings (24 dic)
Regla de Eduard: «Aplícalo, que sea la regla de las nuevas publicaciones». Vale para NFL y Champions.
La curiosidad dura hasta la última foto: **el podio no se dice antes de su foto**, ni en la primera,
ni en la portada de la web y de X, ni en la entradilla, ni en los textos de las redes.

1. **La noticia**, no «Semana 15»: quién sale del top 10 (el que estaba más arriba); si no sale nadie,
   «Hay nuevo número uno» (sin decir cuál), el que más se movió del 4 al 10 o «El top 10 de la Semana 15».
   Debajo, las tarjetas 10, 9, 8… con el escudo en silueta, la última cortada en el borde, y el botón
   dorado **«Mira el top 10 swipeando»**.
2. **Del 10 al 4**, con el movimiento y el resultado de la semana (NFL).
3. **El 3.º, el 2.º y el 1.º**, uno por foto: una frase, su resultado y su siguiente partido. Si el
   rival es del podio y aún no ha salido, solo «reciben al número 2».
4. **La polémica**: el que ganó y va por debajo del que perdió; si no hay, el que perdió y no bajó; si
   no, el que sale y el que entra; si no, el uno contra el dos. Con su pregunta y «Dinos a quién moverías».

- El botón de cada foto dice qué viene y su línea dorada sale por un borde y entra en la siguiente.
  Al pie se van llenando los diez puestos con los escudos.
- **Todo sale solo** (`rankPhotos` en `cam-redaccion.js`) del ranking vigente y de `cam_nfl_games`. La
  frase del podio es una corta del texto del admin, mejor si trae un dato. En «Lo que dicen las fotos»,
  en la vista previa, se cambian el titular, las tres frases, la polémica y la pregunta; un cuadro
  vacío vuelve a lo automático. Se guardan con el borrador (`fotos`).
- Los clubes de Champions no llevan resultado: sus ids (UEFA) no coinciden con los de los partidos.
- El análisis completo de los diez sigue en la nota de la web.
- Dibujos: `prHook`, `prList`, `prTop`, `prClosing` y `prCover` en `cam-redaccion-slides.js`.
- Pruebas: `test_ranking_photos` y `test_ranking_photo_fields`.

## Power Rankings como las publicaciones de los admins (17 dic)
Pedido de Eduard (con capturas de su publicación «Power Rankings (Semana 13)» y de la de
Cruz Azul): pegar o dictar el texto y que se llenen los diez; en el carrusel, del 10 al 4
en una foto y el 3, el 2 y el 1 con su explicación; el azul de las publicaciones nuevas;
y las fotos del carrusel a mano.
- **Pestaña Power Rankings** (el cuadro de «La mesa de los diez»): se pega o dicta el ranking y se llenan los diez.
  Primero el lector propio (`guided`: «10. Steelers (Nuevo): …», en cualquier orden, con
  renglones de explicación debajo); si no salen los diez y hay escritura gratis, la función
  `preparar` en modo literal. Los movimientos escritos («(+1)», «(=)», «(Nuevo)») se quitan:
  se calculan con el ranking vigente. Si falta algún puesto, avisa y deja lo que había.
  Lector más estricto: un número sin signo o en palabras al inicio de un renglón
  («Cuatro triunfos seguidos…») ya no abre puesto si no va el equipo justo detrás, y un
  equipo nombrado a más de 32 caracteres no cuenta como el del puesto.
- Cada equipo lleva **una explicación** (el texto de la nota); la frase guardada es su
  primera oración. Igual en la vista previa.
- **Carrusel**: desde el 24 dic son seis fotos con otro orden (abajo, «El top 10 swipeando»).
  Se mantiene el fondo liso `navyBackground` (#0A2042 → #071B38 → #0A182B), también en la portada 16:9.
- **Guardar las fotos**: en la vista previa (formato que se ve) y en «Publicado» (4:5 y
  9:16). En el teléfono abre la hoja de compartir («Guardar imágenes»); si no se puede, las
  descarga una por una.

## Pegar el ranking tal cual y escudos nítidos (17 dic, tarde)
Pedido de Eduard: al pegar el Power Ranking de Champions con «## 1. Real Madrid» y la
explicación debajo, el texto no llegaba bien (sobre todo el del Barça y el Madrid), y los
escudos salían borrosos en las fotos.
- **Lector**: quita el formato del renglón antes de leer el puesto («## », «**…**», «- »).
  Antes el «##» tapaba el número, el lector no veía ningún puesto y llenaba el modelo, que
  no copiaba bien las explicaciones. Ahora salen los diez con las palabras del admin.
- **Lo que sobra no se mezcla**: el título y la fecha sueltos se saltan; lo que va antes
  del primer puesto es la **entrada** de la nota (editable en la vista previa); un título
  que no es de un puesto («## Fuera del top 10») o un renglón «Fuera del top 10: …» cierra
  los diez y lo de abajo no entra en ningún equipo.
- **Movimientos**: además de «(+1)», «(Nuevo)», «(sube 2)» y notas sueltas («— 91,3»), se
  quitan las frases que solo dicen el movimiento («Sube dos puestos.», «Entra al top 10.»,
  «Se mantiene sexto.»): las flechas se calculan solas. Una frase que además explica algo se
  queda («Baja dos puestos por lo de Birmingham: …»).
- Un marcador al empezar un renglón («el 3-1 a la Real Sociedad…») ya no abre el puesto 3,
  y dentro de una explicación un número sin equipo no pisa un puesto ya leído. Un nombre con
  guion o barra («Paris Saint-Germain: Sigue…», «Bodø/Glimt») ya no se come la primera palabra.
- **Escudos**: los clubes de la Champions están guardados con el escudo de 70×70 de la UEFA
  y en las fotos se dibujan hasta a 280 px. `cam-redaccion-slides.js` pide el de 240×240 del
  mismo servidor (si no llega, el de siempre) y los dibuja con suavizado alto. Las fotos
  publicadas y las de «Guardar las fotos» van en JPEG al 95 % (antes 90 % y 85 %).
- Pruebas: `test_ranking_paste_formatted`, `test_ranking_paste_other_formats` y
  `test_sharper_crests` en `tests/redaccion.py`.

## Canción, quiniela rápida y «Mejorar texto» (12 dic, tarde)
Migración `20261212211808_cam_redaccion_cancion_y_rapida.sql`.
- **15 dic: sin canción, siempre automático** (pedido de Eduard: «que no tenga ninguna
  música… ya luego nosotros podemos agregarle la música»). Ya no hay opción de canción:
  X, Instagram y TikTok salen solos. `cam_redaccion.aviso()` devuelve siempre `[]`
  (migración `20261215030000_cam_redaccion_redes_al_momento.sql`), así que ni una página
  vieja puede pedir el aviso de Buffer al teléfono (fallaba: ninguna app de Buffer con avisos).
  La Redacción descarta la preferencia antigua del teléfono (`cam_redaccion_cancion`).
- **Quiniela rápida**: «Favoritos para X» (favorito por las cuotas congeladas), «Igual que
  Y», y «Escribir o dictar las elecciones» («Eduard: Chiefs, Packers… Marco: igual que
  Eduard pero Bears · Adrián: favoritos · Todos: …»; sin nombre, para el admin elegido).
  Reconoce nombres, apodos, ciudades y siglas (las siglas que son palabras —NO, TEN,
  SEA…— solo en mayúsculas). Se guarda en lote con `cam_redaccion_quiniela_elegir_varias`
  (los partidos ya empezados se saltan y se avisa).
- **Mejorar texto** (acción `mejorar` de la función): botón «✨ Mejorar texto» bajo el
  texto que se escribe o dicta, el texto completo de la nota y los textos de X,
  Instagram y TikTok (también en la Quiniela). Enseña «Así quedó:» con «Usar este»,
  «Otra versión» o «Dejar el mío»; después, «Deshacer». Usa Claude si está, si no los modelos
  (gratis). No cambia lo que se piensa ni inventa datos; en X conserva `{enlace}`.

## Portadas que salen del título (24 dic)
Pedido de Eduard: «que se note que son de nosotros», «que el título más o menos cree la imagen,
con el contexto de todo», «que no sea tan genérico». Sustituyen a los iconos del 21 dic.
- **Regla del 25 dic (Eduard: «que sea más simple»): un solo dibujo grande, el título corto y el
  marco.** Sin personajes de relleno, antetítulo ni segunda frase. Si algo no cuenta lo que dice el
  título, sobra.
- **`assets/cam-redaccion-portadas.js`** dibuja una escena del mundo de CAM Sports: un guerrero con el
  nombre del equipo, jugador o posición en el escudo, un ánfora (el trofeo), una columna o un barco,
  con el balón de su deporte. El dibujo es plano: `#021B43`, `#123A73`, `#FABC55` y `#F3EBDD`; sin
  brillos ni sombras, y sin escudos ni colores de los equipos.
- **El fondo es norma (2 ene 2027, Eduard: «agrégale un fondo de CAM Sports, así como la de Cruz Azul,
  para que no sea tan plano» y «que sea norma»)**: la noche azul con montañas en la niebla y pinos a los
  lados (`paisaje` / `fondo`), la de las fotos de aquella publicación. Va en todas las fotos de noticia y
  opinión: nota, enlace y carrusel. Ya no se usa el azul liso. Las notas del partido, los Power Rankings,
  el top 10 y las quinielas conservan su formato. Las publicadas antes no cambian.
- **17 escenas** (`SCENES`, cuadro de 1000 × 760): trono, campeon (un ánfora por título), caida,
  ascenso, balanza, duelo, viaje, herida, juicio, record, estadio, oraculo, cuesta, despedida,
  dinero, calendario y anfora (cuando el título no da una idea clara).
- **`leer(pkg, equipos)`** decide la escena por el título (`RULES`: palabras y peso; si empatan,
  la que sale antes), y saca el protagonista, los otros, la cifra, el premio y la palabra clave. La
  entradilla y la nota completan. Un equipo no es rival de sí mismo («Chicago» y «Bears»).
- **`portada`** en el paquete de la función: escena, héroe y otros que propone el modelo. Solo
  cuenta si el título no es claro, y sus nombres tienen que estar en la nota.
- **Cambia sola** al cambiar el título. «Otro dibujo» pasa por las que van con él, «Quitarlo» deja
  el título solo, y «Cambiar los nombres del dibujo» corrige lo que se leyó mal.
- **Carrusel**: frontón con el logo arriba y greca abajo en todas; cada idea, sola con su frase; en
  el cierre, la pregunta y un guerrero cuyo escudo dice «Tú». En la portada va lo de antes de los dos
  puntos del título. La foto propia va dentro del templo.
- **Dos fotos 16:9 por nota**: `nota.jpg` (la escena sola, para la web) y `compartir.jpg` (con logo y
  título, para X y para el enlace). `shareImage()` en `cam-article-seo.js` pone la segunda en
  `og:image` cuando la nota lleva la primera. Las notas anteriores (`web.jpg`) no cambian. En el
  partido, `compartir.jpg` es el resultado. El ranking sigue con una sola, que ya lleva el logo.
- **Notas publicadas desde el chat**: `python3 scripts/fotos-nota.py nota.json assets/notas/<nombre>`
  saca las mismas fotos.
- **El deporte lo dice el texto**: `readSport` puntúa las palabras y corrige al modelo cuando no
  hay dudas (deporte, sección y balón).
- La función conserva la acción `ilustrar` (FLUX), que la página ya no usa.
- Para añadir una escena: una función en `SCENES`, sus palabras en `RULES`, sus vecinas en `NEAR` y su
  línea en `SCENES_COVER` de la función.
- **Cifras en letras**: `inventos` también quita las que no dijo el admin («siete partidos»).

## Redactar como nota o dejarla como se escribió (12 dic)
- En la página: «El texto de la nota» → **Que la redacte como nota** (por defecto; la
  escribe con estilo periodístico de CAM Sports, con la opinión y los datos del admin) o
  **Dejarla como la escribí** (las palabras del admin tal cual; solo se escriben título,
  frases del carrusel y textos de redes). La elección se recuerda en el teléfono.
- En modo literal la página además fuerza el texto: el cuerpo de la nota son los párrafos
  escritos (sin la primera línea si es el título); en rankings, el texto de cada equipo del
  modo guiado si coincide el equipo.

## Estilo de escritura (13 dic)
Pedido de Eduard: «¿podemos darle un prompt o algo para que siga cierto tipo de escritura?».
- En Notas, debajo de «El texto de la nota»: **Estilo de escritura: … · Cambiar** (solo si hay
  quien escriba: Cloudflare o Claude). Abre una ventana con dos textos opcionales de hasta
  2.000 caracteres:
  - **Estilo de CAM Sports**: para los tres; cualquiera lo cambia y se ve quién y cuándo.
  - **Tu estilo**: solo cuando prepara ese admin; si choca con el de CAM Sports, manda este.
  - Instrucciones («frases cortas, tutea al lector») o una nota de ejemplo. Las frases cortas
    entre comillas (hasta 80 caracteres) se pueden usar tal cual. Vacío y Guardar = quitarlo.
- Base: `cam_redaccion.estilos` (alcance `casa` o el user_id), `cam_redaccion_estilo()` y
  `cam_redaccion_estilo_guardar(alcance, texto)` para la página (solo `editors`),
  `cam_redaccion_estilo_para(user)` solo para service_role (la función). Migración
  `20261213141830_cam_redaccion_estilo.sql`.
- Función (v9, v10): `estiloDe(who.id)` → `styleBlock()` va después de las reglas y antes de la
  forma del JSON, en `freePrompt`, en el prompt de Claude y en «Mejorar texto». Dice que el
  estilo **no** permite inventar, alargar ni saltarse las reglas; en modo literal no toca la
  nota. Las frases fijas entre comillas no cuentan como inventadas (`stylePhrases`); los
  datos de una nota de ejemplo sí. Sin estilo guardado los prompts son idénticos a la v8.
  El log `cam-redaccion escritura` dice `estilo: {casa, mio}`.
- **Cierres fijos (v10)**: una frase del estilo que diga cerrar/terminar/despedirse/firmar
  con algo entre comillas (`closingsOf`) se añade si el modelo no la puso: antes de los
  hashtags en Instagram/TikTok, al final en X, último párrafo en la nota (no en literal).
  Dónde: las redes o la nota que nombre esa frase; si no nombra ninguna, Instagram y TikTok.
  Si el estilo propio tiene cierre para una red, manda sobre el de CAM Sports. También en
  «Mejorar texto» de esa red. Al final del prompt gratis se recuerda aplicar el estilo.
- **Prueba real (13 dic, 7:17 p. m. Toronto, ≈725 neuronas)**, `tests/redaccion-real/resultados-estilo.json`:
  10/10 con Mistral (2–20 s). Se nota el estilo: pregunta al inicio en 4 de 6, «la neta», sin
  emojis ni frases prohibidas; el tuteo casi no. Cierre fijo: Instagram 4/8, TikTok 0/8 →
  por eso la v10 lo añade. Una nota de ejemplo con LeBron/Lakers/112-108 no filtró nada. En
  literal el modelo tocó la nota, pero la página pone siempre las palabras del admin.
- **Pruebas con Cloudflare real gastan del cupo diario de los admins** (10.000 neuronas, se
  renueva a las 7 p. m. de Toronto): hacerlas pocas y de noche. El 13 dic las pruebas de la
  mañana agotaron el cupo del día.

## Fotos (`assets/cam-redaccion-slides.js`)
Plantillas fijas: azul noche, crema y dorado, Playfair Display y Libre Baskerville. Sin
colores de equipos (regla del 3 dic). Las de noticia y opinión las dibuja
`cam-redaccion-portadas.js`.
- Power Rankings (6): ver «El top 10 swipeando» (24 dic).
- Noticia / Opinión (4–8): portada (con la foto, si hay) · una idea por foto · cierre.
- **Sin límite de texto (14 dic)**: Eduard: «que no haya límite de texto o caracteres».
  Nada de lo que escriben o dictan los admins se corta: cuadro principal, título,
  entradilla, nota, ideas, pregunta y frases del ranking (sin `maxlength` ni recortes;
  `NO_MAX` en la página, `LONG` en la función). Las fotos achican la letra hasta un 40 %
  de la mínima con más líneas (`fitWrap`) antes de cortar. Solo quedan los mínimos
  (título 5, nota 20) y los límites de las redes, con contador: X 280, Instagram y
  TikTok 2.200. Más de `MODEL_MAX` (150.000 caracteres) no se manda al modelo: se
  prepara con el texto del admin tal cual. Notas largas: más tokens y hasta 100 s para
  un intento. Base: migración `cam_redaccion_sin_limites` (publicar, ae_publish_opinion,
  ae_update_opinion y las tablas sin topes; el editor de opiniones de la web tampoco).
  Prueba: `test_sin_limite`.
- **Ideas del carrusel (14 dic)**: salen solas del texto, hasta 6, en el orden de la nota.
  Cuántas pide la función según el largo de lo dicho (`ideasFor`: <20 palabras 2, <40 3,
  <70 4, <100 5, si no 6) para no rellenar con frases vacías; si el modelo se queda corto
  (o se le quitó una por inventada), la página completa con las frases de la nota que más
  dicen (nombres, cifras) sin repetir (`withKeyIdeas`). Sin modelo (modo guiado), son
  frases del propio admin, hasta 6. En la vista previa, 6 cuadros que crecen con el texto:
  se pueden cambiar o vaciar (la vacía no sale). Prueba: `test_six_ideas`.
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

## Hashtags (31 dic 2026)
Eduard: «que los hashtags lleguen mejor a la gente, quita CAM Sports e intenta poner algo que
atraiga a gente». Instagram y TikTok solo aceptan **cinco** por publicación.
- Nunca `#CAMSports` (el enlace ya lleva la marca). Van, en este orden: el equipo, el de su
  afición, el rival, la competición y el deporte. Sin acentos (`#Futbol`). X sigue sin hashtags.
- Partido: `matchTags` («#ManchesterUnited #MUFC #Sunderland #PremierLeague #Futbol»). Power
  Rankings: solo los equipos que ya nombra la primera frase, para no adelantar el podio.
  Top 10: `#BalonDeOro #BallonDor #Futbol #Top10 #Football`. Quiniela: `quinielaTags`, con los
  dos equipos que abren la jornada; en playoffs, `#NFLPlayoffs` y `#SuperBowl`. La misma regla
  está en `scripts/quiniela-jueves.py` (`etiquetas`); la prueba comprueba que digan lo mismo.
- Notas: primero los que propone la IA (`TAG_RULE` en la función) y se completan con `storyTags`.
  Listas en `cam-redaccion.js`: `NFL_TAGS`, `CLUB_TAGS`, `COMP_TAGS`, `SPORT_TAGS`.
- Lo que un admin escriba a mano en la vista previa no se toca.

## Función `cam-redaccion` (verify_jwt = false; comprueba la sesión y `editors`)
- `preparar`: Claude (`claude-sonnet-5-5`, con respaldo) con la herramienta `paquete`
  si su clave está; si no, los modelos gratis de Cloudflare en orden (`CF_WRITERS`):
  Mistral Small 3.1 24B → gpt-oss-120b → Llama 4 Scout, **sin modo JSON** (la forma va
  escrita en el prompt), 45 s como mucho cada uno y 80 s en total; lo que devuelven se
  lee con tolerancia (`looseJson`: ```, saltos de línea dentro de textos, comas de más,
  JSON cortado) y se ordena (`tidyPackage`: cuerpo en párrafos, 5 hashtags como mucho
  en Instagram/TikTok, «falta» solo si es una pregunta). Si ninguno sirve: 502 con
  `respaldo: true` y la página prepara con el texto del admin. El prompt gratis solo
  lleva la lista de equipos de la liga del ranking (en notas, ninguna). Log por llamada:
  `cam-redaccion escritura {"tried":[{model, ms, ok, fin, neuronas}]}`.
  - Por qué (13 dic, Adrián en Cancún: «La escritura gratis no devolvió la publicación»):
    Llama 3.3 70B en modo JSON se quedaba repitiendo hashtags hasta 4096 tokens (≈60 s y
    ≈870 neuronas por intento, JSON cortado); con el reintento, 123 s y 502. Medido el
    13 dic con la cuenta real: Mistral Small 3.1 ≈10–13 s y ≈55–75 neuronas, JSON válido;
    gpt-oss-120b ≈10 s y ≈150 neuronas. DeepSeek no está en el plan gratis.
- **Fidelidad (v8, 13 dic)**, probada con Cloudflare de verdad (`tests/redaccion-real/`):
  - El prompt pide no añadir nada que el admin no dijo y pone un **límite de palabras**
    (`maxWords`: 1,5 × lo dicho + 30, entre 60 y 900); si aun así se alarga, `trimBody`
    deja los primeros párrafos.
  - `inventos`: cifras y nombres propios que no están en lo dicho (ni en las listas de
    equipos). Si aparecen, se pide **una vez** al mismo modelo que los quite; si siguen,
    `quitarInventos` quita esas frases. Ejemplos reales: «la lesión de Eric Fisher» y
    «derribado 47 veces» con 8 palabras dictadas; «los Diablos Rojos».
  - Rankings: cada equipo trae `nombre` y el servidor **manda el nombre** sobre el id
    (`fixTeams`; el modelo puso el id de Brujas al Atlético). `trimUnsaid`: si no pidió
    «igual que la semana pasada», los últimos puestos con equipos que no nombró se quitan y
    la página pregunta por ellos (dijo 6 → el modelo completaba 10). `fixTeamTexts`: lo de
    cada equipo sale de lo que dijo de ESE equipo; si solo dijo el nombre, frase y texto
    vacíos (la nota pone «5. Detroit Lions»), y se quitan nombres que no dijo de él
    (Lamine en el PSG).
  - Párrafos repetidos fuera; saltos de línea = párrafos.
- `mejorar`: Claude si está; si no, los mismos `CF_WRITERS` con el mismo tiempo máximo.

## Pruebas reales (13 dic) · `tests/redaccion-real/`
- `casos.json`: 11 textos (opinión, noticia dictada con muletillas, literal, corto, largo
  de 3.000 caracteres, rankings NFL dictado y en lista, Champions, incompleto, «igual que
  la semana pasada»). Se pasaron 4 veces por la función real (una temporal,
  `cam-redaccion-prueba`, ya retirada: responde 410) con 16 llamadas a la vez: 16/16 bien,
  7–37 s cada una; una vez Mistral no sirvió y contestó gpt-oss-120b (el respaldo funcionó).
- `resultados.json`: las respuestas reales de la última vuelta. `pagina.py` las pasa por la
  página (teléfono, 32 equipos NFL y 36 clubes reales) hasta «Publicar»: 11/11 (10
  publicadas, el incompleto pregunta por los puestos 7–10).
- `funcion.mjs`: comprobaciones sin red de la función (61 con las del estilo) (lectura del JSON, cadena de
  modelos, cupo, token, red, inventos, equipos). `node --experimental-transform-types
  --no-warnings tests/redaccion-real/funcion.mjs`.
- `ilustrar`: FLUX.2 [klein] 4B (multipart, con las bases de CAM Sports) y respaldo FLUX.1
  schnell; aviso claro si se acabó el cupo del día (429).
- `conectar`: comprueba la clave (Cloudflare `/ai/models/search`, Buffer `account`,
  Anthropic `/v1/models`) y la guarda.

## Pruebas
`python3 -B tests/redaccion.py [--shots DIR]` (Chromium, Supabase falso, sin red).

## La quiniela de los jueves (24 dic)
Sale sola los jueves a las 18:00 de Toronto y la del grupo a las 18:05 (X, Instagram y TikTok).
`.github/workflows/cam-quiniela-jueves.yml` corre `scripts/quiniela-jueves.py`: dibuja con
`cam-standings-share.js` y deja las fotos en la cola por la función Edge `cam-quiniela-jueves`,
que solo acepta el pase OIDC de ese workflow en `main`. La base decide
(`cam_redaccion.quiniela_jueves_datos()` → `estado`): espera si faltan elecciones, cambia las
fotos si alguien cambia una, y no sale si un admin ya la publicó a mano o la deshizo.
Si cambias los textos de `quinielaTexts` o `groupTexts`, cámbialos también en el script:
`python3 -B tests/quiniela-jueves.py` lo comprueba. Para ver las fotos sin programar nada:
el workflow a mano, con «solo_dibujar».
