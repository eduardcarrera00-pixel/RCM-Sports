/* CAM SPORTS · Perfil › Takes (23 dic 2026).
   Pedido de Eduard: «en la zona del perfil, mejora y unifica los Takes». Tus Takes son tu
   estante, el mismo de La Hemeroteca, y el que tocas se lee en el boleto de NFL y Fútbol:
   · «Tus Takes»: la barra de papel para escribir y el estante, del más nuevo al más viejo.
     De pie y dorado, se cumplió; tumbado y rojo, no; azul, crema o gris, los demás. En el
     perfil propio, el primer hueco es para el siguiente Take.
   · Debajo, las cifras con las flechas y un Take a la vez: cómo va, por qué lo dice
     (cam-take-resumen.js), la barra de votos y las respuestas. También se pasa tocando otro libro.
   · Con cuatro o más, el orden (Recientes, Más apoyados, Más cuestionados) y, si terminaron
     de formas distintas, las etiquetas que filtran.
   · El Unpopular Take se elige en su propio boleto y lleva una cinta en el libro.
   En un perfil ajeno: sin barra ni hueco, y con «Burrada / Lo firmo» para votar.
   Los datos y las acciones son de ae-profile.js. Aquí solo se piden los sellos
   (ae_public_take_verdicts, guardados un minuto) y cuántas respuestas tiene cada Take. */
(() => {
'use strict';
if (window.CamTakesPerfil) return;
const FRESH = 60000, MANY = 4, FEW_VOTES = 3;
const LEAGUES = {football: 'Fútbol', laliga: 'LaLiga', premier: 'Premier', ligamx: 'Liga MX', champions: 'Champions', nfl: 'NFL', colegial: 'Colegial'};
const MOVABLE = new Set(['nfl', 'football', 'laliga', 'premier', 'ligamx', 'champions']);
const ORDERS = {recent: 'Recientes', top: 'Más apoyados', debate: 'Más cuestionados'};
// Un pronóstico habla en futuro («ganará», «va a ganar»). Lo demás es una opinión: no se cumple ni deja de cumplirse.
const FUTURE = /(?<!\p{L})(\p{L}+(rá|rán|ré|remos)|(va|van|voy|vamos) a)(?!\p{L})/iu;
const ICON = {
  plus: '<path d="M12 5v14M5 12h14"/>', pen: '<path d="M4 20l1.200-4.500L16.500 4.200a2.100 2.100 0 0 1 3 3L8.500 18.800z"/><path d="M14.500 6.500l3 3"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', share: '<path d="M12 15V3m-4 4 4-4 4 4M7 11H5v9h14v-9h-2"/>'
};
const num = v => Math.max(0, Number(v) || 0);
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const client = () => { try { return typeof db !== 'undefined' ? db : window.db; } catch { return null; } };
const el = (tag, text, cls, attrs) => {
  const n = document.createElement(tag);
  if (text !== undefined && text !== null && text !== '') n.textContent = String(text);
  if (cls) n.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, String(v));
  return n;
};
const button = (text, cls, click, attrs) => { const b = el('button', text, cls, attrs); b.type = 'button'; if (click) b.addEventListener('click', click); return b; };
// Dibujos fijos del código, sin datos de nadie.
function icon(name, cls) {
  const box = el('span', null, cls || 'cam-tp-icon', {'aria-hidden': 'true'});
  box.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ICON[name] + '</svg>';
  return box;
}
function shortDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const opts = {day: 'numeric', month: 'short'};
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('es', opts).replace('.', '');
}

