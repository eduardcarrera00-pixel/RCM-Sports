# AE SPORTS · Guía visual v1

### La imagen del enlace de la web · 2 ene 2027

Pedido de Eduard: que al compartir la página los colores sean más elegantes. Salía el logotipo sobre azul eléctrico, que ya no usa nada más.

- **Azul noche `#021B43`, el logotipo oficial en crema y la greca dorada del pie,** como las fotos de las notas. Sin texto: el título va
  al lado, y así vale en español y en inglés.
- 1200 × 630. El logotipo cabe en el cuadrado del centro, que es lo que enseña WhatsApp cuando la pone en pequeño.
- Sale en Inicio y en los enlaces a un Take, un Pick o un perfil, y en las noticias sin foto. Las noticias con foto llevan la suya.

`assets/cam-sports-compartir.jpg`, que sale de `scripts/imagen-enlace.py`. `cam-sports-logo.jpeg` se queda: la usan los mensajes de redes.

### Ordenador: la foto entera, los números separados y nada escondido · 1 ene 2027

Eduard preguntó si todo estaba bien adaptado al ordenador y pidió arreglar lo que se encontró. El teléfono no cambia, salvo el marcador.

- **La portada de una noticia va en 16:9 desde 761 px,** nunca con un alto fijo: la cancha de las notas perdía el marcador.
- **La tabla de las quinielas y de Chefs abre sus columnas cuando hay sitio** (40 px desde 460 px de tabla; con tres cifras, 31 px desde 340).
  En el teléfono (2 ene), con tres cifras: J y A, 32 px; F, 24, y 31 las tres cuando los fallos también pasan de cien (`data-fails`).
- **Con ratón no se desliza de lado.** Lo que en el teléfono va en una fila que se arrastra, en el ordenador se ve entero: en el top 10, el
  buscador arriba y los cinco puestos debajo.
- **Fútbol › Hoy, mientras se pueda elegir campeón:** el Take va a la derecha, debajo de Power Rankings. Después, como en NFL.
- **Los clubes de «¿Quién será campeón?»,** de tres en tres por debajo de 1400 px. Ningún nombre se parte («Manches-ter»).
- **Publicar Take mide lo que lleva dentro** y cuelga de arriba: al crecer, lo que se escribe no se mueve.
- **Un marcador no se parte** en Inicio ni en Últimas noticias (`camTitleParts`, en `index.html`). El índice de una noticia llega a diez.

Prueba: `python3 -B tests/escritorio-secciones.py`.

### Power Rankings: la ficha de cada equipo, para leer · 1 ene 2027

Pedido de Eduard: «que los textos de los Power Rankings tengan mejor display». Era de octubre y se había quedado fuera del repaso de ventanas.

- **Teléfono: hoja desde abajo**, hasta el 86 % de la pantalla, con ×; tocar fuera también cierra. **Ordenador: al lado de la lista**, sin taparla.
- **Arriba, la misma fila que se ha tocado:** puesto dorado, escudo sin cuadro, equipo en Zilla Slab y «Champions · Jornada 6 ▲ 2».
- **La primera frase abre, a 21 px, y el texto sigue donde ella acaba.** Nada se repite. Si pasa de 140 letras no es un titular: se lee como el resto.
- **El análisis, en Inter a 16 px,** en párrafos de unas seis líneas. Si no cabe, se desvanece abajo; nunca se corta a media línea.
- **Fuera «La clave», «Análisis» y los marcadores sueltos** («2-0 | 2-4» no decía de qué partidos eran). Un marcador no se parte entre dos líneas.
- Las palabras son siempre las de la publicación, todas y en su orden.

`ae-ranking-notes.js`, `ae-ranking-notes.css`, `cam-escudos.js`. Prueba: `tests/ranking-notes.py`.

### La letra del logo · 31 dic 2026

Eduard preguntó si los diseños delatan que los hace una IA. Lo que más se notaba: Playfair con Inter, la frase en cursiva dorada
del titular y la misma tarjeta en todas partes. Dijo «Aplica porfa» a cambiarlo.

- **Los títulos van en Zilla Slab** (600), con los remates rectos y firmes de las columnas del logo. Inter sigue en lo demás. **Donde
  esta guía dice «Playfair» en la web, léase Zilla Slab.** Dos letras, como siempre: ninguna más. Sus cifras
  van altas de serie (`scripts/zilla-cifras.py`): de fábrica, «43.5» bajaba de la línea.
- **Playfair queda solo en las imágenes para redes** (`cam-standings-share.js`, `cam-redaccion-slides.js`, `cam-pick-share.js`), que
  están medidas con ella. No borrar sus `@font-face`.
- **El titular de Inicio, de un solo color y sin cursiva.** No destacar media frase en dorado en ningún título. La cursiva es solo
  para lo que dijo alguien: un Take, una cita, la frase del Chef.
- **«Últimos Picks» sigue en boletos.** Se probó en filas simples, sin boleto, y a Eduard no le gustó.

`cam-rounded-editorial.css` (letras), `cam-home-olimpo.css` (titular).

### NFL › Takes: ¿Quiénes llegan a los playoffs? · 31 dic 2026

Pedido de Eduard: en Takes de NFL, después de la cuerda y antes de los Takes por votar, elegir quiénes llegan a los playoffs.

- **Un templo por conferencia, siete columnas:** los siete que entran. Crema, los que ya están dentro; dorada, la que levantas tú;
  punteada, la que falta. El escudo va encima, sosteniendo el techo, que dice «5 de 7». Con los siete se enciende, con sus rayos.
- **Debajo, los que siguen en la pelea,** con su récord. Se toca uno y su escudo sube a su columna; tocarlo otra vez lo quita.
- **En el teléfono, una conferencia cada vez** (AFC · NFC en la banda) y «Ahora la NFC ›» al completar la primera. En el ordenador, las dos.
- El templo es siempre de noche, como el Olimpo del top 10; las fichas usan los colores del tema.
- **Sin entradilla bajo el título** (Eduard: «quita el texto de ya hay 7 adentro»): los que faltan ya se leen en las pestañas y sobre las fichas.
- **Quién está dentro o fuera lo dice ESPN,** cada hora. Lo ya decidido no se cambia: ✓ si entró, **columna caída** (teja) si quedó fuera.
- No deja llenar una conferencia sin nadie de una división (siempre entra su campeón): lo dice y marca de quién falta.
- **Sale y se va solo:** desde una semana antes de la semana 17 hasta el primer partido de la 18. Después, siete días de «Acertaste 5 de 7»,
  solo a quien eligió. Con los catorce puestos, al volver a la pestaña queda en una línea, la de «De temporada».
- **Sin puntos:** quien elige más tarde sabe más. Los puntos de playoffs son los del cuadro, y al abrirse, desde aquí se va a él.
- El `id` del hueco es `#camQuienLlega`, no `#camClasificados`: un `id` igual que la variable de `window` tapa el módulo.

`cam-clasificados.js/.css`, que trae `cam-playoffs-carga.js` al entrar en la pestaña (al cambiarlos, subir su `?v=` ahí). Datos:
`20261231160230_cam_clasificados.sql`. Pruebas: `python3 -B tests/clasificados.py` y `bash tests/clasificados-sql.sh`.

### Fútbol › Takes: el top 10 del mundo y los campeones · 30 dic 2026

Pedido de Eduard: que el evento de temporada también esté en Fútbol › Takes, entre «Jala la cuerda» y «Te faltan por votar», y que al
final de Takes pueda elegir a sus campeones quien todavía no lo ha hecho. No hay piezas ni colores nuevos.

- **El top 10** es la tarjeta de Inicio, con el mismo título («De temporada · Hasta el 10 de enero») y los mismos estados: por hacer, a
  medias, hecho (en una línea) y «Así quedó». Hueco `#camTakesTemporada`; un evento sale ahí si su `set()` trae `takes`. En NFL no.
  `ae-sport-top-takes.js` y `ae-football-mobile-redesign.js` colocan la cuerda delante de ese hueco, no pegada al título del carrusel.
- **«¿Quién será campeón?»** es el mismo bloque de Hoy y cierra Takes en Fútbol. Solo lo que la persona aún puede elegir. En Hoy sigue.
- **Las copas** (Eduard: «que elegir campeón sea más bonito»). Una crátera griega por liga, de pie sobre la banda, con el cielo y los
  montes del Olimpo; son también el cambio de liga. Vacía lleva una interrogación. Tocar un club lleva su escudo volando a la copa, que
  se vuelve de oro; tocar otro lo cambia y repetirlo la vacía. Al confirmar salen los laureles y los rayos, y la copa sigue encendida
  mientras no se cambie de pestaña. Después, solo en el perfil, como siempre. Dibujo propio, no el trofeo de ninguna liga.
- **Confirmar** es una barra azul con el botón dorado, que se queda a la vista aunque la lista sea larga. Sustituye a la ventana del
  navegador. Sin cuenta se elige igual: se pide al confirmar y al entrar se guarda ese club.
- **En el ordenador**, en Takes, las copas a la izquierda y los clubes a la derecha; en Hoy, una cosa debajo de la otra.
- `transform`, `opacity` y las animaciones van sin `!important` en `ae-season-predictions.css`: si no, no se mueven.
- Las ligas llevan su nombre corto («Premier»), para que tres botones quepan en una línea a 390 px.

Pruebas: `python3 -B tests/top10.py` y `python3 -B tests/season-predictions.py`.

### De temporada en Inicio y el top 10 de la gente · 29 dic 2026

Pedido de Eduard: eventos de unos días en Inicio, dejando todo lo demás igual. Primero, que cada quien arme su top 10 de los mejores
jugadores del mundo, solo o con su grupo; después, el cuadro de la NFL. Y «que sea más bonito armar el top 10».

- **«De temporada»** va entre la barra para escribir el Take y «Ejemplo de Take». Un solo evento en grande: el que aún puedes hacer y
  cierra antes. Los demás, y el que ya hiciste, en una línea. Sin eventos la sección no existe.
- **Un evento nuevo** llama a `camTemporada.set(id, {closes, todo, big, line})` y usa `camTemporada.piece()` para su tarjeta y su línea.
  El cuadro de playoffs ya entra por ahí; en NFL › Hoy sigue igual.
- **Armarlo** (`picker` en `cam-top-jugadores.js`, el mismo de la Redacción): arriba, el Olimpo, cuatro escalones de borde dorado como la
  escalera de rangos, con una camiseta por puesto; debajo, el vestuario, las camisetas colgadas de una barra. Se pregunta por un puesto
  cada vez. La camiseta se descuelga, sube y se vuelve dorada; en la barra queda la percha con su número. Con los diez se enciende el
  laurel. Se arrastran para cambiarlas (con el dedo, manteniéndolas un momento). Sin caras, escudos ni colores de equipos.
- **La escena:** el 1 va dentro de un templo; el 2 y el 3, en plata y bronce; los demás, en crema. A los lados de cada escalón, un
  pebetero que se enciende al llenar esa fila (`tj-lit-1..4`). Con los diez salen el sol y los rayos. La misma escena, sin nombres, en la
  tarjeta de Inicio (`olympus()` en `cam-temporada.js`) y, con nombres, en la foto para compartir (`single()`), la propia y la del grupo.
- **Se guarda solo:** en el teléfono desde el primero; con cuenta, en la base al completar los diez. Al entrar no se pierde ni pisa otro.
- **Con el grupo:** pestaña «Top 10» en cualquier grupo mientras dura. Suma 10 al 1.º … 1 al 10.º, dice en qué no coinciden y enseña el
  de cada quien. Nadie recibe la lista de otro hasta guardar la suya. No da puntos de rango: es opinión.
- **Al cerrar** (10 ene 2027, 23:59 de Toronto) y durante siete días: el de todos, con tres listas o más, y el de los admins si se publicó.
- `transform` y `opacity` van sin `!important` en `cam-top-jugadores.css`: si no, las animaciones no se ven.

`cam-temporada.js/.css` (siempre) y `cam-top10.js/.css` (al abrirlo; al cambiarlos hay que subir su `?v=` en `cam-temporada.js`). Datos:
`20261230000732_cam_top10_gente.sql`. Otro top 10: una fila en `cam_top10_events` y la fecha `UNTIL` de `cam-temporada.js`.
Pruebas: `python3 -B tests/top10.py` y `bash tests/top10-sql.sh`.

### Fútbol › Hoy, con el formato de NFL · 26 dic 2026

Pedido de Eduard, con capturas de los dos deportes. El boleto de «¿Quién gana?» ya era el mismo; ahora también lo que va en el papel.

- **✓ en lo elegido** y, debajo de «Guardado», **«Tu jornada»**: la barra plegada de NFL, hecha una sola vez (`journey` en
  `cam-duelo-boleto.js`). Cuenta los partidos de la jornada de esa liga; tocar un día lleva a la quiniela. Cambiar de liga la cierra.
- **Las tres respuestas:** 14 px y el empate más estrecho, para que el nombre del club quepa con su ✓.
- **Primero lo que se puede elegir:** mientras quede un partido abierto en la jornada, el destacado es uno de esos, en el boleto y en
  el templo. Los que están en juego salen en «En juego».
- **Una liga sin nada por elegir** (terminada, en juego o en pausa) lleva papel con una barra dorada, «Elige en la Premier ›», que
  cambia ahí mismo a la liga del próximo partido que te falta. Si no falta ninguno en ninguna, sin papel, como siempre.
- **Liga MX en pausa:** sin «Tu jornada», porque su lista no sale en Quiniela (`paused` en `cam-football-quiniela.js`).

Prueba: `python3 -B tests/futbol-como-nfl.py`.

### Takes y Picks: que se fluya de uno a otro · 26 dic 2026

Los cuatro cambios del análisis de flujo, pedidos por Eduard. No hay colores nuevos ni piezas nuevas: son el boleto, el papel y los
botones de siempre.

- **El mazo de Takes, por orden de interés** (`rankDeck` en `cam-takes-oraculo.js`): lo que una persona acaba de publicar (3 días); lo
  que se decide en 60 días y habla de alguien conocido; lo demás que se decide pronto; lo conocido de esta temporada; lo conocido a
  largo plazo; y el resto. No más de dos seguidas del mismo deporte. El orden se calcula al cargar, no al votar.
- **Lo de la temporada no caduca.** `horizon()` estima cuándo se decide un Take sin día exacto («esta temporada», «la Champions
  2026/27», «el MVP») y el Take se queda en el mazo hasta entonces, con «Se decide en febrero». Sin ninguna pista, 14 días como antes.
- **Del Take al partido:** cada cinco votos la ficha de arriba es «¿Quién gana?», con un partido abierto de la quiniela. Al terminar el
  mazo es lo primero que se ofrece. Apartarla sin elegir dobla la espera. Los partidos los trae `cam-partidos.js`.
- **Votar un Pick sin cuenta** se queda en el teléfono, como en los Takes, con la misma oferta debajo de los votos (`votePick` y
  `mergePicks` en `cam-sin-cuenta.js`).
- **Publicar un Pick: primero la captura** (`cam-pick-partido.js/.css`). Decisión de Eduard: la idea es que la gente suba la captura de su
  apuesta, y el Pick rápido es la alternativa. En «Cocina tu Pick», el boleto grande es la captura; debajo, sin boleto, «¿Sin captura?
  Pick rápido» con el partido de hoy. En la ventana (`aeOpenPickComposer`, desde toda la web), igual: la captura arriba y la lista
  debajo. `aeOpenPickCapture` abre directo el formulario con captura. Los textos nombran siempre la captura antes que el Pick rápido.
- **Pick rápido:** tocar un lado abre el boleto; se firma con una razón opcional y la cuenta se pide al publicar. La base pone el partido
  y el momio (`cam_publish_game_pick`): cualquier momio, uno por partido y cinco al día.

Pruebas: `tests/takes-puente.py` y `tests/pick-partido.py`.

### La calma de Inicio, en toda la web · 26 dic 2026

Pedido de Eduard («Hazlo», tras el audit de diseño del 25 dic): los cuatro primeros arreglos. Es «Inicio más calmado» llevado
a NFL, Fútbol, Picks y Takes.

- **«Burrada» y «Lo firmo», en contorno**, con el mismo peso, donde se vote un Take: Inicio, Hoy, la cuerda, el carrusel, el mazo,
  un Take abierto, el perfil, los grupos y las dos respuestas del final de una nota. Se llenan al tocarlos y el elegido se queda
  lleno (en la cuerda, dorado). Elegir equipo en «¿Quién gana?» sigue lleno: es otra acción. En la cuerda, «No opino, ver el
  siguiente» va sin borde hasta que se vota.
- **El aire entre secciones** es una sola variable, `--ag-aire` (`cam-home-olimpo.css`): 48 px hasta la letra del título en el
  teléfono. Una sección nueva la usa como `gap`; lo que va pegado a su título resta (`calc(4px - var(--ag-aire))`). Inicio
  conserva sus 63 px (23 dic). El ordenador no cambia: sus huecos están en `cam-ordenador.css`.
- **Sin ceros en las noticias:** sin «me gusta», solo el corazón; sin comentarios, «Opina tú primero». Mientras no se sabe el
  número, «—» (`interactionCount` en `index.html`).
- **Miniaturas de NFL y Fútbol › Hoy** con los dibujos de Inicio para Power Rankings y notas de partido (`window.camNewsArt`).
- Sin cambios en la base de datos. Prueba: `python3 -B tests/calma.py`.

### La hora y el gesto de atrás del teléfono, y el Take compartido · 25 dic 2026

Los cuatro arreglos del audit de experiencia. No cambian colores ni piezas.

- **Las horas, las de quien mira.** `window.camZona` (`cam-telefono.js`) es la zona del teléfono y con ella se leen los partidos: Hoy,
  quinielas, templo, playoffs, liguilla, perfil y «actualizado a las…». Un partido de noche en Toronto es de madrugada en Madrid y
  cae en el día siguiente. Siguen en Toronto los meses de las tablas, los rangos y las imágenes para redes. Una hora nueva de
  partido usa `camZona`, nunca `America/Toronto` a mano, y siempre con «a.m.» o «p.m.».
