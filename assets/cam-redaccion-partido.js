/* CAM SPORTS · Redacción: las notas del partido (21 dic 2026).
 *
 * La plantilla de «Barça 3-0 Real Sociedad» para cualquier partido: el admin pega las
 * notas («Joan García: 8.75» y debajo su texto) y salen las fotos del carrusel.
 *
 * Regla de Eduard (21 dic): «que no se sienta tan Claude, que sea más CAM Sports».
 * Todo plano: azul marino, dorado y crema, sin degradados, brillos, sombras ni
 * perspectiva. La camiseta de la quiniela lleva la nota (menos de 6, solo el contorno),
 * el laurel es de los mejores y la greca va en el pie.
 * Desde el 31 dic («que se vea fácil quién juega contra quién») cada equipo sale con su
 * camiseta, en sus colores y sin escudo (cam-camisetas.js): grandes en la primera foto, donde
 * también la llevan las tres notas, y en la de X; y en el renglón de arriba de las demás y de la portada de la web.
 *
 * Fotos (hasta 9), desde el 23 dic (Eduard: «que hasta la última foto la gente siga con la
 * curiosidad», «de ahora en adelante que sea este formato»): quién jugó, con sus camisetas, el resultado y tres
 * camisetas con nota y sin nombre («¿Quiénes fueron las claves del partido?») · la nota más
 * baja · portero y defensas · suplentes · medios y delanteros · entrenador · segundo y
 * tercero · el mejor, con el once en la pizarra. Cada foto cierra con lo que falta y al pie
 * se va llenando el once. Los tres mejores no salen en su línea: ahí va una camiseta con «?».
 *
 *  · pkg.sport = 'nfl': lo mismo con un campo de NFL y jerseys (Eduard, 31 dic: «tanto fútbol como NFL»). Cada
 *    jugador lleva su posición en `code` (NFL_SPOTS) y sale con el ataque o con la defensa; no hay once fijo
 *  · pkg.uniforms = {home, away}: el uniforme de ese día según ESPN, por si dos camisetas se parecen
 *  · parse(texto)            → {intro, players: [{name, grade, texto, role, code, mvp}]}
 *  · carousel(pkg, formato)  → [canvas]   · cover(pkg) → canvas 16:9 de la web: la
 *    cancha con las notas (Eduard, 22 dic)  · resultCover(pkg) → 16:9 del resultado, para X
 */
