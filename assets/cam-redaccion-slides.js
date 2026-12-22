/* CAM SPORTS · Redacción: las fotos de cada publicación (9 dic 2026).
 *
 * Plantillas fijas con la identidad de CAM Sports —azul noche, montañas en la
 * niebla, crema y dorado, Playfair Display y Libre Baskerville— para que todo lo
 * que sale en redes se vea igual de tranquilo y reconocible. Claude solo escribe
 * las palabras; aquí se dibujan las fotos en el teléfono del administrador.
 *
 *  · Carrusel de Instagram 4:5 (1080×1350) y de TikTok 9:16 (1080×1920, dentro
 *    de las zonas que TikTok no tapa).
 *  · Portada 16:9 (1600×900) para la nota de la web y para X.
 *
 * Power Rankings (5, 17 dic, como las publicaciones de los admins): la lista del 10
 * al 4 · el 3 · el 2 · el 1 (cada uno con su explicación) · cierre «¿Los quieres
 * conocer de lleno?». Fondo liso azul noche, el de las publicaciones nuevas.
 * Noticia / Opinión (4–8): portada · una idea clave por foto (de 2 a 6) · cierre.
 * Fondo de la portada y del cierre (12 dic): la foto del administrador o la
 * ilustración al óleo de la Redacción ({wide: 16:9, tall: 9:16}), con un velo
 * azul noche para que el texto se lea; el resto, el paisaje de siempre.
 * Notas del partido (21 dic): las dibuja cam-redaccion-partido.js con las piezas de `kit`.
 * Sin colores de equipos ni verdes/rojos (regla del 3 dic): las subidas en dorado,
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

/* ---------- fondo: el mismo paisaje de las fichas de compartir ---------- */
function paintBackground(c, w, h, horizon, scale, seed = 20261209) {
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
  await Promise.all([prepareFonts(), prepareLogo(), pkg?.kind === 'partido' ? window.CamRedaccionPartido.prepare() : null]);
  if (pkg?.kind === 'power_rankings') {
    await Promise.all((pkg.teams || []).map(async t => { t.crest = await loadCrest(t.logo); }));
  }
}

/* ---------- piezas ---------- */
function drawLogo(c, cx, y, width) {
  if (!logo) return 0;
  const h = width * logo.naturalHeight / logo.naturalWidth;
  c.drawImage(logo, cx - width / 2, y, width, h);
  return h;
}
function kicker(c, text, cx, y, u) {
  c.font = FONT.sans(22 * u); c.fillStyle = K.gold;
  drawSpaced(c, text.toUpperCase(), cx, y, 5 * u);
}
function pill(c, text, cx, y, u, size = 24) {
  c.font = FONT.sans(size * u);
  const gap = size * .22 * u, w = spacedWidth(c, text, gap) + 56 * u, h = size * 2 * u;
  rounded(c, cx - w / 2, y, w, h, h / 2);
  c.fillStyle = K.gold; c.fill();
  c.fillStyle = K.pill; drawSpaced(c, text, cx, y + h / 2 + size * .36 * u, gap);
  return h;
}
function crest(c, team, cx, cy, size) {
  if (team?.crest) {
    const img = team.crest, ratio = img.naturalWidth / img.naturalHeight;
    const w = ratio >= 1 ? size : size * ratio, h = ratio >= 1 ? size / ratio : size;
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    c.restore();
    return;
  }
  c.save();
  c.beginPath(); c.arc(cx, cy, size * .46, 0, Math.PI * 2);
  c.fillStyle = 'rgba(6,18,31,.55)'; c.fill();
  c.lineWidth = Math.max(2, size * .03); c.strokeStyle = K.goldLine; c.stroke();
  const abbr = clean(team?.id || '?', 4).toUpperCase();
  c.font = FONT.sans(size * (abbr.length > 3 ? .22 : .27)); c.fillStyle = K.ink; c.textAlign = 'center';
  c.fillText(abbr, cx, cy + size * .09);
  c.restore();
}
function footer(c, F, index, total, u) {
  const width = F.r - F.l;
  c.fillStyle = K.goldSoft; c.fillRect(F.l, F.foot - 42 * u, width, 2);
  c.font = FONT.sans(22 * u); c.fillStyle = K.muted;
  drawSpaced(c, SITE, F.l, F.foot, 2.4 * u, 'left');
  if (total > 1) { c.fillStyle = K.gold; drawSpaced(c, index + ' / ' + total, F.r, F.foot, 2.4 * u, 'right'); }
}
function header(c, F, label, u) {
  const cx = (F.l + F.r) / 2;
  const h = drawLogo(c, cx, F.t, 150 * u);
  kicker(c, label, cx, F.t + h + 44 * u, u);
  return F.t + h + 70 * u;
}
function coverPhoto(c, img, x, y, w, h, fx = 50, fy = 50) {
  const ir = img.width / img.height, r = w / h;
  let sw = img.width, sh = img.height, sx = 0, sy = 0;
  if (ir > r) { sw = img.height * r; sx = (img.width - sw) * fx / 100; } else { sh = img.width / r; sy = (img.height - sh) * fy / 100; }
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// Foto propia (una imagen), ilustración ({wide, tall}) o icono ({icon, bg}).
function pickArt(art, shape) {
  if (!art) return null;
  if (art.icon) return art;
  if (art.wide || art.tall) return art[shape] || art.wide || art.tall || null;
  return art;
}
const isIcon = art => Boolean(art && art.icon);
// Icono dorado sobre su azul marino, como los de las publicaciones de CAM Sports.
function iconFill(c, art, w, h) { c.fillStyle = art.bg || '#021B43'; c.fillRect(0, 0, w, h); }
function drawIcon(c, art, cx, cy, size) {
  const img = art.icon, side = Math.min(img.width, img.height);
  c.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, cx - size / 2, cy - size / 2, size, size);
}
function veil(c, w, h, strength = 1) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(9,27,44,' + (.72 * strength) + ')');
  g.addColorStop(.38, 'rgba(9,27,44,' + (.5 * strength) + ')');
  g.addColorStop(.7, 'rgba(9,27,44,' + (.62 * strength) + ')');
  g.addColorStop(1, 'rgba(9,27,44,' + Math.min(.96, .9 * strength) + ')');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}