- **Atrás cierra la ventana de encima** y deja la página donde estaba, con la misma sección y la misma altura. El borrador se guarda
  («Tu borrador quedó guardado.») y el código de recuperación no se cierra. Vale para cualquier `<dialog>` que se abra con
  `showModal()`; una ventana que no lo sea se añade en `cam-telefono.js`.
- **La quiniela NFL abre** en el primer día con partidos por elegir, aunque hoy quede uno en juego. El lunes por la noche, si no queda
  otro día en la semana, enseña el partido del lunes.
- **Un Take largo trae los botones abajo:** si «Burrada» y «Lo firmo» quedan bajo el texto, la barra fija los enseña (`#camTvQuick`)
  en lugar del campo para comentar, con el mismo alto. Al bajar hasta ellos vuelve el campo; al votar, se comenta en el papel.

Prueba: `tests/telefono.py`.

### El cuadro de playoffs de la NFL · 24 dic 2026

Pedido de Eduard: que los admins puedan abrir el cuadro cuando llegue la fecha, «tipo CAM Sports», con el campeón al final como
el de la Liga MX pero adaptado a la NFL. Es de temporada: aparece con el evento y se va solo.

- **Dónde:** una pestaña más en NFL (Hoy · Quiniela · **Cuadro** · Takes) y una tarjeta en Inicio, debajo de la barra para escribir, y
  en NFL › Hoy. No se añade nada a la Quiniela, que esas semanas tiene sus partidos.
- **El cuadro:** un boleto por conferencia con tres columnas y llaves doradas; los puntos van una vez, en la cabecera de cada ronda. El
  1.º descansa y el partido del peor que pasa se coloca junto a él. Elegido, dorado con ✓; fallado, teja con ✕; por jugar, filo dorado.
- **El Super Bowl** es el templo de la Quiniela (`cam-templo.js`) con un campeón en cada columna.
- **El campeón:** su escudo en una crátera griega entre laureles, sobre los escalones del templo. Sin campeón, lleva un balón y está
  apagada. Es un dibujo propio; nunca el trofeo ni los logotipos de la liga.
- **Teléfono:** AFC, NFC, Super Bowl y campeón, uno debajo de otro, con siglas. **Ordenador:** la AFC hacia la derecha y la NFC hacia la
  izquierda, con nombres. Cada conferencia se ajusta a su propio ancho (`@container conf`).
- **La tarjeta** cambia con el momento: ¿Quién gana el Super Bowl? · Termina tu cuadro · Tu campeón · Tu cuadro lleva N puntos · «X,
  campeones», y desaparece siete días después de la final.

`cam-playoffs-carga.js` (lo único que se carga siempre; de diciembre a febrero), `cam-playoffs.js` y `cam-playoffs.css`, que no va en los
paquetes. Pestaña: `camSectionTabs.seasonal()`. Datos y reglas: `docs/nfl-quiniela.md`. Pruebas: `python3 -B tests/playoffs.py` y
`bash tests/playoffs-sql.sh`.

### Las ventanas, el perfil y las filas de Takes, con el estilo de la casa · 24 dic 2026

Pedido de Eduard («Mejora lo que sientas que desentona»). Lo que se ve en cada sección ya era el boleto; lo que se abre encima
seguía con el verde azulado, el bronce, degradados y otras letras.

- **Todas las ventanas igual:** de noche `#061426`, de día papel `#f3ebdd`; línea fina, esquina de 22, sin sombra y con el fondo
  desenfocado. Título en Playfair, lo demás en Inter, nada en mayúsculas espaciadas. Cerrar es una × sin círculo. Se escribe sobre
  papel. El botón que manda, dorado de noche y azul de día; los demás, sin relleno. Lo elegido entre varias opciones, banda azul con
  borde dorado, como en Takes.
- **Cuáles:** Liga CAM, la cuenta, la bienvenida y «¿Qué hay en…?», las del pie (de día, también papel), Todas las noticias, el lector,
  Prepara tu Pick (sin la foto: banda azul), Todos los Picks (cada uno, un boleto), la receta del Chef, Compartir y el perfil
  (cabecera, Resumen y Editar perfil). La cabecera del perfil conserva el color del rango, ahora sobre azul marino.
- **El lector:** el logo de verdad en la barra, cerrar dentro de la barra también en ordenador, y la nota en Inter, como los Takes.
- **Laureles y Columnas caídas:** la forma del 21 dic, que Eduard quiso conservar, con banda azul para el marcador, el laurel dorado
  alrededor, dos letras y la cabecera del resto de la página. El verde y el rojo, solo en el sello y en la línea de votos.
- **Detalles:** pantalla de carga con los colores de la casa; atajos del ordenador, planos; contadores de Inicio, en Inter.
- **No cambia:** las imágenes que se comparten en redes, ni nada de cómo funciona cada ventana.

Una ventana nueva entra en la lista de `assets/cam-ventanas.css` (paquete app-panels, capa cam-display-clarity) y usa sus `--vt-*`.
Prueba: `python3 -B tests/ventanas-estilo.py`, que abre cada una y falla si aparece otra letra o una sombra.

### El ordenador es la versión del teléfono · 24 dic 2026

Pedido de Eduard: «hay que hacer la versión ordenador basada en la del teléfono pero adaptada al ordenador». Sustituye a
«Escritorio como página completa» (9 nov) y a lo que otros apartados dicen de que «el ordenador no cambia».

- **Una sola versión de cada pieza.** NFL y Fútbol llevan Hoy · Quiniela · Takes con los mismos boletos, templo, cuerda, colores y
  textos. Si algo cambia en el teléfono, cambia en el ordenador. Lo nuevo no se dibuja dos veces: solo se coloca.
- **Hasta 1023 px, una columna**, en el orden del teléfono. **Desde 1024, dos:**
  - Hoy: ¿Quién gana? y el Take | Power Rankings con los diez. Las noticias cierran, de tres en tres.
  - Quiniela: el templo | sus partidos, uno por fila. La tabla | El Olimpo. El marcador, a lo ancho en tres partes. Si ese día solo
    hay un partido, el marcador sube al lado del templo. La Liguilla en marcha ocupa la primera fila entera; ya jugada, una línea.
  - Takes: la cuerda | votar y el porqué. Debajo, tres boletos enteros (dos hasta 1199 px); las flechas pasan los que se ven.
    Opinadores, los dos grupos a la vez.
  - Takes (sección): el mazo | lo que se está debatiendo y el grupo. Laureles | Columnas caídas. La Hemeroteca, a lo ancho.
  - Picks: los últimos Picks de dos en dos; Chefs a la derecha desde 1201 px. Hasta ahí, en su pestaña, como en el teléfono.
  - Inicio: las cuatro noticias pequeñas como en el teléfono, de dos en dos, y «Lo más leído» con esa misma lista, sin caja.
- **Las pestañas** llevan los colores de la barra del teléfono y empiezan donde empieza el contenido.
- **Solo del ordenador:** los atajos de la izquierda y «Lo más leído».

- **Todo empieza y acaba en la misma línea** (25 dic, pedido de Eduard): cada pestaña ocupa el ancho del contenido, también Historial, y
  el pie va con él. Los márgenes del pie (`--pie-*`) repiten los de `#mainContent` (`--dk-*`): si cambian unos, cambian los otros.
- **Perfil:** «Compartir perfil» e «Invitar a mi grupo» van fijos al pie de la columna azul; nunca se cortan, sea cual sea la pestaña.

Todo en `assets/cam-ordenador.css` (la última del paquete app-panels, capa cam-display-clarity). `cam-mobile-sections.js` pone las
mismas pestañas y direcciones en todos los anchos. Prueba: `python3 -B tests/escritorio-secciones.py`, que compara los títulos de cada
pestaña con los del teléfono. En `free-takes.js` y `cam-sport-news-community.js` queda el dibujo de la lista antigua, que ya no sale.

### Jugar sin cuenta · 23 dic 2026

Pedido de Eduard («Aplica el 1», del diagnóstico de participación): el primer toque de quien llega no puede ser un formulario.

- **Sin cuenta se vota y se elige:** Takes (Inicio, Hoy, el mazo, la cuerda, el carrusel, un Take abierto y perfiles) y quinielas NFL
  y Fútbol. Se queda en el teléfono (`localStorage`); no se manda nada y no suma para los demás. Desde el 26 dic, también
  los votos de los Picks. Publicar, comentar y los grupos siguen pidiendo cuenta.
- **Primero el resultado, luego la oferta:** «Lo firmaste. Contigo, 5 de 7 lo firman.» y, debajo, una línea: «Tu voto está solo en
  este teléfono. **Guárdalo con tu nombre ›**». En un partido: «✓ Guardado en este teléfono» y «Para sumar puntos, **crea tu cuenta
  antes ›**». Siempre dentro de lo que se acaba de tocar (`.cam-sc`): ni ventanas ni barras que tapen.
- **Nunca «Guardado» a secas** sin cuenta: hay que decir dónde está.
- **La ventana de la cuenta** abre en «Crear cuenta» si en ese teléfono nunca se ha entrado, y dice lo que hay guardado («Tienes 3
  votos y 1 partido en este teléfono. Al entrar se guardan con tu nombre.»).
- **Al entrar** se guarda solo y se avisa. Un partido que ya empezó no se guarda, y también se dice.
- `cam-sin-cuenta.js` (envuelve `db.rpc` para votar y leer Takes) y `cam-sin-cuenta.css`. Sin cambios en la base de datos.
- Prueba: `python3 -B tests/sin-cuenta.py`.

### Las notas del partido en redes · 23 dic 2026

Pedido de Eduard: que la curiosidad dure hasta la última foto. Es el formato fijo de cada partido; solo cambian los
equipos, el resultado y las notas.

- **Primera foto sin cancha:** los dos equipos arriba con «vs», en grande, cada nombre encima de su camiseta y del color de sus goles
  (el nuestro dorado, el rival crema), el balón en medio y los dos números al mismo alto. Debajo, la barra del vestuario con
  tres camisetas de ese equipo colgadas, con nota y sin nombre, y «¿Quiénes fueron las claves del partido?» en pequeño.
- **Las camisetas de los equipos** (31 dic, Eduard: «que se vea fácil quién juega contra quién»): en esa primera foto, cada
  equipo con su camiseta, en sus colores y con un filo crema, y el resultado con el balón en medio. En las demás fotos y en la portada de la
  web, el mismo partido en un renglón con las dos camisetas en pequeño. Única excepción a «sin colores de equipos» en las
  fotos de la Redacción. El resultado nunca va dentro de una camiseta: parecería una nota.
- **Las demás** conservan la cancha de trazo plano y la pizarra. El renglón que corta la línea de abajo dice lo que falta.
- **Al pie**, once camisetas pequeñas que se van llenando, en lugar de «3 / 7».
- En títulos en Playfair, las notas enteras van en letra («El diez, para Raphinha»): sus cifras parecen «1o».
- **En la NFL** (31 dic), lo mismo con jerseys, el balón ovalado, un campo con las yardas a los lados y, en lugar del círculo y el
  área, los postes. En la última foto y en la portada de la web, el ataque arriba y la defensa abajo.
- `assets/cam-redaccion-partido.js`, `assets/cam-camisetas.js`. Pruebas: `test_partido_nfl`, `test_partido_intriga` y `test_partido_camisetas` en `tests/redaccion.py`.

### Publicar un Take: primero la frase · 25 dic 2026

La barra de Inicio promete una frase y abría un formulario entero. El mismo formulario va ahora en pasos (`data-paso` de
`#aeTakeComposerDialog`; los campos, el borrador y la publicación no cambian):

- **`frase`**: «¿Qué crees que va a pasar?», el cuadro en Playfair, «Dictar» y «Siguiente» (o Intro). Nada más.
- **`remate`**: la frase en su boleto («Cambiar» vuelve a ella), deporte, liga opcional, «¿Por qué lo crees?», guía y, junto a
  «Publicar mi Take», «Una vez publicado, no se edita ni se borra» y, sin sesión, que se pedirá la cuenta.
- **`listo`**: «Ya está dicho», el boleto y «Listo» / «Escribir otro».
- Un borrador con su porqué, una idea ya escrita o volver de entrar abren en `remate`. Dictando la frase, si se dice más de una,
  la primera se queda de frase y todo va al porqué. Con el teclado abierto, la hoja se apoya en él (`fitKeyboard`).
- Pruebas: `tests/take-composer.py`, `tests/take-composer-creible.py`.

### De Inicio a la quiniela, por arriba · 25 dic 2026

«¿Quién gana?» abre la liga y el día del partido que cierra antes, pero la pantalla se queda en el templo, con el título y las ligas a
la vista (`focus(id, {top: true})`). Tocar un partido concreto en otro sitio sigue llevando a su fila.
Prueba: `tests/quiniela-desde-inicio.py`.

### Un Take abierto y «Publicar mi Take»: el mismo boleto · 23 dic 2026

Pedido de Eduard («Unifica el diseño de los takes con CAM Sports», con la captura de un Take abierto). Eran las dos
ventanas de Takes que seguían con el aspecto viejo. Sustituye a «La cita» del 3 nov dentro de la web; la ficha que se
comparte en redes no cambia.

- **Arriba:** el deporte en Playfair y la competición con su nombre («Fútbol · Liga MX», nunca «ligamx»; en «Otros», solo
  «Fórmula 1»). Compartir y cerrar, sin círculo.
- **El boleto:** en la banda, escudo, @autor y fecha; el cuerpo, para leer, con el Take y su porqué; línea de corte; y en
  el papel, «¿Lo firmas o es una burrada?», los dos botones y la barra de votos de NFL, Fútbol y el perfil. Sin comilla,
  filete ni degradado.
- **El propio** no enseña botones: «Así va tu Take» y la barra.
- **Sellado:** «✓ Se cumplió» (dorado) o «✕ No se cumplió» (rojo) y el marcador abren el cuerpo; en el papel, cómo quedó la
  votación («Laurel · solo 3 de 13 lo firmaron»), la frase de quien votó y la barra, en vez de los puntos.
- **La conversación**, como la de los grupos: el lado de cada uno junto al nombre y la fecha a la derecha (el año, solo si no
  es este). Abajo, la barra de papel con el botón dorado. Al abrir, el foco va al Take.
- **Publicar mi Take:** mismos campos y mismo orden. Colores planos, campos de papel, Playfair e Inter, botón dorado de noche
  y azul de día.
- **Comentar después de votar** (30 dic 2026, pedido de Eduard): con tu voto, bajo la barra de votos sale «¿Por qué no?» /
  «¿Por qué sí?» (`#camTvWhy`), con el botón dorado; al tocarlo, «Es una burrada porque…» / «Lo firmo porque…». Votar no abre el
  teclado. Mientras ese cuadro se ve, la barra de abajo se aparta: nunca dos sitios para escribir a la vez. Al bajar a los
  comentarios vuelve, con lo ya escrito. Responder a alguien es otro texto. Publicado: «Ya dijiste por qué ✓», que se sabe por la
  propia conversación y también quita la pregunta en la tarjeta de NFL y Fútbol. El propio y el sellado no preguntan. Si se abre
  con «Comentar» o «Responder», manda la barra de abajo. Prueba: `python3 -B tests/take-dentro.py`.
- `ae-take-replies.js`, `cam-take-conversacion.css` (capa cam-display-clarity; trae sus colores `--tv-*`), `decorate()` de
  `cam-takes-vitrina.js` y `cam-take-composer.css`. Sin cambios en la base de datos.
- Prueba: `python3 -B tests/take-conversacion.py`.

### Takes de grupo · 23 dic 2026

Pedido de Eduard: grupos donde los Takes se queden entre los del grupo y todos los puedan comentar.
No estrena piezas: la barra de papel y el boleto de Takes, dentro de la ventana del grupo.

- **Dónde:** la pestaña «Takes» de cualquier grupo (Clasificación · Takes · Actividad). Un grupo de Takes es solo eso: sin
  pestañas, tabla, puntos ni deporte. Se entra también por «Takes de tu grupo», bajo el mazo de la sección Takes, y desde
  Perfil › Grupo, donde un grupo de Takes enseña los dos últimos.
- **El boleto:** quién y cuándo en la banda; el Take, tres líneas del porqué, los dos botones con su número, el último
  comentario y «Ver y comentar ›». Se vota «Burrada» o «Lo firmo», como en toda la web; el propio no se vota: enseña cómo va.
- **La conversación:** el Take arriba, los comentarios del más viejo al más nuevo con el lado de cada uno (o «Autor») y el
  cuadro para escribir siempre abajo. Borra cada cual lo suyo; quien administra el grupo, cualquiera.
- **Solo los miembros:** tablas propias (`cam_party_takes…`), fuera de listas, perfiles y clasificaciones públicas. Un
  administrador de la web que no es miembro puede borrar el grupo, pero no leer sus Takes. Quien sale deja lo que escribió.
- **Avisos:** Take nuevo en tu grupo y respuestas donde participas; con la conversación abierta, se pone al día sola.
- `cam-grupo-takes.js` y `.css`, ventana en `cam-parties.js`, `ae-notifications.js`; migración `20261223193000_cam_party_takes`.
- Pruebas: `python3 -B tests/grupo-takes.py` y `tests/parties-sql.sh` (permisos, en `tests/party-takes.sql`).
### Perfil › Picks: las comandas · 23 dic 2026

Eduard pidió seguir con Picks después de Takes. Sustituye a la lista de filas del 21 dic, que de un parlay solo enseñaba la
primera selección. Mismo orden que Takes; lo propio es la comanda, que ya era la tarjeta de un Pick en Inicio (2 dic).

- **Orden:** «Tus Picks» → la barra de papel «Cocina tu próximo Pick» → las comandas → las cifras con las flechas → un Pick a
  la vez → lo que falta para la tabla de Chefs.
- **Las comandas** (`cam-picks-perfil.js`): cuelgan de la barra de la cocina, de la más nueva a la más vieja. Dorada con ✓,
  salió; teja con ✕, no; de papel con su fecha, en juego; azul grisáceo, anulado. Momio, de quién habla cada selección y, a más
  selecciones, más larga (tres y «y N más»). La elegida baja un poco. En el perfil propio, el primer sitio es el próximo Pick.
