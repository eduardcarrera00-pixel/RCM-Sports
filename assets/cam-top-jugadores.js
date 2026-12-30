/* CAM SPORTS · El top 10 de jugadores del mundo (29 dic 2026).
 *
 * Pedido de Eduard: «vamos a subir una publicación de cuál es nuestro top 10 jugadores del
 * mundo… que podamos elegir fácil los 10 mejores… que el formato sea entretenido de compartir
 * para luego añadirlo a la gente».
 *
 * Diez camisetas en pirámide (1 · 2 · 3 · 4 = 10): el dorsal es el puesto. La misma pirámide
 * sirve para elegir, para la foto final y para la plantilla que rellena la gente.
 *
 * Este archivo no sabe nada de la Redacción (ni sesión, ni base, ni textos de redes), para
 * que mañana lo pueda usar cualquier usuario en la web:
 *   · PLAYERS / find / custom          los jugadores
 *   · picker(opciones)                 la pantalla de armarlo
 *   · board(jugadores, puntos)         la misma pirámide, ya hecha, para mirarla
 *   · story(pkg)                       qué cuenta cada foto (quién falta, pistas…)
 *   · plan / carousel / cover / share  las fotos; slide(pkg, 'una', formato), una sola con los diez
 * Solo necesita cam-redaccion-slides.js (letras, medidas y logo) y cam-top-jugadores.css.
 *
 * pkg = {jugadores: [10 × {id, name, short, country, pos, club, balon, frase}], cuando,
 *        dueno ('' = «nuestro»; con nombre, «el top 10 de Sofi»), fotos: {titulo, fuera, pregunta}}
 *
 * Varios a la vez (29 dic, Eduard: «que la publicación sea de los admins, cada quien va a
 * tener su top 10»): en lugar de jugadores y dueno, pkg.listas = [{nombre, jugadores}] (2 o 3).
 * Las fotos cuentan la suma como una gala (30 dic, Eduard: «un poco nuestro balón de oro… los puntos
 * que decidieron al mejor hasta el final y que haya un 3, 2, 1»): del 10 al 4, el 3, el 2, el 1 y,
 * después, los puntos: 10 al 1.º, 9 al 2.º… 1 al 10.º (29 dic: «un mini sistema de puntos»).
 *
 * Diseño: las reglas del 21 y el 25 dic. Todo plano (azul marino, dorado y crema), un dibujo
 * grande por foto y poca letra. Sin caras, escudos ni colores de equipos. */
