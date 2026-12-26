/* CAM SPORTS · Perfil › Grupo (23 dic 2026).
   Pedido de Eduard: que la zona de grupos dé ganas de crear uno; si ya se tienen,
   que se vean en juego; y al final, las clasificaciones en las que se compite,
   aunque sean las públicas. De arriba abajo, con el boleto de Rangos:
   · Sin grupo: el tipo de grupo, el podio con dos sitios libres y el nombre.
   · Con grupos: un boleto por grupo (tres como mucho; los demás, en lista) con su
     tabla de la semana, del mes o total, y en el papel qué toca: elegir o invitar.
     Uno de Takes enseña los últimos (cam-grupo-takes.js); los demás, cuántos guardan.
   · «Tus jornadas»: cam-profile-quiniela.js.
   · «Tus clasificaciones»: NFL, Fútbol, cada liga y Picks. Se toca una y sale su
     trozo de tabla.
   En un perfil ajeno: sus grupos visibles y sus clasificaciones, sin papel.
   Llamadas: cam_profile_party una vez por perfil; cam_party_ranking por cada grupo
   a la vista; cam_quiniela_table y cam_chef_table, solo de lo que juega y guardadas
   un minuto. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const top = $('camProfileParties'), tail = $('camProfileStandings');
if (!top || !tail) return;
const G = () => window.camParties, R = () => window.CamRangos;
const LEAGUES = {laliga: 'LaLiga', premier: 'Premier', ligamx: 'Liga MX', champions: 'Champions'};
const TABLES = {nfl: 'Quiniela NFL', football: 'Quiniela Fútbol', ligamx: LEAGUES.ligamx, laliga: LEAGUES.laliga, premier: LEAGUES.premier, champions: LEAGUES.champions, picks: 'Picks'};
const PERIODS = {week: 'Semana', month: 'Mes', total: 'Total'};
const NAMES = ['La familia', 'La oficina', 'Los primos'];
const GROUP_HINTS = {
  picks: 'Compitan por el primer lugar con sus Picks.',
  quiniela: 'Sumen puntos con sus pronósticos de NFL y fútbol.',
  takes: 'Publiquen, voten y comenten Takes solo entre ustedes.'
};
const OPEN = 3, FRESH = 60000;
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const clean = name => String(name || 'Aficionado').replace(/^@+/, '');
const cap = text => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);
const client = () => { try { return typeof db !== 'undefined' ? db : window.db; } catch { return null; } };
const el = (tag, text, cls, attrs) => {
  const n = document.createElement(tag);
  if (text !== undefined && text !== null && text !== '') n.textContent = String(text);
  if (cls) n.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, String(v));
  return n;
};
const button = (text, cls, click, attrs) => { const b = el('button', text, cls, attrs); b.type = 'button'; if (click) b.addEventListener('click', click); return b; };
async function rpc(name, args) {
  const r = await client().rpc(name, args);
  if (r?.error) throw r.error;
  return r?.data;
}

const P = {user: null, own: false, tab: null, data: null, error: '', req: 0, stale: false};
const alive = req => req === P.req;
const store = new Map();
function remember(key, load) {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < FRESH) return hit.promise;
  const promise = Promise.resolve().then(load);
  store.set(key, {at: Date.now(), promise});
  promise.catch(() => store.delete(key));
  return promise;
}

/* ---------- piezas ---------- */
function head(text, id, link) {
  const box = el('div', null, 'cam-gr-title');
  box.append(el('h3', text, 'cam-rg-title', {id}));
  if (link) box.append(link);
  return box;
}
function band(name, tabs) {
  const box = el('div', null, 'cam-rg-band');
  box.append(el('span', name, 'cam-rg-band-name'));
  if (tabs) box.append(tabs);
  return box;
}
function periods(options, current, pick) {
  const box = el('span', null, 'cam-rg-period', {role: 'group', 'aria-label': 'Periodo'});
  for (const [key, text] of options) box.append(button(text, null, () => { if (key !== current) pick(key); }, {'data-period': key, 'aria-pressed': String(key === current)}));
  return box;
}
const cut = () => el('span', null, 'cam-rg-cut', {'aria-hidden': 'true'});
const me = () => clean($('aeProfileTitle')?.textContent);

