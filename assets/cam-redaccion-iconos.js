/* CAM SPORTS · Redacción: los iconos de las portadas (21 dic 2026).
 *
 * Dorado plano sobre azul marino, como los del Instagram de CAM Sports. Los dibuja la
 * página para que salgan siempre bien: el modelo gratis de imágenes a veces ponía otro
 * balón, una flecha al revés o letras inventadas. Cada nota tiene una idea (ganar, bajar,
 * fichar…) y cada idea, varios dibujos con el balón de su deporte.
 *
 *  · idea(pkg)              → {familia, dibujos: [nombres en orden]}
 *  · dibujar(nombre, deporte) → canvas de 1024 × 1024
 */
(() => {
'use strict';
if (window.CamRedaccionIconos) return;
const HERE = new URL('.', document.currentScript?.src || new URL('assets/', location.href));
const NAVY = 'rgb(2,27,67)', GOLD = 'rgb(250,188,85)', S = 1024;
// Dónde está el dibujo en su archivo de 480 px: centro y radio, en tanto por uno.
const BALL = {
  futbol: ['icono-balon-solo.jpg', .5, .5, .332], nfl: ['icono-nfl-solo.jpg', .5, .5, .335], tenis: ['icono-tenis.jpg', .5, .5, .322],
  basquet: ['icono-basquet.jpg', .5, .5, .322], ciclismo: ['icono-ciclismo.jpg', .5, .535, .40], general: ['icono-medalla.jpg', .5, .492, .36]
};
const ballKey = sport => sport === 'champions' ? 'futbol' : sport === 'colegial' ? 'nfl' : BALL[sport] ? sport : 'general';
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const cache = new Map();
function ballImage(sport) {
  const file = BALL[ballKey(sport)][0];
  if (!cache.has(file)) cache.set(file, new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { cache.delete(file); reject(Error('No se pudo cargar el icono.')); };
    img.src = new URL('redaccion-base/' + file, HERE).href;
  }));
  return cache.get(file);
}