/* ---------- Power Rankings ---------- */
const sportLabel = pkg => pkg.sport === 'champions' ? 'Champions League' : 'NFL';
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
// El tamaño más grande con el que el texto cabe en el alto que hay.
function fitBox(c, text, width, font, max, min, height, lh) {
  for (let s = max; s >= min * .7; s -= 1) {
    c.font = font(s);
    const lines = wrap(c, text, width);
    if (lines.length * s * lh <= height && lines.every(l => c.measureText(l).width <= width)) return {size: s, lines, ok: s >= min};
  }
  const f = fitWrap(c, text, width, font, min * .7, min * .7, Math.max(1, Math.floor(height / (min * .7 * lh))));
  return {...f, ok: false};
}
function prList(c, F, pkg, u) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l, teams = pkg.teams || [];
  let y = F.t;
  y += drawLogo(c, cx, y, 130 * u) + 40 * u;
  kicker(c, 'Power Rankings · ' + sportLabel(pkg), cx, y + 22 * u, u); y += 56 * u;
  const t = fitLine(c, clean(pkg.edition || 'Esta semana', 60), width, FONT.title, 96 * u, 56 * u);
  c.font = FONT.title(t.size); c.fillStyle = goldFill(c, y + t.size * .82, t.size); c.textAlign = 'center';
  c.fillText(t.text, cx, y + t.size * .82); y += t.size + 30 * u;
  const order = [9, 8, 7, 6, 5, 4, 3], bottom = F.b - 70 * u, rowH = (bottom - y) / order.length;
  order.forEach((idx, k) => {
    const team = teams[idx] || {}, top = y + k * rowH, mid = top + rowH / 2;
    if (k) { c.fillStyle = K.goldSoft; c.fillRect(F.l + 8 * u, top, width - 16 * u, 2); }
    c.font = FONT.italic(58 * u); c.fillStyle = goldFill(c, mid + 20 * u, 58 * u); c.textAlign = 'right';
    c.fillText(String(idx + 1), F.l + 78 * u, mid + 20 * u);
    const cs = Math.min(rowH * .68, 86 * u);
    crest(c, team, F.l + 102 * u + cs / 2, mid, cs);
    const nx = F.l + 122 * u + cs;
    const mv = moveLabel(team.move);
    c.font = FONT.sans(26 * u);
    const mw = c.measureText(mv.text).width;
    c.fillStyle = mv.color; c.textAlign = 'right'; c.fillText(mv.text, F.r, mid + 9 * u);
    const room = F.r - mw - 22 * u - nx;
    let [city, nick] = nameParts(team, pkg.sport), size = 40 * u;
    const measure = s => { c.font = FONT.serif(s); const a = c.measureText(city).width; c.font = FONT.name(s); return a + c.measureText(nick).width; };
    while (size > 24 * u && measure(size) > room) size -= 1;
    if (measure(size) > room) { city = ''; size = 40 * u; while (size > 22 * u && measure(size) > room) size -= 1; }
    c.textAlign = 'left';
    c.font = FONT.serif(size); c.fillStyle = K.soft; c.fillText(city, nx, mid + size * .34);
    const cw = c.measureText(city).width;
    const n = fitLine(c, nick, room - cw, FONT.name, size, size * .6);
    c.font = FONT.name(n.size); c.fillStyle = K.ink; c.fillText(n.text, nx + cw, mid + size * .34);
  });
  c.font = FONT.sans(21 * u); c.fillStyle = K.muted;
  drawSpaced(c, 'DESLIZA PARA EL TOP 3', cx, F.b - 8 * u, 4 * u);
}
// El 3, el 2 y el 1: el puesto, el escudo, el nombre, cómo se movió y su explicación.
function prTop(c, F, pkg, u, rank) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l, team = (pkg.teams || [])[rank - 1] || {};
  const top = header(c, F, 'Power Rankings · ' + sportLabel(pkg), u);
  const text = clean(team.texto || team.frase, LONG);
  const avail = F.b - 20 * u - top;
  let crestS = 0, fit = {size: 0, lines: []}, fixed = 0;
  // El número va solo en su renglón: los números de Playfair bajan de la línea.
  for (const s of [280, 240, 200, 160, 120]) {
    crestS = s * u;
    fixed = 168 * u + crestS + 34 * u + 60 * u + 58 * u + (text ? 40 * u : 0);
    if (!text) break;
    fit = fitBox(c, text, width - 16 * u, FONT.serif, 42 * u, 25 * u, avail - fixed, 1.45);
    if (fit.ok) break;
  }
  const textH = fit.lines.length * fit.size * 1.45;
  let y = top + Math.max(8 * u, (avail - fixed - textH) / 2);
  c.font = FONT.italic(140 * u); c.fillStyle = goldFill(c, y + 108 * u, 140 * u); c.textAlign = 'center';
  c.fillText(String(rank), cx, y + 108 * u); y += 168 * u;
  crest(c, team, cx, y + crestS / 2, crestS); y += crestS + 34 * u;
  const n = fitLine(c, clean(team.name || team.id, 60), width, FONT.name, 56 * u, 32 * u);
  c.font = FONT.name(n.size); c.fillStyle = K.ink; c.textAlign = 'center';
  c.fillText(n.text, cx, y + n.size * .8); y += 60 * u;
  const mv = moveLabel(team.move);
  c.font = FONT.sans(30 * u); c.fillStyle = mv.color; c.fillText(mv.text, cx, y + 30 * u); y += 58 * u;
  if (!text) return;
  c.fillStyle = K.goldLine; c.fillRect(cx - 40 * u, y + 10 * u, 80 * u, 2); y += 40 * u;
  c.font = FONT.serif(fit.size); c.fillStyle = K.soft;
  const short = fit.lines.length <= 2, x = short ? cx : F.l + 8 * u;
  c.textAlign = short ? 'center' : 'left';
  fit.lines.forEach((l, i) => c.fillText(l, x, y + fit.size * (1 + i * 1.45)));
}
function closing(c, F, pkg, u, line2, art) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l;
  let y = F.t + 40 * u;
  if (isIcon(art)) { drawIcon(c, art, cx, y + 230 * u, 460 * u); y += 520 * u; }
  else y += drawLogo(c, cx, y, 300 * u) + 110 * u;
  const q = fitWrap(c, clean(pkg.pregunta || '¿Tú qué opinas?', LONG), width - 40 * u, FONT.title, 92 * u, 54 * u, 4);
  c.font = FONT.title(q.size); c.fillStyle = K.ink; c.textAlign = 'center';
  q.lines.forEach((l, i) => c.fillText(l, cx, y + q.size * (.85 + i * 1.18)));
  y += q.lines.length * q.size * 1.18 + 50 * u;
  c.font = FONT.italic(38 * u); c.fillStyle = K.soft;
  wrap(c, line2, width - 60 * u).forEach((l, i) => c.fillText(l, cx, y + 38 * u * (1 + i * 1.3)));
  y += 140 * u;
  pill(c, SITE.toUpperCase(), cx, y, u, 26);
}