(() => {
'use strict';
if (window.CamTopJugadores) return;

/* ---------- los jugadores ----------
 * nombre | corto (el de la camiseta) | país | puesto | club | lugar en el Balón de Oro 2026
 * Clubes al 24 dic 2026. El orden es el de la pantalla de elegir. Al cerrar cada mercado hay
 * que repasar los clubes; quien no esté se añade a mano desde el buscador. */
const BALON = 'Balón de Oro 2026';
const PLAYERS = `Harry Kane|Kane|Inglaterra|DEL|Bayern|1
Kylian Mbappé|Mbappé|Francia|DEL|Real Madrid|2
Lamine Yamal|Lamine|España|DEL|Barça|3
Rodri|Rodri|España|MED|Barça|4
Lionel Messi|Messi|Argentina|DEL|Inter Miami|5
Khvicha Kvaratskhelia|Kvara|Georgia|DEL|PSG|6
Ousmane Dembélé|Dembélé|Francia|DEL|PSG|7
Erling Haaland|Haaland|Noruega|DEL|Manchester City|8
Michael Olise|Olise|Francia|DEL|Bayern|9
Fabián Ruiz|Fabián|España|MED|PSG|10
Jude Bellingham|Bellingham|Inglaterra|MED|Real Madrid|11
Pau Cubarsí|Cubarsí|España|DEF|Barça|12
Achraf Hakimi|Achraf|Marruecos|DEF|PSG|13
Vitinha|Vitinha|Portugal|MED|PSG|14
Declan Rice|Rice|Inglaterra|MED|Arsenal|15
Vinícius Júnior|Vinicius|Brasil|DEL|Real Madrid|17
Raphinha|Raphinha|Brasil|DEL|Barça|
Pedri|Pedri|España|MED|Barça|
Cristiano Ronaldo|Cristiano|Portugal|DEL|Al-Nassr|
Désiré Doué|Doué|Francia|DEL|PSG|
João Neves|João Neves|Portugal|MED|PSG|19
Nuno Mendes|Nuno Mendes|Portugal|DEF|PSG|23
Lautaro Martínez|Lautaro|Argentina|DEL|Inter|22
Fede Valverde|Valverde|Uruguay|MED|Real Madrid|
Thibaut Courtois|Courtois|Bélgica|POR|Real Madrid|
Julián Álvarez|Julián|Argentina|DEL|Atlético|
Luis Díaz|Luis Díaz|Colombia|DEL|Bayern|24
Bukayo Saka|Saka|Inglaterra|DEL|Arsenal|
Ferran Torres|Ferran|España|DEL|PSG|16
Marc Cucurella|Cucurella|España|DEF|Real Madrid|18
Willian Pacho|Pacho|Ecuador|DEF|PSG|20
Gabriel Magalhães|Gabriel|Brasil|DEF|Arsenal|21
Marquinhos|Marquinhos|Brasil|DEF|PSG|25
Dayot Upamecano|Upamecano|Francia|DEF|Bayern|26
Bruno Fernandes|Bruno|Portugal|MED|Manchester United|27
Julián Quiñones|Quiñones|México|DEL|Al-Qadsiah|28
Sadio Mané|Mané|Senegal|DEL|Al-Nassr|29
William Saliba|Saliba|Francia|DEF|Arsenal|29
Mohamed Salah|Salah|Egipto|DEL|Trabzonspor|
Joan García|Joan García|España|POR|Barça|
Martin Ødegaard|Ødegaard|Noruega|MED|Arsenal|
David Raya|Raya|España|POR|Arsenal|
Unai Simón|Unai Simón|España|POR|Athletic Club|
Emiliano Martínez|Dibu|Argentina|POR|Chelsea|
Gianluigi Donnarumma|Donnarumma|Italia|POR|Manchester City|
Alisson|Alisson|Brasil|POR|Liverpool|
Arda Güler|Güler|Turquía|MED|Real Madrid|
Nico Paz|Nico Paz|Argentina|MED|Como|
Florian Wirtz|Wirtz|Alemania|MED|Liverpool|
Jamal Musiala|Musiala|Alemania|MED|Bayern|
Joshua Kimmich|Kimmich|Alemania|MED|Bayern|
Cole Palmer|Palmer|Inglaterra|MED|Chelsea|
Dani Olmo|Olmo|España|MED|Barça|
Fermín López|Fermín|España|MED|Barça|
Anthony Gordon|Gordon|Inglaterra|DEL|Barça|
Jules Koundé|Koundé|Francia|DEF|Barça|
Nico Williams|Nico W.|España|DEL|Athletic Club|
Mikel Oyarzabal|Oyarzabal|España|DEL|Real Sociedad|
Álex Baena|Baena|España|MED|Atlético|
Cristian Romero|Cuti|Argentina|DEF|Atlético|
Yan Diomande|Diomande|Costa de Marfil|DEL|Real Madrid|
Enzo Fernández|Enzo|Argentina|MED|Manchester City|
Rayan Cherki|Cherki|Francia|MED|Manchester City|
Jérémy Doku|Doku|Bélgica|DEL|Manchester City|
Phil Foden|Foden|Inglaterra|MED|Manchester City|
Rúben Dias|Rúben Dias|Portugal|DEF|Manchester City|
Joško Gvardiol|Gvardiol|Croacia|DEF|Manchester City|
Elliot Anderson|Anderson|Inglaterra|MED|Manchester City|
Antoine Semenyo|Semenyo|Ghana|DEL|Manchester City|
Virgil van Dijk|Van Dijk|Países Bajos|DEF|Liverpool|
Alexander Isak|Isak|Suecia|DEL|Liverpool|
Dominik Szoboszlai|Szoboszlai|Hungría|MED|Liverpool|
Alexis Mac Allister|Mac Allister|Argentina|MED|Liverpool|
Bradley Barcola|Barcola|Francia|DEL|Liverpool|
Hugo Ekitike|Ekitike|Francia|DEL|Liverpool|
Viktor Gyökeres|Gyökeres|Suecia|DEL|Arsenal|
Martín Zubimendi|Zubimendi|España|MED|Arsenal|
Mikel Merino|Merino|España|MED|Arsenal|
Bruno Guimarães|Guimarães|Brasil|MED|Arsenal|
Kai Havertz|Havertz|Alemania|DEL|Arsenal|
Moisés Caicedo|Caicedo|Ecuador|MED|Chelsea|
Estêvão|Estêvão|Brasil|DEL|Chelsea|
João Pedro|João Pedro|Brasil|DEL|Chelsea|
Morgan Rogers|Rogers|Inglaterra|MED|Chelsea|
Marcus Rashford|Rashford|Inglaterra|DEL|Manchester United|
Victor Osimhen|Osimhen|Nigeria|DEL|Galatasaray|
Luka Modrić|Modrić|Croacia|MED|Milan|
Adrien Rabiot|Rabiot|Francia|MED|Milan|
Alessandro Bastoni|Bastoni|Italia|DEF|Inter|
Federico Dimarco|Dimarco|Italia|DEF|Inter|
Kevin De Bruyne|De Bruyne|Bélgica|MED|Napoli|
Scott McTominay|McTominay|Escocia|MED|Napoli|
Luis Suárez (Sporting)|Suárez|Colombia|DEL|Sporting|
Antonio Nusa|Nusa|Noruega|DEL|Leipzig|`.split('\n').map(row => {
  const [name, short, country, pos, club, balon] = row.split('|');
  return Object.freeze({id: slug(name), name: name.replace(/ \(.*\)$/, ''), short, country, pos, club, balon: Number(balon) || 0});
});
// Otras formas de decirlo o de escribirlo.
const ALSO = {'cristian-romero': 'cuti romero', 'emiliano-martinez': 'dibu martinez', 'cristiano-ronaldo': 'cr7 ronaldo', 'khvicha-kvaratskhelia': 'kvaratskhelia', 'fede-valverde': 'federico valverde', 'vinicius-junior': 'vini jr',
  'lionel-messi': 'leo messi', 'virgil-van-dijk': 'van dijk', 'gabriel-magalhaes': 'gabriel magalhaes', 'achraf-hakimi': 'hakimi', 'nico-williams': 'nico williams', 'lamine-yamal': 'yamal', 'ousmane-dembele': 'dembouz'};
const POS = {POR: 'Portero', DEF: 'Defensa', MED: 'Medio', DEL: 'Delantero'};
const FROM = {Inglaterra: 'inglés', Francia: 'francés', España: 'español', Argentina: 'argentino', Georgia: 'georgiano', Noruega: 'noruego', Marruecos: 'marroquí', Portugal: 'portugués', Brasil: 'brasileño', Uruguay: 'uruguayo', Bélgica: 'belga',
  Colombia: 'colombiano', Ecuador: 'ecuatoriano', México: 'mexicano', Senegal: 'senegalés', Egipto: 'egipcio', Turquía: 'turco', Alemania: 'alemán', Italia: 'italiano', Croacia: 'croata', Ghana: 'ghanés', 'Países Bajos': 'neerlandés',
  Suecia: 'sueco', Hungría: 'húngaro', Nigeria: 'nigeriano', Escocia: 'escocés', 'Costa de Marfil': 'marfileño'};

function flat(s) { return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim(); }
function slug(s) { return flat(s).replace(/ /g, '-'); }
const line = (v, max = 400) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const BY_ID = new Map(PLAYERS.map(p => [p.id, p]));
const BOOK = PLAYERS.map(p => ({p, names: [flat(p.name), flat(p.short), ...(ALSO[p.id] ? [ALSO[p.id]] : [])], all: ' ' + flat([p.name, p.short, ALSO[p.id], p.country, p.club, POS[p.pos]].join(' '))}));
const byId = id => BY_ID.get(id) || null;
// Lo que se escribe en el buscador: nombre, club o país. Primero, quien empieza así.
function search(text) {
  const q = flat(text);
  if (!q) return [...PLAYERS];
  return BOOK.filter(b => b.all.includes(' ' + q)).map((b, i) => ({b, i, r: b.names.includes(q) ? 0 : b.names.some(n => (' ' + n).includes(' ' + q)) ? 1 : 2})).sort((x, y) => x.r - y.r || x.i - y.i).map(x => x.b.p);
}
// Un nombre concreto («Yamal», «Vini Jr»): solo si no hay duda de quién es.
function find(text) {
  const q = flat(text);
  if (q.length < 3) return null;
  const same = BOOK.filter(b => b.names.includes(q));
  if (same.length === 1) return same[0].p;
  const part = BOOK.filter(b => b.names.some(n => (' ' + n + ' ').includes(' ' + q + ' ')));
  return part.length === 1 ? part[0].p : null;
}
const LOW = new Set(['de', 'del', 'la', 'van', 'von', 'der', 'den', 'da', 'dos', 'di']);
// Quien no está en la lista: con su nombre basta; país y club son opcionales.
function custom(name, more = {}) {
  let full = line(name, 40);
  if (full === full.toLowerCase() || full === full.toUpperCase()) full = full.toLowerCase().split(' ').map((w, i) => i && LOW.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const words = full.split(' ');
  return {id: 'otro-' + slug(full), name: full, short: full.length <= 12 ? full : words.length > 2 && LOW.has(words.at(-2).toLowerCase()) ? words.slice(-2).join(' ') : words.at(-1), country: '', pos: '', club: '', balon: 0, ...more, propio: true};
}

/* ---------- qué cuenta cada foto ----------
 * La curiosidad hasta el final, como en los Power Rankings: la primera foto dice quién se
 * queda fuera, cada una deja una pista de la siguiente y el podio no se dice antes. Todo sale
 * de la lista y del Balón de Oro; lo que se escriba en pkg.fotos manda. */
const ORD = n => n + '.º';
const mine = pkg => line(pkg.dueno, 40) ? 'el top 10 de ' + line(pkg.dueno, 40) : 'nuestro top 10';
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
const facts = p => [p.country, p.club].map(v => line(v, 40)).filter(Boolean).join(' · ');
const clue = p => p?.pos && FROM[p.country] ? POS[p.pos].toLowerCase() + ' ' + FROM[p.country] : '';
// Los que se quedan fuera, del más sonado al menos: por el Balón de Oro y, si no, por la lista.
function missing(pkg) {
  const ids = new Set(pkg.jugadores.map(p => p?.id));
  return PLAYERS.filter(p => !ids.has(p.id)).sort((a, b) => (a.balon || 99) - (b.balon || 99));
}
function story(pkg) {
  if (pkg.listas) return gala(pkg);
  const own = pkg.fotos || {}, out = byId(own.fuera) && !pkg.jugadores.some(p => p?.id === own.fuera) ? byId(own.fuera) : missing(pkg)[0];
  return {fuera: out, propio: Boolean(line(own.titulo)), titulo: line(own.titulo, 160) || out.short + ', fuera de' + (line(pkg.dueno) ? 'l top 10 de ' + line(pkg.dueno, 40) : ' ' + mine(pkg)),
    linea: out.balon ? 'Fue ' + ORD(out.balon) + ' en el ' + BALON + '.' : facts(out), pregunta: line(own.pregunta, 160) || '¿A quién moverías?'};
}
/* ---------- varias listas ---------- */
const names = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' y ' + list.at(-1);
// Cada jugador nombrado, con su puesto en cada lista (0 si no está).
function ranks(pkg) {
  const seen = new Map();
  pkg.listas.forEach((l, i) => l.jugadores.forEach((p, k) => { if (!p) return; const e = seen.get(p.id) || {p, at: pkg.listas.map(() => 0)}; e.at[i] = k + 1; seen.set(p.id, e); }));
  return seen;
}
/* La suma: 10 puntos al 1.º de cada lista, 9 al 2.º… 1 al 10.º. Si empatan, va antes el que está
 * en más listas, luego el que llegó más arriba en una y, si sigue igual, el del Balón de Oro.
 * Vale con listas a medias. → [{p, at: [puesto en cada lista], votos: [puntos de cada uno], puntos}] */
function sum(listas) {
  const seen = ranks({listas: listas.map(l => ({jugadores: l.jugadores}))}), best = e => Math.min(...e.at.filter(Boolean)), on = e => e.at.filter(Boolean).length;
  return [...seen.values()].map(e => { const votos = e.at.map(n => n ? 11 - n : 0); return {...e, votos, puntos: votos.reduce((a, b) => a + b, 0)}; })
    .sort((a, b) => b.puntos - a.puntos || on(b) - on(a) || best(a) - best(b) || (a.p.balon || 99) - (b.p.balon || 99) || a.p.name.localeCompare(b.p.name));
}
const RULE = '10 puntos al 1.º, 9 al 2.º… y 1 al 10.º';
// Lo que falta para poder dibujarlo.
function problem(pkg) {
  if (pkg.listas) { for (const l of pkg.listas) { const wrong = problem({jugadores: l.jugadores}); if (wrong) return l.nombre + ': ' + wrong; } return pkg.listas.length < 2 ? 'Hacen falta al menos dos listas.' : ''; }
  const gaps = Array.from({length: 10}, (_, i) => line(pkg.jugadores?.[i]?.name) ? 0 : i + 1).filter(Boolean);
  if (gaps.length) return gaps.length === 10 ? 'Elige a los diez jugadores.' : gaps.length === 1 ? 'Falta el jugador del ' + gaps[0] + '.' : 'Faltan ' + gaps.length + ' jugadores.';
  return new Set(pkg.jugadores.map(p => p.id)).size < 10 ? 'Hay un jugador repetido.' : '';
}

/* ---------- dibujos ---------- */
const kit = window.CamRedaccionSlides?.kit;
const NAVY = '#021B43', DEEP = '#123A73', GOLD = '#FABC55', INK = '#F3EBDD', SOFT = '#D5D2CB', MUTED = '#A9B9C6';
// La camiseta de la quiniela, el laurel y la greca: los mismos trazos de las notas del partido.
const TEE = 'M41 5L13 16L0 43L19 53L25 46V99H95V46L101 53L120 43L107 16L79 5C74 18 46 18 41 5Z', TEE_H = 104 / 120;
const STEM = 'M60 69C34 56 20 33 21 9', LEAVES = 'M23 25C9 23 10 13 12 8C23 12 25 17 23 25ZM24 32C23 18 31 15 36 14C37 25 32 31 24 32ZM30 43C14 43 12 35 12 29C24 29 29 35 30 43ZM35 49C29 35 35 29 41 26C46 37 42 45 35 49ZM45 58C29 60 24 53 22 47C34 43 42 48 45 58ZM49 60C40 49 44 40 49 36C57 45 57 54 49 60ZM61 69C48 75 39 70 35 65C45 57 56 61 61 69Z';
const HANDLE = {post: '@cam_sports_club', tiktok: '@cam.sports.club'};
const scaleOf = F => F.landscape ? 1 : (F.r - F.l) / 912;

function branch(c, x, y, s, flip) {
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
  c.strokeStyle = c.fillStyle = GOLD; c.lineWidth = 4; c.lineCap = 'butt'; c.stroke(new Path2D(STEM)); c.fill(new Path2D(LEAVES)); c.restore();
}
/* La espalda de la camiseta: arriba el apellido y, grande, el puesto. Devuelve su alto.
 * 'oro' ya se sabe · 'falta' punteada, por descubrir · 'fuera' solo el contorno. */
function shirt(c, cx, y, w, {name = '', n = '', kind = 'oro', laurel = false} = {}) {
  const {FONT} = kit, s = w / 120, gold = kind === 'oro', color = gold ? NAVY : kind === 'fuera' ? INK : GOLD;
  c.save(); c.translate(cx - w / 2, y); c.scale(s, s);
  if (laurel) { branch(c, -60, 8, 1.3, false); branch(c, 180, 8, 1.3, true); }
  c.lineJoin = 'round';
  if (gold) { c.fillStyle = GOLD; c.fill(new Path2D(TEE)); }
  c.strokeStyle = gold ? GOLD : color; c.lineWidth = w > 300 ? 3 : 4.5; if (kind === 'falta') c.setLineDash([11, 6.5]); c.stroke(new Path2D(TEE)); c.setLineDash([]);
  c.fillStyle = color; c.textAlign = 'center';
  const label = line(name, 24).toUpperCase(), number = String(n);
  if (label) {
    let size = 13; c.font = FONT.name(size);
    while (size > 5 && c.measureText(label).width > 70) { size -= .25; c.font = FONT.name(size); }
    c.fillText(label, 60, 33 + size * .36);
  }
  if (number) {
    const word = !/^(\d+|\?)$/.test(number); let size = word ? 24 : label ? 50 : 54; c.font = FONT.name(size);
    while (size > 10 && c.measureText(number).width > 62) { size -= 1; c.font = FONT.name(size); }
    c.fillText(number, 60, (label ? 67 : 60) + size * .36);
  }
  c.restore();
  return w * TEE_H;
}
function greca(c, x, y, w, hgt) {
  const n = Math.round(w / (hgt * 1.2)), step = w / n, k = hgt / 20;
  c.save(); c.strokeStyle = GOLD; c.lineWidth = 2.6 * k; c.lineJoin = 'miter'; c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = x + i * step, q = step / 24;
    c.moveTo(a, y + 18 * k); c.lineTo(a + 20 * q, y + 18 * k); c.lineTo(a + 20 * q, y + 2 * k); c.lineTo(a + 6 * q, y + 2 * k); c.lineTo(a + 6 * q, y + 12 * k); c.lineTo(a + 13 * q, y + 12 * k); c.lineTo(a + 13 * q, y + 8 * k);
  }
  c.stroke(); c.restore();
}
// Renglones parejos, sin una palabra suelta al final.
function even(c, text, width) {
  const lines = kit.wrap(c, text, width);
  if (lines.length < 2) return lines;
  let lo = width * .5, hi = width;
  for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2, l = kit.wrap(c, text, mid); if (l.length > lines.length || l.some(x => c.measureText(x).width > mid + 1)) lo = mid; else hi = mid; }
  return kit.wrap(c, text, hi);
}
// Un texto centrado que se achica hasta caber. Devuelve dónde termina.
function block(c, text, cx, y, width, font, max, min, rows, lh, color) {
  if (!text) return y;
  const f = kit.fitWrap(c, text, width, font, max, min, rows); c.font = font(f.size);
  const lines = f.lines.length <= rows ? even(c, text, width) : f.lines;
  c.fillStyle = color; c.textAlign = 'center'; lines.forEach((l, i) => c.fillText(l, cx, y + f.size * (.84 + i * lh)));
  return y + lines.length * f.size * lh;
}
function one(c, text, cx, y, width, font, max, min, color) {
  const f = kit.fitLine(c, text, width, font, max, min); c.font = font(f.size); c.fillStyle = color; c.textAlign = 'center'; c.fillText(f.text, cx, y); return f.size;
}
// Fondo, logo, rótulo y pie con las diez camisetas que se van llenando.
function sheet(F, pkg, known, back) {
  const {canvas, c} = kit.canvasFor(F), {FONT} = kit, u = scaleOf(F), cx = (F.l + F.r) / 2;
  c.fillStyle = NAVY; c.fillRect(0, 0, F.w, F.h); back?.(c);
  greca(c, F.l, F.foot - 54 * u, F.r - F.l, 20 * u);
  c.font = FONT.sans(22 * u); c.fillStyle = MUTED; kit.drawSpaced(c, kit.SITE, F.l, F.foot, 2.4 * u, 'left');
  const w = 27 * u, gap = 8 * u, s = w / 120;
  for (let n = 10; n >= 1; n--) {
    c.save(); c.translate(F.r - n * w - (n - 1) * gap, F.foot - w * TEE_H + 2 * u); c.scale(s, s); c.lineJoin = 'round';
    if (n >= known) { c.fillStyle = GOLD; c.fill(new Path2D(TEE)); } else { c.strokeStyle = MUTED; c.lineWidth = 9; c.stroke(new Path2D(TEE)); }
    c.restore();
  }
  const y = F.t - 8 * u + kit.drawLogo(c, cx, F.t - 8 * u, 150 * u) + 40 * u, said = ((pkg.listas ? 'El top 10 de los admins' : 'Top 10 del mundo') + (line(pkg.cuando) ? ' · ' + line(pkg.cuando, 40) : '')).toUpperCase(), label = window.camIdioma?.t(said) ?? said;   // se dibuja letra a letra: entera antes
  let size = 22 * u; c.font = FONT.sans(size); while (size > 12 * u && kit.spacedWidth(c, label, size * .18) > F.r - F.l) { size -= .5 * u; c.font = FONT.sans(size); }
  c.fillStyle = GOLD; kit.drawSpaced(c, label, cx, y, size * .18);
  return {canvas, c, u, cx, width: F.r - F.l, top: y + 34 * u, pill: F.foot - 138 * u, bottom: F.foot - 200 * u};
}
// El botón dorado dice qué viene; su línea sale por un borde y entra en la foto siguiente.
function button(S, F, text, {first, last} = {}) {
  const {c, u, cx, pill: y} = S, {FONT} = kit, arrow = last ? 0 : 74 * u;
  const f = kit.fitLine(c, text, F.r - F.l - 84 * u - arrow, FONT.name, (first ? 42 : 36) * u, 22 * u), h = (first ? 92 : 78) * u;
  c.font = FONT.name(f.size); const w = c.measureText(f.text).width + arrow + 84 * u;
  c.fillStyle = GOLD;
  if (!first) c.fillRect(0, y - 2 * u, cx - w / 2 + 4, 4 * u);
  if (!last) c.fillRect(cx + w / 2 - 4, y - 2 * u, F.w - cx - w / 2 + 4, 4 * u);
  kit.rounded(c, cx - w / 2, y - h / 2, w, h, h / 2); c.fill();
  c.fillStyle = NAVY; c.textAlign = 'left'; c.fillText(f.text, cx - w / 2 + 42 * u, y + f.size * .35);
  if (last) return;
  const x = cx + w / 2 - 40 * u, a = 15 * u; c.strokeStyle = NAVY; c.lineWidth = 5 * u; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x - 52 * u, y); c.lineTo(x, y); c.moveTo(x - a, y - a); c.lineTo(x, y); c.lineTo(x - a, y + a); c.stroke();
}
// La pista del siguiente, encima del botón.
function hint(S, pkg, n) {
  const t = clue(pkg.jugadores[n - 1]);
  if (!t) return S.bottom + 20 * S.u;
  one(S.c, 'Pista del ' + ORD(n) + ': ' + t, S.cx, S.bottom - 2 * S.u, S.width, kit.FONT.italic, 42 * S.u, 26 * S.u, GOLD);
  return S.bottom - 56 * S.u;
}

