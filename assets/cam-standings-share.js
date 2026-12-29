/* CAM SPORTS · Compartir clasificaciones y la semana de una party (3 dic 2026).
 *
 * Fichas con el estilo de las publicaciones de @cam_sports_club: azul noche con
 * montañas en la niebla, logo crema, título en Playfair, píldora dorada, tabla
 * con borde dorado y cifras doradas en cursiva.
 *
 *  · Quiniela NFL / Fútbol → «Clasificación de CAM Sports» (Top 10 del periodo)
 *    o «Mi puesto» (puesto, puntos, récord y quién va alrededor).
 *  · Party de quiniela → «La semana» (partidos × miembros, como la de los admins)
 *    o «Clasificación» de la party.
 *
 * Nada se guarda ni se publica solo: la imagen se genera en el teléfono y la
 * persona la comparte con el menú del teléfono o la descarga. En una party, la
 * elección de un amigo solo llega cuando su partido ya empezó (regla del
 * servidor, cam_party_week_board); antes sale un candado.
 * Se carga a petición desde cam-quiniela-standings.js y cam-parties.js. */
(() => {
'use strict';
if (window.CamStandingsShare) return;

const SITE = 'https://camsports.github.io/';
const HERE = new URL('.', document.currentScript?.src || new URL('assets/', location.href));
const LOGO_URL = new URL('cam-sports-logo-completo.webp?v=20261024-lossless-1', HERE).href;

/* ---------- utilidades ---------- */
const make = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const clean = (v, max = 120) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
const fmt = v => num(v).toLocaleString('es');
const handle = v => clean(v, 60).replace(/^@+/, '') || 'aficionado';
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function monthLabel(value) {
  const m = String(value || '').match(/^(\d{4})-(\d{2})$/);
  return m ? MONTHS[Number(m[2]) - 1] + ' ' + m[1] : '';
}
const COMPETITIONS = {nfl: 'NFL', laliga: 'LaLiga', premier: 'Premier League', ligamx: 'Liga MX', champions: 'Champions League'};
const NFL_ROUNDS = {19: 'Playoffs · Wild Card', 20: 'Playoffs · Divisional', 21: 'Playoffs · Conferencias', 22: 'Super Bowl'};
const torontoDay = value => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Toronto', month: 'numeric', day: 'numeric'}).formatToParts(new Date(value));
    const get = t => Number(parts.find(p => p.type === t)?.value);
    return {month: get('month') - 1, day: get('day')};
  } catch { const d = new Date(value); return {month: d.getMonth(), day: d.getDate()}; }
};
function roundLabel(board, round, games) {
  if (board === 'nfl') return NFL_ROUNDS[round] || 'Jornada ' + round;
  const list = (games || []).map(g => g.kickoff).filter(Boolean).sort();
  if (!list.length) return 'Jornada';
  const a = torontoDay(list[0]), b = torontoDay(list[list.length - 1]);
  const text = d => d.day + ' ' + MONTHS_SHORT[d.month];
  if (a.month === b.month && a.day === b.day) return 'Jornada · ' + text(a);
  return 'Jornada · ' + (a.month === b.month ? a.day : text(a)) + '–' + text(b);
}
const nflTeams = () => { try { return typeof NFL_TEAMS !== 'undefined' && Array.isArray(NFL_TEAMS) ? NFL_TEAMS : []; } catch { return []; } };

/* ---------- formatos (mismas zonas seguras que las fichas de Takes) ---------- */
const FORMATS = [
  ['story', 'Historia', 'Instagram · 9:16'],
  ['tiktok', 'TikTok', 'Vertical · 9:16'],
  ['post', 'Publicación', 'Feed de Instagram · 4:5'],
  ['card', 'X', 'Horizontal · 16:9'],
  ['photo', 'Foto', 'Se guarda en tu carrete · 3:4']
];
const FILE = {story: 'historia', tiktok: 'tiktok', post: 'publicacion', card: 'x', photo: 'foto'};
// l/r/t: caja del contenido; link: línea base del enlace. Instagram tapa ~250 px
// arriba y abajo en las historias; TikTok, sus pestañas (240), el texto (660) y
// la columna de botones (180 a la derecha). El azul llega a todos los bordes.
const SIZES = {
  story: {w: 1080, h: 1920, l: 96, r: 984, t: 282, link: 1640, cols: 4},
  tiktok: {w: 1080, h: 1920, l: 180, r: 900, t: 262, link: 1254, cols: 3},
  post: {w: 1080, h: 1350, l: 84, r: 996, t: 66, link: 1306, cols: 4},
  photo: {w: 1080, h: 1440, l: 96, r: 984, t: 104, link: 1378, cols: 4},
  card: {w: 1200, h: 675, l: 54, r: 1146, t: 40, link: 640, cols: 4, landscape: true}
};
const sizeOf = v => SIZES[v] ? v : 'story';
const defaultSize = () => { try { return matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)').matches ? 'story' : 'card'; } catch { return 'card'; } };
const photoTarget = () => { try { const ua = navigator.userAgent || ''; if (/iP(?:hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'; if (/Android/i.test(ua)) return 'android'; } catch {} return 'desktop'; };
const PHOTO_COPY = {
  ios: {button: 'Guardar en Fotos', hint: 'Pulsa «Guardar en Fotos» y, en el menú, toca «Guardar imagen»: la foto queda en tu carrete.', done: 'Si tocaste «Guardar imagen», la foto ya está en tu carrete.'},
  android: {button: 'Guardar en la galería', hint: 'Pulsa «Guardar en la galería»: la foto se descarga y aparece en tu galería, en Descargas.', done: 'Foto guardada: la verás en tu galería, en Descargas.'},
  desktop: {button: 'Descargar foto', hint: 'Pulsa «Descargar foto»: se guarda como JPG en tu carpeta de descargas.', done: 'Foto descargada.'}
};

/* ---------- colores y letras ---------- */
const K = {
  ink: '#F3EBDD', soft: 'rgba(243,235,221,.78)', muted: '#A9B9C6', faint: 'rgba(243,235,221,.09)',
  gold: '#DDB66E', goldLine: 'rgba(221,182,110,.85)', goldSoft: 'rgba(221,182,110,.32)', navy: '#0B2233',
  panel: 'rgba(6,18,31,.5)', mine: 'rgba(221,182,110,.15)'
};
const FONT = {
  title: s => '600 ' + s + 'px "Playfair Display", Georgia, serif',
  italic: s => 'italic 600 ' + s + 'px "Playfair Display", Georgia, serif',
  serif: s => '400 ' + s + 'px "Libre Baskerville", Georgia, serif',
  name: s => '700 ' + s + 'px "Libre Baskerville", Georgia, serif',
  sans: s => '700 ' + s + 'px Arial, "Helvetica Neue", Helvetica, sans-serif',
  sansItalic: s => 'italic 700 ' + s + 'px Arial, "Helvetica Neue", Helvetica, sans-serif'
};
let fontsReady = null;
function prepareFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  if (!fontsReady) fontsReady = Promise.all([
    document.fonts.load('600 80px "Playfair Display"'),
    document.fonts.load('italic 600 80px "Playfair Display"'),
    document.fonts.load('400 32px "Libre Baskerville"'),
    document.fonts.load('700 32px "Libre Baskerville"')
  ]).catch(() => { fontsReady = null; });
  return fontsReady;
}
let logoImage = null, logoLoading = null;
function prepareLogo() {
  if (logoImage) return Promise.resolve(logoImage);
  if (!logoLoading) logoLoading = new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(fail, 10000);
    function fail() { clearTimeout(timer); img.onload = img.onerror = null; logoLoading = null; reject(Error('No se pudo cargar el logo oficial. Comprueba la conexión y vuelve a abrir Compartir.')); }
    img.onload = () => { clearTimeout(timer); img.onload = img.onerror = null; logoImage = img; resolve(img); };
    img.onerror = fail; img.src = LOGO_URL;
  });
  return logoLoading;
}
// Escudos de los equipos (ESPN). Solo se dibujan si llegan con permiso CORS;
// si no, la ficha usa la abreviatura y nada falla.
const crests = new Map();
let crestsBlocked = false;
function loadCrest(url) {
  if (!url || crestsBlocked) return Promise.resolve(null);
  if (crests.has(url)) return crests.get(url);
  const load = src => new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    const timer = setTimeout(() => done(null), 6000);
    function done(v) { clearTimeout(timer); img.onload = img.onerror = null; resolve(v); }
    img.onload = () => done(img.naturalWidth ? img : null);
    img.onerror = () => done(null);
    // Entrada de caché propia: la versión sin CORS de la web no sirve al lienzo.
    img.src = src + (src.includes('?') ? '&' : '?') + 'cam-share=1';
  });
  // La ficha es siempre azul noche: primero el escudo para fondo oscuro (cam-escudos.js).
  const night = window.camEscudos?.nightOf(url);
  const task = (async () => (night && await load(night)) || load(url))();
  crests.set(url, task);
  return task;
}