/* ---------- Noticia / Opinión ---------- */
// Portada con icono: logo pequeño, el icono grande y el titular debajo.
function iconCover(c, F, pkg, u, art) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l;
  const label = clean(pkg.kicker || (pkg.kind === 'opinion' ? 'Opinión' : 'Noticia'), 40);
  const logoH = drawLogo(c, cx, F.t, 150 * u);
  const t = fitWrap(c, clean(pkg.title, LONG), width, FONT.title, 76 * u, 46 * u, 3);
  const by = pkg.kind === 'opinion' && pkg.author ? 'Por ' + clean(pkg.author, 60) : '';
  const blockH = 60 * u + t.lines.length * t.size * 1.14 + (by ? 60 * u : 0);
  let y = F.b - 20 * u - blockH;
  const top = F.t + logoH + 30 * u, room = y - 30 * u - top;
  const size = Math.min(width, room);
  drawIcon(c, art, cx, top + room / 2, size);
  kicker(c, label, cx, y + 22 * u, u); y += 60 * u;
  c.font = FONT.title(t.size); c.fillStyle = K.ink; c.textAlign = 'center';
  t.lines.forEach((l, i) => c.fillText(l, cx, y + t.size * (.85 + i * 1.14)));
  y += t.lines.length * t.size * 1.14 + 20 * u;
  if (by) { c.font = FONT.italic(30 * u); c.fillStyle = K.soft; c.fillText(by, cx, y + 30 * u); }
}
function newsCover(c, F, pkg, u, photo) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l;
  const label = clean(pkg.kicker || (pkg.kind === 'opinion' ? 'Opinión' : 'Noticia'), 40);
  if (isIcon(photo)) return iconCover(c, F, pkg, u, photo);
  if (photo) {
    coverPhoto(c, photo, 0, 0, F.w, F.h, pkg.image_focus_x ?? 50, pkg.image_focus_y ?? 40);
    const shade = c.createLinearGradient(0, F.h * .28, 0, F.h);
    shade.addColorStop(0, 'rgba(9,27,44,0)'); shade.addColorStop(.45, 'rgba(9,27,44,.78)'); shade.addColorStop(1, 'rgba(9,27,44,.96)');
    c.fillStyle = shade; c.fillRect(0, 0, F.w, F.h);
    const top = c.createLinearGradient(0, 0, 0, F.t + 220 * u);
    top.addColorStop(0, 'rgba(9,27,44,.7)'); top.addColorStop(1, 'rgba(9,27,44,0)');
    c.fillStyle = top; c.fillRect(0, 0, F.w, F.t + 220 * u);
    drawLogo(c, cx, F.t, 170 * u);
    const t = fitWrap(c, clean(pkg.title, LONG), width, FONT.title, 84 * u, 50 * u, 4);
    const by = pkg.kind === 'opinion' && pkg.author ? 'Por ' + clean(pkg.author, 60) : '';
    const blockH = 60 * u + t.lines.length * t.size * 1.14 + (by ? 70 * u : 0);
    let y = F.b - 30 * u - blockH;
    kicker(c, label, cx, y + 22 * u, u); y += 60 * u;
    c.font = FONT.title(t.size); c.fillStyle = K.ink; c.textAlign = 'center';
    t.lines.forEach((l, i) => c.fillText(l, cx, y + t.size * (.85 + i * 1.14)));
    y += t.lines.length * t.size * 1.14 + 30 * u;
    if (by) { c.font = FONT.italic(32 * u); c.fillStyle = K.soft; c.fillText(by, cx, y + 30 * u); }
    return;
  }
  let y = F.t + 10 * u;
  y += drawLogo(c, cx, y, 230 * u) + 90 * u;
  y += pill(c, label.toUpperCase(), cx, y, u) + 70 * u;
  const t = fitWrap(c, clean(pkg.title, LONG), width, FONT.title, 96 * u, 56 * u, 5);
  c.font = FONT.title(t.size); c.fillStyle = K.ink; c.textAlign = 'center';
  t.lines.forEach((l, i) => c.fillText(l, cx, y + t.size * (.85 + i * 1.14)));
  y += t.lines.length * t.size * 1.14 + 40 * u;
  if (pkg.summary) {
    const s = fitWrap(c, clean(pkg.summary, LONG), width - 60 * u, FONT.italic, 36 * u, 28 * u, 4);
    c.font = FONT.italic(s.size); c.fillStyle = K.soft;
    s.lines.forEach((l, i) => c.fillText(l, cx, y + s.size * (1 + i * 1.32)));
  }
  if (pkg.kind === 'opinion' && pkg.author) {
    c.font = FONT.sans(22 * u); c.fillStyle = K.gold;
    drawSpaced(c, ('Por ' + clean(pkg.author, 60)).toUpperCase(), cx, F.b - 6 * u, 4 * u);
  }
}
function newsPoint(c, F, pkg, u, i, total) {
  const cx = (F.l + F.r) / 2, width = F.r - F.l;
  const label = clean(pkg.kicker || (pkg.kind === 'opinion' ? 'Opinión' : 'Noticia'), 40);
  const y0 = header(c, F, label, u);
  const text = clean(ideas(pkg)[i], LONG);
  const p = fitWrap(c, text, width - 50 * u, FONT.title, 72 * u, 42 * u, 7);
  const lineH = p.size * 1.22, blockH = 120 * u + p.lines.length * lineH;
  let y = y0 + Math.max(20 * u, (F.b - 60 * u - y0 - blockH) / 2);
  const mark = pkg.kind === 'opinion' ? '“' : String(i + 1), ms = (pkg.kind === 'opinion' ? 150 : 84) * u;
  c.font = FONT.italic(ms); c.fillStyle = goldFill(c, y + 66 * u, ms); c.textAlign = 'center';
  c.fillText(mark, cx, y + (pkg.kind === 'opinion' ? 118 : 70) * u);
  c.fillStyle = K.goldLine; c.fillRect(cx - 40 * u, y + 88 * u, 80 * u, 2);
  y += 120 * u;
  c.font = FONT.title(p.size); c.fillStyle = K.ink; c.textAlign = 'center';
  p.lines.forEach((l, k) => c.fillText(l, cx, y + p.size * .9 + k * lineH));
}