(() => {
'use strict';
if (window.CamRedaccionPartido) return;
const HERE = new URL('.', document.currentScript?.src || new URL('assets/', location.href));
const kit = window.CamRedaccionSlides?.kit, Kits = window.CamCamisetas;
if (!kit || !Kits) return;
const {wrap, fitWrap, fitLine, drawSpaced, spacedWidth, rounded, seeded, canvasFor, FONT, FORMATS, SITE} = kit;
const NAVY = '#021B43', GOLD = '#FABC55', INK = '#F3EBDD', SOFT = '#D5D2CB', MUTED = '#A9B9C6';

/* ---------- sistemas: x 0 izquierda – 1 derecha, y 0 portería rival – 1 la propia ---------- */
const POR = ['POR', 'Portero', .5, .89, 'def'];
const four = [['LD', 'Lateral derecho', .855, .69, 'def'], ['DFC1', 'Central derecho', .635, .75, 'def'], ['DFC2', 'Central izquierdo', .365, .75, 'def'], ['LI', 'Lateral izquierdo', .145, .69, 'def']];
const three = [['DFC1', 'Central derecho', .77, .73, 'def'], ['DFC3', 'Central', .5, .725, 'def'], ['DFC2', 'Central izquierdo', .23, .73, 'def']];
const five = [['LD', 'Carrilero derecho', .87, .62, 'def'], ['DFC1', 'Central derecho', .69, .75, 'def'], ['DFC3', 'Central', .5, .72, 'def'], ['DFC2', 'Central izquierdo', .31, .75, 'def'], ['LI', 'Carrilero izquierdo', .13, .62, 'def']];
const two = (y = .53) => [['MC1', 'Medio derecho', .67, y, 'med'], ['MC2', 'Medio izquierdo', .33, y, 'med']];
const wings = (y = .3) => [['ED', 'Extremo derecho', .85, y, 'del'], ['EI', 'Extremo izquierdo', .15, y, 'del']];
const sides = (y = .46) => [['MD', 'Banda derecha', .86, y, 'med'], ['MI', 'Banda izquierda', .14, y, 'med']];
const nine = ['DC', 'Delantero', .5, .115, 'del'];
const pair = [['DC1', 'Delantero derecho', .67, .14, 'del'], ['DC2', 'Delantero izquierdo', .33, .14, 'del']];
const mp = (y = .35) => ['MP', 'Mediapunta', .5, y, 'med'];
const pivot = (y = .56) => ['MCD', 'Pivote', .5, y, 'med'];
const FORMATIONS = {
  '4-3-3': [POR, ...four, pivot(.58), ['MC1', 'Interior derecho', .73, .46, 'med'], ['MC2', 'Interior izquierdo', .27, .46, 'med'], ...wings(.24), nine],
  '4-2-3-1': [POR, ...four, ...two(), mp(), ...wings(.315), nine],
  '4-4-2': [POR, ...four, ...two(.51), ...sides(.37), ...pair],
  '4-1-4-1': [POR, ...four, pivot(.58), ...two(.43), ...sides(.29), nine],
  '4-3-1-2': [POR, ...four, pivot(.57), ['MC1', 'Interior derecho', .76, .48, 'med'], ['MC2', 'Interior izquierdo', .24, .48, 'med'], mp(.34), ...pair],
  '3-5-2': [POR, ...three, pivot(.57), ['MC1', 'Interior derecho', .7, .47, 'med'], ['MC2', 'Interior izquierdo', .3, .47, 'med'], ...sides(.33), ...pair],
  '3-4-3': [POR, ...three, ...two(.53), ...sides(.42), ...wings(.22), nine],
  '5-3-2': [POR, ...five, pivot(.52), ['MC1', 'Interior derecho', .73, .43, 'med'], ['MC2', 'Interior izquierdo', .27, .43, 'med'], ...pair],
  '5-4-1': [POR, ...five, ...two(.45), ...sides(.31), nine]
};
const SLOTS = Object.fromEntries(Object.entries(FORMATIONS).map(([k, list]) => [k, list.map(([code, label, x, y, line]) => ({code, label, x, y, line}))]));
const slotsOf = f => SLOTS[f] || SLOTS['4-3-3'];
/* NFL: posición, nombre y con quién sale: ataque, defensa o equipos especiales. */
const NFL_SPOTS = [['QB', 'Quarterback', 'ata'], ['RB', 'Corredor', 'ata'], ['WR', 'Receptor', 'ata'], ['TE', 'Ala cerrada', 'ata'], ['OL', 'Línea ofensiva', 'ata'],
  ['DL', 'Línea defensiva', 'def'], ['LB', 'Linebacker', 'def'], ['CB', 'Esquinero', 'def'], ['S', 'Safety', 'def'], ['K', 'Pateador', 'esp'], ['P', 'Despejador', 'esp'], ['KR', 'Regresador', 'esp']]
  .map(([code, label, line]) => ({code, label, line}));
const isNfl = pkg => pkg.sport === 'nfl';
const unitOf = p => p.role === 'dt' ? 'dt' : NFL_SPOTS.find(s => s.code === p.code)?.line || 'ata';
const offense = pkg => pkg.players.filter(p => unitOf(p) === 'ata');
const defense = pkg => pkg.players.filter(p => /^(def|esp)$/.test(unitOf(p)));
const rosterNfl = pkg => [...defense(pkg), ...offense(pkg)];

/* ---------- notas ---------- */
const flat = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// «8,50» y «8.5» son la misma nota; sin ceros de más. Vacío o «s/c» → sin calificar.
function gradeOf(v) {
  const m = String(v ?? '').replace(',', '.').match(/^\s*(\d{1,2}(?:\.\d{1,2})?)\s*$/);
  const n = m ? Number(m[1]) : NaN;
  return n >= 0 && n <= 10 ? n : null;
}
const gradeText = v => { const n = gradeOf(v); return n == null ? 'S/C' : String(n); };
const isLow = p => { const n = gradeOf(p.grade); return n == null || n < 6; };
// Los tres mejores: por nota y, si empatan, el que va antes. El entrenador no cuenta.
function bestOf(pkg) {
  return pkg.players.map((p, i) => ({p, i, n: p.role === 'dt' ? null : gradeOf(p.grade)})).filter(x => x.n != null)
    .sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 3).map(x => x.p);
}
// La nota más baja de un jugador con nota; no cuenta quien esté entre los tres mejores.
function lowOf(pkg) {
  const best = bestOf(pkg);
  return pkg.players.map((p, i) => ({p, i, n: p.role === 'dt' ? null : gradeOf(p.grade)})).filter(x => x.n != null && !best.includes(x.p))
    .sort((a, b) => a.n - b.n || a.i - b.i)[0]?.p || null;
}
// Todos los que tienen la nota más alta del partido, con el entrenador si también la tiene.
function topsOf(pkg) {
  const top = gradeOf(bestOf(pkg)[0]?.grade);
  return pkg.players.filter(p => gradeOf(p.grade) === top);
}
// Las tres camisetas de la primera foto (Eduard, 23 dic: «pon 3 notas, 7 10 4»): una del
// medio, la más alta y la más baja. Siempre notas de verdad: la del medio es la que cae más
// cerca de la mitad entre las otras dos.
function teaserOf(pkg) {
  const best = bestOf(pkg), hi = best[0], lo = lowOf(pkg) || best.at(-1), mid = (gradeOf(hi.grade) + gradeOf(lo.grade)) / 2;
  const far = p => Math.abs(gradeOf(p.grade) - mid), same = p => [hi, lo].some(q => gradeOf(q.grade) === gradeOf(p.grade));
  const one = pkg.players.filter(p => p.role !== 'dt' && p !== hi && p !== lo && gradeOf(p.grade) != null).sort((a, b) => same(a) - same(b) || far(a) - far(b))[0];
  return [one, hi, lo].filter(Boolean);
}
const MANY = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once'];
const PLURAL = {5: 'cincos', 6: 'seises', 7: 'sietes', 8: 'ochos', 9: 'nueves', 10: 'dieces'};
const inWords = v => { const n = gradeOf(v); return Number.isInteger(n) && n > 0 ? n === 1 ? 'uno' : MANY[n] : gradeText(v); };
const howMany = (n, grade) => MANY[n] + ' ' + (n > 1 ? PLURAL[grade] || gradeText(grade) : gradeText(grade));
const starters = pkg => pkg.players.filter(p => p.role === 'titular');
const subs = pkg => pkg.players.filter(p => p.role === 'suplente');
const coach = pkg => pkg.players.find(p => p.role === 'dt') || null;
// En la NFL «Chiefs 20-9 49ers» no se entiende: cada equipo con sus puntos.
const scoreText = pkg => isNfl(pkg) ? pkg.match.home + ' ' + pkg.match.hg + ', ' + pkg.match.away + ' ' + pkg.match.ag : score({...pkg.match, home: fullName(pkg.match.home), away: fullName(pkg.match.away)});
const score = m => [m.home, m.hg + '-' + m.ag, m.away].map(s => String(s ?? '').trim()).join(' ');
// La frase para la foto: el texto entero si es corto; si no, las primeras frases que
// quepan o la primera hasta una coma. Con las palabras del admin.
function phrase(text, max = 92) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const end = s => /[.!?…»”)]$/.test(s) ? s : s + '.';
  if (!t) return '';
  if (t.length <= max) return end(t);
  const list = t.match(/[^.!?…]+[.!?…]+["»”)]*|[^.!?…]+$/g)?.map(s => s.trim()).filter(Boolean) || [t];
  let out = '';
  for (const s of list) { if ((out ? out.length + 1 : 0) + s.length > max) break; out = (out ? out + ' ' : '') + s; }
  if (out.length >= 24) return end(out);
  const head = t.slice(0, max);
  const at = Math.max(head.lastIndexOf(','), head.lastIndexOf(';'), head.lastIndexOf(':'));
  if (at >= 38) return head.slice(0, at).trim() + '.';
  return head.slice(0, Math.max(20, head.lastIndexOf(' '))).replace(/[\s,;:]+(?:y|o|que|de|del|la|el|en|con|a|por|su|un|una|pero|como|muy|más)?$/i, '') + '…';
}

/* ---------- lector de lo que pega el admin ---------- */
const SMALL = new Set(['de', 'del', 'la', 'las', 'los', 'van', 'von', 'der', 'den', 'ter', 'da', 'dos', 'di', 'el', 'y']);
const NOT_NAME = /^(con|en|el|la|los|las|minuto|min|jornada|resultado|marcador|partido|gana|gano|gol|goles|nota|notas|fecha|dia|temporada|liga|laliga|final|semana|top|a los|al)$/;
const COACHES = /^(hansi |xabi |carlo |pep |diego (pablo )?|mikel |arne |jose |mauricio |luis |vincent |massimiliano |andre |michael |javier |andoni |marcelino|manuel )?(flick|alonso|ancelotti|guardiola|simeone|arteta|slot|mourinho|pochettino|enrique|kompany|allegri|jardine|aguirre|iraola|carrick|amorim|pellegrini|matarazzo|marcelino|fabregas|arbeloa|scaloni|tuchel|nagelsmann|de la fuente)$/;
const COACH_TEXT = /\b(tecnico|entrenador|mister|director tecnico|planteamiento|alineacion|se invento)\b/;
const SUBS = /^(los )?(suplentes|cambios|banquillo|banca|entraron|desde el banquillo)\b[:.]?$/;
const STARTERS = /^(los )?(titulares|once( inicial| titular)?|porteros?|defensas?|portero y defensas|medios|mediocampistas|centrocampistas|delanteros|medios y delanteros|ataque|notas)\b[:.]?$/;
const COACH = /^(el )?(entrenador|tecnico|dt|mister|director tecnico)\b\s*[:.\-–—]?\s*/;
const NFL_CODES = Object.fromEntries('QB RB WR TE OL DL LB CB S K P KR HB:RB FB:RB OT:OL T:OL G:OL OG:OL C:OL DE:DL DT:DL NT:DL EDGE:DL ED:DL OLB:LB ILB:LB MLB:LB FS:S SS:S DB:CB PK:K PR:KR'.split(' ').map(t => { const [a, b] = t.split(':'); return [a.toLowerCase(), b || a]; }));
const CODES = {por: 'POR', po: 'POR', ld: 'LD', li: 'LI', dfc: '', mcd: 'MCD', mc: '', mco: 'MP', mp: 'MP', ed: 'ED', ei: 'EI', dc: 'DC', md: 'MD', mi: 'MI'};
function nameCase(s) {
  if (s !== s.toLowerCase() && s !== s.toUpperCase()) return s;
  return s.toLowerCase().split(' ').map((w, i) => i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
// «Joan García: 8.75», «Eric García 9.00», «• Pedri — 8,5 La pausa…», «Flick: 10 MVP».
function readHead(raw, nfl) {
  const line = raw.replace(/\*\*|^#+\s*|^[\s•·▪◦*\-–—]+|^\d{1,2}[.)]\s+/g, '').trim();
  const m = line.match(/^(\p{L}[\p{L}.'’\- ]{0,38}?)\s*(?:\(([^)]{1,24})\))?\s*([:=—–-])?\s*(\d{1,2}(?:[.,]\d{1,2})?|s\/c|sin calificar|sin nota)(?![\d%'’])\s*(?:\/\s*10\b)?\s*(.*)$/iu);
  if (!m) return null;
  let [, name, paren, sep, grade, rest] = m;
  name = name.trim();
  const none = /^s/i.test(grade);
  if (!none && gradeOf(grade) == null) return null;
  let mvp = false;
  rest = rest.replace(/^[\s,.\-–—:]*\(?mvp\)?[\s,.\-–—:!]*/i, () => { mvp = true; return ''; }).replace(/^[\s.,:—–-]+/, '');
  const words = name.split(/\s+/);
  if (words.length > 4 || NOT_NAME.test(flat(name)) || NOT_NAME.test(flat(words[0])) && !SMALL.has(flat(words[0]))) return null;
  // Sin dos puntos ni guion, solo vale si es «Nombre 9» a secas y parece un nombre.
  if (!sep && (rest || !words.every(w => /^\p{Lu}/u.test(w) || SMALL.has(flat(w))))) return null;
  if (sep === '-' && /^\d/.test(rest)) return null;
  const code = paren ? (nfl ? NFL_CODES : CODES)[flat(paren)] || '' : '';
  return {name: nameCase(name), grade: none ? '' : gradeText(grade), rest, mvp, code};
}
function parse(text, {nfl = false} = {}) {
  const players = [], intro = [];
  let role = 'titular', current = null, sawSubs = false, unit = '';
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) { if (current?.texto && !/\n$/.test(current.texto)) current.gap = true; continue; }
    if (/^[-–—_=*\s]{3,}$/.test(line)) { current = null; continue; }
    const f = flat(line.replace(/\*\*|^#+\s*/g, ''));
    // NFL: «Ataque», «Defensa» y «Especiales» dicen con quién va quien no trae su posición.
    const block = nfl && f.match(/^(?:la |el |los )?(ataque|ofensiva|ofensivos|defensa|defensiva|defensivos|(?:equipos )?especiales)[:.]?$/);
    if (block) { unit = /^(ataque|ofens)/.test(block[1]) ? 'WR' : /^defen/.test(block[1]) ? 'LB' : 'K'; role = 'titular'; current = null; continue; }
    if (SUBS.test(f)) { role = 'suplente'; sawSubs = true; current = null; continue; }
    if (STARTERS.test(f)) { role = 'titular'; current = null; continue; }
    let one = role, body = line;
    if (COACH.test(f)) {
      const tail = line.replace(/\*\*|^#+\s*/g, '').slice(f.match(COACH)[0].length).trim();
      if (!tail) { role = 'dt'; current = null; continue; }
      if (readHead(tail, nfl)) { one = 'dt'; body = tail; }
    }
    const head = readHead(body, nfl);
    if (head) {
      current = {name: head.name, grade: head.grade, texto: head.rest, role: one, code: head.code || unit, mvp: head.mvp};
      players.push(current);
      if (role === 'dt') role = 'suplente';
    } else if (current) { current.texto = (current.texto ? current.texto + (current.gap ? '\n\n' : ' ') : '') + line; current.gap = false; }
    else if (!players.length) intro.push(line);
  }
  players.forEach(p => { delete p.gap; p.texto = p.texto.trim(); });
  // El entrenador sin rótulo: por su nombre o porque su texto habla del técnico; va al final.
  if (!players.some(p => p.role === 'dt')) {
    const last = players.at(-1), known = players.find(p => COACHES.test(flat(p.name)));
    const it = known || (last && players.length > 11 && COACH_TEXT.test(flat(last.texto)) ? last : null);
    if (it) it.role = 'dt';
  }
  // Sin el renglón «Suplentes», a partir del 12.º son suplentes.
  if (!sawSubs && !nfl) players.filter(p => p.role === 'titular').slice(11).forEach(p => { p.role = 'suplente'; });
  if (players.filter(p => p.mvp).length > 1) players.forEach((p, i) => { p.mvp = p.mvp && players.findIndex(x => x.mvp) === i; });
  return {intro: intro.join('\n\n'), players};
}
// Cada titular en un puesto del sistema: los que dicen el suyo, y el resto en el orden del texto.
function place(players, formation) {
  const list = players.filter(p => p.role === 'titular'), slots = slotsOf(formation), used = new Set();
  for (const p of list) { const want = p.slot || p.code; if (want && slots.some(s => s.code === want) && !used.has(want)) { p.slot = want; used.add(want); } else p.slot = ''; }
  const free = slots.filter(s => !used.has(s.code));
  for (const p of list) if (!p.slot) p.slot = free.shift()?.code || '';
  players.filter(p => p.role !== 'titular').forEach(p => { p.slot = ''; });
}
function problem(pkg) {
  const m = pkg.match, once = starters(pkg);
  if (!m.home.trim() || !m.away.trim()) return 'Escribe los dos equipos.';
  if (!/^\d{1,2}$/.test(m.hg) || !/^\d{1,2}$/.test(m.ag)) return 'Escribe el resultado.';
  if (isNfl(pkg)) {
    if (pkg.players.some(p => !p.name.trim())) return 'Falta el nombre de un jugador.';
    if (pkg.players.filter(p => p.role !== 'dt' && gradeOf(p.grade) != null).length < 5) return 'Pon nota al menos a cinco jugadores.';
    if (offense(pkg).length > 8) return 'Caben hasta 8 del ataque: quita ' + (offense(pkg).length - 8) + '.';
    if (defense(pkg).length > 8) return 'Caben hasta 8 entre defensa y especiales: quita ' + (defense(pkg).length - 8) + '.';
    return '';
  }
  if (once.length !== 11) return 'Hay ' + once.length + ' titulares: tienen que ser 11. Cambia quién es titular o suplente en la lista.';
  if (subs(pkg).length > 8) return 'Caben hasta 8 suplentes en la foto.';
  if (pkg.players.filter(p => p.role === 'dt').length > 1) return 'Hay más de un entrenador.';
  if (pkg.players.some(p => !p.name.trim())) return 'Falta el nombre de un jugador.';
  if (new Set(once.map(p => p.slot)).size !== 11 || once.some(p => !p.slot)) return 'Hay dos titulares en el mismo puesto.';
  if (bestOf(pkg).length < 3) return 'Hacen falta al menos tres jugadores con nota.';
  return '';
}

/* ---------- piezas ---------- */
const P = {
  tee: new Path2D('M41 5L13 16L0 43L19 53L25 46V99H95V46L101 53L120 43L107 16L79 5C74 18 46 18 41 5Z'),
  stem: new Path2D('M60 69C34 56 20 33 21 9'),
  leaves: new Path2D('M23 25C9 23 10 13 12 8C23 12 25 17 23 25ZM24 32C23 18 31 15 36 14C37 25 32 31 24 32ZM30 43C14 43 12 35 12 29C24 29 29 35 30 43ZM35 49C29 35 35 29 41 26C46 37 42 45 35 49ZM45 58C29 60 24 53 22 47C34 43 42 48 45 58ZM49 60C40 49 44 40 49 36C57 45 57 54 49 60ZM61 69C48 75 39 70 35 65C45 57 56 61 61 69Z')
};
const TEE_H = 104 / 120;
function branch(c, x, y, s, flip) {
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
  c.strokeStyle = c.fillStyle = GOLD; c.lineWidth = 4; c.lineCap = 'butt'; c.stroke(P.stem); c.fill(P.leaves); c.restore();
}
// La camiseta con la nota: 'oro', 'baja' (contorno crema) o 'falta' («?» punteada).
function shirt(c, cx, y, w, text, kind = 'oro', laurel = false, hole = true) {
  const s = w / 120;
  c.save(); c.translate(cx - w / 2, y); c.scale(s, s);
  if (laurel) { if (hole) { c.fillStyle = NAVY; c.fillRect(-56, -2, 232, 108); } branch(c, -58, 5, 1.3, false); branch(c, 178, 5, 1.3, true); }
  c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = NAVY; c.lineWidth = 22; c.stroke(P.tee); c.fill(P.tee);
  const gold = kind === 'oro', color = gold || kind === 'falta' ? GOLD : INK;
  if (gold) { c.fillStyle = GOLD; c.fill(P.tee); }
  c.strokeStyle = color; c.lineWidth = 5; if (kind === 'falta') c.setLineDash([9, 8]); c.stroke(P.tee); c.setLineDash([]);
  const size = text === '?' ? 48 : text.length > 3 ? 27 : text.length > 2 ? 32 : 40;
  c.font = FONT.name(size); c.textAlign = 'center'; c.fillStyle = gold ? NAVY : color;
  c.fillText(text, 60, text === '?' ? 78 : 74); c.restore();
}
// Un renglón que corta las líneas de la cancha que tenga detrás.
function plate(c, text, x, y, size, color, pad = .42) {
  const w = c.measureText(text).width;
  c.fillStyle = NAVY; c.fillRect(x - w / 2 - size * pad, y - size * .98, w + size * pad * 2, size * 1.34);
  c.fillStyle = color; c.textAlign = 'center'; c.fillText(text, x, y);
}
function meander(c, x, y, w, hgt) {
  const n = Math.round(w / (hgt * 1.2)), step = w / n, k = hgt / 20;
  c.save(); c.strokeStyle = GOLD; c.lineWidth = 2.6 * k; c.lineJoin = 'miter'; c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = x + i * step, sx = step / 24;
    c.moveTo(a, y + 18 * k); c.lineTo(a + 20 * sx, y + 18 * k); c.lineTo(a + 20 * sx, y + 2 * k); c.lineTo(a + 6 * sx, y + 2 * k); c.lineTo(a + 6 * sx, y + 12 * k); c.lineTo(a + 13 * sx, y + 12 * k); c.lineTo(a + 13 * sx, y + 8 * k);
  }
  c.stroke(); c.restore();
}
const scaleOf = F => (F.r - F.l) / 912;
// El once en pequeño: dorada la camiseta que ya se vio, punteada la que falta.
function onceStrip(c, F, u, known, total = known.length) {
  const w = (total > 12 ? 21 : 25) * u, gap = (total > 12 ? 6 : 9) * u, s = w / 120, y = F.foot - w * TEE_H + 2 * u;
  for (let i = 0; i < total; i++) {
    c.save(); c.translate(F.r - (total - i) * w - (total - 1 - i) * gap, y); c.scale(s, s); c.lineJoin = 'round';
    if (known[i]) { c.fillStyle = GOLD; c.fill(P.tee); } else { c.strokeStyle = MUTED; c.lineWidth = 9; c.stroke(P.tee); }
    c.restore();
  }
}
function base(F, index, total, known) {
  const {canvas, c} = canvasFor(F), u = scaleOf(F);
  c.fillStyle = NAVY; c.fillRect(0, 0, F.w, F.h);
  meander(c, F.l, F.foot - 54 * u, F.r - F.l, 20 * u);
  c.font = FONT.sans(22 * u); c.fillStyle = MUTED; drawSpaced(c, SITE, F.l, F.foot, 2.4 * u, 'left');
  if (known) onceStrip(c, F, u, known); else { c.fillStyle = GOLD; drawSpaced(c, index + ' / ' + total, F.r, F.foot, 2.4 * u, 'right'); }
  return {canvas, c, u, cx: (F.l + F.r) / 2, bottom: F.foot - 72 * u};
}
function kicker(c, text, cx, y, u, width) {
  let size = 21 * u, gap = 4.2 * u; const t = text.toUpperCase();
  c.font = FONT.sans(size);
  while (size > 12 * u && spacedWidth(c, t, gap) > width) { size -= .5 * u; gap *= .97; c.font = FONT.sans(size); }
  c.fillStyle = GOLD; drawSpaced(c, t, cx, y, gap);
}
// Logo, antetítulo (o el renglón del partido, con sus dos camisetas) y título. Devuelve dónde
// empieza lo de abajo.
function top(c, F, u, cx, label, title) {
  let y = F.t - 8 * u;
  y += kit.drawLogo(c, cx, y, 150 * u) + 38 * u;
  if (typeof label === 'string') kicker(c, label, cx, y, u, F.r - F.l);
  else { y += 12 * u; matchLine(c, label, cx, y - 11 * u, F.r - F.l + 40 * u, 23 * u); }
  if (!title) return y + 26 * u;
  const t = fitLine(c, title, F.r - F.l, FONT.title, 80 * u, 44 * u);
  c.font = FONT.title(t.size); c.fillStyle = INK; c.textAlign = 'center';
  y += 26 * u + t.size * .8; c.fillText(t.text, cx, y);
  return y + 36 * u;
}
function pen(c, u, width = 8) { c.strokeStyle = GOLD; c.lineWidth = width * u; c.lineJoin = 'round'; c.lineCap = 'round'; }
function line(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }

/* ---------- fotos de una línea: filas de una o dos camisetas con su texto ---------- */
// Alto de una celda con la letra a escala k.
function cell(c, item, width, k, u) {
  if (item.falta) return {h: 132 * TEE_H * k * u + 14 * u, w: 132 * k * u};
  const w = (item.big || 160) * k * u, name = fitLine(c, item.p.name, width, FONT.name, (item.name || 38) * k * u, 18 * u);
  const size = (item.text || 29) * k * u;
  c.font = FONT.serif(size);
  const lines = item.p.frase && !item.seen ? balance(c, item.p.frase, width) : [];
  return {w, name, size, lines, h: w * TEE_H + 12 * u * k + name.size * 1.2 + (lines.length ? 6 * u + lines.length * size * 1.4 : 0)};
}
// Parte el texto en los renglones justos, pero parejos (sin una palabra suelta al final).
function balance(c, text, width) {
  const lines = wrap(c, text, width);
  if (lines.length < 2) return lines;
  let lo = width * .55, hi = width;
  for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2; if (wrap(c, text, mid).length > lines.length) lo = mid; else hi = mid; }
  return wrap(c, text, hi);
}
function drawCell(c, item, box, x, y, u) {
  if (item.falta) { shirt(c, x, y, box.w, '?', 'falta'); return; }
  const p = item.p;
  shirt(c, x, y, box.w, gradeText(p.grade), isLow(p) ? 'baja' : 'oro', item.laurel);
  let at = y + box.w * TEE_H + 12 * u * (box.w / (160 * u)) + box.name.size * .86;
  c.font = FONT.name(box.name.size); plate(c, box.name.text, x, at, box.name.size, INK);
  at += box.name.size * .34 + 6 * u;
  c.font = FONT.serif(box.size);
  box.lines.forEach((l, i) => plate(c, l, x, at + box.size * (1.02 + i * 1.4), box.size, SOFT));
}
function layoutRows(c, rows, F, u, y0, y1) {
  const W = F.r - F.l, half = W / 2 - 22 * u, high = y1 - y0;
  let k = 1.12, boxes, sum;
  for (; k > .5; k -= .03) {
    boxes = rows.map(r => r.cells.map(it => cell(c, it, r.cells.length > 1 ? half : W * (r.flank ? .56 : .76), k, u)));
    sum = boxes.reduce((s, b) => s + Math.max(...b.map(x => x.h)), 0) + (rows.length - 1) * 20 * u;
    if (sum <= high) break;
  }
  const gap = Math.min(46 * u, rows.length > 1 ? (high - sum) / rows.length : 0) + 20 * u;
  let y = y0 + Math.max(0, (high - sum - (gap - 20 * u) * (rows.length - 1)) / 2);
  return rows.map((r, i) => { const h = Math.max(...boxes[i].map(b => b.h)), at = {y, h, boxes: boxes[i], row: r}; y += h + gap; return at; });
}
function drawRows(c, placed, F, u) {
  const cx = (F.l + F.r) / 2, W = F.r - F.l;
  for (const {y, boxes, row} of placed) {
    if (row.flank) { const w = 116 * u; if (row.flank.left) shirt(c, F.l + 74 * u, y + 84 * u, w, '?', 'falta'); if (row.flank.right) shirt(c, F.r - 74 * u, y + 84 * u, w, '?', 'falta'); }
    row.cells.forEach((it, i) => drawCell(c, it, boxes[i], row.cells.length > 1 ? cx + (i ? 1 : -1) * (W / 4 + 8 * u) : cx, y, u));
  }
}
const item = (p, best) => best.includes(p) ? {falta: true, p} : best.low === p ? {p, seen: true} : {p};
function benchRows(list, best) {
  const it = list.map(p => item(p, best)), rows = [];
  if (it.length % 2) rows.push({cells: [it.shift()]});
  while (it.length) rows.push({cells: it.splice(0, 2)});
  return rows;
}
function backRows(pkg, best) {
  const at = pkg.players.filter(p => p.role === 'titular').map(p => ({p, s: slotsOf(pkg.formation).find(x => x.code === p.slot)})).filter(x => x.s?.line === 'def');
  const by = list => list.sort((a, b) => a.s.x - b.s.x).map(x => item(x.p, best));
  const keeper = at.filter(x => x.s.code === 'POR'), wide = at.filter(x => /^L/.test(x.s.code)), mid = at.filter(x => x.s.code === 'DFC3'), cbs = at.filter(x => /^DFC[12]$/.test(x.s.code));
  return [wide, cbs, mid, keeper].filter(l => l.length).map(l => ({cells: by(l)}));
}
function frontRows(pkg, best, kind) {
  const only = {mid: ['med'], att: ['del']}[kind] || ['med', 'del'];
  const at = pkg.players.filter(p => p.role === 'titular').map(p => ({p, s: slotsOf(pkg.formation).find(x => x.code === p.slot)})).filter(x => x.s && only.includes(x.s.line));
  at.sort((a, b) => a.s.y - b.s.y || a.s.x - b.s.x);
  // De arriba abajo: cada pareja de la misma altura junta y los del centro, solos.
  const rows = [], left = [...at];
  while (left.length) {
    const a = left.shift(), mate = a.s.x === .5 ? -1 : left.findIndex(b => Math.abs(b.s.y - a.s.y) < .02 && Math.abs(b.s.x + a.s.x - 1) < .02);
    const cells = [a]; if (mate >= 0) cells.push(...left.splice(mate, 1));
    rows.push({cells: cells.sort((p, q) => p.s.x - q.s.x).map(x => item(x.p, best))});
  }
  // Una pareja de «?» se pone a los lados del que está solo en el centro.
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].cells.length !== 2 || !rows[i].cells.every(x => x.falta)) continue;
    const j = [i - 1, i + 1].find(q => rows[q]?.cells.length === 1 && !rows[q].cells[0].falta && !rows[q].flank);
    if (j != null) { rows[j].flank = {left: true, right: true}; rows.splice(i, 1); i--; }
  }
  return rows;
}
// En las fotos, el nombre con el que lo conoce todo el mundo.
const FULL = {'barça': 'FC Barcelona', 'barcelona': 'FC Barcelona', 'betis': 'Real Betis'};
const fullName = t => FULL[String(t || '').trim().toLowerCase()] || String(t || '').trim();
function lineSlide(F, pkg, index, total, kind) {
  const {canvas, c, u, cx, bottom} = base(F, index, total, knownAt(pkg, kind)), best = hidden(pkg);
  const titles = {def: defense(pkg).every(p => unitOf(p) === 'esp') ? 'Equipos especiales' : defense(pkg).some(p => unitOf(p) === 'esp') ? 'Defensa y especiales' : 'La defensa', off: 'El ataque', bench: 'Los suplentes', back: 'Portero y defensas', front: 'Medios y delanteros', mid: 'Los medios', att: 'Los delanteros'};
  const y0 = top(c, F, u, cx, pkg, titles[kind]);
  const rows = kind === 'def' || kind === 'off' ? benchRows(kind === 'def' ? defense(pkg) : offense(pkg), best) : kind === 'bench' ? benchRows(subs(pkg), best) : kind === 'back' ? backRows(pkg, best) : frontRows(pkg, best, kind);
  const x0 = F.l - 38 * u, x1 = F.r + 38 * u, hint = hintOf(pkg, kind), yEnd = bottom - 6 * u;
  const placed = layoutRows(c, rows, F, u, y0 + 16 * u, yEnd - (hint ? 36 : 16) * u);
  pen(c, u);
  if (kind === 'def' || kind === 'off') gridiron(c, u, x0, x1, y0, yEnd);
  else if (kind === 'bench') {
    line(c, [[x0, y0], [x0, yEnd], [x1, yEnd], [x1, y0]]);
    // El medio campo pasa por la primera fila de dos; el círculo, en el hueco del centro.
    const r = placed.find(p => p.row.cells.length === 2);
    if (r) { const y = r.y + r.boxes[0].w * TEE_H * .55; line(c, [[x0, y], [x1, y]]); c.beginPath(); c.arc(cx, y, Math.min(76 * u, r.boxes[0].w * TEE_H * .55), 0, Math.PI * 2); c.stroke(); }
  } else if (kind === 'back') {
    line(c, [[x0, y0], [x0, yEnd], [x1, yEnd], [x1, y0]]);
    const g = placed.at(-1), y = g.y + (g.boxes[0].w * TEE_H) * .5;
    line(c, [[x0 + 150 * u, yEnd], [x0 + 150 * u, y], [x1 - 150 * u, y], [x1 - 150 * u, yEnd]]);
  } else {
    line(c, [[x0, y0], [x1, y0], [x1, yEnd], [x0, yEnd], [x0, y0]]);
    const f = placed[0], y = f.row.cells.length === 1 && placed[1] && f.row.cells[0].falta ? placed[1].y + placed[1].boxes[0].w * TEE_H * .35 : f.y + f.boxes[0].w * TEE_H * .6;
    line(c, [[cx - 254 * u, y0], [cx - 254 * u, y], [cx + 254 * u, y], [cx + 254 * u, y0]]);
  }
  drawRows(c, placed, F, u);
  if (hint) hook(c, hint, cx, yEnd, u, F);
  return canvas;
}
// El campo de la NFL: el borde con las yardas marcadas a los lados.
function gridiron(c, u, x0, x1, y0, y1, step = 46) {
  line(c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]);
  const n = Math.round((y1 - y0) / (step * u)), long = 26 * u, w = c.lineWidth; c.lineWidth = w * .75; c.lineCap = 'butt';
  for (let i = 1; i < n; i++) { const y = y0 + (y1 - y0) * i / n, l = i % 5 ? long * .6 : long; line(c, [[x0, y], [x0 + l, y]]); line(c, [[x1, y], [x1 - l, y]]); }
  c.lineWidth = w;
}
// Los postes, alrededor de lo que va en el centro.
function goalPost(c, u, cx, top, bar, half, foot) {
  line(c, [[cx - half, top], [cx - half, bar], [cx + half, bar], [cx + half, top]]); line(c, [[cx, bar], [cx, foot]]);
}
// El renglón que corta la línea de abajo: lo que falta por saber.
function hook(c, text, cx, y, u, F) {
  let size = 23 * u; c.font = FONT.sans(size);
  while (spacedWidth(c, text, size * .17) > (F.r - F.l) * .9) { size -= .5 * u; c.font = FONT.sans(size); }
  const w = spacedWidth(c, text, size * .17);
  c.fillStyle = NAVY; c.fillRect(cx - w / 2 - 20 * u, y - 22 * u, w + 40 * u, 44 * u); c.fillStyle = GOLD; drawSpaced(c, text, cx, y + size * .35, size * .17);
}
const hidden = pkg => { const list = bestOf(pkg); list.low = lowOf(pkg); return list; };
// Lo que ya se sabe del once al llegar a cada foto, del portero al delantero.
function knownAt(pkg, kind) {
  const kinds = plan(pkg), upto = kinds.indexOf(kind), best = bestOf(pkg), low = lowOf(pkg), slots = slotsOf(pkg.formation);
  const seen = k => kinds.indexOf(k) >= 0 && kinds.indexOf(k) <= upto;
  if (isNfl(pkg)) return rosterNfl(pkg).map(p => p === best[0] ? seen('final') : best.includes(p) ? seen('podium') : p === low && seen('low') || seen(unitOf(p) === 'ata' ? 'off' : 'def'));
  return slots.map(s => {
    const p = starters(pkg).find(x => x.slot === s.code);
    if (!p) return false;
    if (p === best[0]) return seen('final');
    if (best.includes(p)) return seen('podium');
    if (p === low && seen('low')) return true;
    return s.line === 'def' ? seen('back') : seen('front') || seen(s.line === 'med' ? 'mid' : 'att');
  });
}
// La pregunta que deja cada foto. Todo sale de las notas; nada inventado.
function hintOf(pkg, kind) {
  const go = ' · DESLIZA', best = bestOf(pkg), tops = topsOf(pkg), top = best[0]?.grade, dt = coach(pkg);
  const word = n => (n === 1 ? 'EL ' + gradeText(top) : 'LOS ' + howMany(n, gradeOf(top))).toUpperCase();
  const missing = knownAt(pkg, kind).filter(k => !k).length;
  if (kind === 'low') return (tops.length > 1 ? 'FALTAN ' : 'FALTA ') + word(tops.length) + go;
  if (kind === 'def' && plan(pkg).includes('off')) return tops.some(p => defense(pkg).includes(p)) ? 'AQUÍ FALTA ALGUIEN' + go : 'AQUÍ NO HAY NINGÚN ' + gradeText(top) + go;
  if (kind === 'back') return tops.some(p => p.role === 'titular' && slotsOf(pkg.formation).find(s => s.code === p.slot)?.line === 'def') ? 'AQUÍ FALTA ALGUIEN' + go : 'AQUÍ NO HAY NINGÚN ' + gradeText(top) + go;
  if (kind === 'bench') return missing > 1 ? 'FALTAN ' + MANY[missing].toUpperCase() + ' TITULARES' + go : 'FALTA UN TITULAR' + go;
  if (kind === 'mid') return 'FALTAN LOS DE ARRIBA' + go;
  if (kind === 'front' || kind === 'att' || kind === 'off' || kind === 'def') return 'FALTAN LAS CLAVES DEL PARTIDO' + go;
  if (kind === 'coach') return dt && tops.includes(dt) ? (tops.length > 2 ? 'QUEDAN ' : 'QUEDA ') + (tops.length > 2 ? howMany(tops.length - 1, gradeOf(top)) : 'el otro ' + gradeText(top)).toUpperCase() + go : 'FALTAN LOS TRES MEJORES' + go;
  if (kind === 'podium') return '¿DE QUIÉN ES EL ' + gradeText(top) + '? · ÚLTIMA FOTO';
  return '';
}
// La nota más baja, sola: dentro del círculo del medio campo.
function lowSlide(F, pkg, index, total) {
  const {canvas, c, u, cx, bottom} = base(F, index, total, knownAt(pkg, 'low')), p = lowOf(pkg), W = F.r - F.l;
  const y0 = top(c, F, u, cx, pkg, 'La nota más baja'), x0 = F.l - 38 * u, x1 = F.r + 38 * u, yEnd = bottom - 6 * u;
  const text = (p.frase || '').trim(), t = text ? fitWrap(c, text, W - 110 * u, FONT.serif, 42 * u, 28 * u, 5) : {size: 0, lines: []};
  c.font = FONT.serif(t.size || 10); const lines = text ? balance(c, text, W - 110 * u) : [];
  const words = 92 * u + lines.length * t.size * 1.46, high = yEnd - 40 * u - y0, r = Math.min(236 * u, (high - words - 40 * u) / 2);
  const gap = (high - words - r * 2) / 3, cy = y0 + gap * .9 + r;
  pen(c, u, 9);
  if (isNfl(pkg)) { gridiron(c, u, x0, x1, y0, yEnd); goalPost(c, u, cx, cy - r * .92, cy + r * .72, r * 1.02, cy + r * 1.06); }
  else {
    line(c, [[x0, y0], [x1, y0], [x1, yEnd], [x0, yEnd], [x0, y0]]); line(c, [[x0, cy], [cx - r, cy]]); line(c, [[cx + r, cy], [x1, cy]]);
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
  }
  const w = r * 1.22; shirt(c, cx, cy - w * TEE_H * .5, w, gradeText(p.grade), isLow(p) ? 'baja' : 'oro');
  let y = cy + r + gap;
  const n = fitLine(c, p.name, W - 40 * u, FONT.title, 74 * u, 44 * u); c.font = FONT.title(n.size); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(n.text, cx, y + 56 * u); y += 92 * u;
  c.font = FONT.serif(t.size); c.fillStyle = SOFT; lines.forEach((l, i) => c.fillText(l, cx, y + t.size * (1 + i * 1.46)));
  hook(c, hintOf(pkg, 'low'), cx, yEnd, u, F);
  return canvas;
}
// Los otros dos mejores, con el primer puesto todavía tapado.
function podiumSlide(F, pkg, index, total) {
  const {canvas, c, u, cx, bottom} = base(F, index, total, knownAt(pkg, 'podium')), [one, ...rest] = bestOf(pkg);
  const strict = gradeOf(one.grade) > gradeOf(rest[0].grade) && gradeOf(rest[0].grade) > gradeOf(rest[1].grade);
  const y0 = top(c, F, u, cx, pkg, strict ? 'Segundo y tercero' : 'Dos de los tres mejores'), x0 = F.l - 38 * u, x1 = F.r + 38 * u, yEnd = bottom - 6 * u, W = F.r - F.l;
  const big = 268 * u, yBig = y0 + 74 * u, rows = [{cells: rest.map(p => ({p, laurel: true, big: 176, name: 44, text: 32}))}];
  const placed = layoutRows(c, rows, F, u, yBig + big * TEE_H + 92 * u, yEnd - 40 * u);
  pen(c, u); if (isNfl(pkg)) gridiron(c, u, x0, x1, y0, yEnd); else line(c, [[x0, y0], [x1, y0], [x1, yEnd], [x0, yEnd], [x0, y0]]);
  const y = yBig + big * TEE_H * .8;
  if (isNfl(pkg)) goalPost(c, u, cx, y0 + 26 * u, yBig + big * TEE_H + 26 * u, 330 * u, yBig + big * TEE_H + 62 * u);
  else line(c, [[cx - 330 * u, y0], [cx - 330 * u, y], [cx + 330 * u, y], [cx + 330 * u, y0]]);
  shirt(c, cx, yBig, big, '?', 'falta', true);
  drawRows(c, placed, F, u);
  hook(c, hintOf(pkg, 'podium'), cx, yEnd, u, F);
  return canvas;
}
function pill(c, text, cx, y, u, size = 26, arrow = false) {
  c.font = FONT.sans(size * u); const gap = size * .14 * u, tw = spacedWidth(c, text, gap), ar = arrow ? 78 * u : 0, w = tw + ar + size * 2.7 * u, h = size * 2.55 * u;
  rounded(c, cx - w / 2, y, w, h, h / 2); c.fillStyle = GOLD; c.fill();
  c.fillStyle = NAVY; drawSpaced(c, text, cx - w / 2 + size * 1.35 * u, y + h / 2 + size * .36 * u, gap, 'left');
  if (arrow) { const ax = cx + w / 2 - size * 1.35 * u, ay = y + h / 2; c.strokeStyle = NAVY; c.lineWidth = 6 * u; c.lineCap = c.lineJoin = 'round'; line(c, [[ax - 50 * u, ay], [ax, ay]]); line(c, [[ax - 14 * u, ay - 12 * u], [ax, ay], [ax - 14 * u, ay + 12 * u]]); }
  return h;
}
function coachSlide(F, pkg, index, total) {
  const {canvas, c, u, cx, bottom} = base(F, index, total, knownAt(pkg, 'coach')), p = coach(pkg), W = F.r - F.l, tops = topsOf(pkg);
  const title = !tops.includes(p) ? 'El entrenador' : tops.length > 1 ? 'El primer ' + inWords(p.grade) + ' no jugó' : 'El ' + inWords(p.grade) + ' no jugó';
  const y0 = top(c, F, u, cx, pkg, title), yEnd = bottom - 6 * u, avail = yEnd - 30 * u - y0, x0 = F.l - 38 * u, x1 = F.r + 38 * u;
  pen(c, u); if (isNfl(pkg)) gridiron(c, u, x0, x1, y0, yEnd); else line(c, [[x0, y0], [x1, y0], [x1, yEnd], [x0, yEnd], [x0, y0]]); hook(c, hintOf(pkg, 'coach'), cx, yEnd, u, F);
  const t = p.frase ? fitWrap(c, p.frase, W - 120 * u, FONT.serif, 40 * u, 26 * u, 8) : {size: 0, lines: []};
  c.font = FONT.serif(t.size || 10); const lines = p.frase ? balance(c, p.frase, W - 120 * u) : [];
  const sum = (290 + 100 + 90 + 20) * u + lines.length * t.size * 1.5;
  let y = y0 + Math.max(0, (avail - sum) / 2);
  const g = gradeText(p.grade), laurel = p.mvp || gradeOf(p.grade) >= 9;
  if (laurel) { branch(c, cx - 338 * u, y + 8 * u, 3.5 * u, false); branch(c, cx + 338 * u, y + 8 * u, 3.5 * u, true); }
  let size = 200 * u; c.font = FONT.name(size); while (c.measureText(g).width > 230 * u) { size -= 4 * u; c.font = FONT.name(size); }
  c.fillStyle = gradeOf(p.grade) >= 6 ? GOLD : INK; c.textAlign = 'center'; c.fillText(g, cx, y + 130 * u + size * .36); y += 290 * u;
  const n = fitLine(c, p.name, W, FONT.title, 80 * u, 44 * u); c.font = FONT.title(n.size); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(n.text, cx, y + 66 * u); y += 100 * u;
  y += pill(c, p.mvp ? 'MVP' : 'ENTRENADOR', cx, y, u, 24) + 40 * u;
  c.font = FONT.serif(t.size); c.fillStyle = SOFT; c.textAlign = 'center'; lines.forEach((l, i) => c.fillText(l, cx, y + t.size * (1 + i * 1.5)));
  return canvas;
}
// Tiza: el trazo tiembla un poco y se le quitan motas.
function chalk(F, u, paths) {
  const {canvas, c} = canvasFor(F), rand = seeded(20261221);
  c.lineJoin = c.lineCap = 'round';
  for (const {pts, color, width, dash} of paths) {
    const a = rand() * 9, b = rand() * 9, out = []; let run = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(d / (6 * u)));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) { const t = k / n, s = (run + d * t) / u; out.push([x0 + (x1 - x0) * t + (Math.sin(s * .031 + a) * 1.7 + Math.sin(s * .11 + b) * 1.2) * u, y0 + (y1 - y0) * t + (Math.sin(s * .037 + b) * 1.7 + Math.sin(s * .127 + a) * 1.2) * u]); }
      run += d;
    }
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = color; c.lineWidth = width * u; c.setLineDash(dash ? dash.map(v => v * u) : []); line(c, out); c.setLineDash([]);
    c.globalCompositeOperation = 'destination-out';
    for (const [x, y] of out) for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(x + (rand() - .5) * 9 * u, y + (rand() - .5) * 9 * u, (.35 + rand() * .75) * u, 0, 7); c.fill(); }
  }
  return canvas;
}
const arcPts = (x, y, r, from, to) => Array.from({length: 49}, (_, i) => { const t = (from + (to - from) * i / 48) * Math.PI / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });
const upFirst = t => t.charAt(0).toUpperCase() + t.slice(1);
const shortName = s => { const t = s.trim(); if (t.length <= 14) return t; const w = t.replace(/\s+(?:jr|sr|junior|ii|iii|iv)\.?$/i, '').split(/\s+/); return w.length > 2 && SMALL.has(flat(w.at(-2))) ? upFirst(w.slice(-2).join(' ')) : w.at(-1); };
// De abajo arriba: si un nombre cae sobre la camiseta o el laurel de quien tiene debajo, sube
// él con toda su línea.
function spread(c, at, u) {
  c.font = FONT.name(27 * u);
  const half = new Map(at.map(a => [a, c.measureText(shortName(a.p.name)).width / 2]));
  for (const b of [...at].sort((p, q) => q.y - p.y)) for (const a of at) {
    if (a === b || b.y - a.y < 40 * u) continue;
    const dx = Math.abs(a.x - b.x), under = a.w * TEE_H, need = dx < b.w * .5 + Math.max(30 * u, half.get(a) - 4 * u) ? under + 41 * u : b.star && dx < b.w * .97 + half.get(a) ? under + 28 * u : 0;
    const up = need - (b.y - a.y);
    if (up > 0) { const y = a.y; at.filter(q => Math.abs(q.y - y) < 14 * u).forEach(q => { q.y -= up; }); }
  }
}
// La última foto destapa la camiseta que faltaba (reveal); sola, es la pizarra de X.
function finalSlide(F, pkg, index, total) { return boardSlide(F, pkg, index, total, true); }
let lastBoard = null;
// NFL: el ataque arriba y la defensa abajo, en filas, a cada lado de la línea de golpeo. Las filas
// se parten como deje las camisetas más grandes. Tiza en el campo, igual que en la cancha.
// En el campo, el apellido; con dos iguales, también la inicial.
const surname = p => p.name.trim().replace(/\s+(?:jr|sr|junior|ii|iii|iv)\.?$/i, '').split(/\s+/).slice(1).join(' ') || p.name.trim();
const boardName = (p, all) => all.some(q => q !== p && surname(q) === surname(p)) ? p.name.trim().charAt(0) + '. ' + surname(p) : surname(p);
function fieldBoard(c, F, pkg, {x0, x1, y0, y1}, u, {best, one = null, foot = '', max = 132, most = 5}) {
  const W = x1 - x0, H = y1 - y0, units = [offense(pkg), defense(pkg)].filter(l => l.length), label = 34 * u;
  const cut = (list, n) => { const r = Math.ceil(list.length / n), out = []; for (let i = 0, k = 0; i < r; i++) { const t = Math.ceil((list.length - k) / (r - i)); out.push(list.slice(k, k += t)); } return out; };
  let pick = null;
  for (let n = 2; n <= most; n++) {
    const rows = units.map(l => cut(l, n)), count = rows.flat().length, wide = Math.max(...rows.flat().map(r => r.length));
    const high = (H - label * (units.length + .6)) / count, w = Math.min(max * u, (W / wide - 10 * u) / 1.94, (high - 14 * u) / (TEE_H + .36));
    if (!pick || w > pick.w + .5) pick = {rows, count, high, w};
  }
  const {rows, high, w} = pick, k = {color: INK, width: 7}, paths = [{...k, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]}], at = [], marks = [];
  let y = y0;
  rows.forEach((unit, i) => {
    if (i) paths.push({...k, pts: [[x0, y + label * .3], [x1, y + label * .3]]});
    marks.push([units[i] === offense || unit[0].some(p => unitOf(p) === 'ata') ? 'ATAQUE' : unit.flat().every(p => unitOf(p) === 'esp') ? 'ESPECIALES' : 'DEFENSA', i ? y + label * .3 : y]); y += label;
    for (const row of unit) {
      row.forEach((p, j) => { const big = p === one ? 1.12 : 1, ww = w * big; at.push({p, star: best.includes(p), w: ww, x: x0 + 14 * u + (W - 28 * u) * (j + .5) / row.length, y: y + (high - ww * (TEE_H + .32)) / 2, cell: (W - 28 * u) / row.length}); });
      y += high;
    }
  });
  const n = Math.round(H / (46 * u));
  for (let i = 1; i < n; i++) { const yy = y0 + H * i / n; for (const [a, b] of [[x0, 1], [x1, -1]]) paths.push({color: INK, width: 5, pts: [[a, yy], [a + b * 20 * u, yy]]}); }
  c.drawImage(chalk(F, u, paths), 0, 0);
  c.fillStyle = NAVY; at.filter(a => a.star).forEach(a => c.fillRect(a.x - a.w * .97, a.y - 2 * u, a.w * 1.94, a.w * .9));
  at.forEach(a => shirt(c, a.x, a.y, a.w, gradeText(a.p.grade), isLow(a.p) ? 'baja' : 'oro', a.star, false));
  for (const a of at) { const t = fitLine(c, boardName(a.p, pkg.players), a.cell - 14 * u, FONT.name, w * .25, 15 * u); c.font = FONT.name(t.size); a.text = t.text; a.size = t.size; a.name = c.measureText(t.text).width / 2; plate(c, t.text, a.x, a.y + a.w * TEE_H + w * .285, t.size, INK, .3); }
  const mark = (t, my) => { const s = 21 * u; c.font = FONT.sans(s); const tw = spacedWidth(c, t, s * .17); c.fillStyle = NAVY; c.fillRect((x0 + x1) / 2 - tw / 2 - 18 * u, my - 18 * u, tw + 36 * u, 36 * u); c.fillStyle = GOLD; drawSpaced(c, t, (x0 + x1) / 2, my + s * .35, s * .17); };
  marks.forEach(([t, my]) => mark(t, my)); if (foot) mark(foot, y1);
  lastBoard = {at, u, y0, y1};
}
function boardSlide(F, pkg, index, total, reveal = false) {
  const {canvas, c, u, cx, bottom} = base(F, index, total, reveal ? knownAt(pkg, 'final') : null), best = bestOf(pkg), boss = coach(pkg), one = best[0];
  let y0 = top(c, F, u, cx, pkg, reveal ? 'El ' + inWords(one.grade) + ', para ' + shortName(one.name) : '') + (reveal ? -6 : 8) * u;
  if (reveal && one.frase) {
    const t = fitWrap(c, one.frase, F.r - F.l, FONT.serif, 31 * u, 24 * u, 2); c.font = FONT.serif(t.size); c.fillStyle = SOFT; c.textAlign = 'center';
    balance(c, one.frase, F.r - F.l).forEach((l, i) => c.fillText(l, cx, y0 + t.size * (.8 + i * 1.4))); y0 += t.lines.length * t.size * 1.4 + 14 * u;
  }
  const y1 = bottom - (reveal ? 84 : 58) * u, x0 = F.l - 38 * u, x1 = F.r + 38 * u, H = y1 - y0, W = x1 - x0;
  if (isNfl(pkg)) {
    fieldBoard(c, F, pkg, {x0, x1, y0, y1}, u, {best, one: reveal ? one : null, foot: boss ? 'ENTRENADOR · ' + boss.name.split(/\s+/).at(-1).toUpperCase() + ' ' + gradeText(boss.grade) : ''});
    const q = fitLine(c, pkg.pregunta || '', F.r - F.l, FONT.italic, (reveal ? 50 : 34) * u, 20 * u); c.font = FONT.italic(q.size); c.fillStyle = GOLD; c.textAlign = 'center'; c.fillText(q.text, cx, bottom - (reveal ? 12 : 4) * u);
    return canvas;
  }
  const box = {l: cx - 264 * u, r: cx + 264 * u}, mid = y0 + H * .465, k = {color: INK, width: 7};
  c.drawImage(chalk(F, u, [
    {...k, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]}, {...k, pts: [[x0, mid], [x1, mid]]}, {...k, pts: arcPts(cx, mid, 118 * u, 0, 360)},
    {...k, pts: [[box.l, y0], [box.l, y0 + H * .152], [box.r, y0 + H * .152], [box.r, y0]]}, {...k, pts: [[box.l, y1], [box.l, y1 - H * .145], [box.r, y1 - H * .145], [box.r, y1]]}
  ]), 0, 0);
  const slots = slotsOf(pkg.formation), at = starters(pkg).map(p => {
    const s = slots.find(x => x.code === p.slot), star = best.includes(p), w = (reveal ? (p === one ? (p.slot === 'POR' ? 124 : 148) : star ? 116 : 110) : star ? 132 : 124) * u;
    return s && {p, star, w, x: x0 + s.x * W, y: Math.min(y0 + s.y * H - (reveal ? 60 : 66) * u, reveal ? y1 - w * TEE_H - 52 * u : Infinity)};
  }).filter(Boolean);
  if (reveal) spread(c, at, u);
  // En tres pasadas, para que nadie tape al de al lado: huecos, camisetas y nombres.
  c.fillStyle = NAVY; at.filter(a => a.star).forEach(a => c.fillRect(a.x - a.w * .97, a.y - 2 * u, a.w * 1.94, a.w * .9));
  at.forEach(a => shirt(c, a.x, a.y, a.w, gradeText(a.p.grade), isLow(a.p) ? 'baja' : 'oro', a.star, false));
  for (const a of at) {
    // Sitio para el nombre: el de al lado a la misma altura, o la camiseta que caiga encima.
    const room = Math.min(232 * u, ...at.filter(b => b !== a).map(b => {
      const dx = Math.abs(b.x - a.x), dy = b.y - a.y;
      if (reveal) {
        // Ya separados: solo aprieta quien de verdad queda a la altura del nombre.
        const from = a.y + a.w * TEE_H, half = b.w * (b.star ? .97 : .5), name = b.y + b.w * TEE_H;
        const tee = b.y < from + (b.star && dx > b.w * .5 + 30 * u ? 26 : 36) * u && name > from + 4 * u ? (dx - half) * 2 - 12 * u : Infinity;
        return Math.min(tee, Math.abs(name - from) < 34 * u ? dx - 12 * u : Infinity);
      }
      return Math.abs(dy) < 70 * u ? dx - 14 * u : dy > 0 && dy < 165 * u ? Math.max(0, dx - b.w * .5) * 2 - 14 * u : Infinity;
    }).filter(v => v > 60 * u));
    let n = fitLine(c, shortName(a.p.name), room, FONT.name, 27 * u, 18 * u);
    if (/…$/.test(n.text)) n = fitLine(c, a.p.name.trim().split(/\s+/).at(-1), room, FONT.name, 27 * u, 15 * u);
    c.font = FONT.name(n.size); a.name = c.measureText(n.text).width / 2; a.size = n.size; a.text = n.text; plate(c, n.text, a.x, a.y + a.w * TEE_H + 31 * u, n.size, INK, .3);
  }
  lastBoard = {at, u, y0, y1};
  const hero = pkg.players.find(p => p.mvp), left = boss ? boss.name.split(/\s+/).at(-1) + ': ' + gradeText(boss.grade) + (boss.mvp ? ', MVP' : '') : hero ? 'MVP: ' + shortName(hero.name) : '';
  if (reveal) {
    c.font = FONT.name(24 * u); c.fillStyle = INK; c.textAlign = 'left'; if (boss) c.fillText(left, x0 + 24 * u, y1 - 24 * u);
    const q = fitLine(c, pkg.pregunta || '', F.r - F.l, FONT.italic, 50 * u, 26 * u); c.font = FONT.italic(q.size); c.fillStyle = GOLD; c.textAlign = 'center'; c.fillText(q.text, cx, bottom - 20 * u);
    return canvas;
  }
  c.font = FONT.name(25 * u); c.fillStyle = INK; c.textAlign = 'left'; c.fillText(left, F.l, bottom - 8 * u); const lw = c.measureText(left).width;
  const q = fitLine(c, pkg.pregunta || '', F.r - F.l - lw - 30 * u, FONT.italic, 28 * u, 16 * u); c.font = FONT.italic(q.size); c.fillStyle = GOLD; c.textAlign = 'right'; c.fillText(q.text, F.r, bottom - 8 * u);
  return canvas;
}