/* ---------- dibujo ---------- */
function rounded(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
// Espaciado entre letras a mano: igual en todos los navegadores.
const said = text => window.camIdioma?.t(String(text)) ?? text;
function spacedWidth(c, text, gap) { text = said(text); let w = 0; for (const ch of text) w += c.measureText(ch).width; return w + gap * Math.max(0, [...text].length - 1); }
function drawSpaced(c, text, x, y, gap, align = 'center') {
  text = said(text);
  const w = spacedWidth(c, text, gap);
  let at = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  c.textAlign = 'left';
  for (const ch of text) { c.fillText(ch, at, y); at += c.measureText(ch).width + gap; }
  return w;
}
function fitText(c, text, width) {
  text = said(text);
  if (c.measureText(text).width <= width) return text;
  let s = text;
  while (s.length > 1 && c.measureText(s + '…').width > width) s = s.slice(0, -1);
  return s + '…';
}
// Tamaño que cabe en el ancho, sin bajar de min; después, puntos suspensivos.
function shrinkFont(c, text, font, size, min, width) {
  let s = size;
  c.font = font(s);
  while (s > min && c.measureText(text).width > width) { s -= 1; c.font = font(s); }
  return {size: s, text: fitText(c, text, width)};
}
function wrapLines(c, text, width) {
  const words = clean(window.camIdioma?.t(clean(text, 400)) ?? text, 400).split(' '), lines = [];   // en inglés, entera antes de cortarla
  let line = '';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (c.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
function goldFill(c, y, size) {
  const g = c.createLinearGradient(0, y - size * .82, 0, y + size * .1);
  g.addColorStop(0, '#F8E4B0'); g.addColorStop(.55, '#E2BC74'); g.addColorStop(1, '#C3934B');
  return g;
}
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Fondo: azul noche, resplandor suave y montañas en la niebla alrededor del logo.
function paintBackground(c, w, h, horizon, scale) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#17375B'); g.addColorStop(.32, '#102B48'); g.addColorStop(.7, '#0C2339'); g.addColorStop(1, '#091B2C');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const glow = c.createRadialGradient(w / 2, horizon + h * .16, 0, w / 2, horizon + h * .16, Math.max(w, h) * .62);
  glow.addColorStop(0, 'rgba(70,112,160,.26)'); glow.addColorStop(1, 'rgba(70,112,160,0)');
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  const rand = seeded(20261203);
  // Tres cordilleras: picos que crecen hacia los lados y dejan libre el logo.
  const layers = [
    {rise: 250, depth: 150, color: '160,186,218', alpha: .22, peaks: 9, rim: .16},
    {rise: 190, depth: 120, color: '120,150,188', alpha: .28, peaks: 11, rim: .12},
    {rise: 130, depth: 95, color: '84,114,152', alpha: .36, peaks: 13, rim: .08}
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
    c.beginPath(); c.moveTo(0, base + L.depth * scale);
    for (const [x, y] of pts) c.lineTo(x, y);
    c.lineTo(w, base + L.depth * scale); c.closePath();
    c.fillStyle = fill; c.fill();
    // Borde de luz en las crestas, como nieve lejana.
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = 'rgba(214,228,244,' + L.rim + ')'; c.lineWidth = Math.max(1, 1.6 * scale); c.stroke();
    ridges.push(pts);
  }
  // Pinos oscuros en las laderas de los lados.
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
      c.fillRect(x - 1.2 * scale, y - tall * .1, 2.4 * scale, tall * .16);
    }
  }
  // Niebla sobre la base de las montañas.
  const mist = c.createLinearGradient(0, horizon - 40 * scale, 0, horizon + 170 * scale);
  mist.addColorStop(0, 'rgba(16,43,72,0)'); mist.addColorStop(.55, 'rgba(16,43,72,.55)'); mist.addColorStop(1, 'rgba(14,38,62,0)');
  c.fillStyle = mist; c.fillRect(0, horizon - 40 * scale, w, 210 * scale);
}
function drawPadlock(c, cx, cy, s, color) {
  c.save(); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = Math.max(1.5, s * .14);
  c.beginPath(); c.arc(cx, cy - s * .12, s * .3, Math.PI, 0); c.stroke();
  rounded(c, cx - s * .45, cy - s * .12, s * .9, s * .66, s * .12); c.fill();
  c.restore();
}
function drawMark(c, kind, cx, cy, s) {
  c.save(); c.lineWidth = Math.max(2, s * .18); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = kind === 'won' ? K.gold : 'rgba(243,235,221,.5)'; c.beginPath();
  if (kind === 'won') { c.moveTo(cx - s * .38, cy); c.lineTo(cx - s * .1, cy + s * .3); c.lineTo(cx + s * .42, cy - s * .32); }
  else { c.moveTo(cx - s * .32, cy - s * .32); c.lineTo(cx + s * .32, cy + s * .32); c.moveTo(cx + s * .32, cy - s * .32); c.lineTo(cx - s * .32, cy + s * .32); }
  c.stroke(); c.restore();
}

