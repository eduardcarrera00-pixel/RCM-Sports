/* CAM SPORTS · Perfil › Rangos (23 dic 2026).
   Pedido de Eduard: que cada uno vea sus clasificaciones y sus puntos y le den
   ganas de jugar. Sustituye a «Rango actual», «Progreso al siguiente rango» y
   «Rango por modalidad» (11 nov y 21 dic). De arriba abajo:
   · «Tus ligas»: NFL, Fútbol y Picks, con escudo, puesto y puntos; donde no se
     ha jugado, «Entra». Tocar una cambia el boleto.
   · El boleto: el mes o el histórico en la banda, a cuánto está de subir, su
     trozo de tabla con la línea de ascenso y, bajo la línea de corte, qué hay
     que elegir ahora (solo en el perfil propio).
   · «El camino» (solo en el propio): se toca un rango y sale, mes a mes, lo que
     hace falta para llegar desde el suyo. Son las reglas, no la historia de nadie.
   · «Meses anteriores», de los cierres guardados.
   story() dice lo mismo que cam_competitive.refresh_month y cam_league_outcome;
   si a alguien no le toca bajar (los admins), lo sabe por rank_after.
   Los datos llegan de cam-leagues.js (cam_league_profile y cam_league_board). El
   histórico y los partidos abiertos se piden aquí, solo al hacer falta, y se
   guardan un minuto. Uso: CamRangos.render(panel, ctx). */
(() => {
'use strict';
const TZ = 'America/Toronto';                          // los meses de las tablas
const HERE = window.camZona || TZ;                     // la hora de quien mira (cam-telefono.js)
const ORDER = ['nfl', 'football', 'picks'];
const SHORT = {nfl: 'NFL', football: 'Fútbol', picks: 'Picks'};
const FULL = {nfl: 'Quiniela NFL', football: 'Quiniela Fútbol', picks: 'Picks'};
const LEAGUES = {laliga: 'LaLiga', premier: 'Premier', ligamx: 'Liga MX', champions: 'Champions'};
const LEVELS = ['Cobre', 'Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Leyenda CAM'];
const NEED = {nfl: 10, football: 10, picks: 5};   // tope de cam_league_competitions.minimum
const HIT = 2;                                     // puntos por acierto en las quinielas
const FRESH = 60000;
const client = () => { try { return typeof db !== 'undefined' ? db : window.db; } catch { return null; } };
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const level = v => Math.max(0, Math.min(6, num(v)));
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const el = (tag, text, cls, attrs) => {
  const n = document.createElement(tag);
  if (text !== undefined && text !== null && text !== '') n.textContent = String(text);
  if (cls) n.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, String(v));
  return n;
};
const button = (text, cls, click, attrs) => { const b = el('button', text, cls, attrs); b.type = 'button'; if (click) b.addEventListener('click', click); return b; };
const cap = text => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);
const letter = name => (String(name || '').match(/[\p{L}\p{N}]/u)?.[0] || '').toLocaleUpperCase('es');

