/* CAM SPORTS · Redacción: el once del partido y el dictado (21 dic 2026).
 *
 * Pedido de Eduard: «que sea muy sencillo, que ponga por posición los números y que se
 * pueda dictar también, sobre todo las alineaciones».
 *
 * · clubs(texto) → equipos que se parecen · matches(id) → sus últimos partidos
 * · lineup(partido) → once con su sistema, cambios, goles, resultado y uniforme (ESPN, público)
 * · squad(club) → la plantilla, para reconocer los nombres al dictar
 * · hearLineup(texto, plantilla) / hearNotes(texto, plantilla, once) → lo que se dictó
 * · applyLineup / applyNotes / applyPaste → lo ponen en el borrador
 *
 * · nflGame(id, equipo) → quién destacó en ese partido de la NFL, con sus números · nflSquad(equipo)
 *
 * Al dictar no hay comas ni acentos fiables («juan garcía kunde cubarsí»): los nombres se
 * buscan por cómo suenan en la plantilla. Lo que no se reconoce no se inventa: sale tal
 * cual se oyó y marcado con duda. Nada de esto usa modelos ni gasta cupo. */
(() => {
'use strict';
if (window.CamRedaccionOnce) return;
const Partido = window.CamRedaccionPartido;
if (!Partido) return;

const API = 'https://site.api.espn.com/apis/site/v2/sports/soccer/';
const flat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').trim();

/* ---------- equipos: id de ESPN · nombre en CAM Sports · otras formas de decirlo ---------- */
const CLUBS = Object.entries({
  'esp.1': '83 Barça/barcelona fcb|86 Real Madrid|1068 Atlético de Madrid/atleti|93 Athletic Club/bilbao|89 Real Sociedad|244 Betis/real betis|102 Villarreal|243 Sevilla|94 Valencia|88 Espanyol|97 Osasuna|85 Celta/celta de vigo|101 Rayo Vallecano|2922 Getafe|96 Alavés|3751 Elche|1538 Levante|99 Málaga|87 Racing/santander|90 Deportivo/la coruña depor',
  'eng.1': '360 Manchester United/man united|382 Manchester City/man city|364 Liverpool|359 Arsenal|363 Chelsea|367 Tottenham/spurs|361 Newcastle|362 Aston Villa|331 Brighton|349 Bournemouth|337 Brentford|384 Crystal Palace|368 Everton|370 Fulham|357 Leeds|393 Nottingham Forest|366 Sunderland|388 Coventry|306 Hull City|373 Ipswich',
  'mex.1': '218 Cruz Azul|227 América|219 Chivas/guadalajara|233 Pumas/unam|232 Tigres/uanl|220 Monterrey/rayados|223 Toluca|234 Pachuca|225 Santos/laguna|228 León|216 Atlas|226 Atlante|229 Necaxa|231 Puebla|222 Querétaro|10125 Tijuana/xolos|17851 Juárez/bravos|15720 San Luis/atletico de san luis',
  'ita.1': '110 Inter/internazionale milan|103 Milan/ac milan|111 Juventus|114 Napoli/napoles|104 Roma|112 Lazio|105 Atalanta|2572 Como|109 Fiorentina|107 Bolonia/bologna|239 Torino|118 Udinese|3263 Genoa/genova|2925 Cagliari|115 Parma|113 Lecce|3997 Sassuolo|4007 Monza|17530 Venezia|4057 Frosinone',
  'ger.1': '132 Bayern/munich|124 Borussia Dortmund|131 Leverkusen|11420 Leipzig|125 Eintracht Frankfurt|134 Stuttgart|126 Friburgo/freiburg|137 Werder Bremen|268 Mönchengladbach/gladbach|2950 Mainz|7911 Hoffenheim|598 Union Berlin|133 Schalke 04|127 Hamburgo/hamburg hsv|122 Colonia/koln cologne|3841 Augsburgo|3307 Paderborn|10388 Elversberg',
  'fra.1': '160 PSG/paris saint germain|176 Marsella/marseille|167 Lyon|174 Mónaco|166 Lille|175 Lens|2502 Niza/nice|169 Rennes|180 Estrasburgo/strasbourg|179 Toulouse|6997 Brest|6851 Paris FC|7868 Angers|172 Auxerre|3236 Le Havre|2697 Le Mans|273 Lorient|170 Troyes',
  'uefa.champions': '437 Porto|2250 Sporting de Lisboa/sporting cp|148 PSV|142 Feyenoord|570 Brujas/club brugge|432 Galatasaray|436 Fenerbahçe|887 AEK Atenas|2980 Bodø Glimt|493 Shakhtar Donetsk|494 Slavia Praga|521 Slovan Bratislava|510 Viking|4411 LASK|21922 Sabah',
  'fifa.world': '203 México|164 España|202 Argentina|205 Brasil|478 Francia|448 Inglaterra|482 Portugal|481 Alemania|449 Países Bajos/holanda|660 Estados Unidos|206 Canadá|208 Colombia|212 Uruguay|209 Ecuador|2869 Marruecos|627 Japón|477 Croacia|459 Bélgica'
}).flatMap(([league, list]) => list.split('|').map(t => {
  const [, id, name, more] = t.match(/^(\d+) ([^/]+)(?:\/(.*))?$/);
  return {id, name, league, find: flat(name + ' ' + (more || ''))};
}));
const LEAGUES = {'esp.1': 'LaLiga', 'eng.1': 'Premier League', 'mex.1': 'Liga MX', 'ita.1': 'Serie A', 'ger.1': 'Bundesliga', 'fra.1': 'Ligue 1', 'usa.1': 'MLS', 'uefa.champions': 'Champions League', 'uefa.europa': 'Europa League', 'uefa.europa.conf': 'Conference League',
  'uefa.super_cup': 'Supercopa de Europa', 'esp.copa_del_rey': 'Copa del Rey', 'esp.super_cup': 'Supercopa de España', 'eng.fa': 'FA Cup', 'eng.league_cup': 'Carabao Cup', 'eng.charity': 'Community Shield', 'ger.dfb_pokal': 'Copa de Alemania', 'ita.coppa_italia': 'Copa de Italia',
  'fra.coupe_de_france': 'Copa de Francia', 'concacaf.champions': 'Concachampions', 'concacaf.leagues.cup': 'Leagues Cup', 'concacaf.nations.league': 'Liga de Naciones', 'concacaf.gold': 'Copa Oro', 'uefa.nations': 'Liga de Naciones', 'fifa.world': 'Mundial', 'fifa.cwc': 'Mundial de Clubes', 'fifa.friendly': 'Amistoso', 'club.friendly': 'Amistoso'};
const club = id => CLUBS.find(c => c.id === String(id)) || null;
function clubs(text, max = 6) {
  const q = flat(text); if (!q) return [];
  const rank = c => { const n = flat(c.name); return n === q ? 0 : n.startsWith(q) ? 1 : c.find.split(' ').some(w => w.startsWith(q)) ? 2 : c.find.includes(q) ? 3 : 9; };
  return CLUBS.map((c, i) => ({c, i, r: rank(c)})).filter(x => x.r < 9).sort((a, b) => a.r - b.r || a.i - b.i).slice(0, max).map(x => x.c);
}
const teamName = t => club(t?.id)?.name || t?.shortDisplayName || t?.displayName || '';

/* ---------- ESPN ---------- */
async function get(path, ms = 12000) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(API + path, {signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
    if (!r.ok) throw Error('ESPN ' + r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}
const goalsOf = s => { const v = s?.displayValue ?? s?.value ?? s; return /^\d{1,2}$/.test(String(v ?? '')) ? String(v) : ''; };
function readMatch(e, id) {
  const c = e?.competitions?.[0], side = k => c?.competitors?.find(x => x.homeAway === k), home = side('home'), away = side('away');
  if (!home || !away) return null;
  const league = e.league?.slug || '';
  return {id: String(e.id), league, comp: LEAGUES[league] || e.league?.name || '', date: e.date, state: c.status?.type?.state || '', home: teamName(home.team), away: teamName(away.team),
    hg: goalsOf(home.score), ag: goalsOf(away.score), ours: String(away.team?.id ?? away.id) === String(id) ? 'away' : 'home'};
}
// Los últimos partidos del equipo en cualquier competición, y el de hoy si ya hay once (una hora antes).
async function matches(id, now = Date.now(), max = 5) {
  const lists = await Promise.allSettled([get('all/teams/' + id + '/schedule'), get('all/teams/' + id + '/schedule?fixture=true')]);
  if (lists[0].status === 'rejected') throw lists[0].reason;
  const seen = new Map();
  for (const l of lists) for (const e of l.value?.events || []) {
    const m = readMatch(e, id);
    if (m && m.league && new Date(m.date).getTime() < now + 75 * 60000 && !seen.has(m.id)) seen.set(m.id, m);
  }
  return [...seen.values()].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, max);
}

// De izquierda a derecha, línea por línea, en los nueve sistemas de la pizarra. Los de
// ESPN que no están se pintan en el más parecido (3-4-2-1 → 3-4-3).
const D4 = 'LI DFC2 DFC1 LD', D3 = 'DFC2 DFC3 DFC1', D5 = 'LI DFC2 DFC3 DFC1 LD', M4 = 'MI MC2 MC1 MD', M3 = 'MC2 MCD MC1', M2 = 'MC2 MC1', F2 = 'DC2 DC1', F3 = 'EI DC ED';
const SHAPES = {
  '4-3-3': ['4-3-3', D4, M3, F3], '4-3-2-1': ['4-3-3', D4, M3, 'EI ED', 'DC'], '4-1-2-3': ['4-3-3', D4, 'MCD', M2, F3],
  '4-2-3-1': ['4-2-3-1', D4, M2, 'EI MP ED', 'DC'], '4-4-1-1': ['4-2-3-1', D4, 'EI MC2 MC1 ED', 'MP', 'DC'], '4-2-1-3': ['4-2-3-1', D4, M2, 'MP', F3],
  '4-4-2': ['4-4-2', D4, M4, F2], '4-2-2-2': ['4-4-2', D4, M2, 'MI MD', F2], '4-2-4': ['4-4-2', D4, M2, 'MI DC2 DC1 MD'],
  '4-1-4-1': ['4-1-4-1', D4, 'MCD', M4, 'DC'], '4-5-1': ['4-1-4-1', D4, 'MI MC2 MCD MC1 MD', 'DC'],
  '4-3-1-2': ['4-3-1-2', D4, M3, 'MP', F2], '4-1-2-1-2': ['4-3-1-2', D4, 'MCD', M2, 'MP', F2], '4-1-3-2': ['4-3-1-2', D4, 'MCD', 'MC2 MP MC1', F2],
  '3-5-2': ['3-5-2', D3, 'MI MC2 MCD MC1 MD', F2], '3-1-4-2': ['3-5-2', D3, 'MCD', M4, F2], '3-4-1-2': ['3-5-2', D3, M4, 'MCD', F2],
  '3-4-3': ['3-4-3', D3, M4, F3], '3-4-2-1': ['3-4-3', D3, M4, 'EI ED', 'DC'],
  '5-3-2': ['5-3-2', D5, M3, F2], '5-4-1': ['5-4-1', D5, M4, 'DC'], '5-2-3': ['5-4-1', D5, M2, 'MI DC MD'], '5-2-2-1': ['5-4-1', D5, M2, 'MI MD', 'DC']
};
const depth = p => /^(G|GK)$/.test(p) ? 0 : /^(LWB|RWB|WB)/.test(p) ? 1.5 : /^(CD|CB|SW|LB|RB|D$)/.test(p) ? 1 : /^DM/.test(p) ? 2 : p === 'CM' ? 2.5 : /^AM/.test(p) ? 4 : /^(LF|RF|LW|RW|CF-|SS)/.test(p) ? 5 : /^(F|CF|ST|S)$/.test(p) ? 6 : 3;
const across = p => /-L$/.test(p) ? 1 : /-R$/.test(p) ? 3 : /^L/.test(p) ? 0 : /^R/.test(p) ? 4 : 2;
// [{name, pos}] + «4-2-3-1» → {formation, slots: Map(nombre → código)}
function arrange(list, formation) {
  const backs = list.filter(p => depth(p.pos) >= 1 && depth(p.pos) < 2).length;
  const [ours, ...lines] = SHAPES[formation] || SHAPES[backs === 3 ? '3-4-3' : backs >= 5 ? '5-3-2' : '4-3-3'];
  const out = list.map((p, i) => ({p, i, d: depth(p.pos)})).sort((a, b) => a.d - b.d || a.i - b.i), slots = new Map();
  const keeper = out.shift(); if (keeper) slots.set(keeper.p.name, 'POR');
  for (const l of lines) {
    const codes = l.split(' ');
    out.splice(0, codes.length).sort((a, b) => across(a.p.pos) - across(b.p.pos) || a.i - b.i).forEach((x, i) => slots.set(x.p.name, codes[i]));
  }
  return {formation: ours, slots};
}
const minute = t => String(t || '').replace(/'/g, '').trim() + '’';
function goalsText(events) {
  const by = new Map();
  for (const e of events || []) {
    const type = e.type?.type || '', who = e.participants?.[0]?.athlete?.displayName;
    if (!e.scoringPlay || e.shootout || !who) continue;
    const m = minute(e.clock?.displayValue) + (/own/.test(type) ? ' (p. p.)' : /penalty/.test(type) ? ' (p.)' : '');
    by.set(who, [...(by.get(who) || []), m]);
  }
  return [...by].map(([who, m]) => Partido.shortName(who) + ' ' + (m.length > 1 ? m.slice(0, -1).join(', ') + ' y ' + m.at(-1) : m[0])).join(' · ');
}
const POS = {G: 'G', D: 'D', M: 'M', F: 'F'};
const kindOf = p => { const d = depth(p); return d === 0 ? 'G' : d < 2 ? 'D' : d < 5 ? 'M' : 'F'; };
function readSummary(j) {
  const comp = j?.header?.competitions?.[0], league = j?.header?.league?.slug || '', sides = {};
  const entered = (j?.keyEvents || []).filter(e => e.type?.type === 'substitution').map(e => e.participants?.[0]?.athlete?.displayName);
  for (const t of j?.rosters || []) {
    const list = (t.roster || []).map(p => ({name: String(p.athlete?.displayName || '').trim(), num: String(p.jersey || ''), pos: String(p.position?.abbreviation || ''), starter: Boolean(p.starter), in: Boolean(p.subbedIn)})).filter(p => p.name);
    const once = list.filter(p => p.starter), a = once.length === 11 ? arrange(once, t.formation) : null, order = n => { const i = entered.indexOf(n); return i < 0 ? 99 : i; };
    sides[t.homeAway] = {formation: a?.formation || '', starters: a ? once.map(p => ({name: p.name, slot: a.slots.get(p.name)})) : [], subs: a ? list.filter(p => p.in).sort((x, y) => order(x.name) - order(y.name)).map(p => p.name) : [],
      squad: list.map(p => ({name: p.name, num: p.num, pos: p.starter ? kindOf(p.pos) : ''}))};
  }
  // Con qué uniforme jugó cada uno; si no lo dice, los colores del club.
  const wear = {};
  for (const {homeAway, team} of j?.boxscore?.teams || []) if (homeAway && team) wear[homeAway] = {type: team.uniform?.type || '', color: team.uniform?.color || team.color || '', alt: team.uniform?.alternateColor || team.alternateColor || ''};
  const score = k => goalsOf(comp?.competitors?.find(x => x.homeAway === k)?.score);
  return {sides, wear, goals: goalsText(j?.keyEvents), hg: score('home'), ag: score('away'), comp: LEAGUES[league] || ''};
}
const lineup = async m => readSummary(await get(m.league + '/summary?event=' + m.id));
async function squad(c) {
  const j = await get(c.league + '/teams/' + c.id + '/roster');
  return (j.athletes || []).map(a => ({name: String(a.displayName || '').trim(), num: String(a.jersey || ''), pos: POS[a.position?.abbreviation] || ''})).filter(p => p.name);
}
const mergeSquad = (a, b) => { const out = [...a], seen = new Set(a.map(p => flat(p.name))); for (const p of b) { const old = out.find(x => flat(x.name) === flat(p.name)); if (old) { old.pos ||= p.pos; old.num ||= p.num; } else if (!seen.has(flat(p.name))) out.push({...p}); } return out; };

/* ---------- NFL (31 dic, Eduard: «tanto fútbol como NFL») ----------
 * El once no existe: entran los que salen en la estadística del partido. Sin su número no salen. */
const ESPN_TEAM = {WAS: 'WSH'}, CAM_TEAM = {WSH: 'WAS', LA: 'LAR'};
const getNfl = path => get('../football/nfl/' + path);
const num = v => Number(String(v ?? '').split(/[/-]/)[0]) || 0;
function readNflGame(j, team) {
  const box = (j?.boxscore?.players || []).find(t => { const a = t.team?.abbreviation || ''; return (CAM_TEAM[a] || a) === team; });
  const rows = name => { const g = box?.statistics?.find(s => s.name === name); return (g?.athletes || []).map(a => ({id: String(a.athlete?.id || ''), name: String(a.athlete?.displayName || '').trim(), v: Object.fromEntries((g.labels || []).map((l, i) => [l, a.stats?.[i] ?? '']))})).filter(a => a.name); };
  const out = new Map(), add = (r, code, says) => { const old = out.get(r.name); if (old) old.stats += ' · ' + says; else out.set(r.name, {id: r.id, name: r.name, code, stats: says}); };
  const some = (n, one, many) => n ? n + ' ' + (n === 1 ? one : many) : '', join = list => list.filter(Boolean).join(', '), by = k => (a, b) => num(b.v[k]) - num(a.v[k]);
  const td = r => num(r.v.TD) ? num(r.v.TD) + ' TD' : '';
  rows('passing').slice(0, 1).forEach(r => add(r, 'QB', join([String(r.v['C/ATT']).replace('/', ' de '), r.v.YDS + ' yardas', num(r.v.TD) + ' TD', some(num(r.v.INT), 'intercepción', 'intercepciones')])));
  rows('rushing').sort(by('YDS')).slice(0, 2).forEach(r => add(r, 'RB', join([some(num(r.v.CAR), 'acarreo', 'acarreos'), r.v.YDS + ' yardas', td(r)])));
  rows('receiving').sort(by('YDS')).slice(0, 3).forEach(r => add(r, 'WR', join([some(num(r.v.REC), 'recepción', 'recepciones'), r.v.YDS + ' yardas', td(r)])));
  const wall = rows('defensive').sort(by('TOT')), sacks = r => parseFloat(r.v.SACKS) || 0;
  [...new Set([...wall.slice(0, 3), ...wall.filter(sacks).sort((a, b) => sacks(b) - sacks(a)).slice(0, 2)])].forEach(r => add(r, 'LB', join([some(num(r.v.TOT), 'tacleada', 'tacleadas'), some(sacks(r), 'captura', 'capturas')])));
  rows('interceptions').slice(0, 2).forEach(r => add(r, 'CB', some(num(r.v.INT), 'intercepción', 'intercepciones')));
  rows('kicking').slice(0, 1).forEach(r => add(r, 'K', join([r.v.FG && r.v.FG !== '0/0' ? 'goles de campo ' + String(r.v.FG).replace('/', ' de ') : '', r.v.XP && !/^0\/0$/.test(r.v.XP) ? 'extras ' + String(r.v.XP).replace('/', ' de ') : ''])));
  return [...out.values()];
}
const nflGame = async (id, team) => readNflGame(await getNfl('summary?event=' + encodeURIComponent(id)), team);
function readNflSquad(j) {
  const list = (j?.athletes || []).flatMap(g => g.items || [g]).map(a => ({id: String(a.id || ''), name: String(a.displayName || '').trim(), num: String(a.jersey || ''), pos: Partido.NFL_CODES[String(a.position?.abbreviation || '').toLowerCase()] || ''})).filter(p => p.name);
  const c = [].concat(j?.coach || [])[0];
  return {list, coach: c ? [c.firstName, c.lastName].filter(Boolean).join(' ') : ''};
}
const nflSquad = async team => readNflSquad(await getNfl('teams/' + (ESPN_TEAM[team] || team).toLowerCase() + '/roster'));

/* ---------- cómo suena un nombre ---------- */
function sound(s) {
  return flat(s).replace(/[^a-z0-9]+/g, '').replace(/sz|tch|sch|ch|sh/g, 'x').replace(/ph/g, 'f').replace(/ou|oo/g, 'u').replace(/ee/g, 'i').replace(/ck|qu/g, 'k').replace(/c(?=[ei])/g, 's').replace(/c|q/g, 'k').replace(/z/g, 's')
    .replace(/g(?=[ei])/g, 'j').replace(/ll/g, 'i').replace(/v/g, 'b').replace(/w/g, 'u').replace(/h/g, '').replace(/y/g, 'i').replace(/(.)\1+/g, '$1');
}
// Los que se dicen muy distinto de como se escriben.
const SPOKEN = {courtois: ['curtua', 'courtua'], szczesny: ['chesni', 'tesni', 'chesny'], huijsen: ['jausen', 'hausen', 'juisen'], tchouameni: ['chuameni'], mbappe: ['embape'], raphinha: ['rafiña', 'rafina'], lewandowski: ['levandovski'], kvaratskhelia: ['kvara', 'cuaraskelia'], szoboszlai: ['soboslai', 'soboslay'],
  gyokeres: ['yokeres', 'gyokeres'], guehi: ['gueji', 'guei'], fernandes: ['fernandez'], dembele: ['dembele'], doue: ['due', 'dué'], camavinga: ['camavinga'], mcallister: ['macalister'], livakovic: ['livacovich'], jesus: ['yesus']};
function far(a, b) {
  if (a === b) return 0;
  let row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const alike = (a, b) => 1 - far(a, b) / Math.max(a.length, b.length, 1);
const enough = n => n <= 4 ? 1 : n <= 5 ? .8 : n <= 8 ? .74 : .72;
const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'van', 'von', 'der', 'den', 'ter', 'da', 'dos', 'di', 'el', 'mac', 'mc', 'san']);
function aliases(name) {
  const w = flat(name).split(/[\s\-]+/).filter(Boolean), out = new Map(), add = (s, v) => { const k = sound(s); if (k.length > 1 && !(out.get(k) >= v)) out.set(k, v); };
  add(w.join(' '), 1);
  if (w.length > 1) {
    // Apellidos con su partícula («de Jong», «van de Ven»), el último, el primero y los dos primeros.
    let i = w.length - 1; while (i > 1 && PARTICLES.has(w[i - 1])) i--;
    add(w.slice(i).join(' '), .98);
    if (w.at(-1).length > 3) add(w.at(-1), .97);
    if (w.length > 2) { add(w.slice(0, 2).join(' '), .97); add(w.slice(1).join(' '), .98); if (w[1].length > 3) add(w[1], .95); }
    if (w[0].length > 2 && !PARTICLES.has(w[0])) add(w[0], .94);
  }
  for (const x of w) for (const s of SPOKEN[x] || []) add(s, .97);
  return out;
}
// Como sale en CAM Sports · nombre completo, para el dictado.
const COACHES = ['Flick/Hansi Flick', 'Xabi Alonso', 'Ancelotti/Carlo Ancelotti', 'Guardiola/Pep Guardiola', 'Simeone/Cholo Simeone', 'Arteta/Mikel Arteta', 'Arne Slot', 'Mourinho/José Mourinho', 'Pochettino/Mauricio Pochettino', 'Luis Enrique', 'Kompany/Vincent Kompany', 'Allegri/Massimiliano Allegri', 'Jardine/André Jardine', 'Javier Aguirre', 'Iraola/Andoni Iraola',
  'Carrick/Michael Carrick', 'Amorim/Rúben Amorim', 'Pellegrini/Manuel Pellegrini', 'Matarazzo/Pellegrino Matarazzo', 'Marcelino', 'Arbeloa/Álvaro Arbeloa', 'Scaloni/Lionel Scaloni', 'Tuchel/Thomas Tuchel', 'Nagelsmann/Julian Nagelsmann', 'De la Fuente/Luis de la Fuente', 'Valverde/Ernesto Valverde'].map(t => t.split('/'));
function book(list, coach = '') {
  const people = list.map((p, i) => ({p, i, a: aliases(p.name)}));
  const staff = [...(coach && !COACHES.some(c => flat(c[0]) === flat(coach)) ? [[coach]] : []), ...COACHES].map(([name, full], i) => ({p: {name, dt: true}, i: 900 + i, a: new Map([...aliases(name), ...aliases(full || name)])}));
  return {people, staff};
}
// El mejor nombre que empieza en la palabra i. `like(p)` desempata entre dos García.
function findName(words, i, dir, {staff = false, like = () => 0, used = new Set()} = {}) {
  let best = null;
  for (let n = 1; n <= 4 && i + n <= words.length; n++) {
    const span = words.slice(i, i + n);
    if (span.some(w => /\d/.test(w.key)) || n > 1 && (span.at(-1).cut || span.slice(0, -1).some(w => w.end))) break;
    // «cubar sí», «a de Yemi»: con una palabra suelta en la orilla, solo si suena igual.
    const loose = SKIP.has(span[0].key) || SKIP.has(span.at(-1).key); if (loose && n === 1) continue;
    const s = sound(span.map(w => w.key).join(' ')); if (s.length < 3) continue;
    const pool = [];
    for (const x of staff ? dir.staff : dir.people) {
      let v = 0; for (const [k, w] of x.a) { const e = alike(s, k); if (e >= enough(Math.max(s.length, k.length))) v = Math.max(v, e * w); }
      if (v && !(loose && v < .9)) pool.push({x, v});
    }
    if (!pool.length) continue;
    // Más palabras reconocidas valen más: «Eric García» antes que «Eric».
    const top = Math.max(...pool.map(o => o.v)), ties = pool.filter(o => o.v > top - .03).map(o => ({...o, l: like(o.x.p) + (used.has(o.x.p.name) ? -5 : 0)})).sort((a, b) => b.l - a.l || b.v - a.v || a.x.i - b.x.i);
    const score = top + (loose ? 0 : n * .06);
    if (!best || score > best.score) best = {p: ties[0].x.p, n, score, doubt: top < .86 || ties.length > 1 && ties[1].l === ties[0].l};
  }
  return best;
}

/* ---------- palabras y números ---------- */
function split(text) {
  const src = String(text || '').replace(/\s+coma(?=\s|$)/gi, ','), out = [];
  for (const m of src.matchAll(/\d+(?:[.,:\-–/]\d+)*|[\p{L}][\p{L}'’]*/gu)) {
    const gap = out.length ? src.slice(out.at(-1).to, m.index) : '';
    if (out.length && /[,.;:\n·•/]/.test(gap)) out.at(-1).end = true;
    out.push({key: flat(m[0]), raw: m[0], from: m.index, to: m.index + m[0].length, end: false});
  }
  return {src, words: out};
}
const ONES = {cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, veinte: 20, veinticinco: 25};
const TENS = {treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90};
function small(w, i) {
  const k = w[i]?.key; if (!k) return null;
  if (/^\d{1,2}$/.test(k)) return {v: Number(k), s: k, n: 1};
  if (k in TENS) { const u = w[i + 1]?.key === 'y' ? ONES[w[i + 2]?.key] : null; return u >= 1 && u <= 9 ? {v: TENS[k] + u, s: String(TENS[k] + u), n: 3} : {v: TENS[k], s: String(TENS[k]), n: 1}; }
  return k in ONES ? {v: ONES[k], s: String(ONES[k]), n: 1} : null;
}
// «8.75», «8,75», «8:45», «875», «ocho setenta y cinco», «ocho punto cinco», «ocho y medio», «diez».
function gradeAt(w, i) {
  const k = w[i]?.key; if (!k) return null;
  const ok = (v, n) => { const g = Number(v); return g >= 0 && g <= 10 ? {grade: Partido.gradeText(v), n} : null; };
  let m = k.match(/^(\d{1,2})[.,:](\d{1,2})$/); if (m) return ok(m[1] + '.' + m[2], 1);
  if (/^\d{3}$/.test(k) && k !== '100') return ok(k[0] + '.' + k.slice(1), 1);
  if (k === 'sin' && /^(nota|calificar|calificacion)$/.test(w[i + 1]?.key || '')) return {grade: '', n: 2};
  const a = small(w, i); if (!a) return null;
  if (a.v > 10) return /^\d\d$/.test(k) ? ok(k[0] + '.' + k[1], 1) : null;
  if (a.v === 10 || w[i + a.n - 1].end) return ok(a.v, a.n);
  const link = w[i + a.n]?.key, next = i + a.n + 1;
  if (link === 'y') { const h = w[next]?.key; if (/^medi[oa]$/.test(h)) return ok(a.v + .5, a.n + 2); if (h === 'cuarto') return ok(a.v + .25, a.n + 2); return ok(a.v, a.n); }
  if (/^(punto|coma|con)$/.test(link || '')) { const b = small(w, next); if (b && !(link === 'con' && (b.v === 10 || b.v === 11))) return ok(a.v + '.' + b.s, a.n + 1 + b.n); return ok(a.v, a.n); }
  const b = small(w, i + a.n); if (b && b.v > 10 && b.v % 5 === 0) return ok(a.v + '.' + b.s, a.n + b.n);
  return ok(a.v, a.n);
}
const COUNTS = /^(minutos?|min|goles?|partidos?|anos?|pases?|puntos|veces|jugadores|asistencias?|metros|remates?|balones|meses|temporadas?|millones)$/;
const mvpAt = (w, i) => w[i]?.key === 'mvp' ? 1 : /^(eme|m)$/.test(w[i]?.key || '') && /^(uve|ve|v)$/.test(w[i + 1]?.key || '') && /^(pe|p)$/.test(w[i + 2]?.key || '') ? 3 : 0;

/* ---------- la alineación dictada ---------- */
// Palabras que no son nombres en una alineación.
const SKIP = new Set(('a al con de del el la los las y e o u en un una uno unos por para que se le lo su sus es son fue era va van luego despues tambien pues bueno eh em este esta hoy ayer juega juegan jugo jugaron sale salen salio salieron arranca arrancan empieza empiezan titular titulares once inicial alineacion alinea equipo formacion sistema dibujo linea parte atras adelante medio defensa defensas ataque centro campo ' +
  'pone pongo puso ponle dale doy lleva nota notas numero izquierda derecha derecho izquierdo banda como junto lado su otro otra siguiente primero segundo tercero finalmente ultimo ultima entonces osea sea aqui ahi si no mas muy partido cancha pareja doble donde').split(' '));
const SUBS = /^(los )?(suplentes?|cambios|banca|banquillo|entraron|entro|ingresaron|de refresco|relevos)\b/;
const BOSS = /^(el )?(entrenador|director tecnico|tecnico|mister|dt|profe)\b/;
const SPOTS = [
  [/^(portero|arquero|guardameta|porteria|arco)\b/, 'POR'],
  [/^(defensa )?central(es)? derech[oa]\b/, 'DFC1'], [/^(defensa )?central(es)? izquierd[oa]\b/, 'DFC2'], [/^(defensas )?centrales\b/, 'DFC1 DFC2 DFC3', 3], [/^(defensa )?central\b/, 'DFC3 DFC1 DFC2'],
  [/^(lateral|carrilero|defensa) (por la |por )?derech[oa]\b/, 'LD MD'], [/^(lateral|carrilero|defensa) (por la |por )?izquierd[oa]\b/, 'LI MI'], [/^(laterales|carrileros)\b/, 'LD LI MD MI', 2],
  [/^(doble pivote|interiores|volantes)\b/, 'MC1 MC2', 2], [/^(interior|medio|volante|mediocentro|pivote) derecho\b/, 'MC1 MD'], [/^(interior|medio|volante|mediocentro|pivote) izquierdo\b/, 'MC2 MI'], [/^(pivote|contencion|mediocentro|medio centro)\b/, 'MCD MC1 MC2'],
  [/^(mediapunta|media punta|enganche)\b/, 'MP MC1'], [/^(extremo|banda|ala) (por la |por )?derech[oa]\b/, 'ED MD'], [/^(extremo|banda|ala) (por la |por )?izquierd[oa]\b/, 'EI MI'], [/^extremos\b/, 'ED EI MD MI', 2],
  [/^por (la )?derecha\b/, 'ED MD LD'], [/^por (la )?izquierda\b/, 'EI MI LI'],
  [/^(delanteros|puntas)\b/, 'DC1 DC2 DC', 2], [/^(delantero centro|centro delantero|centrodelantero|delantero|ariete|en punta|punta|arriba)\b/, 'DC DC1 DC2']
];
const ZONES = [[/^(defensas?|atras|zaga)\b/, 'def'], [/^(medios?|mediocampo|medio campo|centrocampistas|mediocampistas)\b/, 'med'], [/^(ataque|adelante|delantera)\b/, 'del']];
const FORMS = Object.fromEntries(Object.keys(SHAPES).map(k => [k.replace(/\D/g, ''), k]));
function formAt(w, i) {
  let digits = '', best = null;
  for (let n = 0; n < 5 && w[i + n]; n++) {
    const k = w[i + n].key, v = /^\d[\d\-–/.,:]*$/.test(k) ? k.replace(/\D/g, '') : k in ONES && ONES[k] < 10 ? String(ONES[k]) : null;
    if (v == null) break; digits += v; if (digits.length > 5) break;
    if (FORMS[digits]) best = {name: SHAPES[FORMS[digits]][0], n: n + 1};
  }
  return best;
}
function hearLineup(text, list = [], {formation = '4-3-3', coach = ''} = {}) {
  const {words} = split(text), dir = book(list, coach), items = [], used = new Set();
  let role = 'titular', i = 0, zone = '', form = '', loose = [];
  const starters = () => items.filter(x => x.name && x.role === 'titular').length, wants = [['G'], ['D'], ['D'], ['D'], ['D'], ['M'], ['M'], ['M', 'F'], ['M', 'F'], ['F', 'M'], ['F']];
  const flush = () => {
    // Lo que no está en la plantilla: se queda como se oyó, con duda (un canterano, un fichaje).
    if (!starters()) loose = loose.filter(w => !(w.key.length > 3 && CLUBS.some(c => c.find.split(' ').includes(w.key)))); // «el Barça sale con…»
    const name = loose.map(w => w.raw).join(' ').trim(); loose = [];
    if (name.length < 3 || role === 'titular' && starters() >= 11) return;
    items.push({name: name.split(' ').map(x => x.length > 2 || !PARTICLES.has(flat(x)) || name.split(' ').length < 3 ? x.charAt(0).toUpperCase() + x.slice(1) : x).join(' '), role, doubt: list.length > 0, known: false, zone});
    if (role === 'dt') role = 'suplente';
  };
  while (i < words.length) {
    const tail = words.slice(i, i + 5).map(w => w.key).join(' '), w = words[i];
    let m;
    const last = items.at(-1), afterName = last?.name && last.at === i, f = (!afterName || /\b(sistema|formacion|un)$/.test(words.slice(Math.max(0, i - 2), i).map(x => x.key).join(' '))) && formAt(words, i);
    if (f) { flush(); form = f.name; i += f.n; continue; }
    if ((m = tail.match(SUBS))) { flush(); role = 'suplente'; i += m[0].split(' ').length; continue; }
    if ((m = tail.match(BOSS))) { flush(); role = 'dt'; i += m[0].split(' ').length; continue; }
    const spot = role === 'titular' && SPOTS.map(([re, codes, many]) => ({m: tail.match(re), codes, many})).find(s => s.m);
    if (spot) { flush(); items.push({codes: spot.codes.split(' '), many: spot.many || 1, zone}); i += spot.m[0].split(' ').length; continue; }
    const g = afterName ? gradeAt(words, i) : null;
    if (g) { last.grade = g.grade; i += g.n; last.at = i; const k = mvpAt(words, i); if (k) { last.mvp = true; i += k; } continue; }
    const want = wants[starters()] || [], hit = findName(words, i, dir, {used, like: p => role === 'titular' && want.includes(p.pos) ? 2 - want.indexOf(p.pos) * .5 : 0});
    const boss = role === 'dt' || !hit && starters() >= 11 ? findName(words, i, dir, {staff: true}) : null;
    if (role === 'dt' ? boss : hit) {
      const x = role === 'dt' ? boss : hit; if (role === 'dt') loose = []; flush();
      i += x.n;
      if (!used.has(x.p.name)) { used.add(x.p.name); items.push({name: x.p.name, role, doubt: x.doubt, known: true, pos: x.p.pos, zone, at: i}); }
      if (role === 'dt') role = 'suplente';
      continue;
    }
    if (boss) { flush(); i += boss.n; items.push({name: boss.p.name, role: 'dt', doubt: false, known: true, at: i}); continue; }
    const z = ZONES.find(([re]) => re.test(tail)); if (z) zone = z[1];
    const opens = /^(de|di|da|van|von|mac)$/.test(w.key) && (!i || words[i - 1].end) && words[i + 1] && !SKIP.has(words[i + 1].key); // «…, De Ligt, …»
    if (SKIP.has(w.key) && !opens && !(loose.length && PARTICLES.has(w.key)) || /\d/.test(w.key) || w.key.length < 2) flush();
    else { loose.push(w); if (w.end || loose.length > 3) { i++; flush(); continue; } }
    if (w.end) flush();
    i++;
  }
  flush();
  // «Lateral derecho Koundé» o «Koundé de lateral derecho»: manda cómo empezó.
  const f = form || formation, slots = Partido.slotsOf(f), free = new Set(slots.map(s => s.code)), first = items.find(x => x.codes || x.name), before = Boolean(first?.codes);
  const names = items.filter(x => x.name), side = x => x.zone === 'def' ? {ED: 'LD', EI: 'LI'} : {};
  items.forEach((x, k) => {
    if (!x.codes) return;
    const near = [];
    for (let j = before ? k + 1 : k - 1; j >= 0 && j < items.length && near.length < x.many; j += before ? 1 : -1) { if (items[j].codes || items[j].role !== 'titular' || items[j].code) break; near.push(items[j]); }
    for (const n of before ? near : near.reverse()) { const c = x.codes.map(q => side(x)[q] || q).find(q => free.has(q)); if (c) { n.code = c; free.delete(c); } }
  });
  const spoken = names.filter(x => x.role === 'titular').length, exact = names.filter(x => x.role === 'titular' && x.code).length;
  names.filter(x => x.role === 'titular').slice(11).forEach(x => { x.role = 'suplente'; x.code = ''; });
  const once = names.filter(x => x.role === 'titular');
  if (free.has('POR')) { const k = once.find(x => !x.code && x.pos === 'G'); if (k) { k.code = 'POR'; free.delete('POR'); } }
  const left = slots.map(s => s.code).filter(c => free.has(c));
  once.forEach(x => { if (!x.code) x.code = left.shift() || ''; });
  return {formation: form, exact, spoken, players: names.map(({name, role: r, code, grade, mvp, doubt, known}) => ({name, role: r, code: r === 'titular' ? code || '' : '', grade: grade ?? null, mvp: Boolean(mvp), doubt: Boolean(doubt), known: Boolean(known)}))};
}

/* ---------- las notas dictadas ---------- */
const FILL = new Set('un una le doy pongo se lleva merece con nota de tiene saca es para mi yo la el su numero a al'.split(' '));
const tidy = s => { const t = s.replace(/^[\s,.;:\-–—]+|[\s,;:\-–—]+$/g, '').replace(/\s+/g, ' ').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; };
// «Joan García ocho setenta y cinco empezó irregular…»: nombre + número abre jugador; lo
// demás es su texto. Solo números («8.75, 9.15, 9.20…») van en el orden de la cancha.
function hearNotes(text, list = [], once = [], {coach = ''} = {}) {
  const {src, words} = split(text), dir = book(list, coach), used = new Set(), heads = [], names = new Set(once.map(p => p.name));
  const like = p => names.has(p.name) ? 2 : 0;
  let i = 0;
  while (i < words.length) {
    const tail = words.slice(i, i + 3).map(w => w.key).join(' '), boss = tail.match(BOSS), at = i + (boss ? boss[0].split(' ').length : 0);
    let hit = boss ? null : findName(words, at, dir, {used, like});
    if (!hit || boss) hit = findName(words, at, dir, {staff: true}) || (boss && words[at] ? {p: {name: words[at].raw.charAt(0).toUpperCase() + words[at].raw.slice(1), dt: true}, n: 1, doubt: true} : null);
    if (hit && !used.has(hit.p.name)) {
      let j = at + hit.n, g = null;
      for (let k = 0; k <= 3 && j < words.length; k++, j++) { g = gradeAt(words, j); if (g && !(FILL.has(words[j].key) && g.n === 1) && !COUNTS.test(words[j + g.n]?.key || '')) break; g = null; if (!FILL.has(words[j].key)) break; }
      if (g) {
        used.add(hit.p.name); j += g.n;
        const v = mvpAt(words, j); j += v;
        heads.push({name: hit.p.name, dt: Boolean(hit.p.dt), grade: g.grade, mvp: v > 0, doubt: hit.doubt, start: words[i].from, body: words[j - 1].to});
        i = j; continue;
      }
    }
    i++;
  }
  if (heads.length) return {players: heads.map((x, k) => ({name: x.name, dt: x.dt, grade: x.grade, mvp: x.mvp, doubt: x.doubt, texto: tidy(src.slice(x.body, heads[k + 1]?.start ?? src.length).replace(/\b(suplentes|los suplentes|el entrenador|entrenador)[\s:.,]*$/i, ''))})), numbers: []};
  const numbers = [];
  for (let k = 0; k < words.length;) { const g = gradeAt(words, k); if (g && !(/^una?$/.test(words[k].key))) { numbers.push(g.grade); k += g.n; } else k++; }
  return {players: [], numbers};
}

/* ---------- ponerlo en el borrador ---------- */
const person = (name, role, slot = '') => ({name, role, slot, grade: '', texto: '', code: '', mvp: false, frase: null, auto: true});
const order = d => { const at = p => Partido.slotsOf(d.formation).findIndex(s => s.code === p.slot), r = {titular: 0, suplente: 1, dt: 2}; return d.players.map((p, i) => ({p, i})).sort((a, b) => r[a.p.role] - r[b.p.role] || (a.p.role === 'titular' ? at(a.p) - at(b.p) : a.i - b.i)).map(x => x.p); };
function setNote(d, p, x) {
  if (x.doubt) p.doubt = true;
  if (x.grade != null) p.grade = x.grade;
  if (x.texto) { p.texto = x.texto; p.auto = true; p.frase = null; }
  if (x.mvp) d.players.forEach(q => { q.mvp = q === p; });
}
function useSide(d, side) {
  if (!side) return;
  d.squad = mergeSquad(side.squad, d.squad || []);
  const boss = d.players.find(p => p.role === 'dt');
  if (!side.starters.length) { d.players = boss ? [boss] : []; return; }
  d.formation = side.formation;
  d.players = [...side.starters.map(p => person(p.name, 'titular', p.slot)), ...side.subs.map(n => person(n, 'suplente')), ...(boss ? [boss] : [])];
}
function applyLineup(d, out) {
  const before = new Map(d.players.map(p => [p.name, p])), said = out.players.filter(x => x.role === 'titular'), full = d.players.filter(p => p.role === 'titular').length === 11;
  const take = (x, role, slot) => { const p = before.get(x.name) || person(x.name, role, slot); p.role = role; p.slot = slot; setNote(d, p, x); return p; };
  if (full && said.length && said.length < 8 && !out.formation) {
    // Una corrección: «lateral derecho Cancelo». El que estaba sale, salvo que se cambien.
    for (const x of said) {
      const p = before.get(x.name), old = d.players.find(q => q.role === 'titular' && q.slot === x.code);
      if (!x.code || old === p && p) { if (p) setNote(d, p, x); continue; }
      if (p?.role === 'titular') { old.slot = p.slot; p.slot = x.code; setNote(d, p, x); continue; }
      const n = take(x, 'titular', x.code); d.players = d.players.filter(q => q !== old && q !== n).concat(n);
    }
  } else if (said.length) {
    if (out.formation) d.formation = out.formation;
    const once = said.map(x => take(x, 'titular', x.code)), names = new Set(said.map(x => x.name));
    d.players = [...once, ...d.players.filter(p => p.role !== 'titular' && !names.has(p.name))];
  } else if (out.formation) { d.formation = out.formation; Partido.place(d.players, d.formation); }
  for (const x of out.players.filter(q => q.role !== 'titular')) {
    if (x.role === 'dt') d.players = d.players.filter(p => p.role !== 'dt' || p.name === x.name);
    const p = take(x, x.role, ''); if (!d.players.includes(p)) d.players.push(p);
  }
  return d;
}
function applyNotes(d, out) {
  if (out.numbers.length) { order(d).slice(0, out.numbers.length).forEach((p, i) => { p.grade = out.numbers[i]; }); return Math.min(out.numbers.length, d.players.length); }
  for (const x of out.players) {
    let p = d.players.find(q => q.name === x.name) || (x.dt ? d.players.find(q => q.role === 'dt') : null);
    if (!p) { p = person(x.name, x.dt ? 'dt' : 'suplente'); d.players.push(p); }
    setNote(d, p, x);
  }
  return out.players.length;
}
// Las notas escritas (Partido.parse). Con el once puesto, cada una va a su jugador; si casi
// ninguna coincide (otro partido, sin once), mandan las pegadas.
function applyPaste(d, read) {
  const list = mergeSquad(d.players.filter(p => p.role !== 'dt').map(p => ({name: p.name, num: '', pos: ''})), d.squad || []), dir = book(list, d.players.find(p => p.role === 'dt')?.name), used = new Set(), here = new Set(d.players.map(p => p.name));
  const who = read.players.map(x => {
    const w = split(x.name).words.map(o => ({...o, end: false})), hit = x.role === 'dt' ? null : findName(w, 0, dir, {used, like: p => here.has(p.name) ? 2 : 0});
    if (!hit || hit.n < w.length && w.length < 3) return null;
    used.add(hit.p.name); return hit.p.name;
  });
  const field = read.players.filter(x => x.role !== 'dt').length, known = who.filter(n => n && here.has(n)).length, full = d.players.filter(p => p.role === 'titular').length === 11;
  if (read.intro) d.intro = read.intro;
  if (full && known >= field * .6) {
    read.players.forEach((x, i) => {
      let p = d.players.find(q => q.name === who[i]) || (x.role === 'dt' ? d.players.find(q => q.role === 'dt') : null);
      if (!p) { p = person(who[i] || x.name, x.role === 'dt' ? 'dt' : 'suplente'); d.players.push(p); }
      if (x.role === 'dt') p.name = x.name;
      setNote(d, p, x);
    });
    return read.players.length;
  }
  d.players = read.players.map((x, i) => ({...person(who[i] || x.name, x.role), code: x.code, grade: x.grade, texto: x.texto, mvp: x.mvp}));
  Partido.place(d.players, d.formation);
  return read.players.length;
}
// «875» → 8.75 y «85» → 8.5, para no buscar el punto en el teclado.
function typed(v) {
  const t = String(v || '').replace(',', '.').replace(/[^\d.]/g, '');
  if (/^100?$/.test(t)) return '10';
  if (/^\d{2,3}$/.test(t)) return Partido.gradeText(t[0] + '.' + t.slice(1));
  return Partido.gradeOf(t) == null ? '' : Partido.gradeText(t);
}

// Cuántos nombres de la plantilla hay en una frase: elige entre lo que propone el micrófono.
function countNames(text, dir) { const {words} = split(text); let n = 0; for (let i = 0; i < words.length;) { const hit = findName(words, i, dir); if (hit) { n += hit.score; i += hit.n; } else i++; } return n; }

window.CamRedaccionOnce = Object.freeze({nflGame, nflSquad, readNflGame, readNflSquad, countNames, book, club, clubs, matches, lineup, squad, readMatch, readSummary, arrange, mergeSquad, hearLineup, hearNotes, gradeAt: t => gradeAt(split(t).words, 0)?.grade ?? null, findName: (t, l) => findName(split(t).words, 0, book(l))?.p.name || '', applyLineup, applyNotes, applyPaste, useSide, order, person, typed});
})();