// 1. Quién se queda fuera, y las camisetas por descubrir.
function hook(F, pkg) {
  const S = sheet(F, pkg, 11), {c, u, cx, width} = S, t = story(pkg), {FONT} = kit, small = 192 * u, yy = S.bottom - 24 * u - small * TEE_H, w = 330 * u;
  let y = S.top + 10 * u;
  y += shirt(c, cx, y, w, {name: t.fuera.short, n: 'FUERA', kind: 'fuera'}) + 38 * u;
  y = block(c, t.titulo, cx, y, width, FONT.title, 100 * u, 54 * u, 3, 1.1, INK) + 14 * u;
  block(c, t.linea, cx, y, width, FONT.serif, 34 * u, 24 * u, 1, 1.4, SOFT);
  for (let n = 10, x = F.l + small / 2; x - small / 2 < F.w && n > 3; n--, x += small + 22 * u) shirt(c, x, yy, small, {n, kind: 'falta'});
  button(S, F, 'Mira el top 10 swipeando', {first: true});
  return S.canvas;
}
// 2 y 3. Del 10 al 7 y del 6 al 4: la camiseta, el nombre y de dónde es.
function group(F, pkg, from, to) {
  const S = sheet(F, pkg, to), {c, u, cx, width} = S, {FONT} = kit, floor = hint(S, pkg, to - 1);
  one(c, 'Del ' + from + ' al ' + to, cx, S.top + 62 * u, width, FONT.title, 80 * u, 50 * u, INK);
  const list = []; for (let n = from; n >= to; n--) list.push(n);
  const rows = [list.slice(0, 2), list.slice(2)], y0 = S.top + 104 * u, high = (floor - 14 * u - y0) / 2, w = Math.min(336 * u, (high - 104 * u) / TEE_H);
  rows.forEach((row, r) => row.forEach((n, i) => {
    const p = pkg.jugadores[n - 1], x = cx + (row.length > 1 ? (i ? 1 : -1) * width * .255 : 0), y = y0 + r * high, room = row.length > 1 ? width * .49 : width;
    const end = y + (pkg.listas ? (kitShirt(c, x, y, w, n, p.short), w * TEE_H) : shirt(c, x, y, w, {name: p.short, n}));
    one(c, p.name, x, end + 42 * u, room, FONT.name, 37 * u, 22 * u, INK);
    if (facts(p)) one(c, facts(p), x, end + 80 * u, room, FONT.serif, 27 * u, 18 * u, MUTED);
  }));
  button(S, F, 'Swipe para ver el ' + ORD(to - 1));
  return S.canvas;
}
// 4, 5 y 6. El podio, uno por foto: su camiseta gigante, su frase y su lugar en el Balón de Oro.
function star(F, pkg, n) {
  const S = sheet(F, pkg, n), {c, u, cx, width} = S, {FONT} = kit, p = pkg.jugadores[n - 1], first = n === 1;
  const floor = first ? S.bottom + 26 * u : hint(S, pkg, n - 1), text = line(p.frase, 600), size = first ? 460 : text ? 520 : 610;
  const gold = p.balon ? 'En el Balón de Oro fue ' + ORD(p.balon) : '';
  const space = floor - S.top, below = (112 + (facts(p) ? 48 : 0) + (gold ? 54 : 0) + (text ? 190 : 0)) * u, w = Math.min(size * u, (space - below - 24 * u) / TEE_H, first ? width * .56 : width);
  const free = Math.max(0, space - below - w * TEE_H);
  let y = S.top + Math.min(free * .4, 70 * u);
  y += shirt(c, cx, y, w, {name: p.short, n, laurel: first}) + Math.min(28 * u + free * .25, 60 * u);
  one(c, p.name, cx, y + 66 * u, width, FONT.title, 88 * u, 46 * u, INK); y += 104 * u;
  if (facts(p)) { one(c, facts(p), cx, y + 26 * u, width, FONT.serif, 32 * u, 22 * u, MUTED); y += 50 * u; }
  if (gold) { one(c, gold, cx, y + 34 * u, width, FONT.italic, 36 * u, 24 * u, GOLD); y += 60 * u; }
  if (text) {
    const room = floor - y - 10 * u; let f = 44 * u, rows = [];
    for (; f > 20 * u; f -= u) { c.font = FONT.serif(f); rows = kit.wrap(c, text, width - 30 * u); if (rows.length * f * 1.4 <= room && rows.length <= 5) break; }
    c.font = FONT.serif(f); block(c, text, cx, y + 14 * u, width - 30 * u, FONT.serif, f, f * .6, Math.max(1, Math.floor(room / (f * 1.4))), 1.4, INK);
  }
  button(S, F, first ? 'Mira los diez juntos' : 'Swipe para ver el ' + ORD(n - 1));
  return S.canvas;
}
// 7 y 8. La pirámide: los diez juntos, y la misma vacía para que cada uno haga la suya.
function pyramid(c, u, cx, y, width, high, pkg) {
  const {FONT} = kit, step = high / 4, w = Math.min((step - 50 * u) / TEE_H, width / 4 - 30 * u);
  let n = 1;
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++, n++) {
    const x = cx + (i - r / 2) * width / 4, at = y + r * step, p = pkg?.jugadores[n - 1];
    shirt(c, x, at, w, {n, kind: p ? 'oro' : 'falta', laurel: Boolean(p) && n === 1});
    const base = at + w * TEE_H;
    if (p) one(c, p.short, x, base + 34 * u, width / 4 - 10 * u, FONT.name, 30 * u, 17 * u, INK);
    else { c.fillStyle = INK; c.fillRect(x - w * .52, base + 36 * u, w * 1.04, 2.5 * u); }
  }
}
function all(F, pkg) {
  const S = sheet(F, pkg, 1), {c, u, cx, width} = S;
  const y = block(c, story(pkg).pregunta, cx, S.top + 4 * u, width, kit.FONT.title, 84 * u, 46 * u, 2, 1.12, INK) + 22 * u;
  pyramid(c, u, cx, y, width, S.bottom + 12 * u - y, pkg);
  button(S, F, 'Ahora haz el tuyo');
  return S.canvas;
}
function blank(F, pkg, format) {
  const S = sheet(F, pkg, 11), {c, u, cx, width} = S, {FONT} = kit;
  let y = block(c, 'Mi top 10 del mundo', cx, S.top + 4 * u, width, FONT.title, 84 * u, 46 * u, 1, 1.12, INK) + 6 * u;
  y = block(c, 'Haz captura y escribe a tus diez', cx, y, width, FONT.serif, 32 * u, 22 * u, 1, 1.4, SOFT) + 20 * u;
  pyramid(c, u, cx, y, width, S.bottom + 12 * u - y, null);
  button(S, F, 'Etiqueta a ' + (HANDLE[format] || HANDLE.post), {last: true});
  return S.canvas;
}
/* Una sola foto con los diez, para quien comparte el suyo o el de su grupo (con sus puntos): la misma escena
   que en la web, ya encendida. */
