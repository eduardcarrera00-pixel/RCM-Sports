# Compartir una nota: qué sale y por qué no se rompe (2 ene 2027)

Pedido de Eduard: «asegúrate que cuando compartamos las notas sea un buen formato y no se rompa en el futuro, que sea bien claro».

## Qué recibe la gente
Un mensaje corto, **título + enlace**, y la tarjeta del enlace: foto con el logo y el título, el título y una o dos frases.
- La entradilla ya no va en el mensaje (algunas eran un párrafo de 470 letras): va en la tarjeta.
- Nada se corta a media palabra: `clip()` acaba en una frase entera o en «…».
- El enlace va limpio, sin lo que hubiera en la barra de direcciones (`?s=`, `?fbclid=`).
- En inglés, la misma nota con su tarjeta en inglés (`…/en/`). Antes salía siempre la portada.

## Cómo funciona
WhatsApp, X, iMessage o Facebook no ejecutan la web: leen una página fija por nota,
`compartir/noticias/<id>/index.html` (y `…/en/`), que también lleva a la persona a `?article=<id>`.

| Qué | Dónde |
|---|---|
| Texto, foto y medidas de la tarjeta; mensaje (`share`) | `assets/cam-article-seo.js` |
| Escribe las páginas, el catálogo y las reservas | `scripts/build-news-seo.mjs` (workflow «CAM SPORTS public news metadata») |
| Lista de páginas que existen | `assets/cam-article-previews.json`: `ids` y `reservas` |
| Da una reserva a cada nota y la comparte | `assets/cam-redaccion.js`: `reservedLink`, `sendNote` |
| Acepta el id reservado | `cam_redaccion_publicar` (`article_id`), migración `20270102150000_cam_compartir_notas.sql` |
| Direcciones que no existen | `404.html` |

### Las reservas
El workflow pide correr cada 15 minutos, pero **GitHub lo lanza cada 4–8 horas** (medido del 23 dic al 2 ene). Hasta entonces
una nota nueva no tenía página y su enlace salía con el logo y «Publica tu Take», justo cuando más se comparte.
Por eso hay siempre 24 direcciones ya publicadas sin nota. Cada una apunta a una foto que aún no existe:
`article-images/redaccion/<id>/compartir.jpg`. Al publicar, la Redacción elige una, sube ahí la foto (que ya lleva el logo y el
título) y la nota nace con ese id. La tarjeta sale bien al momento; en la siguiente vuelta del workflow la página recibe el
título y la entradilla, y se repone la reserva.

### Si algo falla
- Sin reservas, sin catálogo o si la base no acepta el id: se publica igual que antes y «Publicado» avisa de que la foto del enlace tarda.
- La reserva ya tenía foto: se sigue con una carpeta corriente.
- Falta `compartir.jpg`: la tarjeta usa la foto de la nota; si tampoco está, el logo. Nunca queda vacía.
- El servidor no contesta: no se cambia lo que había.
- La nota se quitó o su página aún no está: `404.html` lleva a la nota o a «No encontramos esta publicación».

## Reglas
- `compartir.jpg` mide 1600 × 900, en JPEG y por debajo de 600 KB (WhatsApp no enseña fotos más pesadas). Lo importante, dentro del recorte 1,91:1.
- No cambiar el nombre `compartir.jpg` ni la ruta `compartir/noticias/<id>/`: hay enlaces ya mandados.
- Un título larguísimo va en más renglones antes que en letra diminuta (`clear()` en `cam-redaccion-portadas.js`).
- **Nota publicada desde el chat** (sin la Redacción): lanzar a mano el workflow `cam-news-seo.yml` al terminar; si no, su tarjeta tarda horas.
- Copiar la dirección de la barra del navegador (`?article=…`) sigue dando la tarjeta general: GitHub Pages solo sirve páginas fijas. Compartir con el botón.

## Redes
Buffer tarda a veces más de 15 segundos en aceptar un carrusel de ocho fotos: salía, pero la Redacción decía «revisar en Buffer»
(21 y 30 dic). Desde la migración se le espera 45.

## Pruebas
`npm run test:compartir` (mensaje, enlaces y las páginas del repositorio), `test_enlace_reservado` y `test_titulo_larguisimo` en
`tests/redaccion.py`, y `bash tests/compartir-sql.sh` (PostgreSQL local).
