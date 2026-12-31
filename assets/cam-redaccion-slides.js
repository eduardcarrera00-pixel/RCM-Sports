/* CAM SPORTS · Redacción: las fotos de cada publicación (9 dic 2026).
 *
 * Plantillas fijas con la identidad de CAM Sports —azul noche, crema y dorado,
 * Playfair Display y Libre Baskerville— para que todo lo
 * que sale en redes se vea igual de tranquilo y reconocible. Claude solo escribe
 * las palabras; aquí se dibujan las fotos en el teléfono del administrador.
 *
 *  · Carrusel de Instagram 4:5 (1080×1350) y de TikTok 9:16 (1080×1920, dentro
 *    de las zonas que TikTok no tapa).
 *  · Portada 16:9 (1600×900) para la nota de la web y para X.
 *
 * Power Rankings (6, 24 dic): la noticia («Los Chiefs, fuera del top 10») con «Mira el top 10
 * swipeando» · la lista del 10 al 4 · el 3 · el 2 · el 1 · la polémica. El podio no se dice
 * antes de su foto. Fondo liso azul noche, el de las publicaciones nuevas.
 * Noticia / Opinión (4–8): portada · una idea clave por foto (de 2 a 6) · cierre. Desde el
 * 24 dic las dibuja cam-redaccion-portadas.js: una escena que sale del título.
 * Notas del partido (21 dic): las dibuja cam-redaccion-partido.js con las piezas de `kit`.
 * Top 10 de jugadores (29 dic): cam-top-jugadores.js, también con `kit`.
 * Sin colores de equipos ni verdes/rojos (regla del 3 dic; desde el 31 dic las notas del partido
 * sí llevan las camisetas de los dos equipos): las subidas en dorado,
 * las bajadas atenuadas. Si un escudo no llega, se dibuja su abreviatura.
 */