/* ---------- sellos y respuestas ---------- */
const seals = {map: new Map(), at: 0, loading: null};
function verdicts() {
  if (seals.loading) return seals.loading;
  if (seals.at && Date.now() - seals.at < FRESH) return Promise.resolve(seals.map);
  seals.loading = Promise.resolve().then(() => client().rpc('ae_public_take_verdicts')).then(r => {
    if (r?.error) throw r.error;
    seals.map = new Map((r?.data || []).filter(v => v.outcome).map(v => [String(v.take_id), v]));
    seals.at = Date.now();
  }).catch(() => { /* Sin sellos, los Takes salen igual. */ }).then(() => { seals.loading = null; return seals.map; });
  return seals.loading;
}
const counts = new Map();
let asked = new Set();
function loadCounts() {
  const ids = P.data.takes.filter(t => !t.hidden).map(t => String(t.id)).filter(id => !asked.has(id)), c = client();
  if (!c || !ids.length || typeof window.camTakeReplyCounts !== 'function') return;
  ids.forEach(id => asked.add(id));
  Promise.resolve(window.camTakeReplyCounts(c, ids)).then(r => {
    if (!r || r.error || !r.data) return;
    let changed = false;
    for (const id of ids) { const n = num(r.data.get(id)); if (counts.get(id) !== n) { counts.set(id, n); changed = true; } }
    if (changed && P.target?.isConnected && !P.target.hidden) paint();
  }).catch(() => {});
}
document.addEventListener('ae:takes-updated', () => { asked = new Set(); seals.at = 0; });

/* ---------- cada Take ---------- */
const P = {target: null, data: null, user: null, sel: null, order: 'recent', only: '', note: null, busy: false};
const id = t => String(t.id);
const votes = t => ({up: num(t.upvotes), down: num(t.downvotes)});
const total = t => num(t.upvotes) + num(t.downvotes);
const league = t => { const raw = String(t.competition || '').trim(); return LEAGUES[raw.toLowerCase()] || raw || LEAGUES[t.sport] || 'Otros'; };
const decides = t => window.camTakesOraculo?.decides?.(t) || null;
function stateOf(t) {
  if (t.hidden) return 'hidden';
  const seal = seals.map.get(id(t));
  if (seal) return seal.outcome === 'hit' ? 'hit' : 'miss';
  if (window.camTakesOraculo?.isMemory?.(t)) return 'debate';
  const when = decides(t);
  if (when) { const today = new Date(); today.setHours(0, 0, 0, 0); return when >= today ? 'play' : 'wait'; }
  return FUTURE.test(t.title_es || t.title || '') || window.camTakesVitrina?.isSeason?.(t) ? 'play' : 'debate';
}
function stateText(t, st) {
  if (st === 'play') { const when = decides(t); return when ? 'Se decide el ' + shortDate(when) : 'En juego'; }
  return {hit: '✓ Se cumplió', miss: '✕ No se cumplió', wait: 'Falta veredicto', debate: 'Para debatir', hidden: 'Oculto'}[st];
}
const newest = (a, b) => new Date(b.created_at) - new Date(a.created_at);
function ordered() {
  const list = P.data.takes.slice().sort(newest);
  if (P.order === 'top') return list.sort((a, b) => (num(b.upvotes) - num(b.downvotes)) - (num(a.upvotes) - num(a.downvotes)) || newest(a, b));
  if (P.order === 'debate') return list.sort((a, b) => num(b.downvotes) - num(a.downvotes) || newest(a, b));
  return list;
}