/* ---------- bloques del cuerpo ---------- */
// Tabla de clasificación: #, jugador, récord y puntos.
function tableBody(rows, {recordLabel = 'RÉCORD', pointsLabel = 'PTS', highlight = true} = {}) {
  return (u, width) => {
    const headH = 58 * u, rowH = 70 * u, h = headH + rows.length * rowH;
    const posW = 82 * u, recW = Math.min(170 * u, width * .22), ptsW = Math.min(140 * u, width * .19);
    return {h, draw(c, x, y) {
      c.save();
      rounded(c, x, y, width, h, 24 * u); c.fillStyle = K.panel; c.fill();
      c.save(); rounded(c, x, y, width, h, 24 * u); c.clip();
      rows.forEach((r, i) => { if (highlight && r.me) { c.fillStyle = K.mine; c.fillRect(x, y + headH + i * rowH, width, rowH); } });
      c.restore();
      const nameX = x + posW, recX = x + width - ptsW - recW, ptsX = x + width - ptsW;
      c.fillStyle = K.soft; c.font = FONT.sans(19 * u);
      const hy = y + headH / 2 + 7 * u;
      drawSpaced(c, '#', x + posW / 2, hy, 3 * u);
      drawSpaced(c, 'JUGADOR', nameX + 18 * u, hy, 3.6 * u, 'left');
      drawSpaced(c, recordLabel, recX + recW / 2, hy, 3.6 * u);
      drawSpaced(c, pointsLabel, ptsX + ptsW / 2, hy, 3.6 * u);
      c.fillStyle = K.goldLine; c.fillRect(x, y + headH - 1.25 * u, width, 2.5 * u);
      rows.forEach((r, i) => {
        const top = y + headH + i * rowH, mid = top + rowH / 2;
        if (i) { c.fillStyle = K.faint; c.fillRect(x + 14 * u, top, width - 28 * u, Math.max(1, 1.5 * u)); }
        const pos = String(r.position), base = mid + 12 * u;
        c.font = FONT.italic(36 * u); c.textAlign = 'center';
        c.fillStyle = num(r.position) <= 3 ? goldFill(c, base, 36 * u) : K.soft;
        c.fillText(pos, x + posW / 2, base);
        c.textAlign = 'left';
        const name = shrinkFont(c, '@' + handle(r.name), FONT.name, Math.round(27 * u), Math.round(19 * u), recX - nameX - 30 * u);
        c.font = FONT.name(name.size); c.fillStyle = K.ink; c.fillText(name.text, nameX + 18 * u, mid + 10 * u);
        c.textAlign = 'center';
        c.font = FONT.italic(32 * u); c.fillStyle = K.ink; c.fillText(r.record, recX + recW / 2, mid + 11 * u);
        c.font = FONT.italic(38 * u); c.fillStyle = goldFill(c, mid + 13 * u, 38 * u); c.fillText(r.points, ptsX + ptsW / 2, mid + 13 * u);
      });
      c.fillStyle = K.goldSoft;
      for (const vx of [x + posW, recX, ptsX]) c.fillRect(vx - .75 * u, y + 10 * u, 1.5 * u, h - 20 * u);
      rounded(c, x, y, width, h, 24 * u); c.strokeStyle = K.goldLine; c.lineWidth = 2.5 * u; c.stroke();
      c.restore();
    }};
  };
}
// Mi puesto: el número grande, tres cifras y quién va alrededor.
function meBody(me, total, neighbours, {compact} = {}) {
  const table = neighbours.length > 1 ? tableBody(neighbours) : null;
  return (u, width) => {
    const nameH = 50 * u, bigH = 190 * u, ofH = 46 * u, statsH = 150 * u, gap = 34 * u;
    const withTable = table && !compact;
    const t = withTable ? table(u * .9, width) : null;
    const h = nameH + 18 * u + bigH + ofH + gap + statsH + (t ? gap + t.h : 0);
    return {h, draw(c, x, y) {
      const cx = x + width / 2;
      c.textAlign = 'center';
      const name = shrinkFont(c, '@' + handle(me.name), FONT.name, Math.round(42 * u), Math.round(26 * u), width);
      c.font = FONT.name(name.size); c.fillStyle = K.ink; c.fillText(name.text, cx, y + 38 * u);
      let top = y + nameH + 18 * u;
      // «2.º»: el número grande y «.º» volado, más pequeño.
      const n = fmt(me.position), base = top + 160 * u;
      c.font = FONT.italic(200 * u); const nw = c.measureText(n).width;
      c.font = FONT.italic(84 * u); const sw = c.measureText('.º').width;
      const sx = cx - (nw + sw + 6 * u) / 2;
      c.textAlign = 'left';
      c.font = FONT.italic(200 * u); c.fillStyle = goldFill(c, base, 200 * u); c.fillText(n, sx, base);
      c.font = FONT.italic(84 * u); const dot = c.measureText('.').width;
      c.fillStyle = goldFill(c, base, 84 * u); c.fillText('.', sx + nw + 4 * u, base);
      c.fillStyle = goldFill(c, base - 74 * u, 84 * u); c.fillText('º', sx + nw + 4 * u + dot, base - 74 * u);
      c.textAlign = 'center';
      top += bigH;
      c.font = FONT.serif(30 * u); c.fillStyle = K.muted;
      c.fillText('de ' + fmt(total) + (num(total) === 1 ? ' participante' : ' participantes'), cx, top + 26 * u);
      top += ofH + gap;
      rounded(c, x, top, width, statsH, 22 * u); c.fillStyle = K.panel; c.fill();
      c.strokeStyle = K.goldLine; c.lineWidth = 2.5 * u; c.stroke();
      const cells = [['PUNTOS', fmt(me.points)], ['RÉCORD', me.record], ['ACIERTO', me.accuracy]];
      const cw = width / cells.length;
      cells.forEach(([label, value], i) => {
        const mx = x + cw * i + cw / 2;
        if (i) { c.fillStyle = K.goldSoft; c.fillRect(x + cw * i - .75 * u, top + 20 * u, 1.5 * u, statsH - 40 * u); }
        c.font = FONT.sans(18 * u); c.fillStyle = K.soft; drawSpaced(c, label, mx, top + 48 * u, 3.4 * u);
        const v = shrinkFont(c, value, FONT.italic, Math.round(56 * u), Math.round(30 * u), cw - 24 * u);
        c.font = FONT.italic(v.size); c.textAlign = 'center'; c.fillStyle = goldFill(c, top + 112 * u, v.size); c.fillText(v.text, mx, top + 112 * u);
      });
      if (t) t.draw(c, x, top + statsH + gap);
    }};
  };
}
// Nombre de columna: una línea a 21; si no cabe, dos líneas (corte en «_» o
// entre letras y cifras si lo hay) a 19 como mucho; si aún no, más pequeño.
function nameLines(c, text, u, width) {
  c.font = FONT.sans(21 * u);
  if (c.measureText(text).width <= width) return {lines: [text], size: 21 * u};
  const chars = [...text];
  let best = null;
  for (let i = 4; i <= chars.length - 3; i++) {
    const a = chars.slice(0, i).join(''), b = chars.slice(i).join('');
    const natural = /[_.\-]$/.test(a) || (/\D$/.test(a) && /^\d/.test(b)) ? .85 : 1;
    c.font = FONT.sans(19 * u);
    const w = Math.max(c.measureText(a).width, c.measureText(b).width);
    const score = w * natural;
    if (!best || score < best.score) best = {score, lines: [a, b], w};
  }
  if (!best) return {lines: [fitText(c, text, width)], size: 19 * u};
  let size = 19 * u;
  while (best.w * size / (19 * u) > width && size > 14 * u) size -= .5 * u;
  c.font = FONT.sans(size);
  return {lines: best.lines.map(l => fitText(c, l, width)), size};
}
// La semana: partidos × miembros, con el récord debajo (como la ficha de los admins).
function weekBody(board) {
  const {games, columns, boxes, sport, compact} = board;
  const probe = document.createElement('canvas').getContext('2d');
  return (u, width) => {
    const k = Math.max(1, columns.length);
    const crest = 30 * u;
    // La columna del partido mide lo que necesita: el resto, para los nombres.
    let need = 0;
    if (probe) {
      for (const g of games) {
        probe.font = FONT.sans(26 * u);
        const w = probe.measureText(g.home.abbr).width + probe.measureText(g.away.abbr).width + (g.home.crest ? crest + 7 * u : 0) + (g.away.crest ? crest + 7 * u : 0);
        probe.font = FONT.sans(sport === 'nfl' ? 21 * u : 17 * u);
        need = Math.max(need, w + probe.measureText(sport === 'nfl' ? '@' : 'vs').width + 22 * u);
      }
    }
    const matchW = Math.min(width * .42, Math.max(width * .26, (need || width * .3) + 34 * u, 190 * u));
    const colW = (width - matchW) / k;
    // Nombres largos en dos líneas antes que en letra diminuta.
    // Columnas con nombre propio (los admins: «EDUARD», «ADRIÁN»…) o con @usuario.
    const headOf = m => m.label ? clean(m.label, 20).toLocaleUpperCase('es') : '@' + handle(m.name);
    const heads = probe ? columns.map(m => nameLines(probe, headOf(m), u, colW - 14 * u)) : columns.map(m => ({lines: [headOf(m)], size: 15 * u}));
    const twoLines = heads.some(hd => hd.lines.length > 1);
    const headH = (twoLines ? 78 : 56) * u;
    const rowH = (compact ? 40 : 47) * u, boxH = (compact ? 68 : 82) * u, boxGap = (compact ? 10 : 14) * u;
    const gridH = headH + games.length * rowH;
    const h = gridH + boxes.length * (boxGap + boxH);
    return {h, draw(c, x, y) {
      c.save();
      rounded(c, x, y, width, gridH, 24 * u); c.fillStyle = K.panel; c.fill();
      // Cabecera: PARTIDO | @nombre | @nombre…
      c.fillStyle = K.ink; c.font = FONT.sans(19 * u);
      drawSpaced(c, 'PARTIDO', x + matchW / 2, y + headH / 2 + 7 * u, 3.6 * u);
      columns.forEach((m, i) => {
        const cx = x + matchW + colW * i + colW / 2, hd = heads[i];
        c.font = FONT.sans(hd.size); c.fillStyle = K.ink; c.textAlign = 'center';
        hd.lines.forEach((text, j) => c.fillText(text, cx, y + headH / 2 + hd.size * .36 + (j - (hd.lines.length - 1) / 2) * hd.size * 1.15));
      });
      c.fillStyle = K.goldLine; c.fillRect(x, y + headH - 1.25 * u, width, 2.5 * u);
      games.forEach((g, r) => {
        const top = y + headH + r * rowH, mid = top + rowH / 2;
        if (r) { c.fillStyle = K.faint; c.fillRect(x + 12 * u, top, width - 24 * u, Math.max(1, 1.5 * u)); }
        // Partido: visitante @ local (NFL) · local vs visitante (fútbol).
        const [a, b] = sport === 'nfl' ? [g.away, g.home] : [g.home, g.away];
        const sep = sport === 'nfl' ? '@' : 'vs', sepSize = sport === 'nfl' ? 21 * u : 17 * u;
        // Medidas al tamaño base; si no cabe, todo el partido se reduce junto.
        c.font = FONT.sans(26 * u);
        const wa = c.measureText(a.abbr).width, wb = c.measureText(b.abbr).width;
        c.font = FONT.sans(sepSize); const sepW = c.measureText(sep).width + 22 * u;
        const teamW = (t, w) => (t.crest ? crest + 7 * u : 0) + w;
        const total = teamW(a, wa) + sepW + teamW(b, wb);
        const scale = Math.min(1, (matchW - 20 * u) / total);
        let at = x + matchW / 2 - total * scale / 2;
        const team = (t, w) => {
          if (t.crest) { c.drawImage(t.crest, at, mid - crest * scale / 2, crest * scale, crest * scale); at += (crest + 7 * u) * scale; }
          c.font = FONT.sans(26 * u * scale); c.textAlign = 'left'; c.fillStyle = K.ink;
          c.fillText(t.abbr, at, mid + 9 * u * scale); at += w * scale;
        };
        team(a, wa);
        c.font = FONT.sans(sepSize * scale); c.fillStyle = K.soft; c.textAlign = 'center';
        c.fillText(sep, at + sepW * scale / 2, mid + 7 * u * scale); at += sepW * scale;
        team(b, wb);
        // Elección de cada columna.
        columns.forEach((m, i) => {
          const left = x + matchW + colW * i, cx = left + colW / 2;
          const p = m.picks.get(g.id);
          if (!p) { c.font = FONT.sans(24 * u); c.fillStyle = 'rgba(169,185,198,.55)'; c.textAlign = 'center'; c.fillText('—', cx, mid + 8 * u); return; }
          if (p.locked) { drawPadlock(c, cx, mid + 2 * u, 26 * u, 'rgba(169,185,198,.8)'); return; }
          const t = p.team;
          const markW = p.result === 'won' || p.result === 'lost' ? 24 * u : 0;
          c.font = FONT.sans(26 * u);
          const aw = c.measureText(t.abbr).width, logoW = t.crest ? crest * .92 + 6 * u : 0;
          const room = colW - 20 * u - markW;
          const sc = Math.min(1, room / (logoW + aw));
          let px = cx - ((logoW + aw) * sc + markW) / 2;
          c.save(); if (p.result === 'lost') c.globalAlpha = .45;
          if (t.crest) { c.drawImage(t.crest, px, mid - crest * .46 * sc, crest * .92 * sc, crest * .92 * sc); px += logoW * sc; }
          c.font = FONT.sans(26 * u * sc); c.textAlign = 'left'; c.fillStyle = K.ink;
          c.fillText(t.abbr, px, mid + 9 * u * sc); c.restore();
          if (markW) drawMark(c, p.result, px + aw * sc + markW / 2 + 2 * u, mid, 15 * u);
        });
      });
      c.fillStyle = K.goldSoft;
      for (let i = 0; i < k; i++) c.fillRect(x + matchW + colW * i - .75 * u, y + 10 * u, 1.5 * u, gridH - 20 * u);
      rounded(c, x, y, width, gridH, 24 * u); c.strokeStyle = K.goldLine; c.lineWidth = 2.5 * u; c.stroke();
      // Récords: «RÉCORD JORNADA 12» y «RÉCORD TOTAL».
      let top = y + gridH;
      for (const box of boxes) {
        top += boxGap;
        rounded(c, x, top, width, boxH, 20 * u); c.fillStyle = K.panel; c.fill();
        c.strokeStyle = K.goldLine; c.lineWidth = 2.2 * u; c.stroke();
        c.fillStyle = K.ink;
        const lines = box.label;
        lines.forEach((text, i) => {
          const lab = shrinkFont(c, text, FONT.sansItalic, Math.round(18 * u), Math.round(12 * u), matchW - 30 * u);
          c.font = FONT.sansItalic(lab.size);
          drawSpaced(c, lab.text, x + matchW / 2, top + boxH / 2 + (i - (lines.length - 1) / 2) * 24 * u + 6 * u, 2.6 * u * lab.size / (18 * u));
        });
        columns.forEach((m, i) => {
          const cx = x + matchW + colW * i + colW / 2;
          if (i) { c.fillStyle = K.goldSoft; c.fillRect(x + matchW + colW * i - .75 * u, top + 16 * u, 1.5 * u, boxH - 32 * u); }
          const v = shrinkFont(c, box.values[i], FONT.italic, Math.round(46 * u), Math.round(22 * u), colW - 18 * u);
          c.font = FONT.italic(v.size); c.textAlign = 'center'; c.fillStyle = goldFill(c, top + boxH / 2 + 16 * u, v.size);
          c.fillText(v.text, cx, top + boxH / 2 + 16 * u);
        });
        c.fillStyle = K.goldSoft; c.fillRect(x + matchW - .75 * u, top + 16 * u, 1.5 * u, boxH - 32 * u);
        top += boxH;
      }
      c.restore();
    }};
  };
}