/* Una fila de tabla: puesto, escudo, quién, distancia contigo y puntos. */
function person(row, mine, format, hits) {
  const own = row.user_id === P.user, name = clean(row.username), shown = own && P.own ? 'Tú' : name;
  const n = own ? el('div', null, 'cam-rg-row is-mine', {role: 'group'}) : button('', 'cam-rg-row', () => window.openAePublicProfile?.(row.user_id));
  const delta = mine ? num(row.points) - num(mine.points) : 0, gap = format.gap(delta);
  const note = own || !mine ? hits(row) : !delta ? 'mismos puntos' : P.own ? (delta > 0 ? 'te saca ' : 'le sacas ') + gap : gap + (delta > 0 ? ' más' : ' menos');
  const who = el('span', null, 'cam-rg-who');
  who.append(el('span', shown, 'cam-rg-name'), el('span', note, 'cam-rg-note'));
  n.append(el('span', row.position, 'cam-rg-pos'), G().face(name, row.user_id, 'cam-rg-crest'), who, el('strong', format.points(row.points), 'cam-rg-pts'));
  for (const child of n.children) child.setAttribute('aria-hidden', 'true');
  n.setAttribute('aria-label', 'Puesto ' + row.position + ': ' + shown + ', ' + format.points(row.points) + ' puntos. ' + cap(note) + '.' + (own ? '' : ' Ver perfil'));
  return n;
}
function rows(items, mine, format, hits) {
  const ol = el('ol', null, 'cam-rg-list');
  for (const item of items) {
    const li = el('li');
    li.append(item.gap ? el('span', plural(item.gap, 'puesto más', 'puestos más'), 'cam-rg-gap') : person(item.row, mine, format, hits));
    ol.append(li);
  }
  return ol;
}
const near = (all, index) => R()?.nearby ? R().nearby(all, index, 0) : all.slice(0, 5).map(row => ({row}));
const formatOf = picks => ({
  points: v => picks ? R().score('picks', v) : num(v).toLocaleString('es', {maximumFractionDigits: 2}),
  gap: v => picks ? R().gapText('picks', v) : String(Math.abs(Math.round(num(v) * 100) / 100)).replace('.', ',')
});