(() => {
'use strict';
if (window.CamRedaccionSlides) return;

const HERE = new URL('.', document.currentScript?.src || new URL('assets/', location.href));
const LOGO_URL = new URL('cam-sports-logo-completo.webp?v=20261024-lossless-1', HERE).href;
const SITE = 'camsports.github.io';

const K = {
  ink: '#F3EBDD', soft: 'rgba(243,235,221,.80)', muted: '#A9B9C6', faint: 'rgba(243,235,221,.10)',
  gold: '#DDB66E', goldLine: 'rgba(221,182,110,.75)', goldSoft: 'rgba(221,182,110,.30)', navy: '#0B2233', pill: '#13283A'
};
const FONT = {
  title: s => '600 ' + s + 'px "Playfair Display", Georgia, serif',
  italic: s => 'italic 600 ' + s + 'px "Playfair Display", Georgia, serif',
  serif: s => '400 ' + s + 'px "Libre Baskerville", Georgia, serif',
  name: s => '700 ' + s + 'px "Libre Baskerville", Georgia, serif',
  sans: s => '700 ' + s + 'px Arial, "Helvetica Neue", Helvetica, sans-serif'
};
// Caja del contenido en cada formato. TikTok tapa arriba sus pestañas, abajo el
// texto y a la derecha los botones: el contenido se queda en el centro.
// 21 dic (capturas de Eduard: «salen cortadas»): en el teléfono TikTok enseña solo el
// centro 3:4 de la foto (y 240–1680), con el buscador encima hasta y ≈ 352, el contador
// arriba a la derecha y los botones desde x ≈ 932. Nada importante fuera de esta caja.
const FORMATS = {
  post: {w: 1080, h: 1350, l: 84, r: 996, t: 72, b: 1262, foot: 1306},
  tiktok: {w: 1080, h: 1920, l: 90, r: 900, t: 384, b: 1468, foot: 1520},
  web: {w: 1600, h: 900, landscape: true}
};

/* ---------- utilidades ---------- */
const LONG = 20000; // textos de los admins: sin tope práctico (14 dic)
const clean = (v, max = 400) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
function rounded(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
function spacedWidth(c, text, gap) { let w = 0; for (const ch of text) w += c.measureText(ch).width; return w + gap * Math.max(0, [...text].length - 1); }
function drawSpaced(c, text, x, y, gap, align = 'center') {
  const w = spacedWidth(c, text, gap);
  let at = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  c.textAlign = 'left';
  for (const ch of text) { c.fillText(ch, at, y); at += c.measureText(ch).width + gap; }
  return w;
}
function wrap(c, text, width) {
  const words = clean(text, LONG).split(' ').filter(Boolean), lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (c.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
// El tamaño más grande (entre max y min) con el que el texto cabe en maxLines líneas.
// Sin límite de texto (14 dic): si no cabe con la letra mínima, la letra sigue bajando
// (hasta un 40 % de la mínima) con más líneas en el mismo alto, en vez de cortar con «…».
// Solo un texto que ni así cabe se corta al final.
function fitWrap(c, text, width, font, max, min, maxLines) {
  for (let s = max; s >= min; s -= 2) {
    c.font = font(s);
    const lines = wrap(c, text, width);
    if (lines.length <= maxLines && lines.every(l => c.measureText(l).width <= width)) return {size: s, lines};
  }
  const floor = Math.max(10, min * .4);
  for (let s = min - 1; s >= floor; s -= 1) {
    c.font = font(s);
    const lines = wrap(c, text, width);
    if (lines.length <= Math.floor(maxLines * min / s) && lines.every(l => c.measureText(l).width <= width)) return {size: s, lines};
  }
  maxLines = Math.floor(maxLines * min / floor); min = floor;
  c.font = font(min);
  let lines = wrap(c, text, width);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last.length > 1 && c.measureText(last + '…').width > width) last = last.slice(0, -1).trimEnd();
    lines[maxLines - 1] = last + '…';
  }
  return {size: min, lines};
}
function fitLine(c, text, width, font, max, min) {
  let s = max; c.font = font(s);
  while (s > min && c.measureText(text).width > width) { s -= 1; c.font = font(s); }
  let t = text;
  while (t.length > 1 && c.measureText(t).width > width) t = t.slice(0, -2) + '…';
  return {size: s, text: t};
}
function goldFill(c, y, size) {
  const g = c.createLinearGradient(0, y - size * .82, 0, y + size * .1);
  g.addColorStop(0, '#F8E4B0'); g.addColorStop(.55, '#E2BC74'); g.addColorStop(1, '#C3934B');
  return g;
}
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* ---------- recursos ---------- */
let fontsReady = null;
function prepareFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  if (!fontsReady) fontsReady = Promise.all([
    document.fonts.load('600 80px "Playfair Display"'), document.fonts.load('italic 600 80px "Playfair Display"'),
    document.fonts.load('400 32px "Libre Baskerville"'), document.fonts.load('700 32px "Libre Baskerville"')
  ]).catch(() => { fontsReady = null; });
  return fontsReady;
}
let logo = null, logoTask = null;
function prepareLogo() {
  if (logo) return Promise.resolve(logo);
  if (!logoTask) logoTask = new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(fail, 12000);
    function fail() { clearTimeout(timer); logoTask = null; reject(Error('No se pudo cargar el logo de CAM Sports. Revisa la conexión.')); }
    img.onload = () => { clearTimeout(timer); logo = img; resolve(img); };
    img.onerror = fail; img.src = LOGO_URL;
  });
  return logoTask;
}
const crests = new Map();
/* Escudos nítidos (17 dic, Eduard: «la calidad de los logos no es buena»). Los clubes de
 * la Champions están guardados con el escudo de 70×70 de la UEFA, y en las fotos se
 * dibujan hasta a 280 px: salían borrosos. El mismo servidor tiene el de 240×240; se
 * pide ese y, si no llega, el de siempre. Los de la NFL ya son de 500×500. */