/* ---------- arriba: título, orden y la barra de papel ---------- */
function heading() {
  const {takes, own} = P.data, box = el('div', null, 'cam-gr-title');
  box.append(el('h3', own ? 'Tus Takes' : 'Sus Takes', 'cam-rg-title', {id: 'camTakesPerfilTitle'}));
  if (takes.length < MANY) return box;
  const pick = el('select', null, 'cam-tp-order', {'aria-label': 'Ordenar los Takes', 'data-f': 'order'});
  for (const [key, text] of Object.entries(ORDERS)) { const o = el('option', text); o.value = key; o.selected = key === P.order; pick.append(o); }
  pick.addEventListener('change', () => { P.order = pick.value; P.sel = null; paint({start: true}); });
  box.append(pick);
  return box;
}
function summary() {
  const {takes} = P.data, cast = takes.reduce((n, t) => n + total(t), 0), said = takes.reduce((n, t) => n + num(counts.get(id(t))), 0);
  return [plural(takes.length, 'Take', 'Takes'), cast ? plural(cast, 'voto', 'votos') : '', said ? plural(said, 'respuesta', 'respuestas') : ''].filter(Boolean).join(' · ');
}
function writeBar() {
  const b = button('', 'cam-tp-write', () => P.data.act.compose(), {'aria-label': 'Escribir mi Take', 'data-f': 'write'});
  b.append(el('span', '¿Qué crees que solo tú crees?', 'cam-tp-write-text'), icon('pen', 'cam-tp-write-pen'));
  return b;
}

/* ---------- el estante ---------- */
function slot(first) {
  const b = button('', 'cam-tp-slot', () => P.data.act.compose(), {'aria-label': first ? 'Escribir tu primer Take' : 'Escribir tu próximo Take', 'data-f': 'slot'});
  b.append(el('span', first ? 'Tu primer Take' : 'Tu próximo Take', 'cam-tkv-book-name'), icon('plus'));
  return b;
}
function shelf(list, filters) {
  const {own, unpopular} = P.data, make = window.camTakesVitrina?.book;
  const box = el('div', null, 'cam-tkv-shelf');
  const track = el('div', null, 'cam-tkv-shelf-track', {role: 'group', 'aria-label': own ? 'Tu estante: cada libro es un Take' : 'Su estante: cada libro es un Take', 'data-cam-no-swipe': ''});
  if (own && !P.only) track.append(slot(!P.data.takes.length));
  let pile = null;
  for (const t of typeof make === 'function' ? list : []) {
    const st = stateOf(t), b = make(t, st, votes(t), () => select(id(t)));
    b.dataset.f = 'book-' + id(t);
    b.setAttribute('aria-label', stateText(t, st).replace(/^[✓✕] /, '') + ': ' + (t.title || 'Take'));
    b.setAttribute('aria-pressed', String(id(t) === P.sel));
    if (unpopular && id(t) === String(unpopular)) b.append(el('span', null, 'cam-tp-ribbon', {'aria-hidden': 'true'}));
    // Los que no se cumplieron van tumbados, en pilas de tres como mucho.
    if (st !== 'miss') { pile = null; track.append(b); continue; }
    if (!pile || pile.children.length === 3) { pile = el('div', null, 'cam-tkv-pile'); track.append(pile); }
    pile.append(b);
  }
  // Con pocos libros, los huecos que faltan por llenar.
  if (own && !P.only) for (let i = P.data.takes.length; i < 5; i++) track.append(el('span', null, 'cam-tp-gap', {'aria-hidden': 'true'}));
  // Tan alto como el libro más alto (y lo que sube el elegido): sin aire de más con pocos votos.
  const tall = [...track.querySelectorAll('.cam-tkv-book:not(.is-miss)')].map(b => parseFloat(b.style.getPropertyValue('--book-h')) || 0);
  track.style.setProperty('--shelf-h', Math.max(172, ...tall) + 26 + 'px');
  box.append(track, el('div', null, 'cam-tkv-plank', {'aria-hidden': 'true'}));
  if (filters) box.append(filters);
  return box;
}
function keys() {
  const tally = new Map();
  for (const t of P.data.takes) { const st = stateOf(t); tally.set(st, (tally.get(st) || 0) + 1); }
  if (P.data.takes.length < MANY || tally.size < 2) { P.only = ''; return null; }
  const box = el('div', null, 'cam-tkv-keys', {role: 'group', 'aria-label': 'Cómo terminó: toca para filtrar'});
  for (const [key, text] of [['hit', tally.get('hit') === 1 ? 'se cumplió' : 'se cumplieron'], ['miss', 'no'], ['play', 'en juego'], ['wait', 'sin veredicto'], ['debate', tally.get('debate') === 1 ? 'debate' : 'debates']]) {
    if (!tally.get(key)) continue;
    const b = button('', 'cam-tkv-key is-' + key, () => { P.only = P.only === key ? '' : key; paint({start: true}); }, {'aria-pressed': String(P.only === key), 'data-f': 'key-' + key});
    b.append(el('span', null, 'cam-tkv-key-mark', {'aria-hidden': 'true'}), el('span', tally.get(key) + ' ' + text));
    box.append(b);
  }
  return box;
}

