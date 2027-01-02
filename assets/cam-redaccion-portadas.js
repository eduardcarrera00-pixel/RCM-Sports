/* CAM SPORTS · Redacción: las portadas que salen del título (24 dic 2026).
 *
 * Pedido de Eduard: «que se note que son de nosotros», «que el título cree la imagen, con el
 * contexto de todo», «que no sea tan genérico». Cada portada es una escena del mundo de CAM
 * Sports: guerreros con el nombre de su equipo, su jugador o su posición en el escudo,
 * templos, ánforas, columnas y barcos, con el balón de su deporte. La idea sale del título
 * (quién manda, quién cae, quién se enfrenta…), los nombres y las cifras también.
 *
 * Los dibujos, planos, como pidió el 21 dic: azul marino, dorado y crema; sin brillos, sombras
 * ni perspectiva. Sin escudos ni colores de los equipos: su nombre, escrito. Detrás, siempre la
 * noche de CAM Sports con sus montañas (`fondo`, 2 ene 2027): es la norma en noticia y opinión.
 *
 *  · leer(pkg, equipos)  → {escena, escenas, heroe, otros, cifra, palabra, veces}
 *  · cargar(deporte)     → el balón, listo para dibujar
 *  · fondo(F, c)         → la noche con montañas, a tamaño de la foto
 *  · escena(c, d, x, y, w, h) → la escena dentro de una caja
 * Y simple (25 dic): un solo dibujo grande, el título corto y el marco. Nada más.
 *
 *  · portada / idea / cierre (formato, pkg, …) → las fotos del carrusel
 *  · nota(pkg, d) → 16:9 de la web, sin letras · compartir(pkg, d) → 16:9 para X y enlaces
 */
(() => {
'use strict';
if (window.CamRedaccionPortadas) return;
const HERE = new URL('.', document.currentScript?.src || new URL('assets/', location.href));
const kit = window.CamRedaccionSlides?.kit;
if (!kit) return;
const {wrap, fitWrap, drawSpaced, seeded, canvasFor, FONT, FORMATS, SITE} = kit;
const NAVY = '#021B43', BLUE = '#123A73', GOLD = '#FABC55', INK = '#F3EBDD', MUTED = '#A9B9C6';

/* ---------- el balón de cada deporte (los iconos de la casa) ---------- */
const BALL = {
  futbol: ['icono-balon-solo.jpg', .5, .5, .332], nfl: ['icono-nfl-solo.jpg', .5, .5, .335], tenis: ['icono-tenis.jpg', .5, .5, .322],
  basquet: ['icono-basquet.jpg', .5, .5, .322], ciclismo: ['icono-ciclismo.jpg', .5, .535, .40], general: ['icono-medalla.jpg', .5, .492, .36]
};
const ballKey = sport => sport === 'champions' ? 'futbol' : sport === 'colegial' ? 'nfl' : BALL[sport] ? sport : 'general';
const balls = new Map(), ready = new Map();
// El balón recortado de su fondo, para ponerlo encima de cualquier color.
function cargar(sport) {
  const key = ballKey(sport), [file, bx, by, br] = BALL[key];
  if (!balls.has(key)) balls.set(key, new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const S = 600, cv = document.createElement('canvas'); cv.width = cv.height = S;
      const x = cv.getContext('2d', {willReadFrequently: true}), side = S / 2 / (br * 1.03);
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, S / 2 - side * bx, S / 2 - side * by, side, side);
      const data = x.getImageData(0, 0, S, S), d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        const t = Math.max(0, Math.min(1, ((d[i] + d[i + 1]) / 2 - d[i + 2] * .35 - 40) / 110));
        d[i] = 250; d[i + 1] = 188; d[i + 2] = 85; d[i + 3] = Math.round(t * 255);
      }
      x.putImageData(data, 0, 0); ready.set(key, cv); resolve(cv);
    };
    img.onerror = () => { balls.delete(key); reject(Error('No se pudo cargar el dibujo de la portada.')); };
    img.src = new URL('redaccion-base/' + file, HERE).href;
  }));
  return balls.get(key);
}