- **Con cuatro o más:** las etiquetas que filtran (acertados, fallados, en juego, anulados).
- **El Pick que se lee:** «Directa» o «Parlay de N» y el momio; cada selección con su ✓ / ✕ y el marcador, con las piezas de
  Picks › Historial (`window.camPickPiezas`); la explicación en corto. En el papel, lo que vale («Si sale, +0.7 puntos. Si no,
  −1.»; «Te dio +2.4 puntos»), los votos y los comentarios. Propio y acertado: «Compartir mi acierto». Ajeno y en juego:
  «En contra / A favor».
- **Tabla de Chefs:** solo en el propio y con menos de cinco Picks resueltos este mes.
- Barra de papel, boleto, votos y flechas, de `cam-takes-perfil.css`; las comandas, en `cam-picks-perfil.css`. Sin cambios en la
  base de datos. Los marcadores se piden de diez en diez Picks.
- Prueba: `python3 -B tests/perfil-picks.py`.

### Perfil › Takes: tu estante · 23 dic 2026

Pedido de Eduard: «en la zona del perfil, mejora y unifica los Takes». Sustituye a la lista de tarjetas del 21 dic.
No estrena piezas: el estante es el de La Hemeroteca, el boleto es el de Rangos y Grupo y los votos, los de NFL y Fútbol.

- **Orden:** «Tus Takes» → la barra de papel para escribir → el estante → las cifras con las flechas → un Take a la vez.
- **El estante** (`book` de `cam-takes-vitrina.js`; estilos compartidos en `cam-takes-vitrina.css`): del más nuevo al más viejo,
  un libro por Take, también los de debate. En el perfil propio, el primer hueco (borde discontinuo y «+») es el próximo Take.
  Tan alto como el libro más alto.
- **Con cuatro o más:** el orden (Recientes, Más apoyados, Más cuestionados) y las etiquetas que filtran.
- **Las flechas van encima del boleto**, para que no se muevan al pasar de un Take largo a uno corto.
- **El boleto:** liga y fecha · cómo va («Se decide el 28 dic», «En juego», «✓ Se cumplió», «✕ No se cumplió», «Para debatir»);
  el Take, el marcador si está sellado y la explicación en un párrafo (`cam-take-resumen.js`). En el papel: propio, los votos,
  las respuestas y, con menos de tres votos, «Compartir y pedir votos»; ajeno, los dos botones para votar (no en lo sellado).
- **En juego o a debate:** si el título habla en futuro o de una temporada, se puede cumplir; si no, es para debatir y se vota
  «En contra / A favor».
- **Unpopular Take:** se marca y se quita en su propio boleto; su libro lleva una cinta. Solo lo ve su dueño.
- Sin Takes, el estante por estrenar. Oculto por moderación: libro apagado, sin compartir ni responder.
- `cam-takes-perfil.js` y `cam-takes-perfil.css`; datos y acciones en `ae-profile.js`. Sin cambios en la base de datos.
- Prueba: `python3 -B tests/perfil-takes.py`.

### Perfil › Grupo: arma tu grupo · 23 dic 2026

Pedido de Eduard: unificar la zona, que dé ganas de crear un grupo, que los grupos que se tienen salgan en juego y que
al final estén las clasificaciones, también las públicas. Mismo boleto que Rangos (`cam-rangos-boleto.css` vale para `.cam-gr`).

- **Sin grupo:** en «Arma tu grupo» se elige Picks, Quiniela o Takes en la banda azul, sin una opción marcada de antemano.
  Debajo van el podio, «Haz una liga entre amigos» y una frase sobre la opción elegida. Se mantienen el nombre, las tres
  ideas y «Crear grupo», que abre la invitación. «Más opciones» conserva el nombre y el tipo. «Crear otro» también pide elegir.
- **Con grupos:** un boleto por grupo, tres como mucho y los demás en lista: su tabla (Semana · Mes · Total, desde el primero
  con resultados), a cuánto vas y, en el papel, los partidos que faltan por elegir e «Invitar». Con una sola persona, el podio.
- **Tus jornadas:** el resumen de la última jornada; los partidos y los filtros, con «Partido por partido».
- **Tus clasificaciones, siempre al final:** NFL, Fútbol, cada liga y Picks. Se toca una y se abre su trozo de tabla; donde
  falta entrar, «Entra ›». Solo se piden las tablas que se juegan.
- **Perfil ajeno:** sus grupos visibles y sus clasificaciones; sin papel ni jornadas.
- **Ventanas de grupos** (crear, unirse, invitación, Mis grupos): mismos colores planos, Playfair e Inter, botones de 14 px
  de esquina. La invitación enseña el podio con tu sitio.
- `cam-grupo-perfil.js`, `cam-profile-quiniela.js`, `cam-parties.js` (podio); estilos en `cam-grupos.css` y `cam-parties.css`.
- Prueba: `python3 -B tests/grupo-perfil.py`.

### Notificaciones › «Tus aciertos» · 23 dic 2026

Pedido de Eduard: que también salga si acertaste la quiniela, algún Take o un Pick.

- **Encima de las dos columnas**, solo si hay aciertos: un boleto ganador en papel por cada uno, que se pasan de lado. Asoma
  el siguiente; con uno solo, ocupa todo el ancho. Papel crema de noche y tostado de día (`--av-paper`).
- **El boleto:** en el talón, la corona de laurel con la cifra; línea de corte con muescas; al lado, qué es, el título, el
  detalle y cuándo.
  - **Quiniela** (NFL y cada liga): un boleto por jornada, no uno por partido: «9 de 13», «+18 puntos · faltan 3 partidos».
    Se pone al día según terminan los partidos. Con todos acertados (tres o más), «Jornada 16, perfecta».
  - **Take:** «Tu Take se cumplió», el Take y cuántos lo vieron venir («Solo 3 de 13 lo vieron venir»).
  - **Pick:** el momio en el laurel y los puntos ganados.
- **Nuevo** = punto en la esquina; suma al globito de Perfil hasta que se abre el panel. Los fallos no se avisan.
- **Al tocar:** la quiniela abre «Tus jornadas» del perfil; el Take y el Pick, su publicación.
- Datos: `cam_my_hits()` y `cam_mark_hits_seen()` (migración `20261223190000_cam_avisos_aciertos.sql`), últimos 90 días y doce
  boletos como mucho. Se lee al entrar, al abrir el panel y cada cinco minutos. Si falla, el panel queda como antes.
- Prueba: `python3 -B tests/avisos-aciertos.py`.

### Notificaciones: dos columnas · 23 dic 2026

Pedido de Eduard: más bonitas y en dos barras, las respuestas a la izquierda y las reacciones a la derecha.
Sustituye a la nota del 3 dic, cuya versión en columnas quedaba apilada por otra hoja de estilo.

- **Dos columnas siempre**, también en el teléfono, y cada una se desplaza por su cuenta. Respuestas es la más ancha.
  Banda azul con filete dorado; colores planos `--av-*`, de día y de noche; Playfair e Inter; nada por debajo de 13 px.
- **Respuestas:** el título de la publicación una sola vez y debajo quién contestó y **lo que escribió**. Tres a la vista
  y «Ver N más». Si el texto no llega, «Te respondió.».
- **Reacciones:** sumadas por publicación, con el número en grande: corazón para «me gusta», pulgar para los votos
  (arriba, a favor; abajo y en teja, en contra), y quiénes.
- **Nuevo** = fondo propio y un punto dorado mientras el panel está abierto. Al abrir, el foco va al título, sin aro en la ×.
- **Dónde:** hoja desde abajo en el teléfono; panel lateral de 660 px en el ordenador. La campana sigue en el perfil propio.
- **La página de detrás no se mueve** con el panel abierto (31 dic 2026): solo se desplazan las dos columnas y, de lado, los
  boletos. Antes, arrastrar en el título, los boletos o los nombres de las columnas movía la página tapada.
- Pinta `ae-notifications.js`; estilos en `cam-avisos.css` (capa cam-display-clarity). Sin cambios en la base de datos.
- Prueba: `python3 -B tests/avisos-columnas.py`.

### Votar un Take: «Burrada» y «Lo firmo» · 23 dic 2026

Palabras de Eduard, iguales en toda la web (sustituyen a «No va a pasar / Va a pasar», «En contra / A favor» y
«Cuestionar / Apoyar», que aún salen en notas más viejas de esta guía). «Burrada» en rojo a la izquierda, «Lo firmo»
en azul a la derecha; también dentro del Take y en los que ya pasaron.
- Cifras: «2 burradas», «8 firmas», «80 % lo firma», «solo 2 de 9 lo firmaron». Razón: «Es una burrada porque…» / «Lo firmo porque…».
- Junto a un comentario, «lo firmó» o «votó «Burrada»»; nunca «dijo burrada», que se lee como un insulto.
- Al abrir un Take sellado, quien votó ve su frase (`.cam-tv-seal-you`), y solo la ve esa persona: «Dijiste «Burrada»… y pasó. Te
  toca ser el burro.», «Lo firmaste y pasó. Lo viste venir.», «La firmaste tú, y era una burrada.», «Dijiste «Burrada» y tenías razón.»
- «¿Qué crees que va a pasar?», para publicar, no cambia. Los votos a comentarios siguen siendo ▲ y ▼.

### «Jala la cuerda» en NFL y Fútbol › Takes · 23 dic 2026

Lo eligió Eduard («Pon el 2 la cuerda») sobre el lienzo «CAM Sports · ¿De qué lado estás?». Sustituye a «Los más
votados» del teléfono y a las listas «Takes populares» e «impopulares» del ordenador (columna derecha).

- **Un Take a la vez.** Título en Playfair, autor, liga y «1 de N»; la escena; los dos botones;
  «No opino, ver el siguiente ›» y el resumen. Sin boleto. En el teléfono la escena va de lado a lado; en el ordenador, con esquinas de 22 px.
- **La escena** (`cam-cuerda.js`, un solo SVG): rojo a la izquierda, los que no lo creen; azul a la derecha, los que sí;
  el lazo dorado se va hacia donde hay más votos; suelo de meandro. Una persona por voto hasta doce por lado; con más,
  la proporción, y el número exacto va en el botón. Tú sales de dorado al frente de tu lado.
- **Pestañas**: Populares (más a favor que en contra), Impopulares (al revés) y Debatidos (con respuestas); diez como mucho.
- **Orden** (Eduard, 23 dic): en las tres, primero los Takes en los que más participó la gente el día anterior (votos y
  respuestas, día de Toronto), no los más recientes. Lo da `ae_take_participation_yesterday()`, que devuelve solo el
  puesto. Los que ayer no se movieron van detrás, por votos o respuestas totales; si la consulta falla, todos van así.
- **Qué entra**: lo que aún se puede cumplir. Fuera los sellados, los de fecha pasada y los que recuerdan algo. Los de
  toda la temporada («ganará la AFC esta temporada») siguen hasta 150 días aunque pasen los 14 de la regla general.
- **Votar** abre «Contigo ya son 2. ¿Por qué no?» y la barra de papel. El cuadro no se abre solo con el teclado, para que
  se vea moverse la cuerda. Repetir tu lado retira el voto. El Take votado no se va de la pestaña mientras lo miras.
- **Sin opinar**: «No opino, ver el siguiente ›» pasa de Take sin votar ni escribir; con tu voto dice «Siguiente Take ›».
- **La explicación, en corto**: un recuadro con el escudo de quien escribió el Take, «Por qué lo dice @autor» y un solo
  párrafo (Eduard descartó separarlo en «Por qué sí» y «Por qué no»). Se toca y se abre el Take entero; abajo, «Leer
  completo ›» y «N respuestas ›» («Retar a un amigo ›» después de publicar tu razón). Lo da `cam-take-resumen.js`: los
  de los Takes que ya estaban el 23 dic se escribieron a mano; los demás salen de las propias frases del Take, y los
  textos cortos van enteros. Si no explica nada, no se inventa.
- Colores propios `--cu-*` en `cam-cuerda.css`, de día y de noche.
- Prueba: `python3 -B tests/cuerda.py`.

### Takes y La Hemeroteca: el mismo boleto y un estante · 23 dic 2026

Pedido de Eduard. Lienzo: «CAM Sports · Sección Takes». Sustituye el aspecto de las notas de diciembre sobre Takes (más abajo); lo que hace cada pieza (votar, deslizar, sellar, comentar) no cambia.

- **Colores y piezas**: los `--ag-*` de `cam-home-olimpo.css`, que ahora también valen con `body.cam-is-takes` (fondo liso, cabecera y barra de abajo). Banda azul con filete dorado, línea de corte, títulos Playfair 24 con su enlace a la derecha. Plano: sin sombras, grabados ni degradados; solo Playfair Display e Inter; botones de 44 px o más. De noche, papel crema = te toca a ti; azul = para leer.
- **Página** (`cam-takes-oraculo.js`): la barra de papel para escribir → las fichas de deporte → el mazo → Laureles → Columnas caídas → Esperan tu veredicto → La Hemeroteca → Se está debatiendo.
- **La ficha del mazo**: autor y liga en la banda; «Se decide el lun 1 mar» si hay fecha; el Take; línea de corte; «Añade tu razón (opcional)»; No va a pasar / Va a pasar; «Desliza para votar» y «Saltar ›». Las dos de atrás se oscurecen (`--tk-shade`) y se aclaran al subir (`--lift`, lo pone `lift()`).
- **Recibo**: «Dijiste «Va a pasar»», el Take, con quién vas, la barra de sí / no y «Comentar (n) ›».
- **Laureles y Columnas caídas** (`rows` en `cam-takes-vitrina.js`, clases `cam-tkl-`): dos filas de tarjetas que se deslizan, seis Takes como mucho en cada una, con el aspecto y los colores del 21 dic (verde lo que se cumplió, teja lo que no; sello en la esquina, escudos en disco claro, votos en puntos, «Leer y comentar ›»). El boleto con pestañas «Ya se decidieron» que las sustituyó unas horas se quitó: Eduard las quiso como antes. Son la excepción a «plano» y a las dos letras de esta sección.
- **El estante** (`shelfBlock`): Eduard no quiso ni templo ni boleto para la Hemeroteca. Cada Take que se puede cumplir es un libro con su protagonista en el lomo (`spineName`: lo que va antes del verbo en futuro, sin artículo ni pronombre —«Rulli le ganará…» → «Rulli»— y hasta 18 letras; en inglés, lo que va antes de «will»). Dorado y de pie = se cumplió; rojo y tumbado, en pilas de tres = no; azul (NFL), crema (Fútbol) o gris azulado (otros) = en juego; con el canto discontinuo = falta veredicto. El alto sale de los votos y del largo del nombre. Los de debate no tienen libro. Tocar un libro lo levanta y lo lee debajo; las etiquetas filtran. Con ratón, dos flechas. Como mucho 48 libros.
- **Se está debatiendo**: un debate a la vez, con flechas (cuatro como mucho).
- **La Hemeroteca**: el mismo estante arriba (sus etiquetas filtran también la lista), buscador, deporte, tipo de Take, la lista en un boleto (Recientes, Más comentados, Más valientes; 8 por página) y El Salón al final.
- «La mayoría acertó X de Y» ya no sale: no está en el diseño aprobado.
- La ventana de conversación, con su marcador sellado, se unificó después (nota de arriba).
- Pruebas: `python3 -B tests/takes-vitrina.py`, `tests/takes-oraculo.py` y `tests/takes-deslizar.py`.

### Picks › Resultados: «¿Quién lo vio venir?» · 31 dic 2026

Pedido de Eduard sobre el Historial: «siento que no se entiende lo que uno puede encontrar ahí».
Sustituye a «Historial más claro» (23 dic). La pestaña se llama **Resultados**; la dirección sigue
siendo `?s=picks&v=historial`, para no romper enlaces. Sin pestañas dentro: cuatro bloques seguidos,
cada uno con ejemplos a la vista.

- **Contra todo pronóstico** (acertaron con +200 o más) y **Parecía seguro** (favoritos que
  fallaron): los dos mejores de los últimos siete días y «El récord» de siempre, con fondo propio.
  «Ver todos» abre la lista entera ahí mismo. El récord de aciertos es el antiguo «Pick histórico»,
  que ya no tiene ficha aparte.
- **La probabilidad manda:** el porcentaje en grande y el momio debajo, en pequeño. «21 %» lo
  entiende cualquiera; «+370», solo quien apuesta.
- **Se cuenta como se habla:** «vio el empate», «vio ganar a los Saints», «iba con Liverpool». Una
  combinada dice qué tenía que pasar («Ganan Saints y Panthers») y debajo los marcadores.
- **Los tuyos**, sobre papel crema: lo que votaste (a favor y sale, o en contra y falla = acertaste)
  y lo que publicaste. Funciona sin cuenta con los votos del teléfono. Sin votos, invita a votar.
  Al crear la cuenta, los votos de Picks abiertos se guardan en ella; los de Picks ya cerrados, que
  el servidor no acepta, se quedan en ese teléfono a nombre de la cuenta (`cam_votos_cerrados_v1`,
  `cam-sin-cuenta.js`). Solo los ve su dueño y no suman para nadie más.
- **Partido por partido:** cada partido una vez, con quién lo vio (✓) y quién no (✕). Primero, donde
  unos acertaron y otros no. Una combinada que acertó este partido y se rompió en otro lo dice. Días
  plegados, el último abierto; filtros Todos · NFL · Fútbol (y Míos con sesión).
- **No se escribe «nadie le creyó»** ni nada apoyado en los votos: no serían de gente.

Se pide al abrir Picks, no en Inicio. Código: `buildResults()` y siguientes en
`assets/community-picks.js`; estilos, `assets/cam-picks-historial.css`. Prueba:
`tests/picks-resultados.py`.

### Picks unificado: las tres pestañas con el boleto · 22 dic 2026

Pedido de Eduard: Picks, Chefs e Historial como Inicio y Hoy. Mismas reglas que «Inicio
unificado»: título Playfair de 24 px fuera, banda azul con filete dorado, cuerpo marino para
leer y papel crema solo donde te toca a ti; colores planos, Playfair e Inter.

- **Picks.** «Cocina tu Pick» (el ejemplo se lee, la acción va en el papel) → Pick del editor →
  «Platos de la semana»: Mejores y Peores siguen en dos boletos, con su plato ✓ / ✕ en la banda;
  se ven 3 y «Ver los N» → «¿Eres Chef?» → Últimos Picks.