/* ---------- sin grupo: arma el tuyo ---------- */
function starter() {
  const box = el('section', null, 'cam-gr-block', {'aria-labelledby': 'camGrupoTitle'});
  const ticket = el('article', null, 'cam-rg-ticket cam-gr-start');
  const input = el('input', null, 'cam-gr-input', {id: 'camGrupoName', type: 'text', autocomplete: 'off', maxlength: '120', enterkeyhint: 'done', placeholder: 'Los del barrio', 'aria-describedby': 'camGrupoError'});
  const error = el('p', '', 'cam-gr-error', {id: 'camGrupoError', role: 'alert'});
  const say = text => { error.textContent = text; error.hidden = !text; };
  say('');
  input.addEventListener('input', () => say(''));
  let kind = null;
  const types = el('div', null, 'cam-rg-band cam-rg-period', {role: 'group', 'aria-label': 'Tipo de grupo', 'aria-describedby': 'camGrupoHint'});
  const hint = el('p', 'Elige un tipo de grupo para empezar.', 'cam-rg-sub', {id: 'camGrupoHint', 'aria-live': 'polite'});
  for (const [key, text] of Object.entries(GROUP_HINTS)) {
    types.append(button(G().kinds[key], 'flex-1', () => {
      kind = key;
      for (const option of types.children) option.setAttribute('aria-pressed', String(option.dataset.kind === kind));
      hint.textContent = text;
      say('');
    }, {'data-kind': key, 'aria-pressed': 'false'}));
  }
  const body = el('div', null, 'cam-rg-body');
  body.append(G().podium(['free', {name: me(), user: P.user, label: 'Tú'}, 'free'], {onFree: () => (kind ? input : types.firstElementChild).focus()}),
    el('h4', 'Haz una liga entre amigos', 'cam-rg-head'), hint);
  const form = el('form', null, 'cam-rg-paper cam-gr-form', {novalidate: ''});
  const ideas = el('div', null, 'cam-gr-ideas', {role: 'group', 'aria-label': 'Ideas de nombre'});
  for (const name of NAMES) ideas.append(button(name, 'cam-gr-idea', () => { input.value = name; say(''); }));
  const go = el('button', 'Crear grupo', 'cam-rg-go', {type: 'submit'});
  const links = el('div', null, 'cam-gr-links');
  links.append(button('Tengo un código ›', 'cam-gr-link', () => G().openJoin()), button('Más opciones ›', 'cam-gr-link', () => G().openCreate(kind, 'all', G().cleanName(input.value))));
  form.append(el('label', 'Ponle nombre', 'cam-rg-kick', {for: 'camGrupoName'}), input, ideas, error, go, links);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (go.disabled) return;
    if (!kind) { say('Elige Picks, Quiniela o Takes.'); types.firstElementChild.focus(); return; }
    const name = G().cleanName(input.value), size = G().chars(name);
    if (size < 3 || size > 40) { say(size ? 'El nombre debe tener entre 3 y 40 caracteres.' : 'Escribe un nombre o toca una de las ideas.'); input.focus(); return; }
    go.disabled = true; say('');
    try { await G().createGroup(name, kind, 'all'); }
    catch (err) { say(G().message(err)); }
    go.disabled = false;
  });
  ticket.append(types, body, cut(), form);
  box.append(head('Arma tu grupo', 'camGrupoTitle'), ticket);
  return box;
}

