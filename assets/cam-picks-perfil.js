/* CAM SPORTS · Perfil › Picks (23 dic 2026).
   Pedido de Eduard: seguir con Picks después de Rangos, Grupo y Takes. Mismo orden que Takes,
   con lo propio de Picks: la comanda, que ya era la tarjeta de un Pick en Inicio (2 dic).
   · «Tus Picks»: la barra de papel para cocinar otro y las comandas colgadas, de la más nueva
     a la más vieja. Dorada, salió; roja, no; de papel, en juego. Cuantas más selecciones, más
     larga. En el perfil propio, el primer sitio es para el siguiente Pick.
   · Debajo, los puntos con las flechas y un Pick a la vez: cada selección con su ✓ o su ✕ y
     cómo quedó el partido (lo mismo que en Historial), lo que sumó o lo que suma si sale.
   · Con cuatro o más y resultados distintos, las etiquetas que filtran.
   · Propio y sin cinco Picks resueltos este mes: cuánto falta para entrar en la tabla de Chefs.
   En un perfil ajeno: sin barra ni sitio libre, y con «En contra / A favor» en lo que se juega.
   Los datos y el voto son de ae-profile.js; aquí solo se piden los marcadores (dos consultas
   pequeñas, de diez en diez Picks). */
(() => {
'use strict';
if (window.CamPicksPerfil) return;
const {el, button, icon, num, plural, shortDate, meter, arrows, reveal} = window.CamTakesPerfil.piezas;
const MANY = 4, FEW_VOTES = 3, NEED = 5, BATCH = 10, TZ = 'America/Toronto';
const K = () => window.camPickPiezas;
const SPORT = {
  nfl: '<path d="M4.500 19.500C3 13 5 8 8.500 5.500S17 3 19.500 4.500C21 11 19 16 15.500 18.500S7 21 4.500 19.500zM9 15l6-6M10 11.500l2.500 2.500M12 9.500l2.500 2.500"/>',
  ball: '<circle cx="12" cy="12" r="8.500"/><path d="M12 8.300l3.500 2.600-1.300 4.100H9.800l-1.300-4.100zM12 8.300V3.600M15.500 10.900l4.500-1.500M14.200 15l2.800 3.800M9.800 15L7 18.800M8.500 10.900L4 9.400"/>'
};
const id = p => String(p.id);
const total = p => num(p.upvotes) + num(p.downvotes);
const points = v => window.CamRangos?.score ? window.CamRangos.score('picks', v) : (Number(v) > 0 ? '+' : '') + Number(v || 0).toFixed(1);
const inPoints = v => { const text = points(v); return text + (/^[+−]1(\.0)?$/.test(text) ? ' punto' : ' puntos'); };
const day = value => shortDate(String(value).slice(0, 10) + 'T12:00:00');
const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
const month = value => new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit'}).format(new Date(value));

const P = {target: null, data: null, user: null, sel: null, only: '', note: null, busy: false};
function stateOf(p) {
  if (['won', 'lost', 'void'].includes(p.outcome)) return p.outcome;
  return p.moderation_status === 'pending' ? 'review' : 'live';
}
function stateText(p, st) {
  if (st !== 'live') return {won: '✓ Acertado', lost: '✕ Fallado', void: 'Anulado', review: 'En revisión'}[st];
  const when = String(p.event_date || '').slice(0, 10);
  return !when ? 'En juego' : when === today() ? 'Se juega hoy' : when > today() ? 'Se juega el ' + day(when) : 'Esperando resultado';
}
const newest = (a, b) => new Date(b.created_at) - new Date(a.created_at);

/* ---------- los marcadores, de diez en diez ---------- */
const scores = new Map();
let asked = new Set();
function loadScores(list, at) {
  const near = list.slice(Math.max(0, at - 2), at + BATCH).filter(p => stateOf(p) !== 'review' && !asked.has(id(p)));
  // Se pide cuando el Pick abierto lo necesita, no uno a uno al pasar.
  if (!K() || !near.length || asked.has(id(list[at]))) return;
  near.forEach(p => asked.add(id(p)));
  K().scores(near).then(found => {
    for (const [key, game] of found) scores.set(key, game);
    if (found.size && P.target?.isConnected && !P.target.hidden) paint();
  }).catch(() => {});
}
const linesOf = p => K() ? K().lines({...p, scores}) : [];

/* ---------- las comandas ---------- */
const isNfl = p => (Array.isArray(p.legs) ? p.legs : []).some(l => l?.sport === 'NFL');
// En la comanda, solo de quién habla cada selección: «Saints», «Más de 3.5 goles».
function short(line) {
  const text = K().choice(line.selection, line.leg.sport).split(' · ')[0], winner = /^Gana\s+(.+)$/i.exec(text);
  const out = winner ? K().team(winner[1], line.leg.sport) : text.replace(/^Ambos equipos marcan$/i, 'Ambos marcan');
  return out.length > 30 ? out.slice(0, 29).replace(/\s+\S*$/, '') + '…' : out;
}
function comanda(p) {
  const st = stateOf(p), lines = linesOf(p), odds = K()?.momio(p.american_odds) || '—', shown = lines.length > 4 ? lines.slice(0, 3) : lines;
  const hook = el('span', null, 'cam-pc-hook'), b = button('', 'cam-pc-ticket is-' + st, () => select(id(p)), {'data-f': 'pick-' + id(p), 'data-pick': id(p), 'aria-pressed': String(id(p) === P.sel),
    'aria-label': stateText(p, st).replace(/^[✓✕] /, '') + ': ' + (lines.map(short).join(' y ') || p.title || 'Pick') + ', momio ' + odds});
  const top = el('span', null, 'cam-pc-odds');
  const ball = el('span', null, 'cam-pc-sport');
  ball.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + SPORT[isNfl(p) ? 'nfl' : 'ball'] + '</svg>';
  top.append(ball, el('strong', odds));
  const list = el('span', null, 'cam-pc-names');
  for (const line of shown) list.append(el('span', short(line)));
  if (!lines.length) list.append(el('span', p.title || 'Pick'));
  if (lines.length > shown.length) list.append(el('span', 'y ' + (lines.length - shown.length) + ' más'));
  b.append(top, list, el('span', st === 'live' ? (p.event_date ? day(p.event_date) : 'En juego') : {won: '✓', lost: '✕', void: 'Anulado', review: 'En revisión'}[st], 'cam-pc-stamp'));
  for (const n of b.children) n.setAttribute('aria-hidden', 'true');
  hook.append(b);
  return hook;
}
function slot(first) {
  const hook = el('span', null, 'cam-pc-hook'), b = button('', 'cam-pc-slot', () => P.data.act.compose(), {'aria-label': first ? 'Cocinar tu primer Pick' : 'Cocinar tu próximo Pick', 'data-f': 'slot'});
  b.append(icon('plus'), el('span', first ? 'Tu primer Pick' : 'Tu próximo Pick'));
  hook.append(b);
  return hook;
}
function rail(list, filters) {
  const {own, picks} = P.data, box = el('div', null, 'cam-pc-rail');
  const track = el('div', null, 'cam-pc-track', {role: 'group', 'aria-label': own ? 'Tus comandas: cada una es un Pick' : 'Sus comandas: cada una es un Pick', 'data-cam-no-swipe': ''});
  if (own && !P.only) track.append(slot(!picks.length));
  track.append(...list.map(comanda));
  if (own && !P.only) for (let i = picks.length; i < 3; i++) { const gap = el('span', null, 'cam-pc-hook', {'aria-hidden': 'true'}); gap.append(el('span', null, 'cam-pc-gap')); track.append(gap); }
  box.append(el('div', null, 'cam-pc-bar', {'aria-hidden': 'true'}), track);
  if (filters) box.append(filters);
  return box;
}
function keys() {
  const tally = new Map();
  for (const p of P.data.picks) { const st = stateOf(p); tally.set(st, (tally.get(st) || 0) + 1); }
  if (P.data.picks.length < MANY || tally.size < 2) { P.only = ''; return null; }
  const box = el('div', null, 'cam-tkv-keys', {role: 'group', 'aria-label': 'Cómo terminó: toca para filtrar'});
  for (const [key, one, many] of [['won', 'acertado', 'acertados'], ['lost', 'fallado', 'fallados'], ['live', 'en juego', 'en juego'], ['void', 'anulado', 'anulados'], ['review', 'en revisión', 'en revisión']]) {
    if (!tally.get(key)) continue;
    const b = button('', 'cam-tkv-key is-' + key, () => { P.only = P.only === key ? '' : key; paint({start: true}); }, {'aria-pressed': String(P.only === key), 'data-f': 'key-' + key});
    b.append(el('span', null, 'cam-tkv-key-mark', {'aria-hidden': 'true'}), el('span', plural(tally.get(key), one, many)));
    box.append(b);
  }
  return box;
}

/* ---------- las cifras y el Pick que se lee ---------- */
function summary() {
  const done = P.data.picks.filter(p => p.outcome === 'won' || p.outcome === 'lost'), won = done.filter(p => p.outcome === 'won').length;
  if (!done.length) return plural(P.data.picks.length, 'Pick', 'Picks') + ', sin resultados todavía';
  return inPoints(done.reduce((n, p) => n + (Number(p.result_points) || 0), 0)) + ' · ' + (won === 1 && done.length === 1 ? '1 de 1 acertado' : won + ' de ' + done.length + ' acertados');
}
async function run(p, job) {
  if (P.busy) return;
  P.busy = true; P.note = null;
  let failed;
  try { failed = await job(); } finally { P.busy = false; }
  if (typeof failed === 'string' && failed) { P.note = {id: id(p), text: failed}; if (P.target?.isConnected) paint(); }
}
function choices(p) {
  const mine = Number(p.my_vote) || 0, box = el('div', null, 'cam-tp-choices', {role: 'group', 'aria-label': 'Votar este Pick'});
  for (const [value, cls, text] of [[-1, 'is-no', 'En contra'], [1, 'is-yes', 'A favor']])
    box.append(button(text, 'cam-tp-choice ' + (mine && mine !== value ? 'is-plain' : cls), () => run(p, () => P.data.act.vote(p, value)), {'aria-pressed': String(mine === value), 'data-f': 'vote' + value}));
  return box;
}
function share(p, text, cls) {
  if (!window.CamPickShare) return null;
  const b = button(text, cls, () => window.CamPickShare.open(p, {opener: b}), {'aria-label': (text || 'Compartir Pick') + ': ' + (p.title || 'Pick'), 'data-f': 'share'});
  if (!text) b.append(icon('share'));
  return b;
}
// Lo que vale: acertar suma lo que paga el momio; fallar resta 1.
function worth(p, st) {
  const {own} = P.data, gain = Number(p.decimal_odds) - 1;
  if (st === 'won') return (own ? 'Te dio ' : 'Sumó ') + inPoints(p.result_points) + '.';
  if (st === 'lost') return own ? 'Te restó 1 punto.' : 'Restó 1 punto.';
  if (st === 'void') return 'Se anuló: ni suma ni resta.';
  if (st === 'review') return 'Lo estamos revisando. En cuanto se apruebe, lo verán todos.';
  return gain > 0 ? 'Si sale, ' + inPoints(gain) + '. Si no, −1.' : 'Acertar suma lo que paga el momio; fallar resta 1.';
}
function reader(p) {
  const {own, act} = P.data, st = stateOf(p), lines = linesOf(p), cast = total(p), said = num(p.comments_count), open = st === 'live' && Boolean(K()?.isActive(p));
  const sports = [...new Set(lines.map(x => x.leg.sport).filter(Boolean))];
  const ticket = el('article', null, 'cam-rg-ticket cam-tp-ticket is-' + ({won: 'hit', lost: 'miss'}[st] || st), {'data-pick': id(p)});
  const band = el('div', null, 'cam-rg-band');
  band.append(el('span', [sports.length === 1 ? sports[0] : sports.length ? 'NFL y Fútbol' : 'Pick', shortDate(p.created_at)].join(' · '), 'cam-rg-band-name'), el('span', stateText(p, st), 'cam-gr-band-note'));
  const body = el('div', null, 'cam-rg-body'), head = el('div', null, 'cam-pc-head'), odds = K()?.momio(p.american_odds) || '—';
  head.append(el('h4', lines.length > 1 ? 'Parlay de ' + lines.length : 'Directa', 'cam-pc-kind'), el('strong', odds, 'cam-pc-price', {'aria-label': 'Momio ' + odds}));
  const list = el('ol', null, 'cam-pc-lines');
  for (const line of lines) {
    const li = el('li', null, 'cam-pc-line'), copy = el('span', null, 'cam-pc-line-text'), outcome = ['won', 'lost'].includes(line.outcome) ? line.outcome : null;
    copy.append(el('strong', K().choice(line.selection, line.leg.sport) || p.title || 'Pronóstico'));
    if (line.score) copy.append(K().score(line.leg, scores));
    const mark = K().mark(outcome);
    if (outcome) { mark.setAttribute('role', 'img'); mark.setAttribute('aria-label', outcome === 'won' ? 'Salió' : 'No salió'); }
    li.append(mark, copy);
    list.append(li);
  }
  if (!lines.length) list.append(el('li', p.title || 'Pick', 'cam-pc-line'));
  body.append(head, list);
  const why = String(p.explanation || '').replace(/\s+/g, ' ').trim();
  if (why) body.append(el('p', why.length > 200 ? why.slice(0, 199).replace(/[\s,;:.]*\s\S*$/, '') + '…' : why, 'cam-tp-why'));
  body.append(button('Ver Pick completo ›', 'cam-rg-link', () => act.open(p), {'data-f': 'open'}));
  const paper = el('div', null, 'cam-rg-paper cam-tp-paper');
  paper.append(el('p', worth(p, st), 'cam-pc-worth'));
  if (!own && open) paper.append(choices(p));
  const bar = meter(p, [['en contra', 'en contra'], ['a favor', 'a favor']], ['en contra', 'a favor']);
  if (bar) paper.append(bar);
  if (st !== 'review') {
    const push = own ? (st === 'won' ? 'Compartir mi acierto' : open && cast < FEW_VOTES ? 'Compartir y pedir votos' : '') : '';
    const row = el('div', null, 'cam-tp-row'), quick = push ? null : share(p, '', 'cam-tp-share');
    row.append(el('span', cast ? plural(cast, 'voto', 'votos') : 'Sin votos', 'cam-tp-votes'));
    if (quick) row.append(quick);
    row.append(button(said ? plural(said, 'comentario', 'comentarios') + ' ›' : 'Comentar ›', 'cam-tp-talk', () => act.open(p), {'aria-label': (said ? 'Ver ' + plural(said, 'comentario', 'comentarios') : 'Comentar') + ' del Pick: ' + (p.title || 'Pick'), 'data-f': 'talk'}));
    paper.append(row);
    const go = push ? share(p, push, 'cam-rg-go') : null;
    if (go) paper.append(go);
  }
  paper.append(el('p', P.note?.id === id(p) ? P.note.text : '', 'cam-tp-note', {role: 'status'}));
  ticket.append(band, body, el('span', null, 'cam-rg-cut', {'aria-hidden': 'true'}), paper);
  return ticket;
}
// La tabla de Chefs pide cinco Picks resueltos en el mes.
function goal() {
  const now = month(Date.now()), name = window.CamRangos?.monthName?.(now) || 'este mes';
  const done = P.data.picks.filter(p => (p.outcome === 'won' || p.outcome === 'lost') && p.moderation_status === 'approved' && p.settled_at && month(p.settled_at) === now).length;
  if (done >= NEED) return null;
  const box = el('article', null, 'cam-rg-ticket cam-pc-goal'), band = el('div', null, 'cam-rg-band'), paper = el('div', null, 'cam-rg-paper'), segs = el('div', null, 'cam-rg-segs', {'aria-hidden': 'true'});
  band.append(el('span', 'Tabla de Chefs', 'cam-rg-band-name'), el('span', name.charAt(0).toLocaleUpperCase('es') + name.slice(1), 'cam-gr-band-note'));
  for (let i = 0; i < NEED; i++) segs.append(el('span', null, i < done ? 'is-done' : null));
  const left = NEED - done;
  paper.append(el('p', done ? (left === 1 ? 'Te falta 1 Pick para entrar' : 'Te faltan ' + left + ' Picks para entrar') : 'Con ' + NEED + ' Picks entras en la tabla', 'cam-rg-task'),
    el('p', 'Acertar suma lo que paga el momio; fallar resta 1.', 'cam-rg-task-sub'), segs, el('p', done + ' de ' + NEED + ' con resultado en ' + name, 'cam-rg-count'),
    button('Ver la tabla ›', 'cam-gr-link', () => P.data.act.table(), {'data-f': 'table'}));
  box.append(band, paper);
  return box;
}

/* ---------- pintar ---------- */
function select(key) {
  if (key === P.sel) return;
  P.sel = key; P.note = null;
  paint({reveal: true});
}
function paint(how = {}) {
  const {target, data} = P, focus = target.contains(document.activeElement) ? document.activeElement.dataset.f : null;
  const x = how.start ? 0 : target.querySelector('.cam-pc-track')?.scrollLeft || 0;
  const box = el('section', null, 'cam-gr-block cam-tp', {'aria-labelledby': 'camPicksPerfilTitle'}), title = el('div', null, 'cam-gr-title');
  title.append(el('h3', data.own ? 'Tus Picks' : 'Sus Picks', 'cam-rg-title', {id: 'camPicksPerfilTitle'}));
  if (data.error) {
    box.append(title, el('p', data.error, 'cam-rg-empty', {role: 'status'}), button('Reintentar', 'cam-rg-link', () => data.act.retry(), {'data-f': 'retry'}));
    target.replaceChildren(box);
    return;
  }
  if (!data.picks.length && !data.own) { target.replaceChildren(el('p', 'Este aficionado no tiene Picks públicos disponibles.', 'cam-rg-empty')); return; }
  const filters = keys();
  if (P.only && !data.picks.some(p => stateOf(p) === P.only)) P.only = '';
  const list = data.picks.slice().sort(newest).filter(p => !P.only || stateOf(p) === P.only);
  let at = list.findIndex(p => id(p) === P.sel);
  if (at < 0 && list.length) { at = 0; P.sel = id(list[0]); }
  box.append(title);
  if (data.own) {
    const write = button('', 'cam-tp-write', () => data.act.compose(), {'aria-label': 'Cocinar mi Pick', 'data-f': 'write'});
    write.append(el('span', data.picks.length ? 'Cocina tu próximo Pick' : 'Cocina tu primer Pick', 'cam-tp-write-text'), icon('pen', 'cam-tp-write-pen'));
    box.append(write);
  }
  box.append(rail(list, filters));
  if (list.length) {
    const bar = el('div', null, 'cam-tp-bar');
    bar.append(el('p', summary(), 'cam-tp-sum'));
    if (list.length > 1) bar.append(arrows(list, at, select, 'Pick'));
    box.append(bar, reader(list[at]));
  } else box.append(el('p', 'Tu cocina está por estrenar', 'cam-tp-lead'), el('p', 'Cada Pick que publiques se cuelga aquí como una comanda: dorada si sale, roja si no.', 'cam-tp-sum'));
  const chefs = data.own ? goal() : null;
  if (chefs) box.append(chefs);
  target.replaceChildren(box);
  const track = box.querySelector('.cam-pc-track');
  track.scrollTo({left: x, behavior: 'instant'});
  reveal(track, how.reveal);
  if (focus) {
    const back = box.querySelector('[data-f="' + CSS.escape(focus) + '"]:not(:disabled)') || (/^(back|next)$/.test(focus) ? box.querySelector('.cam-tp-arrow:not(:disabled)') : null);
    back?.focus({preventScroll: true});
  }
  if (list.length) loadScores(list, at);
}
/* data: {user, picks, own, error, act: {open, vote, compose, table, retry}} */
function render(target, data) {
  if (P.user !== data.user) { Object.assign(P, {sel: null, only: '', note: null, busy: false}); asked = new Set(); }
  Object.assign(P, {target, data, user: data.user});
  paint();
}
document.addEventListener('ae:picks-updated', () => { asked = new Set(); });
window.CamPicksPerfil = Object.freeze({render, reset: () => { P.user = null; P.data = null; }, _test: {stateOf, state: P}});
})();