- **Un plato se abre ahí mismo** (31 dic 2026, pedido de Eduard: como los Últimos Picks, pero mucho
  más sutil). Se toca la fila; la única señal es una flecha pequeña tras el momio. Dentro, sin papel
  ni cajas: el partido (si el pronóstico no lo dice ya) o las selecciones, la razón del Chef, ▲ ▼ y
  «Ver Pick →», que lleva a la ficha y sus comentarios. Ya decidido, los votos se leen y pone
  «Votación cerrada». Mientras haya un plato abierto la lista no se recoloca, y «Ver los N» sigue
  desplegado al votar. Prueba: `tests/platos-abiertos.py`.
- **Cada Pick:** quién a la izquierda de la banda y qué es a la derecha («Directa · NFL»,
  «Parlay de 2 · NFL»); pronóstico, partido y la frase del Chef en cursiva; en el papel, votar,
  comentar, compartir y «Detalles». Tu voto se rellena: azul a favor, teja en contra.
- **Momios:** en su recuadro, dorado sobre la banda azul, iguales de día y de noche. Sustituye al
  azul cielo del 11 nov.
- **Chefs y quinielas** (`cam-chefs-liga.css`, compartida): en la banda, el periodo a la izquierda
  y Mejores / Peores a la derecha; «Liga CAM ›» junto al título; tu puesto, en el papel. El
  Olimpo, sin rayos ni nubes: la columna elegida es dorada, como en el templo.
- **Historial:** desde el 31 dic es **Resultados** (ver «¿Quién lo vio venir?»).
- «Más recientes primero» no se escribe: la frase del orden solo sale en Arriesgados y Seguros.
- Las ventanas (preparar un Pick, la receta del Chef, Liga CAM) no cambian.

Estilos en `assets/cam-picks-boleto.css` (capa cam-display-clarity). Prueba:
`tests/picks-unificado.py`.

### Quinielas de NFL y Fútbol: «¿Quién gana?» es un templo · 22 dic 2026

Elegido por Eduard entre cuatro propuestas («El templo»), pedido también para NFL y «solo en las
quinielas»: la pestaña Quiniela del teléfono y la página del ordenador. En Hoy sigue el boleto.

- **Frontón:** el título, y solo él. Fuera «La semana» y su filete.
- **Friso:** en Fútbol, las cuatro ligas; en NFL, los días de la jornada, separados por
  triglifos. Tocar un día cambia el partido y la lista. Dice los partidos del
  día o, si ya elegiste, «1 de 3»: por eso ahí no hay «Tu jornada» ni barra de días.
- **Columnas:** los dos equipos (en Fútbol, el local a la izquierda; en NFL, el visitante) y,
  en Fútbol, el empate en el pedestal bajo del centro. Un toque guarda.
- **Color:** la elegida, dorada con ✓; las demás, atenuadas. Terminado el partido, el dorado
  es solo para el acierto: si fallaste, tu columna queda atenuada y dice «Tu pick».
- **En juego y final:** los tantos van en el fuste de cada columna; al final, «¿Quién ganó?».
- **Lista:** un partido por fila, agrupados por hora, sin caja con desplazamiento propio. El
  partido del templo no se repite. El estado solo se escribe si el color no lo dice ya.
- **Guardado:** al confirmar un pronóstico de NFL o fútbol, solo aparece «✓ Guardado» en el partido elegido. En Hoy se muestra la misma confirmación.
- **Colores lisos de Inicio** también en el fondo de Quiniela. La clasificación del
  teléfono va en boleto (apartado siguiente de Quiniela y Takes); en escritorio, la tabla de Picks.
- **Ir a la quiniela** desde Inicio o el perfil deja en el templo, donde empieza.
- **Con la Liguilla en marcha,** las ligas van solas arriba, luego la Liguilla y luego el templo.

Pinta `assets/cam-templo.js` (solo dibuja; deciden `cam-nfl-semana.js` y
`cam-football-semana.js`); estilos en `assets/cam-templo.css` (capa cam-display-clarity).
Prueba: `tests/templo.py`, que sustituye a `football-quien-gana.py` y `nfl-duelo.py`.

### Archivo de noticias por mes · 22 dic 2026

Pedido de Eduard: que «Ver todas» se vea mejor y más ordenado.

- **La más nueva, en grande:** portada, título, resumen y fecha completa. Las demás, en
  lista sin cajas, agrupadas por mes («Diciembre 2026»), con título y día.
- **La portada va entera:** 16:9, la medida de la Redacción. Nunca recortada a lo alto ni
  a medio llenar.
- **Poca letra:** fuera «Archivo editorial de CAM Sports», la frase de debajo y el deporte
  repetido en cada nota; el deporte solo se dice en «Todas».
- **Teléfono:** pantalla completa, con el título y cerrar siempre arriba. Al abrir, el foco
  va al título: ni aro en la × ni teclado. El buscador mide 16 px para que iOS no amplíe.
- **Buscar:** sin nota principal, con el recuento. Un deporte sin notas (hoy, Picks) no
  sale en los filtros hasta que tenga alguna.
- **Volver:** al cerrar una nota abierta desde la lista (×, Escape o «atrás») se vuelve al
  mismo punto, con el mismo deporte, búsqueda y notas cargadas. Otro «atrás» cierra la
  lista. Una nota abierta desde otro sitio se cierra como siempre.
- **Ordenador:** la principal en horizontal y la lista a dos columnas.

Mismos colores y letra que «Últimas noticias» de Hoy. Pinta `assets/ae-news-archive.js`;
estilos en `assets/ae-news-archive-cta.css` (capa cam-display-clarity). Prueba:
`tests/archivo-noticias.py`.

### La Temporada, encima de la clasificación · 31 dic 2026

Pedido de Eduard: una clasificación de la temporada entera «para que la gente nueva entre», que termine cuando
terminan las ligas de Fútbol, con los campeones y las dinámicas nuevas; la del mes se queda como está.

- **Dónde:** NFL y Fútbol › Quiniela, entre los partidos y la clasificación de siempre. Es la misma en las dos.
  En el ordenador, el boleto a la izquierda y «¿Cómo se suma?», abierto, a la derecha.
- **El boleto:** las piezas de la clasificación (`cam-cl-*`, `window.CamTablaLiga`). Banda: «NFL y Fútbol, juntos» y
  hasta cuándo. Sin J · A · F: debajo del nombre, qué le suma («3 meses · 1 campeón»). Cinco filas y «Ver los N».
- **Al tocar una fila:** cada punto y de dónde sale; lo que no cuenta (fuera de los mejores), en gris.
- **Nadie tiene puntos:** «Todos empiezan en 0» y tres cifras: ganar un mes, acertar un campeón, tu Take del mes.
- **Papel = te toca a ti:** tu fila si no estás entre los cinco, o lo que te falta para entrar; debajo, tu Take del mes. Se
  elige y se confirma ahí mismo, sin ventana; después no se cambia. Sin cuenta, solo «¿Y tú?».
- **Cómo suma:** el puesto de cada mes en cada quiniela da 25, 18, 15, 12, 10, 8, 6, 4, 2 o 1 (la mitad con menos de 5
  clasificados) y cuentan los 3 mejores. Campeones, lo que pagaban el día del voto. Take del mes, 5. Enero y
  febrero de la NFL van juntos; mayo y junio de Fútbol, también. Sin cuentas de prueba, como la Liga CAM.

Datos: `cam_temporada_state()` y `cam_temporada_take(p_take_id)` (`20270101011954_cam_temporada.sql`). Pinta
`assets/cam-liga-temporada.js`, que carga `cam-quiniela-standings.js`. Pruebas: `tests/temporada.py` y
`tests/temporada-sql.sh`. **La temporada siguiente** es una fila más en `cam_temporada.temporadas`.

### Quinielas NFL y Fútbol: la tabla de Chefs y El Olimpo · 22 dic 2026

Pedido de Eduard: que las clasificaciones de las quinielas se vean igual que la de Picks,
adaptadas a sus datos, y que también tengan El Olimpo.

- **Un solo diseño:** mismas clases (`cam-cl-*`, `cam-ol-*`), misma hoja
  (`cam-chefs-liga.css`) y mismas piezas (`window.CamTablaLiga`: nombre, escudo, últimos 5,
  laurel). Un cambio en la tabla de Chefs llega a las quinielas. Propio de ellas: el balón
  de la cabecera, las ligas y la fila «Ver los N · Compartir».
- **Tabla:** Mejores / Peores, mes en curso / Histórico (abre en Histórico, decisión del
  18 dic) y «Liga CAM ›». Puntos enteros, sin signo. «Ver los N» enseña a todos.
- **Fila abierta:** su acierto más improbable (en Peores, el favorito que le falló), % de
  acierto y a cuántos puntos va del 1.º.
- **Peores:** solo quien pronosticó al menos la mitad de los partidos del mes (en el
  histórico, desde que empezó) y nunca los tres primeros. En una quiniela no se resta, así
  que sin esto saldría como peor quien menos jugó, aunque acierte.
- **Fútbol:** Todas · Liga MX · Champions · LaLiga · Premier. Sigue a la liga que se está
  jugando arriba; tocar otra en la tabla no cambia los partidos. Los colores de ascenso y
  descenso solo salen en «Todas», porque el rango junta las cuatro.
- **El Olimpo:** en la columna, el momio de su acierto más improbable; debajo, ese acierto
  con la probabilidad que le daban y los tres últimos. Improbable = no era el favorito y le
  daban menos del 40 %. Si no tiene, solo los últimos.
- **Empates:** como en la Liga CAM (aciertos, porcentaje y quién empezó antes). Nadie
  comparte puesto.
- **Nombres:** con una palabra de 14 letras o más, el cuerpo baja hasta 11 px para que
  quepa en una línea (`.is-long`), también en Chefs y Liga CAM. En la columna del ordenador
  y a 320 px se quita J, que es A + F.

Datos: `cam_quiniela_table(p_sport, p_period, p_competition)`. Pinta
`assets/cam-quiniela-standings.js`. Prueba: `tests/quiniela-tabla.py` (incluye la comparación
pieza a pieza con Chefs).

### Chefs: tabla de liga y El Olimpo · 22 dic 2026

Pedido de Eduard. Picks › Chefs deja los dos tableros (Mejores / Peores Chefs) por
una clasificación como la de una liga de fútbol y, debajo, «El Olimpo».

- **Tabla:** selector Mejores / Peores (diez y diez; en Peores, del último hacia
  arriba con su puesto real), mes en curso / Histórico y «Liga CAM ›». Cada fila:
  puesto, escudo de rango con la inicial, nombre, últimos 5 (lleno = acierto, aro =
  fallo), J · A · F y Pts con un decimal. Borde verde: sube de rango (20 % mejor);
  rojo: zona de descenso (20 % peor); solo en el mes. Tocar la fila despliega su
  mejor Pick (en Peores, «El que se le quemó») y «Ver perfil». Al pie, tu puesto o
  lo que te falta para entrar.
- **Nombres:** siempre enteros. Inter 600 de 13 a 17 px según el ancho de la tabla
  (`cqi`), guion bajo atenuado y único punto por donde se parten. Nunca «…».
- **El Olimpo:** los tres primeros sobre columnas acanaladas (I al centro, con
  laurel y rayos; II a la izquierda; III a la derecha) delante del monte. En la
  columna, el momio de su mejor Pick; tocarla enseña los tres que más pagaron.
  Menos de tres clasificados: no sale. Escritorio: al lado de la tabla.
- **Puntos:** cada Pick vale 1. Acierto = lo que paga el momio; fallo = −1. Mínimo
  de 5 Picks resueltos para la tabla y para los rangos de Picks. Si en el mes hay
  menos de tres clasificados, la sección abre en Histórico.

Datos: `cam_chef_table(p_period)`, una llamada por periodo. Pinta
`assets/community-picks.js`; estilos en `assets/cam-chefs-liga.css` (capa
cam-display-clarity). Prueba: `tests/chefs-liga.py`.

### Liga CAM: la clasificación entera · 22 dic 2026

Pedido de Eduard: que la ventana «Liga CAM ›» (Picks, Quiniela NFL y Quiniela Fútbol)
enseñe a todos con el formato del top 10, para que se vea también quién puede bajar.

- **Fila:** la misma de Chefs (clases `cam-cl-*`): puesto, escudo del rango en esa liga
  con la inicial, nombre entero, últimos 5, J · A · F y Pts. Picks, con signo y un
  decimal; quinielas, puntos enteros y columnas algo más anchas (`data-digits`).
- **Zonas:** verde, sube de rango; rojo, puestos de descenso (20 % de abajo), también en
  Cobre, y quien bajaría por dos meses sin clasificar. Tocar la fila dice qué le pasaría
  a su rango si el mes cerrara hoy y deja abrir su perfil.
- **Por clasificar:** quien no llega al mínimo va debajo, con cuántos lleva.
- La fila propia sale marcada; «Tu carrera este mes» va después de la tabla. Ya no se
  repite «En zona Top 10» en cada fila: lo dice el puesto (sigue en Perfil › Rangos).

Datos: `cam_league_board` y `cam_league_form` (últimos 5; si falla, la tabla sale sin
ellos). Pinta `assets/cam-leagues.js`; los estilos comunes de las dos tablas están una
sola vez en `assets/cam-chefs-liga.css`. Prueba: `tests/liga-cam-tabla.py`.

### Perfil › Rangos: tus ligas en un boleto · 23 dic 2026

Lo aprobó Eduard («Hazlo») sobre el lienzo «CAM Sports · Rangos en el perfil».
Sustituye a «Rango actual», «Progreso al siguiente rango» y «Rango por modalidad».

- **Tus ligas** (`cam-rangos-perfil.js`): NFL, Fútbol y Picks con escudo, puesto y
  puntos; donde no se ha jugado, «Entra» y cuánto lleva («0 de 10»). Tocar una
  cambia el boleto. Se abre por la de rango más alto; quien no ha jugado, por NFL.
- **El boleto**: en la banda, el mes o «Histórico» (el puesto del mes y el de siempre
  se confundían). De titular, a cuánto está de subir, de seguir o de entrar. Debajo,
  cinco puestos alrededor del suyo; si la línea de ascenso queda lejos, el último que
  sube, «N puestos más» y sus vecinos, con cuánto le saca cada uno.
- **Papel crema = te toca a ti** (solo en el perfil propio): el siguiente partido, a
  quién alcanza con un acierto, cuántos lleva elegidos y un botón. Si ya no quedan
  partidos para entrar este mes, se dice que el mes siguiente empieza de cero: nunca
  se pide un imposible.
- A los admins no les toca bajar: `story()` lo sabe por `rank_after` y no escribe
  «volverías a Diamante».
- **El camino** (solo en el propio): se toca un rango y sale, mes a mes, lo que hace
  falta para llegar desde el suyo («De Cobre a Oro: 3 buenos meses»). Sale de las
  reglas (`route()`), sin fechas, y no cuenta la historia de ninguna cuenta. En esta
  pestaña, «Ver rangos ›» de la cabecera dice «Cómo subir ›» y baja hasta aquí.
- **Meses anteriores** y, al final, «¿Cómo funcionan los rangos?» con las reglas.
- Las cifras de la cabecera del perfil dicen «Histórico NFL»: son de siempre.
- **Mínimo de las quinielas**: la mitad de los partidos ya jugados, con un tope de 10
  (`20261223135824_cam_quinielas_minimo_diez.sql`). Picks sigue en 5.

Estilos en `assets/cam-rangos-boleto.css` (variables `--rg-*`: el perfil se abre desde
cualquier sección y no hereda las `--ag-*`). Prueba: `tests/perfil-rangos.py`.

### Moverse por el perfil · 26 dic 2026

Los cinco arreglos del audit del perfil. No cambian colores ni piezas.

- **Una fila de quiniela en Resumen abre su tabla** en Grupo, arriba (`camProfileShowTable`, `cam-grupo-perfil.js`), no «Arma tu
  grupo». En un perfil ajeno sin grupos, Grupo empieza por sus clasificaciones.
- **Cada pestaña empieza por su principio**, bajo la barra, aunque la página estuviera bajada (`pinTab`, `ae-profile.js`). Arriba del
  todo, cambiar de pestaña no mueve la ficha.
- **La insignia dice liga y mes:** «1.º NFL · noviembre»; del 4.º al 10.º, «★ Top 10 NFL · noviembre». Un podio de un mes cerrado
  cuenta como medalla: una medalla no se pierde.
- **Un perfil que no existe** lo dice («Perfil no encontrado»), sin rango, pestañas ni botones de abajo.
- **Sin sesión**, «Mi perfil» explica para qué es la cuenta y se abre al entrar.
- Los votos de un Pick se cuentan «en contra» y «a favor»; «burradas» y «firmas» son de los Takes.

Prueba: `tests/perfil-recorrido.py`.

### Perfil · ficha de jugador · 21 dic 2026

Pedido de Eduard: el perfil, ordenado como el de un videojuego. Sustituye a la
cabecera con cápsulas, a la tarjeta «Rango:», a la lista «Primeros pasos» y a las
fichas repetidas de Takes y Picks.

- **Ficha:** fondo teñido del color del rango (`--fj-tint`), cerrar a la izquierda,
  editar y avisos a la derecha (44 px). Escudo con la inicial, nombre del rango en
  su color sobre el @usuario, los siete escudos en fila (los que faltan, en gris;
  abre «Rangos») y tres cifras de su mejor quiniela. Las cifras en Playfair llevan
  `lining-nums`: con las antiguas, «00» se leía «oo».
- **Pestañas:** Resumen · Takes · Picks · Rangos · Grupo, solo texto y una línea.
- **Resumen:** «Tu siguiente misión» (solo el paso que falta), «Tus modos» (una
  línea por modalidad), «Mi liguilla» en temporada, «Medallas» (cuatro, siempre de
  datos reales), «Campeones elegidos» plegado y, para admins, «Estadísticas de CAM
  SPORTS». En un perfil ajeno, además, su mejor Take.
- **Takes:** ver «Perfil › Takes: tu estante» (23 dic).
- **Picks:** ver «Perfil › Picks: las comandas» (23 dic).
- **Rangos:** ver «Perfil › Rangos: tus ligas en un boleto» (23 dic).
- Se dice siempre «grupo», nunca «party».