const CLOTH = [['#FABC55', 'rgba(150,88,10,.30)', '#FFF1CF'], ['#DCE4EC', 'rgba(52,78,106,.24)', '#8FA4BA'], ['#D99058', 'rgba(104,46,12,.30)', '#F8D9BC'], ['#F3EBDD', 'rgba(112,88,46,.18)', '#E0A53F']];
function kitShirt(c, cx, y, w, n, name = '') {
  const [cloth, shade, trim] = CLOTH[Math.min(n, 4) - 1], s = w / 120;
  c.save(); c.translate(cx - w / 2, y); c.scale(s, s); c.lineJoin = 'round';
  for (const [d, color] of [[TEE, cloth], [SHADE, shade], [NECK, 'rgba(2,27,67,.62)'], [TRIM, trim]]) { c.fillStyle = color; c.fill(new Path2D(d)); }
  c.strokeStyle = 'rgba(2,27,67,.30)'; c.lineWidth = 2; c.stroke(new Path2D(SEAM));
  c.fillStyle = NAVY; c.textAlign = 'center'; const label = line(name, 24).toUpperCase();
  if (label) { let size = 12; c.font = kit.FONT.name(size); while (size > 5 && c.measureText(label).width > 64) { size -= .25; c.font = kit.FONT.name(size); } c.fillText(label, 60, 38 + size * .36); }
  c.font = kit.FONT.name(n === 10 ? 42 : 46); c.fillText(String(n), 60, label ? 87 : 77); c.restore();
}
function single(F, pkg) {
  // Una historia deja libre menos sitio que TikTok: solo la barra de arriba y la de responder.
  if (F.h > 1500) F = {...F, l: 84, r: 996, t: 232, foot: 1676};
  const {canvas, c} = kit.canvasFor(F), {FONT} = kit, u = scaleOf(F), cx = (F.l + F.r) / 2, width = F.r - F.l, t = s => window.camIdioma?.t(s) ?? s, who = line(pkg.dueno, 60), scored = pkg.puntos, STEP = '#0F3566';
  // Arriba, lo que se lee; debajo, la escena, hasta el borde de la foto.
  const logoY = F.t - 8 * u, probe = logoY + 150 * u * .51 + 40 * u, titleY = probe + 30 * u;
  c.fillStyle = NAVY; c.fillRect(0, 0, F.w, F.h);
  const big = (scored ? 66 : 76) * u; c.font = FONT.title(big);
  const title = who ? scored ? who : t('Los diez de ' + who) : t('Mis diez mejores del mundo'), fit = kit.fitWrap(c, title, width, FONT.title, big, 40 * u, 1), top = titleY + fit.lines.length * fit.size * 1.12 + (scored ? 50 : 62) * u;
  const label = (scored ? 74 : 52) * u, bottom = F.foot - (scored && F.h < 1500 ? 112 : 128) * u, cell = width / 4, k = width * (scored && F.h < 1500 ? .37 : .43) / 168, temple = 110 * k, room = bottom - top - temple - 3 * (label + 12 * u) - label;
  const w = Math.min(158 * u, room / (3 * TEE_H)), tall = w * TEE_H, row = tall + label + 12 * u + Math.min(46 * u, Math.max(0, room - 3 * tall) / 4), y0 = bottom - label - tall - 3 * row, sun = y0 + tall - 52 * k, disc = 98 * k;
  // El cielo: rayos, disco, montes y estrellas.
  c.save(); c.translate(cx, sun); c.fillStyle = 'rgba(58,118,190,.26)';
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * disc * 1.1, Math.sin(a) * disc * 1.1); c.lineTo(Math.cos(a - .02) * F.h, Math.sin(a - .02) * F.h); c.lineTo(Math.cos(a + .12) * F.h, Math.sin(a + .12) * F.h); c.lineTo(Math.cos(a + .1) * disc * 1.1, Math.sin(a + .1) * disc * 1.1); c.fill(); }
  c.fillStyle = '#123F78'; c.beginPath(); c.arc(0, 0, disc, 0, 7); c.fill(); c.strokeStyle = GOLD; c.lineWidth = 3 * u; c.stroke(); c.restore();
  // Detrás del título, liso: los rayos no estorban lo que se lee.
  const veil = c.createLinearGradient(0, titleY, 0, top + 10 * u); veil.addColorStop(0, NAVY); veil.addColorStop(.72, NAVY); veil.addColorStop(1, 'rgba(2,27,67,0)'); c.fillStyle = veil; c.fillRect(0, 0, F.w, top + 10 * u);
  c.fillStyle = '#0A2A57'; c.beginPath(); c.moveTo(0, F.h); [[0, .62], [.1, .4], [.17, .56], [.27, .3], [.38, .62], [.62, .62], [.73, .3], [.84, .56], [.91, .4], [1, .62]].forEach(([x, v]) => c.lineTo(x * F.w, y0 + row * (.55 + v * 1.5))); c.lineTo(F.w, F.h); c.fill();
  const rnd = kit.seeded(10); c.fillStyle = INK; for (let i = 0; i < 46; i++) { const x = rnd() * F.w, y = top + rnd() * row * 1.7; if (Math.abs(x - cx) < disc * 1.15) continue; c.globalAlpha = .35 + rnd() * .55; c.beginPath(); c.arc(x, y, (1.2 + rnd() * 2.2) * u, 0, 7); c.fill(); } c.globalAlpha = 1;
  // Los escalones, del de abajo al de arriba.
  c.strokeStyle = GOLD; c.lineWidth = 4 * u;
  for (let r = 3; r >= 0; r--) { const half = r === 3 ? F.w : width * [.225, .345, .465][r], y = y0 + r * row + tall + 6 * u, h = r === 3 ? F.h - y + 20 : row + 3 * u; c.fillStyle = STEP; c.fillRect(cx - half, y, half * 2, h); c.beginPath(); c.moveTo(cx - half, y + h); c.lineTo(cx - half, y); c.lineTo(cx + half, y); c.lineTo(cx + half, y + h); c.stroke(); }
  for (const r of [1, 2]) for (const side of [-1, 1]) {
    const q = 1.25 * u, x = cx + side * width * [0, .285, .405][r], y = y0 + r * row + tall + 4 * u; c.save(); c.translate(x - 15 * q, y - 50 * q); c.scale(q, q);
    c.fillStyle = '#F28C3A'; c.fill(new Path2D('M15 1C17 8 24 11 24 19A9 9 0 0 1 6 19C6 14 9 13 10 8C12 9 13 11 13 13C15 10 16 6 15 1Z')); c.fillStyle = '#FFE3A3'; c.fill(new Path2D('M15 12C16 16 19 17 19 21A4 4 0 0 1 11 21C11 18 14 17 15 12Z')); c.fillStyle = GOLD; c.fill(new Path2D('M3 27H27C27 34 22 37 18 38V44H22V50H8V44H12V38C8 37 3 34 3 27Z')); c.restore();
  }
  { // El templo, sobre el primer escalón.
    c.save(); c.translate(cx - 84 * k, y0 + tall + 5 * u - 112 * k); c.scale(k, k); c.lineJoin = 'round';
    c.fillStyle = STEP; c.fill(new Path2D('M4 38 84 4 164 38Z')); c.strokeStyle = GOLD; c.lineWidth = 2.5; c.stroke(new Path2D('M4 38 84 4 164 38Z'));
    c.fillStyle = INK; c.fill(new Path2D('M6 38H162V46H6ZM12 46H36V51H12ZM132 46H156V51H132ZM15 51H33V106H15ZM135 51H153V106H135ZM11 106H37V112H11ZM131 106H157V112H131Z')); c.strokeStyle = '#C4B48F'; c.lineWidth = 1.4; c.stroke(new Path2D('M20 53V104M24 53V104M28 53V104M140 53V104M144 53V104M148 53V104'));
    for (const f of [1, -1]) { c.save(); c.translate(84, 27); c.scale(.21 * f, .21); c.translate(-66, -48); c.strokeStyle = c.fillStyle = GOLD; c.lineWidth = 5; c.stroke(new Path2D(STEM)); c.fill(new Path2D(LEAVES)); c.restore(); } c.restore();
  }
  let n = 1;
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++, n++) {
    const x = cx + (i - r / 2) * cell, y = y0 + r * row, p = pkg.jugadores[n - 1]; kitShirt(c, x, y, w, n); if (!p) continue;
    const base = y + tall + 6 * u; one(c, p.short, x, base + 37 * u, cell - 12 * u, FONT.name, 29 * u, 17 * u, INK);
    if (scored) one(c, pkg.puntos[n - 1] + (pkg.puntos[n - 1] === 1 ? ' punto' : ' puntos'), x, base + 67 * u, cell - 12 * u, FONT.serif, 23 * u, 15 * u, '#C6D1DE');
  }
  kit.drawLogo(c, cx, logoY, 150 * u);
  c.font = FONT.sans(22 * u); c.fillStyle = GOLD; kit.drawSpaced(c, t('TOP 10 DEL MUNDO'), cx, probe, 4 * u);
  c.font = FONT.title(fit.size); c.fillStyle = INK; c.textAlign = 'center'; fit.lines.forEach((l, i) => c.fillText(l, cx, titleY + fit.size * (.84 + i * 1.12)));
  one(c, scored ? RULE : '¿A quién moverías?', cx, titleY + fit.lines.length * fit.size * 1.12 + (scored ? 24 : 30) * u, width, scored ? FONT.serif : FONT.italic, (scored ? 28 : 40) * u, 20 * u, scored ? SOFT : GOLD);
  // El pie: la greca, la dirección y la invitación.
  const px = F.r, py = F.foot - 40 * u, f = kit.fitLine(c, t('Arma el tuyo'), width / 2, FONT.name, 30 * u, 20 * u); c.font = FONT.name(f.size); const pw = c.measureText(f.text).width + 56 * u;
  greca(c, F.l, F.foot - 92 * u, width - pw - 34 * u, 20 * u); c.font = FONT.sans(22 * u); c.fillStyle = '#C6D1DE'; kit.drawSpaced(c, kit.SITE, F.l, F.foot - 18 * u, 2.4 * u, 'left');
  c.fillStyle = GOLD; kit.rounded(c, px - pw, py - 36 * u, pw, 72 * u, 36 * u); c.fill(); c.fillStyle = NAVY; c.textAlign = 'left'; c.font = FONT.name(f.size); c.fillText(f.text, px - pw + 28 * u, py + f.size * .35);
  return canvas;
}
/* ---------- la gala: el top 10 de los admins (30 dic) ----------
 * Eduard: «que sea un poco nuestro balón de oro, pon los puntos que decidieron al mejor hasta el final
 * y que haya un 3, 2, 1». Se cuenta la suma, del 10 al 1: el podio va de foto en foto por una escalera
 * que sube (bronce, plata y oro) y los puntos solo salen después del número 1. */
