# Español e inglés (29 dic 2026)

Pedido de Eduard: «crea la versión en inglés para cam sports; todas las secciones la ha de poder entender un americano».

La web se sigue escribiendo **en español**. No hay una segunda web: la misma página, traducida al vuelo.

## Qué ve cada quien
- Botón **EN / ES** en la cabecera, junto al de día y noche, y «English / Español» en el pie.
- **Manda el idioma principal del aparato** (pedido de Eduard, 29 dic 2026), en cada visita y también para quien ya
  usaba la web: español si es español (o catalán, gallego o euskera); inglés si no. No se mira el país: haría falta un
  servicio que lea la IP, y un latino en Estados Unidos con el teléfono en español la quiere en español.
- Si alguien pulsa el botón, eso manda y se recuerda en ese navegador.
- `?lang=en` y `?lang=es` valen para esa visita. Los buscadores ven español.
- Para compartir: `https://camsports.github.io/en/` (vista previa en inglés). Lo que se comparte desde la web en
  inglés sale ya con esa dirección; una nota, con su propia tarjeta en inglés (`docs/compartir-notas.md`).
- **La vista de admin va siempre en español**, para que nadie guarde una traducción encima del original.
  La Redacción (`/redaccion/`) no se traduce.

## Cómo funciona
| Qué | Dónde |
|---|---|
| Motor y botón | `assets/cam-idioma.js`, el primer script de `<head>` |
| Textos de la interfaz | `assets/cam-idioma-en.js`: `textos` (tal cual), `reglas` (con huecos) y `titulares` (los que se arman siempre igual, como «Buffalo ganará en Miami») |
| Notas y Takes traducidos a mano | `assets/cam-idioma-en-notas.js`: huella del texto en español → inglés |
| Lo nuevo que se publica | tabla `cam_idioma.textos` + función `cam-traducir` (IA gratis de Cloudflare) |

En español solo se carga el motor (los otros dos archivos, solo en inglés).

- **Interfaz:** un `MutationObserver` cambia cada texto antes de que se pinte. `textContent` y `getAttribute`
  siguen devolviendo el español al código: ningún módulo nota el cambio.
- **Contenido:** `cam-red.js` pasa cada respuesta por `camIdioma.datos`. El original queda al lado, en `title_es` y
  `body_es`: **si un módulo entiende español** (la fecha de un Take, «ganará»), que lea ese campo primero.
- **Título corto de un Take** (sin la fecha): siempre con `camTakesVitrina.shortTitle(t)`. Traduce el titular entero y
  después quita la fecha; recortarlo antes lo deja en español, porque las reglas de `titulares` cuentan con ella.
- **Fechas y números:** los `Intl` y `toLocale…` que piden `es` salen como en Estados Unidos.
- **Imágenes para compartir:** lo que se escribe en un `<canvas>` también se traduce; si se corta en líneas, hay que
  traducir la frase entera antes (`camIdioma.t(texto)`).

## Al añadir un texto a la web
1. Escríbelo en español donde toque, como siempre.
2. Añade su línea en `assets/cam-idioma-en.js`. Si lleva un dato, en `reglas`: `["Faltan {#} días", "{#} days left"]`;
   si cambia el orden, `{1}`, `{2}` en el inglés. `{}` admite cualquier cosa, `{#}` solo una cifra y `{@}` solo un
   nombre (no se traduce). Úsalos: una regla floja deja frases a medias.
3. `python3 -B tests/idioma.py` avisa si queda español en las secciones. En la consola: `camIdioma.faltan`.

Un texto compuesto se resuelve solo: por frases, por trozos separados con «·», «:» o comas, y con la regla que más dice.
Si falta una traducción no se rompe nada: ese texto sale en español.

## Palabras
quiniela = pick'em · Take, Pick = igual · momio = odds · boleto = slip · captura = screenshot · Fútbol = Soccer ·
jornada = matchday (fútbol), week (NFL) · Liguilla = playoffs · grupo = group · rango = rank · Cobre = Copper ·
Leyenda CAM = CAM Legend · **Burrada = No shot** · **Lo firmo = Book it** · Jala la cuerda = Pull the rope ·
La Hemeroteca = The Archive · Laureles = Laurels · El Olimpo = Mount Olympus · hora de Toronto = Eastern Time.

## Lo nuevo se traduce solo
`20261229200000_cam_idioma.sql` y `supabase/functions/cam-traducir`. Cada cinco minutos, si hay textos públicos sin
traducir: primero titulares, notas y Takes; después Picks, respuestas y comentarios. Mistral en Cloudflare, gratis, con
un tope de 4.500 de las 10.000 neuronas diarias (`cam_idioma.ajustes.tope_diario`) para no dejar sin cupo a la Redacción.
Descarta lo que cambie una cifra; a los tres intentos se queda en español. **Los Takes de grupos privados no se envían.**

- Ver cómo va: `select origen, count(*) filter (where en is not null) hechos, count(*) filter (where en is null) no from cam_idioma.textos group by 1;`
- Corregir una traducción: `update cam_idioma.textos set en = '…' where original_md5 = md5('texto en español tal cual');`
- Pararlo: `update cam_idioma.ajustes set activo = false;`

## Lo que no hace
- No traduce del inglés al español: un Take escrito en inglés se ve en inglés en las dos versiones.
- «Mejorar» en el formulario del Take solo sabe español: en inglés no se enseña.
- El dibujo de la foto de una nota va en español también en su tarjeta inglesa (`compartir/noticias/<id>/en/`); el título y el texto, en inglés.

## Pruebas
`python3 -B tests/idioma.py` (navegador) y `node tests/idioma-funcion.mjs` (función y base, sin red).

## Quitarlo
Quita de `index.html` las líneas de `cam-idioma` y los dos botones. El resto de cambios no hace nada sin el motor.