/* ---------- piezas (en un cuadro de 1000 de ancho) ---------- */
const TAU = Math.PI * 2;
function pieces(c, sport) {
  const img = ready.get(ballKey(sport));
  const k = {
    c,
    fill(color) { c.fillStyle = color; return k; },
    rect(x, y, w, h, color) { c.fillStyle = color; c.fillRect(x, y, w, h); return k; },
    poly(pts, color) { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); return k; },
    dot(x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); return k; },
    ring(x, y, r, w, color) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); return k; },
    path(d, color) { c.fillStyle = color; c.fill(new Path2D(d)); return k; },
    line(d, w, color, cap = 'round') { c.strokeStyle = color; c.lineWidth = w; c.lineCap = cap; c.lineJoin = 'round'; c.stroke(new Path2D(d)); return k; },
    at(x, y, s, deg, fn) { c.save(); c.translate(x, y); c.rotate(deg * Math.PI / 180); c.scale(s, s); fn(); c.restore(); return k; },
    // Un nombre dentro de un ancho: en un renglón o en dos, del tamaño que quepa.
    text(text, x, y, width, max, color, height = max * 1.3) {
      const words = String(text || '').toUpperCase().split(' ').filter(Boolean);
      const one = s => { c.font = FONT.name(s); return c.measureText(words.join(' ')).width; };
      let lines = [words.join(' ')], size = max;
      while (size > 8 && one(size) > width) size -= 1;
      if (words.length > 1) {
        let best = null;
        for (let i = 1; i < words.length; i++) {
          const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
          let s = max; c.font = FONT.name(s);
          while (s > 8 && (Math.max(...pair.map(l => c.measureText(l).width)) > width || s * 2.15 > height)) { s -= 1; c.font = FONT.name(s); }
          if (!best || s > best.s) best = {s, pair};
        }
        if (best && best.s > size * 1.12) { lines = best.pair; size = best.s; }
      }
      c.font = FONT.name(size); c.fillStyle = color; c.textAlign = 'center';
      const lh = size * 1.12, y0 = y - (lines.length - 1) * lh / 2 + size * .35;
      lines.forEach((l, i) => c.fillText(l, x, y0 + i * lh));
      return k;
    },
    ball(x, y, r, bg = NAVY, turn = 0) {
      if (bg) k.dot(x, y, r * 1.1, bg);
      c.save(); c.translate(x, y); c.rotate(turn * Math.PI / 180); c.imageSmoothingQuality = 'high';
      if (img) c.drawImage(img, -r * 1.03, -r * 1.03, r * 2.06, r * 2.06); c.restore(); return k;
    },
    // Greca: la del pie de las notas del partido.
    greca(x, y, w, h, color = GOLD) {
      const n = Math.max(1, Math.round(w / (h * 1.2))), step = w / n, s = h / 20;
      c.save(); c.strokeStyle = color; c.lineWidth = 2.6 * s; c.lineJoin = 'miter'; c.lineCap = 'butt'; c.beginPath();
      for (let i = 0; i < n; i++) {
        const a = x + i * step, q = step / 24;
        c.moveTo(a, y + 18 * s); c.lineTo(a + 20 * q, y + 18 * s); c.lineTo(a + 20 * q, y + 2 * s); c.lineTo(a + 6 * q, y + 2 * s);
        c.lineTo(a + 6 * q, y + 12 * s); c.lineTo(a + 13 * q, y + 12 * s); c.lineTo(a + 13 * q, y + 8 * s);
      }
      c.stroke(); c.restore(); return k;
    },
    // Columna jónica, como las letras del logo.
    column(cx, top, base, w, color = GOLD, bg = NAVY) {
      const cap = w * .52, foot = w * .3;
      k.rect(cx - w * .78, top, w * 1.56, w * .13, color);
      for (const s of [-1, 1]) k.dot(cx + s * w * .56, top + w * .33, w * .24, color).ring(cx + s * w * .56, top + w * .33, w * .125, w * .05, bg);
      k.rect(cx - w * .56, top + w * .17, w * 1.12, w * .2, color);
      const y1 = top + cap, y2 = base - foot;
      k.rect(cx - w * .43, y1 - w * .12, w * .86, y2 - y1 + w * .12, color);
      for (const s of [-.22, 0, .22]) k.rect(cx + s * w - w * .028, y1 + w * .06, w * .056, y2 - y1 - w * .12, bg);
      k.rect(cx - w * .56, y2 + w * .05, w * 1.12, w * .1, color).rect(cx - w * .68, y2 + w * .19, w * 1.36, foot - w * .19, color);
      return k;
    },
    // Escudo redondo con el nombre: el «escudo» del equipo, sin copiar el suyo.
    shield(x, y, r, label, kind = 'oro', max = r * .8) {
      const body = kind === 'oro' ? GOLD : kind === 'crema' ? INK : NAVY, mark = kind === 'linea' ? INK : NAVY;
      k.dot(x, y, r, kind === 'linea' ? INK : body).dot(x, y, r * .92, kind === 'linea' ? NAVY : body);
      k.ring(x, y, r * .85, r * .035, mark);
      const n = 28;
      for (let i = 0; i < n; i++) k.dot(x + Math.cos(i / n * TAU) * r * .765, y + Math.sin(i / n * TAU) * r * .765, r * .022, mark);
      if (label === 'balon') return k.ball(x, y, r * .58, kind === 'linea' ? NAVY : NAVY);
      return label ? k.text(label, x, y, r * 1.3, max, mark, r * 1.0) : k;
    },
    // Casco corintio de frente, con su penacho. s = alto del casco sin penacho.
    helmet(x, y, s, kind = 'oro') {
      const body = kind === 'oro' ? GOLD : kind === 'crema' ? INK : NAVY, plume = kind === 'oro' ? INK : kind === 'crema' ? GOLD : NAVY;
      return k.at(x, y, s / 100, 0, () => {
        const line = kind === 'linea';
        // penacho
        c.fillStyle = plume; c.strokeStyle = INK; c.lineWidth = 6;
        c.beginPath(); c.arc(0, 8, 66, Math.PI * 1.08, Math.PI * 1.92); c.arc(0, 8, 40, Math.PI * 1.92, Math.PI * 1.08, true); c.closePath(); c.fill(); if (line) c.stroke();
        c.strokeStyle = line ? INK : NAVY; c.lineWidth = line ? 4 : 3.4;
        for (let i = 1; i < 9; i++) { const a = Math.PI * (1.08 + .84 * i / 9); c.beginPath(); c.moveTo(Math.cos(a) * 43, 8 + Math.sin(a) * 43); c.lineTo(Math.cos(a) * 63, 8 + Math.sin(a) * 63); c.stroke(); }
        const dome = new Path2D('M-40 34 C-42 -6 -26 -30 0 -30 C26 -30 42 -6 40 34 C40 54 34 70 26 84 L8 70 L6 40 C6 34 -6 34 -6 40 L-8 70 L-26 84 C-34 70 -40 54 -40 34 Z');
        c.fillStyle = NAVY; c.strokeStyle = NAVY; c.lineWidth = 9; c.lineJoin = 'round'; c.stroke(dome);
        c.fillStyle = body; c.fill(dome); if (line) { c.strokeStyle = INK; c.lineWidth = 6; c.stroke(dome); }
        // ojos y nariz
        const mark = line ? INK : NAVY;
        k.path('M-31 24 C-24 13 -12 14 -7 24 C-13 32 -25 32 -31 24 Z', mark).path('M31 24 C24 13 12 14 7 24 C13 32 25 32 31 24 Z', mark);
        k.line('M-33 6 C-20 -4 -8 0 0 10 C8 0 20 -4 33 6', 3.6, mark);
      });
    },
    // Ánfora: el premio de los juegos griegos.
    amphora(x, base, h, kind = 'oro', mark = 'balon') {
      const body = kind === 'oro' ? GOLD : INK;
      return k.at(x, base - h, h / 200, 0, () => {
        k.line('M-24 26 C-64 22 -66 74 -44 86 M24 26 C64 22 66 74 44 86', 9, body);
        k.path('M-30 0 H30 V12 H20 V44 C52 54 62 82 56 110 C50 142 26 160 14 176 H26 V200 H-26 V176 H-14 C-26 160 -50 142 -56 110 C-62 82 -52 54 -20 44 V12 H-30 Z', body);
        k.rect(-22, 38, 44, 4, NAVY).rect(-45, 140, 90, 4, NAVY);
        if (mark === 'balon') k.ball(0, 97, 31, NAVY); else if (mark) k.text(mark, 0, 97, 92, 40, NAVY, 50);
      });
    },
    // El guerrero de CAM Sports: casco, capa, lanza y el escudo con su nombre. h = alto con penacho.
    warrior(x, base, h, label, o = {}) {
      const kind = o.kind || 'oro', line = kind === 'linea', body = kind === 'oro' ? GOLD : INK;
      return k.at(x, base, h / 300 * (o.s || 1), o.tilt || 0, () => {
        c.save(); if (o.flip) c.scale(-1, 1);
        if (o.cape !== false) k.path('M-58 -196 C-92 -140 -98 -70 -104 -22 L-52 -14 L-30 -170 Z M58 -196 C84 -140 88 -70 92 -26 L48 -14 L30 -170 Z', BLUE);
        if (o.spear !== false) k.rect(96, -290, 7, 288, line ? INK : INK).path('M99.5 -334 L112 -290 L99.5 -276 L87 -290 Z', line ? INK : GOLD);
        // piernas con grebas
        for (const s of [-1, 1]) k.path(`M${s * 12} -62 L${s * 46} -62 L${s * 40} -14 L${s * 58} -2 V0 H${s * 14} Z`, line ? NAVY : body).line(`M${s * 12} -62 L${s * 46} -62 L${s * 40} -14 L${s * 58} 0 H${s * 14} Z`, 4, line ? INK : body).line(`M${s * 27} -52 L${s * 26} -18`, 4, line ? INK : NAVY);
        // faldón
        for (let i = -2; i <= 2; i++) k.path(`M${i * 22 - 10} -96 H${i * 22 + 10} V-60 L${i * 22} -52 L${i * 22 - 10} -60 Z`, line ? INK : i % 2 ? body : INK);
        // brazo de la lanza
        if (o.spear !== false) k.line('M52 -176 L99 -158', 20, body).dot(99, -158, 13, body);
        c.restore();
        k.path('M-46 -196 H46 L38 -90 H-38 Z', line ? NAVY : body);
        k.helmet(0, -252, 78, kind);
        k.dot(0, -128, 76, NAVY).shield(0, -128, 71, label || (line ? '' : 'balon'), line ? 'linea' : o.shield || 'crema');
      });
    },
    flame(x, base, h) {
      return k.at(x, base, h / 100, 0, () => k.path('M0 0 C-34 -4 -38 -36 -20 -56 C-18 -44 -12 -40 -8 -42 C-14 -66 2 -84 6 -100 C16 -78 38 -62 32 -30 C30 -12 18 -2 0 0 Z', GOLD).path('M2 -4 C-14 -8 -14 -24 -4 -34 C-2 -28 2 -26 6 -30 C8 -40 10 -44 10 -48 C20 -34 22 -10 2 -4 Z', INK));
    },
    waves(x, y, w, n, color = GOLD) {
      const s = w / n;
      for (let i = 0; i < n; i++) k.at(x + i * s, y, s / 100, 0, () => k.path('M0 60 C10 14 44 -8 74 6 C96 18 92 46 72 46 C60 46 56 34 64 28 C44 24 38 48 60 60 Z M0 60 H100 V74 H0 Z', color));
      return k;
    }
  };
  return k;
}

/* ---------- las escenas (cuadro de 1000 × 760, el suelo en 760) ----------
 * Una sola cosa por dibujo, grande (Eduard, 25 dic: «que sea más simple»): el que manda, la
 * columna rota, el barco… Nada alrededor que no cuente lo que dice el título. */