Estilos: `assets/cam-perfil-ficha.css` (capa cam-display-clarity, clases
`cam-fj-*`). Pruebas: `tests/profile-overview.py`, `tests/perfil-rangos.py`.

### Take histórico elegido por los admins · 15 dic 2026

En NFL y Fútbol › Takes ya no hay clasificación de Takes (Top 10 Mensual /
Histórico). En su lugar, antes de «Demuestra tu conocimiento», va el **Take
histórico** de ese deporte: uno por deporte, elegido por los admins (filas de
`editors`). La placa es la del Salón de la fama con un **laurel** en la medalla
(sin puntos). Sin elegir, el público no ve nada y los admins ven «Elige el mejor
Take de NFL/Fútbol con «Hacer Take histórico» en su tarjeta». En cada Take de
NFL y de Fútbol, solo los admins ven una fila con el botón «Hacer Take
histórico» (laurel, contorno del color del deporte) y «Ocultar»; el elegido
queda marcado «Take histórico» y tocarlo otra vez lo quita. Base de datos:
`cam_take_records.featured` y `ae_set_sport_take_historic(p_sport, p_take_id)`.
Prueba: `tests/take-historico-admin.py`.

### Inicio unificado: el boleto es la única pieza · 22 dic 2026

Lo aprobó Eduard («Aplícalo») sobre el lienzo «CAM Sports · Inicio unificado».
Sustituye a la tarjeta «¿Por qué competir?» y a los colores de Inicio de abajo.

- **Una sola pieza.** «El Take del día», «Ahora, demuéstralo» y la noticia más
  nueva de «Actualidad» son boletos: banda azul (quién a la izquierda, de qué a
  la derecha), filete dorado de 2 px, contenido, línea de corte con dos muescas y
  la acción debajo. Radio 22 px; botones 14 px.
- **De noche, el papel crema es «te toca a ti»**: escribir, votar, jugar la
  quiniela y responder. Lo que solo se lee va en azul marino. De día todo es papel.
- **Colores planos**, los de la cancha y de Instagram: marino `#021b43`, banda
  `#0f3566`, dorado `#fabc55`, crema `#f3ebdd`, teja `#9e2a1c`. Página `#061426`
  de noche y `#f3ebdd` de día; papel de día `#fffbf4`; texto dorado de día
  `#7a5229`. Sin degradados, brillos, sombras ni puntitos de fondo.
- **Dos letras**: Playfair Display (títulos y Takes) e Inter (lo demás).
- **Mismo encabezado** en cada sección: título Playfair de 24 px (21 en 320–360)
  y enlace dorado a la derecha. «Cómo subir ›» abre las reglas de rango.
- **Rangos en una sola escalera** con el borde dorado; el escalón propio (o Cobre,
  sin rango) va con la huella dorada gruesa.
- La barra de abajo y las pestañas toman estos colores en Inicio, NFL, Fútbol y Picks;
  en Takes siguen como estaban.
- En el ordenador, los mismos boletos; en el de la noticia, la foto va a la
  izquierda y el titular a la derecha.

Todo en `assets/cam-home-olimpo.css` (variables `--ag-*` en `body.cam-agora`),
`cam-home-olimpo.js` y `cam-home-jornada.js`. Prueba: `tests/inicio-unificado.py`.

**Más aire · 23 dic 2026** (Eduard lo sentía «muy encimado»). El ritmo de Inicio:

- **El doble de espacio entre secciones que dentro de ellas**: 63 px del final de un
  bloque al título siguiente, igual en las tres; 28 px de la cabecera al titular.
- **Una idea y una acción por boleto.** «Ahora, demuéstralo» es título, escalera y un
  botón: sin la frase «Opinar es fácil…» ni los enlaces a la otra quiniela y a los
  Picks, que ya están en la barra de abajo.
- La noticia grande no lleva «me gusta» ni comentarios en Inicio (sí las pequeñas):
  se vota ahí y lo demás está dentro de la noticia.
- Actualidad enseña cinco noticias: la grande y cuatro en lista.
- La imagen de la noticia grande va siempre entera, en 16:9, también en el ordenador: en la
  cancha de las notas tienen que verse los once.

**Más calmado · 23 dic 2026** (Eduard: «Aplícalo», sobre el lienzo «CAM Sports · Inicio más
calmado»). Solo Inicio; manda sobre lo de arriba donde se contradigan:

- **Un solo boleto: el del Take que se vota.** La sección se llama «Ejemplo de Take». En NFL y
  Fútbol el boleto sigue siendo la pieza común.
- **«Burrada» y «Lo firmo» en contorno**, con el mismo peso (teja y azul). Se llenan al tocarlos y
  mientras se guarda el voto. El rojo lleno ya no es lo primero que se ve.
- **«Ahora, demuéstralo» es una escalera, no una tarjeta.** Va de lado a lado del teléfono (en el
  ordenador, del ancho de la columna) y termina en el templo de la quiniela con el escudo de Leyenda
  CAM entre las columnas. El título y «Cómo subir ›» ocupan el cielo de la izquierda; al abrir las
  reglas, la escalera baja. Debajo, una barra de papel: la quiniela que cierra antes y cuándo cierra.
- **Las reglas de «Cómo subir» van dibujadas** (24 dic 2026; Eduard: «haz que la explicación sea más
  visual»). Marcas para clasificar (5 y 10; acertar o fallar cuenta), diez personas en tres escalones
  para el cierre del mes (2 bajan, 6 siguen, 2 suben) y hojas de calendario para lo que pide dos meses:
  quedarse sin clasificar o llegar a Leyenda CAM. Una frase corta por dibujo; el detalle, en el perfil.
- **La noticia grande se lee sin tarjeta**: imagen con esquinas de 16 px, sección y autor, titular y
  la pregunta en corto con No / Sí pequeños, sin rojo. El comentario sigue empezando por la
  respuesta entera («De acuerdo: …»).
- **Miniaturas con dibujo** para los Power Rankings (podio con el balón de su deporte) y las notas
  (camiseta con un 10): su imagen se cortaba. Las demás noticias, su imagen. Una línea fina entre ellas.
- **Cabecera de día en azul marino** en toda la web: la misma imagen teñida (`multiply`) en lugar del
  velo oscuro, que sobre un cielo claro se veía gris. La imagen se sigue cambiando desde el editor.

### NFL y Fútbol · Hoy con el mismo boleto · 22 dic 2026

Lo aprobó Eduard («Aplica») sobre el lienzo «CAM Sports · NFL y Fútbol unificados».
Solo la pestaña Hoy del teléfono; el ordenador sigue igual. Quiniela y Takes, en el
apartado siguiente.

- **Mismas piezas que Inicio** (`cam-home-olimpo.css` las comparte con
  `[data-cam-tab="hoy"]`): encabezado, banda, filete, línea de corte, papel y botones.
  «¿Quién gana?», el Take y Power Rankings son boletos; las noticias, una lista sin rayas.
- **¿Quién gana?** (`cam-duelo-boleto.js`): banda con la semana o la liga y la fecha
  («vie 25 · 4:30 p.m.», en la hora de quien mira; «hoy» y «mañana» si toca), escudos de 92 px,
  franja del color de cada club y los botones con el nombre en el papel. Elegido en
  dorado; los demás en `#e2d7c2`. Al elegir, «Tu jornada» sale debajo.
- **Tu jornada, plegada** (25 dic 2026, pedido de Eduard): una barra de 48 px con lo que falta por
  elegir («Te faltan 4 partidos», «Jornada completa ✓»); el dorado es la parte ya elegida. Al tocarla
  salen los días con su contador. Sin título a la vista. Un partido que empezó sin elección no cuenta.
- **Sin papel cuando no te toca**: en juego, terminado o sin cuotas no hay botones; el
  nombre y los puntos van bajo cada escudo y quien gana lleva el número dorado. Si el
  único partido en juego es el del boleto, no se repite en «En juego».
- **Power Rankings**: el papel pregunta «¿Cambiarías algo?» y abre la nota de ese
  ranking. Sin nota publicada, no sale.
- Las pestañas (Hoy · Quiniela · Takes) y la barra de abajo son planas en las tres,
  para que no cambien de color al tocarlas. La cabecera mide 60 px, como en Inicio.

Prueba: `python3 -B tests/nfl-futbol-unificado.py`.

### ¿Quién será campeón?: se elige en Hoy y queda en el perfil · 23 dic 2026

Pedido de Eduard: que la elección salga en Hoy y, una vez elegida, solo en el perfil, no en la
quiniela.

- **En Hoy** (y, desde el 30 dic, al final de Fútbol › Takes), debajo de «¿Quién gana?», y solo mientras quede algo por elegir: ni lo ya elegido,
  ni lo cerrado, ni los resultados. Sin nada por elegir, el bloque no sale. En el ordenador, que
  no tiene Hoy, va después de la quiniela con la misma regla.
- **El boleto**, entero en papel: en la banda, la competición y cuándo cierra; los seis favoritos
  con escudo, nombre (apodo en la NFL) y puntos, y «Ver los N». Con varias ligas por elegir, un
  botón por liga encima.
- **Al elegir**, un recibo («Elegiste Chivas») con «Ver en mi perfil» y la siguiente liga. Se va
  al salir de Hoy.
- **En el perfil**, «Campeones elegidos» (Resumen): abierta, en juego, acierto con sus puntos, o
  fallo con quién fue campeón.
- En la vista de admin salen además las cerradas a las que les falta el resultado.

`assets/ae-season-predictions.js` y `.css` (capa cam-display-clarity, con sus propios colores).
Prueba: `python3 -B tests/season-predictions.py`.

### NFL y Fútbol · Quiniela y Takes con el mismo boleto · 22 dic 2026 (noche)

Lo aprobó Eduard («Porfavor») sobre el lienzo «CAM Sports · Quiniela y Takes de NFL y
Fútbol». Solo el teléfono (`body[data-cam-tabs="sport"]`); el ordenador no cambia. Todo
en `cam-sport-quiniela-takes.css`, con las piezas y los colores de `cam-home-olimpo.css`.

- **Quiniela**: arriba, el templo de «¿Quién gana?» con sus partidos (lo eligió Eduard
  después y sustituye al boleto por día de aquel lienzo). Lo demás, en boletos azules.
- **Papel solo donde te toca hacer algo**: los Takes por votar y «¿Y tú?» van en papel;
  lo que es para leer (tabla, Olimpo, resultados) va en azul.
- **Clasificación y El Olimpo**: la hoja compartida con Chefs (`cam-chefs-liga.css`, «Picks
  unificado»), con dos cambios en el teléfono: cinco puestos y «Ver los N», y en Fútbol las ligas
  salen una sola vez, en el friso del templo; el título dice de cuál es la tabla y «Todas las
  ligas ›» la cambia por la de las cuatro. «¿Y tú?» lleva al templo. Los resultados, la tabla de
  la liga y los anotadores, en un boleto.
- **Takes**: «Jala la cuerda» (desde el 23 dic, apartado propio más arriba); los últimos
  Takes, boletos con «No va a pasar / Va a pasar» («En contra / A favor» si ya no
  está abierto).
- **Te faltan por votar** (23 dic 2026, pedido de Eduard: que la cuerda y los Takes de abajo no se confundan y que se
  participe en los demás). Teléfono: el carrusel ya no repite la cuerda. Primero los Takes que nadie ha votado, luego los demás
  sin tu voto y al final los que ya votaste, los tuyos y los que ya no pueden pasar; el tuyo recién publicado sale el primero
  durante una hora. Sin selector Recientes / Amados / Controversiales (en el ordenador sigue). Debajo del título, cuántos no
  tienen ningún voto. Con todo votado, el título vuelve a «Últimos Takes». El puesto se fija al cargar.
- **El carrusel** (23 dic 2026, pedido de Eduard): se pasan de lado y encajan uno a uno;
  asoma el siguiente. Todos miden lo mismo, así los botones no cambian de sitio. Debajo, dos flechas, sin
  «3 de 28» a la vista (lo quitó Eduard, también en «Opinadores distinguidos»; queda para lectores de pantalla). Los siguientes se añaden solos; sin «Ver más». Votar o
  recibir datos nuevos no cambia de Take.
- **Barra de votos** (23 dic 2026, pedido de Eduard): bajo los dos botones de cada Take, rojo a la
  izquierda («20 % 2 en contra») y azul a la derecha («8 a favor 80 %»), cada color bajo su botón.
  Debajo, el total («10 votos»), compartir y las respuestas. Sin votos: barra vacía,
  «Sé el primero en votar» en el sitio de los porcentajes (así los botones no se mueven al votar).
- **Comentar después de votar** (30 dic 2026, pedido de Eduard): con tu voto, donde iba el total («10 votos») sale el cuadro
  «¿Por qué no?» / «¿Por qué sí?» (`.cam-tkb-why`). En reposo mide lo mismo que esa línea. Al tocarlo se abre a todo lo ancho con
  «Es una burrada porque…» / «Lo firmo porque…» y el botón dorado; la tarjeta crece hacia abajo y los botones de votar no se
  mueven. Se cierra solo si está vacío. Publicado: «Ya dijiste por qué ✓» y una respuesta más. Votar no abre el teclado. Sin
  cuenta se escribe igual; se pide al publicar y, al entrar, ese Take sale el primero con lo escrito. Mientras se escribe, los
  datos nuevos esperan (repintar cerraría el teclado). Con cuadro no hace falta «Responder ›»; «2 respuestas ›» se queda.
- **Nombres enteros** en la lista del templo desde 320 px, también «Bournemouth» y
  «Commanders» (`cam-templo.css`). Nunca una palabra partida.

Pruebas: `python3 -B tests/quiniela-takes-unificado.py`, `tests/templo.py`,
`tests/quiniela-tabla.py`, `tests/takes-ultimos-orden.py` y `tests/takes-comentar.py`.

### Últimos Takes · mismo selector que Últimos Picks · 22 dic 2026

En NFL y Fútbol › Takes, bajo «Últimos Takes»: Recientes · Amados ·
Controversiales (`#aeTakesPickOrder`), con las mismas reglas de estilo que
`#cpPickOrder` de Picks y una frase debajo que dice el orden. Amados: más votos
a favor primero (corazón). Controversiales: más votos en contra primero (rayo).
Si empatan, el más reciente va antes. Votar no mueve la tarjeta. Al cambiar de
deporte vuelve a Recientes. Sin Takes, no sale. Por debajo de unos 355 px los
botones van sin icono.

En el ordenador la lista enseña 20 (en el teléfono, carrusel sin frase del orden). Debajo, «Ver N Takes anteriores ›» (en Amados y
Controversiales, «Ver N Takes más ›») trae el resto de 20 en 20 en el mismo
orden y lleva al primero de los nuevos (`#aeTakesMore`). Sin más Takes, no sale.

### Inicio «D · Fusión A + B» · 15 dic 2026

Lo eligió Eduard entre las propuestas A, B y C. Arriba, sin rótulo, “¿Cuántas
veces has dicho «yo lo dije»?” y una línea («Escríbelo aquí. Queda guardado con
tu nombre y la fecha.»). Debajo, una barra tipo buscador «¿Qué crees que va a
pasar?» que abre el formulario y un micrófono que lo abre y empieza a dictar.
«Lo que dice la afición» lleva pestañas segmentadas (Recientes, Populares,
Impopulares). Los Takes van en carrusel (pedido de Eduard a las 14:49): en el
teléfono la pista llega al borde de la pantalla, la primera ficha se alinea con
el texto y la siguiente asoma entera; el titular reserva 3 líneas (2 en el
ordenador) para que las tres pestañas midan lo mismo. Cada
tarjeta (diseño C3, 15 dic): escudo y @autor entero con su rango, la liga en
letra Cinzel dorada sobre el titular, el titular, una barra de apoyo («N % lo
cree», verde sobre teja; sin votos, «Sin votos aún») y abajo ▲ n | ▼ n juntos en
una cápsula (grises hasta que votas; tu voto se pinta verde o teja) y el botón
«Comentar n», que abre la conversación. Sin la hora de publicación. Después, «¿Por qué competir?
Opinar es fácil. *Acertar te sube.*» (arena de día, degradado azul de noche):
tres razones con icono, los siete escudos de `CamLeagues` sobre escalones que
suben de Cobre a Leyenda CAM (el escalón propio se ilumina con el rango de la
cabecera), el «!» con las reglas de rango y los botones «Jugar quiniela» (velo
dorado) y «Subir un Pick» (velo teja). La Actualidad del teléfono va en lista:
miniatura de 64 px, sección encima del titular y «me gusta» y respuestas
debajo; el ordenador conserva su Actualidad. Pruebas en
`tests/home-platos-carrusel.py` y `tests/bienvenida.py`.

### Platos separados y clasificación mensual de chefs · 2 dic 2026

Inicio vuelve al carrusel único (pedido de Eduard, 2 dic 15:14): la comanda
«Cocina tu Pick» a la izquierda y, a su derecha en la misma fila, los accesos
«Mejores platos →» / «Peores platos →», los mejores, el rótulo y los peores.
(Esa mañana se habían separado en dos filas bajo la comanda; se retiró.)
La tarjeta de la izquierda es la opción A «La comanda es la tarjeta»: el papel
con borde dentado es toda la tarjeta (sin la caja azul), 196 × 172 px como los
platos, y la frase «Comparte tu apuesta y pelea por el primer lugar de CAM
Sports.» va bajo «Picks de la comunidad». Rombos de 84 px: el primer plato asoma.
La comunidad no añade avisos sobre el origen de las reacciones ni distintivos
en las firmas. Las tablas de chefs indican mes y año de Toronto;
solo muestran saldos positivos o negativos de resultados confirmados y conservan
un estado vacío explícito cuando todavía no hay chefs de ese tipo.

### Fichas de Quinielas en Inicio · 14 nov 2026