/* ---------- el Take que se lee ---------- */
// Rojo a la izquierda y azul a la derecha, cada color bajo su botón, como en NFL y Fútbol.
function meter(t, words = [['burrada', 'burradas'], ['firma', 'firmas']], spoken = ['burrada', 'lo firma']) {
  const {up, down} = votes(t), all = up + down;
  if (!all) return null;
  const raw = Math.round(up / all * 100), yes = up && down ? Math.min(99, Math.max(1, raw)) : raw, no = 100 - yes;
  const box = el('div', null, 'cam-tp-meter', {role: 'img', 'aria-label': no + ' % ' + spoken[0] + ', ' + plural(down, 'voto', 'votos') + '. ' + yes + ' % ' + spoken[1] + ', ' + plural(up, 'voto', 'votos') + '.'});
  const legend = el('div', null, 'cam-tp-legend'), track = el('div', null, 'cam-tp-track');
  for (const [cls, pct, n, word] of [['is-no', no, down, words[0][down === 1 ? 0 : 1]], ['is-yes', yes, up, words[1][up === 1 ? 0 : 1]]]) {
    const side = el('span', null, cls);
    side.append(el('strong', pct + '\u00a0%'), el('span', n + ' ' + word));
    legend.append(side);
    if (n) { const part = el('i', null, cls); part.style.setProperty('flex-grow', String(pct), 'important'); track.append(part); }
  }
  box.append(legend, track);
  return box;
}
async function run(t, job) {
  if (P.busy) return;
  P.busy = true; P.note = null;
  let failed;
  try { failed = await job(); } finally { P.busy = false; }
  if (typeof failed === 'string' && failed) { P.note = {id: id(t), text: failed}; if (P.target?.isConnected) paint(); }
}
function choices(t, st) {
  const mine = Number(t.my_vote) || 0;
  const box = el('div', null, 'cam-tp-choices', {role: 'group', 'aria-label': '¿Lo firmas o es una burrada?'});
  for (const [value, cls, text] of [[-1, 'is-no', 'Burrada'], [1, 'is-yes', 'Lo firmo']])
    box.append(button(text, 'cam-tp-choice ' + (mine && mine !== value ? 'is-plain' : cls), () => run(t, () => P.data.act.vote(t, value)), {'aria-pressed': String(mine === value), 'data-f': 'vote' + value}));
  return box;
}
function share(t, text, cls) {
  if (!window.CamPickShare) return null;
  const b = button(text, cls, () => window.CamPickShare.open(P.data.entry(t), {kind: 'take', opener: b}), {'aria-label': 'Compartir Take: ' + (t.title || 'Take'), 'data-f': 'share'});
  if (!text) b.append(icon('share'));
  return b;
}
function tools(t) {
  const {unpopular, act} = P.data, on = Boolean(unpopular) && id(t) === String(unpopular), box = el('div', null, 'cam-tp-tools');
  if (MOVABLE.has(t.sport)) box.append(button('Cambiar comunidad', null, () => act.move(t), {'aria-label': 'Cambiar entre NFL y Fútbol el Take: ' + (t.title || 'Take'), 'data-f': 'move'}));
  if (!t.hidden) box.append(button(on ? '✓ Tu Unpopular Take' : 'Marcar Unpopular Take', null, () => run(t, () => act.mark(on ? null : t)), {'aria-pressed': String(on), 'data-f': 'mark'}));
  return box.children.length ? box : null;
}
function reader(t) {
  const {own, act} = P.data, st = stateOf(t), seal = seals.map.get(id(t)), said = num(counts.get(id(t))), cast = total(t);
  const ticket = el('article', null, 'cam-rg-ticket cam-tp-ticket is-' + st, {'data-take': id(t)});
  const band = el('div', null, 'cam-rg-band');
  band.append(el('span', [league(t), shortDate(t.created_at)].filter(Boolean).join(' · '), 'cam-rg-band-name'), el('span', stateText(t, st), 'cam-gr-band-note'));
  const body = el('div', null, 'cam-rg-body'), title = el('h4', null, 'cam-tp-take');
  title.append(t.hidden ? el('span', t.title || 'Take') : button(t.title || 'Take', 'ae-profile-take-title-link', () => act.open(t), {'aria-label': 'Leer Take y abrir conversación: ' + (t.title || 'Take'), 'data-f': 'title'}));
  body.append(title);
  if (seal?.score) body.append(el('p', 'Terminó ' + seal.score, 'cam-tp-result'));
  const flat = text => String(text || '').replace(/\s+/g, ' ').trim(), full = flat(t.body), why = flat(window.camTakeResumen?.(t)) || (full.length > 220 ? full.slice(0, 219).replace(/\s+\S*$/, '') + '…' : full);
  if (why && why !== flat(t.title)) body.append(el('p', why, 'cam-tp-why'));
  if (t.hidden) body.append(el('p', 'Lo ocultó la moderación. Solo lo ves tú.', 'cam-tp-why'));
  else if (why !== full) body.append(button('Leer completo ›', 'cam-rg-link', () => act.open(t), {'data-f': 'read'}));
  const paper = el('div', null, 'cam-rg-paper cam-tp-paper'), asks = own && !t.hidden && !seal && cast < FEW_VOTES;
  if (!own && !seal) paper.append(choices(t, st));
  const bar = meter(t);
  if (bar) paper.append(bar);
  if (!t.hidden) {
    const row = el('div', null, 'cam-tp-row');
    row.append(el('span', cast ? plural(cast, 'voto', 'votos') : 'Aún sin votos', 'cam-tp-votes'));
    const quick = asks ? null : share(t, '', 'cam-tp-share');
    if (quick) row.append(quick);
    row.append(button(said ? plural(said, 'respuesta', 'respuestas') + ' ›' : own ? 'Comentar ›' : 'Responder ›', 'cam-tp-talk', () => act.open(t, !said), {'aria-label': (said ? 'Ver ' + plural(said, 'respuesta', 'respuestas') + ' del Take: ' : 'Responder al Take: ') + (t.title || 'Take'), 'data-f': 'talk'}));
    paper.append(row);
    // Un Take propio con pocos votos: lo que toca es enseñarlo.
    const push = asks ? share(t, 'Compartir y pedir votos', 'cam-rg-go') : null;
    if (push) paper.append(push);
  }
  const extra = own ? tools(t) : null;
  if (extra) paper.append(extra);
  paper.append(el('p', P.note?.id === id(t) ? P.note.text : '', 'cam-tp-note', {role: 'status'}));
  ticket.append(band, body, el('span', null, 'cam-rg-cut', {'aria-hidden': 'true'}), paper);
  return ticket;
}
function arrows(list, at, pick = select, what = 'Take') {
  const box = el('div', null, 'cam-tp-nav');
  for (const [step, name, label] of [[-1, 'back', what + ' anterior'], [1, 'next', what + ' siguiente']]) {
    const b = button('', 'cam-tp-arrow', () => pick(id(list[at + step])), {'aria-label': label, 'data-f': name});
    b.disabled = !list[at + step];
    b.append(icon(name));
    box.append(b);
  }
  return box;
}