const sharperCrest = url => String(url || '').replace(/^(https:\/\/img\.uefa\.com\/imgml\/TP\/teams\/logos\/)\d+x\d+\//, '$1240x240/');
function loadImage(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; img.decoding = 'async';
    const timer = setTimeout(() => done(null), 7000);
    function done(v) { clearTimeout(timer); img.onload = img.onerror = null; resolve(v); }
    img.onload = () => done(img.naturalWidth ? img : null);
    img.onerror = () => done(null);
    img.src = url + (url.includes('?') ? '&' : '?') + 'cam-redaccion=1';
  });
}
function loadCrest(url) {
  if (!url || !/^https:\/\//.test(url)) return Promise.resolve(null);
  if (crests.has(url)) return crests.get(url);
  const big = sharperCrest(url);
  const task = (async () => (big !== url && await loadImage(big)) || loadImage(url))();
  crests.set(url, task);
  return task;
}
async function prepare(pkg) {
  await Promise.all([prepareFonts(), prepareLogo(), pkg?.kind === 'partido' ? window.CamRedaccionPartido.prepare(pkg) : null]);
  if (pkg?.kind === 'power_rankings') {
    await Promise.all([...(pkg.teams || []), pkg.gancho?.equipo].filter(Boolean).map(async t => { t.crest = trimCrest(await loadCrest(t.logo)); }));
  }
}

/* ---------- piezas ---------- */
function drawLogo(c, cx, y, width) {
  if (!logo) return 0;
  const h = width * logo.naturalHeight / logo.naturalWidth;
  c.drawImage(logo, cx - width / 2, y, width, h);
  return h;
}
/* ---------- Power Rankings ----------
 * 24 dic (Eduard: «que sea la regla de las nuevas publicaciones»): la curiosidad hasta la
 * última foto, como en las notas del partido. Seis fotos:
 *   1 la noticia (quién sale del top 10) con las tarjetas del top tapadas y el botón «Mira el
 *     top 10 swipeando» · 2 del 10 al 4 con su resultado · 3, 4 y 5 el 3.º, el 2.º y el 1.º
 *     con una frase · 6 la polémica de la semana.
 * El podio no se dice antes: ni en la primera foto, ni en la portada de la web y de X, ni en
 * los textos. La línea dorada sale por el borde de una foto y entra en la siguiente, y al pie
 * se van llenando los diez puestos. Qué dice cada una lo decide rankPhotos (cam-redaccion.js):
 *   pkg.gancho {titulo, linea, equipo | numero}, pkg.polemica {texto, equipos: [{id, puesto}]},
 *   pkg.pregunta y, en cada equipo, linea, resultado y proximo. */
const sportLabel = pkg => pkg.sport === 'champions' ? 'Champions League' : 'NFL';
const rankLabel = pkg => 'Power Rankings ' + sportLabel(pkg) + (clean(pkg.edition) ? ' · ' + clean(pkg.edition, 60) : '');
// Azul de las publicaciones nuevas de la Redacción (17 dic: el de la portada de
// «Cruz Azul, merecido bicampeón»), liso, un poco más oscuro abajo.
function navyBackground(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0A2042'); g.addColorStop(.5, '#071B38'); g.addColorStop(1, '#0A182B');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
// Movimiento como lo escriben los admins: (Nuevo), (=), (+1), (−2). Subidas y nuevos
// en dorado; bajadas e iguales, atenuados (sin verdes ni rojos).
function moveLabel(move) {
  if (move === 'new') return {text: '(Nuevo)', color: K.gold};
  if (!move) return {text: '(=)', color: K.muted};
  return move > 0 ? {text: '(+' + move + ')', color: K.gold} : {text: '(−' + Math.abs(move) + ')', color: K.muted};
}
// «Pittsburgh Steelers» → ciudad normal y apodo en negrita, como en sus publicaciones.
function nameParts(team, sport) {
  const name = clean(team?.name || team?.id || '', 60);
  const words = name.split(' ');
  if (sport === 'champions' || words.length < 2) return ['', name];
  return [words.slice(0, -1).join(' ') + ' ', words.at(-1)];
}
// El tamaño más grande con el que el texto cabe en el alto que hay, con las líneas
// parejas: ninguna palabra se queda sola al final.
function fitBox(c, text, width, font, max, min, height, lh, maxLines = 9) {
  let f = null;
  for (let s = max; s >= min * .6; s -= 1) {
    c.font = font(s);
    const lines = wrap(c, text, width);
    if (lines.length <= maxLines && lines.length * s * lh <= height && lines.every(l => c.measureText(l).width <= width)) { f = {size: s, lines}; break; }
  }
  if (!f) f = fitWrap(c, text, width, font, min * .6, min * .6, Math.max(1, Math.floor(height / (min * .6 * lh))));
  if (f.lines.length < 2) return f;
  c.font = font(f.size);
  for (let w = width; w > width * .45; w -= 8) {
    const lines = wrap(c, text, w);
    if (lines.length !== f.lines.length || lines.some(l => c.measureText(l).width > w)) break;
    f = {size: f.size, lines};
  }
  return f;
}
function drawLines(c, f, font, x, y, lh, color, align = 'center') {
  c.font = font(f.size); c.textAlign = align; c.fillStyle = color;
  f.lines.forEach((l, i) => c.fillText(l, x, y + f.size * (.85 + i * lh)));
  return y + f.lines.length * f.size * lh;
}
// Los escudos traen márgenes distintos: se recortan una vez para que todos pesen lo mismo.
const trimmed = new Map();
function trimCrest(img) {
  if (img && !trimmed.has(img)) trimmed.set(img, trimImage(img));
  return img ? trimmed.get(img) : null;
}
function trimImage(img) {
  const w = img.naturalWidth, h = img.naturalHeight, a = document.createElement('canvas');
  a.width = w; a.height = h;
  const c = a.getContext('2d', {willReadFrequently: true});
  c.drawImage(img, 0, 0);
  let d; try { d = c.getImageData(0, 0, w, h).data; } catch { return a; }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 20) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < x0) return a;
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(a, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return o;
}
function crest(c, team, cx, cy, size) {
  const img = team?.crest;
  if (img) {
    const k = Math.min(size * 1.12 / img.width, size * .92 / img.height), w = img.width * k, h = img.height * k;
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    c.restore();
    return;
  }
  c.save();
  c.beginPath(); c.arc(cx, cy, size * .42, 0, Math.PI * 2);
  c.fillStyle = 'rgba(6,18,31,.55)'; c.fill();
  c.lineWidth = Math.max(2, size * .03); c.strokeStyle = K.goldLine; c.stroke();
  const abbr = clean(team?.id || '?', 4).toUpperCase();
  c.font = FONT.sans(size * (abbr.length > 3 ? .22 : .27)); c.fillStyle = K.ink; c.textAlign = 'center';
  c.fillText(abbr, cx, cy + size * .09);
  c.restore();
}
function rankHead(c, F, pkg, u, width) {
  const cx = (F.l + F.r) / 2, y = F.t + drawLogo(c, cx, F.t, width * u) + 42 * u;
  c.font = FONT.sans(24 * u); c.fillStyle = K.gold;
  drawSpaced(c, rankLabel(pkg), cx, y, 1.2 * u);
  return y;
}
const swipeY = (F, u) => F.foot - 160 * u;
// El botón dorado: qué viene si se desliza. Su línea sigue de una foto a otra.
function swipe(c, F, u, text, {first, last} = {}) {
  const cx = (F.l + F.r) / 2, y = swipeY(F, u), arrow = last ? 0 : 74 * u, max = F.r - F.l - 84 * u - arrow;
  const {size} = fitLine(c, text, max, FONT.name, (first ? 42 : 36) * u, 22 * u), h = (first ? 92 : 78) * u;
  c.font = FONT.name(size);
  const w = c.measureText(text).width + arrow + 84 * u;
  c.fillStyle = K.gold;
  if (!first) c.fillRect(0, y - 2 * u, cx - w / 2 + 4, 4 * u);
  if (!last) c.fillRect(cx + w / 2 - 4, y - 2 * u, F.w - cx - w / 2 + 4, 4 * u);
  rounded(c, cx - w / 2, y - h / 2, w, h, h / 2); c.fill();
  c.fillStyle = K.pill; c.textAlign = 'left'; c.fillText(text, cx - w / 2 + 42 * u, y + size * .35);
  if (last) return;
  const x1 = cx + w / 2 - 40 * u, a = 15 * u;
  c.strokeStyle = K.pill; c.lineWidth = 5 * u; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x1 - 52 * u, y); c.lineTo(x1, y);
  c.moveTo(x1 - a, y - a); c.lineTo(x1, y); c.lineTo(x1 - a, y + a); c.stroke();
}
// Al pie, los diez puestos: los que ya salieron con su escudo, los que faltan con su número.
function rankFooter(c, F, u, pkg, known) {
  c.font = FONT.sans(22 * u); c.fillStyle = K.muted;
  drawSpaced(c, SITE, F.l, F.foot - 12 * u, u, 'left');
  if (known > 10) return;
  for (let i = 0; i < 10; i++) {
    const x = F.r - 23 * u - i * 56 * u, y = F.foot - 20 * u;
    if (i + 1 >= known) { crest(c, pkg.teams[i], x, y, 42 * u); continue; }
    c.beginPath(); c.arc(x, y, 21 * u, 0, Math.PI * 2); c.strokeStyle = K.goldLine; c.lineWidth = 2 * u; c.stroke();
    c.font = FONT.sans(20 * u); c.fillStyle = K.gold; c.textAlign = 'center'; c.fillText(String(i + 1), x, y + 7 * u);
  }
}
// Las tarjetas del top, con el escudo en silueta: la última se corta en el borde.
function hiddenCards(c, F, u, pkg, y, h) {
  const w = 196 * u;
  for (let n = 10, x = F.l; x < F.w && n > 3; n--, x += w + 20 * u) {
    rounded(c, x, y, w, h, 26 * u); c.fillStyle = '#0E2B55'; c.fill();
    c.strokeStyle = K.goldLine; c.lineWidth = 2.5 * u; c.stroke();
    c.font = FONT.italic(76 * u); c.fillStyle = goldFill(c, y + 80 * u, 76 * u); c.textAlign = 'center'; c.fillText(String(n), x + w / 2, y + 80 * u);
    const img = pkg.teams[n - 1]?.crest, cy = y + h - 70 * u;
    if (!img) { c.font = FONT.title(76 * u); c.fillStyle = '#48678F'; c.fillText('?', x + w / 2, cy + 26 * u); continue; }
    const o = document.createElement('canvas'); o.width = img.width; o.height = img.height;
    const s = o.getContext('2d'); s.drawImage(img, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#48678F'; s.fillRect(0, 0, o.width, o.height);
    const k = Math.min(134 * u / o.width, 92 * u / o.height);
    c.drawImage(o, x + w / 2 - o.width * k / 2, cy - o.height * k / 2, o.width * k, o.height * k);
  }
}
const hookOf = pkg => pkg.gancho || {titulo: 'El top 10' + (clean(pkg.edition) ? ' de la ' + clean(pkg.edition, 60) : ''), linea: '', numero: '10'};
// El escudo de la noticia; si la noticia no es de un equipo, su número en grande.
function hookArt(c, hook, cx, cy, size) {
  if (hook.equipo) return crest(c, hook.equipo, cx, cy, size);
  const s = size * .86; c.font = FONT.italic(s); c.fillStyle = goldFill(c, cy + s * .3, s); c.textAlign = 'center'; c.fillText(hook.numero || '10', cx, cy + s * .3);
}
function prHook(c, F, pkg, u) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l, hook = hookOf(pkg);
  let y = rankHead(c, F, pkg, u, 150) + 40 * u;
  hookArt(c, hook, cx, y + 110 * u, 250 * u); y += 246 * u;
  y = drawLines(c, fitBox(c, hook.titulo, width - 20 * u, FONT.title, 108 * u, 56 * u, 244 * u, 1.1, 3), FONT.title, cx, y, 1.1, K.ink) + 22 * u;
  if (clean(hook.linea)) y = drawLines(c, fitBox(c, clean(hook.linea), width, FONT.serif, 35 * u, 26 * u, 84 * u, 1.35, 2), FONT.serif, cx, y, 1.35, K.soft) + 30 * u;
  const h = Math.min(230 * u, swipeY(F, u) - 82 * u - y);
  hiddenCards(c, F, u, pkg, swipeY(F, u) - 82 * u - h, h);
  swipe(c, F, u, 'Mira el top 10 swipeando', {first: true});
}
function prList(c, F, pkg, u) {
  let y = rankHead(c, F, pkg, u, 120) + 30 * u;
  const rowH = (swipeY(F, u) - 58 * u - y) / 7;
  [10, 9, 8, 7, 6, 5, 4].forEach((n, k) => {
    const team = pkg.teams[n - 1] || {}, top = y + k * rowH, mid = top + rowH / 2, result = clean(team.resultado, 80);
    if (k) { c.fillStyle = K.goldSoft; c.fillRect(F.l, top, F.r - F.l, 2); }
    c.font = FONT.italic(62 * u); c.fillStyle = goldFill(c, mid + 20 * u, 62 * u); c.textAlign = 'right'; c.fillText(String(n), F.l + 82 * u, mid + 20 * u);
    crest(c, team, F.l + 160 * u, mid, 100 * u);
    const mv = moveLabel(team.move), nx = F.l + 238 * u;
    c.font = FONT.sans(30 * u); const room = F.r - c.measureText(mv.text).width - 22 * u - nx;
    c.fillStyle = mv.color; c.textAlign = 'right'; c.fillText(mv.text, F.r, mid + 10 * u);
    // Los nombres largos se achican; si ni así caben, va solo el apodo.
    let [city, nick] = nameParts(team, pkg.sport), size = 38 * u;
    const measure = s => { c.font = FONT.serif(s); const a = c.measureText(city).width; c.font = FONT.name(s); return a + c.measureText(nick).width; };
    while (size > 24 * u && measure(size) > room) size -= 1;
    if (measure(size) > room) { city = ''; size = 38 * u; while (size > 22 * u && measure(size) > room) size -= 1; }
    const base = result ? mid - 6 * u : mid + size * .34;
    c.textAlign = 'left'; c.font = FONT.serif(size); c.fillStyle = K.soft; c.fillText(city, nx, base);
    const cw = c.measureText(city).width; c.font = FONT.name(size); c.fillStyle = K.ink; c.fillText(nick, nx + cw, base);
    if (result) { const r = fitLine(c, result, room, FONT.serif, 28 * u, 20 * u); c.font = FONT.serif(r.size); c.fillStyle = K.muted; c.fillText(r.text, nx, mid + 38 * u); }
  });
  swipe(c, F, u, 'Swipe para ver el 3.º');
}
// El 3, el 2 y el 1: el puesto, el escudo, el nombre, cómo se movió, su frase y su partido.
function prTop(c, F, pkg, u, rank) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l, team = pkg.teams[rank - 1] || {};
  let y = rankHead(c, F, pkg, u, 120) + 20 * u;
  c.font = FONT.italic(170 * u); c.fillStyle = goldFill(c, y + 140 * u, 170 * u); c.textAlign = 'center'; c.fillText(String(rank), cx, y + 140 * u); y += 190 * u;
  crest(c, team, cx, y + 118 * u, 250 * u); y += 262 * u;
  const mv = moveLabel(team.move), gap = 18 * u;
  c.font = FONT.sans(30 * u); const mw = c.measureText(mv.text).width;
  const n = fitLine(c, clean(team.name || team.id, 60), width - mw - gap, FONT.name, 44 * u, 26 * u);
  c.font = FONT.name(n.size); const nw = c.measureText(n.text).width, x = cx - (nw + gap + mw) / 2;
  c.textAlign = 'left'; c.fillStyle = K.ink; c.fillText(n.text, x, y + 34 * u);
  c.font = FONT.sans(30 * u); c.fillStyle = mv.color; c.fillText(mv.text, x + nw + gap, y + 32 * u); y += 84 * u;
  const facts = [[clean(team.resultado, 90), FONT.serif, K.muted], [clean(team.proximo, 90), FONT.italic, K.gold]].filter(f => f[0]);
  const text = clean(team.linea, LONG), end = swipeY(F, u) - 62 * u - facts.length * 54 * u;
  if (text) y = drawLines(c, fitBox(c, text, width - 20 * u, FONT.title, 80 * u, 44 * u, end - y - 14 * u, 1.16, 5), FONT.title, cx, y, 1.16, K.ink) + 26 * u;
  c.textAlign = 'center';
  for (const [line, font, color] of facts) { const f = fitLine(c, line, width, font, 35 * u, 24 * u); c.font = font(f.size); c.fillStyle = color; c.fillText(f.text, cx, y + 36 * u); y += 54 * u; }
  swipe(c, F, u, rank > 1 ? 'Swipe para ver el ' + (rank - 1) + '.º' : 'Falta la polémica');
}
// La polémica: el dato, uno o dos escudos con su puesto y la pregunta.
function prClosing(c, F, pkg, u) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l, p = pkg.polemica || {};
  const find = id => pkg.teams.find(t => t.id === id) || (pkg.gancho?.equipo?.id === id ? pkg.gancho.equipo : null);
  const teams = (p.equipos || []).map(e => ({team: find(e.id), label: clean(e.puesto, 12)})).filter(e => e.team).slice(0, 2);
  let y = F.t + drawLogo(c, cx, F.t, 150 * u) + 66 * u;
  if (clean(p.texto)) y = drawLines(c, fitBox(c, clean(p.texto), width - 30 * u, FONT.serif, 42 * u, 28 * u, 190 * u, 1.45, 4), FONT.serif, cx, y, 1.45, K.soft) + 36 * u;
  const end = swipeY(F, u) - 70 * u, ask = Math.min(250 * u, end - y);
  const size = teams.length ? Math.min(240 * u, end - ask - y - 160 * u) : 0;
  if (size > 90 * u) {
    teams.forEach(({team, label}, i) => {
      const x = teams.length > 1 ? cx + (i ? 1 : -1) * width * .247 : cx;
      crest(c, team, x, y + size / 2, size);
      const s = (label.length > 2 ? 60 : 104) * u; c.font = FONT.italic(s); c.fillStyle = goldFill(c, y + size + 104 * u, s); c.textAlign = 'center'; c.fillText(label, x, y + size + 104 * u);
    });
    y += size + 156 * u;
  }
  const f = fitBox(c, clean(pkg.pregunta || '¿A quién moverías?', LONG), width - 10 * u, FONT.title, 104 * u, 52 * u, Math.max(ask, end - y), 1.14, 4);
  drawLines(c, f, FONT.title, cx, y + Math.max(0, (end - y - f.lines.length * f.size * 1.14) / 2), 1.14, K.ink);
  swipe(c, F, u, 'Dinos a quién moverías', {last: true});
}
// La portada de la web y de X (16:9): la noticia, sin decir el podio.
function prCover(c, F, pkg) {
  const l = 110, hook = hookOf(pkg);
  let y = 96 + drawLogo(c, l + 100, 96, 200) + 66;
  c.font = FONT.sans(28); c.fillStyle = K.gold; drawSpaced(c, rankLabel(pkg), l, y, 1.2, 'left'); y += 38;
  y = drawLines(c, fitBox(c, hook.titulo, 800, FONT.title, 124, 60, 330, 1.1, 3), FONT.title, l, y, 1.1, K.ink, 'left') + 24;
  const line = fitLine(c, clean(hook.portada) || 'Mira los diez, uno por uno', 800, FONT.italic, 44, 30);
  c.font = FONT.italic(line.size); c.fillStyle = K.gold; c.textAlign = 'left'; c.fillText(line.text, l, y + 44);
  hookArt(c, hook, 1230, 420, 440);
  c.fillStyle = K.goldSoft; c.fillRect(l, 780, F.w - 2 * l, 2);
  c.font = FONT.sans(26); c.fillStyle = K.muted; drawSpaced(c, SITE, l, 838, 1, 'left');
}