const RISE = [450, 402, 354];                      // alto del escalón del 1, el 2 y el 3, desde el botón
const METAL = {2: '#DCE4EC', 3: '#D99058'}, STEP = '#0F3566';
const ranking = pkg => sum(pkg.listas).slice(0, 10).map(e => ({...e.p, frase: '', dice: said(pkg, e)}));
// Lo que dijo de él el admin que más arriba lo puso, si alguno escribió su porqué.
function said(pkg, e) {
  const own = pkg.listas.map((l, i) => ({nombre: l.nombre, at: e.at[i], frase: line(e.at[i] && l.jugadores[e.at[i] - 1].frase, 300)})).filter(x => x.frase).sort((a, b) => a.at - b.at)[0];
  return own ? {nombre: own.nombre, frase: own.frase} : null;
}
// Por cuánto ganó y, si empataron, por qué va antes: el mismo orden de sum().
function verdict(list) {
  const [a, b] = list, on = e => e.at.filter(Boolean).length, best = e => Math.min(...e.at.filter(Boolean));
  if (!b || a.puntos > b.puntos) return {titulo: a.p.short + ' ganó por ' + pts(a.puntos - (b?.puntos || 0)), linea: RULE};
  const why = on(a) !== on(b) ? 'está en más listas' : best(a) !== best(b) ? 'llegó más arriba en una lista' : (a.p.balon || 99) !== (b.p.balon || 99) ? 'quedó mejor en el Balón de Oro' : '';
  return {titulo: 'Empate a ' + pts(a.puntos), linea: why ? 'Va antes ' + a.p.short + ': ' + why : RULE};
}
function gala(pkg) {
  const own = pkg.fotos || {}, titulo = line(own.titulo, 160);
  return {fuera: null, propio: Boolean(titulo), titulo: titulo || '¿Quién gana nuestro Balón de Oro?', linea: 'Votan ' + names(pkg.listas.map(l => l.nombre)), pregunta: '¿A quién le das el tuyo?'};
}
// El escalón: de borde a borde, para que siga en la foto de al lado. `from`: a qué altura venía la anterior.
function step(c, F, u, y, from = y) {
  c.fillStyle = STEP; c.fillRect(0, y, F.w, F.h - y);
  c.strokeStyle = GOLD; c.lineWidth = 4 * u; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(0, from); c.lineTo(0, y); c.lineTo(F.w, y); c.stroke();
}
function stars(c, F, top, floor, u, clear) {
  const rnd = kit.seeded(10); c.save(); c.fillStyle = INK;
  for (let i = 0; i < 54; i++) { const x = rnd() * F.w, y = top + rnd() * (floor - top) * .92, r = (1.2 + rnd() * 2.2) * u; c.globalAlpha = .3 + rnd() * .5; if (Math.abs(x - F.w / 2) < clear) continue; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  c.restore();
}
function rays(c, F, cx, cy, disc, floor) {
  const near = disc * 1.08, far = F.w + F.h, at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  c.save(); c.beginPath(); c.rect(0, 0, F.w, floor); c.clip(); c.translate(cx, cy); c.fillStyle = 'rgba(58,118,190,.26)';
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; c.beginPath(); c.moveTo(...at(a, near)); c.lineTo(...at(a - .02, far)); c.lineTo(...at(a + .12, far)); c.lineTo(...at(a + .1, near)); c.fill(); }
  c.restore();
}
/* El podio por descubrir, 2 · 1 · 3, sobre la línea del suelo. */
const TEE_W = .74;
function blocks(c, cx, floor, w, u, high) {
  const tee = w * TEE_W, tall = tee * TEE_H;
  for (const [n, side, part] of [[2, -1, .62], [3, 1, .38], [1, 0, 1]]) {
    const x = cx + side * w, y = floor - high * part;
    c.fillStyle = STEP; c.fillRect(x - w / 2, y, w, high * part); c.strokeStyle = GOLD; c.lineWidth = 4 * u; c.lineJoin = 'miter'; c.strokeRect(x - w / 2, y, w, high * part);
    c.fillStyle = METAL[n] || GOLD; c.textAlign = 'center'; const size = Math.min(high * .3, w * .46); c.font = kit.FONT.name(size); c.fillText(String(n), x, y + high * .19 + size * .36);
    shirt(c, x, y - tall - 6 * u, tee, {n: '?', kind: 'falta', laurel: false});
    if (n === 1) for (const flip of [false, true]) branch(c, x + (flip ? 1 : -1) * tee * .98, y - tall - 2 * u, tee / 120 * 1.3, flip);
  }
}
// 1. La pregunta de la noche y el podio, con las camisetas por descubrir.
function opening(F, pkg) {
  const t = gala(pkg), u = scaleOf(F), floor = F.foot - 138 * u - 96 * u;
  const S = sheet(F, pkg, 11, c => { stars(c, F, F.t, floor, u, 345 * u); step(c, F, u, floor); }), {c, cx, width} = S, {FONT} = kit;
  let y = block(c, t.titulo, cx, S.top + 16 * u, width, FONT.title, 100 * u, 56 * u, 3, 1.1, INK) + 14 * u;
  one(c, t.linea, cx, y + 36 * u, width, FONT.italic, 42 * u, 26 * u, GOLD); y += 70 * u;
  // Lo que queda hasta el suelo: el laurel, las camisetas y los tres bloques.
  const w = Math.min(width / 3.1, (floor - y) / (TEE_W * TEE_H + .95));
  blocks(c, cx, floor, w, u, Math.min(w * .92, floor - y - w * TEE_W * TEE_H - 10 * u));
  button(S, F, 'Mira el top 10 swipeando', {first: true});
  return S.canvas;
}
// 4, 5 y 6. Tres, dos, uno: la escalera sube, y en el 1 amanece y sale el laurel.
function podium(F, pkg, n, ten) {
  const u = scaleOf(F), pill = F.foot - 138 * u, lift = ten.slice(0, 3).some(p => p.dice) ? 96 * u : 0, at = k => pill - RISE[k - 1] * u - lift, floor = at(n), cx = (F.l + F.r) / 2, first = n === 1, p = ten[n - 1], {FONT} = kit;
  const head = F.t - 8 * u + 150 * u * .51 + 74 * u + (first ? 88 : 96) * u, tee = Math.min((first ? 456 : n === 2 ? 486 : 470) * u, (floor - head - 26 * u) / TEE_H), tall = tee * TEE_H, top = floor - tall - 5 * u;
  const S = sheet(F, pkg, n, c => {
    if (first) rays(c, F, cx, top + tall * .5, tee * .62, floor); else stars(c, F, F.t, floor, u, 345 * u);
    step(c, F, u, floor, n < 3 ? at(n + 1) : floor);
  }), {c, width} = S;
  one(c, first ? 'El mejor del mundo' : n === 2 ? 'Segundo' : 'Tercero', cx, S.top + 62 * u, width, FONT.title, (first ? 84 : 76) * u, 44 * u, first ? GOLD : METAL[n]);
  if (first) for (const flip of [false, true]) branch(c, cx + (flip ? 1 : -1) * tee * .97, floor - tall * .98, tee / 120 * 1.3, flip);
  kitShirt(c, cx, top, tee, n, p.short);
  // En el escalón, grabado: quién es, de dónde y qué lugar tuvo en el otro. Del 1 no se da ni una pista.
  const end = n < 3 ? S.bottom + 20 * u : hint(S, {jugadores: ten}, 2), gold = p.balon ? (p.balon === n ? 'También fue ' : 'Fue ') + ORD(p.balon) + ' en el ' + BALON : '';
  const rows = (92 + (facts(p) ? 48 : 0) + (gold ? 50 : 0)) * u, room = end - floor - 20 * u, text = p.dice ? '«' + p.dice.frase + '» ' + p.dice.nombre : '';
  let f = 34 * u, said2 = 0;
  if (text) for (; f > 16 * u; f -= u) { c.font = FONT.serif(f); said2 = kit.wrap(c, text, width - 20 * u).length * f * 1.35 + 26 * u; if (said2 <= room - rows) break; }
  let y = floor + 20 * u + Math.min(Math.max(0, room - rows - said2) * .45, 60 * u);
  one(c, p.name, cx, y + 70 * u, width, FONT.title, (first ? 96 : 84) * u, 46 * u, INK); y += 92 * u;
  if (facts(p)) { one(c, facts(p), cx, y + 30 * u, width, FONT.serif, 32 * u, 22 * u, SOFT); y += 48 * u; }
  if (gold) { one(c, gold, cx, y + 32 * u, width, FONT.italic, 34 * u, 24 * u, GOLD); y += 50 * u; }
  if (text) block(c, text, cx, y + 16 * u, width - 20 * u, FONT.serif, f, f * .6, Math.max(1, Math.floor((end - y - 14 * u) / (f * 1.35))), 1.35, INK);
  button(S, F, first ? 'Swipe para ver los puntos' : n === 2 ? '¿Quién es el 1? Swipe' : 'Swipe para ver el 2.º');
  return S.canvas;
}
// 7. Los puntos que lo decidieron: lo que dio cada uno y la suma.
function points(F, pkg) {
  const S = sheet(F, pkg, 1), {c, u, cx, width} = S, {FONT} = kit, list = sum(pkg.listas).slice(0, 10), v = verdict(list), N = pkg.listas.length;
  one(c, v.titulo, cx, S.top + 64 * u, width, FONT.title, 84 * u, 40 * u, INK);
  one(c, v.linea, cx, S.top + 114 * u, width, FONT.serif, 31 * u, 20 * u, SOFT);
  const y0 = S.top + 146 * u, head = 44 * u, room = S.bottom + 24 * u - y0 - head, row = room / (list.length + .45), total = 128 * u, col = Math.min(128 * u, (width * .5 - total * .5) / N), left = F.l + 84 * u;
  const x = i => F.r - 22 * u - total - (N - i - .5) * col, xt = F.r - 22 * u - total / 2, name = x(0) - col / 2 - left - 10 * u;
  c.textAlign = 'center';
  pkg.listas.forEach((l, i) => one(c, l.nombre, x(i), y0 + 28 * u, col - 8 * u, FONT.name, 25 * u, 14 * u, MUTED));
  one(c, 'Puntos', xt, y0 + 28 * u, total - 8 * u, FONT.name, 25 * u, 14 * u, GOLD);
  let y = y0 + head;
  list.forEach((e, i) => {
    const win = !i, h = win ? row * 1.45 : row, mid = y + h / 2, size = (win ? 42 : 32) * u, ink = win ? NAVY : INK, base = mid + size * .35;
    if (win) { c.fillStyle = GOLD; kit.rounded(c, F.l, y, width, h - 6 * u, 18 * u); c.fill(); }
    else if (i > 1) { c.fillStyle = DEEP; c.fillRect(F.l, y - u, width, 2 * u); }
    const at = base - (win ? 3 * u : 0);
    c.textAlign = 'center'; c.font = FONT.name(size); c.fillStyle = win ? NAVY : METAL[i + 1] || MUTED; c.fillText(String(i + 1), F.l + 42 * u, at);
    const f = kit.fitLine(c, e.p.short, name, FONT.name, size, 18 * u); c.font = FONT.name(f.size); c.fillStyle = ink; c.textAlign = 'left'; c.fillText(f.text, left, at);
    c.textAlign = 'center'; c.font = FONT.serif(size * .94); c.fillStyle = win ? NAVY : SOFT; e.votos.forEach((n, k) => c.fillText(n ? String(n) : '–', x(k), at));
    c.font = FONT.name(size * (win ? 1.2 : 1.06)); c.fillStyle = win ? NAVY : GOLD; c.fillText(String(e.puntos), xt, at + (win ? 3 * u : 0));
    y += h;
  });
  button(S, F, 'Ahora haz el tuyo');
  return S.canvas;
}
// La foto de la web (sin letra: el título va al lado) y la que sale al compartir y en X. Ninguna dice el podio.
function cover(pkg) {
  const F = kit.FORMATS.web, {canvas, c} = kit.canvasFor(F), L = pkg?.listas;
  c.fillStyle = NAVY; c.fillRect(0, 0, F.w, F.h);
  if (L) { rays(c, F, F.w / 2, 260, 190, 800); step(c, F, 1, 800); blocks(c, F.w / 2, 800, 340, 1.2, 380); }
  else shirt(c, F.w / 2, 110, 660, {name: '¿Quién?', n: 1, laurel: true});
  greca(c, 0, 836, F.w, 30);
  return canvas;
}
function share(pkg) {
  const F = kit.FORMATS.web, {canvas, c} = kit.canvasFor(F), {FONT} = kit, x = 1195, w = 640, t = story(pkg);
  c.fillStyle = NAVY; c.fillRect(0, 0, F.w, F.h);
  const L = pkg.listas;
  if (L) blocks(c, 440, 786, 226, 1, 300);
  else shirt(c, 440, 232, 420, {name: '¿Quién?', n: 1, laurel: true});
  let y = 120 + kit.drawLogo(c, x, 120, 170) + 56;
  c.font = FONT.sans(24); c.fillStyle = GOLD; kit.drawSpaced(c, L ? 'EL TOP 10 DE LOS ADMINS' : 'TOP 10 DEL MUNDO', x, y, 4.4); y += 44;
  c.font = FONT.title(92); block(c, t.titulo, x, y + Math.max(0, (760 - y - 330) / 2), w, FONT.title, 92, 44, 4, 1.12, INK);
  greca(c, x - w / 2, 786, w, 20);
  c.font = FONT.sans(20); c.fillStyle = MUTED; kit.drawSpaced(c, kit.SITE, x, 838, 2.4);
  return canvas;
}
const PLAN = ['hook', '10-7', '6-4', '3', '2', '1', 'all', 'blank'];
const plan = pkg => pkg?.listas ? ['gala', '10-7', '6-4', '3', '2', '1', 'puntos', 'blank'] : [...PLAN];
function slide(pkg, kind, format) {
  const F = kit.FORMATS[format];
  if (pkg.listas) {
    if (kind === 'gala') return opening(F, pkg);
    if (kind === 'puntos') return points(F, pkg);
    if (kind === 'blank') return blank(F, pkg, format);
    const ten = ranking(pkg);
    if (kind === '10-7') return group(F, {...pkg, jugadores: ten}, 10, 7);
    if (kind === '6-4') return group(F, {...pkg, jugadores: ten}, 6, 4);
    return podium(F, pkg, Number(kind), ten);
  }
  if (kind === 'hook') return hook(F, pkg);
  if (kind === '10-7') return group(F, pkg, 10, 7);
  if (kind === '6-4') return group(F, pkg, 6, 4);
  if (kind === 'all') return all(F, pkg);
  if (kind === 'blank') return blank(F, pkg, format);
  if (kind === 'una') return single(F, pkg);
  return star(F, pkg, Number(kind));
}
const carousel = (pkg, format = 'post') => plan(pkg).map(kind => slide(pkg, kind, format));