/* ---------- dibujo (cuadro de 1000 × 1000) ---------- */
function kit(c, img, sport) {
  const [, bx, by, br] = BALL[ballKey(sport)];
  const k = {
    c,
    color(on) { c.fillStyle = c.strokeStyle = on ? GOLD : NAVY; return k; },
    path(d) { c.fill(new Path2D(d)); return k; },
    line(d, w) { c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(new Path2D(d)); return k; },
    dot(x, y, r) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); return k; },
    bar(x, y, w, h, r = 14) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); return k; },
    poly(pts) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); return k; },
    zig(pts, head, w) { c.lineWidth = w; c.lineCap = 'butt'; c.lineJoin = 'miter'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); return k.poly(head); },
    turn(deg, x, y, fn) { c.save(); c.translate(x, y); c.rotate(deg * Math.PI / 180); c.translate(-x, -y); fn(); c.restore(); return k; },
    // El balón, con un aro azul que lo separa de lo que tenga detrás.
    ball(x, y, r, halo = .13) {
      const side = r / br;
      c.save(); c.beginPath(); c.arc(x, y, r * (1 + halo), 0, Math.PI * 2); c.clip();
      c.fillStyle = NAVY; c.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
      c.drawImage(img, x - side * bx, y - side * by, side, side); c.restore();
      c.fillStyle = c.strokeStyle = GOLD; return k;
    }
  };
  return k.color(true);
}
const star = (x, y, r, inner = .43) => Array.from({length: 10}, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * inner : r; return [x + q * Math.cos(a), y + q * Math.sin(a)]; });
const shield = x => `M${x} 270 H${x + 290} V510 Q${x + 290} 690 ${x + 145} 770 Q${x} 690 ${x} 510 Z`;
const steps = (k, tops) => tops.forEach((t, i) => { const x = 140 + i * 182; k.bar(x - 6, t, 176, 34, 17).bar(x, t + 50, 164, 800 - t, 12); });
const DRAW = {
  trofeo: k => k.path('M320 420 H680 V520 Q680 690 545 735 V800 H600 Q645 800 645 845 V880 H355 V845 Q355 800 400 800 H455 V735 Q320 690 320 520 Z')
    .line('M320 470 H225 Q225 630 365 665 M680 470 H775 Q775 630 635 665', 40).ball(500, 245, 150),
  laurel: k => {
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const a = (100 + i * 24) * Math.PI / 180, x = 500 + side * -350 * Math.cos(a), y = 500 + 350 * Math.sin(a);
      k.c.save(); k.c.translate(x, y); k.c.rotate(side * -(a + Math.PI / 2 - .5)); k.c.beginPath(); k.c.ellipse(0, 0, 82, 34, 0, 0, Math.PI * 2); k.c.fill(); k.c.restore();
    }
    return k.ball(500, 480, 205);
  },
  corona: k => k.path('M285 330 L235 130 L385 225 L500 80 L615 225 L765 130 L715 330 Z').dot(235, 120, 30).dot(500, 70, 32).dot(765, 120, 30).bar(285, 355, 430, 44, 16).ball(500, 665, 235),
  podio: k => {
    k.bar(145, 610, 226, 34, 17).bar(155, 660, 206, 230).bar(387, 480, 226, 34, 17).bar(397, 530, 206, 360).bar(629, 670, 226, 34, 17).bar(639, 720, 206, 170);
    k.color(false).c.font = '900 150px Arial, Helvetica, sans-serif'; k.c.textAlign = 'center';
    k.c.fillText('1', 500, 710); k.c.fillText('2', 258, 830); k.c.font = '900 120px Arial, Helvetica, sans-serif'; k.c.fillText('3', 742, 850);
    return k.color(true).ball(500, 320, 145).line('M280 210 L225 170 M250 330 H185 M720 210 L775 170 M750 330 H815', 36);
  },
  rayos: k => k.line('M265 365 H165 M292 254 L205 206 M292 476 L205 524 M735 365 H835 M708 254 L795 206 M708 476 L795 524', 36).bar(330, 585, 340, 38, 19).bar(355, 640, 290, 140).bar(270, 798, 460, 60, 16).ball(500, 365, 185),
  estrella: k => k.poly(star(500, 540, 450, .5)).ball(500, 555, 160),
  calendario: k => k.bar(190, 220, 620, 660, 50).color(false).bar(190, 372, 620, 26, 0).bar(318, 140, 84, 170, 42).bar(598, 140, 84, 170, 42).color(true).bar(336, 158, 48, 134, 24).bar(616, 158, 48, 134, 24).ball(500, 640, 170),
  cronometro: k => k.line('M500 280 A290 290 0 1 1 499 280', 58).bar(440, 120, 120, 60, 18).bar(474, 170, 52, 90, 8).turn(42, 500, 570, () => k.bar(464, 160, 72, 74, 16)).ball(500, 570, 200),
  maleta: k => k.line('M370 360 V270 Q370 220 420 220 H580 Q630 220 630 270 V360', 50).bar(140, 350, 720, 480, 60).color(false).bar(250, 350, 28, 480, 0).bar(722, 350, 28, 480, 0).color(true).ball(500, 590, 165),
  venda: k => k.ball(500, 500, 330).turn(-38, 500, 500, () => k.color(false).bar(95, 385, 810, 230, 115).color(true).bar(120, 410, 760, 180, 90).color(false).bar(385, 410, 22, 180, 0).bar(593, 410, 22, 180, 0)
    .dot(455, 465, 17).dot(545, 465, 17).dot(455, 535, 17).dot(545, 535, 17)).color(true),
  silbato: k => k.turn(-14, 420, 560, () => k.dot(370, 590, 225).path('M370 365 H850 V525 H575 Q560 560 540 590 Z').color(false).dot(370, 590, 100).color(true).dot(370, 590, 52)).line('M330 215 L300 130 M455 190 L470 100 M215 285 L150 220', 36).ball(745, 720, 150),
  tarjeta: k => k.turn(-12, 400, 480, () => k.bar(210, 170, 380, 560, 44)).ball(660, 660, 210),
  globos: k => k.bar(100, 150, 520, 370, 70).path('M190 490 L170 640 L330 500 Z').color(false).bar(388, 428, 524, 354, 82).path('M800 740 L860 930 L650 760 Z').color(true).bar(410, 450, 480, 310, 64).path('M790 730 L828 880 L680 750 Z')
    .color(false).dot(540, 605, 34).dot(650, 605, 34).dot(760, 605, 34).color(true).ball(300, 325, 112),
  escudos: k => k.path(shield(60)).path(shield(650)).color(false).bar(185, 270, 40, 520, 0).bar(650, 430, 290, 40, 0).color(true).ball(500, 500, 118),
  baja: k => { steps(k, [400, 520, 640, 760]); return k.ball(778, 642, 104).zig([[170, 165], [325, 300], [425, 215], [585, 370]], [[660, 442], [505, 412], [632, 280]], 58); },
  'baja-flecha': k => k.zig([[130, 170], [380, 420], [510, 290], [750, 640]], [[850, 790], [612, 712], [838, 556]], 96).ball(290, 690, 165),
  sube: k => { steps(k, [760, 640, 520, 400]); return k.ball(778, 282, 104).zig([[150, 610], [300, 455], [395, 530], [540, 375]], [[615, 295], [590, 450], [460, 325]], 58); },
  'sube-flecha': k => k.zig([[130, 830], [380, 580], [510, 710], [750, 360]], [[850, 210], [612, 288], [838, 444]], 96).ball(290, 310, 165)
};
async function dibujar(nombre, deporte) {
  const img = await ballImage(deporte);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d', {willReadFrequently: true});
  c.fillStyle = NAVY; c.fillRect(0, 0, S, S);
  c.scale(S / 1000, S / 1000);
  c.imageSmoothingQuality = 'high';
  (DRAW[nombre] || DRAW.rayos)(kit(c, img, deporte));
  return cv;
}