NFL, Liga MX, Champions, LaLiga y Premier comparten cabecera con logo y nombre
de competición, escudos sin discos, hora al centro y nombres en Playfair. Todas
usan el azul NFL de noche y azul pálido en modo claro; 1 azul, X gris azulado y
2 coral. Los escudos comparten la caja NFL de 72 × 64 px, sin deformación.
Los logos de competición cambian de variante con el tema para mantener el contraste.
No hay líneas divisorias ni contornos.
La ficha completa mantiene el acceso al partido concreto dentro de su quiniela;
espera al calendario y a sus actualizaciones antes de enfocar el encuentro, sin
activar el anclaje genérico al inicio de la sección. Al salir se cancela ese acceso.
las opciones no guardan pronósticos desde Inicio. El carrusel, el orden de las
ligas y la tarjeta especial de Liguilla conservan su comportamiento.
Origen: `assets/cam-home-jornada.js` y `assets/cam-home-jornada.css`, compilado
en el paquete de paneles. Se conserva el calendario completo y no se añaden
consultas de datos.

### El marcador como menú vertical · 13 nov 2026

Al final de La semana (NFL y Fútbol), «El marcador» es la primera de tres filas
que se tocan como un menú: El marcador (o La crónica), Clasificación y Mejores
anotadores (NFL, touchdowns) / Goleadores (Fútbol). Se abre una y se cierra la
otra; al cargar, El marcador. Cada fila lleva un icono en círculo, el título en
Playfair y un adelanto en una línea («Líder: Barcelona · 33 pts»). NFL separa
AFC y NFC con dos botones y enseña sus 4 divisiones con «n.º» para los 7 puestos
de playoff; Fútbol sigue a la liga del selector de arriba, con 10 equipos, una
franja de color por zona (Champions, Europa, Conference, descenso, liguilla,
octavos, play-off) y su leyenda. Los datos son una copia de ESPN que
`cam_sport_tables_private.refresh_all()` renueva cada hora; la web hace una sola
lectura (`cam_sport_tables_get`) por competición y visita, al acercarse al menú.
Sin datos, solo El marcador, como antes. Módulo: `assets/cam-sport-tables.js`;
estilos en `assets/cam-nfl-semana.css` (sección 3). Prueba: `tests/marcador-menu.py`.

### Entrada con marca · 10 nov 2026

(Desde el 24 dic 2026, solo al abrir o recargar la web: ver «Cambiar de sección sin
pantalla de carga».) La entrada muestra el
logo oficial sobre azul con una barra bronce en CSS. La pantalla se mantiene al
menos 750 ms desde su primer fotograma visible y espera los datos de la sección,
los módulos públicos,
las fuentes y las imágenes del viewport antes de revelar la composición. Reutiliza el
mismo WebP de la cabecera; no añade vídeos, dependencias ni otra petición de estilos.
El contenido inferior conserva su carga diferida. Los errores liberan la espera y
una salida a los 15 segundos evita bloqueos ante conexiones interrumpidas.
La semana, Takes y Noticias cambian directamente dentro de NFL y Fútbol. Picks,
Chefs e Historial también; los filtros de Actualidad (Todas, NFL, Fútbol, Colegial…)
no abren el cargador. Sus datos se preparan al entrar a la sección. Los detalles,
perfiles y competiciones tampoco repiten la pantalla, ni Atrás/Adelante. Las actualizaciones en segundo plano no la
abren, y una petición existente se espera sin duplicarla.
Se conserva el foco y los bloqueos anteriores, y se respeta movimiento reducido.
Verificación: `npm run test:loading`, `test:desktop` y revisión de navegación.

### Power Rankings arriba y atajos persistentes · 10 nov 2026

En el ordenador, NFL y Fútbol abren con el Power Ranking original por encima
de las columnas de contenido. Los atajos se muestran siempre como navegación
vertical a la izquierda; su panel acompaña el desplazamiento y mantiene el
acceso a quinielas, publicar Take, subir Pick y Mis parties en todas las secciones.
El ancho reservado evita solapamientos y el teléfono conserva sus módulos y
pestañas. El cambio reutiliza los nodos y controladores existentes; no duplica
rankings ni carga datos adicionales.

### Escritorio como página completa · 9 nov 2026

> Sustituido el 24 dic 2026: ver «El ordenador es la versión del teléfono». Sigue valiendo el ancho del contenedor.

NFL y Fútbol ya no separan La semana, Takes y Noticias en tres pestañas del
ordenador. Cada deporte muestra el duelo, noticias, Power Rankings, quiniela y
Takes en una página continua, con clasificaciones, marcador, Lo más leído y
Takes populares/impopulares a la derecha. El teléfono conserva sus pestañas.
Las direcciones antiguas con `v=` siguen abriendo el módulo correspondiente.

Inicio aprovecha el ancho con una noticia principal de altura estable, dos
secundarias y Lo más leído al lado. Picks recupera sus clasificaciones de Chefs
en la columna lateral; Actualidad mantiene sus dos columnas. El contenedor usa
hasta 1440 px, o 1560 px en pantallas grandes, con una columna lateral de 320–350
px. Las columnas tienen alturas independientes en el flujo normal, sin reservar
espacio mediante posiciones absolutas ni alturas mínimas calculadas.

`cam-escritorio.js` mueve los nodos reales con marcas de retorno y restaura su
ubicación al cambiar de sección o tamaño. Los controladores, votos, formularios,
datos y las composiciones del teléfono se conservan. La última sección de
`cam-escritorio.css` es la autoridad de composición de escritorio dentro de la
capa de lectura compartida. Pruebas: `npm run test:desktop`, `test:clarity`,
`test:news-loading`, `test:mobile-nav` y `test:performance`; revisión adaptable de
Inicio, NFL, Fútbol, Picks y Actualidad en día/noche y al pasar de móvil a escritorio.

### Calma y unidad de lectura · 9 nov 2026

Todas las vistas comparten superficie, texto, separador, acento y jerarquía en
`assets/cam-display-clarity.css`, sin otra petición CSS. Se conservan los recursos
de marca y los controles reales. Los atajos se abren con un desplegable común;
el escritorio deja de reservar una tercera columna. Inicio abre con tres noticias,
seguido de la próxima cita de cada quiniela. Los contadores siguen contando el
calendario completo, accesible desde las tarjetas y los atajos.

Los Takes de Inicio comparten Recientes · Populares · Impopulares. Los tres filtros
usan el mismo carrusel horizontal, con tarjetas del mismo ancho, contorno y
tipografía en móvil y escritorio. Todas las entradas quedan disponibles al deslizar,
con desplazamiento nativo, barra horizontal y acceso de teclado. Se reutilizan
los nodos originales, con sus votos, conversaciones y perfiles; vuelven a su sitio
al salir. Actualidad mantiene el despliegue progresivo de comentarios. Las tablas
vacías de Takes conservan el selector de periodo y un mensaje breve; los errores
siguen siendo visibles. En Picks, las tablas completas se consultan en Chefs.

El lector conserva el HTML original y el editor. Solo omite la entradilla cuando
repite el comienzo del cuerpo y acorta las demás a una introducción breve. Una fecha
visible, cuerpo de 18 px y detalles secundarios discretos. El resumen del perfil
aprovecha el ancho disponible sin agregar estadísticas. Día y noche comparten las
mismas reglas. Pruebas: `npm run test:clarity`, `npm run test:editor`,
`npm run test:performance` y revisión visual adaptable.


### Textos más claros · 9 nov 2026

NFL y Fútbol comparten «Takes populares» y «Takes impopulares» con Inicio.
«Demuestra tu conocimiento» lleva una sola frase y el botón de publicar.
Las noticias conservan la entradilla de dos líneas y sus acciones; no muestran
un aviso cuando no hay comentario destacado. La noticia de portada no se repite
en su carrusel inmediato. Ambos rankings de Chefs usan el mismo periodo.

Los destacados editoriales y récords sin contenido confirmado se ocultan al
público; la carga y el error siguen siendo estados distintos. Modo Edición
mantiene disponibles los módulos vacíos. Las etiquetas de Picks se resumen sin
perder tiempo regular, hándicap ni otras condiciones, y el detalle conserva el
mercado completo. El historial mantiene resultado y fecha. Los resúmenes de
perfil usan un contorno por tarjeta y permiten dos líneas para selección y título.
Estilos: `assets/cam-display-clarity.css`, incluido en el paquete de paneles.

### Perfil más claro · 4 nov 2026

Cuatro pestañas: Perfil · Takes · Picks · Mi Party. «Mis jornadas» va al final de
«Mi Party» (perfil propio); «Ver mis jornadas» y `?tab=quiniela` abren Mi Party y
bajan hasta ellas. La cabecera no lleva antetítulo; el foco inicial va al nombre
(no al botón de cerrar). Bajo el nombre, hasta tres etiquetas con lo que destaca
(puesto en la quiniela, perfil de riesgo, campeones, acierto o apoyo), solo con
datos. En un perfil ajeno el botón principal es «Invitar a mi party» (abre «Mis
parties» de quiniela) y compartir queda como icono. En el resumen, «Ver todo ›» va
junto al nombre de cada tarjeta; el Take enseña dos líneas de texto y sus votos, y
solo se llama «más apoyado» si alguien lo apoyó. Debajo, los campeones elegidos.
El perfil propio cambia las tarjetas vacías por «Primeros pasos» (Take, quiniela,
Pick y party); con todo hecho, desaparece. En un perfil ajeno la quiniela va
primero si va en el podio.

### Pestaña «Rangos» · 11 nov 2026

Cinco pestañas: Perfil · Takes · Picks · Rangos · Mi grupo (Party en un perfil
ajeno). En el teléfono se compactan (sin el icono de Mi grupo) y caben de 360 px
en adelante; por debajo, la barra se desliza de lado, la elegida se trae a la
vista y el borde se desvanece donde queda algo por ver. Ningún texto se recorta.

«Perfil» solo enseña el escudo y «Rango: <nombre>» (el rango más alto), con el
enlace «¿Quieres entender el sistema de rangos?», que abre «Rangos». Debajo,
«Primeros pasos» con sus cuatro pasos (Take, quiniela, Pick y grupo; vuelven el
11 nov por la tarde porque invitan a jugar) y «Mi liguilla». En el perfil propio
ya no hay tarjetas vacías de Takes ni Picks.

«Rangos» reúne lo que antes se desplegaba en el perfil: rango actual en grande,
mejor rango y «Rango provisional · Por clasificar»; progreso al siguiente rango
(una modalidad cada vez, con su barra y lo que falta: resultados para clasificar,
puestos y puntos hasta la zona de ascenso, rivales cercanos y la clasificación
mensual); las tarjetas por modalidad; la escalera de Cobre a Leyenda CAM con el
rango actual marcado y los no alcanzados en gris; el historial; y «¿Cómo
funcionan los rangos?» en desplegables con las reglas de
`cam_league_outcome`/`refresh_month`. El escudo de la cabecera abre «Rangos».
Estilos: `assets/cam-perfil-rangos.css` (paquete de paneles).

### El escudo del rango como foto · 11 nov 2026

La foto de cada persona es su inicial en el centro del escudo de su rango (en
lugar del símbolo del rango), el mismo que su perfil llama «Rango actual» (el
más alto de sus ligas; sin ligas, Cobre). Las insignias de rango que no son la
foto de nadie (cabecera, pestaña Rangos, escalera, Liga CAM) llevan su símbolo.
Cada rango tiene su dibujo y su metal, relleno y con una cara más clara:
Cobre rojizo, Bronce pardo, Plata gris azulado, Oro amarillo, Platino verde agua,
Diamante azul y Leyenda CAM morado con un leve brillo (`--rank-fill`,
`--rank-deep`, `--rank-text` en `cam-leagues.css`). En el perfil y en «Editar
perfil» va grande con el nombre del rango debajo, en su color; la línea pequeña
«COBRE · PICKS» bajo el nombre ya no se muestra. En Takes, la conversación,
Picks, Chefs, las quinielas y los grupos el escudo ocupa la caja que tenía la
inicial (nada se mueve). Mientras llega el rango, o si no hay cuenta detrás, un
escudo neutro gris con la inicial. Se pinta con `CamLeagues.avatar(nodo, id)`; los rangos se
piden en tandas con `cam_league_identities`, solo para los escudos a la vista.
Estilos: `assets/cam-escudo-foto.css`. Prueba: `tests/escudo-foto.py`.

### Jornadas en el perfil · 3 nov 2026

Las vistas principales de Quiniela NFL y Fútbol abren automáticamente la jornada
vigente. La pestaña de partidos se llama «Partidos» y los selectores de jornadas
anteriores se trasladan al perfil propio, en «Mi Quiniela». «Ver mis jornadas»
abre ese historial con el deporte elegido. Permite consultar pronósticos guardados
por competición, temporada y jornada, con marcador, acierto, fallo, anulado o
estado pendiente. Los datos se cargan solo al abrir esa pestaña, con paginación
y las políticas de propietario existentes. «Mi Party» mantiene su pestaña.

Fecha: 16 de octubre de 2026. Basada en la página publicada y sus recursos actuales.
Versión visual: `guia-visual.html` en la raíz del proyecto.

## Identidad
Deporte con carácter editorial: confianza, calma, comunidad y elegancia cálida.
Conservar el corredor, el wordmark dorado y los iconos deportivos actuales. Mantener
su proporción original, sin estirarlos, añadir sombras incompatibles ni recolorearlos
por sección. El dorado artístico pertenece a la marca; el bronce identifica acciones.

## Paleta y función
| Función | Noche | Día |
|---|---|---|
| Fondo principal | #081724 | #EEEAE3 |
| Superficie de contenido | #102B3E | #FFFCF8 |
| Texto principal | #F4E8DB | #273B49 |
| Texto secundario | #C5CDD2 | #566876 |
| Acción sobre superficie | #BD8D6B | #855B43 |
| Separador | #49606C | #D9D9D0 |

Paleta consolidada a partir de los estilos existentes; las ilustraciones y los
banners fotográficos conservan variaciones propias. No usar bronce claro como texto
pequeño sobre marfil. En zonas con fotografía, usar una capa de contraste estable.
Objetivo de contraste: 4.5:1 para texto normal y 3:1 para texto grande y controles.
No depender únicamente del rojo y verde: conservar flechas, signos y etiquetas.

## Tipografía
- Newsreader, con Georgia como alternativa: titulares, secciones y nombres de tarjetas.
- Inter, con system-ui como alternativa: lectura, formularios, fechas y controles.
- Wordmark: recurso gráfico original, no una tercera fuente de interfaz.
- Escala de referencia: portada 26–39 px; sección 24–30 px; tarjeta 18–23 px;
  texto 15–17 px; extracto compacto 12–13 px; metadatos 11–12 px.
- Interlineado: titulares 1.1–1.25; lectura 1.6–1.8; información auxiliar 1.4–1.5.
- No imponer estos tamaños a rankings móviles o elementos especiales ya aprobados.
  Evitar cambios globales que alteren la composición de Fútbol, NFL o Picks.

## Espaciado y contornos
Escala: 4, 8, 12, 16, 24, 32, 48 px. Preferir 16–24 px dentro de tarjetas grandes;
12–16 px dentro de módulos compactos. Separar grupos más que elementos relacionados.
Contorno simple de 1 px, sombras suaves; geometría principalmente recta. Conservar
los pequeños radios existentes del diseño móvil aprobado. No añadir ornamentos
nuevos ni contornos dobles. Reservar 2–3 px para foco de teclado visible.

## Componentes
- Noticia: fotografía coherente, categoría, fecha/lectura, título, extracto y acciones.
  Mantener marfil también en el pie diurno; títulos completos al abrir la noticia.
- Portada: título completo en escritorio, extracto corto y dos acciones jerarquizadas.
  El contenido determina la altura; no cortar palabras para forzar un tamaño fijo.
- Botones: una acción dominante por módulo. Secundarias con contorno o texto.
  Texto real y nombre accesible; arte decorativo sin sustituir la interacción.
- Rankings: conservar logos, variaciones y movimiento automático existentes.
  No duplicar listas ni cambiar cantidades o datos desde una revisión visual.
- Cocina Picks: conservar botón artístico compacto y diálogo superpuesto. Guardar
  cierra tras éxito; un error conserva el borrador y muestra el mensaje existente.
- Takes: conservar encabezados, votos, respuestas e historial. Reservar espacio para
  títulos largos y usuarios reales; ningún texto decorativo debe tapar controles.

## Móvil, temas y estados
Revisar 360, 390, 768 y 1366 px, además de zoom de texto. Una columna cuando falte
espacio; textos largos deben envolver y los controles permanecer dentro del panel.
Objetivo táctil 44 × 44 px, con separación suficiente en controles compactos.
Revisar día y noche; carga, vacío, error, contenido largo, foco y diálogo abierto.
Respetar prefers-reduced-motion; las acciones no deben depender de hover.

## Aplicación de esta revisión
Aplicado en `assets/ae-visual-system.css`: tokens independientes; título de portada
completo en escritorio; márgenes e interlineado de noticias; extractos y comentarios
más legibles; pie marfil y acciones en bronce oscuro de día; metadatos y extractos
móviles de portada más legibles. Se conserva el diseño compacto y la expansión.

Las reglas restantes son referencia para cambios futuros, no una afirmación de que
cada componente heredado ya esté migrado a los tokens. No se modifica la base de
datos, los votos, las clasificaciones ni la composición de las secciones deportivas.

## Método para futuros cambios
1. Elegir un objetivo concreto y una pantalla con contenido real.
2. Comparar como máximo dos propuestas manteniendo el mismo contenido.
3. Revisar móvil y escritorio, día y noche, antes de extender el diseño.
4. Aplicar con componentes reales, conservar eventos y estados.
5. Verificar lectura, recortes, foco, acciones, errores y movimiento reducido.

## Mantenimiento
Añadir estilos al manifiesto y regenerar con `node scripts/build-editorial-css.mjs`.
No editar el bundle directamente. Mantener cambios visuales acotados; la guía no
autoriza eliminar funciones ni rediseñar una sección ya aprobada.

## Revisión de tipografía y esquinas (23 oct 2026)
La referencia posterior aprobada usa Playfair Display Semibold en títulos
principales, Libre Baskerville en encabezados secundarios y radios graduados
de 14 a 42 px. `assets/cam-rounded-editorial.css` aplica estas formas a la
interfaz. Esta decisión sustituye las referencias anteriores a Newsreader
y a la geometría recta; los fondos de portada y pie se mantienen.