/* ---------- el resultado ---------- */
const kitsOf = pkg => Kits.pair(pkg.match, pkg.uniforms, pkg.sport);
// El balón de cada deporte, y cuánto del dibujo ocupa.
const BALLS = {futbol: ['icono-balon-solo.jpg', .332], nfl: ['icono-nfl-solo.jpg', .36]}, balls = {}, ballTasks = {};
function prepare(pkg) {
  const sport = pkg?.sport === 'nfl' ? 'nfl' : 'futbol';
  if (balls[sport]) return Promise.resolve();
  if (!ballTasks[sport]) ballTasks[sport] = new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => { balls[sport] = img; resolve(); }; img.onerror = () => { ballTasks[sport] = null; reject(Error('No se pudo cargar el balón. Revisa la conexión.')); };
    img.src = new URL('redaccion-base/' + BALLS[sport][0], HERE).href;
  });
  return ballTasks[sport];
}
// Quién jugó y cómo quedó, de un vistazo (Eduard, 23 dic: «FC Barcelona vs Real Sociedad» y
// «quita la cancha»; 31 dic: «pon las camisas de los equipos»). Como en la tele: el nombre
// encima de su camiseta y el resultado en medio, cada gol al lado de su equipo. `tee` es el ancho de las camisetas y `letter`, el
// tamaño máximo de los nombres. Devuelve el alto.
// Los dos nombres con la misma letra, la que le quepa al más largo: en un renglón o, si así salen
// más grandes («Manchester / United»; Eduard, 31 dic: «el nombre de los equipos más grande»), en dos.
function teamNames(c, w, pkg, tee, letter) {
  const names = [pkg.match.home, pkg.match.away].map(fullName), half = w / 2 - letter * .62;
  const fits = (list, width) => Math.min(...list.map(n => fitLine(c, n, width, FONT.title, letter, letter * .4).size));
  const cut = n => { const t = n.split(' '); let best = [n], most = Infinity; c.font = FONT.title(100); for (let i = 1; i < t.length; i++) { const l = [t.slice(0, i).join(' '), t.slice(i).join(' ')], m = Math.max(...l.map(x => c.measureText(x).width)); if (m < most) { most = m; best = l; } } return best; };
  const one = fits(names, half), two = names.map(cut), wide = Math.min(half, tee * 1.3), big = fits(two.flat(), wide), split = big > one * 1.12;
  const size = split ? big : one, lines = split ? two : names.map(n => [n]), rows = Math.max(...lines.map(l => l.length));
  return {size, lines, width: split ? wide : half, high: size * (.8 + (rows - 1) * 1.04) + letter * .46};
}
const boardHigh = (c, w, pkg, tee, letter) => teamNames(c, w, pkg, tee, letter).high + tee * TEE_H;
function scoreboard(c, x, y, w, pkg, tee, letter) {
  const m = pkg.match, cx = x + w / 2, color = [m.ours !== 'away', m.ours === 'away'].map(o => o ? GOLD : INK), names = teamNames(c, w, pkg, tee, letter);
  const at = [x + tee / 2, x + w - tee / 2], ty = y + names.high, cy = ty + tee * TEE_H * .52, base = ty - letter * .46;
  names.lines.forEach((lines, i) => {
    const list = lines.map(t => { const n = fitLine(c, t, names.width, FONT.title, names.size, letter * .3); c.font = FONT.title(n.size); return {...n, half: c.measureText(n.text).width / 2}; });
    // Lo más cerca posible de su camiseta, sin salirse ni tocar el «vs».
    const half = Math.max(...list.map(n => n.half)), px = i ? Math.max(cx + letter * .62 + half, Math.min(x + w - half, at[1])) : Math.min(cx - letter * .62 - half, Math.max(x + half, at[0]));
    list.forEach((n, row) => { c.font = FONT.title(n.size); c.textAlign = 'center'; c.fillStyle = color[i]; c.fillText(n.text, px, base - (list.length - 1 - row) * names.size * 1.04); });
  });
  c.font = FONT.italic(letter * .52); c.fillStyle = SOFT; c.textAlign = 'center'; c.fillText('vs', cx, base);
  kitsOf(pkg).forEach((kit, i) => Kits.draw(c, at[i], ty, tee, kit));
  // En esta letra el 0, el 1 y el 2 son más bajos que el 3: cada número se ajusta al mismo alto.
  const gap = tee * .05, dash = tee * .17, wide = (w - tee * 2 - dash - gap * 5) / 2;
  c.font = FONT.name(100);
  const ink = [m.hg, m.ag].map(g => { const b = c.measureText(g); return {h: b.actualBoundingBoxAscent + b.actualBoundingBoxDescent, w: b.actualBoundingBoxLeft + b.actualBoundingBoxRight}; });
  // Con dos cifras (NFL) los dos números se reparten el hueco y el marcador se centra entero.
  const both = isNfl(pkg), tall = both ? Math.min(tee * .66, wide * 2 / ink.reduce((t, b) => t + b.w / b.h, 0)) : Math.min(tee * .72, ...ink.map(b => b.h * wide / b.w));
  const ox = both ? cx + (ink[0].w / ink[0].h - ink[1].w / ink[1].h) * tall / 2 : cx;
  [m.hg, m.ag].forEach((goals, i) => {
    c.font = FONT.name(100 * tall / ink[i].h); const b = c.measureText(goals), half = (b.actualBoundingBoxLeft + b.actualBoundingBoxRight) / 2, mid = ox + (i ? 1 : -1) * (dash / 2 + gap + half);
    c.textAlign = 'center'; c.fillStyle = color[i]; c.fillText(goals, mid + (b.actualBoundingBoxLeft - b.actualBoundingBoxRight) / 2, cy + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
  });
  const sport = isNfl(pkg) ? 'nfl' : 'futbol', ball = balls[sport];
  if (ball) { const q = dash / 2, side = q / BALLS[sport][1]; c.save(); c.beginPath(); c.arc(ox, cy, q, 0, Math.PI * 2); c.clip(); c.drawImage(ball, ox - side / 2, cy - side / 2, side, side); c.restore(); }
  return names.high + tee * TEE_H;
}
// Lo mismo en un renglón, para que cada foto diga de qué partido es: nombre, camiseta,
// resultado, camiseta y nombre. `cy` es el centro; todo encoge a la vez si no cabe.
function matchLine(c, pkg, cx, cy, width, size, font = FONT.sans, spaced = .16) {
  const m = pkg.match, upper = font === FONT.sans, text = [fullName(m.home), m.hg + '-' + m.ag, fullName(m.away)].map(t => upper ? t.toUpperCase() : t);
  // En Playfair las cifras son bajas («2-o»): el resultado va en la otra letra.
  const face = i => i === 1 && !upper ? FONT.name : font, kits = kitsOf(pkg); let widths, total;
  for (; ; size *= .97) {
    widths = text.map((t, i) => { c.font = face(i)(size * (i === 1 ? 1.3 : 1)); return spacedWidth(c, t, size * (i === 1 ? .04 : spaced)); });
    total = widths[0] + widths[1] + widths[2] + size * 6.6;
    if (total <= width || size < 9) break;
  }
  // El resultado queda en el centro si caben los dos lados; si no, se centra el renglón entero.
  const tee = size * 2.1, side = Math.max(widths[0], widths[2]) + size * 3.3 + widths[1] / 2;
  let x = side * 2 <= width ? cx - widths[1] / 2 - size * 3.3 - widths[0] : cx - total / 2;
  const word = (i, color) => { const s = size * (i === 1 ? 1.3 : 1); c.font = face(i)(s); c.fillStyle = color; drawSpaced(c, text[i], x, cy + s * .355, size * (i === 1 ? .04 : spaced), 'left'); x += widths[i]; };
  const shirtAt = i => { x += size * .6; Kits.draw(c, x + tee / 2, cy - tee * TEE_H / 2, tee, kits[i]); x += tee + size * .6; };
  word(0, m.ours === 'away' ? INK : GOLD); shirtAt(0); word(1, INK); shirtAt(1); word(2, m.ours === 'away' ? GOLD : INK);
}
// La nota en la camiseta de su equipo, como un dorsal (solo en la primera foto; Eduard, 31 dic:
// «que sea más obvio también las camisas de abajo»). Con rayas, el número lleva contorno.
function teamShirt(c, cx, y, w, text, kit) {
  const s = w / 120, ink = Kits.number(kit);
  Kits.draw(c, cx, y, w, kit); c.save(); c.translate(cx - w / 2, y); c.scale(s, s);
  c.font = FONT.name(text.length > 3 ? 31 : text.length > 2 ? 39 : 50); c.textAlign = 'center';
  if (ink.edge) { c.lineJoin = 'round'; c.strokeStyle = ink.edge; c.lineWidth = 10; c.strokeText(text, 60, 78); }
  c.fillStyle = ink.fill; c.fillText(text, 60, 78); c.restore();
}
// El resultado en grande y, debajo, las notas que dan que hablar, colgadas y sin nombre.
const ASK = '¿Quiénes fueron las claves del partido?';
function resultSlide(F, pkg, index, total) {
  const {canvas, c, u, cx, bottom} = base(F, index, total, knownAt(pkg, 'result')), m = pkg.match, W = F.r - F.l;
  const y0 = top(c, F, u, cx, 'Las notas' + (m.comp.trim() ? ' · ' + m.comp.trim() : ''));
  // Las camisetas de los equipos salen un poco del margen; en TikTok, menos, por sus botones.
  const teaser = teaserOf(pkg), w = 232 * u, step = w + 46 * u, hang = 30 * u;
  const ask = fitLine(c, ASK, W, FONT.title, 54 * u, 30 * u), h = w * TEE_H + hang, q = ask.size * 1.1;
  const tee = (isNfl(pkg) ? 262 : 304) * u, name = (isNfl(pkg) ? 96 : 84) * u, edge = (F === FORMATS.tiktok ? 20 : 38) * u, parts = [boardHigh(c, W + edge * 2, pkg, tee, name), h, q, 80 * u], gap = Math.max(14 * u, (bottom - y0 - parts.reduce((a, b) => a + b, 0)) / (parts.length + .2));
  let y = y0 + gap * .6; y += scoreboard(c, F.l - edge, y, W + edge * 2, pkg, tee, name) + gap;
  // La barra del vestuario.
  pen(c, u); line(c, [[F.l, y], [F.r, y]]);
  teaser.forEach((p, i) => {
    const x = cx + (i - (teaser.length - 1) / 2) * step; pen(c, u, 6); line(c, [[x, y], [x, y + hang + w * .1]]);
    teamShirt(c, x, y + hang, w, gradeText(p.grade), kitsOf(pkg)[m.ours === 'away' ? 1 : 0]);
  }); y += h + gap;
  c.font = FONT.title(ask.size); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(ask.text, cx, y + ask.size * .8); y += q + gap * .8;
  pill(c, 'SWIPE PARA VER LAS NOTAS', cx, y, u, 31, true);
  return canvas;
}
/* ---------- la portada de la web: la cancha tumbada con el once y sus notas ----------
 * Eduard (22 dic): «que la primera foto sea la foto con las notas ya puestas… al menos en
 * la página». Portero a la izquierda y ataque a la derecha, para que en 16:9 las camisetas
 * salgan grandes y se lean en el teléfono. Cada puesto: [a lo largo, a lo ancho], de 0 a 1. */
const back4 = {POR: [.088, .5], LD: [.275, .875], DFC1: [.25, .625], DFC2: [.25, .375], LI: [.275, .125]};
const back3 = {POR: [.088, .5], DFC1: [.25, .8], DFC3: [.25, .5], DFC2: [.25, .2]};
const back5 = {POR: [.088, .5], LD: [.38, .885], DFC1: [.25, .74], DFC3: [.25, .5], DFC2: [.25, .26], LI: [.38, .115]};
const both = (a, b, along, off) => ({[a]: [along, .5 + off], [b]: [along, .5 - off]});
const WIDE = {
  '4-3-3': {...back4, MCD: [.43, .5], ...both('MC1', 'MC2', .54, .26), ...both('ED', 'EI', .75, .37), DC: [.873, .5]},
  '4-2-3-1': {...back4, ...both('MC1', 'MC2', .5, .19), MP: [.69, .5], ...both('ED', 'EI', .715, .36), DC: [.873, .5]},
  '4-4-2': {...back4, ...both('MC1', 'MC2', .5, .14), ...both('MD', 'MI', .6, .37), ...both('DC1', 'DC2', .86, .19)},
  '4-1-4-1': {...back4, MCD: [.43, .5], ...both('MC1', 'MC2', .6, .18), ...both('MD', 'MI', .77, .385), DC: [.873, .5]},
  '4-3-1-2': {...back4, MCD: [.43, .5], ...both('MC1', 'MC2', .53, .28), MP: [.66, .5], ...both('DC1', 'DC2', .86, .23)},
  '3-5-2': {...back3, MCD: [.43, .5], ...both('MC1', 'MC2', .56, .23), ...both('MD', 'MI', .74, .385), ...both('DC1', 'DC2', .87, .15)},
  '3-4-3': {...back3, ...both('MC1', 'MC2', .47, .16), ...both('MD', 'MI', .56, .385), ...both('ED', 'EI', .78, .3), DC: [.873, .5]},
  '5-3-2': {...back5, MCD: [.5, .5], ...both('MC1', 'MC2', .63, .25), ...both('DC1', 'DC2', .86, .17)},
  '5-4-1': {...back5, ...both('MC1', 'MC2', .53, .13), ...both('MD', 'MI', .67, .36), DC: [.873, .5]}
};
const PITCH = {l: 30, r: 1570, t: 134, b: 876};
// Dónde va cada uno. Los que comparten línea se mueven juntos; si alguien pisa al de al
// lado (por el laurel o un nombre largo) se separan a lo largo y, si no caben, encogen todos.
function wideLayout(c, pkg) {
  const spots = WIDE[pkg.formation] || WIDE['4-3-3'], best = bestOf(pkg), W = PITCH.r - PITCH.l, H = PITCH.b - PITCH.t;
  const once = starters(pkg).filter(p => spots[p.slot]);
  let at = [];
  for (let k = H / 844; k > .5; k -= .04) {
    at = once.map(p => {
      const star = best.includes(p), w = (star ? 172 : 164) * k, h = w * TEE_H, line = 44 * k, [along, across] = spots[p.slot];
      let n = fitLine(c, shortName(p.name), 290 * k, FONT.name, 36 * k, 28 * k);
      if (/…$/.test(n.text)) n = fitLine(c, p.name.trim().split(/\s+/).at(-1), 290 * k, FONT.name, 36 * k, 22 * k);
      c.font = FONT.name(n.size);
      const half = star ? w * .97 : w / 2, name = c.measureText(n.text).width / 2 + n.size * .3;
      return {p, star, w, h, line, n, half, name, along, reach: Math.max(half, name), x: PITCH.l + along * W, y: PITCH.t + across * H - (h + line) / 2};
    });
    const lines = [...new Set(at.map(a => a.along))].sort((a, b) => a - b).map(v => at.filter(a => a.along === v));
    // Lo que tiene que haber entre dos: camisetas con camisetas, nombres con nombres y cruzados.
    const need = (a, b) => {
      const parts = q => [[q.half, q.y, q.y + q.h], [q.name, q.y + q.h, q.y + q.h + q.line]]; let most = 0;
      for (const [ra, ta, ba] of parts(a)) for (const [rb, tb, bb] of parts(b)) if (ta < bb - 1 && tb < ba - 1) most = Math.max(most, ra + rb + 6);
      return most;
    };
    const space = (l, m) => Math.max(...l.flatMap(a => m.map(b => need(a, b))));
    const x = lines.map(l => l[0].x), side = lines.map(l => Math.max(...l.map(a => a.reach)) + 12);
    for (let i = 0; i < lines.length; i++) { x[i] = Math.max(x[i], PITCH.l + side[i]); for (let j = 0; j < i; j++) { const s = space(lines[j], lines[i]); if (s) x[i] = Math.max(x[i], x[j] + s); } }
    for (let i = lines.length - 1; i >= 0; i--) { x[i] = Math.min(x[i], PITCH.r - side[i]); for (let j = i + 1; j < lines.length; j++) { const s = space(lines[i], lines[j]); if (s) x[i] = Math.min(x[i], x[j] - s); } }
    lines.forEach((l, i) => l.forEach(a => { a.x = x[i]; }));
    if (lines.every((l, i) => x[i] >= PITCH.l + side[i] - 1)) break;
  }
  return at;
}
function cover(pkg) {
  const F = FORMATS.web, {canvas, c} = canvasFor(F), {l, r, t, b} = PITCH, mx = (l + r) / 2, my = (t + b) / 2, k = {color: INK, width: 8};
  c.fillStyle = NAVY; c.fillRect(0, 0, F.w, F.h);
  c.drawImage(chalk(F, 1, [
    {...k, pts: [[l, t], [r, t], [r, b], [l, b], [l, t]]}, {...k, pts: [[mx, t], [mx, b]]}, {...k, pts: arcPts(mx, my, 128, 0, 360)},
    {...k, pts: [[l, my - 235], [l + 262, my - 235], [l + 262, my + 235], [l, my + 235]]}, {...k, pts: [[r, my - 235], [r - 262, my - 235], [r - 262, my + 235], [r, my + 235]]}
  ]), 0, 0);
  // Arriba, de qué partido es (Eduard, 31 dic): en la web la portada va sin más contexto.
  matchLine(c, pkg, mx, 68, r - l, 54, FONT.title, 0);
  if (isNfl(pkg)) { c.fillStyle = NAVY; c.fillRect(0, PITCH.t - 14, F.w, F.h); fieldBoard(c, F, pkg, {x0: l, x1: r, y0: t, y1: b}, 1, {best: bestOf(pkg), max: 178, most: 8}); return canvas; }
  const at = wideLayout(c, pkg);
  c.fillStyle = NAVY; at.filter(a => a.star).forEach(a => c.fillRect(a.x - a.half - 4, a.y - 4, a.half * 2 + 8, a.h + 12));
  at.forEach(a => shirt(c, a.x, a.y, a.w, gradeText(a.p.grade), isLow(a.p) ? 'baja' : 'oro', a.star, false));
  at.forEach(a => { c.font = FONT.name(a.n.size); plate(c, a.n.text, a.x, a.y + a.h + a.line * .93, a.n.size, INK, .3); });
  return canvas;
}
// El resultado en 16:9: la primera foto de X (la web lleva la cancha con las notas).
function resultCover(pkg) {
  const F = FORMATS.web, {canvas, c} = canvasFor(F), m = pkg.match;
  c.fillStyle = NAVY; c.fillRect(0, 0, F.w, F.h);
  const lh = kit.drawLogo(c, F.w / 2, 40, 150);
  kicker(c, 'Las notas' + (m.comp.trim() ? ' · ' + m.comp.trim() : ''), F.w / 2, 40 + lh + 36, 1, 1200);
  const w = 1440; scoreboard(c, (F.w - w) / 2, 206, w, pkg, isNfl(pkg) ? 400 : 420, isNfl(pkg) ? 120 : 104);
  meander(c, (F.w - w) / 2, 838, w, 22);
  return canvas;
}
// Las fotos que tocan (la pizarra de X, `board`, va aparte): sin suplentes con nota propia no hay foto de suplentes, y con más
// de cinco medios y delanteros se parten en dos para que la letra no se quede pequeña.
function plan(pkg) {
  const best = bestOf(pkg), slots = slotsOf(pkg.formation), seen = p => !best.includes(p);
  if (isNfl(pkg)) return ['result', lowOf(pkg) ? 'low' : '', defense(pkg).some(seen) ? 'def' : '', offense(pkg).some(seen) ? 'off' : '', coach(pkg) ? 'coach' : '', 'podium', 'final'].filter(Boolean);
  const front = starters(pkg).filter(p => seen(p) && slots.find(s => s.code === p.slot)?.line !== 'def');
  const lines = new Set(front.map(p => slots.find(s => s.code === p.slot)?.line));
  return ['result', lowOf(pkg) ? 'low' : '', 'back', subs(pkg).some(seen) ? 'bench' : '', ...(front.length > 5 && lines.size > 1 ? ['mid', 'att'] : ['front']), coach(pkg) ? 'coach' : '', 'podium', 'final'].filter(Boolean);
}
const DRAW = {
  result: resultSlide, low: lowSlide, podium: podiumSlide, final: finalSlide, coach: coachSlide, board: boardSlide,
  bench: (F, p, i, n) => lineSlide(F, p, i, n, 'bench'), back: (F, p, i, n) => lineSlide(F, p, i, n, 'back'), front: (F, p, i, n) => lineSlide(F, p, i, n, 'front'),
  def: (F, p, i, n) => lineSlide(F, p, i, n, 'def'), off: (F, p, i, n) => lineSlide(F, p, i, n, 'off'),
  mid: (F, p, i, n) => lineSlide(F, p, i, n, 'mid'), att: (F, p, i, n) => lineSlide(F, p, i, n, 'att')
};
const slide = (pkg, kind, format, index, total) => DRAW[kind](FORMATS[format], pkg, index, total);
function carousel(pkg, format = 'post') { const kinds = plan(pkg); return kinds.map((k, i) => slide(pkg, k, format, i + 1, kinds.length)); }

window.CamRedaccionPartido = Object.freeze({parse, place, problem, phrase, shortName, bestOf, lowOf, topsOf, teaserOf, howMany, fullName, ASK, starters, subs, coach, score, scoreText, NFL_SPOTS, NFL_CODES, unitOf, offense, defense, gradeOf, gradeText, slotsOf,
  formations: Object.keys(FORMATIONS), prepare, plan, slide, carousel, cover, resultCover,
  _test: {wideLayout: pkg => wideLayout(canvasFor(FORMATS.web).c, pkg), PITCH, board: () => lastBoard}});
})();