const FLOOR = 760;
// El pie de piedra con el nombre.
const plinth = (k, name, w = 560, y = 650) => { k.rect(500 - w / 2, y, w, FLOOR - y, GOLD); return name ? k.text(name, 500, (y + FLOOR) / 2 + 1, w * .86, 68, NAVY, FLOOR - y) : k.greca(500 - w * .4, (y + FLOOR) / 2 - 17, w * .8, 34, NAVY); };
const SCENES = {
  // Uno arriba, él solo.
  trono(k, d) {
    plinth(k, d.premio, 440).warrior(500, 640, 610, d.heroe, {kind: 'oro', spear: false});
  },
  // Un ánfora por título.
  campeon(k, d) {
    const n = Math.max(1, Math.min(5, d.veces || 1)), h = [0, 600, 540, 420, 330, 270][n], gap = h * .66;
    for (let i = 0; i < n; i++) k.amphora(500 + (i - (n - 1) / 2) * gap, 640, h);
    plinth(k, d.heroe, Math.min(960, Math.max(560, n * gap + 40)));
  },
  // La columna que se parte.
  caida(k, d) {
    const c = k.c, part = (pts, fn) => { c.save(); c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.clip(); fn(); c.restore(); };
    // La misma rotura en los dos trozos, para que se vea que encajaban.
    const edge = [[-150, 14], [-92, -26], [-44, 22], [6, -30], [52, 16], [100, -20], [150, 10]];
    plinth(k, d.heroe, 620);
    k.at(390, 350, 1, 0, () => part([...edge, [150, 300], [-150, 300]], () => k.column(0, -400, 292, 190)));
    k.at(596, 300, 1, 40, () => part([[-160, -500], [160, -500], ...[...edge].reverse()], () => k.column(0, -290, 300, 190)));
  },
  // La subida, con el escudo ya casi arriba.
  ascenso(k, d) {
    for (let i = 0; i < 4; i++) { const x = 90 + i * 190, y = FLOOR - 84 - i * 88; k.rect(x, y, i === 3 ? 250 : 182, FLOOR - y, GOLD); }
    k.warrior(785, FLOOR - 84 - 3 * 88, 410, d.heroe, {spear: false});
  },
  // Dos razones en la balanza: pesa más la del título.
  balanza(k, d) {
    const names = [d.heroe, d.otros[0] || '?'], tilt = -7, a = tilt * Math.PI / 180;
    k.column(500, 176, FLOOR, 110);
    k.at(500, 168, 1, tilt, () => k.rect(-360, -11, 720, 22, INK)); k.dot(500, 168, 26, GOLD);
    [-350, 350].forEach((off, i) => {
      const x = 500 + off * Math.cos(a), y = 168 + off * Math.sin(a), r = 138;
      k.line(`M${x} ${y} V${y + 130}`, 7, INK).dot(x, y, 14, INK).shield(x, y + 130 + r, r, names[i], i ? 'crema' : 'oro');
    });
  },
  // Frente a frente.
  duelo(k, d) {
    k.warrior(262, FLOOR, 700, d.heroe, {kind: 'oro', spear: false}).warrior(738, FLOOR, 700, d.otros[0] || '', {kind: 'crema', shield: 'oro', spear: false});
  },
  // El barco que lo lleva a su nueva casa.
  viaje(k, d) {
    k.rect(491, 40, 18, 520, INK);
    k.path('M264 70 H736 C764 220 756 330 724 440 H276 C244 330 236 220 264 70 Z', INK).text(d.heroe, 500, 256, 410, 120, NAVY, 230);
    k.path('M96 470 C70 500 96 640 220 668 H764 C872 656 924 560 912 402 C954 398 958 350 924 344 C872 340 858 392 860 440 C852 520 806 548 740 548 H232 C178 548 150 520 142 470 C140 446 104 446 96 470 Z', GOLD);
    k.path('M136 590 C162 562 206 562 230 590 C206 618 162 618 136 590 Z', NAVY).dot(183, 590, 14, INK);
    k.waves(0, 676, 1000, 7);
  },
  // El escudo roto y vendado.
  herida(k, d) {
    k.shield(500, 386, 370, d.heroe || 'balon', 'oro', 170);
    k.line('M556 8 L512 104 L576 170 L532 236', 18, NAVY, 'butt');
    k.at(556, 146, 1.3, -28, () => { k.rect(-150, -40, 300, 80, NAVY).rect(-142, -32, 284, 64, INK).rect(-46, -32, 92, 64, GOLD); });
  },
  // La sentencia cae del cielo.
  juicio(k, d) {
    k.ball(500, 548, 208, null, 14).at(470, 0, 1, 0, () => k.path('M150 -10 L-120 330 H8 L-70 590 L190 214 H62 Z', NAVY)).at(470, 0, 1, 0, () => k.path('M128 20 L-82 310 H36 L-26 510 L150 234 H28 Z', INK));
  },
  // La cifra, tallada en piedra.
  record(k, d) {
    k.poly([[60, 230], [500, 40], [940, 230]], GOLD).rect(110, 244, 780, 456, INK).rect(60, 714, 880, 46, GOLD);
    k.text(d.cifra || '1.º', 500, 474, 690, 300, NAVY, 400);
  },
  // Su estadio, encendido.
  estadio(k, d) {
    k.rect(70, 268, 860, 104, GOLD).text(d.heroe, 500, 322, 780, 78, NAVY, 84);
    for (const x of [150, 280, 720, 850]) k.column(x, 384, 704, 84);
    k.rect(40, 716, 920, 44, GOLD);
    if (d.cifra) k.text(d.cifra, 500, 548, 320, 250, INK, 260); else k.ball(500, 548, 138, null, 10);
    k.flame(150, 260, 240).flame(850, 260, 240);
  },
  // El oráculo: todavía nadie lo sabe.
  oraculo(k, d) {
    k.path('M180 470 H820 C808 610 660 664 500 664 C340 664 192 610 180 470 Z', GOLD).rect(146, 440, 708, 38, GOLD).rect(420, 650, 160, 60, GOLD).rect(340, 706, 320, 54, GOLD);
    if (d.heroe) k.text(d.heroe, 500, 556, 470, 84, NAVY, 100);
    k.c.font = FONT.title(470); k.c.textAlign = 'center'; k.c.fillStyle = INK; k.c.fillText('?', 500, 384);
  },
  // Cuesta arriba, empujando el balón.
  cuesta(k, d) {
    k.poly([[0, 760], [1000, 760], [1000, 400]], BLUE).ball(694, 254, 232, null, -20).warrior(322, 672, 470, d.heroe, {tilt: 12, spear: false});
  },
  // El casco en la columna: alguien se va.
  despedida(k, d) { k.helmet(500, 250, 420, 'oro'); plinth(k, d.heroe, 560); },
  // Una dracma con su precio.
  dinero(k, d) {
    k.shield(500, 300, 296, d.cifra || d.heroe || 'balon', 'oro', 150);
    for (let i = 0; i < 4; i++) k.rect(270 + (i % 2 ? 12 : -8), 614 + i * 38, 460, 31, GOLD);
  },
  // Lo que viene, en piedra.
  calendario(k, d) {
    k.rect(180, 130, 640, 630, INK).rect(140, 60, 720, 88, GOLD);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) k.dot(312 + q * 188, 262 + r * 182, 76, NAVY).ball(312 + q * 188, 262 + r * 182, 66, null, r * 40 + q * 25);
  },
  // Sin una idea clara en el título: el ánfora con el nombre de su protagonista.
  anfora(k, d) {
    k.line('M394 120 C214 110 206 330 296 372 M606 120 C786 110 794 330 704 372', 40, GOLD);
    k.path('M372 30 H628 V72 H588 V160 C738 206 790 330 762 454 C736 560 640 624 566 676 V716 H640 V760 H360 V716 H434 V676 C360 624 264 560 238 454 C210 330 262 206 412 160 V72 H372 Z', GOLD);
    if (d.heroe) k.text(d.heroe, 500, 380, 440, 130, NAVY, 240); else k.ball(500, 380, 140, NAVY);
  }
};
function escena(c, d, x, y, w, h) {
  const s = Math.min(w / 1000, h / FLOOR);
  c.save(); c.translate(x + (w - 1000 * s) / 2, y + (h - FLOOR * s)); c.scale(s, s);
  (SCENES[d.escena] || SCENES.anfora)(pieces(c, d.deporte), d);
  c.restore();
}