/* ---------- armar a los diez (rediseñado el 29 dic, Eduard: «que sea más bonito armar el top 10») ----------
 * Arriba, el Olimpo de noche: cuatro escalones de borde dorado, como la escalera de rangos de Inicio, y el
 * templo para el número 1. Al completar cada escalón se enciende algo: el frontón, los pebeteros de dos en
 * dos y, con los diez, amanece. El podio va de oro, plata y bronce; las demás, crema con ribete dorado. Debajo, el vestuario: las de todos, colgadas de una barra. La web pregunta por
 * un puesto cada vez («¿Y el 2?»), se descuelga una y sube a su sitio. En la barra queda la percha con
 * su número; tocarla la devuelve.
 *   · Tocar una camiseta del Olimpo la abre (subir, bajar, quitar y lo que ponga `panel`); con una abierta,
 *     tocar otra las cambia de sitio. También se arrastran: con el ratón, o con el dedo tras mantenerla.
 *   · Tocar un sitio vacío elige quién va justo ahí.
 *   · Buscar con el teclado del teléfono abierto deja solo el buscador y los resultados a la vista.
 *   picker({value: [10 jugadores o null], onchange(lista), panel(jugador, puesto) → nodo}) */
const el = (tag, attrs, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (typeof v === 'function') n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
  n.append(...kids.flat().filter(k => k != null && k !== false)); return n;
};
const svg = markup => { const t = document.createElement('template'); t.innerHTML = markup; return t.content.firstChild; };
/* La camiseta: tela, media sombra plana, cuello, puños y costuras. Los colores los pone la hoja de estilo:
   oro, plata y bronce para el podio y crema con ribete dorado para las demás (los de los rangos, ninguno de
   equipo). back: el apellido en la espalda, mientras cuelga en el vestuario. */
const NECK = 'M41 5C52 9 68 9 79 5C74 18 46 18 41 5Z', SHADE = 'M79 5L107 16L120 43L101 53L95 46V99H71C79 72 81 42 77 11Z',
  TRIM = 'M41 5C46 18 74 18 79 5L85 7.3C78 26 42 26 35 7.3ZM0 43L2.700 37.400L23 48.300L19 53ZM120 43L117.300 37.400L97 48.300L101 53Z', SEAM = 'M25 46C25 36 26 29 29 22M95 46C95 36 94 29 91 22';