/* ---------- composición ---------- */
// La cabecera (logo, título, píldora y party), el cuerpo y la frase final se
// ajustan juntos: se busca el tamaño mayor que cabe en la zona segura.
function headBlocks(card, c, u, width) {
  const blocks = [];
  const logoW = 236 * u, logoH = logoW * (logoImage ? logoImage.naturalHeight / logoImage.naturalWidth : .508);
  blocks.push({h: logoH, logo: true, draw: (x, y) => c.drawImage(logoImage, x + width / 2 - logoW / 2, y, logoW, logoH)});
  blocks.push({h: 30 * u});
  const t = shrinkFont(c, card.title, FONT.title, Math.round(98 * u), Math.round(44 * u), width);
  blocks.push({h: t.size * 1.06, draw: (x, y) => { c.font = FONT.title(t.size); c.fillStyle = K.ink; c.textAlign = 'center'; c.fillText(t.text, x + width / 2, y + t.size * .84); }});
  blocks.push({h: 20 * u});
  const pillH = 58 * u;
  c.font = FONT.sans(24 * u);
  let pillSize = 24 * u, gap = 6 * u, pillText = card.pill.toLocaleUpperCase('es');
  while (spacedWidth(c, pillText, gap) > width - 90 * u && pillSize > 13 * u) { pillSize -= 1; gap = pillSize * .25; c.font = FONT.sans(pillSize); }
  pillText = fitText(c, pillText, width - 90 * u);
  const pillW = Math.min(width, spacedWidth(c, pillText, gap) + 80 * u);
  blocks.push({h: pillH, draw: (x, y) => {
    const px = x + width / 2 - pillW / 2;
    const g = c.createLinearGradient(px, 0, px + pillW, 0);
    g.addColorStop(0, '#D9AE64'); g.addColorStop(.5, '#F6DFA6'); g.addColorStop(1, '#D4A85C');
    rounded(c, px, y, pillW, pillH, pillH / 2); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,244,214,.55)'; c.lineWidth = 1.5 * u; c.stroke();
    c.font = FONT.sans(pillSize); c.fillStyle = '#13283A';
    drawSpaced(c, pillText, x + width / 2, y + pillH / 2 + pillSize * .36, gap);
  }});
  if (card.party) {
    blocks.push({h: 22 * u});
    const p = shrinkFont(c, card.party, FONT.italic, Math.round(34 * u), Math.round(20 * u), width);
    blocks.push({h: p.size * 1.2, draw: (x, y) => { c.font = FONT.italic(p.size); c.fillStyle = K.soft; c.textAlign = 'center'; c.fillText(p.text, x + width / 2, y + p.size * .95); }});
  }
  return blocks;
}
// Mismas palabras y orden, con el ancho más estrecho que no añade líneas:
// dos líneas parejas en vez de una larga y una palabra suelta.
function balanced(c, text, width) {
  const lines = wrapLines(c, text, width);
  if (lines.length < 2) return lines;
  let lo = width * .45, hi = width;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (wrapLines(c, text, mid).length === lines.length) hi = mid; else lo = mid; }
  return wrapLines(c, text, hi);
}
function taglineBlock(card, c, u, width) {
  if (!card.tagline) return null;
  const size = Math.round(36 * u);
  c.font = FONT.italic(size);
  const lines = balanced(c, card.tagline, width).slice(0, 2);
  return {h: lines.length * size * 1.28, draw: (x, y) => { c.font = FONT.italic(size); c.fillStyle = K.ink; c.textAlign = 'center'; lines.forEach((l, i) => c.fillText(l, x + width / 2, y + size * (1.0 + i * 1.28))); }};
}
function stackHeight(blocks) { return blocks.reduce((s, b) => s + (b ? b.h : 0), 0); }
function drawStack(blocks, x, y) { let at = y; const places = []; for (const b of blocks) { if (!b) continue; if (b.draw) b.draw(x, at); places.push([b, at]); at += b.h; } return places; }
function search(fits, lo = .34, hi = 1.18) {
  if (fits(hi)) return hi;
  if (!fits(lo)) return lo;
  for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
  return lo;
}
function footer(c, S, width) {
  const x = S.l, ruleY = S.link - 46 * (S.landscape ? .6 : 1);
  c.fillStyle = 'rgba(221,182,110,.38)'; c.fillRect(x, ruleY, width, 2);
  c.font = FONT.sans(S.landscape ? 17 : 25); c.fillStyle = K.muted;
  drawSpaced(c, 'camsports.github.io', x + width / 2, S.link, S.landscape ? 1.6 : 2.4);
}
function compose(card, size) {
  const S = card.layout || SIZES[sizeOf(size)];
  if (!logoImage) throw Error('El logo oficial todavía no está listo.');
  const canvas = document.createElement('canvas');
  canvas.width = S.w; canvas.height = S.h;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Este navegador no permite generar la imagen. Prueba desde otro navegador.');
  if (S.landscape) return composeLandscape(card, S, canvas, c);
  const width = S.r - S.l, avail = S.link - 74 - S.t;
  const bodyWidth = u => S.compact ? width : Math.min(width, 900 * Math.max(u, .9));
  const build = u => {
    // Con 16 partidos damos prioridad al tamaño de las siglas y los escudos.
    const scale = S.compact ? .78 * u : u;
    const head = headBlocks(card, c, scale, width);
    const body = card.body(u, bodyWidth(u));
    const tag = taglineBlock(card, c, scale, width);
    return [...head, {h: 40 * scale}, {h: body.h, body}, tag ? {h: 36 * scale} : null, tag];
  };
  const u = search(v => stackHeight(build(v)) <= avail, .3, card.maxScale || 1.12);
  const blocks = build(u), total = stackHeight(blocks);
  const y0 = S.t + Math.max(0, (avail - total) / 2);
  paintBackground(c, S.w, S.h, y0 + blocks[0].h * .82, Math.max(.6, u) * S.w / 1080);
  // Cuerpo centrado en el ancho (las tablas no pasan de 900 px).
  const bodyW = bodyWidth(u);
  let at = y0;
  for (const b of blocks) {
    if (!b) continue;
    if (b.body) b.body.draw(c, S.l + (width - bodyW) / 2, at);
    else if (b.draw) b.draw(S.l, at);
    at += b.h;
  }
  footer(c, S, width);
  return canvas;
}
// X (16:9): la cabecera a la izquierda y el cuerpo a la derecha.
function composeLandscape(card, S, canvas, c) {
  const leftW = 370, gap = 44, rightX = S.l + leftW + gap, rightW = S.r - rightX;
  const top = S.t, bottom = S.link - 40, avail = bottom - top;
  const buildLeft = u => { const head = headBlocks(card, c, u, leftW); const tag = taglineBlock(card, c, u * .9, leftW); return [...head, tag ? {h: 30 * u} : null, tag]; };
  const uL = search(v => stackHeight(buildLeft(v)) <= avail - 20, .3, .9);
  const left = buildLeft(uL), lh = stackHeight(left);
  const uR = search(v => card.body(v, rightW).h <= S.h - 2 * S.t, .25, card.maxScale ? Math.min(card.maxScale, .95) : .95);
  const body = card.body(uR, rightW);
  const ly = top + Math.max(0, (avail - lh) / 2);
  paintBackground(c, S.w, S.h, Math.min(ly + left[0].h * .82, 190), .62);
  drawStack(left, S.l, ly);
  body.draw(c, rightX, (S.h - body.h) / 2);
  c.fillStyle = 'rgba(221,182,110,.38)'; c.fillRect(S.l, S.link - 30, leftW, 2);
  c.font = FONT.sans(17); c.fillStyle = K.muted; drawSpaced(c, 'camsports.github.io', S.l + leftW / 2, S.link, 1.6);
  return canvas;
}