## Tokens y capa de armonía (20 oct 2026)
Los valores de color, tipografía, espaciado, forma y estados están en
`assets/ae-tokens.css` y se documentan en `docs/tokens.md`. La cabecera y el pie
usan el azul de marca #284A71 (día) / #1C2D40 (noche). `assets/ae-armonia.css`
unifica pestañas, botones, etiquetas, estados vacíos, foco, áreas táctiles y
ritmo vertical. El build (`node scripts/build-editorial-css.mjs`) ya no necesita
Tailwind.

## Banners compartidos · 25 oct 2026

`assets/cam-banner-system.css` define la paleta de todos los banners mediante
`--cam-banner-fill`, `--cam-banner-title`, `--cam-banner-copy` y `--cam-banner-ink`.
Noche: fondo #0B2233, títulos e ilustraciones #F3EBDD, descripciones #C2CDD4.
Día: fondo #F3EBDD, títulos e ilustraciones #0A3268, descripciones #56616C.
Los acentos son #B79A76 de noche y #8D8174 de día.

El renderer convierte los lienzos planos de ilustraciones guardadas en una
imagen RGBA transparente con `cam-banner-artwork.js`. Conserva su URL original
y el encuadre para el editor; la tinta depende del tema real (`html.dark`).
No usar filtros ni mezcla screen para ocultar recuadros. Las fotos y los
escudos no se recolorean. Un archivo que contiene solo un fondo no se muestra
como un pequeño logo. Mejores/Peores Platos tienen fondo liso e iconos SVG
independientes, sin el atlas anterior. Opiniones no reutiliza una imagen del
tema contrario cuando falta una variante.

### Ajustes de ilustraciones y estados

Popular/Unpopular Takes de Home en modo día usan SVG individuales. Se retiran
únicamente las dos URLs antiguas que contenían mármol y el borde de libros
usado como pequeño icono de conocimiento. Las nuevas sustituciones del editor
conservan sus claves y funcionan de forma independiente en cada tema. Los SVG
monocromos propios se usan directamente como máscara vectorial, sin rasterizar.
En modo noche, Demuestra tu conocimiento (Home/NFL/Fútbol) conserva fondo liso
y una sola columna de texto. La cabecera de Quiniela NFL no lleva balón en
ningún tema; Quiniela de Fútbol mantiene su ilustración. Los estados vacíos
de Popular/Unpopular ajustan su altura al mensaje; las listas con contenido
conservan su altura y desplazamiento. Los selectores de quiniela toman su
contraste de la paleta real del banner.

### Tamaño visible de los símbolos · 2 nov 2026

Todos los banners comparten un espacio de 80 × 56 px en escritorio y 64 × 44 px
en móvil. `cam-banner-artwork.js` mide la silueta real, elimina la influencia del
margen vacío del archivo y centra el dibujo. Los símbolos horizontales aprovechan
el ancho adicional para igualar el peso visual de Popular Takes, conservando sus
proporciones. Los SVG propios se siguen mostrando como vectores; las fotografías
y los originales editables conservan sus colores y su identidad. Los recortes de
atlas se analizan por celda, con caché independiente para cada variante.

## Cabecera e iconos compartidos · 2 nov 2026

`assets/cam-header-system.css`, primera fuente del bundle editorial, concentra
la geometría y el acabado bronce de cabecera y barra móvil en la capa
`cam-header`. Sustituye las antiguas hojas de iconos atenuados, navegación
personalizada, acceso artístico y alineación de controles. Las reglas inline
anteriores de sol/luna y avisos ya no se publican.

Los dibujos aprobados de Picks, NFL y Fútbol conservan sus formas; sus viewBox
se ajustan a la silueta pintada, con un trazo principal de 1.55. Opiniones usa
ahora la misma burbuja SVG en escritorio y móvil, con ese mismo grosor de línea,
degradado y proporciones; ya no depende del WebP diferente de escritorio.
La cabecera usa símbolos de 24 px dentro de un marco de 32 × 32 px; el dock
móvil conserva su contorno circular de 37 px con símbolos de 23 px. Las áreas
de interacción miden al menos 44 × 44 px.

Usuario, sol, luna y campana comparten símbolos SVG y el mismo degradado bronce.
El estado claro de la barra inferior usa un bronce más oscuro sobre marfil;
la cabecera conserva el fondo ilustrado azul y la marca oficial de ambos
modos. Las etiquetas, separación, hover, selección y foco salen del mismo
sistema. El contador de avisos es absoluto y no ocupa espacio junto a la
campana. Se mantienen los IDs, eventos, ocultación según sesión y navegación
inferior originales; el selector de tema ya no tiene un círculo exclusivo.

## Contraste de cabecera · 3 nov 2026

El modo claro aplica una sombra de contorno azul oscuro muy fina a la silueta
SVG de los cuatro deportes, al sol/luna y a los controles de sesión. El modo
oscuro conserva el degradado sin sombreado adicional. El control de tema mantiene
sus nombres accesibles dinámicos (Activar modo claro/oscuro), pero solo muestra
el pictograma: se retira la etiqueta visual «Modo». El espaciado conserva el
marco invisible de la segunda línea para alinear los símbolos con el menú.

## Navegación del teléfono · 3 nov 2026

La barra inferior del teléfono es la de una aplicación: **Inicio · NFL · Fútbol ·
Picks · Opiniones**, con Opiniones siempre al final. Reutiliza los botones reales de la
cabecera (Inicio es el filtro «Todos», oculto en escritorio) y conserva Perfil como botón estable de la cabecera, que
abre el perfil propio o, sin sesión, el acceso. Las cinco pestañas usan
símbolos de 22 px sin círculo de fondo; la selección se marca en la pestaña.
Tocar otra vez la sección activa sube al principio.

Dentro de NFL y Fútbol, una barra de pestañas fija bajo la cabecera muestra un
apartado cada vez: **Noticias · Takes · Quiniela · Clasificación** (Power
Rankings en Noticias y Top 10 de usuarios en Clasificación; «¿Quién será campeón?» en
Quiniela, y desde el 23 dic en Hoy). Picks tiene **Picks · Chefs · Resultados**. No se mueve ni se copia
ningún módulo: `assets/cam-mobile-sections.js` solo marca la pestaña en `<body>`
y `assets/cam-mobile-bottom-nav.css` oculta el resto. Cada sección tiene su
dirección (`?s=nfl&v=quiniela`): cambiar de sección suma un paso al botón Atrás
del teléfono y cambiar de pestaña no. Un atajo que lleva a un módulo (Top 10,
Pick del editor) abre antes su pestaña. El escritorio no cambia.
Pruebas: `python3 -B tests/mobile-sections.py` y `node tests/mobile-bottom-nav-browser.cjs`.

### Noticias deportivas · 3 nov 2026

En NFL y Fútbol, los Power Rankings encabezan Noticias. Después aparecen el
encabezado de noticias, una vista previa de la última publicación y el carrusel
de las siguientes tres, sin repetir la última. `cam-sport-news.css` comparte la
presentación de la vista previa entre ambos deportes y temas. Clasificación
conserva las tablas de usuarios; los accesos a Power Rankings abren Noticias.

## Perfil · 3 nov 2026

El perfil se ordena como el de una app (Instagram, X o Sleeper): arriba la
inicial en un círculo bronce como foto, **@usuario** como título y «Miembro desde
…»; debajo, **Editar perfil** (solo el propio) y **Compartir perfil** (enlace
`?perfil=`). Una fila de cifras (Takes · Picks · Acierto · Apoyo) lleva a su
pestaña, y las pestañas (Mis Takes · Mis Picks · Mi Quiniela; en perfiles
públicos, Takes · Picks · Quiniela) quedan fijas al bajar. En el teléfono el
perfil ocupa la pantalla completa. La cabecera compacta usa un acento bronce
junto al rótulo CAM SPORTS y botones con iconos para editar, compartir y cerrar.

**Editar perfil** es una pantalla propia (con «‹ Perfil» para volver; Escape
también vuelve): cambio de nombre de usuario con comprobación en vivo
(disponible / ocupado / formato), confirmación que explica que se inicia sesión
con el nombre nuevo, y la sección Cuenta (código de recuperación y cerrar
sesión). Reglas en la base de datos (`supabase/migrations/20261103130000_cam_username_change.sql`):
3–30 letras minúsculas, números o «_», un cambio cada 30 días, se puede volver
una vez al nombre anterior durante 7 días y el nombre anterior queda reservado
30 días para su dueño. Picks, comentarios y avisos ya publicados pasan al nombre
nuevo. Estilos: `assets/cam-profile-app.css`. Pruebas: `python3 -B tests/profile-edit.py`
y `bash tests/username-change.sh` (PostgreSQL local).


### Inicio y carga del perfil · 3 nov 2026

En Inicio móvil, el Pick del editor precede a la última noticia y a los
carruseles. El preview NFL se oculta solo en Inicio móvil; los rankings
completos permanecen en Noticias NFL. El preview Champions conserva su sitio
en la columna inferior, después de las noticias. Lo más leído precede
inmediatamente a Opinadores distinguidos, reutilizando ambos módulos reales.

El perfil abre su estado de carga en el primer toque. La sesión se lee una
sola vez para pintar la interfaz y se actualiza desde los eventos de Auth;
las consultas privadas siguen autorizadas en Supabase. Takes y Picks aparecen
independientemente cuando llegan, sin esperar el nombre público ni cambiar
la pestaña elegida. Cerrar sesión invalida las respuestas pendientes.
Pruebas: `node tests/profile-loading.mjs`, `node tests/home-mobile-order.mjs`
y `node tests/mobile-bottom-nav.mjs`.

## Consolidación de estilos · 4 nov 2026

La entrega mantiene el orden original de reglas y los límites entre estilos
inline y scripts, con 11 hojas CSS propias en lugar de 28. Los componentes
editables siguen en sus archivos de origen; los dos manifiestos indican dónde
compila cada uno. Regenerar con `npm run build:styles` y comprobar con
`npm run test:performance`. El compresor conserva colores, valores y prioridades.
Se retiraron cinco hojas antiguas de cabecera sin referencias activas.

La comparación previa a la publicación conserva 31 propiedades CSS de todos los elementos de la interfaz
entre el CSS original y consolidado, en las cinco secciones, día/noche y anchos
360, 390, 768 y 1366 px. El único cambio de geometría intencional es el aviso
compacto del Pick del editor cuando está vacío o falla su carga; la ficha vigente
mantiene su diseño. Los mensajes distinguen Picks activos de su historial.
Las fichas de Takes para X se exportan a 1200 × 675 (16:9) en todos los modos de
texto, centrando la composición original sin deformarla. Historia, TikTok,
publicación y Foto conservan sus dimensiones y comportamiento.

### NFL y Fútbol · La semana · 4 nov 2026

Ambos deportes abren **La semana · Takes · Noticias** en móvil. La cabecera de
La semana muestra solo el título: sin la edición NFL ni el resumen de horarios.
El duelo separa el botón principal «Publicar mi take sobre este duelo» de las
selecciones de quiniela. No lleva «Tu opinión». Las tarjetas inferiores van
bajo «Juega la quiniela», sin explicación adicional; conservan «Participar en
la quiniela →». Sigue la quiniela completa. El editor (NFL) y el marcador cierran
la pestaña, después de ella, sin adelantar resultados lunes o martes.

Fútbol reutiliza el selector de ligas, el calendario, equipos y elecciones de
su quiniela. El duelo y las tarjetas corresponden a la competición y jornada
vigentes, con local/empate/visitante y sus puntos publicados. Cambiar de liga
conserva lo guardado; una respuesta atrasada no sustituye la competición actual.
Power Rankings sigue completo en Noticias. Los enlaces antiguos `v=quiniela`
abren La semana y los accesos a partidos enfocan el día y la tarjeta correctos.
La composición de escritorio se conserva.

## Escritorio · secciones y pestañas · 8 nov 2026

El ordenador tiene las mismas secciones, pestañas y direcciones (`?s=…&v=…`) que el
teléfono, compuestas para pantalla grande. La cabecera ordena **Inicio · NFL ·
Fútbol · Picks · Actualidad · Perfil** (Perfil sustituye a «Iniciar sesión», como en
el teléfono). Bajo ella, la misma barra de pestañas (`#camSectionTabs`) se queda
fija al bajar, con el nombre de la sección a la izquierda y la pestaña activa
subrayada en dorado; responde al ratón, al teclado (flechas) y al foco.

Rejilla: ≥ 1280 px, carril de atajos (Quiniela NFL, Quiniela Fútbol, Publicar Take,
Sube tu Pick, Mis parties) · contenido · carril derecho fijo (hasta ~1320 px);
1024–1279 px, los atajos pasan a una fila de cinco fichas sobre el contenido;
761–1023 px, una columna con el carril derecho al final. Lo que va «a todo el ancho»
(sub-barra, «Cierran pronto») cubre también el sitio de los carriles y su banda
llega a los bordes de la pantalla sin crear scroll horizontal.

Inicio usa «Tu jornada»: «Cierran pronto» como tira de marcadores con flechas ‹ ›,
una noticia principal y cuatro secundarias, Takes de la comunidad en rejilla de tres,
y después Popular/Unpopular Takes, Genios y Anoetos (una tabla debajo de la otra),
Take histórico y Picks de la comunidad. El carril derecho lleva los Power Rankings
NFL y Champions (top 5) con lo que la página ya cargó. Lo más leído y Opinadores
distinguidos siguen en Actualidad.

No se copia HTML: `assets/cam-escritorio.js` marca `body[data-cam-desk]`, presta los
atajos de «Tu jornada» al carril y los devuelve al pasar al teléfono; las reglas de
qué enseña cada pestaña (`assets/cam-mobile-bottom-nav.css`) valen en todos los
anchos. Estilos: `assets/cam-escritorio.css` (paquete `cam-perf-app-panels.css`, capa
`cam-header`). Prueba: `python3 -B tests/escritorio-secciones.py` (1024/1366/1920,
día y noche).

### NFL y Fútbol en escritorio · 8 nov 2026

> Sustituido el 24 dic 2026: ver «El ordenador es la versión del teléfono».

**La semana** se ve también en el ordenador (`cam-nfl-semana.js` y
`cam-football-semana.js` ya no dependen del ancho). Su cabecera ocupa todo el ancho
(en Fútbol, con el selector de ligas); debajo, el duelo de la semana a la izquierda y,
a la derecha, En juego, ¿Le ganas al editor? y el marcador o la crónica; la quiniela
completa cierra la pestaña. Sin nada a la derecha, el duelo ocupa todo el ancho. Es
una rejilla con áreas sobre `#freeTakes` (La semana y su cuerpo con
`display: contents`): no se mueve ningún módulo. «¿Quién será campeón?» va al carril
derecho cuando tiene contenido.

**Takes**: Últimos Takes en rejilla de 2 (hasta 1279 px) o 3 columnas; Opiniones
populares/impopulares en el carril derecho (se devuelven a su sitio al cambiar de
pestaña o al teléfono); Top 10 de la comunidad (Savant/Rookie, Respira Fútbol/Vende
Humos, una tabla debajo de otra) y Take histórico siguen en el centro.
**Noticias**: Power Rankings con su diseño de siempre y las noticias; en Fútbol, Lo
más leído en el carril derecho (vuelve a Actualidad al cambiar de sección).

### Picks, Actualidad y Perfil en escritorio · 8 nov 2026

**Picks** tiene Picks · Chefs · Resultados. En Picks, el Pick del editor, el feed y
los platos van en el centro, con Mejores y Peores Chefs y Mis parties a la derecha
(al final, hasta 1023 px). Resultados va a una columna, con sus dos primeros boletos
lado a lado desde 900 px (31 dic 2026). En Chefs, Mejores y Peores Chefs van lado a lado a todo el
ancho. Las tablas de Chefs no se mueven de `#communityPicks`, porque sus estilos
dependen de él: la columna derecha es una rejilla sobre `#footballTakes`
(`.ae-picks-layout` y `#communityPicks` con `display: contents`). En el ordenador,
`ae-picks-premium.js` agrupa el feed en `.ae-picks-community-main`, que ahora también
respeta las pestañas.

**Actualidad** («Actualidad moderna», 9 nov) ya trae su propia columna derecha con
Opinadores distinguidos y Lo más leído; en el ordenador solo se añaden los atajos a la
izquierda (no se presta nada: sus estilos dependen de `#aeOpinions`). Si la página
abre directamente en Actualidad, `ae-home-weekly-layout.js` marca ahora el sitio de Lo
más leído en la portada (`#aeHomeSidebarFeatures`) y no en el hueco de Actualidad, para
que vuelva a Inicio al salir (solo escritorio).

**Perfil** (≥ 1024 px): la ventana se ensancha (hasta 1180 px) y se reparte como en
ESPN Fantasy o Sleeper. A la izquierda van la foto, @usuario, lo que destaca,
«Editar perfil» y «Compartir perfil». A la derecha, las pestañas fijas y su
contenido. «Cerrar» sigue arriba a la derecha. Es una rejilla sobre los propios
hijos de `#aeProfileDialog`, sin mover nada. «Editar perfil» ocupa la ventana entera.

### Auditoría visual aplicada · 10 nov 2026
Ligas con icono y nombre visible; platos identificados por votos y Chefs por resultados.
La fase de clasificados se llama Elige tus 8 y el cuadro futuro se presenta como Próximamente.
La selección del duelo precede a Publicar Take; en escritorio la quiniela sigue al duelo.
Los periodos de quiniela abren en mensual con tabla visible. Los detalles de Picks usan
la superficie común. El Pick histórico conserva su diseño propio (perfil arriba, partido como
título, ficha del momio y puntos): el 10 nov a las 17:36 se había aplanado y se restauró.
Historial y Chefs aprovechan el desplazamiento de la página. Se conserva la navegación
móvil, las rutas, los controles y las reglas de puntuación. Los grupos usan Mis grupos.

## Bienvenida y tarjetas de sección · 18 nov 2026