const teeSvg = back => {
  const n = svg('<svg viewBox="-3 0 126 104" aria-hidden="true" focusable="false"><path class="tj-cloth" d="' + TEE + '"/><path class="tj-shade" d="' + SHADE + '"/><path class="tj-neck" d="' + NECK + '"/><path class="tj-trim" d="' + TRIM + '"/><path class="tj-seam" d="' + SEAM + '"/></svg>');
  if (back) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('class', 'tj-back'); t.setAttribute('x', '60'); t.setAttribute('y', '46'); t.setAttribute('translate', 'no'); t.setAttribute('font-size', String(Math.min(14.5, 80 / Math.max(5, back.length)).toFixed(1))); t.textContent = back.toUpperCase(); n.append(t); }
  return n;
};
// El templo del número 1, el mismo de la quiniela y de Leyenda CAM en Inicio, con el laurel en el frontón.
const templeSvg = () => svg('<svg class="tj-temple" viewBox="0 0 168 114" aria-hidden="true" focusable="false"><path class="tj-roof" d="M4 38 84 4 164 38Z"/><g class="tj-crest" transform="translate(84 27)">' + ['scale(.21)', 'scale(-.21 .21)'].map(t => '<g transform="' + t + ' translate(-66 -48)"><path class="tj-stem" d="' + STEM + '"/><path d="' + LEAVES + '"/></g>').join('') + '</g>'
  + '<path class="tj-stone" d="M6 38H162V46H6ZM12 46H36V51H12ZM132 46H156V51H132ZM15 51H33V106H15ZM135 51H153V106H135ZM11 106H37V112H11ZM131 106H157V112H131Z"/><path class="tj-flute" d="M20 53V104M24 53V104M28 53V104M140 53V104M144 53V104M148 53V104"/></svg>');
const fireSvg = side => svg('<svg class="tj-fire is-' + side + '" viewBox="0 0 30 52" aria-hidden="true" focusable="false"><g class="tj-flame"><path class="tj-flame-out" d="M15 1C17 8 24 11 24 19A9 9 0 0 1 6 19C6 14 9 13 10 8C12 9 13 11 13 13C15 10 16 6 15 1Z"/><path class="tj-flame-in" d="M15 12C16 16 19 17 19 21A4 4 0 0 1 11 21C11 18 14 17 15 12Z"/></g><path class="tj-bowl" d="M3 27H27C27 34 22 37 18 38V44H22V50H8V44H12V38C8 37 3 34 3 27Z"/></svg>');
const STARS = [[24, 36, 1.4], [58, 18, 1], [44, 78, 1.1], [90, 40, 1], [20, 112, 1], [76, 108, .9], [270, 20, 1.1], [300, 46, 1.5], [326, 24, 1], [286, 84, 1], [322, 92, 1.2], [256, 52, .9], [334, 138, .9], [12, 160, .9]], SPARKS = [[36, 54, 5], [312, 66, 6], [66, 62, 3.5], [282, 30, 4]];
const skySvg = () => svg('<svg class="tj-sky" viewBox="0 0 344 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false"><g class="tj-rays">' + Array.from({length: 26}, (_, i) => { const a = (i / 26) * Math.PI * 2, b = a + .1, f = (x, q) => (172 + Math.cos(q) * x).toFixed(1) + ' ' + (84 + Math.sin(q) * x).toFixed(1); return '<path d="M' + f(84, a) + 'L' + f(420, a - .02) + 'L' + f(420, b + .02) + 'L' + f(84, b) + 'Z"/>'; }).join('') + '</g>'
  + '<circle class="tj-moon" cx="172" cy="80" r="78"/><path class="tj-hills" d="M-60 300V196L-6 150L22 176L58 132L96 178L130 158L172 200L214 158L250 180L288 128L322 172L352 146L404 200V300Z"/><g class="tj-stars">' + STARS.map(([x, y, q]) => '<circle cx="' + x + '" cy="' + y + '" r="' + q + '"/>').join('') + SPARKS.map(([x, y, q]) => '<path class="tj-spark" d="M' + x + ' ' + (y - q) + 'Q' + x + ' ' + y + ' ' + (x + q) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + q) + 'Q' + x + ' ' + y + ' ' + (x - q) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - q) + 'Z"/>').join('') + '</g></svg>');