/* ---------- modelos ---------- */
const record = (won, lost) => fmt(won) + '-' + fmt(lost);
function standingsCard(src, view) {
  const rows = (src.rows || []).filter(r => r && r.user_id);
  const comp = src.sport === 'nfl' ? 'NFL' : clean(src.competition || 'Fútbol', 40);
  const period = src.scope === 'all' ? 'Histórica' : monthLabel(src.month) || 'Este mes';
  const line = r => ({position: num(r.rank_position), name: r.username, record: record(r.hits, Math.max(0, num(r.resolved) - num(r.hits))),
    points: fmt(r.points), me: !!src.userId && r.user_id === src.userId});
  if (view === 'me') {
    const i = rows.findIndex(r => r.user_id === src.userId);
    const mine = rows[i];
    const leader = num(rows[0]?.points), gap = Math.max(0, leader - num(mine.points));
    let from = Math.max(0, i - 2); const to = Math.min(rows.length, from + 5); from = Math.max(0, to - 5);
    return {
      title: 'Quiniela ' + comp,
      pill: 'Mi puesto · ' + (src.scope === 'all' ? 'Histórico' : period),
      tagline: num(mine.rank_position) === 1 ? 'Voy primero. ¿Quién se atreve a alcanzarme?' : gap === 0 ? 'Empatado con el primer lugar. ¿Me alcanzas?' : 'A ' + fmt(gap) + (gap === 1 ? ' punto' : ' puntos') + ' del primer lugar. ¿Me alcanzas?',
      body: meBody({name: mine.username, position: mine.rank_position, points: mine.points,
        record: record(mine.hits, Math.max(0, num(mine.resolved) - num(mine.hits))),
        accuracy: fmt(mine.accuracy) + ' %'}, rows.length, rows.slice(from, to).map(line)),
      maxScale: 1.05
    };
  }
  return {
    title: 'Quiniela ' + comp,
    pill: 'Clasificación · ' + period,
    tagline: '¿Puedes entrar en el Top 10? Demuéstralo en CAM Sports',
    body: tableBody(rows.slice(0, 10).map(line)),
    maxScale: 1.1
  };
}
function partyRankingCard(party, rows, period) {
  const label = {week: 'Esta semana', month: 'Este mes', total: 'Total'}[period] || 'Total';
  const sport = party.sport === 'nfl' ? ' NFL' : party.sport === 'football' ? ' Fútbol' : '';
  return {
    title: 'Quiniela' + sport,
    pill: 'Clasificación · ' + label,
    party: 'Grupo «' + clean(party.name, 40) + '»',
    tagline: 'Arma tu grupo y compite en CAM Sports',
    body: tableBody(rows.slice(0, 10).map(r => ({position: num(r.position), name: r.username,
      record: record(r.correct, Math.max(0, num(r.attempts) - num(r.correct))), points: fmt(r.points), me: !!r.is_me}))),
    maxScale: 1.1
  };
}
function weekCard(data, chosen, size, crestOf) {
  const sport = data.board === 'nfl' ? 'nfl' : 'football';
  const teams = new Map(nflTeams().map(t => [t.id, t]));
  const side = (g, which) => {
    const id = g[which + '_id'];
    if (sport === 'nfl') return {side: which, abbr: clean(id, 4) || '?', crest: crestOf(teams.get(id)?.logo)};
    return {side: which, abbr: clean(g[which + '_abbr'] || g[which + '_name'] || id, 4).toLocaleUpperCase('es'), crest: crestOf(g[which + '_logo'])};
  };
  const games = (data.games || []).map(g => {
    const home = side(g, 'home'), away = side(g, 'away');
    const final = sport === 'nfl' ? g.status === 'final' && !!g.winner_id : g.status === 'final' && !!g.outcome;
    const winner = !final ? null : sport === 'nfl' ? (g.winner_id === g.home_id ? 'home' : 'away') : g.outcome === 'draw' ? 'draw' : g.outcome;
    return {id: g.id, home, away, final, winner};
  });
  const byId = new Map(games.map(g => [g.id, g]));
  const limit = SIZES[sizeOf(size)].cols;
  const members = (data.members || []).filter(m => chosen.includes(m.user_id))
    .sort((a, b) => chosen.indexOf(a.user_id) - chosen.indexOf(b.user_id)).slice(0, limit);
  const picks = new Map();
  for (const p of data.picks || []) {
    if (!picks.has(p.user_id)) picks.set(p.user_id, new Map());
    const g = byId.get(p.game_id); if (!g) continue;
    let team = null;
    if (!p.locked && p.pick != null) {
      if (sport === 'nfl') team = p.pick === (data.games.find(x => x.id === p.game_id)?.home_id) ? g.home : g.away;
      else team = p.pick === 'draw' ? {abbr: 'EMP', crest: null} : p.pick === 'home' ? g.home : g.away;
    }
    picks.get(p.user_id).set(p.game_id, {locked: !!p.locked, team, result: p.result || null});
  }
  const anyFinal = games.some(g => g.final), allFinal = games.every(g => g.final);
  const label = roundLabel(data.board, data.round, data.games);
  // Antes de los partidos, como la ficha de los admins: el récord de la semana previa.
  const recordBox = !anyFinal && data.previous_round
    ? {label: ['RÉCORD', 'SEMANA PREVIA'], values: members.map(m => record(m.prev?.won, m.prev?.lost))}
    : {label: ['RÉCORD', allFinal ? (data.board === 'nfl' ? label : 'La jornada').toLocaleUpperCase('es') : 'ESTA SEMANA'],
       values: members.map(m => record(m.week?.won, m.week?.lost))};
  const boxes = [recordBox, {label: ['RÉCORD', 'TOTAL'], values: members.map(m => record(m.total?.won, m.total?.lost))}];
  const columns = members.map(m => ({name: m.username, picks: picks.get(m.user_id) || new Map()}));
  return {
    title: 'Quiniela ' + (COMPETITIONS[data.board] || 'Fútbol'),
    pill: (allFinal ? 'Resultados · ' : !anyFinal ? 'Pronósticos · ' : 'En juego · ') + label,
    party: 'Grupo «' + clean(data.party?.name, 40) + '»',
    tagline: 'Participa con tus amigos y compite en CAM Sports',
    body: weekBody({games, columns, boxes, sport}),
    maxScale: 1
  };
}

/* ---------- Mis pronósticos (Quiniela NFL) ---------- */
// La misma tabla que la de los admins, con una sola columna: la tuya.
// Récord de la semana (o de la previa, antes de los partidos) y total de la
// temporada, calculados con tus elecciones y los resultados ya cargados.
function myPicksCard(src, crestOf = () => null) {
  const season = Number(src.season), week = Number(src.week);
  const all = (src.games || []).filter(g => Number(g.season) === season);
  const picks = src.picks instanceof Map ? src.picks : new Map(Object.entries(src.picks || {}));
  const recordOf = list => {
    let won = 0, lost = 0;
    for (const g of list) {
      const pick = picks.get(g.id);
      if (!pick || g.status !== 'final' || !g.winner_id) continue;
      if (pick === g.winner_id) won++; else lost++;
    }
    return {won, lost};
  };
  const games = all.filter(g => Number(g.week) === week).map(g => ({...g, started: true}));
  if (!games.length) return null;
  const picked = games.filter(g => picks.has(g.id));
  if (!picked.length) return null;
  const prevWeek = Math.max(0, ...all.map(g => Number(g.week)).filter(w => w < week));
  const data = {
    board: 'nfl', round: week, previous_round: prevWeek || null, offset: 0, games,
    members: [{user_id: 'me', username: src.username, week: recordOf(games), prev: recordOf(all.filter(g => Number(g.week) === prevWeek)), total: recordOf(all)}],
    picks: picked.map(g => ({game_id: g.id, user_id: 'me', pick: picks.get(g.id), locked: false,
      result: g.status === 'final' && g.winner_id ? (picks.get(g.id) === g.winner_id ? 'won' : 'lost') : g.status === 'tie' || g.status === 'cancelled' ? 'void' : null}))
  };
  const card = weekCard(data, ['me'], 'story', crestOf);
  return {...card, party: null, tagline: '¿Puedes vencerme? Demuéstralo en CAM Sports'};
}

/* ---------- ventana ---------- */
let dialog = null, restoreFocus = null, ticket = 0, objectUrl = null;
function release() { if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; } }
function close() { ticket++; if (dialog?.open) dialog.close(); release(); }
function ensureDialog() {
  if (dialog) return dialog;
  dialog = make('dialog', null, 'cam-pick-share-dialog cam-take-share-dialog cam-standings-share-dialog');
  dialog.id = 'camStandingsShareDialog';
  dialog.setAttribute('aria-labelledby', 'camStandingsShareTitle');
  document.body.append(dialog);
  dialog.addEventListener('close', () => { ticket++; release(); restoreFocus?.focus?.({preventScroll: true}); });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
  return dialog;
}
async function copyText(text, status, success) {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else { const t = make('textarea'); t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;opacity:0'; dialog.append(t); t.select(); const ok = document.execCommand?.('copy'); t.remove(); if (!ok) throw Error('copy'); }
    status.textContent = success;
  } catch { status.textContent = 'Selecciona y copia el texto que aparece debajo.'; }
}
function segmented(label, options, value, onPick) {
  const wrap = make('div', null, 'cam-standings-share-views');
  wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', label);
  const buttons = options.map(([id, text, detail]) => {
    const b = make('button', null, 'cam-standings-share-view'); b.type = 'button'; b.dataset.view = id;
    b.append(make('span', text)); if (detail) b.append(make('small', detail));
    b.setAttribute('aria-pressed', String(id === value));
    b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') return; buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b))); onPick(id); });
    wrap.append(b); return b;
  });
  return wrap;
}
function field(label, control, cls) { const l = make('label', label, 'cam-take-share-field' + (cls ? ' ' + cls : '')); l.append(control); return l; }
function select(options, value) {
  const s = make('select');
  for (const [v, text] of options) { const o = make('option', text); o.value = v; s.append(o); }
  s.value = value; return s;
}

/* Abre la ventana. cfg: {title, intro, views, view, controls(view, box, refresh), card(view, size) → Promise<card>,
 * link, caption(view), file(view)}. */