/* ---------- con grupos ---------- */
const kindOf = p => G().kindLabel(p) + (p.sport && p.sport !== 'all' ? ' · ' + G().sports[p.sport] : '');
function standingText(list, index, period, format) {
  const mine = list[index], n = list.length;
  if (!list.some(x => num(x.attempts))) return 'Todavía no hay resultados' + ({week: ' esta semana', month: ' este mes'}[period] || '') + '.';
  if (!mine) return G().membersText(n) + '.';
  const other = index ? list[index - 1] : list[1], gap = Math.abs(num(other.points) - num(mine.points)), name = '@' + clean(other.username);
  const far = format.gap(gap), points = far + (far === '1' ? ' punto' : ' puntos');
  if (!index) return gap ? 'Vas primero y le sacas ' + points + ' a ' + name + '.' : 'Vas primero, empatado con ' + name + '.';
  return 'Vas ' + (index + 1) + '.º de ' + n + (gap ? ', a ' + points + ' de ' + name + '.' : ', empatado con ' + name + '.');
}
async function task(p, solo) {
  if (solo) return {kick: 'Código ' + p.code, title: 'Invita a los tuyos', sub: 'Con el enlace entran directo a tu grupo.'};
  if (p.kind === 'picks') return {kick: 'Te toca a ti', title: 'Prepara tu siguiente Pick', sub: 'Cuenta en el grupo y en la tabla de Chefs.', go: 'Preparar un Pick', run: window.aeOpenPickComposer};
  if (p.kind === 'takes') return {kick: 'Te toca a ti', title: '¿Qué crees que solo tú crees?', sub: 'Solo lo ve tu grupo, y todos lo comentan.', go: 'Escribir un Take', run: () => G().openParty(p.id, null, {tab: 'takes', compose: true})};
  const sport = p.sport === 'nfl' || p.sport === 'football' ? p.sport : P.data?.last_sport === 'football' ? 'football' : 'nfl';
  const out = {kick: TABLES[sport], title: 'Elige tus partidos', sub: 'Cada acierto cuenta también en este grupo.', go: 'Elegir mis partidos', run: () => window.camGoQuiniela?.(sport)};
  try {
    const left = await R().pending(sport, P.user);
    if (!left.total) Object.assign(out, {title: 'No hay partidos abiertos ahora', sub: 'En cuanto se abran los siguientes, los eliges desde aquí.', go: 'Ver la quiniela'});
    else if (!left.missing) Object.assign(out, {title: 'Ya elegiste todos los partidos', sub: 'Puedes cambiar cada uno hasta que empiece.', go: 'Ver mis elecciones'});
    else out.title = (left.missing === 1 ? 'Te falta 1 partido' : 'Te faltan ' + left.missing + ' partidos') + (left.week ? ' de la semana ' + left.week : ' de ' + left.month);
  } catch { /* Sin ese dato, la invitación general. */ }
  return out;
}
function paper(p, t, solo) {
  const box = el('div', null, 'cam-rg-paper'), status = el('p', '', 'cam-gr-status', {role: 'status'});
  box.append(el('p', t.kick, 'cam-rg-kick'), el('p', t.title, 'cam-rg-task'), el('p', t.sub, 'cam-rg-task-sub'));
  const invite = button('Invitar', solo ? 'cam-rg-go' : 'cam-rg-go is-second', async () => { status.textContent = await G().shareInvite(p); });
  const actions = el('div', null, 'cam-gr-actions');
  if (!solo) actions.append(button(t.go, 'cam-rg-go', () => { if (p.kind === 'picks') window.closeAeProfile?.(); t.run?.(); }));
  actions.append(invite);
  box.append(actions, status);
  return box;
}
function groupTicket(p) {
  const ticket = el('article', null, 'cam-rg-ticket', {'data-group': p.id}), body = el('div', null, 'cam-rg-body');
  body.append(el('h4', p.name, 'cam-rg-head'), el('p', 'Cargando la tabla…', 'cam-rg-sub', {role: 'status'}));
  ticket.append(band(kindOf(p)), body);
  const format = formatOf(p.kind === 'picks');
  const hits = row => num(row.attempts) ? num(row.correct) + ' de ' + num(row.attempts) : 'sin resultados';
  const hidden = p.show_on_profile === false ? ' Oculto en tu perfil.' : '';
  async function load() {
    const req = P.req;
    let d;
    try { d = await rpc('cam_party_ranking', {p_party: p.id}); if (!d?.party) throw Error('Sin tabla'); }
    catch {
      if (!alive(req)) return;
      const again = button('Reintentar', 'cam-rg-link', () => void load());
      body.replaceChildren(el('h4', p.name, 'cam-rg-head'), el('p', 'No se pudo cargar la tabla.', 'cam-rg-sub', {role: 'status'}), again);
      return;
    }
    if (!alive(req)) return;
    const group = d.party, solo = num(group.member_count) <= 1, keys = ['week', 'month', 'total'].filter(k => Array.isArray(d[k]));
    // Se abre en el primer periodo que ya tenga resultados.
    let period = keys.find(k => d[k].some(x => num(x.attempts))) || keys[0];
    // Uno de Takes no tiene tabla: enseña los dos últimos.
    let latest = [];
    if (group.kind === 'takes' && num(group.takes_count)) try { latest = (await rpc('cam_party_takes', {p_party: group.id, p_limit: 2}))?.items || []; } catch { /* Se abren igual en el grupo. */ }
    const t = await task(group, solo);
    if (!alive(req)) return;
    const slot = el('div', null, 'cam-rg-slot');
    slot.append(cut(), paper(group, t, solo));
    function paint(focus) {
      const list = d[period] || [], index = list.findIndex(x => x.user_id === P.user);
      const next = band(kindOf(group), solo || group.kind === 'takes' ? null : periods(keys.map(k => [k, PERIODS[k]]), period, k => { period = k; paint(true); }));
      ticket.replaceChildren(next, body, slot);
      if (focus) next.querySelector('[data-period="' + period + '"]')?.focus({preventScroll: true});
      const open = el('div', null, 'cam-gr-links'), takes = num(group.takes_count);
      open.append(button('Abrir el grupo ›', 'cam-rg-link', () => G().openParty(group.id, null)));
      if (group.kind !== 'takes') open.append(button(takes ? plural(takes, 'Take', 'Takes') + ' del grupo ›' : 'Takes del grupo ›', 'cam-rg-link', () => G().openParty(group.id, null, {tab: 'takes'})));
      if (group.kind === 'takes' && (!solo || takes)) {
        body.replaceChildren(el('h4', group.name, 'cam-rg-head'), el('p', (takes ? plural(takes, 'Take', 'Takes') + ' que solo ven ustedes.' : 'Todavía no hay Takes. El primero puede ser tuyo.') + hidden, 'cam-rg-sub'), ...(latest.length ? [takeRows(latest)] : []), open);
      } else if (solo) {
        const free = async () => { slot.querySelector('.cam-gr-status').textContent = await G().shareInvite(group); };
        body.replaceChildren(G().podium(['free', {name: me(), user: P.user, label: 'Tú'}, 'free'], {onFree: free}), el('h4', group.name, 'cam-rg-head'), el('p', (group.kind === 'takes' ? 'Por ahora solo estás tú. Invita a los tuyos y a discutir.' : 'Por ahora solo estás tú. Con uno más ya hay tabla.') + hidden, 'cam-rg-sub'), open);
      } else {
        body.replaceChildren(el('h4', group.name, 'cam-rg-head'), el('p', standingText(list, index, period, format) + hidden, 'cam-rg-sub'),
          rows(near(list, index), index >= 0 ? list[index] : null, format, hits), open);
      }
    }
    paint(false);
  }
  return {ticket, load};
}
// Los últimos Takes de un grupo: se toca uno y se abre su conversación.
function takeRows(list) {
  const ul = el('ul', null, 'cam-rg-list cam-gr-lines');
  for (const t of list) {
    const n = button('', 'cam-rg-row cam-gr-line is-take', () => window.camGrupoTakes?.openTake(t.id)), who = el('span', null, 'cam-rg-who'), li = el('li');
    const note = '@' + clean(t.username) + ' · ' + (window.camGrupoTakes?.talk(num(t.replies)) || 'sin comentarios');
    who.append(el('span', t.title, 'cam-rg-name'), el('span', note, 'cam-rg-note'));
    n.append(G().face(clean(t.username), t.user_id, 'cam-rg-crest'), who, el('span', '›', 'cam-gr-more', {'aria-hidden': 'true'}));
    n.setAttribute('aria-label', t.title + '. ' + note + '. Abrir la conversación');
    li.append(n); ul.append(li);
  }
  return ul;
}
// Los que no caben arriba y los de un perfil ajeno: nombre, qué es y su puesto.
function groupRows(list) {
  const ul = el('ul', null, 'cam-rg-list cam-gr-lines');
  for (const p of list) {
    const place = p.position && p.kind !== 'takes' ? p.position + '.º' : p.kind === 'takes' ? '«»' : '–', li = el('li');
    const n = p.id ? button('', 'cam-rg-row cam-gr-line', () => G().openParty(p.id, null)) : el('div', null, 'cam-rg-row cam-gr-line');
    const who = el('span', null, 'cam-rg-who');
    who.append(el('span', p.name, 'cam-rg-name'), el('span', kindOf(p) + ' · ' + G().membersText(p.member_count) + (P.own && p.show_on_profile === false ? ' · oculto en tu perfil' : ''), 'cam-rg-note'));
    n.append(el('span', place, 'cam-rg-pos'), who, el('span', p.id ? '›' : '', 'cam-gr-more', {'aria-hidden': 'true'}));
    if (p.id) n.setAttribute('aria-label', p.name + ', ' + kindOf(p) + ', ' + (p.position && p.kind !== 'takes' ? 'puesto ' + p.position + ' de ' + p.member_count : G().membersText(p.member_count)) + '. Abrir el grupo');
    li.append(n); ul.append(li);
  }
  return ul;
}
function groups(list) {
  const box = el('section', null, 'cam-gr-block', {'aria-labelledby': 'camGrupoTitle'}), jobs = [];
  box.append(head(P.own ? (list.length === 1 ? 'Tu grupo' : 'Tus grupos') : list.length === 1 ? 'Su grupo' : 'Sus grupos', 'camGrupoTitle',
    P.own ? button('Crear otro ›', 'cam-rg-link', () => G().openCreate(null, 'all')) : null));
  let rest = list;
  if (P.own) {
    for (const p of list.slice(0, OPEN)) { const t = groupTicket(p); box.append(t.ticket); jobs.push(t.load); }
    rest = list.slice(OPEN);
  }
  if (rest.length) {
    const ticket = el('article', null, 'cam-rg-ticket');
    ticket.append(band(P.own ? 'Más grupos' : 'Grupos de amigos'), groupRows(rest));
    box.append(ticket);
  }
  if (P.own) box.append(button('Tengo un código ›', 'cam-rg-link', () => G().openJoin()));
  return {box, jobs};
}
async function renderGroups() {
  const req = P.req;
  if (!P.data) {
    top.replaceChildren(el('p', P.error || 'Cargando…', 'cam-rg-empty', {role: 'status'}));
    if (P.error) top.append(button('Reintentar', 'cam-rg-link', () => void load()));
    return;
  }
  const list = Array.isArray(P.data.parties) ? P.data.parties : [];
  let jobs = [];
  if (list.length) { const g = groups(list); top.replaceChildren(g.box); jobs = g.jobs; }
  else top.replaceChildren(...(P.own ? [starter()] : []));
  if (!P.own && list.length) top.append(button('Arma tu propio grupo ›', 'cam-rg-link', () => void armYours()));
  await Promise.all(jobs.map(job => job()));
  // El perfil espera a esto para bajar hasta «Tus jornadas» si se pidió.
  if (alive(req)) document.dispatchEvent(new CustomEvent('cam:profile-party-rendered'));
}
// Desde un perfil ajeno: con sesión, crear el tuyo; sin sesión, entrar y volver a tu pestaña Grupo.
async function armYours() {
  if (await G().currentUser()) { G().openCreate(null, 'all'); return; }
  window.closeAeProfile?.();
  G().requireLogin(() => window.openAeProfile?.('party'), 'Para armar tu grupo, inicia sesión o crea una cuenta. Después volverás a tu perfil.');
}

