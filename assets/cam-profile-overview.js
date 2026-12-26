/* CAM SPORTS · Pestaña «Perfil» del perfil (3 nov 2026).
   Tres tarjetas pequeñas: Takes, Picks y Quiniela. Cada una con su cabecera
   (nombre, una o dos cifras y «Ver todo ›»), un solo elemento destacado.
   4 nov 2026: el Take enseña sus primeras líneas y sus votos; si nadie lo ha
   apoyado no se llama «más apoyado». Debajo, sus campeones elegidos. En el
   perfil propio, «Primeros pasos» sustituye a las tarjetas vacías; en el
   ajeno, la quiniela va primero si va en el podio. highlights() da las
   etiquetas de la cabecera.
   10 nov 2026: «Mi liguilla» (Liga MX) con mis 8 y mi cuadro, de cam_profile_overview.
   11 nov 2026: en el perfil propio ya no salen tarjetas vacías de Takes ni
   Picks (tienen su pestaña con «Publicar»). El rango y el enlace a «Rangos»
   van encima (cam-leagues.js). Por la tarde, «Primeros pasos» vuelve a sus
   cuatro pasos: Take, quiniela, Pick y grupo.
   21 dic 2026 (pedido de Eduard: «como un perfil de videojuego»): ficha de
   jugador. En orden: «Tu siguiente misión» (solo el paso que falta), «Tus
   modos» (quinielas, grupo, Picks y Takes, una línea cada uno), «Medallas» y
   «Campeones elegidos» (plegado). En un perfil ajeno, además, su mejor Take.
   figures() da las tres cifras de la cabecera.
   Solo pinta: los datos llegan de ae-profile.js (cam_profile_overview y, una
   vez por perfil, campeones y prestigio). Sin llamadas, bucles ni
   temporizadores propios. */