/* ---------- pintar ---------- */
function select(key) {
  if (key === P.sel) return;
  P.sel = key; P.note = null;
  paint({reveal: true});
}
// El libro elegido, a la vista dentro del estante (sin mover la página).
function reveal(track, smooth) {
  const book = track?.querySelector('[aria-pressed="true"]');
  if (!book) return;
  const a = track.getBoundingClientRect(), b = book.getBoundingClientRect();
  if (b.left >= a.left + 16 && b.right <= a.right - 16) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({left: track.scrollLeft + b.left - a.left - (a.width - b.width) / 2, behavior: smooth && !calm ? 'smooth' : 'instant'});
}
function paint(how = {}) {
  const {target, data} = P, focus = target.contains(document.activeElement) ? document.activeElement.dataset.f : null;
  const x = how.start ? 0 : target.querySelector('.cam-tkv-shelf-track')?.scrollLeft || 0;
  const box = el('section', null, 'cam-gr-block cam-tp', {'aria-labelledby': 'camTakesPerfilTitle'});
  if (data.error) {
    box.append(heading(), el('p', data.error, 'cam-rg-empty', {role: 'status'}), button('Reintentar', 'cam-rg-link', () => data.act.retry(), {'data-f': 'retry'}));
    target.replaceChildren(box);
    return;
  }
  if (!data.takes.length && !data.own) { target.replaceChildren(el('p', 'Todavía no hay Takes públicos en este perfil.', 'cam-rg-empty')); return; }
  const filters = keys();   // antes que la lista: quita el filtro si ya no aplica
  if (P.only && !data.takes.some(t => stateOf(t) === P.only)) P.only = '';
  const list = ordered().filter(t => !P.only || stateOf(t) === P.only);
  let at = list.findIndex(t => id(t) === P.sel);
  if (at < 0 && list.length) { at = 0; P.sel = id(list[0]); }
  box.append(heading());
  if (data.own) box.append(writeBar());
  box.append(shelf(list, filters));
  if (list.length) {
    // Las cifras y las flechas van encima del boleto: así no se mueven al pasar de un Take largo a uno corto.
    const bar = el('div', null, 'cam-tp-bar');
    bar.append(el('p', summary(), 'cam-tp-sum'));
    if (list.length > 1) bar.append(arrows(list, at));
    box.append(bar, reader(list[at]));
  } else box.append(el('p', 'Tu estante está por estrenar', 'cam-tp-lead'), el('p', 'Cada Take que publiques se queda aquí como un libro: dorado si se cumple, rojo si no.', 'cam-tp-sum'));
  target.replaceChildren(box);
  const track = box.querySelector('.cam-tkv-shelf-track');
  track.scrollTo({left: x, behavior: 'instant'});
  reveal(track, how.reveal);
  if (focus) {
    const back = box.querySelector('[data-f="' + CSS.escape(focus) + '"]:not(:disabled)') || (/^(back|next)$/.test(focus) ? box.querySelector('.cam-tp-arrow:not(:disabled)') : null);
    back?.focus({preventScroll: true});
  }
}
/* data: {user, takes, own, unpopular, error, entry(t), act: {open, vote, compose, move, mark, retry}} */
function render(target, data) {
  if (P.user !== data.user) Object.assign(P, {sel: null, order: 'recent', only: '', note: null, busy: false});
  Object.assign(P, {target, data, user: data.user});
  paint();
  loadCounts();
}
window.CamTakesPerfil = Object.freeze({
  render, verdicts,
  select: key => { P.sel = String(key); P.only = ''; },
  reset: () => { P.user = null; P.data = null; },
  piezas: Object.freeze({el, button, icon, num, plural, shortDate, meter, arrows, reveal}),   // las usa cam-picks-perfil.js
  _test: {stateOf, state: P}
});
})();