/* ---------- cifras y fechas ---------- */
// Picks con un decimal y su signo, como en Chefs; las quinielas, enteros.
const one = n => (Math.round(Math.abs(num(n)) * 10 + 1e-6) / 10).toFixed(1);
function score(league, value) {
  if (league !== 'picks') return num(value).toLocaleString('es', {maximumFractionDigits: 2});
  const shown = one(value);
  return (shown === '0.0' ? '' : num(value) > 0 ? '+' : '−') + shown.replace(/^0\.0$/, '0');
}
const gapText = (league, value) => league === 'picks' ? one(value) : String(Math.abs(num(value)));
const inWords = (league, value) => gapText(league, value) + (gapText(league, value) === '1' ? ' punto' : ' puntos');
const part = (value, options, zone = TZ) => new Intl.DateTimeFormat('es', {timeZone: zone, ...options}).format(new Date(value));
const dayKey = (value, zone = TZ) => new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(value));
const monthKey = value => dayKey(value).slice(0, 7);
const monthName = key => part(String(key).slice(0, 7) + '-15T12:00:00Z', {month: 'long'});
function nextMonth(key) { const [y, m] = String(key).split('-').map(Number); return m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0'); }
function clock(value) {
  const [h, m] = new Intl.DateTimeFormat('en-GB', {timeZone: HERE, hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date(value)).split(':');
  const hour = Number(h) % 24;
  return (hour % 12 || 12) + ':' + m + (hour < 12 ? ' a.m.' : ' p.m.');
}
function when(value) {
  const key = dayKey(value, HERE), now = Date.now();
  const day = key === dayKey(now, HERE) ? 'hoy' : key === dayKey(now + 864e5, HERE) ? 'mañana' : part(value, {weekday: 'long'}, HERE) + ' ' + part(value, {day: 'numeric'}, HERE);
  return day + ', ' + clock(value);
}
// Días que quedan del mes de la tabla, contando hoy.
function daysLeft(month) {
  const key = String(month || '').slice(0, 7), today = dayKey(Date.now());
  if (today.slice(0, 7) !== key) return 0;
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate() - Number(today.slice(8)) + 1;
}
const remaining = month => { const d = daysLeft(month); return d > 1 ? 'quedan ' + d + ' días' : d === 1 ? 'hoy es el último día' : ''; };

/* ---------- qué decir de su mes ----------
   r: la modalidad de cam_league_profile; rows: la tabla del mes; left: partidos
   que aún se pueden elegir este mes (null si no se sabe). */
function story(r, rows = [], own = true, left = null) {
  const league = r.competition, lv = level(r.rank), c = r.current, board = Array.isArray(rows) ? rows : [];
  const say = (mine, theirs) => own ? mine : theirs;
  const month = c?.season_month || board[0]?.season_month, end = remaining(month);
  const out = {league, eligible: false, head: '', sub: '', cut: 0, line: '', drop: 0, need: 0, done: 0};
  if ((c ? num(c.available) : board.length ? num(board[0].available) : NaN) === 0) {
    out.paused = true; out.head = 'Liga en pausa';
    out.sub = 'Este mes todavía no hay bastantes resultados. Los meses en pausa no cambian el rango.';
    return out;
  }
  const ranked = board.filter(x => x.eligible).sort((a, b) => num(a.position) - num(b.position));
  const total = Math.max(num(c?.participants), ranked.length, c?.eligible ? 1 : 0);
  if (!c?.eligible) {
    out.need = num(c?.required) || num(board[0]?.required) || NEED[league];
    out.done = Math.max(0, num(c?.resolved));
    out.cut = Math.max(1, Math.ceil(total * .2)); out.line = '↑ Suben de rango';
    const missing = Math.max(1, out.need - out.done), what = league === 'picks' ? ['Pick', 'Picks'] : ['partido', 'partidos'];
    if (league !== 'picks' && left !== null && left < missing) {
      out.late = true;
      const next = monthName(nextMonth(month || monthKey(Date.now())));
      out.head = cap(next) + ' empieza de cero';
      out.sub = 'Este mes ya no quedan partidos suficientes para entrar en la tabla. El día 1 empieza la de ' + next + '.';
      return out;
    }
    if (!own) out.head = out.done ? 'Le faltan ' + plural(missing, what[0], what[1]) + ' para entrar en la tabla' : 'Todavía no juega este mes';
    else if (out.done) out.head = (missing === 1 ? 'Te falta ' : 'Te faltan ') + plural(missing, what[0], what[1]) + ' para entrar en la tabla';
    else out.head = league === 'picks' ? 'Con ' + plural(out.need, 'Pick', 'Picks') + ' entras en la tabla' : 'Elige ' + plural(out.need, what[0], what[1]) + ' y entras en la tabla';
    const risk = c?.zone === 'inactividad' && level(c.rank_after) < lv ? say('Si no entras, bajas a ', 'Si no entra, baja a ') + LEVELS[level(c.rank_after)] + ': serían dos meses fuera.' : '';
    out.sub = risk || (ranked.length ? (out.cut === 1 ? 'Sube el primero.' : 'Suben los ' + out.cut + ' primeros.') : 'Todavía no ha entrado nadie.') + (end ? ' ' + cap(end) + '.' : '');
    return out;
  }
  out.eligible = true;
  const pos = Math.max(1, num(c.position)), size = Math.max(total, pos);
  out.position = pos;
  out.cut = Math.max(1, Math.ceil(size * (lv < 5 ? .2 : lv === 5 ? .05 : .1)));
  out.line = lv < 5 ? '↑ Suben de rango' : lv === 5 ? '↑ 5\u00a0% mejor' : '↑ Zona de Leyenda CAM';
  const low = size - Math.floor(size * .2);                       // último puesto que no baja
  const after = level(c.rank_after ?? lv);
  const falling = lv > 0 && lv < 6 && pos > low;
  const safe = after >= lv;                                       // a los admins no les toca bajar
  if (falling && !safe) out.drop = low;
  const at = place => ranked.find(x => num(x.position) === place);
  const gap = place => { const x = at(place); return x ? Math.max(0, num(x.points) - num(c.points)) : 0; };
  const place = say('Vas ', 'Va ') + pos + '.º de ' + size + (end ? ' y ' + end : '') + '.';
  const ups = out.cut === 1 ? 'Sube el primero.' : 'Suben los ' + out.cut + ' primeros.';
  const away = (target, goal) => gap(target) > 0 ? 'A ' + inWords(league, gap(target)) + ' de ' + goal : 'A un paso de ' + goal;
  if (lv < 5) {
    const next = LEVELS[lv + 1];
    if (pos <= out.cut) { out.head = say('Ahora mismo subes a ', 'Ahora mismo sube a ') + next; out.sub = place + (out.cut === 1 ? ' Hay que aguantar el primer puesto.' : ' Hay que aguantar entre los ' + out.cut + ' primeros.'); }
    else if (out.drop) { out.head = away(low, 'seguir en ' + LEVELS[lv]); out.sub = place + ' ' + (size - low === 1 ? 'Baja el último.' : 'Bajan los ' + (size - low) + ' últimos.'); }
    else { out.head = away(out.cut, 'subir a ' + next); out.sub = place + ' ' + (falling && safe ? 'Los admins no bajan de rango.' : lv === 0 && pos > low ? 'De Cobre no se baja.' : ups); }
  } else if (lv === 5) {
    if (pos <= out.cut && num(c.next_streak) >= 2) { out.head = say('Ahora mismo subes a Leyenda CAM', 'Ahora mismo sube a Leyenda CAM'); out.sub = place + ' Sería el segundo mes seguido en el 5\u00a0% mejor.'; }
    else if (pos <= out.cut) { out.head = say('Un mes más así y llegas a Leyenda CAM', 'Un mes más así y llega a Leyenda CAM'); out.sub = place + ' Hacen falta dos meses seguidos en el 5\u00a0% mejor.'; }
    else if (out.drop) { out.head = away(low, 'seguir en Diamante'); out.sub = place + ' ' + (size - low === 1 ? 'Baja el último.' : 'Bajan los ' + (size - low) + ' últimos.'); }
    else { out.head = away(out.cut, 'la carrera a Leyenda'); out.sub = place + ' Leyenda CAM pide dos meses seguidos en el 5\u00a0% mejor.'; }
  } else if (pos <= out.cut) { out.head = say('Conservas Leyenda CAM', 'Conserva Leyenda CAM'); out.sub = place + (out.cut === 1 ? ' La conserva el primero.' : ' La conservan los ' + out.cut + ' primeros.'); }
  else if (safe) { out.head = say('Sigues en Leyenda CAM', 'Sigue en Leyenda CAM'); out.sub = place + ' Los admins no bajan de rango.'; }
  else { out.head = away(out.cut, 'conservar Leyenda CAM'); out.sub = place + ' Si no, ' + say('vuelves', 'vuelve') + ' a Diamante.'; }
  return out;
}

/* ---------- su trozo de tabla ----------
   Cinco puestos alrededor del suyo; si la línea de ascenso queda lejos, el
   último que sube, cuántos hay en medio y sus vecinos. */
function nearby(ranked, index, cut) {
  const n = ranked.length, span = (from, size) => { const a = Math.max(0, Math.min(from, n - size)); return [a, Math.min(n, a + size)]; };
  if (index < 0) {
    const head = Math.min(3, n), out = ranked.slice(0, head).map(row => ({row}));
    if (cut > head && n > head) out.push({gap: Math.min(cut, n) - head});
    return out;
  }
  let [a, b] = span(index - 2, 5);
  if (!cut || cut - 1 >= a || cut > n) return ranked.slice(a, b).map(row => ({row}));
  [a, b] = span(index - 1, 3);
  const out = [{row: ranked[cut - 1]}];
  if (a - cut > 0) out.push({gap: a - cut});
  return out.concat(ranked.slice(a, b).map(row => ({row})));
}

/* ---------- datos que se piden aquí ---------- */
const store = new Map();
function remember(key, load) {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < FRESH) return hit.promise;
  const promise = Promise.resolve().then(load);
  store.set(key, {at: Date.now(), promise});
  promise.catch(() => store.delete(key));
  return promise;
}
async function allTime(league) {
  const r = await client().rpc(...(league === 'picks' ? ['cam_chef_table', {p_period: 'all'}] : ['cam_quiniela_table', {p_sport: league, p_period: 'all', p_competition: null}]));
  if (r.error || !Array.isArray(r.data?.rows)) throw r.error || Error('Sin histórico');
  return r.data;
}
// Partidos que todavía se pueden elegir y cuáles ha elegido ya (solo los suyos).
async function openGames(league, user) {
  const c = client(), nfl = league === 'nfl', now = Date.now();
  const r = await c.from(nfl ? 'cam_nfl_games' : 'cam_football_games')
    .select('id,kickoff,status,picks_open,odds_locked_at,home_id,away_id,' + (nfl ? 'week,is_bonus' : 'competition'))
    .eq('status', 'scheduled').eq('picks_open', true).not('odds_locked_at', 'is', null)
    .gt('kickoff', new Date(now).toISOString()).order('kickoff', {ascending: true}).limit(120);
  if (r.error) throw r.error;
  const games = (r.data || []).filter(g => g.status === 'scheduled' && g.picks_open && g.odds_locked_at != null && Date.parse(g.kickoff) > now)
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
  if (!games.length) return {games, mine: new Set(), names: new Map()};
  const p = await c.from(nfl ? 'cam_nfl_picks' : 'cam_football_picks').select('game_id').eq('user_id', user).in('game_id', games.map(g => g.id));
  if (p.error) throw p.error;
  const mine = new Set((p.data || []).map(x => x.game_id)), names = new Map();
  // Solo se nombran el bonus y el partido que falta.
  const round = roundOf(league, games), missing = round.filter(g => !mine.has(g.id));
  const named = [...new Set([...(missing.length === 1 ? missing : []), ...round.filter(g => g.is_bonus)].flatMap(g => [g.home_id, g.away_id]))];
  if (named.length) {
    try {
      const t = await c.from(nfl ? 'nfl_teams' : 'cam_football_teams').select(nfl ? 'id,name' : 'id,name,short_name').in('id', named);
      for (const x of t.data || []) names.set(x.id, nfl ? String(x.name || '').trim().split(/\s+/).pop() : x.short_name || x.name);
    } catch { /* Sin nombres: el texto no los usa. */ }
  }
  return {games, mine, names};
}
// NFL: la semana que viene primero. Fútbol: lo que queda del mes (o del siguiente, si ya no queda nada).
function roundOf(league, games) {
  if (!games.length) return [];
  return league === 'nfl' ? games.filter(g => g.week === games[0].week) : games.filter(g => monthKey(g.kickoff) === monthKey(games[0].kickoff));
}
const versus = (game, names) => names.has(game.away_id) && names.has(game.home_id) ? names.get(game.away_id) + '–' + names.get(game.home_id) : '';

/* ---------- «Te toca a ti» ---------- */
// A quién alcanza y con cuántos aciertos (2 puntos cada uno), si está a tiro.
function chase(ranked, index) {
  const ahead = ranked[index - 1], me = ranked[index];
  if (!ahead || !me) return '';
  const gap = num(ahead.points) - num(me.points), hits = Math.max(1, Math.ceil(gap / HIT)), name = '@' + (ahead.username || 'Aficionado');
  if (hits > 5) return '';
  if (hits === 1) return 'Con un acierto ' + (gap === HIT ? 'alcanzas a ' : 'adelantas a ') + name;
  return 'Con ' + hits + ' aciertos más que ' + name + ', lo ' + (gap === hits * HIT ? 'alcanzas' : 'adelantas');
}
function quinielaTask(league, info, ranked, index, open) {
  const {games, mine, names} = open, round = roundOf(league, games), nfl = league === 'nfl';
  if (!round.length) return {kick: FULL[league], title: 'No hay partidos abiertos ahora', sub: 'En cuanto se abran los siguientes, los eliges desde aquí.', go: 'Ver la quiniela'};
  const chosen = round.filter(g => mine.has(g.id)).length, missing = round.length - chosen, first = round.find(g => !mine.has(g.id)) || round[0];
  const month = monthKey(first.kickoff), later = month !== monthKey(Date.now());
  const task = {
    kick: (nfl ? 'Semana ' + first.week : LEAGUES[first.competition] || 'Fútbol') + ' · ' + when(first.kickoff),
    go: missing === 1 ? 'Elegir el que falta' : chosen && missing ? 'Elegir los que faltan' : missing ? 'Elegir mis partidos' : 'Ver mis elecciones',
    done: chosen, total: round.length, label: chosen + ' de ' + round.length + (round.length === 1 ? ' elegido' : ' elegidos')
  };
  const run = info.eligible ? (index === 0 ? 'Defiende el primer puesto' : chase(ranked, index)) : '';
  const bonus = missing ? round.find(g => g.is_bonus && !mine.has(g.id)) : null, bonusName = bonus ? versus(bonus, names) : '';
  const extra = bonus ? ' En el bonus' + (bonusName ? ', ' + bonusName + ',' : '') + ' 2 más.' : '';
  const lone = missing === 1 ? versus(first, names) : '';
  if (!missing) { task.title = nfl ? 'Semana ' + first.week + ' completa' : 'Los tienes todos elegidos'; task.sub = 'Puedes cambiar cada uno hasta que empiece.' + (run && index ? ' ' + run + '.' : ''); }
  else if (missing === 1) { task.title = 'Te falta un partido' + (lone ? ': ' + lone : ''); task.sub = (run && index !== 0 ? run : 'Cada acierto suma ' + HIT + ' puntos') + '.'; }
  else {
    task.title = run || (nfl ? plural(missing, 'partido te espera', 'partidos te esperan') + ' esta semana' : 'Quedan ' + missing + ' partidos en ' + monthName(month));
    task.sub = (nfl ? plural(missing, 'partido', 'partidos') + ', ' + HIT + ' puntos por acierto.' : run ? 'Quedan ' + missing + ' en ' + monthName(month) + ', ' + HIT + ' puntos por acierto.' : 'Cada acierto suma ' + HIT + ' puntos.') + extra;
  }
  if (later) task.sub += ' Cuentan para ' + monthName(month) + '.';
  // Sin clasificar: cuánto lleva para entrar, contando lo que ya eligió.
  else if (!info.eligible && !info.late && info.need) {
    const have = Math.min(info.need, info.done + chosen);
    task.done = have; task.total = info.need;
    task.label = have >= info.need ? 'Ya tienes ' + info.need + ': entras en cuanto terminen' : have + ' de ' + info.need + ' para entrar';
  }
  return task;
}
function picksTask(info, ranked, index, month) {
  const rule = 'Acertar suma lo que paga el momio; fallar resta 1.', key = String(month || monthKey(Date.now())).slice(0, 7);
  const [y, m] = key.split('-').map(Number);
  const task = {kick: 'Picks · hasta el ' + new Date(Date.UTC(y, m, 0)).getUTCDate() + ' de ' + monthName(key), sub: rule, go: 'Preparar mi Pick'};
  if (!info.eligible) {
    const missing = Math.max(1, info.need - info.done);
    task.title = info.done ? (missing === 1 ? 'Uno más y estás dentro' : 'Prepara el siguiente hoy') : 'Prepara el primero hoy';
    task.done = info.done; task.total = info.need; task.label = info.done + ' de ' + info.need + ' Picks para entrar';
    return task;
  }
  const mine = num(ranked[index]?.points), up = ranked.slice(0, Math.max(0, index)).filter(x => num(x.points) < mine + 1).length;
  task.title = index === 0 ? 'Defiende el primer puesto' : up ? 'Un acierto a +100 te sube ' + (up === 1 ? 'un puesto' : up + ' puestos') : 'Prepara el siguiente Pick';
  task.go = 'Preparar un Pick';
  return task;
}

/* ---------- pintar ---------- */
let ctx = null, panel = null, league = null, period = 'month', everyone = false, turn = 0;
const rankOf = key => ctx.data.ranks.find(r => r.competition === key) || null;
const boards = new Map();   // modalidad → tabla del mes de este perfil

function tile(key) {
  const r = rankOf(key), c = r.current, on = key === league;
  const b = button('', 'cam-rg-tile', () => choose(key), {'data-league': key, 'aria-pressed': String(on)});
  let main, sub, go = false;
  if (c?.eligible) { main = num(c.position) + '.º'; sub = score(key, c.points) + ' pts'; }
  else if (c && !num(c.available)) { main = '–'; sub = 'En pausa'; }
  else {
    const need = num(c?.required) || num(boards.get(key)?.rows?.[0]?.required) || NEED[key];
    main = ctx.own ? 'Entra' : '–'; go = ctx.own;
    sub = num(c?.resolved) + ' de ' + need;
  }
  b.append(ctx.emblem(r.rank), el('span', SHORT[key], 'cam-rg-tile-name'), el('strong', main, 'cam-rg-tile-main' + (go ? ' is-go' : '')), el('span', sub, 'cam-rg-tile-sub'));
  b.setAttribute('aria-label', FULL[key] + ', rango ' + LEVELS[level(r.rank)] + '. ' + (c?.eligible ? 'Puesto ' + c.position + ' de ' + c.participants + ', ' + score(key, c.points) + ' puntos' : sub === 'En pausa' ? sub : sub + (key === 'picks' ? ' Picks' : ' partidos') + ' para entrar en la tabla'));
  return b;
}
function paintTiles() { panel.querySelector('.cam-rg-tiles')?.replaceChildren(...ORDER.filter(rankOf).map(tile)); }

// Una fila: puesto, escudo con inicial, nombre, distancia con esta persona y puntos.
function row(record, me, history) {
  const mine = record.user_id === ctx.user, name = record.username || 'Aficionado', place = record.position ? String(record.position) : '–';
  const n = mine ? el('div', null, 'cam-rg-row is-mine') : button('', 'cam-rg-row', () => window.openAePublicProfile?.(record.user_id));
  const crest = el('span', name ? letter(name) : '', 'cam-rg-crest');
  if (history) ctx.avatar(crest, record.user_id); else crest.replaceChildren(ctx.emblem(record.rank_before, letter(name)));
  const shown = mine && ctx.own ? 'Tú' : name;
  let note = record.note || '';
  if (!note) {
    const hits = history ? num(record.won) : num(record.correct), played = history ? num(record.played) : num(record.resolved);
    const delta = me ? num(record.points) - num(me.points) : 0;
    if (mine || !me) note = league === 'picks' ? hits + ' de ' + played : plural(hits, 'acierto', 'aciertos');
    else if (!delta) note = 'mismos puntos';
    else note = ctx.own ? (delta > 0 ? 'te saca ' : 'le sacas ') + gapText(league, delta) : inWords(league, delta) + (delta > 0 ? ' más' : ' menos');
  }
  const who = el('span', null, 'cam-rg-who');
  who.append(el('span', shown, 'cam-rg-name'), el('span', note, 'cam-rg-note'));
  n.append(el('span', place, 'cam-rg-pos'), crest, who, el('strong', record.waiting ? '' : score(league, record.points), 'cam-rg-pts'));
  for (const child of n.children) child.setAttribute('aria-hidden', 'true');
  const label = (record.position ? 'Puesto ' + record.position : 'Fuera de la tabla') + ': ' + shown + (record.waiting ? '. ' : ', ' + score(league, record.points) + ' puntos. ') + cap(note) + '.';
  if (mine) n.setAttribute('role', 'group');
  n.setAttribute('aria-label', mine ? label : label + ' Ver perfil');
  return n;
}
function list(items, me, cut, line, drop, history) {
  const ol = el('ol', null, 'cam-rg-list');
  const put = (node, cls) => { const li = el('li', null, cls); li.append(node); ol.append(li); };
  const mark = (text, cls) => { const n = el('span', null, 'cam-rg-line' + (cls ? ' ' + cls : '')); n.append(el('span', text)); put(n); };
  items.forEach((item, i) => {
    if (item.gap) { put(el('span', plural(item.gap, 'puesto más', 'puestos más'), 'cam-rg-gap')); if (!me?.position && line && i === items.length - 1) mark(line); return; }
    const pos = num(item.row.position);
    if (drop && pos === drop + 1) mark('↓ Bajan de rango', 'is-drop');
    put(row(item.row, me, history));
    if (line && pos === cut) mark(line);
  });
  return ol;
}
function band() {
  const head = el('div', null, 'cam-rg-band'), tabs = el('span', null, 'cam-rg-period', {role: 'group', 'aria-label': 'Periodo'});
  const month = rankOf(league)?.current?.season_month || boards.get(league)?.month || ctx.data.month || monthKey(Date.now());
  for (const [key, text] of [['month', cap(monthName(month))], ['all', 'Histórico']])
    tabs.append(button(text, null, () => { if (period !== key) { period = key; everyone = false; paint(); } }, {'data-period': key, 'aria-pressed': String(period === key)}));
  head.append(el('span', FULL[league], 'cam-rg-band-name'), tabs);
  return head;
}
function paper(task) {
  const box = el('div', null, 'cam-rg-paper');
  box.append(el('p', task.kick, 'cam-rg-kick'), el('p', task.title, 'cam-rg-task'), el('p', task.sub, 'cam-rg-task-sub'));
  if (task.total) {
    const bar = el('div', null, 'cam-rg-segs' + (task.total > 20 ? ' is-plain' : ''), {role: 'img', 'aria-label': task.label});
    if (task.total > 20) { const fill = el('span', null, 'is-done'); fill.style.width = Math.round(task.done / task.total * 100) + '%'; bar.append(fill); }
    else for (let i = 0; i < task.total; i++) bar.append(el('span', null, i < task.done ? 'is-done' : ''));
    box.append(bar, el('p', task.label, 'cam-rg-count', {'aria-hidden': 'true'}));
  }
  box.append(button(task.go, 'cam-rg-go', () => {
    if (league !== 'picks') return window.camGoQuiniela?.(league);
    if (typeof window.aeOpenPickComposer !== 'function') return;
    window.closeAeProfile?.(); window.aeOpenPickComposer();
  }));
  return box;
}
function status(text, retry) {
  const box = el('div', null, 'cam-rg-status', {role: 'status'});
  box.append(el('p', text)); if (retry) box.append(button('Reintentar', 'cam-rg-link', retry));
  return box;
}
async function paint() {
  const mine = ++turn, key = league, who = ctx, r = rankOf(key), ticket = panel.querySelector('.cam-rg-ticket');
  if (!ticket || !r) return;
  const still = () => mine === turn && who === ctx && ticket.isConnected;
  for (const b of panel.querySelectorAll('.cam-rg-tile')) b.setAttribute('aria-pressed', String(b.dataset.league === key));
  const body = el('div', null, 'cam-rg-body'), slot = el('div', null, 'cam-rg-slot'), tab = ticket.contains(document.activeElement) && document.activeElement.dataset.period;
  ticket.replaceChildren(band(), body, slot);
  if (tab) ticket.querySelector('[data-period="' + tab + '"]')?.focus({preventScroll: true});
  body.append(status('Cargando la tabla…'));
  let board = boards.get(key), history = null, games = null;
  const task = who.own && key !== 'picks' ? remember('games|' + key + '|' + who.user, () => openGames(key, who.user)).then(x => { games = x; }, () => {}) : null;
  try {
    [board, history] = await Promise.all([board || who.board(key), period === 'all' ? remember('all|' + key + '|' + who.user, () => allTime(key)) : null, task]);
  } catch {
    if (still()) body.replaceChildren(status('No se pudo cargar la tabla.', () => paint()));
    return;
  }
  if (!still()) return;
  if (!boards.has(key)) { boards.set(key, board); if (!r.current) paintTiles(); }
  const rows = Array.isArray(board?.rows) ? board.rows : [];
  const ranked = rows.filter(x => x.eligible).sort((a, b) => num(a.position) - num(b.position));
  const index = ranked.findIndex(x => x.user_id === who.user);
  // Lo que aún se puede elegir y termina este mes, para no pedir un imposible.
  const month = String(r.current?.season_month || board?.month || '').slice(0, 7);
  const left = games ? games.games.filter(g => monthKey(g.kickoff) === month).length : null;
  const info = story(r, rows, who.own, left);
  const name = who.name || r.current?.username || '';
  const absent = note => ({user_id: who.user, username: name, points: r.current?.points || 0, rank_before: r.rank, note});
  let head = info.head, sub = info.sub, content, more = null;
  if (period === 'all') {
    const all = history.rows, at = all.findIndex(x => x.user_id === who.user), me = at >= 0 ? all[at] : null, total = num(history.total) || all.length;
    // Picks: lo que lleva resuelto quien aún no llega al mínimo del histórico.
    const played = !me && who.own ? num(history.me?.played) : 0, need = num(history.required) || NEED.picks;
    head = me ? me.position + '.º de ' + total + ' en el histórico' : played ? (need - played === 1 ? 'Te falta 1 Pick' : 'Te faltan ' + Math.max(1, need - played) + ' Picks') + ' para entrar en la tabla' : who.own ? 'Tu historial empieza aquí' : 'Todavía no está en el histórico';
    sub = me || !who.own ? 'El histórico suma todos los meses. El rango se gana mes a mes.' : key === 'picks' ? 'Se entra con ' + need + ' Picks resueltos.' : 'Se entra con el primer partido terminado.';
    const items = everyone ? all.map(x => ({row: x})) : nearby(all, at, 0);
    if (!me && !everyone) items.push({row: {...absent(played ? played + ' de ' + need + ' Picks' : who.own ? 'tu sitio te espera' : 'sin resultados'), points: 0, waiting: played > 0}});
    content = list(items, me, 0, '', 0, true);
    if (all.length > items.length || everyone) more = button(everyone ? 'Ver menos' : key === 'picks' ? 'Ver más ›' : 'Ver los ' + total + ' ›', 'cam-rg-link', () => { everyone = !everyone; paint(); });
  } else if (!info.paused) {
    const items = nearby(ranked, index, info.cut);
    if (index < 0) items.push({row: absent(info.done ? info.done + ' de ' + info.need + (key === 'picks' ? ' Picks' : ' partidos') : who.own ? 'tu sitio te espera' : 'sin jugar este mes')});
    content = list(items, index >= 0 ? ranked[index] : null, ranked.length ? info.cut : 0, ranked.length ? info.line : '', info.drop, false);
    more = button('Ver la tabla entera ›', 'cam-rg-link', () => who.open(key));
  }
  body.replaceChildren(el('h4', head, 'cam-rg-head'), el('p', sub, 'cam-rg-sub'));
  const live = panel.querySelector('.cam-rg-live'); if (live) live.textContent = FULL[key] + ': ' + head + '. ' + sub;
  if (content) body.append(content);
  if (more) body.append(more);
  if (who.own && !info.paused && (key === 'picks' || games)) slot.replaceChildren(el('span', null, 'cam-rg-cut', {'aria-hidden': 'true'}),
    paper(key === 'picks' ? picksTask(info, ranked, index, month) : quinielaTask(key, info, ranked, index, games)));
}
function choose(key) { if (key === league || !rankOf(key)) return; league = key; everyone = false; goal = null; void paint(); paintRoad(); }

/* ---------- «El camino» ----------
   Los meses que hacen falta, según cam_league_outcome: cada mes entre el 20\u00a0% mejor
   sube un rango hasta Diamante; Leyenda pide dos seguidos en el 5\u00a0% mejor. Sin
   fechas: los meses sin partidos no cuentan. */
function route(from, to) {
  const steps = [];
  for (let lv = from; lv < Math.min(to, 5); lv++) steps.push({rank: lv + 1, text: 'Entre el 20\u00a0% mejor', gain: 'Subes a ' + LEVELS[lv + 1]});
  if (to === 6) steps.push({rank: 5, text: 'En el 5\u00a0% mejor', gain: 'Primer mes de dos'}, {rank: 6, text: 'Otra vez en el 5\u00a0% mejor', gain: 'Llegas a Leyenda CAM'});
  return steps;
}
let goal = null;
function paintRoad() {
  const box = panel.querySelector('.cam-rg-road');
  if (!box) return;
  const mine = level(rankOf(league)?.rank), aim = goal === null ? Math.min(6, Math.max(3, mine + 1)) : goal;
  const from = aim > mine ? mine : 0, steps = route(from, aim), focus = box.contains(document.activeElement) && document.activeElement.dataset.goal;
  const row = el('div', null, 'cam-rg-goals', {role: 'group', 'aria-label': 'Elige un rango'});
  LEVELS.forEach((name, i) => {
    if (!i) return;
    const b = button('', 'cam-rg-goal', () => { goal = i; paintRoad(); }, {'data-goal': i, 'aria-pressed': String(i === aim), 'aria-label': name});
    b.append(ctx.emblem(i)); row.append(b);
  });
  const list = el('ol', null, 'cam-rg-steps');
  steps.forEach((s, i) => {
    const li = el('li', null, 'cam-rg-step'), copy = el('span', null, 'cam-rg-who');
    copy.append(el('span', s.gain, 'cam-rg-name'), el('span', s.text, 'cam-rg-note'));
    li.append(ctx.emblem(s.rank), copy, el('span', 'Mes ' + (i + 1), 'cam-rg-step-month')); list.append(li);
  });
  const need = NEED[league] + (league === 'picks' ? ' Picks resueltos' : ' partidos');
  box.replaceChildren(row,
    el('h4', 'De ' + LEVELS[from] + ' a ' + LEVELS[aim] + ': ' + plural(steps.length, 'buen mes', 'buenos meses'), 'cam-rg-head', {'aria-live': 'polite'}),
    el('p', 'Cada mes, al menos ' + need + ' en ' + (league === 'picks' ? 'Picks' : 'la ' + FULL[league]) + '.', 'cam-rg-sub'), list,
    el('p', aim === 6 ? 'Para seguir en Leyenda CAM hay que acabar cada mes entre el 10\u00a0% mejor. Los meses sin partidos no cuentan.'
      : 'Lo que cuenta es la constancia: a mitad de tabla conservas tu rango. Se baja si quedas en el 20\u00a0% de abajo o si faltas dos meses seguidos. Los meses sin partidos no cuentan.', 'cam-rg-road-note'));
  if (focus) box.querySelector('[data-goal="' + focus + '"]')?.focus({preventScroll: true});
}
function road() {
  const box = el('section', null, 'cam-rg-way', {'aria-labelledby': 'camRangosRoad'}), title = el('h3', 'El camino', 'cam-rg-title');
  title.id = 'camRangosRoad';
  box.append(title, el('div', null, 'cam-rg-road')); return box;
}

function past() {
  const items = (ctx.data.history || []).filter(h => num(h.resolved) || h.eligible)
    .sort((a, b) => String(b.season_month).localeCompare(String(a.season_month)) || ORDER.indexOf(a.competition) - ORDER.indexOf(b.competition));
  const box = el('section', null, 'cam-rg-past', {'aria-labelledby': 'camRangosPast'}), title = el('h3', 'Meses anteriores', 'cam-rg-title');
  title.id = 'camRangosPast'; box.append(title);
  if (!items.length) { box.append(el('p', ctx.own ? 'Aquí quedarán tus puestos, tus puntos y tus ascensos de cada mes.' : 'Todavía no hay meses cerrados.', 'cam-rg-empty')); return box; }
  const ul = el('ul', null, 'cam-rg-months');
  const paintMonths = all => ul.replaceChildren(...(all ? items : items.slice(0, 4)).map(h => {
    const li = el('li', null, 'cam-rg-month'), before = level(h.rank_before), after = level(h.rank_after), copy = el('span', null, 'cam-rg-who');
    const move = after > before ? 'subió a ' + LEVELS[after] : after < before ? 'bajó a ' + LEVELS[after] : '';
    const facts = [h.eligible ? num(h.position) + '.º de ' + num(h.participants) : plural(num(h.correct), 'acierto', 'aciertos') + ' de ' + num(h.resolved), move].filter(Boolean).join(' · ');
    copy.append(el('span', FULL[h.competition] + ' · ' + monthName(h.season_month), 'cam-rg-name'), el('span', facts, 'cam-rg-note'));
    li.append(ctx.emblem(after), copy, el('strong', score(h.competition, h.points) + (h.competition === 'picks' ? '' : num(h.points) === 1 ? ' pt' : ' pts'), 'cam-rg-pts'));
    if (h.eligible && num(h.position) <= 10) copy.append(ctx.award(h, false, true));
    return li;
  }));
  paintMonths(false); box.append(ul);
  if (items.length > 4) { const b = button('Ver todos ›', 'cam-rg-link', () => { paintMonths(true); b.remove(); }); box.append(b); }
  return box;
}

/* ctx: {data (cam_league_profile), own, user, name, league (la que se mira
   primero), emblem, avatar, award, board(modalidad), open(modalidad)} */
function render(target, next) {
  const same = ctx && ctx.user === next.user && target.querySelector('.cam-rg-tiles');
  ctx = next; panel = target;
  if (!same || !rankOf(league)) { league = next.league; period = 'month'; everyone = false; goal = null; boards.clear(); for (const key of store.keys()) if (key.startsWith('games|')) store.delete(key); }
  const box = el('section', null, 'cam-rg-leagues', {'aria-labelledby': 'camRangosTitle'}), title = el('h3', next.own ? 'Tus ligas' : 'Sus ligas', 'cam-rg-title');
  title.id = 'camRangosTitle';
  box.append(title, el('div', null, 'cam-rg-tiles', {role: 'group', 'aria-label': 'Elige una liga'}), el('article', null, 'cam-rg-ticket'), el('p', null, 'cam-rg-live', {'aria-live': 'polite'}));
  target.replaceChildren(...[box, next.own ? road() : null, past()].filter(Boolean));
  paintTiles(); paintRoad(); void paint();
}
function forget() { store.clear(); boards.clear(); }
document.addEventListener('ae:picks-updated', forget);
// Para la pestaña Grupo: cuántos partidos le quedan por elegir en la jornada que viene.
async function pending(key, user) {
  const {games, mine} = await remember('games|' + key + '|' + user, () => openGames(key, user)), round = roundOf(key, games);
  return {total: round.length, missing: round.filter(g => !mine.has(g.id)).length, week: key === 'nfl' ? round[0]?.week : null, month: round[0] ? monthName(monthKey(round[0].kickoff)) : ''};
}
window.CamRangos = Object.freeze({render, forget, story, route, nearby, daysLeft, pending, score, gapText, monthName});
})();