(() => {
'use strict';

const LEAGUES = {
  laliga: 'LaLiga', premier: 'Premier League', ligamx: 'Liga MX', champions: 'Champions League',
  nfl: 'NFL', football: 'Fútbol', colegial: 'Colegial', general: 'Deportes'
};
const el = (tag, text, cls, attrs) => {
  const n = document.createElement(tag);
  if (text !== undefined && text !== null && text !== '') n.textContent = String(text);
  if (cls) n.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, String(v));
  return n;
};
const button = (text, cls, onClick, attrs) => {
  const b = el('button', text, cls, attrs);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
};
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const pct = (a, b) => (a + b) ? Math.round(a / (a + b) * 100) + ' %' : '';
function shortDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const opts = {day: 'numeric', month: 'short'};
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('es', opts).replace('.', '');
}
function league(take) {
  const raw = String(take?.competition || '').trim();
  if (raw && !LEAGUES[raw]) return raw;
  return LEAGUES[raw] || LEAGUES[take?.sport] || 'Deportes';
}
// Las primeras líneas del Take, sin la línea de contexto de la NFL
// («NFL · NFC · NFC West»), como en las tarjetas de «Últimos Takes».
function excerpt(take) {
  let text = String(take?.body || '').replace(/\r\n/g, '\n').trim();
  if (take?.sport === 'nfl') {
    const m = text.match(/^NFL((?: · [^\n]*)?)\n\n/);
    if (m) text = text.slice(m[0].length).trim();
  }
  text = text.replace(/\s+/g, ' ').trim();
  if (!text || text === String(take?.title || '').trim()) return '';
  return text.length > 220 ? text.slice(0, 217).replace(/\s+\S*$/, '') + '…' : text;
}
const CHAMPION_LEAGUES = {laliga: 'LaLiga', premier: 'Premier League', ligamx: 'Liga MX', champions: 'Champions', nfl: 'NFL', colegial: 'Colegial'};
const CHAMPION_STATE = {open: 'Abierta', pending: 'En juego', won: 'Acierto', lost: 'Fallo'};
function initials(team) {
  return /^otro\b/i.test(team || '') ? 'Otro' : String(team || '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
}
/* Ir a la quiniela de un deporte (?s=nfl&v=quiniela): cierra el perfil y
   abre la sección; en el teléfono, su pestaña Quiniela. */
function goQuiniela(sport) {
  const football = sport === 'football';
  try { window.closeAeProfile?.(); } catch {}
  try { document.getElementById('camParty')?.open && document.getElementById('camParty').close(); } catch {}
  if (typeof window.filterByCategory === 'function') window.filterByCategory(football ? 'Fútbol' : 'NFL');
  window.camSectionTabs?.select?.('quiniela');
  // 22 dic 2026: la quiniela empieza en el templo de «¿Quién gana?» (los días de NFL y el partido destacado van ahí).
  const semana = document.getElementById(football ? 'camFootballSemana' : 'camNflSemana');
  const root = semana?.querySelector('.cam-templo[data-block]') || semana || document.getElementById(football ? 'camFootballQuiniela' : 'camNflQuiniela');
  requestAnimationFrame(() => { try { root?.scrollIntoView({block: 'start'}); } catch {} });
}
window.camGoQuiniela = goQuiniela;

/* Ir a «Arma tu cuadro» (Fútbol → Liga MX → La semana). */
function goLiguilla() {
  try { window.closeAeProfile?.(); } catch {}
  try { document.getElementById('camParty')?.open && document.getElementById('camParty').close(); } catch {}
  if (typeof window.filterByCategory === 'function') window.filterByCategory('Fútbol');
  window.camSectionTabs?.select?.('semana');
  Promise.resolve(window.camSportQuinielaLoader?.ensure?.('football'))
    .then(() => window.camFootballQuiniela?.selectCompetition?.('ligamx'))
    .catch(() => {})
    .then(() => requestAnimationFrame(() => {
      try { document.getElementById('camLiguilla')?.scrollIntoView({block: 'start'}); } catch {}
    }));
}
window.camGoLiguilla = goLiguilla;

/* ---------- tarjetas ---------- */
function shell(kind, name, figures, onMore) {
  const card = el('section', null, 'cam-ov-card', {'data-kind': kind, 'aria-label': name});
  const head = el('header', null, 'cam-ov-head');
  const title = el('div', null, 'cam-ov-heading');
  title.append(el('h3', name, 'cam-ov-name'));
  const shown = figures.filter(Boolean);
  if (shown.length) {
    const f = el('p', null, 'cam-ov-figures');
    shown.forEach((text, i) => { if (i) f.append(el('span', '·', 'cam-ov-dot', {'aria-hidden': 'true'})); f.append(el('span', text)); });
    title.append(f);
  }
  head.append(title);
  // «Ver todo ›» arriba, junto al nombre: sin hueco al pie de la tarjeta.
  if (onMore) head.append(button('Ver todo ›', 'cam-ov-more', onMore, {'aria-label': 'Ver todo: ' + name}));
  card.append(head);
  return card;
}
function emptyCard(kind, name, action, onAction) {
  const card = el('section', null, 'cam-ov-card is-empty', {'data-kind': kind, 'aria-label': name});
  const head = el('header', null, 'cam-ov-head');
  head.append(el('h3', name, 'cam-ov-name'), button(action, 'cam-ov-cta', onAction));
  card.append(head);
  return card;
}

function votes(up, down) {
  const pill = el('span', null, 'cam-ov-votes', {'aria-label': num(up) + ' a favor, ' + num(down) + ' en contra'});
  pill.append(el('span', '▲ ' + num(up), 'cam-ov-up', {'aria-hidden': 'true'}), el('span', null, 'cam-ov-votes-sep', {'aria-hidden': 'true'}),
    el('span', '▼ ' + num(down), 'cam-ov-down', {'aria-hidden': 'true'}));
  return pill;
}
function championList(champions, ctx) {
  const box = el('div', null, 'cam-ov-champs');
  const list = el('ul', null, 'cam-ov-champ-list');
  const crests = [];
  for (const c of champions) {
    const state = CHAMPION_STATE[c.state] ? c.state : 'open';
    const li = el('li', null, 'cam-ov-champ is-' + state);
    const crest = el('span', null, 'cam-ov-crest', {'aria-hidden': 'true'});
    crest.append(el('span', initials(c.team), 'cam-ov-crest-initials'));
    crests.push([crest, c]);
    const copy = el('span', null, 'cam-ov-champ-copy');
    copy.append(el('span', c.team || '—', 'cam-ov-champ-team'));
    const pts = num(state === 'won' ? c.awarded_points : c.points);
    const league = (CHAMPION_LEAGUES[c.competition] || c.competition || '') + (c.season ? ' ' + c.season : '');
    copy.append(el('span', [league, state === 'won' ? '+' + pts + ' pts' : state === 'lost' ? c.winner && 'Campeón: ' + c.winner : pts ? 'paga ' + pts + ' pts' : ''].filter(Boolean).join(' · '), 'cam-ov-champ-meta'));
    li.append(crest, copy, el('span', CHAMPION_STATE[state], 'cam-ov-champ-state'));
    list.append(li);
  }
  box.append(list);
  // Escudos reales cuando los hay (los de la NFL llegan con una consulta pequeña).
  const paint = () => {
    for (const [crest, c] of crests) {
      if (crest.querySelector('img')) continue;
      const src = typeof ctx.crest === 'function' ? ctx.crest(c) : '';
      if (!src) continue;
      const img = el('img', null, null, {alt: '', width: 32, height: 32, loading: 'lazy', decoding: 'async'});
      img.addEventListener('load', () => crest.classList.add('has-img'));
      img.addEventListener('error', () => img.remove());
      img.src = src;
      crest.append(img);
    }
  };
  paint();
  if (champions.some(c => c.competition === 'nfl') && typeof ctx.crestsReady === 'function') Promise.resolve(ctx.crestsReady()).then(paint, () => {});
  return box;
}

function takesCard(data, ctx) {
  const t = data.takes || {};
  const top = t.top;
  const count = num(t.count);
  if (!top && !count) return null;
  const support = pct(num(t.up), num(t.down));
  const card = shell('takes', 'Takes', [count ? String(count) : '', support && support + ' apoyo'], () => ctx.tab('takes'));
  if (top) {
    const best = top.kind === 'best';
    const up = num(top.upvotes), down = num(top.downvotes);
    // «Más apoyado» solo si alguien lo apoyó de verdad.
    const supported = !best && (top.net == null ? up - down : num(top.net)) > 0;
    const label = best ? 'Mejor Take' : supported ? 'Take más apoyado' : ctx.own ? 'Tu Take' : 'Su Take';
    const item = button('', 'cam-ov-item', () => top.type === 'champion' ? ctx.tab('takes') : ctx.openTake(top),
      {'aria-label': label + ': ' + (top.title || 'Take')});
    const row = el('span', null, 'cam-ov-item-top');
    row.append(el('span', label, 'cam-ov-label'), el('span', league(top), 'cam-ov-tag'));
    item.append(row, el('strong', top.title || 'Take', 'cam-ov-title'));
    const text = excerpt(top);
    if (text) item.append(el('span', text, 'cam-ov-excerpt'));
    const meta = el('span', null, 'cam-ov-meta');
    if (best) meta.append(el('span', 'Se cumplió', 'cam-ov-medal'));   // los Takes no llevan puntos (18 dic 2026)
    if (top.type !== 'champion') meta.append(votes(up, down));
    const day = shortDate(top.created_at);
    if (day) meta.append(el('span', day, 'cam-ov-date'));
    item.append(meta);
    card.append(item);
  }
  return card;
}

/* ---------- Mi liguilla (Liga MX): mis 8 y mi cuadro ---------- */
const LG_STATE = {in: 'Clasificado', out: 'Eliminado', alive: 'En juego'};
function lgCrest(team) {
  const crest = el('span', null, 'cam-ov-crest', {'aria-hidden': 'true'});
  crest.append(el('span', initials(team?.short_name || team?.name), 'cam-ov-crest-initials'));
  if (team?.logo) {
    const img = el('img', null, null, {alt: '', width: 32, height: 32, loading: 'lazy', decoding: 'async'});
    img.addEventListener('load', () => crest.classList.add('has-img'));
    img.addEventListener('error', () => img.remove());
    img.src = team.logo;
    crest.append(img);
  }
  return crest;
}
function liguillaCard(data, ctx) {
  const lg = data.liguilla;
  if (!lg) return null;
  const name = 'Mi liguilla';
  const b = lg.bracket, q = lg.qualifiers;
  const open = () => goLiguilla();
  if (!b && !q) {
    if (!ctx.own) return null;
    const label = lg.phase === 'bracket_open' ? 'Arma tu cuadro ›' : lg.phase === 'qualifiers_open' ? 'Elige a tus 8 ›' : '';
    return label ? emptyCard('liguilla', name, label, open) : null;
  }
  const figures = ['Liga MX · ' + (lg.name || 'Liguilla')];
  if (b) figures.push(num(b.points) + ' pts' + (num(b.alive) ? ' · ' + num(b.alive) + ' en juego' : ''));
  else if (q) figures.push(num(q.hits) + ' de 8 ' + (q.decided ? 'acertados' : 'ya clasificados'));
  const card = shell('liguilla', name, figures, open);
  const box = el('div', null, 'cam-ov-champs');
  if (b) {
    box.append(el('p', ctx.own ? 'Mi cuadro' : 'Su cuadro', 'cam-ov-sublabel'));
    const list = el('ul', null, 'cam-ov-champ-list');
    const row = (team, role, pts) => {
      const state = !team ? 'open' : team.settled ? (num(team.awarded) > 0 ? 'won' : 'lost') : 'pending';
      const li = el('li', null, 'cam-ov-champ is-' + state);
      const copy = el('span', null, 'cam-ov-champ-copy');
      copy.append(el('span', team ? (team.name || team.short_name) : '—', 'cam-ov-champ-team'),
        el('span', role + (state === 'won' ? ' · +' + num(team.awarded) + ' pts' : pts ? ' · paga ' + pts + ' pts' : ''), 'cam-ov-champ-meta'));
      li.append(lgCrest(team), copy, el('span', {open: 'Por elegir', pending: 'En juego', won: 'Acierto', lost: 'Fallo'}[state], 'cam-ov-champ-state'));
      return li;
    };
    list.append(row(b.champion, 'Campeón', num(b.champion?.points)));
    for (const f of (Array.isArray(b.finalists) ? b.finalists : []).filter(f => f.team_id !== b.champion?.team_id).slice(0, 1)) list.append(row(f, 'Finalista', 0));
    box.append(list);
    if (q) box.append(el('p', 'Sus 8: ' + num(q.hits) + ' de 8 acertados', 'cam-ov-l8-note'));
  } else {
    box.append(el('p', ctx.own ? 'Mis 8 para la liguilla' : 'Sus 8 para la liguilla', 'cam-ov-sublabel'));
    const list = el('ul', null, 'cam-ov-l8');
    for (const t of q.teams || []) {
      const li = el('li', null, 'cam-ov-l8-team is-' + (t.status || 'alive'), {title: (t.name || t.short_name) + ' · ' + (LG_STATE[t.status] || 'En juego')});
      li.append(lgCrest(t), el('span', t.abbreviation || t.short_name || '', 'cam-ov-l8-abbr'));
      list.append(li);
    }
    box.append(list);
  }
  if (b && q && ctx.own) box.querySelector('.cam-ov-l8-note').textContent = 'Mis 8: ' + num(q.hits) + ' de 8 acertados';
  card.append(box);
  return card;
}

/* ---------- «Tu siguiente misión» (solo el perfil propio) ----------
   Los cuatro pasos de siempre (Take, quiniela, Pick y grupo), de uno en uno:
   sale el primero que falta y desaparece al completar los cuatro. */
const STEPS = [
  ['take', 'Publica tu primer Take', 'Di qué va a pasar', 'Escribir', ctx => ctx.newTake()],
  ['quiniela', 'Juega la quiniela', 'Elige quién gana en la NFL o el fútbol', 'Jugar', ctx => ctx.play('nfl')],
  ['pick', 'Prepara tu primer Pick', 'Sube tu captura o haz un Pick rápido', 'Publicar', ctx => ctx.newPick()],
  ['party', 'Juega contra los tuyos', 'Crea un grupo o entra con un código', 'Empezar', ctx => ctx.tab('party')]
];
function missionCard(steps, ctx) {
  const done = STEPS.filter(([key]) => steps[key]).length;
  const [key, name, hint, action, act] = STEPS.find(([k]) => !steps[k]);
  const card = el('section', null, 'cam-fj-mission', {'data-kind': 'mission', 'data-step': key, 'aria-label': 'Tu siguiente misión'});
  const head = el('p', null, 'cam-fj-mission-head');
  head.append(el('span', 'Tu siguiente misión'), el('span', done + ' de ' + STEPS.length, 'cam-fj-mission-count'));
  const bar = el('div', null, 'cam-fj-mission-bar', {role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': STEPS.length, 'aria-valuenow': done, 'aria-label': done + ' de ' + STEPS.length + ' pasos hechos'});
  STEPS.forEach((_, i) => bar.append(el('span', null, i < done ? 'is-done' : '')));
  const body = el('div', null, 'cam-fj-mission-body');
  const copy = el('div', null, 'cam-fj-mission-copy');
  copy.append(el('h3', name, 'cam-fj-mission-name'), el('p', hint, 'cam-fj-mission-hint'));
  body.append(copy, button(action, 'cam-fj-mission-go', () => act(ctx), {'aria-label': action + ': ' + name}));
  card.append(head, bar, body);
  return card;
}

/* ---------- «Tus modos»: una línea por modalidad ---------- */
const ICONS = {
  nfl: '<path d="M4 20C3 11 11 3 20 4c1 9-7 17-16 16z"/><path d="m9 15 6-6m-4.500 2.500 2 2m0-4 2 2"/>',
  football: '<circle cx="12" cy="12" r="9"/><path d="m12 8 3.800 2.800-1.400 4.400H9.600l-1.400-4.400zM12 3v5m8.500 1.500-4.700 1.300M17.500 19l-3.100-3.800M6.500 19l3.100-3.800M3.500 9.500l4.700 1.300"/>',
  group: '<path d="M15.500 19v-1.300a3.400 3.400 0 0 0-3.400-3.400H7.400A3.400 3.400 0 0 0 4 17.700V19"/><circle cx="9.750" cy="8" r="3.250"/><path d="M20 19v-1.200a3.300 3.300 0 0 0-2.500-3.200M15 4.900a3.250 3.250 0 0 1 0 6.200"/>',
  picks: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  takes: '<path d="M4 5h16v11h-9l-4.500 4V16H4z"/><path d="M8 9h8m-8 3h5"/>',
  cup: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5v1a3 3 0 0 0 3 3m8-4h3v1a3 3 0 0 1-3 3m-4 3v4m-3 3h6"/>',
  hit: '<circle cx="12" cy="12" r="8.500"/><path d="m8.300 12.200 2.600 2.600 4.900-5.400"/>',
  crown: '<path d="M5.500 18 4 8l4.500 3.500L12 5l3.500 6.500L20 8l-1.500 10z"/>'
};
function icon(name, cls) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', cls); svg.innerHTML = ICONS[name];
  return svg;
}
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
function modeRow(key, iconName, name, detail, value, onClick, tone) {
  const row = button('', 'cam-fj-mode', onClick, {'data-mode': key});
  const copy = el('span', null, 'cam-fj-mode-copy');
  copy.append(el('span', name, 'cam-fj-mode-name'), el('span', detail, 'cam-fj-mode-detail'));
  row.append(icon(iconName, 'cam-fj-mode-icon'), copy, el('span', value, 'cam-fj-mode-value' + (tone ? ' is-' + tone : '')));
  row.setAttribute('aria-label', name + '. ' + detail + '. ' + value.replace(' ›', ''));
  return row;
}
function modesCard(data, ctx) {
  const q = data.quiniela || {}, p = data.picks || {}, t = data.takes || {};
  const rows = [];
  for (const [key, name] of [['nfl', 'Quiniela NFL'], ['football', 'Quiniela Fútbol']]) {
    const s = q[key];
    // En el propio y en el ajeno, los resultados viven en «Grupo»: se abre ya en esa tabla.
    if (s && num(s.position)) rows.push(modeRow(key, key, name, num(s.hits) + ' de ' + num(s.resolved) + ' aciertos · ' + num(s.points) + ' pts', s.position + '.º', () => ctx.tab('party', key), num(s.position) <= 3 ? 'top' : ''));
    else if (ctx.own) {
      const waiting = num(ctx.steps?.waiting?.[key]);
      rows.push(modeRow(key, key, name, waiting ? plural(waiting, 'partido elegido', 'partidos elegidos') + ' · en espera' : 'Sin jugar todavía', waiting ? 'Ver ›' : 'Jugar ›', () => ctx.play(key), 'go'));
    }
  }
  const group = (Array.isArray(q.parties) ? q.parties : []).filter(g => num(g.position)).sort((a, b) => a.position - b.position)[0];
  if (group) rows.push(modeRow('group', 'group', group.name || 'Grupo', 'Grupo de ' + plural(num(group.member_count), 'persona', 'personas'), group.position + '.º', () => ctx.tab('party'), num(group.position) <= 3 ? 'top' : ''));
  const count = num(p.count), won = num(p.won), decided = won + num(p.lost);
  if (count) rows.push(modeRow('picks', 'picks', 'Picks', decided ? won + ' de ' + plural(decided, 'acertado', 'acertados') : 'Esperando resultado', String(count), () => ctx.tab('picks')));
  else if (ctx.own) rows.push(modeRow('picks', 'picks', 'Picks', 'Ningún Pick todavía', 'Subir ›', () => ctx.newPick(), 'go'));
  const takes = num(t.count), votesCount = num(t.up) + num(t.down);
  if (takes) rows.push(modeRow('takes', 'takes', 'Takes', votesCount ? pct(num(t.up), num(t.down)) + ' de apoyo · ' + plural(votesCount, 'voto', 'votos') : 'Sin votos todavía', String(takes), () => ctx.tab('takes')));
  else if (ctx.own) rows.push(modeRow('takes', 'takes', 'Takes', 'Ningún Take todavía', 'Escribir ›', () => ctx.newTake(), 'go'));
  if (!rows.length) return null;
  const card = el('section', null, 'cam-fj-section', {'data-kind': 'modes', 'aria-label': ctx.own ? 'Tus modos' : 'Sus modos'});
  const list = el('div', null, 'cam-fj-modes');
  list.append(...rows);
  card.append(el('h3', ctx.own ? 'Tus modos' : 'Sus modos', 'cam-fj-title'), list);
  return card;
}

/* ---------- Medallas: cuatro logros que salen de los datos reales ---------- */
function medals(data, extras) {
  const q = data.quiniela || {};
  const best = [['nfl', 'NFL'], ['football', 'Fútbol']].map(([k, label]) => ({label, pos: num(q[k]?.position)}))
    .filter(x => x.pos > 0 && x.pos <= 3).sort((a, b) => a.pos - b.pos)[0];
  // Un podio de un mes ya cerrado también cuenta, aunque hoy no esté arriba: una medalla no se pierde.
  const past = (extras?.awards || []).find(a => ['nfl', 'football'].includes(a.competition) && num(a.position) > 0 && num(a.position) <= 3);
  return [
    {icon: 'cup', earned: Boolean(best || past), name: best ? (best.pos === 1 ? 'Líder ' : 'Podio ') + best.label : past ? 'Podio ' + (past.competition === 'nfl' ? 'NFL' : 'Fútbol') : 'Podio en la quiniela'},
    {icon: 'hit', earned: num(data.picks?.won) > 0, name: 'Primer Pick acertado'},
    // El resumen marca «best» solo en un Take que se cumplió.
    {icon: 'takes', earned: data.takes?.top?.kind === 'best', name: 'Un Take cumplido'},
    {icon: 'crown', earned: (extras?.champions || []).some(c => c.state === 'won'), name: 'Campeón acertado'}
  ];
}
function medalsCard(data, ctx) {
  const all = medals(data, ctx.extras), earned = all.filter(m => m.earned);
  if (!ctx.own && !earned.length) return null;
  const card = el('section', null, 'cam-fj-section', {'data-kind': 'medals', 'aria-label': 'Medallas'});
  const head = el('div', null, 'cam-fj-head');
  head.append(el('h3', 'Medallas', 'cam-fj-title'), el('span', earned.length + ' de ' + all.length, 'cam-fj-count'));
  const list = el('ul', null, 'cam-fj-medals');
  for (const m of all) {
    const li = el('li', null, 'cam-fj-medal' + (m.earned ? ' is-earned' : ''));
    const disc = el('span', null, 'cam-fj-medal-disc');
    disc.append(icon(m.icon, 'cam-fj-medal-icon'));
    li.append(disc, el('span', m.name, 'cam-fj-medal-name'));
    li.setAttribute('aria-label', m.name + (m.earned ? ': conseguida' : ': por conseguir'));
    list.append(li);
  }
  card.append(head, list);
  return card;
}

function championsCard(ctx) {
  const champions = ctx.extras?.champions || [];
  if (!champions.length) return null;
  const live = champions.filter(c => c.state === 'open' || c.state === 'pending').length, won = champions.filter(c => c.state === 'won').length;
  const card = el('details', null, 'cam-fj-more', {'data-kind': 'champions'});
  const summary = el('summary', null, 'cam-fj-more-head');
  summary.append(el('span', 'Campeones elegidos'),
    el('span', [won ? plural(won, 'acierto', 'aciertos') : '', live ? live + ' en juego' : ''].filter(Boolean).join(' · ') || plural(champions.length, 'elegido', 'elegidos'), 'cam-fj-row-side'));
  // Los escudos se piden solo al abrirlo.
  card.addEventListener('toggle', () => { if (card.open && card.children.length === 1) card.append(championList(champions, ctx)); });
  card.append(summary);
  return card;
}

/* ---------- las tres cifras de la cabecera: su mejor quiniela (el histórico:
   en «Rangos» se ve al lado el puesto del mes) o, sin
   quiniela, lo que tenga en Picks y Takes. Sin datos, no salen. ---------- */
function figures(data) {
  if (!data) return [];
  const q = data.quiniela || {};
  const best = [['nfl', 'NFL'], ['football', 'Fútbol']].map(([k, label]) => ({label, ...(q[k] || {})}))
    .filter(x => num(x.position) > 0).sort((a, b) => a.position - b.position)[0];
  if (best) {
    const out = [{value: best.position + '.º', label: 'Histórico ' + best.label, strong: best.position <= 3}];
    if (num(best.resolved)) out.push({value: Math.round(num(best.hits) / num(best.resolved) * 100) + ' %', label: 'Acierto'});
    out.push({value: String(num(best.points)), label: 'Puntos'});
    return out;
  }
  const out = [], p = data.picks || {}, t = data.takes || {};
  if (num(t.count)) out.push({value: String(num(t.count)), label: num(t.count) === 1 ? 'Take' : 'Takes'});
  if (num(p.count)) out.push({value: String(num(p.count)), label: num(p.count) === 1 ? 'Pick' : 'Picks'});
  const decided = num(p.won) + num(p.lost), votesCount = num(t.up) + num(t.down);
  if (decided >= 3) out.push({value: Math.round(num(p.won) / decided * 100) + ' %', label: 'Acierto en Picks'});
  else if (votesCount >= 5) out.push({value: Math.round(num(t.up) / votesCount * 100) + ' %', label: 'Apoyo en Takes'});
  return out;
}

function render(target, data, ctx) {
  if (!target) return;
  if (!data) {
    target.replaceChildren(el('p', ctx.error || 'Cargando…', 'cam-ov-status', {role: 'status'}));
    return;
  }
  // Un repintado (llega un dato más) no cierra los campeones ya abiertos.
  const wasOpen = Boolean(target.querySelector('.cam-fj-more[open]')) && target.dataset.user === String(data.user_id || '');
  target.dataset.user = String(data.user_id || '');
  // Mientras se cuenta lo que falta (checking), no se enseña una misión que luego cambiaría.
  const steps = ctx.own && ctx.steps && !ctx.steps.complete && !ctx.steps.checking ? ctx.steps : null;
  const mission = steps && STEPS.some(([key]) => !steps[key]) ? missionCard(steps, ctx) : null;
  const cards = [mission, modesCard(data, ctx), liguillaCard(data, ctx), ctx.own ? null : takesCard(data, ctx), medalsCard(data, ctx), championsCard(ctx)].filter(Boolean);
  if (!cards.length) {
    target.replaceChildren(el('p', '@' + String(ctx.name || data.username || 'aficionado').replace(/^@+/, '') + ' todavía no ha participado', 'cam-ov-status'));
    return;
  }
  const grid = el('div', null, 'cam-fj-grid');
  grid.append(...cards);
  target.replaceChildren(grid);
  if (wasOpen) { const more = target.querySelector('.cam-fj-more'); if (more) more.open = true; }
}

window.CamProfileOverview = Object.freeze({render, goQuiniela, goLiguilla, figures});
})();