/* ---------- composición ---------- */
// Las ideas que salen en fotos: sin las vacías (un admin puede vaciar la 2.ª y dejar
// la 3.ª) y hasta 6; con portada y cierre, 8 fotos (Instagram y TikTok aceptan 10).
const ideas = pkg => (pkg.puntos || []).filter(p => clean(p)).slice(0, 6);
function plan(pkg) {
  if (pkg.kind === 'partido') return window.CamRedaccionPartido.plan(pkg);
  if (pkg.kind === 'power_rankings') return ['list', 'top:3', 'top:2', 'top:1', 'closing'];
  return ['cover', ...ideas(pkg).map((_, i) => 'point:' + i), 'closing'];
}
function canvasFor(F) {
  const canvas = document.createElement('canvas');
  canvas.width = F.w; canvas.height = F.h;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Este navegador no deja dibujar las fotos. Prueba con otro.');
  return {canvas, c};
}
function slide(pkg, kind, format, index, total, photo) {
  const F = FORMATS[format];
  const {canvas, c} = canvasFor(F);
  const u = (F.r - F.l) / 912;
  // Power Rankings (17 dic): todas las fotos en el azul de las publicaciones nuevas,
  // sin icono ni foto de fondo; el cierre lleva el logo.
  if (pkg.kind === 'power_rankings') {
    navyBackground(c, F.w, F.h);
    if (kind === 'list') prList(c, F, pkg, u);
    else if (kind.startsWith('top:')) prTop(c, F, pkg, u, Number(kind.slice(4)));
    else closing(c, F, pkg, u, 'Conócelos y súmate a la conversación en', null);
    footer(c, F, index, total, u);
    return canvas;
  }
  const art = pickArt(photo, 'tall');
  const onArt = art && (kind === 'cover' || kind === 'closing');
  if (onArt && isIcon(art)) iconFill(c, art, F.w, F.h);
  else if (onArt && kind !== 'cover') {
    coverPhoto(c, art, 0, 0, F.w, F.h, pkg.image_focus_x ?? 50, pkg.image_focus_y ?? 45);
    veil(c, F.w, F.h, kind === 'closing' ? 1.15 : 1);
  } else if (!onArt) paintBackground(c, F.w, F.h, F.foot - 120 * u, u * (F.w / 1080) * 1.1, 20261209 + index);
  if (kind === 'cover') newsCover(c, F, pkg, u, art);
  else if (kind.startsWith('point:')) newsPoint(c, F, pkg, u, Number(kind.slice(6)), total);
  else closing(c, F, pkg, u, 'Lee la nota completa en CAM Sports', onArt ? art : null);
  footer(c, F, index, total, u);
  return canvas;
}
function carousel(pkg, format = 'post', photo = null) {
  if (pkg.kind === 'partido') return window.CamRedaccionPartido.carousel(pkg, format);
  const kinds = plan(pkg);
  return kinds.map((k, i) => slide(pkg, k, format, i + 1, kinds.length, photo));
}
// Portada 16:9 de la nota (y de X). Con foto propia, la foto limpia: la web ya
// pone el titular encima.
function cover(pkg, photo = null) {
  if (pkg.kind === 'partido') return window.CamRedaccionPartido.cover(pkg);
  const F = FORMATS.web;
  const {canvas, c} = canvasFor(F);
  let art = pickArt(photo, 'wide');
  // Noticia u opinión con icono: el icono sobre su azul, como en las publicaciones.
  if (isIcon(art) && pkg.kind !== 'power_rankings') { iconFill(c, art, F.w, F.h); drawIcon(c, art, F.w / 2, F.h / 2, 780); return canvas; }
  if (isIcon(art)) art = null;
  if (art && pkg.kind !== 'power_rankings') { coverPhoto(c, art, 0, 0, F.w, F.h, pkg.image_focus_x ?? 50, pkg.image_focus_y ?? 40); return canvas; }
  if (pkg.kind === 'power_rankings') navyBackground(c, F.w, F.h);
  else if (art) { coverPhoto(c, art, 0, 0, F.w, F.h, 50, 50); veil(c, F.w, F.h, 1); }
  else paintBackground(c, F.w, F.h, 700, 1.05);
  const left = 110, colW = pkg.kind === 'power_rankings' ? 720 : 1380, cx = pkg.kind === 'power_rankings' ? left + colW / 2 : F.w / 2;
  let y = 150;
  y += drawLogo(c, cx, y - 40, 230) + 10;
  const label = pkg.kind === 'power_rankings' ? 'POWER RANKINGS · ' + sportLabel(pkg).toUpperCase() : clean(pkg.kicker || (pkg.kind === 'opinion' ? 'Opinión' : 'Noticia'), 40).toUpperCase();
  y += pill(c, label, cx, y + 10, 1, 22) + 60;
  const text = pkg.kind === 'power_rankings' ? clean(pkg.edition || 'Esta semana', 60) : clean(pkg.title, LONG);
  const t = fitWrap(c, text, colW, FONT.title, pkg.kind === 'power_rankings' ? 110 : 78, 48, pkg.kind === 'power_rankings' ? 2 : 3);
  c.font = FONT.title(t.size); c.fillStyle = K.ink; c.textAlign = 'center';
  t.lines.forEach((l, i) => c.fillText(l, cx, y + t.size * (.85 + i * 1.14)));
  y += t.lines.length * t.size * 1.14 + 24;
  if (pkg.kind === 'power_rankings') {
    c.font = FONT.italic(34); c.fillStyle = K.soft; c.fillText('Los diez mejores, según CAM Sports', cx, y + 28);
    const teams = pkg.teams || [], base = 1190;
    [[1, base - 230, 170, 470], [0, base, 230, 430], [2, base + 230, 170, 470]].forEach(([i, x, size, cy]) => {
      if (!teams[i]) return;
      crest(c, teams[i], x, cy - size / 2 + 20, size);
      c.font = FONT.italic(i ? 58 : 74); c.fillStyle = goldFill(c, cy + 120, 74); c.textAlign = 'center';
      c.fillText(String(i + 1), x, cy + 116);
    });
  } else if (pkg.kind === 'opinion' && pkg.author) {
    c.font = FONT.sans(22); c.fillStyle = K.gold; drawSpaced(c, ('Por ' + clean(pkg.author, 60)).toUpperCase(), cx, y + 30, 4);
  }
  c.fillStyle = K.goldSoft; c.fillRect(F.w / 2 - 160, 822, 320, 2);
  c.font = FONT.sans(20); c.fillStyle = K.muted; drawSpaced(c, SITE, F.w / 2, 858, 2.4);
  return canvas;
}

window.CamRedaccionSlides = Object.freeze({prepare, plan, carousel, cover, slide, FORMATS, _fitWrap: fitWrap, _test: {loadCrest, sharperCrest},
  // Para las notas del partido (cam-redaccion-partido.js, 21 dic): las mismas letras y medidas.
  kit: {wrap, fitWrap, fitLine, drawSpaced, spacedWidth, rounded, seeded, canvasFor, drawLogo, FONT, FORMATS, SITE}});
})();