function openDialog(cfg, opener) {
  restoreFocus = opener || document.activeElement;
  const d = ensureDialog(); release();
  const mine = ++ticket;
  let view = cfg.view, size = defaultSize(), file = null, generation = 0, imageOnly = false, pending = false;
  const top = make('div', null, 'cam-pick-share-heading');
  const heading = make('h2', cfg.title); heading.id = 'camStandingsShareTitle'; top.append(heading);
  const exit = make('button', 'Cerrar', 'cam-pick-share-close'); exit.type = 'button'; exit.onclick = close; top.append(exit);
  const intro = make('p', cfg.intro, 'cam-pick-share-intro');
  const layout = make('div', null, 'cam-pick-share-layout');
  const preview = make('div', null, 'cam-pick-share-preview'); preview.setAttribute('aria-busy', 'true'); preview.append(make('p', 'Preparando la imagen…'));
  const content = make('div', null, 'cam-pick-share-content');
  const views = cfg.views.length > 1 ? segmented('¿Qué quieres compartir?', cfg.views, view, v => { view = v; paintControls(); refresh(); }) : null;
  const controls = make('div', null, 'cam-standings-share-controls');
  const destinations = make('div', null, 'cam-take-share-destinations'); destinations.setAttribute('role', 'group'); destinations.setAttribute('aria-labelledby', 'camStandingsShareWhere');
  const where = make('p', '¿Dónde lo vas a compartir?', 'cam-take-share-destinations-title'); where.id = 'camStandingsShareWhere';
  const grid = make('div', null, 'cam-take-share-destination-grid'); destinations.append(where, grid);
  const destinationButtons = FORMATS.map(([value, name, detail]) => {
    const b = make('button', null, 'cam-take-share-destination'); b.type = 'button'; b.dataset.size = value;
    b.append(make('span', name), make('small', detail)); grid.append(b);
    b.onclick = () => { if (size === value) return; size = value; syncSize(); refresh(); };
    return b;
  });
  const syncSize = () => destinationButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === size)));
  const networkHint = 'Pulsa «Compartir imagen» y elige la app en el menú del teléfono. Si no recibe la imagen, descárgala y adjúntala; el enlace se copia aparte.';
  const photoCopy = PHOTO_COPY[photoTarget()];
  const hint = make('p', networkHint, 'cam-pick-share-hint');
  const status = make('p', '', 'cam-pick-share-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const download = make('a', 'Descargar imagen', 'cam-pick-share-download'); download.hidden = true;
  const linkOf = () => typeof cfg.link === 'function' ? cfg.link() : cfg.link;
  const linkButton = make('button', 'Copiar enlace'); linkButton.type = 'button';
  linkButton.onclick = () => copyText(linkOf(), status, 'Enlace copiado.');
  const utilities = make('div', null, 'cam-pick-share-utilities'); utilities.append(download, linkButton);
  const textArea = make('textarea'); textArea.readOnly = true; textArea.rows = 5; textArea.setAttribute('aria-label', 'Texto y enlace de la publicación');
  const textLabel = make('label', 'Texto para tu publicación', 'cam-pick-share-caption-label'); textLabel.append(textArea);
  const textButton = make('button', 'Copiar texto'); textButton.type = 'button';
  textButton.onclick = () => copyText(textArea.value, status, 'Texto y enlace copiados.');
  const details = make('details', null, 'cam-take-share-caption'); details.append(make('summary', 'Texto y enlace'), textLabel, textButton);
  content.append(...[views, controls, destinations, hint, details].filter(Boolean));
  layout.append(preview, content);
  const shareButton = make('button', 'Compartir imagen', 'cam-take-share-primary'); shareButton.type = 'button'; shareButton.disabled = true; utilities.prepend(shareButton);
  const bar = make('div', null, 'cam-take-share-bar'); bar.append(utilities, status);
  d.replaceChildren(top, intro, layout, bar);
  if (!d.open) d.showModal();
  exit.focus({preventScroll: true}); d.scrollTop = 0;
  syncSize();
  function paintControls() { controls.replaceChildren(); cfg.controls?.(view, controls, () => refresh()); controls.hidden = !controls.childElementCount; }
  paintControls();

  const isPhoto = () => size === 'photo';
  const ready = () => { shareButton.disabled = !file || pending; };
  const syncAction = () => {
    shareButton.textContent = isPhoto() ? photoCopy.button : imageOnly ? 'Compartir solo imagen' : 'Compartir imagen';
    hint.textContent = isPhoto() ? photoCopy.hint : networkHint;
    utilities.classList.toggle('cam-take-share-photo', isPhoto());
  };
  function savePhoto() {
    if (!file || pending) return;
    const current = generation;
    if (photoTarget() !== 'ios') {
      const a = make('a'); a.href = download.href; a.download = download.download; a.hidden = true; document.body.append(a); a.click(); a.remove();
      status.textContent = photoCopy.done; return;
    }
    let canFiles = false; try { canFiles = typeof navigator.share === 'function' && Boolean(navigator.canShare?.({files: [file]})); } catch {}
    if (!canFiles) { status.textContent = 'Mantén pulsada la foto de arriba y elige «Guardar en Fotos».'; return; }
    const fail = e => { if (mine !== ticket || current !== generation) return; status.textContent = e?.name === 'AbortError' ? 'Puedes guardarla cuando quieras.' : 'Mantén pulsada la foto de arriba y elige «Guardar en Fotos».'; };
    let sharing; try { sharing = navigator.share({files: [file]}); } catch (e) { fail(e); return; }
    pending = true; ready();
    Promise.resolve(sharing).then(() => { if (mine === ticket && current === generation) status.textContent = photoCopy.done; }).catch(fail).finally(() => { pending = false; if (mine === ticket) ready(); });
  }
  function nativeShare() {
    if (!file || pending) return;
    let canFiles = false; try { canFiles = typeof navigator.share === 'function' && Boolean(navigator.canShare?.({files: [file]})); } catch {}
    if (!canFiles) { status.textContent = 'Descarga la imagen; tu navegador no permite enviarla directamente. Adjúntala en la aplicación y usa «Copiar enlace» si lo necesitas.'; return; }
    const current = generation;
    let data = {files: [file], title: 'CAM SPORTS', text: textArea.value.split('\n')[0], url: linkOf()};
    let combined = false; try { combined = navigator.canShare(data); } catch {}
    // Instagram y TikTok suelen descartar texto + archivo: solo la imagen.
    if (imageOnly || size !== 'card' || !combined) data = {files: [file]};
    const fail = e => {
      if (mine !== ticket || current !== generation) return;
      if (e?.name === 'AbortError') { status.textContent = 'Puedes volver a compartir cuando quieras.'; return; }
      if (data.text) { imageOnly = true; syncAction(); status.textContent = 'No se pudo enviar la imagen con el enlace. Pulsa «Compartir solo imagen» o descárgala.'; }
      else status.textContent = 'Descarga la imagen y adjúntala en la aplicación. También puedes copiar el enlace.';
    };
    let sharing; try { sharing = navigator.share(data); } catch (e) { fail(e); return; }
    pending = true; ready();
    Promise.resolve(sharing).then(() => { if (mine === ticket && current === generation) status.textContent = 'Imagen entregada al menú de compartir. Completa la publicación en la aplicación elegida.'; })
      .catch(fail).finally(() => { pending = false; if (mine === ticket) ready(); });
  }
  shareButton.onclick = () => isPhoto() ? savePhoto() : nativeShare();

  async function refresh() {
    const current = ++generation; file = null; ready(); release(); syncAction();
    download.hidden = true; download.removeAttribute('href');
    preview.setAttribute('aria-busy', 'true'); preview.replaceChildren(make('p', 'Preparando la imagen…')); status.textContent = '';
    const photo = isPhoto(), type = photo ? 'image/jpeg' : 'image/png';
    download.download = cfg.file(view) + '-' + FILE[size] + (photo ? '.jpg' : '.png');
    textArea.value = window.camIdioma?.texto(cfg.caption(view)) ?? cfg.caption(view);
    try {
      await Promise.all([prepareFonts(), prepareLogo()]);
      const card = await cfg.card(view, size);
      if (mine !== ticket || current !== generation || !d.open) return;
      if (!card) throw Error(cfg.empty?.(view) || 'No hay datos para esta imagen.');
      let canvas = compose(card, size), blob = null;
      try { blob = await new Promise(r => canvas.toBlob(r, type, photo ? .95 : undefined)); }
      catch (e) {
        // Un escudo sin permiso CORS «ensucia» el lienzo: se repite sin escudos.
        if (e?.name !== 'SecurityError') throw e;
        crestsBlocked = true; crests.clear();
        const again = await cfg.card(view, size);
        canvas = compose(again, size);
        blob = await new Promise(r => canvas.toBlob(r, type, photo ? .95 : undefined));
      }
      if (mine !== ticket || current !== generation || !d.open) return;
      if (!blob) throw Error('No se pudo generar la imagen.');
      file = new File([blob], download.download, {type});
      objectUrl = URL.createObjectURL(blob);
      const img = make('img'); img.src = objectUrl; img.alt = cfg.alt(view); img.width = canvas.width; img.height = canvas.height;
      preview.replaceChildren(img); preview.removeAttribute('aria-busy');
      download.href = objectUrl; download.hidden = isPhoto();
      ready();
    } catch (e) {
      if (mine !== ticket || current !== generation) return;
      preview.removeAttribute('aria-busy');
      preview.replaceChildren(make('p', e?.message || 'No se pudo generar la imagen.', 'cam-standings-share-empty'));
    }
  }
  refresh();
  return {refresh, close};
}

/* ---------- Quiniela NFL / Fútbol ---------- */
/* ---------- Mis pronósticos: Quiniela NFL ---------- */
function openMyPicks(src) {
  if (!src) return;
  const week = Number(src.week), season = Number(src.season);
  const label = NFL_ROUNDS[week] || 'Jornada ' + week;
  const link = SITE + '?s=nfl&v=semana';
  const games = (src.games || []).filter(g => Number(g.season) === season);
  const crestOf = new Map();
  openDialog({
    title: 'Comparte tus picks',
    intro: 'Tus pronósticos de la ' + label.toLowerCase() + ' con el estilo de CAM Sports, listos para tus redes.',
    views: [['mine', 'Mis picks', label]], view: 'mine',
    card: async () => {
      const teams = new Map(nflTeams().map(t => [t.id, t]));
      const urls = new Set();
      for (const g of games.filter(g => Number(g.week) === week)) { urls.add(teams.get(g.home_id)?.logo); urls.add(teams.get(g.away_id)?.logo); }
      await Promise.all([...urls].filter(Boolean).map(async u => { if (!crestOf.has(u)) crestOf.set(u, await loadCrest(u)); }));
      return myPicksCard({...src, games}, url => (url && !crestsBlocked ? crestOf.get(url) : null) || null);
    },
    empty: () => 'Elige al menos un partido de la ' + label.toLowerCase() + ' para compartir tus picks.',
    file: () => 'cam-sports-mis-picks-nfl-' + String(label).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    alt: () => 'Mis pronósticos de la ' + label + ' en la Quiniela NFL de CAM Sports',
    caption: () => 'Mis pronósticos de la ' + label + ' en la Quiniela NFL de CAM SPORTS. ¿Puedes vencerme?\n\n' + link,
    link
  }, src.opener);
}