- **Inicio · 15 dic 2026 (diseño D).** “¿Cuántas veces has dicho «yo lo dije»?” y «Eso es un Take: decir lo que va a pasar antes de que pase.» (24 dic; antes «Escríbelo aquí…») aparecen sobre la barra «¿Qué crees que va a pasar?» en los dos temas, con o sin sesión. La barra abre el formulario directamente y el micrófono además empieza a dictar.
- La guía de tres pasos se puede abrir con `camIntro.open('inicio')`. Solo aparece automáticamente si falta la bienvenida integrada y es la primera visita a Inicio sin sesión ni enlace directo. Presenta un ejemplo, los siete rangos y tres accesos para publicar un take, jugar la quiniela NFL o preparar un pick.
- **Tarjetas de sección** (NFL, Fútbol, Picks, Actualidad), la primera vez que se abre cada una (24 nov, como el paso 3 de la bienvenida): título corto y tres cuadros que se tocan enteros y llevan a su sitio, sin botón grande; «Ahora no» la cierra. El primero va destacado y lleva el dato en vivo. NFL: «¿Le ganas al editor?» (·«Va con los Lions. ¿Y tú?» o «Cierra en 1 d 5 h») → La semana; «Publica tu Take»; «Lee las noticias». Fútbol («El fútbol, jornada a jornada»): «Elige a tus 8» / «Arma tu cuadro» en la Liguilla, «Juega la jornada» («Liga MX · cierra en…»), «Publica tu Take» (sin Liguilla: «Lee las noticias» al final). Picks: «Prepara tu primer Pick», «Mira la tabla de Chefs», «Revisa el historial». Actualidad: «Mira lo más debatido», «Lee las columnas», «Conoce a los distinguidos». Una «i» al final de las pestañas la vuelve a abrir.
- **Forma:** hoja que sube desde abajo en el teléfono (también apaisado) y tarjeta centrada de 460 px en ordenador y tableta. Noche: fondo #0d2536, dorado #e3b979, crema #f4e8db, botón #d4ae83 con texto #0b2233. Día: papel #fffaf2, cobre #7a5229 (botón) y tinta #13283a.
- **Letra:** título y cita en Playfair; texto corrido en la serif del cuerpo; etiquetas y botones en Inter (capa `cam-rounded-editorial`, como el resto).
- **Calma:** sale 0,9 s después de la pantalla de carga y solo si no se está tocando ni bajando la página; si en 10 s no hay calma, se queda para otra visita. Nunca encima de otra ventana ni del aviso de «desliza», que espera a que se cierre. Se cierra con ×, tocando fuera, deslizando hacia abajo, Escape o el botón secundario. «Reducir movimiento»: sin animaciones.
- Archivos: `assets/cam-bienvenida.js/.css` (al final de `style-sources.json`). Prueba: `python3 -B tests/bienvenida.py [--shots DIR]`.

## Fichas para compartir clasificaciones y la semana de una party · 3 dic 2026

Mismo lenguaje que las publicaciones de @cam_sports_club (Quiniela NFL ·
Pronósticos jornada 12): azul noche con montañas en la niebla y pinos en los
lados, logo crema arriba, título en Playfair 600, píldora dorada con letras
espaciadas en azul noche, tablas con borde dorado redondeado y cifras en
Playfair cursiva dorada, frase final en cursiva y `camsports.github.io` al pie.
Todo se dibuja en `assets/cam-standings-share.js` (lienzo, sin imágenes nuevas);
la ventana reutiliza la de compartir Takes (`cam-pick-share.css`) y sus cinco
destinos con las mismas zonas seguras (Historia, TikTok, Publicación, X, Foto).

- **Quiniela NFL / Fútbol**: botón «Compartir» al final de la fila «N
  participantes · Tu puesto #N». «Clasificación de CAM Sports» = Top 10 del
  periodo (mensual o histórica; tu fila con un velo dorado). «Mi puesto» = tu
  nombre, «2.º» grande, «de N participantes», puntos/récord/acierto y las cinco
  filas a tu alrededor.
- **Mis picks (Quiniela NFL)**: «Compartir mis picks» junto a «Ver mis
  jornadas». La misma tabla que la publicación de los admins con una sola
  columna (la tuya): «PARTIDO | @usuario», debajo «Récord semana previa» (o de
  la jornada, cuando ya hay resultados) y «Récord total» de la temporada.
- **Party de quiniela**: «Compartir» junto a «Invitar». «La semana» = la misma
  tabla con hasta 4 miembros (3 en TikTok), candado si el partido de un amigo
  aún no empieza, «—» si no eligió. La «Clasificación» de la party usa la tabla
  del Top 10.
- Regla de sencillez (Eduard, 3 dic): solo los colores de CAM Sports (azul
  noche, crema, dorado). Nada de colores de equipos ni casillas verdes o rojas:
  el acierto lleva un ✓ dorado pequeño y el fallo queda atenuado con una ✗.
  Partidos en crema, «Pronósticos · / En juego · / Resultados · Jornada N» en la
  píldora.
- Escudos de los equipos solo si el CDN los entrega con permiso CORS; si no,
  abreviaturas (la ficha nunca falla por un escudo).

## Takes · «El Oráculo» en el lugar de Actualidad · 18 dic 2026

Pedido de Eduard: Actualidad sale de la navegación y Takes ocupa su sitio. Barra del
teléfono **Inicio · NFL · Fútbol · Picks · Takes** (Perfil sigue arriba); cabecera del
ordenador igual, con Perfil al final. NFL y Fútbol no cambian. `?s=takes` abre la
sección y la dirección vieja `?s=opiniones` también; un enlace a una opinión
(`?opinion=…`) sigue abriendo su lectura.

- Cabecera centrada: «El Oráculo · Takes» (Cinzel), «¿Va a pasar?» (Playfair cursiva),
  una línea de explicación, «+ Publicar mi Take» y fichas Todo · NFL · Fútbol · Otros.
- El mazo: un Take a la vez en tarjeta crema (de día, azul noche como «La cita»):
  liga, fecha que se lee del título («Sáb 19»), titular, autor y «No va a pasar» /
  «Va a pasar» (cuentan como cuestionar / apoyar). Tras responder: barra de la
  afición, «Vas con el N %» o «Vas contra…», y «Siguiente Take ›».
- El veredicto: «La mayoría acertó X de Y» con un punto por Take sellado (dorado si
  la mayoría acertó). Laureles (se cumplió y casi nadie lo creía) y Columnas caídas
  (todos lo creían y no) con el marcador. «Esperan tu veredicto»: Takes cuya fecha ya
  pasó, con «Se cumplió» / «No».
- El sello lo ponen los admins desde la misma sección (Se cumplió / No se cumplió y
  marcador opcional); un Take sellado ya no admite votos. No es una puntuación.
- Archivos: `assets/cam-takes-oraculo.js/.css` (CSS al final de `style-sources.json`),
  migración `supabase/migrations/20261218213000_cam_take_verdicts.sql`
  (`cam_take_records.verdicts`, `verdict_votes`, `ae_public_take_verdicts`,
  `ae_set_take_verdict`, `ae_vote_take_verdict`). Prueba: `python3 -B tests/takes-oraculo.py`.

### Takes más visuales y «La Hemeroteca» · 21 dic 2026

> El aspecto (debates, templo, cifras) se cambió el 23 dic 2026: ver «Takes y La Hemeroteca: el mismo boleto y un estante». Siguen valiendo las tarjetas de Laureles y Columnas caídas, los datos, los filtros y la ventana de conversación.

Pedido de Eduard: que la gente quiera leer y comentar, con Takes históricos y categorías;
«más visual». Lienzo aprobado: «CAM Sports · Takes: tarjeta nueva y La Hemeroteca».
No se llama «Los Anales» a propósito (Eduard lo descartó por la burla que puede tener).

- **Tarjeta de Take** (`.cam-tkv-card`): arriba el partido con los escudos de la quiniela
  (NFL_TEAMS y `cam_football_teams`; si no cargan, la abreviatura sobre círculo crema) y el
  marcador grande en Cinzel, o «VS» y la fecha si aún se juega. Sello estampado en la
  esquina (verde «Se cumplió», teja «No se cumplió», dorado punteado «Se decide el…»).
  De fondo, un laurel, una columna rota o un bocadillo. Después: autor, Take **sin la
  fecha del título**, dos líneas del argumento entre comillas, votos en **puntos** (uno por
  persona; llenos = le creyeron) y «Leer y comentar ›» / «Sé el primero en comentar ›».
  Lo de admin (Quitar sello, Hacer Take histórico, Ocultar) va dentro de «⋯».
- **Filas en carrusel** con estandarte (degradado de la marca de noche, arena de día):
  Se está debatiendo (en juego, los más comentados), Laureles, Columnas caídas.
  «Ver todos ›» abre la Hemeroteca filtrada.
- **La Hemeroteca** (vista dentro de Takes; Atrás del teléfono vuelve): templo dibujado,
  buscador, cuatro cifras que filtran (se cumplieron, no, en juego, falta veredicto),
  deporte, tipo de Take (Quién gana, Goles y puntos, Jugador, Temporada, Debate), orden
  (Recientes, Más comentados, Más valientes), el Salón (laurel del mes automático y los
  Takes históricos que eligen los admins) y la lista por páginas de 8.
- **Dentro de un Take sellado**: el marcador arriba con el sello y los votos en puntos;
  cada comentario dice «iba con Va a pasar / No va a pasar» (`ae_take_comment_sides`).
- Esquinas: la capa global `cam-rounded-editorial` (y `cam-banners` en la conversación)
  gana a las reglas sin capa; las esquinas de la vitrina van en esas capas.
- Archivos: `assets/cam-takes-vitrina.js/.css`, migración
  `supabase/migrations/20261221090000_ae_take_comment_sides.sql`.
  Prueba: `python3 -B tests/takes-vitrina.py [--shots DIR]`.

## Takes que se creen · «Publicar mi Take» · 18 dic 2026

Pedido de Eduard: los Takes de ejemplo «no son lo que esperamos que sean los takes» (parecían líneas de apuesta).

- Arriba del formulario: **«¿Qué ves venir que los demás no?»** y «Dilo en una frase que alguien pueda discutir».
- El título y el Take traen un ejemplo atrevido en voz de aficionado (`EXAMPLES` en `cam-take-composer.js`), según el deporte elegido y distinto cada vez que se abre.
- Si lo escrito suena a apuesta (una cifra exacta de puntos, goles o yardas, «momio», «hándicap», «+150»…), sale bajo el título el aviso `.cam-tc-pickhint` con «Subirlo como Pick». No bloquea: se puede publicar igual. Ojo: `.cam-tc-hint` ya es la nota del dictado.
- La semana NFL ya no propone «ganan por 10 o más» ni «remontan en el último cuarto», sino ideas con opinión. La escala dice «más se recuerda si aciertas» (los Takes no dan puntos por ahora).
- Prueba: `tests/take-composer-creible.py`.

## Deslizar la ficha de Takes · 21 dic 2026

- En el mazo «¿Va a pasar?» la ficha se arrastra como en Tinder: a la derecha vota «Va a pasar», a la izquierda «No va a pasar». Pasa con un 30 % del ancho o con un gesto rápido; si no, vuelve a su sitio. En vertical la página baja con normalidad y no cambia de sección (`data-cam-no-swipe`).
- Mientras se arrastra asoma el sello del lado (verde «Va a pasar», rojo «No va a pasar»). Los botones siguen ahí para quien no quiera deslizar.
- Después de votar queda lo de siempre: el resultado, «Comentar» (el cuadro empieza con «Va a pasar porque…» o «No va a pasar porque…») y «Siguiente Take ›».
- Al pie, «Desliza para votar» y «Saltar» si hay otra ficha. En pantallas táctiles, un amago una vez al día hasta que la persona desliza por primera vez. Sin amago con movimiento reducido.
- Prueba: `python3 -B tests/takes-deslizar.py`.

## Mazo de Takes fluido y opinar antes de votar · 21 dic 2026 (2.ª vuelta)

- Mazo de verdad: la ficha de arriba y las dos siguientes asomando detrás (mismo alto, `inert`). Al arrastrar, la de atrás crece; al votar, la ficha sale volando con la velocidad del dedo y la de atrás ocupa su sitio. Si no llega, vuelve con un pequeño rebote.
- El voto es inmediato: la sesión se lee del navegador (`getSession`) y `ae_vote_free_take` se guarda por detrás. Si falla, el Take vuelve arriba y «Tu voto» lo dice. Al votar solo se repinta el mazo, nunca la página entera; con una ficha en el aire o bajo el dedo, cualquier repintado espera a que termine.
- La ficha del mazo es un boleto (23 dic 2026; antes, una entrada de estadio con grabado).
- Debajo de la línea perforada, «Añade tu razón (opcional)» abre un cuadro antes de votar. El texto se publica en la conversación con el voto (`ae_post_take_reply`).
- Debajo del mazo, «Tu voto»: lo que dijiste, con quién vas, el % y «Comentar» (abre la conversación con el cuadro listo) o «Ver» si ya opinaste.
- Al acabar: «Ya dijiste lo tuyo» con «Ver mis votos» (repasa las fichas votadas, con resultado y comentario) y «Publicar mi Take».
- Prueba: `python3 -B tests/takes-deslizar.py`.

## Takes · texto limpio y pantalla de carga · 21 dic 2026

- Sin «El Oráculo · Takes». Título: «¿Qué crees que solo tú crees?»; debajo: «Crea tu Take. Una vez publicado, quedará para la historia.» (luego «Publicar mi Take» y las fichas Todo · NFL · Fútbol · Otros).
- Sobre el mazo solo los puntos, centrados; «Te faltan N por decidir» queda solo para lectores de pantalla.
- Al abrir la web directamente en Takes, la pantalla de carga de CAM SPORTS espera a que lleguen los Takes (`camPageLoader.begin` en `cam-takes-oraculo.js`). Al llegar desde otra sección no sale (24 dic 2026).

## Takes · la parte de abajo, más tranquila · 21 dic 2026

- «El veredicto» ya no va suelto bajo el mazo: «La mayoría acertó X de Y» va en la entrada a La Hemeroteca, bajo sus cifras.
- «Se está debatiendo» enseña la conversación: el partido en pequeño y el Take arriba; el último comentario, quién lo dijo y con quién iba (`ae_take_comment_thread` y `ae_take_comment_sides`); «Responder ›».
- Encabezados de las filas sin caja (icono, título, frase y «Ver todos ›»). Tarjetas más bajas: escudos de 40 px, título en 2 líneas, sin extracto; la liga junto al autor solo si la cabeza no la dice. Sellados sin comentarios: «¿Lo viste venir? Comenta ›».
- «Esperan tu veredicto» como las filas: escudos en pequeño, Take sin la fecha, autor y día, botones «Sí, pasó» / «No pasó».
- Orden: Se está debatiendo → Laureles → Columnas caídas → Esperan tu veredicto → La Hemeroteca.

## El final de las noticias · 23 dic 2026

- Orden: la nota → el boleto «Tu turno» → Me gusta y Compartir → «La conversación» → una sola lectura siguiente → «Todas las noticias».
- **Boleto** (`#camNotaCierre`, `assets/cam-nota-cierre.js` y `.css`): la misma pieza que Inicio. La pregunta sale de la propia nota, sin campos nuevos:
  - Notas de un partido (tres o más «Nombre: 8.5.» en negrita): se elige jugador y se sube o baja su nota de medio en medio. De entrada salen las tres notas más altas y las tres más bajas; «Ver los N» abre el resto.
  - Power Rankings: «¿A quién moverías de puesto?». Se toca un equipo y se sube o baja, del 1.º a «Fuera» del top. Salen los cinco primeros y «Ver los 10». Entiende también los rankings antiguos, sin marcas.
  - Si la última línea es solo una pregunta, pasa a ser el título del boleto y no se repite en el texto.
  - Las demás: la idea que se discute (el titular entre comillas) con la pregunta y las dos respuestas de Inicio (`window.camNewsAsk`).
- Se publica un comentario normal con la respuesta delante («Anthony Gordon: 7 en vez de 5.5. …»). La cuenta se pide al publicar y lo escrito se queda, también al cambiar de noticia.
- **La conversación**: una lista, de lo nuevo a lo antiguo. «Recientes / Más apoyados» aparece desde diez comentarios. No hay bloque de «Más cuestionados».
- El lector usa los colores planos de Inicio (`--cam-marble-*` en `ae-chronicle-marble.css`). En el teléfono no salen la ficha de sección y tiempo de lectura ni «Copiar enlace» (lo trae Compartir); en ordenador siguen.
- Pruebas: `python3 -B tests/nota-cierre.py`, `sigue-leyendo.py`, `chronicle-reader.py`.

## Cambiar de sección sin pantalla de carga · 24 dic 2026

- La pantalla con el logo sale solo al abrir o recargar la web. Entre Inicio, NFL, Fútbol, Picks, Takes y Actualidad no se tapa nada: la cabecera, la barra de abajo y las pestañas se quedan quietas y se pueden usar.
- `camPageLoader.enter(sección, anterior)` (`index.html`), llamado desde `cam-mobile-sections.js`: una sección ya abierta en la visita sale al momento; la primera vez espera sus datos 300 ms como mucho. El contenido entra con un fundido de 180 ms, sin desplazarse; sin fundido con movimiento reducido.
- Volver a la web desde otra página (atrás del navegador) la enseña tal como estaba, sin pantalla.
- En el teléfono, NFL y Fútbol › Hoy guardan el sitio de «¿Quién gana?» con el boleto vacío (`camDueloBoleto.wait(n)`: cinta, dos discos y los botones), del mismo alto que el de verdad, para que lo de abajo no salte.
- Una sección nueva que tarde en cargar enseña su propio hueco; no se vuelve a usar la pantalla completa para esperar datos.
- Pruebas: `node tests/page-loader.mjs` y `python3 -B tests/cambio-seccion.py`.

## Elegir en la quiniela sin que se mueva la página · 25 dic 2026

- Al elegir, la página se queda donde está. Safari 27 trae el anclaje de scroll y, cuando una sección se repinta entera, bajaba la página el alto del templo: en Safari va apagado (`overflow-anchor:none` en `assets/unified-editorial.css`).
- El templo es un contenedor de estilos y recién creado mide cero un instante: se cambia con `CamTemplo.swap()`, que guarda su alto, nunca con `replaceChildren` a secas.
- «✓ Guardado» asoma entero por debajo de la fila y se va solo a los 1,6 s, en NFL y Fútbol.
- Prueba: `python3 -B tests/quiniela-guardar-al-tocar.py`.