/* ---------- composición ---------- */
// Las ideas que salen en fotos: sin las vacías (un admin puede vaciar la 2.ª y dejar
// la 3.ª) y hasta 6; con portada y cierre, 8 fotos (Instagram y TikTok aceptan 10).
const ideas = pkg => (pkg.puntos || []).filter(p => clean(p)).slice(0, 6);
function plan(pkg) {
  if (pkg.kind === 'partido') return window.CamRedaccionPartido.plan(pkg);
  if (pkg.kind === 'top_jugadores') return window.CamTopJugadores.plan(pkg);
  if (pkg.kind === 'power_rankings') return ['hook', 'list', 'top:3', 'top:2', 'top:1', 'closing'];
  return ['cover', ...ideas(pkg).map((_, i) => 'point:' + i), 'closing'];
}
function canvasFor(F) {
  const canvas = document.createElement('canvas');
  canvas.width = F.w; canvas.height = F.h;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Este navegador no deja dibujar las fotos. Prueba con otro.');
  return {canvas, c};
}
// art: {escena: datos}, {foto: imagen} o nada (el título solo).
function slide(pkg, kind, format, index, total, art) {
  const F = FORMATS[format];
  if (pkg.kind !== 'power_rankings') {
    const P = window.CamRedaccionPortadas, list = ideas(pkg), n = Number(kind.slice(6));
    if (kind === 'cover') return P.portada(F, pkg, art || {}, index, total);
    return kind === 'closing' ? P.cierre(F, pkg, art || {}, index, total) : P.idea(F, pkg, art || {}, list[n], index, total);
  }
  const {canvas, c} = canvasFor(F), u = (F.r - F.l) / 912;
  // Power Rankings: todas las fotos en el azul de las publicaciones nuevas (17 dic).
  navyBackground(c, F.w, F.h);
  const rank = Number(kind.slice(4));
  if (kind === 'hook') prHook(c, F, pkg, u);
  else if (kind === 'list') prList(c, F, pkg, u);
  else if (kind.startsWith('top:')) prTop(c, F, pkg, u, rank);
  else prClosing(c, F, pkg, u);
  rankFooter(c, F, u, pkg, kind === 'hook' ? 11 : kind === 'list' ? 4 : kind === 'closing' ? 1 : rank);
  return canvas;
}
function carousel(pkg, format = 'post', art = null) {
  if (pkg.kind === 'partido') return window.CamRedaccionPartido.carousel(pkg, format);
  if (pkg.kind === 'top_jugadores') return window.CamTopJugadores.carousel(pkg, format);
  const kinds = plan(pkg);
  return kinds.map((k, i) => slide(pkg, k, format, i + 1, kinds.length, art));
}
// La foto 16:9 de la nota en la web, que ya pone el titular al lado.
function cover(pkg, art = null) {
  if (pkg.kind === 'partido') return window.CamRedaccionPartido.cover(pkg);
  if (pkg.kind === 'top_jugadores') return window.CamTopJugadores.cover(pkg);
  if (pkg.kind !== 'power_rankings') return window.CamRedaccionPortadas.nota(pkg, art || {});
  const F = FORMATS.web, {canvas, c} = canvasFor(F);
  navyBackground(c, F.w, F.h);
  prCover(c, F, pkg);
  return canvas;
}
// Lo que se ve al compartir el enlace de la nota y en la publicación de X: con el logo y el
// título. El ranking ya los lleva en su portada; del partido va el resultado.
const share = (pkg, art = null) => pkg.kind === 'partido' ? window.CamRedaccionPartido.resultCover(pkg)
  : pkg.kind === 'top_jugadores' ? window.CamTopJugadores.share(pkg) : window.CamRedaccionPortadas.compartir(pkg, art || {});

window.CamRedaccionSlides = Object.freeze({prepare, plan, carousel, cover, share, slide, FORMATS, _fitWrap: fitWrap, _test: {loadCrest, sharperCrest},
  // Para las notas del partido (cam-redaccion-partido.js, 21 dic): las mismas letras y medidas.
  kit: {wrap, fitWrap, fitLine, drawSpaced, spacedWidth, rounded, seeded, canvasFor, drawLogo, FONT, FORMATS, SITE}});
})();