function openStandings(src) {
  const rows = (src?.rows || []).filter(r => r && r.user_id);
  if (!rows.length) return;
  const mine = src.userId ? rows.find(r => r.user_id === src.userId) : null;
  const sport = src.sport === 'nfl' ? 'nfl' : 'football';
  const comp = sport === 'nfl' ? 'NFL' : clean(src.competition || 'Fútbol', 40);
  const period = src.scope === 'all' ? 'histórica' : monthLabel(src.month) || 'del mes';
  const link = SITE + '?s=' + (sport === 'nfl' ? 'nfl' : 'futbol') + '&v=semana';
  const slug = sport === 'nfl' ? 'nfl' : String(src.competitionId || 'futbol');
  openDialog({
    title: 'Comparte la clasificación',
    intro: 'La clasificación de la Quiniela ' + comp + ' como imagen, lista para tus redes.',
    views: mine ? [['top', 'Clasificación de CAM Sports', 'Top 10'], ['me', 'Mi puesto', fmt(mine.rank_position) + '.º de ' + fmt(rows.length)]] : [['top', 'Clasificación de CAM Sports', 'Top 10']],
    view: src.view === 'me' && mine ? 'me' : 'top',
    card: view => Promise.resolve(standingsCard({...src, rows}, view === 'me' && mine ? 'me' : 'top')),
    file: view => 'cam-sports-' + (view === 'me' ? 'mi-puesto' : 'clasificacion') + '-' + slug,
    alt: view => view === 'me' ? 'Mi puesto en la Quiniela ' + comp + ' de CAM Sports' : 'Top 10 de la Quiniela ' + comp + ' de CAM Sports',
    caption: view => {
      if (view === 'me' && mine) return 'Voy ' + fmt(mine.rank_position) + '.º de ' + fmt(rows.length) + ' en la Quiniela ' + comp + ' de CAM SPORTS (' + (src.scope === 'all' ? 'histórica' : period) + ') con ' + fmt(mine.points) + ' puntos. ¿Me alcanzas?\n\n' + link;
      return 'Clasificación de la Quiniela ' + comp + ' · ' + period + ' · CAM SPORTS\n\n' +
        rows.slice(0, 10).map(r => r.rank_position + '. @' + handle(r.username) + ' · ' + fmt(r.points) + ' pts').join('\n') +
        '\n\n¿Puedes entrar en el Top 10?\n' + link;
    },
    link
  }, src.opener);
}

/* ---------- Party de quiniela ---------- */
const BOARD_NAMES = {nfl: 'NFL', laliga: 'LaLiga', premier: 'Premier', ligamx: 'Liga MX', champions: 'Champions'};
function boardsOf(sport) { return sport === 'nfl' ? ['nfl'] : sport === 'football' ? ['ligamx', 'laliga', 'premier', 'champions'] : ['nfl', 'ligamx', 'laliga', 'premier', 'champions']; }
function openParty(src) {
  const party = src?.party, ranking = src?.ranking || {};
  if (!party?.id || typeof src.rpc !== 'function') return;
  const boards = boardsOf(party.sport);
  const st = {board: boards[0], offset: 0, autoOffset: true, chosen: null, period: 'week', cache: new Map()};
  const link = () => SITE + '?s=' + (st.board === 'nfl' ? 'nfl' : 'futbol') + '&v=semana';
  async function board() {
    const key = st.board + ':' + st.offset;
    if (!st.cache.has(key)) {
      const task = src.rpc('cam_party_week_board', {p_party: party.id, p_board: st.board, p_offset: st.offset});
      st.cache.set(key, task);
      task.catch(() => st.cache.delete(key));
    }
    let data = await st.cache.get(key);
    // Antes del primer partido, la semana anterior es la que tiene resultados.
    if (st.autoOffset && st.offset === 0 && data?.previous_round && !(data.games || []).some(g => g.started)) {
      st.autoOffset = false; st.offset = -1; offsetSelect && (offsetSelect.value = '-1');
      return board();
    }
    st.autoOffset = false;
    return data;
  }
  let offsetSelect = null, lastData = null;
  function chooseDefault(data) {
    const members = data.members || [];
    const me = members.find(m => m.is_me);
    const others = members.filter(m => !m.is_me);
    st.chosen = [me, ...others].filter(Boolean).slice(0, 4).map(m => m.user_id);
  }
  const crestOf = new Map();
  async function weekModel(size) {
    const data = await board();
    lastData = data;
    if (!data || !data.round || !(data.games || []).length) return null;
    if (!st.chosen || !st.chosen.some(id => (data.members || []).some(m => m.user_id === id))) chooseDefault(data);
    const urls = new Set();
    const teams = new Map(nflTeams().map(t => [t.id, t]));
    for (const g of data.games) {
      if (data.board === 'nfl') { urls.add(teams.get(g.home_id)?.logo); urls.add(teams.get(g.away_id)?.logo); }
      else { urls.add(g.home_logo); urls.add(g.away_logo); }
    }
    await Promise.all([...urls].filter(Boolean).map(async u => { crestOf.set(u, await loadCrest(u)); }));
    paintMembers();
    return weekCard(data, st.chosen, size, url => (url && !crestsBlocked ? crestOf.get(url) : null) || null);
  }
  let membersBox = null, refreshNow = null, paintedFor = null;
  // Casillas de quién sale. Se vuelven a pintar solo si cambia la lista de
  // miembros; al marcar una, se actualizan en su sitio (no se pierde el foco).
  function paintMembers() {
    if (!membersBox || !lastData) return;
    const members = lastData.members || [];
    const key = members.map(m => m.user_id).join(',');
    if (paintedFor === key && membersBox.childElementCount) return;
    paintedFor = key;
    const list = make('div', null, 'cam-standings-share-members');
    list.setAttribute('role', 'group'); list.setAttribute('aria-labelledby', 'camStandingsShareWho');
    const boxes = [];
    const sync = () => boxes.forEach(([b, id]) => { b.checked = st.chosen.includes(id); b.disabled = !b.checked && st.chosen.length >= 4; });
    for (const m of members) {
      const label = make('label', null, 'cam-take-share-checkbox');
      const box = make('input'); box.type = 'checkbox';
      box.onchange = () => {
        if (box.checked) { if (!st.chosen.includes(m.user_id)) st.chosen.push(m.user_id); }
        else if (st.chosen.length > 1) st.chosen = st.chosen.filter(id => id !== m.user_id);
        sync(); refreshNow?.();
      };
      boxes.push([box, m.user_id]);
      label.append(box, make('span', '@' + handle(m.username) + (m.is_me ? ' (tú)' : '')));
      list.append(label);
    }
    sync();
    const title = make('span', '¿Quién sale?', 'cam-standings-share-label'); title.id = 'camStandingsShareWho';
    const note = make('p', members.length > 4 ? 'Hasta 4 personas por imagen (en TikTok, las 3 primeras).' : 'En TikTok salen las 3 primeras.', 'cam-standings-share-note');
    membersBox.replaceChildren(title, list, note);
  }
  const rankRows = period => (ranking[period] || []).filter(r => r && r.user_id);
  const ui = openDialog({
    title: 'Comparte tu grupo',
    intro: 'La semana de tu grupo como la de los admins, o su clasificación. De tus amigos solo sale lo que eligieron cuando su partido ya empezó.',
    views: [['week', 'La semana', 'Partidos y elecciones'], ['ranking', 'Clasificación', 'Del grupo']],
    view: 'week',
    controls: (view, box, refresh) => {
      refreshNow = refresh;
      if (view === 'week') {
        const row = make('div', null, 'cam-standings-share-row');
        if (boards.length > 1) {
          const s = select(boards.map(b => [b, BOARD_NAMES[b]]), st.board);
          s.onchange = () => { st.board = s.value; st.offset = 0; st.autoOffset = true; if (offsetSelect) offsetSelect.value = '0'; refresh(); };
          row.append(field('Competición', s));
        }
        offsetSelect = select([['0', 'Esta semana'], ['-1', 'Semana pasada']], String(st.offset));
        offsetSelect.onchange = () => { st.offset = Number(offsetSelect.value); st.autoOffset = false; refresh(); };
        row.append(field('Semana', offsetSelect));
        membersBox = make('div', null, 'cam-standings-share-who'); paintedFor = null;
        box.append(row, membersBox);
        paintMembers();
      } else {
        membersBox = null;
        const s = select([['week', 'Esta semana'], ['month', 'Este mes'], ['total', 'Total']], st.period);
        s.onchange = () => { st.period = s.value; refresh(); };
        const row = make('div', null, 'cam-standings-share-row');
        row.append(field('Periodo', s));
        box.append(row);
      }
    },
    card: async (view, size) => {
      if (view === 'ranking') { const rows = rankRows(st.period); return rows.length ? partyRankingCard(party, rows, st.period) : null; }
      try { return await weekModel(size); }
      catch { throw Error('No se pudo cargar la semana del grupo. Inténtalo de nuevo en un momento o comparte la clasificación.'); }
    },
    empty: view => view === 'ranking' ? 'Todavía no hay clasificación en este periodo.' : 'Esta semana todavía no tiene partidos en esta competición.',
    file: view => 'cam-sports-party-' + (view === 'ranking' ? 'clasificacion-' + st.period : 'semana-' + st.board),
    alt: view => view === 'ranking' ? 'Clasificación del grupo ' + clean(party.name, 40) : 'La semana del grupo ' + clean(party.name, 40) + ' en la Quiniela ' + (COMPETITIONS[st.board] || ''),
    caption: view => {
      if (view === 'ranking') return 'Clasificación del grupo «' + clean(party.name, 40) + '» en la Quiniela de CAM SPORTS\n\n' +
        rankRows(st.period).slice(0, 10).map(r => r.position + '. @' + handle(r.username) + ' · ' + fmt(r.points) + ' pts').join('\n') + '\n\n' + link();
      return 'La semana de la Quiniela ' + (COMPETITIONS[st.board] || '') + ' en el grupo «' + clean(party.name, 40) + '» · CAM SPORTS\n\n¿Quién gana esta semana?\n' + link();
    },
    link
  }, src.opener);
  return ui;
}