/* ---------- leer el título ---------- */
const flat = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const bare = w => flat(w).replace(/^[^a-z0-9#]+|[^a-z0-9%]+$/g, '');
const one = (v, max = 60) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
// Las palabras de un texto, con su forma original para poder devolverla igual.
const wordsOf = text => String(text || '').split(/\s+/).filter(Boolean).map(raw => ({raw, w: bare(raw)}));
const spaced = list => ' ' + list.map(x => x.w).join(' ') + ' ';
/* Cada escena, con las palabras que la piden y cuánto pesan. Manda la que más pesa; si
 * empatan, la que sale antes en el título. */
const RULES = [
  ['herida', 3, 'lesion|lesiones|lesionado|lesionada|lesionados|se lesiona|se lesiono|quirofano|rotura|desgarro|baja por|enfermeria|infortunio'],
  ['despedida', 3, 'adios|despedida|se despide|se retira|se retiro|retiro|retirada|cuelga|cuelga los|ultima temporada|ultimo baile|hasta siempre|fin de una era|se fue|se va'],
  ['caida', 3, 'descenso|desciende|descender|desciendan|crisis|abismo|hunde|hunden|hundido|hundida|hundimiento|fracaso|fracasa|derrumbe|se derrumba|desastre|en picada|caida libre|caida|toca fondo|tocar fondo|colista|decadencia|declive|ultimo en|ultimos en|peor racha|eliminado|eliminados|eliminada|se cae|naufragio|naufraga|verguenza'],
  ['juicio', 2.6, 'arbitro|arbitros|arbitraje|arbitral|el var|var|expulsion|expulsado|sancion|sanciones|sancionado|roja|multa|castigo|suspendido|suspension|robo'],
  ['viaje', 2.5, 'fichaje|fichajes|ficha por|ficho por|fichar|traspaso|traspasos|refuerzo|refuerzos|mercado de|agente libre|agencia libre|intercambio|nuevo entrenador|nuevo tecnico|rumbo a|llega a|llega al|llegada|regresa a|regresa al|vuelve a|vuelve al|firma con|se muda|cambia de equipo|nuevo destino'],
  ['trono', 2.4, 'monopolio|hegemonia|domina|dominan|dominio|reina|reinan|reinado|rey|reyes|trono|manda|mandan|imparable|imparables|intocable|intocables|dinastia|invicto|invictos|invencible|invencibles|dueno|duenos|el mejor|la mejor|los mejores|nadie puede|lider|lideres|mvp'],
  ['campeon', 2.3, 'campeon|campeones|bicampeon|tricampeon|tetracampeon|campeonato|titulo|titulos|trofeo|trofeos|levanta la|levanta el|corona|se corona|se corono|doblete|triplete|gana la|gana el|gana otra vez|gano la|gano el|gano otra vez|vuelve a ganar|super bowl|consagracion'],
  ['estadio', 2.2, 'soldier field|lambeau|estadio|estadios|bernabeu|camp nou|azteca|old trafford|anfield|wembley|metlife|arrowhead|aficion|hinchada|ciudad|localia|en casa|su gente|tribuna|grada'],
  ['duelo', 2.1, 'vs|versus|clasico|derbi|derby|duelo|rivalidad|rival|rivales|cara a cara|frente a frente|contra|se enfrentan|choque|batalla|final entre'],
  ['ascenso', 2, 'resurgen|renacen|despegan|ascienden|suben|remontan|ilusiona|ilusionan|resurge|resurgir|resurgimiento|renace|renacer|renacimiento|despega|en ascenso|asciende|ascenso|remontada|remonta|sube|escala|crece|revelacion|sorpresa|despierta|joya|promesa|futuro|candidato|candidatos|aspira|aspirante|ilusion|suena'],
  ['dinero', 2, 'millones|salario|salarios|contrato|contratos|dinero|tope salarial|cobra|mejor pagado|presupuesto|negocio|deuda|precio|vale'],
  ['calendario', 2, 'calendario|agenda|partidos en|semanas para|jornada doble|recta final|fechas|cierre de temporada|proxima temporada|lo que viene'],
  ['cuesta', 1.8, 'cuesta|dificil|complicado|complicada|reto|obstaculo|obstaculos|sin ganar|sufre|sufren|presion|camino|lucha|pelea por|carga|contra todo|obligado|obligados|problema|problemas|pendiente'],
  ['oraculo', 1.7, 'quien ganara|quien sera|que pasara|pronostico|pronosticos|prediccion|predicciones|sera|seran|ganara|ganaran|llegara|llegaran|podra|podran|puede ganar|pueden ganar|posibilidad|posibilidades|favorito|favoritos|podria|podrian'],
  ['balanza', 1.6, 'merece|merecen|merecia|merecian|merecieron|debate|injusto|injusta|injusticia|sobrevalorado|subestimado|infravalorado|deberia|deberian|polemica|mejor que|peor que|mas que|por que|o no|justicia|opciones'],
  ['record', 1.5, 'record|records|historico|historica|historicos|historicas|historia|hito|leyenda|marca|numeros|estadisticas|cifras|epoca']
].map(([name, weight, list]) => ({name, weight, list: list.split('|').map(t => ' ' + t + ' ')}));
const SAVED = / (se salva|salvo|salvarse|salvado|evita|evito|evitar|escapa|escapo|lejos del|sale de la|salir de la|adios a la|adios al) /;
const DENY = / (no|ni|sin) (esta |estan |es |hay |vive |tiene )?(en |una |un )?$/;
// En la entradilla, estas son de paso y no cuentan.
const PASSING = new Set(['llega a', 'llega al', 'vuelve a', 'vuelve al', 'en casa', 'contra', 'camino', 'cierre de temporada', 'rival', 'rivales', 'marca', 'numeros', 'futuro', 'por que', 'mas que', 'lucha', 'carga', 'ciudad', 'epoca', 'joya', 'crece', 'fechas', 'vale', 'sera', 'seran', 'candidato', 'candidatos', 'opciones']);
// {name, weight, at, words}: la escena que pide un texto y con qué palabras.
function sceneOf(text, passing = true) {
  const list = wordsOf(text), all = spaced(list), found = [];
  for (const r of RULES) for (const t of r.list) {
    const at = all.indexOf(t);
    if (at < 0 || (!passing && PASSING.has(t.trim()))) continue;
    const before = all.slice(0, at + 1);
    // «Se salva del descenso» es una subida.
    if (r.name === 'caida' && SAVED.test(all)) { found.push({name: 'ascenso', weight: 2.2, at: 0, words: []}); continue; }
    if (r.name === 'caida' && DENY.test(before)) continue;
    if (r.name !== 'caida' && DENY.test(before)) continue;
    const i = before.trim() ? before.trim().split(' ').length : 0, n = t.trim().split(' ').length;
    found.push({name: r.name, weight: r.weight, at: i, words: list.slice(i, i + n)});
  }
  // Una pregunta al aire («¿Llegará el Barça…?») es del oráculo.
  if (/[¿?]/.test(text)) found.filter(f => f.name === 'oraculo').forEach(f => { f.weight = 2.45; });
  // Dos equipos con marcador o «ante»: también es un duelo, pero lo demás manda.
  found.sort((a, b) => b.weight - a.weight || a.at - b.at || b.words.length - a.words.length);
  return found;
}
/* Los nombres. En el escudo va el corto, el que usa la gente. */
const TEAMS = [['manchester united', 'United'], ['man united', 'United'], ['united', 'United'], ['manchester city', 'City'], ['man city', 'City'], ['barca', 'Barça'], ['barcelona', 'Barça'], ['fc barcelona', 'Barça'],
  ['real madrid', 'Real Madrid'], ['madrid', 'Madrid', 'real madrid'], ['atletico de madrid', 'Atlético'], ['atletico', 'Atlético'], ['real sociedad', 'Real Sociedad'], ['athletic', 'Athletic'], ['sevilla', 'Sevilla'], ['betis', 'Betis'], ['valencia', 'Valencia'], ['villarreal', 'Villarreal'], ['girona', 'Girona'],
  ['liverpool', 'Liverpool'], ['arsenal', 'Arsenal'], ['chelsea', 'Chelsea'], ['tottenham', 'Spurs'], ['spurs', 'Spurs'], ['newcastle', 'Newcastle'], ['aston villa', 'Aston Villa'], ['everton', 'Everton'], ['brighton', 'Brighton'],
  ['bayern', 'Bayern'], ['bayern munich', 'Bayern'], ['bayern munchen', 'Bayern'], ['borussia dortmund', 'Dortmund'], ['dortmund', 'Dortmund'], ['leverkusen', 'Leverkusen'], ['juventus', 'Juve'], ['juve', 'Juve'], ['inter', 'Inter'], ['milan', 'Milan'], ['napoli', 'Napoli'], ['roma', 'Roma'],
  ['psg', 'PSG'], ['paris saint germain', 'PSG'], ['paris saint-germain', 'PSG'], ['benfica', 'Benfica'], ['sporting', 'Sporting'], ['ajax', 'Ajax'], ['inter miami', 'Inter Miami'],
  ['cruz azul', 'Cruz Azul'], ['club america', 'América'], ['el america', 'América'], ['las aguilas', 'Águilas'], ['chivas', 'Chivas'], ['guadalajara', 'Chivas'], ['pumas', 'Pumas'], ['tigres', 'Tigres'], ['rayados', 'Rayados'], ['monterrey', 'Rayados'], ['toluca', 'Toluca'], ['pachuca', 'Pachuca'], ['xolos', 'Xolos'], ['atlas', 'Atlas'], ['necaxa', 'Necaxa'],
  ['seleccion mexicana', 'México'], ['el tri', 'México'], ['mexico', 'México'], ['argentina', 'Argentina'], ['brasil', 'Brasil'], ['espana', 'España'], ['francia', 'Francia'], ['inglaterra', 'Inglaterra'], ['alemania', 'Alemania'], ['portugal', 'Portugal'], ['canada', 'Canadá'], ['estados unidos', 'EE. UU.'], ['italia', 'Italia'], ['uruguay', 'Uruguay'], ['colombia', 'Colombia'],
  ['notre dame', 'Notre Dame'], ['fighting irish', 'Notre Dame'], ['irish', 'Notre Dame'], ['ohio state', 'Ohio State'], ['penn state', 'Penn State'], ['alabama', 'Alabama'], ['georgia', 'Georgia'], ['michigan', 'Michigan'], ['texas', 'Texas'], ['longhorns', 'Texas'], ['oregon', 'Oregon'], ['indiana', 'Indiana'], ['clemson', 'Clemson'], ['lsu', 'LSU'], ['usc', 'USC'], ['oklahoma', 'Oklahoma'], ['tennessee', 'Tennessee'], ['ole miss', 'Ole Miss']];
const POSITIONS = [['qb', 'QB'], ['qbs', 'QB'], ['quarterback', 'QB'], ['quarterbacks', 'QB'], ['mariscal de campo', 'QB'], ['mariscales', 'QB'], ['rb', 'RB'], ['rbs', 'RB'], ['corredor', 'RB'], ['corredores', 'RB'], ['running back', 'RB'], ['wr', 'WR'], ['wrs', 'WR'], ['receptor', 'WR'], ['receptores', 'WR'], ['ala cerrada', 'TE'], ['tight end', 'TE'], ['pateador', 'K'],
  ['jugadores defensivos', 'DEF'], ['jugador defensivo', 'DEF'], ['portero', 'Portero'], ['porteros', 'Porteros'], ['delantero', 'Delantero'], ['delanteros', 'Delanteros']];
const RIVALS = {QB: ['RB', 'WR', 'DEF'], RB: ['QB', 'WR', 'DEF'], WR: ['QB', 'RB', 'DEF'], TE: ['QB', 'RB', 'WR'], DEF: ['QB', 'RB', 'WR']};
// Ciudades de la NFL que solo tienen un equipo; «Nueva York» y «Los Ángeles» no valen.
const CITY_OUT = new Set(['new york', 'los angeles', 'new england', 'tampa bay', 'green bay', 'kansas city', 'las vegas', 'san francisco', 'new orleans']);
const PLAYERS = {'lamine yamal': 'Lamine', 'vinicius junior': 'Vinicius', 'vinicius jr': 'Vinicius', 'cristiano ronaldo': 'Cristiano', 'lionel messi': 'Messi', 'isaac del toro': 'Del Toro', 'josh allen': 'Allen', 'lamar jackson': 'Lamar', 'caleb williams': 'Caleb', 'patrick mahomes': 'Mahomes', 'jaxon smith-njigba': 'JSN'};
const NOT_NAME = new Set(('nfl nfc afc mvp opoy dpoy nba ncaa cfp fifa uefa champions league premier laliga liga mx ligamx copa mundial europa super bowl superbowl playoffs playoff serie bundesliga draft var cam sports power rankings balon oro pro all-pro qb rb wr te td tds tv ' +
  'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre lunes martes miercoles jueves viernes sabado domingo navidad semana jornada temporada conference this the ' +
  'el la los las un una unos unas por que como cuando donde quien quienes cual cuanto cuantos y o ni no si con sin de del al en a ante bajo contra desde hasta para segun sobre tras entre pero aunque porque mas muy ya aun asi hoy ayer manana es son fue sera solo todo todos toda nada nadie otro otra este esta estos estas ese esa eso esto su sus mi tu yo nos lo le se me te ha han hay adios field stadium estadio bernabeu nou wembley anfield trafford lambeau azteca metlife arrowhead clasico clasica derbi derby roland garros wimbledon open tour giro vuelta grand slam masters premio olimpicos juegos vs').split(' '));
// Pruebas que llevan el nombre de un país o de una ciudad: ahí no hay equipo.
const EVENTS = ['tour de francia', 'vuelta a espana', 'giro de italia', 'copa america', 'copa de francia', 'copa de italia', 'balon de oro', 'liga de campeones'];
// Lo que sigue a un nombre al abrir el título: «Modric dice adiós», «Rashford llega…».
const AFTER = new Set('dice llega llego vuelve volvio regresa se no ya domina domino y rompe rompio gana gano va es esta sigue quiere brilla firma tiene puede contra vs versus ante renueva decide decidio manda merece merecia pide busca responde carga lidera apaga enciende suena ficha cambia cumple hace hizo da dio pierde perdio cae cayo sube baja resiste sorprende ilusiona necesita debe sera fue tambien solo aun nunca siempre asusta falla fallo marca marco anota debuta ha juega jugo'.split(' '));
function teamTable(equipos) {
  const list = TEAMS.map(([k, label, id]) => [k, label, id || flat(label)]);
  for (const t of equipos || []) {
    const name = flat(t.name || ''), parts = String(t.name || '').split(' ');
    if (!name) continue;
    if (/^[A-Z]{2,3}$/.test(String(t.id || ''))) { // NFL
      const nick = parts.at(-1), city = parts.slice(0, -1).join(' ');
      list.push([name, nick, t.id], [flat(nick), nick, t.id]);
      if (city && !CITY_OUT.has(flat(city))) list.push([flat(city), city, t.id]);
    } else if (!list.some(([k]) => k === name)) list.push([name, t.name, name]);
  }
  return list.sort((a, b) => b[0].length - a[0].length);
}
// Todos los nombres de un texto, en orden: {label, kind, at, n}.
function namesIn(text, table) {
  const list = wordsOf(text), used = new Uint8Array(list.length), out = [], ws = list.map(x => x.w);
  for (const e of EVENTS) { const p = e.split(' '); for (let i = 0; i + p.length <= ws.length; i++) if (p.every((w, j) => ws[i + j] === w)) used.fill(1, i, i + p.length); }
  const scan = (pairs, kind) => pairs.forEach(([key, label, id]) => {
    const parts = key.split(' ');
    for (let i = 0; i + parts.length <= ws.length; i++) {
      if (used[i] || parts.some((p, j) => ws[i + j] !== p)) continue;
      // «madrid», «inter» o «atlas» en minúscula no son el equipo.
      if (kind === 'equipo' && !/^[^A-Za-zÁÉÍÓÚÜÑ]*[A-ZÁÉÍÓÚÜÑ]/.test(list[i].raw) && !/^(el|las|club|seleccion)$/.test(parts[0])) continue;
      out.push({label, kind, id: id || flat(label), at: i, n: parts.length}); used.fill(1, i, i + parts.length);
    }
  });
  scan(Object.entries(PLAYERS), 'jugador'); scan(table, 'equipo'); scan(POSITIONS, 'puesto');
  // Nombres propios: palabras con mayúscula que no abren frase (o van seguidas de otra).
  for (let i = 0; i < list.length; i++) {
    const cap = j => list[j] && !used[j] && /^[«"“(¿¡]*[A-ZÁÉÍÓÚÜÑ][\p{L}'’.-]+/u.test(list[j].raw) && !NOT_NAME.has(ws[j]);
    if (!cap(i)) continue;
    const starts = i === 0 || /[.!?:…»”"]$/.test(list[i - 1].raw) || /^[¿¡«“"]/.test(list[i].raw);
    let n = 1;
    while (!/[,.;:!?)»”"]$/.test(list[i + n - 1].raw)) {
      if (cap(i + n)) n++;
      else if (/^(de|del|la|van|von|ter|da|dos)$/.test(ws[i + n] || '') && /^[a-z]/.test(list[i + n].raw) && cap(i + n + 1) && /^(del|van|von|ter|da|dos)$/.test(ws[i + n])) n += 2;
      else break;
    }
    if (starts && n === 1 && !(i === 0 && AFTER.has(ws[1]) && !/[,.;:!?]$/.test(list[0].raw))) { out.push({label: clip(list[i].raw), kind: 'duda', at: i, n}); used[i] = 1; continue; }
    const parts = list.slice(i, i + n).map(x => clip(x.raw)), last = n > 2 && /^(del|van|von|ter|da|dos)$/i.test(parts[n - 2]) ? parts.slice(-2).join(' ') : parts[n - 1];
    out.push({label: /^(jr|junior|ii|iii)\.?$/i.test(last) && n > 1 ? parts[n - 2] : last, kind: 'jugador', at: i, n}); used.fill(1, i, i + n); i += n - 1;
  }
  out.forEach(n => { n.id = n.id || flat(n.label); });
  return out.sort((a, b) => a.at - b.at);
}
const clip = w => String(w).replace(/^[^\p{L}\p{N}#]+|[^\p{L}\p{N}%]+$/gu, '');
const PRIZES = [['mvp', 'MVP'], ['balon de oro', 'Balón de Oro'], ['heisman', 'Heisman'], ['super bowl', 'Super Bowl'], ['champions league', 'Champions'], ['champions', 'Champions'], ['premier league', 'Premier'], ['premier', 'Premier'], ['laliga', 'LaLiga'], ['la liga', 'LaLiga'], ['liga mx', 'Liga MX'], ['mundial', 'Mundial'], ['nfc', 'NFC'], ['afc', 'AFC'], ['nfl', 'NFL'], ['playoffs', 'Playoffs']];
function prizeIn(text) { const all = spaced(wordsOf(text)); return (PRIZES.find(([k]) => all.includes(' ' + k + ' ')) || [])[1] || ''; }
// La cifra del título («#1», «3-0», «2,283 yardas», «11 puntos»). Un año suelto no cuenta.
const UNIT = 'puntos?|partidos?|d[ií]as?|goles?|yardas?|touchdowns?|tds?|a[ñn]os?|t[ií]tulos?|millones|victorias?|derrotas?|triunfos?|juegos?|minutos?|semanas?|asistencias?|copas?|champions|empates?';
function figureIn(text, needUnit = false) {
  const t = String(text || '');
  const m = t.match(/#\s?\d{1,2}\b/) || t.match(/\bn\.?\s?[ºo°]\.?\s?\d{1,2}\b/i) || t.match(/(?<![\d.,-])\d{1,2}\s?[-–]\s?\d{1,2}(?![\d-])/) || t.match(new RegExp('(?<![\\d.,])\\d{1,3}(?:[.,]\\d{1,3})*\\s?(?:' + UNIT + ')(?![\\p{L}])', 'iu')) || t.match(/\d{1,3}(?:[.,]\d+)?\s?%/) || (needUnit ? null : t.match(/(?<![\d.,])\d{1,3}(?:,\d{3})+\b/));
  if (!m) return '';
  return m[0].replace(/\s?[-–]\s?(?=\d)/, '-').replace(/^n.*?(\d+)$/i, '#$1').replace(/#\s/, '#').replace(/\s*millones$/i, ' M').replace(/\s*yardas$/i, '').replace(/\s*touchdowns?$/i, ' TD').trim();
}
const TIMES = [[/\btetracampeon/, 4], [/\btricampeon|\btriplete|\btercer (titulo|campeonato)/, 3], [/\bbicampeon|\bdoblete|\bsegundo (titulo|campeonato)/, 2]];
const NEAR = {trono: ['campeon', 'balanza', 'record'], campeon: ['trono', 'estadio', 'record'], caida: ['cuesta', 'herida', 'calendario'], ascenso: ['trono', 'cuesta', 'estadio'], balanza: ['duelo', 'trono', 'oraculo'], duelo: ['balanza', 'oraculo', 'estadio'],
  viaje: ['ascenso', 'dinero', 'despedida'], herida: ['cuesta', 'caida', 'despedida'], juicio: ['balanza', 'duelo', 'caida'], record: ['trono', 'anfora', 'ascenso'], estadio: ['campeon', 'duelo', 'anfora'], oraculo: ['duelo', 'balanza', 'ascenso'], cuesta: ['caida', 'ascenso', 'calendario'],
  despedida: ['record', 'anfora', 'viaje'], dinero: ['balanza', 'viaje', 'trono'], calendario: ['cuesta', 'oraculo', 'estadio'], anfora: ['trono', 'duelo', 'estadio']};
/* Lo que va en la portada. El título manda; la entradilla y la nota completan (un nombre,
 * un rival, una cifra). `pkg.portada` es lo que propuso el modelo al escribir la nota: solo
 * vale si lo que dice sale en el texto, y el título lo corrige si es claro. */
function leer(pkg, equipos) {
  const title = one(pkg.title, 400), summary = one(pkg.summary, 600);
  const body = (pkg.body || []).map(b => b.texto || '').join(' \n ').slice(0, 20000), table = teamTable(equipos);
  const said = ' ' + wordsOf([title, summary, body].join(' ')).map(x => x.w).join(' ') + ' ';
  const mine = pkg.portada && typeof pkg.portada === 'object' ? pkg.portada : {};
  const real = v => { const t = one(v, 28), f = wordsOf(t).map(x => x.w).join(' '); return t && f && said.includes(' ' + f + ' ') ? t : ''; };
  const inTitle = sceneOf(title), strong = inTitle[0] && inTitle[0].weight >= 2;
  const proposed = SCENES[mine.escena] ? mine.escena : '';
  const names = {t: namesIn(title, table), s: namesIn(summary, table), b: namesIn(body, table)};
  const count = {};
  for (const n of [...names.t, ...names.s, ...names.b]) if (n.kind !== 'duda') count[n.label] = (count[n.label] || 0) + 1;
  // Un nombre suelto que abre el título («Mahomes no se rinde») es nombre si la nota lo repite.
  const sure = list => list.filter(n => n.kind !== 'duda' || count[n.label] || Object.keys(count).some(k => flat(k) === flat(n.label)) || new RegExp('(?<![.!?:…»”"]\\s|^)\\b' + n.label.replace(/[^\p{L}\p{N}]/gu, '.') + '\\b', 'u').test(' ' + summary + ' ' + body));
  const t = sure(names.t), order = [...t, ...sure(names.s), ...[...names.b].filter(n => n.kind !== 'duda' && count[n.label] > 1).sort((a, b) => count[b.label] - count[a.label])];
  const heroOf = order[0];
  // «Tres cosas de la semana 15»: sin nombres en el título, lo que se pinta es la semana.
  const week = title.match(/(?:semana|jornada)\s+\d{1,2}/i)?.[0] || '';
  const heroe = t.length ? heroOf.label : week || real(mine.heroe) || heroOf?.label || '';
  const kind = heroOf?.label === heroe ? heroOf.kind : '';
  const others = [];
  // «Chicago» y «Bears» son el mismo equipo: no puede ser rival de sí mismo.
  const seen = new Set([heroOf?.id, flat(heroe)]);
  const add = (v, id = flat(v)) => { if (v && !seen.has(id) && !seen.has(flat(v))) { seen.add(id).add(flat(v)); others.push(v); } };
  t.slice(1).forEach(n => add(n.label, n.id));
  if (kind === 'puesto') { (RIVALS[heroe] || []).forEach(v => add(v)); names.b.filter(n => n.kind === 'puesto').forEach(n => add(n.label)); }
  if (!t.length || others.length < 1) (Array.isArray(mine.otros) ? mine.otros : []).forEach(v => add(real(v)));
  order.slice(1).filter(n => n.kind === kind).forEach(n => add(n.label, n.id));
  const titleFigure = figureIn(title), veces = Math.max(0, ...TIMES.map(([re, n]) => re.test(flat(title + ' ' + summary)) ? n : 0));
  let name = strong ? inTitle[0].name : proposed || inTitle[0]?.name || sceneOf(summary, false)[0]?.name || '';
  const hit = inTitle.find(f => f.name === name) || sceneOf(summary, false).find(f => f.name === name);
  // Una escena de dos sin segundo nombre, o una piedra sin cifra, quedarían a medias.
  if (name === 'duelo' && !others.length) name = 'estadio';
  if (name === 'balanza' && !others.length) name = heroe ? 'oraculo' : 'balanza';
  if (name === 'record' && !titleFigure && !figureIn(summary)) name = heroe ? 'trono' : 'anfora';
  if (!name) name = titleFigure && heroe ? 'record' : 'anfora';
  const cifra = titleFigure || (['caida', 'record', 'cuesta', 'dinero'].includes(name) ? figureIn(summary, true) : '');
  const key = [...(hit?.words || [])];
  while (key.length > 1 && SMALL.has(key.at(-1).w)) key.pop(); // «llega al» → «llega»
  const palabra = one(key.map(w => clip(w.raw)).join(' '), 24);
  const escenas = [name, ...(proposed && proposed !== name ? [proposed] : []), ...inTitle.map(f => f.name), ...NEAR[name], 'anfora'].filter((v, i, a) => a.indexOf(v) === i)
    .filter(v => v === name || !(['duelo', 'balanza'].includes(v) && !others.length) && !(v === 'record' && !cifra)).slice(0, 6);
  const nombre = kind && t[0] === heroOf ? wordsOf(title).slice(heroOf.at, heroOf.at + heroOf.n).map(x => clip(x.raw)).join(' ') : '';
  return {escena: name, escenas, heroe, nombre, otros: others.slice(0, 3), cifra, palabra, premio: prizeIn(title) || (name === 'trono' ? prizeIn(summary) : ''), veces};
}

/* ---------- las fotos ---------- */
const LONG = 20000;
const text = (v, max = LONG) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const scaleOf = F => F.landscape ? 1 : (F.r - F.l) / 912;
/* El fondo (Eduard, 2 ene 2027: «agrégale un fondo de CAM Sports, así como la de Cruz Azul, para que no sea
 * tan plano» y «que sea norma»): la noche azul con montañas en la niebla y pinos a los lados, el mismo
 * dibujo de aquella publicación y de las fichas de compartir. Va en todas las fotos de noticia y opinión. */
function paisaje(c, w, h, horizon, scale, seed = 20261209) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#17375B'); g.addColorStop(.32, '#102B48'); g.addColorStop(.7, '#0C2339'); g.addColorStop(1, '#091B2C');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const glow = c.createRadialGradient(w / 2, horizon - h * .1, 0, w / 2, horizon - h * .1, Math.max(w, h) * .62);
  glow.addColorStop(0, 'rgba(70,112,160,.24)'); glow.addColorStop(1, 'rgba(70,112,160,0)');
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  const rand = seeded(seed);
  const layers = [
    {rise: 250, depth: 150, color: '160,186,218', alpha: .2, peaks: 9, rim: .14},
    {rise: 190, depth: 120, color: '120,150,188', alpha: .26, peaks: 11, rim: .1},
    {rise: 130, depth: 95, color: '84,114,152', alpha: .34, peaks: 13, rim: .07}
  ];
  const ridges = [];
  for (const L of layers) {
    const base = horizon + L.depth * scale * .35;
    const peaks = Array.from({length: L.peaks}, (_, i) => ({x: (i + .15 + rand() * .7) / L.peaks, h: .45 + rand() * .55, s: .045 + rand() * .06}));
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160, edge = .4 + .6 * Math.pow(Math.abs(t - .5) * 2, 1.15);
      let v = .12 + .05 * Math.sin(t * 37 + L.peaks);
      for (const p of peaks) v = Math.max(v, p.h * Math.max(0, 1 - Math.abs(t - p.x) / (p.s * 2.4)) ** 1.35);
      v += .025 * Math.sin(t * 91 + L.peaks * 3);
      pts.push([t * w, base - L.rise * scale * edge * v]);
    }
    const top = Math.min(...pts.map(p => p[1]));
    const fill = c.createLinearGradient(0, top, 0, base + L.depth * scale);
    fill.addColorStop(0, 'rgba(' + L.color + ',' + L.alpha + ')');
    fill.addColorStop(.6, 'rgba(' + L.color + ',' + (L.alpha * .45) + ')');
    fill.addColorStop(1, 'rgba(' + L.color + ',0)');
    c.beginPath(); c.moveTo(0, h);
    c.lineTo(0, base + L.depth * scale);
    for (const [x, y] of pts) c.lineTo(x, y);
    c.lineTo(w, base + L.depth * scale); c.lineTo(w, h); c.closePath();
    c.fillStyle = fill; c.fill();
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = 'rgba(214,228,244,' + L.rim + ')'; c.lineWidth = Math.max(1, 1.6 * scale); c.stroke();
    ridges.push(pts);
  }
  const near = ridges[ridges.length - 1];
  const ridgeAt = x => { const i = Math.max(0, Math.min(159, Math.floor(x / w * 160))); const a = near[i], b = near[i + 1]; return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0] || 1)); };
  c.fillStyle = 'rgba(8,22,36,.55)';
  for (const [from, to, count] of [[0, .2, 11], [.84, 1, 7]]) {
    for (let i = 0; i < count; i++) {
      const x = (from + (to - from) * (i + rand() * .7) / count) * w;
      const tall = (26 + rand() * 42) * scale, wide = tall * .34, y = ridgeAt(x) + 10 * scale;
      for (let k = 0; k < 3; k++) {
        const ty = y - tall + k * tall * .26, tw = wide * (.55 + k * .3);
        c.beginPath(); c.moveTo(x, ty); c.lineTo(x + tw, ty + tall * .42); c.lineTo(x - tw, ty + tall * .42); c.closePath(); c.fill();
      }
    }
  }
  const mist = c.createLinearGradient(0, horizon - 40 * scale, 0, h);
  mist.addColorStop(0, 'rgba(16,43,72,0)'); mist.addColorStop(.35, 'rgba(16,43,72,.5)'); mist.addColorStop(1, 'rgba(9,27,44,.85)');
  c.fillStyle = mist; c.fillRect(0, horizon - 40 * scale, w, h - horizon + 40 * scale);
}
// Las montañas, siempre en el mismo sitio: por encima de la greca y por debajo de lo que se lee.
function fondo(F, c) { paisaje(c, F.w, F.h, F.landscape ? F.h * .76 : F.foot - (F.r - F.l) * .2, F.landscape ? 1 : scaleOf(F)); }
function sheet(F) { const {canvas, c} = canvasFor(F); fondo(F, c); return {canvas, c, u: scaleOf(F)}; }
// El frontón con el logo dentro: el techo del templo, igual en todas las publicaciones.
function roof(c, x, y, w, u) {
  const h = 150 * u, pen = 11 * u, cx = x + w / 2;
  c.strokeStyle = GOLD; c.lineWidth = pen; c.lineJoin = 'miter'; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(x + 18 * u, y + h); c.lineTo(cx, y + 8 * u); c.lineTo(x + w - 18 * u, y + h); c.stroke();
  c.fillStyle = GOLD; c.fillRect(x, y + h - pen / 2, w, pen);
  kit.drawLogo(c, cx, y + 52 * u, 150 * u);
  return y + h + pen / 2;
}
function base(c, F, index, total, u) {
  pieces(c).greca(F.l, F.foot - 54 * u, F.r - F.l, 20 * u);
  c.font = FONT.sans(22 * u); c.fillStyle = MUTED; drawSpaced(c, SITE, F.l, F.foot, 2.4 * u, 'left');
  if (total > 1) { c.fillStyle = GOLD; drawSpaced(c, index + ' / ' + total, F.r, F.foot, 2.4 * u, 'right'); }
  return F.foot - 54 * u;
}
// Renglones parejos, sin una palabra suelta al final.
function even(c, value, width) {
  const lines = wrap(c, value, width);
  if (lines.length < 2) return lines;
  let lo = width * .5, hi = width;
  for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2, l = wrap(c, value, mid); if (l.length > lines.length || l.some(x => c.measureText(x).width > mid + 1)) lo = mid; else hi = mid; }
  return wrap(c, value, hi);
}
// Las palabras del título que salen dibujadas van en dorado.
const SMALL = new Set('vs versus ya no el la los las un una de del al en a y o e por para con sin se su que es son lo'.split(' '));
// Devuelve, palabra por palabra, si va en dorado.
function goldWords(value, d) {
  const ws = wordsOf(value).map(x => x.w), title = ' ' + ws.join(' ') + ' ';
  // El nombre corto del escudo puede no estar tal cual («RB» por «corredor»): se busca lo que sí está.
  const named = [...TEAMS, ...POSITIONS].filter(([k, v]) => v === d.heroe && title.includes(' ' + k + ' ')).map(([k]) => k);
  const paint = phrases => {
    const on = ws.map(() => false);
    for (const p of phrases) {
      const parts = wordsOf(p).map(x => x.w).filter(Boolean);
      if (!parts.length || parts.every(w => SMALL.has(w))) continue;
      for (let i = 0; i + parts.length <= ws.length; i++) if (parts.every((w, j) => ws[i + j] === w)) on.fill(true, i, i + parts.length);
    }
    return on;
  };
  // De más a menos: que quede dorado lo importante y no todo el título.
  const big = ws.filter(w => w && !SMALL.has(w)).length, room = Math.max(3, big * .6), hero = [d.nombre || d.heroe, ...named];
  const good = on => { const n = on.filter((v, i) => v && !SMALL.has(ws[i])).length; return n && n < big && n <= room; };
  return [[...hero, d.palabra, d.premio, d.cifra], [...hero, d.palabra], hero, [d.palabra]].map(paint).find(good) || ws.map(() => false);
}
function ink(c, lines, x, y, lh, gold, align = 'center', color = INK) {
  let n = 0;
  c.textAlign = 'left';
  lines.forEach((l, i) => {
    let at = align === 'center' ? x - c.measureText(l).width / 2 : x;
    for (const w of l.split(' ')) { c.fillStyle = gold[n++] ? GOLD : color; c.fillText(w, at, y + i * lh); at += c.measureText(w + ' ').width; }
  });
}
// El título, medido. En la portada va lo de antes de los dos puntos; el resto se lee en la nota.
function headline(c, pkg, d, width, max, min, rows, u) {
  const full = text(pkg.title), cut = full.search(/:\s/), main = cut >= 10 && full.length - cut > 14 ? full.slice(0, cut) : full;
  const t = fitWrap(c, main, width, FONT.title, max, min, rows);
  c.font = FONT.title(t.size); const lines = t.lines.length <= rows ? even(c, main, width) : t.lines, lh = t.size * 1.12;
  const by = pkg.kind === 'opinion' && pkg.author ? 'Por ' + text(pkg.author, 60) : '';
  const h = lines.length * lh + (by ? 52 * u : 0), gold = goldWords(main, d);
  return {h, size: t.size, draw(x, y) {
    c.font = FONT.title(t.size); ink(c, lines, x, y + t.size * .84, lh, gold); y += lines.length * lh;
    if (by) { c.font = FONT.italic(30 * u); c.fillStyle = MUTED; c.textAlign = 'center'; c.fillText(by, x, y + 38 * u); }
  }};
}
// Un título larguísimo, en más renglones antes que en letra diminuta: en el teléfono hay que poder leerlo.
function clear(fit, legible, rows, most) {
  let t = fit(rows);
  while (t.size < legible && rows < most) t = fit(++rows);
  return t;
}
function framed(c, img, x, y, w, h, fx = 50, fy = 40) {
  const ir = img.width / img.height, r = w / h;
  let sw = img.width, sh = img.height, sx = 0, sy = 0;
  if (ir > r) { sw = img.height * r; sx = (img.width - sw) * fx / 100; } else { sh = img.width / r; sy = (img.height - sh) * fy / 100; }
  c.imageSmoothingQuality = 'high'; c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
// art = {escena: datos de leer()} o {foto: imagen}
const dataOf = art => art.escena || {heroe: '', palabra: '', premio: '', cifra: ''};
// Sin dibujo («Quitarlo»): el título solo, en grande.
const bareArt = art => !art.escena && !art.foto;
function portada(F, pkg, art, index, total) {
  const {canvas, c, u} = sheet(F), cx = (F.l + F.r) / 2, width = F.r - F.l;
  const top = roof(c, F.l, F.t - 30 * u, width, u), foot = base(c, F, index, total, u);
  if (bareArt(art)) {
    const t = headline(c, pkg, {}, width, 124 * u, 56 * u, 6, u);
    t.draw(cx, top + Math.max(0, (foot - top - t.h) / 2));
    return canvas;
  }
  const t = clear(r => headline(c, pkg, dataOf(art), width, 100 * u, 54 * u, r, u), 54 * u, 3, 5), y = foot - 40 * u - t.h, a = top + 44 * u, b = y - 50 * u;
  if (art.foto) framed(c, art.foto, F.l, top + 22 * u, width, b - top - 12 * u, pkg.image_focus_x ?? 50, pkg.image_focus_y ?? 40);
  else escena(c, art.escena, F.l, a, width, b - a);
  t.draw(cx, y);
  return canvas;
}
// Una idea por foto: solo la frase.
function idea(F, pkg, art, value, index, total) {
  const {canvas, c, u} = sheet(F), cx = (F.l + F.r) / 2, width = F.r - F.l;
  const a = roof(c, F.l, F.t - 30 * u, width, u) + 60 * u, b = base(c, F, index, total, u) - 60 * u;
  let p; for (let s = 76 * u; s >= 30 * u; s -= 2 * u) { c.font = FONT.title(s); const lines = wrap(c, text(value), width - 24 * u); p = {s, lines}; if (lines.length * s * 1.24 <= b - a && lines.length <= 11 && lines.every(l => c.measureText(l).width <= width)) break; }
  if (p.lines.length * p.s * 1.24 > b - a) { const f = fitWrap(c, text(value), width - 24 * u, FONT.title, 30 * u, 20 * u, Math.floor((b - a) / (20 * u * 1.24))); p = {s: f.size, lines: f.lines}; }
  c.font = FONT.title(p.s);
  const lines = even(c, text(value), width - 24 * u), use = lines.length <= p.lines.length ? lines : p.lines, lh = p.s * 1.24;
  // Las cifras y el protagonista, en dorado.
  const hero = new Set(wordsOf(dataOf(art).nombre || dataOf(art).heroe).map(x => x.w).filter(w => !SMALL.has(w))), gold = wordsOf(value).map(x => /\d/.test(x.w) || hero.has(x.w));
  ink(c, use, cx, a + (b - a - use.length * lh) / 2 + p.s * .9, lh, gold);
  return canvas;
}
// El cierre: la pregunta y un guerrero con el escudo del que lee.
function cierre(F, pkg, art, index, total) {
  const {canvas, c, u} = sheet(F), cx = (F.l + F.r) / 2, width = F.r - F.l;
  const top = roof(c, F.l, F.t - 30 * u, width, u), foot = base(c, F, index, total, u);
  const ask = text(pkg.pregunta || '¿Tú qué opinas?'), q = fitWrap(c, ask, width, FONT.title, 92 * u, 48 * u, 4);
  c.font = FONT.title(q.size); const lines = q.lines.length <= 4 ? even(c, ask, width) : q.lines, lh = q.size * 1.14;
  const y = foot - 46 * u - lines.length * lh, floor = y - 46 * u;
  pieces(c, art.escena?.deporte).warrior(cx, floor, Math.min((floor - top - 40 * u) * .92, 640 * u), 'Tú', {kind: 'oro', spear: false});
  c.font = FONT.title(q.size); ink(c, lines, cx, y + q.size * .84, lh, []);
  return canvas;
}
// La foto de la nota en la web: la escena sola (el título ya está al lado). Va centrada
// porque en algunas listas se ve recortada en cuadro.
function nota(pkg, art) {
  const F = FORMATS.web, {canvas, c} = sheet(F);
  if (art.foto) { framed(c, art.foto, 0, 0, F.w, F.h, pkg.image_focus_x ?? 50, pkg.image_focus_y ?? 40); return canvas; }
  if (bareArt(art)) {
    const top = roof(c, 480, 60, 640, .92), t = headline(c, pkg, {}, 1240, 110, 50, 4, 1);
    t.draw(F.w / 2, top + Math.max(0, (820 - top - t.h) / 2));
  } else escena(c, art.escena, 300, 54, 1000, 740);
  pieces(c).greca(0, 836, F.w, 30);
  return canvas;
}
// Lo que sale al compartir el enlace (WhatsApp, X, Facebook…) y en la publicación de X:
// la escena, el logo y el título. Lo importante queda dentro del recorte 1,91:1.
function compartir(pkg, art) {
  if (bareArt(art)) return nota(pkg, art);
  const F = FORMATS.web, {canvas, c} = sheet(F), x = 880, w = 640;
  if (art.foto) framed(c, art.foto, 0, 0, 810, F.h, pkg.image_focus_x ?? 50, pkg.image_focus_y ?? 40);
  else escena(c, art.escena, 60, 90, 760, 690);
  const top = roof(c, x, 70, w, .92);
  const t = clear(r => headline(c, pkg, dataOf(art), w, 88, 40, r, .92), 56, 4, 8);
  t.draw(x + w / 2, top + Math.max(0, (786 - top - t.h) / 2));
  pieces(c).greca(x, 786, w, 20);
  c.font = FONT.sans(20); c.fillStyle = MUTED; drawSpaced(c, SITE, x + w / 2, 838, 2.4);
  return canvas;
}

window.CamRedaccionPortadas = Object.freeze({leer, cargar, fondo, escena, escenas: Object.keys(SCENES), ballKey, portada, idea, cierre, nota, compartir, _test: {sceneOf, namesIn, figureIn, goldWords, teamTable}});
})();