/* ---------- qué idea tiene la nota ---------- */
const FAMILY = {
  baja: ['baja', 'baja-flecha'], sube: ['sube', 'sube-flecha'], ganar: ['trofeo', 'corona', 'laurel', 'podio'], lesion: ['venda'], fichaje: ['maleta', 'rayos'],
  arbitro: ['silbato', 'tarjeta'], duelo: ['escudos', 'globos'], record: ['estrella', 'cronometro'], calendario: ['calendario', 'cronometro'], debate: ['globos', 'rayos'], general: ['rayos', 'estrella', 'laurel']
};
const SAVED = / (se salva|salvo|salvarse|salvado|evita|evito|evitar|escapa|escapo|adios al|lejos del|sale de la crisis) /;
const NOT = / (no|ni) (esta|estan|es|hay|vive|tiene) (en |una )?(crisis|declive|decadencia|fracaso|desastre) /;
const WORDS = [
  ['baja', / (descenso|descender|desciende|crisis|abismo|hunde|hunden|hundido|hundida|hundimiento|fracaso|derrumbe|desastre|en picada|en caida libre|toca fondo|tocar fondo|colista|decadencia|declive|ultimo en|ultimos en|ultimo de|peor racha|eliminado|eliminados) /],
  ['sube', / (resurge|resurgir|resurgimiento|renace|renacer|despega|en ascenso|remontada|remonta) /],
  ['lesion', / (lesion|lesiones|lesionado|lesiona|se lesiono|quirofano|operacion de|rotura de) /],
  ['fichaje', / (fichaje|fichajes|ficha a|ficho a|fichar|traspaso|refuerzo|refuerzos|mercado de|agente libre|renueva|renovacion|intercambio|nuevo entrenador) /],
  ['arbitro', / (arbitro|arbitros|arbitraje|arbitral|el var|expulsion|sancion|sancionado) /],
  ['duelo', / (clasico|derbi|derby|duelo|rivalidad|cara a cara|vs) /],
  ['ganar', / (campeon|campeones|bicampeon|tricampeon|campeonato|titulo|trofeo|candidato|candidatos|favorito|favoritos|lider|lideres|primer sembrado|mejor|mejores|super bowl|gana|ganan|gano|triunfo|victoria|domina|dominan|imparable|invicto|rey|mvp) /],
  ['record', / (historico|historica|historia|hito|leyenda|rompe el record|nuevo record) /],
  ['calendario', / (calendario|agenda|temporada que viene|jornada doble) /],
  ['debate', / (debate|polemica|merece|merecen|deberia|deberian|por que) /]
];
const SCENE = [
  [/\b(downwards?|descending|falling|sinking|dropping)\b/i, 'baja', 'baja'], [/\b(upwards?|ascending|rising|climbing)\b/i, 'sube', 'sube'],
  [/\btroph(y|ies)\b/i, 'ganar', 'trofeo'], [/\blaurel\b/i, 'ganar', 'laurel'], [/\bcrown\b/i, 'ganar', 'corona'], [/\bpodium\b/i, 'ganar', 'podio'],
  [/\bcalendar\b/i, 'calendario', 'calendario'], [/\b(suitcase|contract)\b/i, 'fichaje', 'maleta'], [/\bbandage\b/i, 'lesion', 'venda'],
  [/\bwhistle\b/i, 'arbitro', 'silbato'], [/\bcard\b/i, 'arbitro', 'tarjeta'], [/\b(speech|bubbles?)\b/i, 'debate', 'globos'],
  [/\b(swords?|shields?)\b/i, 'duelo', 'escudos'], [/\bstopwatch\b/i, 'record', 'cronometro'], [/\bstar\b/i, 'record', 'estrella']
];
function byWords(text) {
  const flat = ' ' + norm(text) + ' ';
  for (const [family, re] of WORDS) {
    if (!re.test(flat)) continue;
    if (family === 'baja' && (SAVED.test(flat) || NOT.test(flat))) continue;
    return family;
  }
  return '';
}
function idea(pkg) {
  const scene = String(pkg.escena || ''), title = byWords(pkg.title), summary = byWords(pkg.summary);
  // Lo que baja manda aunque solo lo diga la entradilla; la escena del modelo no puede
  // darle la vuelta (a una nota del descenso le ponía una flecha hacia arriba).
  const hit = SCENE.find(([re]) => re.test(scene));
  const fromScene = hit && !(hit[1] === 'baja' && NOT.test(' ' + norm(pkg.title + ' ' + pkg.summary) + ' ')) ? hit : null;
  const familia = title === 'baja' || summary === 'baja' ? (title && title !== 'baja' ? title : 'baja') : title || fromScene?.[1] || summary || 'general';
  let dibujos = [...FAMILY[familia]];
  // Si el modelo pensó en un objeto de esa misma idea, primero ese; si no, cambia de una
  // nota a otra para que no salga siempre el mismo.
  const at = fromScene && dibujos.includes(fromScene[2]) ? dibujos.indexOf(fromScene[2])
    : ['ganar', 'general', 'record'].includes(familia) && !/campeon|titulo|trofeo/.test(norm(pkg.title)) ? [...norm(pkg.title)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % dibujos.length : 0;
  dibujos = [...dibujos.slice(at), ...dibujos.slice(0, at)];
  return {familia, dibujos};
}
window.CamRedaccionIconos = Object.freeze({idea, dibujar, ballKey, nombres: Object.keys(DRAW), deportes: Object.keys(BALL)});
})();