// Lo que se enciende al completar cada escalón: el frontón, los dos pares de pebeteros y el cielo.
const light = (node, filled) => { const done = n => filled.slice(0, n).every(Boolean); node.classList.toggle('tj-lit-1', done(1)); node.classList.toggle('tj-lit-2', done(3)); node.classList.toggle('tj-lit-3', done(6)); node.classList.toggle('tj-lit-4', done(10)); };
const fires = row => row === 1 || row === 2 ? ['left', 'right'].map(fireSvg) : null;
const place = k => k < 3 ? ' tj-p' + (k + 1) : '';
const hookSvg = () => svg('<svg class="tj-hook" viewBox="0 0 48 18" aria-hidden="true" focusable="false"><path class="tj-wire" d="M24 0V8"/><path class="tj-wood" d="M7 17C12 11 19 9 24 8C29 9 36 11 41 17"/></svg>');
// La camiseta es la misma en los dos sitios: solo cambia si está puesta, colgada o por descubrir.
const jersey = (n, back) => el('span', {class: 'tj-shirt'}, teeSvg(back), el('b', null, n));
function question(n) { return n === 1 ? '¿Quién es el número 1?' : n === 3 ? '¿Quién completa el podio?' : n === 10 ? '¿Quién cierra el top 10?' : '¿Y el ' + n + '?'; }
const still = () => !document.body?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function picker({value = [], onchange = () => {}, panel = null} = {}) {
  const list = Array.from({length: 10}, (_, i) => value[i] || null);
  let open = -1, target = -1, more = false, filter = '', drag = null, dropped = 0;
  const live = el('p', {class: 'tj-live', role: 'status'});
  const say = text => { live.textContent = text; };
  const count = () => list.filter(Boolean).length, at = id => list.findIndex(p => p?.id === id);
  const changed = () => { onchange(list.slice()); paint(); };

  const top = el('div', {class: 'tj-pyramid', role: 'group', 'aria-label': 'Tus diez'}), box = el('div', {class: 'tj-open'});
  const help = el('p', {class: 'tj-help'}), tally = el('span', {class: 'tj-count'}), ask = el('div', {class: 'tj-ask'}, help, tally);
  const query = el('input', {type: 'search', class: 'tj-search', placeholder: 'Buscar', 'aria-label': 'Buscar jugador, club o país', autocomplete: 'off', enterkeyhint: 'search',
    onfocus: () => { if (window.matchMedia?.('(pointer: coarse)').matches) node.classList.add('tj-seeking'); },
    oninput: () => { more = false; paintList(true); }, onkeydown: ev => {
      if (ev.key === 'Escape' && query.value) { ev.preventDefault(); ev.stopPropagation(); leave(); paintList(true); return; }
      if (ev.key !== 'Enter') return; ev.preventDefault(); const free = search(query.value).filter(p => at(p.id) < 0); if (line(query.value) && free.length) take(free[0]);
    }});
  const cancel = el('button', {type: 'button', class: 'tj-cancel', onclick: () => { leave(); paintList(true); }}, 'Cancelar');
  const filters = el('div', {class: 'tj-filters', role: 'group', 'aria-label': 'Puesto'}), grid = el('div', {class: 'tj-grid'});
  const find = el('div', {class: 'tj-find'}, query, cancel, filters), locker = el('div', {class: 'tj-locker'}, find, grid);
  const stage = el('div', {class: 'tj-stage'}, skySvg(), top), node = el('div', {class: 'tj'}, stage, el('div', {class: 'tj-side'}, ask, box, locker), live);
  function leave() { query.value = ''; query.blur(); node.classList.remove('tj-seeking'); }

  /* La camiseta viaja: de la percha a su escalón, o entre dos escalones. Solo es un dibujo encima: lo
     elegido ya está puesto, así que tocar deprisa no se pierde ni espera. */
  const shirtAt = i => top.querySelectorAll('.tj-tee')[i]?.querySelector('.tj-shirt');
  const hangerOf = id => grid.querySelector('.tj-player[data-id="' + CSS.escape(id) + '"] .tj-shirt');
  function fly(from, to, k = -1) {   // k: de qué puesto sale; -1, del vestuario
    if (!from || !to || still()) return;
    const b = to.getBoundingClientRect(); if (!b.width || !from.width) return;
    const ghost = el('span', {class: 'tj-shirt tj-ghost' + place(k < 0 ? 9 : k), 'aria-hidden': 'true'}, teeSvg());
    Object.assign(ghost.style, {left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px'});
    node.append(ghost); to.classList.add('tj-landing');
    const dx = from.left + from.width / 2 - b.left - b.width / 2, dy = from.top + from.height / 2 - b.top - b.height / 2, s = from.width / b.width;
    const run = ghost.animate([{transform: `translate(${dx}px,${dy}px) scale(${s})`}, {transform: `translate(${dx * .35}px,${dy * .45 - 26}px) scale(${(s + 1.16) / 2})`, offset: .55}, {transform: 'translate(0,0) scale(1)'}], {duration: 460, easing: 'cubic-bezier(.3,.7,.25,1)'});
    const end = () => { ghost.remove(); to.classList.remove('tj-landing'); };
    run.onfinish = end; run.oncancel = end;
  }
  function crown() { // Los diez: cada una da un saltito, del 10 al 1, mientras amanece detrás del templo.
    if (still()) return;
    [...top.querySelectorAll('.tj-shirt')].reverse().forEach((s, i) => s.animate([{transform: 'translateY(0)'}, {transform: 'translateY(-7px)', offset: .4}, {transform: 'translateY(0)'}], {duration: 420, delay: 380 + i * 55, easing: 'ease-out'}));
  }

  function take(p) {
    const was = at(p.id), seeking = node.classList.contains('tj-seeking'), from = (was >= 0 && target >= 0 ? shirtAt(was) : hangerOf(p.id))?.getBoundingClientRect();
    // Con un hueco elegido, va ahí; si ya estaba en otro puesto, se mueve.
    if (target >= 0) {
      const n = target; if (was >= 0) list[was] = null;
      list[n] = p; target = -1; open = -1; leave(); say(p.name + ', puesto ' + (n + 1)); changed(); if (!seeking) fly(from, shirtAt(n), was); if (count() === 10) crown(); return;
    }
    if (was >= 0) { const b = shirtAt(was)?.getBoundingClientRect(); list[was] = null; if (open === was) open = -1; say(p.name + ' ya no está'); changed(); fly(b, hangerOf(p.id), was); return; }
    const free = list.indexOf(null);
    if (free < 0) { say('Ya están los diez. Quita a uno para que entre ' + p.name + '.'); help.textContent = live.textContent; help.classList.add('tj-full'); top.scrollIntoView({block: 'nearest', behavior: 'smooth'}); return; }
    list[free] = p; leave(); more = false; say(p.name + ', puesto ' + (free + 1)); changed();
    if (!seeking) fly(from, shirtAt(free));
    if (count() === 10) { crown(); top.scrollIntoView({block: 'center', behavior: still() ? 'auto' : 'smooth'}); } // listos: a la vista, los diez
  }
  function swap(a, b) {
    const A = shirtAt(a)?.getBoundingClientRect(), B = shirtAt(b)?.getBoundingClientRect(), two = Boolean(list[a] && list[b]);
    [list[a], list[b]] = [list[b], list[a]];
    return () => { if (list[b]) fly(A, shirtAt(b), a); if (two || list[a]) fly(B, shirtAt(a), b); };
  }
  function move(from, to) { if (to < 0 || to > 9) return; const go = swap(from, to); open = to; say(list[to].name + ', puesto ' + (to + 1)); changed(); go(); box.querySelector(to < from ? '.tj-up' : '.tj-down')?.focus({preventScroll: true}); }
  function tap(i) {
    if (Date.now() - dropped < 350) return;   // el toque que suelta una camiseta arrastrada
    if (open >= 0 && open !== i && (list[i] || list[open])) { const a = open, go = swap(a, i); open = -1; say('Cambiados el ' + (a + 1) + ' y el ' + (i + 1)); changed(); go(); return; }
    if (!list[i]) { target = target === i ? -1 : i; open = -1; paint(); if (target >= 0) locker.scrollIntoView({block: 'nearest', behavior: still() ? 'auto' : 'smooth'}); return; }
    open = open === i ? -1 : i; target = -1; paint();
  }

  /* Arrastrar una camiseta a otro puesto. Con el dedo hay que mantenerla un momento, para que deslizar
     sobre el Olimpo siga moviendo la página. */
  const spot = (x, y) => [...top.querySelectorAll('.tj-tee')].findIndex(t => { const r = t.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
  function lift() {
    if (!drag || drag.on) return;
    const s = shirtAt(drag.i), r = s.getBoundingClientRect(); drag.on = true; drag.over = drag.i;
    drag.ghost = el('span', {class: 'tj-shirt tj-ghost tj-lifted' + place(drag.i), 'aria-hidden': 'true'}, teeSvg(), el('b', null, String(drag.i + 1)));
    Object.assign(drag.ghost.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px'});
    node.append(drag.ghost); s.classList.add('tj-landing'); node.classList.add('tj-dragging'); try { navigator.vibrate?.(8); } catch {}
    follow(drag.x, drag.y);
  }
  function follow(x, y) {
    drag.x = x; drag.y = y; drag.ghost.style.transform = `translate(${x - drag.x0}px,${y - drag.y0}px) scale(1.14)`;
    const n = spot(x, y); if (n === drag.over) return; drag.over = n;
    top.querySelectorAll('.tj-tee').forEach((t, i) => t.classList.toggle('tj-over', i === n && i !== drag.i));
  }
  function finish(put) {
    if (!drag) return; clearTimeout(drag.timer); const {i, on, over, ghost} = drag; drag = null;
    if (!on) return; const r = ghost.getBoundingClientRect(); ghost.remove(); node.classList.remove('tj-dragging'); dropped = Date.now();
    if (put && over >= 0 && over !== i) { const go = swap(i, over); open = target = -1; say('Cambiados el ' + (i + 1) + ' y el ' + (over + 1)); changed(); go(); return; }
    paint(); fly(r, shirtAt(i), i);
  }
  top.addEventListener('pointerdown', ev => {
    const i = [...top.querySelectorAll('.tj-tee')].indexOf(ev.target.closest('.tj-tee')); if (ev.button || drag || i < 0 || !list[i]) return;
    drag = {i, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, mouse: ev.pointerType === 'mouse', on: false};
    if (!drag.mouse) drag.timer = setTimeout(lift, 260);
  });
  top.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.id) return; const far = Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) > 7;
    if (!drag.on && far) { if (!drag.mouse) { clearTimeout(drag.timer); drag = null; return; } lift(); try { top.setPointerCapture(ev.pointerId); } catch {} }
    if (drag?.on) follow(ev.clientX, ev.clientY);
  });
  top.addEventListener('pointerup', ev => { if (drag && ev.pointerId === drag.id) finish(true); });
  top.addEventListener('pointercancel', ev => { if (drag && ev.pointerId === drag.id) finish(false); });
  top.addEventListener('touchmove', ev => { if (drag?.on) ev.preventDefault(); }, {passive: false});
  top.addEventListener('contextmenu', ev => { if (drag?.on) ev.preventDefault(); });

  function paint() {
    help.classList.remove('tj-full');
    const n = count(), next = target >= 0 ? target : n < 10 ? list.indexOf(null) : -1, focus = top.contains(document.activeElement) ? [...top.querySelectorAll('.tj-tee')].indexOf(document.activeElement) : -1;
    let i = 0;
    top.replaceChildren(...[1, 2, 3, 4].map((size, row) => el('div', {class: 'tj-row'}, fires(row), Array.from({length: size}, () => {
      const k = i++, p = list[k];
      return el('button', {type: 'button', class: 'tj-tee' + place(k) + (p ? ' tj-has' : '') + (open === k || target === k ? ' tj-on' : '') + (k === next ? ' tj-next' : ''), 'aria-pressed': String(open === k || target === k),
        'aria-label': 'Puesto ' + (k + 1) + ': ' + (p ? p.name : 'vacío'), onclick: () => tap(k)}, k ? null : templeSvg(), jersey(String(k + 1)), el('span', {class: 'tj-name'}, p ? p.short : ''));
    }))));
    if (focus >= 0) top.querySelectorAll('.tj-tee')[focus]?.focus({preventScroll: true});
    node.classList.toggle('tj-ready', n === 10); light(node, list);
    const p = list[open];
    help.textContent = target >= 0 ? '¿Quién va en el ' + (target + 1) + '?' : p ? 'Toca otra camiseta para cambiarlos de sitio.' : n < 10 ? question(list.indexOf(null) + 1) : 'Toca una camiseta para moverla' + (panel ? ' o decir por qué.' : '.');
    help.classList.toggle('tj-soft', target < 0 && (Boolean(p) || n === 10));
    tally.textContent = n && n < 10 ? n + ' de 10' : '';
    box.replaceChildren(...(p ? [el('div', {class: 'tj-card'}, el('p', {class: 'tj-title'}, el('strong', null, (open + 1) + '. ' + p.name), el('small', null, facts(p) || 'Sin país ni club')),
      el('div', {class: 'tj-tools'}, el('button', {type: 'button', class: 'tj-button tj-up', disabled: open === 0, onclick: () => move(open, open - 1)}, '↑ Subir'), el('button', {type: 'button', class: 'tj-button tj-down', disabled: open === 9, onclick: () => move(open, open + 1)}, '↓ Bajar'),
        el('button', {type: 'button', class: 'tj-button', onclick: () => { list[open] = null; say(p.name + ' ya no está'); open = -1; changed(); }}, 'Quitar')), panel ? panel(p, open + 1) : null)] : []));
    paintList();
  }
  function paintList(back) {
    // Con los diez puestos, el vestuario se recoge.
    const done = count() === 10 && target < 0 && !more && !filter && !line(query.value), was = grid.scrollLeft;
    locker.classList.toggle('tj-shut', done);
    find.hidden = done;
    if (done) { grid.replaceChildren(el('button', {type: 'button', class: 'tj-more', onclick: () => { more = true; paintList(); }}, 'Ver a los jugadores')); return; }
    filters.replaceChildren(...[['', 'Todos'], ['DEL', 'Delanteros'], ['MED', 'Medios'], ['DEF', 'Defensas'], ['POR', 'Porteros']].map(([v, label]) => el('button', {type: 'button', class: 'tj-filter', 'aria-pressed': String(filter === v), onclick: () => { filter = v; more = count() === 10; paintList(true); }}, label)));
    const own = list.filter(p => p?.propio), typed = line(query.value, 40), found = [...(typed ? own.filter(p => flat(p.name).includes(flat(typed))) : []), ...search(typed)].filter(p => !filter || p.pos === filter);
    grid.replaceChildren(...found.map(p => {
      const k = at(p.id);
      return el('button', {type: 'button', class: 'tj-player' + (k >= 0 ? ' tj-in' : ''), 'aria-pressed': String(k >= 0), 'data-id': p.id, onclick: () => take(p)},
        hookSvg(), jersey(k >= 0 ? String(k + 1) : '', k >= 0 ? '' : p.short), el('span', {class: 'tj-who' + (/\S{12}/.test(p.name) ? ' tj-long' : '')}, p.name, el('small', null, p.club || p.country)));
    }),
      // Quien no está, entra con su nombre.
      ...(typed.length > 2 && !filter && !found.some(p => flat(p.name) === flat(typed)) && found.length < 4 ? [el('button', {type: 'button', class: 'tj-more', onclick: () => take(custom(typed))}, 'Añadir a «' + custom(typed).name + '»')] : []));
    if (!grid.children.length) grid.append(el('p', {class: 'tj-none'}, 'Nadie con ese nombre en este puesto.'));
    grid.scrollLeft = back ? 0 : was;
  }
  paint();
  return {node, get: () => list.slice(), set(next) { for (let i = 0; i < 10; i++) list[i] = next[i] || null; open = target = -1; paint(); }, repaint: paint};
}

// El Olimpo ya hecho, para mirarlo: el de una persona o, con puntos, la suma de un grupo.
function board(players, points) {
  const say = players.map((p, i) => (i + 1) + '. ' + p.short + (points ? ', ' + (window.camIdioma?.t(pts(points[i])) ?? pts(points[i])) : '')).join('; ');
  let i = 0;
  const top = el('div', {class: 'tj-pyramid' + (points ? ' tj-scored' : ''), role: 'img', 'aria-label': say}, [1, 2, 3, 4].map((size, row) => el('div', {class: 'tj-row'}, fires(row), Array.from({length: size}, () => {
    const k = i++, p = players[k];
    return el('span', {class: 'tj-tee' + place(k) + (p ? ' tj-has' : '')}, k ? null : templeSvg(), jersey(String(k + 1)), el('span', {class: 'tj-name'}, p ? p.short : '', points && p ? el('small', null, pts(points[k])) : null));
  }))));
  const node = el('div', {class: 'tj tj-ready'}, el('div', {class: 'tj-stage'}, skySvg(), top)); light(node, Array.from({length: 10}, (_, k) => players[k])); return node;
}
const pts = n => n + (n === 1 ? ' punto' : ' puntos');

window.CamTopJugadores = Object.freeze({PLAYERS, BALON, byId, find, search, custom, facts, clue, missing, sum, verdict, teeSvg, RULE, names, story, problem, picker, board, plan, slide, carousel, cover, share, mine, capital});
})();