/* ---------- Quiniela de los admins (Redacción, 12 dic) ---------- */
// La misma ficha que las publicaciones de Instagram de los admins: «Quiniela NFL ·
// Pronósticos jornada N», una columna por admin y los dos récords debajo.
// src: {week, games:[{id, home_id, away_id, status, winner_id}], teams:[{id, logo}],
//       admins:[{label, picks:{game_id: team_id}}], boxes:[{label:[..], values:[..]}],
//       pill?, tagline?}
async function adminWeek(src, size = 'post') {
  await Promise.all([prepareFonts(), prepareLogo()]);
  const teams = new Map((src.teams || []).map(t => [String(t.id), t]));
  const urls = new Set();
  for (const g of src.games || []) { urls.add(teams.get(g.home_id)?.logo); urls.add(teams.get(g.away_id)?.logo); }
  const loaded = new Map();
  await Promise.all([...urls].filter(Boolean).map(async u => { loaded.set(u, await loadCrest(u)); }));
  const crest = id => (!crestsBlocked && loaded.get(teams.get(id)?.logo)) || null;
  const games = (src.games || []).map(g => ({id: g.id, home_id: g.home_id,
    home: {side: 'home', abbr: clean(g.home_id, 4) || '?', crest: crest(g.home_id)},
    away: {side: 'away', abbr: clean(g.away_id, 4) || '?', crest: crest(g.away_id)},
    final: g.status === 'final' && !!g.winner_id, winner_id: g.winner_id}));
  const columns = (src.admins || []).map(a => {
    const picks = new Map();
    for (const g of games) {
      const team = a.picks?.[g.id];
      if (!team) continue;
      picks.set(g.id, {locked: false, team: team === g.home_id ? g.home : g.away,
        result: g.final ? (team === g.winner_id ? 'won' : 'lost') : null});
    }
    return {name: a.label, label: a.label, picks};
  });
  // Al ver la foto en TikTok se recortan los extremos del 9:16. Dejamos el
  // buscador arriba, los botones a la derecha y la descripción bajo el enlace.
  const layout = size === 'tiktok' ? {...SIZES.tiktok, l: 64, r: 904, t: 380, link: 1520, compact: true} : null;
  const card = {
    layout,
    title: 'Quiniela NFL',
    pill: src.pill || 'Pronósticos jornada ' + src.week,
    party: null,
    tagline: src.tagline || 'Participa con tus amigos para competir contra los Admins',
    body: weekBody({games, columns, boxes: src.boxes || [], sport: 'nfl', compact: layout?.compact}),
    maxScale: layout ? 1.12 : 1
  };
  return compose(card, size);
}

/* ---------- La publicación del grupo (Redacción, 23 dic) ---------- */
// Sale junto a la quiniela de los admins: «¿Ya creaste tu grupo?» → desliza → la
// quiniela de los admins → cómo se arma un grupo. Mismo fondo, letras y píldora.
const SHIELD = 'M24 2 43 10 41 36 24 54 7 36 5 10Z';
// El podio de Perfil › Grupo: Tú arriba y dos sitios libres para tus amigos.
function podiumBody() {
  return (u, width) => {
    const step = Math.min(width / 3, 236 * u), full = step * 3;
    const heights = [104 * u, 168 * u, 74 * u], frieze = 34 * u, seat = 168 * u;
    const h = seat + 26 * u + heights[1] + frieze;
    return {h, draw(c, x, y) {
      c.save();
      const left = x + (width - full) / 2, floor = y + h - frieze;
      [2, 1, 3].forEach((place, i) => {
        const me = place === 1, top = floor - heights[i], cx = left + step * (i + .5), sh = me ? seat : seat * .84, k = sh / 56;
        c.save();
        c.translate(cx - 24 * k, top - 26 * u - sh); c.scale(k, k);
        const path = new Path2D(SHIELD);
        c.lineJoin = c.lineCap = 'round';
        if (me) {
          const g = c.createLinearGradient(0, 0, 0, 56);
          g.addColorStop(0, '#F8E4B0'); g.addColorStop(.55, '#E2BC74'); g.addColorStop(1, '#C3934B');
          c.fillStyle = g; c.fill(path);
          c.font = FONT.title(17); c.fillStyle = '#13283A'; c.textAlign = 'center'; c.fillText('Tú', 24, 32.5);
        } else {
          c.fillStyle = K.panel; c.fill(path);
          c.strokeStyle = K.gold; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.stroke(path); c.setLineDash([]);
          c.lineWidth = 2.6; c.beginPath(); c.moveTo(24, 19); c.lineTo(24, 37); c.moveTo(15, 28); c.lineTo(33, 28); c.stroke();
        }
        c.restore();
        if (me) {
          const g = c.createLinearGradient(cx - step / 2, 0, cx + step / 2, 0);
          g.addColorStop(0, '#D9AE64'); g.addColorStop(.5, '#F6DFA6'); g.addColorStop(1, '#D4A85C');
          c.fillStyle = g;
        } else c.fillStyle = '#0F3566';
        c.fillRect(cx - step / 2, top, step, heights[i]);
        const size = (me ? 74 : 50) * u;
        c.font = FONT.name(size); c.textAlign = 'center'; c.fillStyle = me ? '#13283A' : K.gold;
        c.fillText(String(place), cx, top + heights[i] / 2 + size * .36);
      });
      // El suelo de meandro de la web.
      c.fillStyle = '#0A2443'; c.fillRect(left, floor, full, frieze);
      const n = Math.round(full / (38 * u)), w = full / n, v = frieze / 14, q = w / 16;
      c.strokeStyle = K.gold; c.lineWidth = 2.4 * u; c.lineJoin = 'miter'; c.beginPath();
      for (let i = 0; i < n; i++) {
        const X = a => left + i * w + a * q, Y = b => floor + b * v;
        c.moveTo(X(0), Y(11.5)); c.lineTo(X(13), Y(11.5)); c.lineTo(X(13), Y(3.5)); c.lineTo(X(4.5), Y(3.5)); c.lineTo(X(4.5), Y(8.5)); c.lineTo(X(9), Y(8.5)); c.lineTo(X(9), Y(6));
        c.moveTo(X(13), Y(11.5)); c.lineTo(X(16), Y(11.5));
      }
      c.stroke();
      c.restore();
    }};
  };
}
function stepsBody(steps) {
  const probe = document.createElement('canvas').getContext('2d');
  return (u, width) => {
    const numW = 132 * u, padY = 34 * u, titleS = 38 * u, textS = 29 * u, room = width - numW - 44 * u;
    const rows = steps.map(([title, text]) => {
      probe.font = FONT.name(titleS); const a = wrapLines(probe, title, room);
      probe.font = FONT.serif(textS); const b = wrapLines(probe, text, room);
      return {a, b, h: 2 * padY + a.length * titleS * 1.25 + 10 * u + b.length * textS * 1.5};
    });
    const h = rows.reduce((s, r) => s + r.h, 0);
    return {h, draw(c, x, y) {
      c.save();
      rounded(c, x, y, width, h, 24 * u); c.fillStyle = K.panel; c.fill();
      let top = y;
      rows.forEach((r, i) => {
        if (i) { c.fillStyle = K.goldSoft; c.fillRect(x + 24 * u, top, width - 48 * u, 2); }
        const base = top + r.h / 2 + 26 * u;
        c.font = FONT.name(72 * u); c.textAlign = 'center'; c.fillStyle = goldFill(c, base, 72 * u);
        c.fillText(String(i + 1), x + numW / 2 + 6 * u, base);
        let at = top + padY;
        c.textAlign = 'left'; c.font = FONT.name(titleS); c.fillStyle = K.ink;
        r.a.forEach(l => { c.fillText(l, x + numW, at + titleS * .95); at += titleS * 1.25; });
        at += 10 * u; c.font = FONT.serif(textS); c.fillStyle = K.soft;
        r.b.forEach(l => { c.fillText(l, x + numW, at + textS); at += textS * 1.5; });
        top += r.h;
      });
      rounded(c, x, y, width, h, 24 * u); c.strokeStyle = K.goldLine; c.lineWidth = 2.5 * u; c.stroke();
      c.restore();
    }};
  };
}
// Las tres fotos, en orden. src: lo mismo que adminWeek, y results: true si la jornada ya terminó.
async function adminGroup(src, size = 'post') {
  const table = await adminWeek({...src, tagline: src.results ? '¿Les ganaste? Compáralo con tu grupo' : '¿Les ganas? Demuéstralo con tu grupo'}, size);
  // La zona que TikTok no tapa (la misma que las demás fotos de la Redacción).
  const layout = size === 'tiktok' ? {...SIZES.tiktok, l: 90, r: 900, t: 384, link: 1520} : null;
  const cover = compose({layout, title: '¿Ya creaste tu grupo?', pill: src.groupPill || 'Quiniela NFL · Jornada ' + src.week,
    party: '¿Y ya estás participando con tus amigos?', body: podiumBody(),
    tagline: src.results ? 'Desliza para ver si les ganaste a los admins  →' : 'Desliza para ver si les ganas a los admins  →', maxScale: 1.12}, size);
  const how = compose({layout, title: 'Arma tu grupo', pill: 'Quiniela NFL', party: null,
    body: stepsBody([['Ponle nombre', 'Entra a tu perfil y abre Grupo.'],
      ['Invita a tus amigos', 'Mándales el enlace o el código.'],
      ['Elijan a sus ganadores', 'Cada jornada suma en su tabla.']]),
    tagline: '¿Quién de los tuyos les gana a los admins?', maxScale: 1.12}, size);
  return [cover, table, how];
}

window.CamStandingsShare = Object.freeze({
  openStandings, openParty, openMyPicks, adminWeek, adminGroup,
  // Para pruebas: las mismas funciones que pintan las imágenes.
  _test: {compose, standingsCard, partyRankingCard, weekCard, myPicksCard, prepareFonts, prepareLogo, loadCrest, SIZES}
});
})();