/* ---------- tus clasificaciones ---------- */
let period = 'all', opened = null, everyone = false, turn = 0;
let wanted = null;   // la tabla que se tocó en Resumen («Quiniela NFL · 4.º»)
const table = (key, scope) => remember(key + '|' + scope + '|' + P.user, () => key === 'picks' ? rpc('cam_chef_table', {p_period: scope})
  : rpc('cam_quiniela_table', {p_sport: key === 'nfl' ? 'nfl' : 'football', p_period: scope, p_competition: LEAGUES[key] ? key : null}));
const play = key => {
  if (key !== 'picks') return window.camGoQuiniela?.(key === 'nfl' ? 'nfl' : 'football');
  if (typeof window.aeOpenPickComposer !== 'function') return;
  window.closeAeProfile?.(); window.aeOpenPickComposer();
};
async function collect(scope) {
  const q = P.data?.quiniela || {}, keys = [q.nfl ? 'nfl' : null, ...(q.football ? ['football', 'ligamx', 'laliga', 'premier', 'champions'] : []), 'picks'].filter(Boolean);
  const got = await Promise.allSettled(keys.map(key => table(key, scope)));
  if (got.every(x => x.status === 'rejected')) throw got[0].reason;
  const found = new Map(keys.map((key, i) => [key, got[i].status === 'fulfilled' ? got[i].value : null]));
  return Object.keys(TABLES).filter(key => found.has(key) || (P.own && ['nfl', 'football'].includes(key))).map(key => {
    const data = found.get(key) || null, all = Array.isArray(data?.rows) ? data.rows : [], index = all.findIndex(x => x.user_id === P.user);
    return {key, data, all, index, mine: index >= 0 ? all[index] : null, total: num(data?.total) || all.length, failed: found.has(key) && !data};
  });
}
function place(item) {
  const {key, mine, total, data} = item, li = el('li', null, 'cam-gr-table'), format = formatOf(key === 'picks');
  const who = el('span', null, 'cam-rg-who');
  who.append(el('span', TABLES[key], 'cam-rg-name'));
  if (!mine) {
    const tried = P.own && key === 'picks' ? num(data?.me?.played) : 0, need = num(data?.required) || 5;
    who.append(el('span', item.failed ? 'No se pudo cargar' : tried ? tried + ' de ' + need + ' Picks para entrar' : total ? plural(total, 'jugador', 'jugadores') : 'Todavía no juegas', 'cam-rg-note'));
    const n = button('', 'cam-rg-row cam-gr-line is-out', () => play(key), {'aria-label': TABLES[key] + ': todavía no estás en la tabla. Entrar'});
    n.append(el('span', '–', 'cam-rg-pos'), who, el('strong', 'Entra ›', 'cam-gr-enter'));
    li.append(n);
    return li;
  }
  const on = opened === key;
  who.append(el('span', 'de ' + total + ' · ' + plural(num(mine.won), 'acierto', 'aciertos') + ' de ' + num(mine.played), 'cam-rg-note'));
  const n = button('', 'cam-rg-row cam-gr-line', () => { opened = on ? '' : key; everyone = false; void paintStandings(key); },
    {'data-table': key, 'aria-expanded': String(on), 'aria-label': TABLES[key] + ': puesto ' + mine.position + ' de ' + total + ', ' + format.points(mine.points) + ' puntos'});
  n.append(el('span', mine.position + '.º', 'cam-rg-pos'), who, el('strong', format.points(mine.points) + (Math.abs(num(mine.points)) === 1 ? ' pt' : ' pts'), 'cam-rg-pts'), el('span', null, 'cam-gr-arrow', {'aria-hidden': 'true'}));
  li.append(n);
  if (on) {
    const panel = el('div', null, 'cam-gr-panel'), items = everyone ? item.all.map(row => ({row})) : near(item.all, item.index);
    const hits = row => num(row.won) + ' de ' + num(row.played);
    const links = el('div', null, 'cam-gr-links');
    if (item.all.length > items.length || everyone) links.append(button(everyone ? 'Ver menos' : key === 'picks' ? 'Ver más ›' : 'Ver los ' + total + ' ›', 'cam-rg-link', () => { everyone = !everyone; void paintStandings(key); }));
    if (P.own) links.append(button(key === 'picks' ? 'Preparar un Pick ›' : 'Jugar ›', 'cam-rg-link', () => play(key)));
    panel.append(rows(items, mine, format, hits), links);
    li.append(panel);
  }
  return li;
}
async function paintStandings(focus) {
  const req = P.req, mine = ++turn, still = () => alive(req) && mine === turn;
  if (wanted) { period = 'all'; opened = wanted; everyone = false; }
  let ticket = tail.querySelector('.cam-rg-ticket');
  const month = R()?.monthName ? cap(R().monthName(new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Toronto', year: 'numeric', month: '2-digit'}).format(new Date()))) : 'Este mes';
  const top = () => band('Tablas públicas', periods([['month', month], ['all', 'Histórico']], period, key => { period = key; opened = null; everyone = false; void paintStandings('period'); }));
  if (!ticket) {
    ticket = el('article', null, 'cam-rg-ticket');
    const box = el('section', null, 'cam-gr-block', {'aria-labelledby': 'camGrupoTables'});
    box.append(head(P.own ? 'Tus clasificaciones' : 'Sus clasificaciones', 'camGrupoTables'), ticket);
    ticket.append(top(), el('p', 'Cargando las tablas…', 'cam-gr-wait', {role: 'status'}));
    tail.replaceChildren(box);
  }
  let items;
  try { items = await collect(period); }
  catch {
    if (still()) { const wait = el('p', 'No se pudieron cargar las tablas.', 'cam-gr-wait', {role: 'status'}); ticket.replaceChildren(top(), wait, button('Reintentar', 'cam-rg-link cam-gr-retry', () => void paintStandings())); }
    return;
  }
  if (!still()) return;
  const played = items.filter(x => x.mine), out = P.own ? items.filter(x => !x.mine) : [];
  if (!played.length && !P.own) {
    if (period === 'all') { tail.replaceChildren(); if (!P.data?.parties?.length) top_empty(); return; }
  }
  if (opened === null) opened = played[0]?.key || '';
  const list = el('ul', null, 'cam-rg-list cam-gr-lines');
  list.append(...played.map(place), ...out.map(place));
  if (!played.length && !P.own) list.append(el('li', 'Sin resultados este mes.', 'cam-gr-wait'));
  ticket.replaceChildren(top(), list);
  if (focus === 'period') ticket.querySelector('[data-period="' + period + '"]')?.focus({preventScroll: true});
  else if (focus) ticket.querySelector('[data-table="' + focus + '"]')?.focus({preventScroll: true});
  reveal();
}
/* La tabla pedida queda arriba, bajo las pestañas. Los grupos, que van antes, pueden llegar después y
   empujarla: se repite al terminar, salvo que la persona ya se haya movido. */
function reveal() {
  if (!wanted || tail.hidden) return;
  try { tail.scrollIntoView({block: 'start'}); } catch {}
}
for (const type of ['touchmove', 'wheel', 'keydown', 'pointerdown']) $('aeProfileDialog')?.addEventListener(type, () => { wanted = null; }, {passive: true, capture: true});
window.camProfileShowTable = key => {
  if (!TABLES[key] || !showing()) return;
  wanted = key;
  if (P.data) void paintStandings();
};
// Un perfil ajeno sin grupos ni resultados: una línea.
function top_empty() { top.prepend(el('p', '@' + me() + ' todavía no ha participado', 'cam-rg-empty')); }

/* ---------- abrir, cambiar y cerrar ---------- */
async function load() {
  const finish = window.camPageLoader?.begin?.(), req = ++P.req;
  P.data = null; P.error = ''; P.stale = false; tail.replaceChildren(); opened = null; everyone = false; period = 'all';
  void renderGroups();
  try {
    const d = await rpc('cam_profile_party', {p_user: P.user});
    if (!alive(req)) return;
    P.data = d || {parties: [], quiniela: {}, recent: []};
  } catch (e) {
    if (!alive(req)) return;
    P.error = G()?.message(e) || 'No se pudo cargar.';
  } finally { finish?.(); }
  await Promise.all([renderGroups(), P.data ? paintStandings() : null]);
  if (alive(req)) { reveal(); wanted = null; }
}
const showing = () => P.tab === 'party' && Boolean(P.user) && Boolean($('aeProfileDialog')?.open);
document.addEventListener('cam:profile-view', e => {
  const d = e.detail || {};
  if (!d.userId) { P.user = null; P.tab = null; P.data = null; P.req++; top.replaceChildren(); tail.replaceChildren(); top.hidden = tail.hidden = true; return; }
  if (d.userId !== P.user || Boolean(d.own) !== P.own) { P.req++; P.data = null; P.error = ''; P.stale = true; top.replaceChildren(); tail.replaceChildren(); }
  P.user = d.userId; P.own = Boolean(d.own); P.tab = d.tab;
  top.hidden = tail.hidden = P.tab !== 'party';
  if (showing() && (P.stale || (!P.data && !P.error))) void load();
  else if (showing()) document.dispatchEvent(new CustomEvent('cam:profile-party-rendered'));
});
// Crear, unirse, salir, renombrar… (cam-parties.js) y volver de elegir partidos.
for (const name of ['cam:parties-changed', 'cam:grupo-takes']) document.addEventListener(name, () => { if (!P.user || !P.own) return; P.stale = true; if (showing()) void load(); });
for (const sport of ['nfl', 'football']) document.addEventListener('cam:' + sport + '-picks-updated', () => { R()?.forget(); P.stale = true; });
})();
