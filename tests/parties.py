"""Parties: grupos privados con su propia clasificación (Quiniela, Picks o Takes).

Página completa en Chromium con tests/full-page.py y el Supabase falso de
tests/fake-supabase.js (sin red: nada llega a *.supabase.co). Las funciones
cam_party_* se imitan aquí con las mismas reglas que la base de datos; las
reglas reales (solo cuenta lo publicado tras entrar, RLS, límites…) se prueban
en SQL con tests/parties-sql.sh.

Cubre, a 390 y 1366 px, de día y de noche, sin errores de consola ni textos
cortados:
  · crear un party desde la pestaña «Mi Party» del perfil (y ver su código);
  · parties de Quiniela: crear, invitar (la invitación dice «Quiniela · NFL»),
    unirse, clasificación Esta semana · Este mes · Total en una llamada y una
    actividad que nunca enseña una elección antes del inicio del partido;
  · invitar y unirse por enlace (?party=CÓDIGO) con sesión y sin sesión
    (inicia sesión y vuelve sola a la invitación);
  · la clasificación solo cuenta lo publicado tras unirse; Este mes / Total;
  · la actividad, sus filtros (estado y miembro), «Ver más» y abrir un Pick/Take;
  · la pestaña «Mi Party» propia y la pública, incluido ocultar un party del perfil;
  · las opciones del creador: renombrar, cambiar código, expulsar y borrar;
    y salir del party como miembro;
  · la moderación: un administrador ve todos los parties y borra uno ajeno.

Uso: python3 -B tests/parties.py [--shots DIR] [--only 390-light]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

USERS = {
    'ana': 'a0000000-0000-4000-8000-000000000001',
    'beto': 'a0000000-0000-4000-8000-000000000002',
    'carla': 'a0000000-0000-4000-8000-000000000003',
    'dani': 'a0000000-0000-4000-8000-000000000004',
}

# Modelo en memoria de cam_parties / cam_party_members y de los Picks/Takes.
MODEL = r"""
(() => {
const F = window.__fake;
F.rpc = F.rpc || {}; F.tables = F.tables || {}; F.calls = F.calls || [];
const U = %(users)s;
const NAMES = {ana:'ana', beto:'beto_crack', carla:'carla', dani:'dani_el_del_parlay_de_los_domingos'};
const byId = Object.fromEntries(Object.entries(U).map(([k, id]) => [id, k]));
const day = 864e5, now = Date.now();
const D = d => new Date(now - d * day).toISOString();
const asUser = k => ({id: U[k], email: k + '@x.test', is_anonymous: false, user_metadata: {username: NAMES[k]}});
F.asUser = asUser; F.U = U;
F.user = F.start ? asUser(F.start) : null;
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
F.parties = [
  {id: 'f1000000-0000-4000-8000-000000000001', name: 'Los del barrio ⚽', kind: 'picks', sport: 'football', code: 'K7M2QX', owner_id: U.ana,
   members: [{user_id: U.ana, joined_at: D(40), show: true}, {user_id: U.dani, joined_at: D(30), show: true}, {user_id: U.beto, joined_at: D(10), show: true}]},
  {id: 'f2000000-0000-4000-8000-000000000002', name: 'Takes de la oficina', kind: 'takes', sport: 'all', code: 'T4KESZ', owner_id: U.beto,
   members: [{user_id: U.beto, joined_at: D(20), show: true}, {user_id: U.ana, joined_at: D(15), show: true}]},
  {id: 'f5000000-0000-4000-8000-000000000005', name: 'Los Compas 🏈', kind: 'quiniela', sport: 'nfl', code: 'QNP234', owner_id: U.ana,
   members: [{user_id: U.ana, joined_at: D(30), show: true}, {user_id: U.beto, joined_at: D(3), show: true}]}
];
const leg = (event, selection, sport = 'Fútbol') => [{event, selection, sport}];
F.items = [
  {type: 'pick', id: 'c1000000-0000-4000-8000-000000000001', user: 'beto', title: 'Clásico sin goles', legs: leg('Barcelona vs Real Madrid', 'Menos de 0.5 goles'), american_odds: 300, state: 'won', points: 3, created_at: D(15), month: true},
  {type: 'pick', id: 'c1000000-0000-4000-8000-000000000002', user: 'beto', title: 'Barça gana en Montjuïc', legs: leg('Barcelona vs Sevilla', 'Barcelona gana'), american_odds: 240, state: 'won', points: 2.4, created_at: D(5), month: true},
  {type: 'pick', id: 'c1000000-0000-4000-8000-000000000003', user: 'beto', title: 'Over 2.5 en Anfield', legs: leg('Liverpool vs Arsenal', 'Más de 2.5 goles'), american_odds: 150, state: 'pending', created_at: D(2)},
  {type: 'pick', id: 'c1000000-0000-4000-8000-000000000004', user: 'ana', title: 'PSG gana y ambos anotan', legs: leg('PSG vs Barcelona', 'PSG · Ambos anotan'), american_odds: 240, state: 'won', points: 2.4, created_at: D(20), month: true},
  {type: 'pick', id: 'c1000000-0000-4000-8000-000000000005', user: 'ana', title: 'Empate en el derbi', legs: leg('Atlético vs Real Madrid', 'Empate'), american_odds: 190, state: 'lost', points: -1.9, created_at: D(8), month: true},
  {type: 'pick', id: 'c1000000-0000-4000-8000-000000000006', user: 'ana', title: 'Toluca gana el Apertura', legs: leg('Toluca vs Cruz Azul', 'Toluca'), american_odds: 300, state: 'won', points: 3, created_at: D(35), month: false},
  {type: 'pick', id: 'c1000000-0000-4000-8000-000000000007', user: 'ana', title: 'Chiefs cubren el spread', legs: leg('Chiefs vs Bills', 'Chiefs -3.5', 'NFL'), american_odds: 110, state: 'won', points: 1.1, created_at: D(6), month: true},
  {type: 'take', id: 'd1000000-0000-4000-8000-000000000001', user: 'beto', title: 'El Madrid gana la Champions', body: 'Con Mbappé en este nivel no hay rival en Europa. Lo digo desde octubre.', sport: 'champions', competition: 'Champions League', state: 'won', points: 13, created_at: D(10), month: true},
  {type: 'take', id: 'd1000000-0000-4000-8000-000000000002', user: 'ana', title: 'Mbappé será Pichichi', body: 'Más de 30 goles en LaLiga, y sin penaltis de por medio.', sport: 'laliga', competition: 'LaLiga', state: 'pending', created_at: D(12)},
  {type: 'champion', id: 'e1000000-0000-4000-8000-000000000001', user: 'ana', title: 'Campeón · Arsenal', body: '¿Quién será campeón de la Premier 2026/27?', competition: 'premier', state: 'pending', points: 9, created_at: D(14)},
  {type: 'take', id: 'd1000000-0000-4000-8000-000000000003', user: 'ana', title: 'Lamine gana el Balón de Oro', body: 'Publicado antes de entrar al party: no cuenta aquí.', sport: 'general', state: 'won', points: 20, created_at: D(18), month: true}
];
// Quiniela NFL (created_at = inicio del partido). El de dentro de 2 días nunca
// se ve en la actividad: la elección de cada uno es privada hasta el inicio.
const q = (id, user, home, away, pick, state, points, days, extra) => Object.assign({type: 'quiniela', id, user, sport: 'nfl', competition: 'nfl',
  home_name: home, away_name: away, pick_label: pick, state, points, created_at: D(days), kickoff: D(days)}, extra || {});
F.items.push(
  q('900000001', 'ana', 'Bills', 'Chiefs', 'Bills', 'won', 4, 9, {home_score: 27, away_score: 20, month: false}),
  q('900000001', 'beto', 'Bills', 'Chiefs', 'Chiefs', 'lost', 0, 9, {home_score: 27, away_score: 20, month: false}),
  q('900000002', 'ana', '49ers', 'Cowboys', 'Cowboys', 'won', 6, 2, {home_score: 17, away_score: 24, month: true, week: true}),
  q('900000002', 'beto', '49ers', 'Cowboys', '49ers', 'lost', 0, 2, {home_score: 17, away_score: 24, month: true, week: true}),
  q('900000003', 'ana', 'Chiefs', 'Bills', 'Chiefs', 'pending', 4, 0.04, {week: true}),
  q('900000003', 'beto', 'Chiefs', 'Bills', 'Bills', 'pending', 5, 0.04, {week: true}),
  q('900000004', 'beto', 'Cowboys', '49ers', 'Cowboys', 'pending', 5, -2, {week: true}));
// Dani: 22 Picks pendientes publicados tras entrar, para probar «Ver más».
for (let i = 1; i <= 22; i++) F.items.push({type: 'pick', id: 'c2000000-0000-4000-8000-' + String(i).padStart(12, '0'), user: 'dani', title: 'Parlay del domingo ' + i, legs: [...leg('Real Sociedad vs Betis', 'Ambos anotan'), ...leg('Valencia vs Getafe', 'Valencia gana')], american_odds: 450 + i, state: 'pending', created_at: D(28 - i)});
F.codes = ['NEWPTY', 'CHG234', 'XYZ789'];
F.events = [];

const me = () => F.user?.id || null;
const need = () => { if (!me()) throw Error('Inicia sesión para usar los parties.'); return me(); };
const party = id => F.parties.find(p => p.id === id);
const member = (p, u) => p?.members.find(m => m.user_id === u);
const ok = data => ({data, error: null});
const isAdmin = () => Boolean(F.admin) && me() === U.ana;
const sportOf = it => it.type === 'quiniela' ? it.sport : it.type === 'pick' ? (it.legs.every(l => l.sport === 'NFL') ? 'nfl' : it.legs.every(l => l.sport === 'Fútbol') ? 'football' : 'other')
  : it.sport === 'nfl' ? 'nfl' : ['football', 'laliga', 'premier', 'ligamx', 'champions'].includes(it.sport || it.competition) ? 'football' : 'other';
function counted(p, m, it) {
  const kindOk = p.kind === 'picks' ? it.type === 'pick' : p.kind === 'quiniela' ? it.type === 'quiniela' : it.type === 'take' || it.type === 'champion';
  return kindOk && U[it.user] === m.user_id && it.created_at >= m.joined_at && (p.sport === 'all' || sportOf(it) === p.sport);
}
function standings(p, period) {
  const rows = p.members.map(m => {
    const done = F.items.filter(it => counted(p, m, it) && ['won', 'lost', 'void'].includes(it.state) && (period === 'all' || (period === 'week' ? it.week : it.month)));
    return {user_id: m.user_id, username: NAMES[byId[m.user_id]] || 'Aficionado', joined_at: m.joined_at,
      points: Math.round(done.reduce((s, it) => s + (Number(it.points) || 0), 0) * 100) / 100,
      correct: done.filter(it => it.state === 'won').length, attempts: done.length,
      is_owner: m.user_id === p.owner_id, is_me: m.user_id === me()};
  });
  rows.sort((a, b) => b.points - a.points || b.correct - a.correct || a.joined_at.localeCompare(b.joined_at));
  rows.forEach((r, i) => r.position = i + 1);
  return rows;
}
const header = p => ({id: p.id, name: p.name, kind: p.kind, sport: p.sport, code: p.code, owner_id: p.owner_id,
  member_count: p.members.length, max_members: 50, is_owner: p.owner_id === me(), is_member: Boolean(member(p, me())),
  is_admin: isAdmin(), takes_count: member(p, me()) ? F.gt.filter(t => t.party_id === p.id).length : null, show_on_profile: member(p, me())?.show ?? null, created_at: D(40)});
const summary = (p, u) => { const r = standings(p, 'all').find(x => x.user_id === u); const w = p.kind === 'quiniela' ? standings(p, 'week').find(x => x.user_id === u) : null;
  return {position: r?.position || null, week_position: w?.position || null, member_count: p.members.length, points: r?.points || 0}; };
function drop(p, u) {
  p.members = p.members.filter(m => m.user_id !== u);
  if (!p.members.length) F.parties = F.parties.filter(x => x !== p);
  else if (p.owner_id === u) p.owner_id = [...p.members].sort((a, b) => a.joined_at.localeCompare(b.joined_at))[0].user_id;
}
const findCode = c => F.parties.find(p => p.code === String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
Object.assign(F.rpc, {
  cam_party_mine: () => ok(me() ? F.parties.filter(p => member(p, me())).map(p => ({id: p.id, name: p.name, kind: p.kind, sport: p.sport, code: p.code,
    is_owner: p.owner_id === me(), show_on_profile: member(p, me()).show, joined_at: member(p, me()).joined_at, ...summary(p, me())})) : []),
  cam_party_public_list: ({p_user}) => ok(F.parties.filter(p => member(p, p_user)?.show).map(p => ({id: member(p, me()) ? p.id : null,
    name: p.name, kind: p.kind, sport: p.sport, ...summary(p, p_user)}))),
  cam_party_preview: ({p_code}) => { const p = findCode(p_code); if (!p) return ok({status: 'not_found'});
    return ok({status: 'ok', name: p.name, kind: p.kind, sport: p.sport, member_count: p.members.length, max_members: 50,
      is_full: p.members.length >= 50, is_member: Boolean(member(p, me())), id: member(p, me()) ? p.id : null}); },
  cam_party_join: ({p_code}) => { const u = need(); const p = findCode(p_code); if (!p) throw Error('Ese código no es válido o el party ya no existe.');
    if (member(p, u)) return ok({id: p.id, already: true});
    p.members.push({user_id: u, joined_at: new Date().toISOString(), show: true}); F.events.push('join:' + byId[u]); return ok({id: p.id, already: false}); },
  cam_party_create: ({p_name, p_kind, p_sport}) => { const u = need(); const p = {id: 'f9000000-0000-4000-8000-00000000000' + (F.parties.length + 1), name: p_name, kind: p_kind, sport: p_sport || 'all',
    code: F.codes.shift(), owner_id: u, members: [{user_id: u, joined_at: new Date().toISOString(), show: true}]}; F.parties.push(p); return ok({id: p.id, code: p.code}); },
  cam_party_ranking: ({p_party}) => { const p = party(p_party); if (!p || !(member(p, me()) || isAdmin())) throw Error('Solo los miembros pueden ver este party.');
    const out = {party: header(p), month: standings(p, 'month'), total: standings(p, 'all')};
    if (p.kind === 'quiniela') out.week = standings(p, 'week');
    return ok(out); },
  cam_party_activity: ({p_party, p_filter = 'all', p_member, p_before, p_before_key, p_limit = 20}) => {
    const p = party(p_party); if (!p || !(member(p, me()) || isAdmin())) throw Error('Solo los miembros pueden ver este party.');
    let rows = F.items.filter(it => p.members.some(m => counted(p, m, it)))
      .filter(it => it.type !== 'quiniela' || it.kickoff <= new Date().toISOString())
      .filter(it => !p_member || U[it.user] === p_member)
      .filter(it => p_filter === 'all' || (p_filter === 'resolved') === (it.state !== 'pending'))
      .map(it => ({...it, key: it.type === 'quiniela' ? 'nfl:' + it.id + ':' + U[it.user] : it.id, user_id: U[it.user], username: NAMES[it.user], legs_count: it.legs?.length || 0,
        upvotes: 3, downvotes: 1, my_vote: null, moderation_status: 'approved', points: it.state === 'pending' && (it.type === 'pick' || it.type === 'take') ? null : it.points}))
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.key.localeCompare(a.key));
    if (p_before) rows = rows.filter(r => r.created_at < p_before || (r.created_at === p_before && r.key < p_before_key));
    return ok({items: rows.slice(0, p_limit), more: rows.length > p_limit}); },
  cam_party_set_visibility: ({p_party, p_show}) => { member(party(p_party), need()).show = p_show; return ok({show_on_profile: p_show}); },
  cam_party_rename: ({p_party, p_name}) => { const p = party(p_party); if (p.owner_id !== need()) throw Error('Solo quien administra el party puede hacer esto.'); p.name = p_name; return ok({name: p_name}); },
  cam_party_new_code: ({p_party}) => { const p = party(p_party); if (p.owner_id !== need()) throw Error('Solo quien administra el party puede hacer esto.'); p.code = F.codes.shift(); return ok({code: p.code}); },
  cam_party_kick: ({p_party, p_user}) => { const p = party(p_party); if (p.owner_id !== need()) throw Error('Solo quien administra el party puede hacer esto.'); drop(p, p_user); return ok({kicked: true}); },
  cam_party_leave: ({p_party}) => { const p = party(p_party); drop(p, need()); return ok({left: true, deleted: !party(p_party)}); },
  cam_party_delete: ({p_party}) => { const p = party(p_party); if (p.owner_id !== need() && !isAdmin()) throw Error('Solo quien administra el party puede borrarlo.');
    F.parties = F.parties.filter(x => x !== p); return ok({deleted: true}); },
  // Pestaña «Mi Party» del perfil: el propio ve todos; los demás, los visibles.
  cam_profile_party: ({p_user}) => { const own = p_user === me();
    const list = F.parties.filter(p => member(p, p_user) && (own || member(p, p_user).show))
      .sort((a, b) => (b.kind === 'quiniela') - (a.kind === 'quiniela'))
      .map(p => ({id: own || member(p, me()) ? p.id : null, name: p.name, kind: p.kind, sport: p.sport, ...summary(p, p_user),
        show_on_profile: own ? member(p, p_user).show : null, is_owner: own ? p.owner_id === p_user : null}));
    return ok({own, parties: list, quiniela: {nfl: p_user === U.ana ? {position: 1, of: 2, points: 10, hits: 2, resolved: 2} : null, football: null},
      recent: p_user === U.ana ? [{sport: 'nfl', home_name: '49ers', away_name: 'Cowboys', pick_label: 'Cowboys', state: 'won', points: 6, kickoff: D(2)}] : [],
      last_sport: own ? 'nfl' : null}); },
  cam_party_admin_list: () => ok(F.parties.map(p => ({id: p.id, name: p.name, kind: p.kind, sport: p.sport, member_count: p.members.length, owner_name: NAMES[byId[p.owner_id]], created_at: D(40)})))
});
// Takes de grupo (cam_party_takes…): solo miembros; mismas reglas que tests/party-takes.sql.
const H = h => new Date(now - h * 36e5).toISOString();
let gtSeq = 0; const gtId = (k, n) => k + '000000-0000-4000-8000-' + String(n ?? ++gtSeq + 500).padStart(12, '0');
const gtake = (n, p, user, title, body, hours, votes, replies) => ({id: gtId('aa', n), party_id: F.parties[p].id, user, title, body, created_at: H(hours), votes: votes || {}, replies: (replies || []).map(([u, text, h], i) => ({id: gtId('bb', n * 100 + i), user: u, body: text, created_at: H(h)}))});
F.gt = [
  gtake(1, 1, 'beto', 'Buffalo ganará el Super Bowl', 'Allen está jugando mejor que nunca y la defensa ya no regala yardas en el último cuarto. El único que los puede parar es Baltimore, y lo juegan en casa.', 3, {ana: -1}, [['ana', 'Ni de broma. Con esa línea ofensiva no pasan de enero 😂', 2], ['beto', 'Eso dijiste el año pasado y mira.', 1.5], ['ana', 'El año pasado perdieron en la final de conferencia, te recuerdo.', 0.2]]),
  gtake(2, 1, 'ana', 'Messi es mejor que Maradona y no hay debate', '', 26, {beto: -1}, []),
  gtake(3, 2, 'ana', 'Los Chiefs se quedarán fuera de los playoffs', 'Pierden los dos que quedan.', 5, {beto: 1}, [['beto', 'Firmo.', 1]])
];
const gtOf = id => F.gt.find(t => t.id === id);
const gtMay = p => { if (!member(party(p), me())) throw Object.assign(Error('Solo los miembros pueden ver los Takes de este grupo.'), {code: '42501'}); };
const gtSee = id => { const t = gtOf(id); if (!t || !member(party(t.party_id), me())) throw Object.assign(Error('Este Take ya no está disponible.'), {code: '42501'}); return t; };
const gtJson = t => { const v = Object.values(t.votes), last = t.replies[t.replies.length - 1]; return {id: t.id, party_id: t.party_id, user_id: U[t.user], username: NAMES[t.user], title: t.title, body: t.body, created_at: t.created_at,
  up: v.filter(x => x === 1).length, down: v.filter(x => x === -1).length, my_vote: t.votes[byId[me()]] || 0, replies: t.replies.length, last_reply: last ? {user_id: U[last.user], username: NAMES[last.user], body: last.body.slice(0, 200), created_at: last.created_at} : null,
  is_mine: U[t.user] === me(), can_remove: U[t.user] === me() || party(t.party_id).owner_id === me()}; };
Object.assign(F.rpc, {
  cam_party_takes: ({p_party, p_before, p_before_id, p_limit = 12}) => { gtMay(p_party);
    let rows = F.gt.filter(t => t.party_id === p_party).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    if (p_before) rows = rows.filter(t => t.created_at < p_before || (t.created_at === p_before && t.id < p_before_id));
    return ok({items: rows.slice(0, p_limit).map(gtJson), more: rows.length > p_limit}); },
  cam_party_take: ({p_take}) => { const t = gtSee(p_take), p = party(t.party_id); return ok({party: {id: p.id, name: p.name, kind: p.kind}, take: gtJson(t),
    replies: t.replies.map(r => ({id: r.id, user_id: U[r.user], username: NAMES[r.user], body: r.body, created_at: r.created_at, is_mine: U[r.user] === me(), side: t.votes[r.user] || null, can_remove: U[r.user] === me() || p.owner_id === me()}))}); },
  cam_party_take_post: ({p_party, p_title, p_body}) => { need(); gtMay(p_party); if (F.gtFail) throw Error(F.gtFail); const t = {id: gtId('aa'), party_id: p_party, user: byId[me()], title: p_title.replace(/\s+/g, ' ').trim(), body: (p_body || '').trim(), created_at: new Date().toISOString(), votes: {}, replies: []}; F.gt.push(t); return ok(gtJson(t)); },
  cam_party_take_vote: ({p_take, p_value}) => { need(); const t = gtSee(p_take), k = byId[me()]; if (t.user === k) throw Error('Es tu Take: votan los demás.'); if (t.votes[k] === p_value) delete t.votes[k]; else t.votes[k] = p_value; return ok(gtJson(t)); },
  cam_party_take_reply: ({p_take, p_body}) => { need(); const t = gtSee(p_take); if (F.gtFail) throw Error(F.gtFail); const r = {id: gtId('bb'), user: byId[me()], body: p_body, created_at: new Date().toISOString()}; t.replies.push(r); return ok(r.id); },
  cam_party_take_remove: ({p_take}) => { const t = gtSee(p_take); if (!gtJson(t).can_remove) throw Error('No puedes'); F.gt = F.gt.filter(x => x !== t); return ok({removed: true}); },
  cam_party_take_reply_remove: ({p_reply}) => { for (const t of F.gt) t.replies = t.replies.filter(r => r.id !== p_reply); return ok({removed: true}); }
});
// Datos que usan las vistas existentes al abrir un Pick o un perfil.
F.tables.ae_pick_feed = F.items.filter(it => it.type === 'pick').map(it => ({id: it.id, user_id: U[it.user], author: NAMES[it.user], title: it.title,
  explanation: '', legs: it.legs, american_odds: it.american_odds, created_at: it.created_at, hidden: false, moderation_status: 'approved',
  outcome: it.state, result_points: it.points || 0, upvotes: 0, downvotes: 0, score: 0, my_vote: 0, comments_count: 0}));
F.rpc.ae_my_free_takes = () => ok([]);
F.rpc.ae_public_take_profile = ({p_author_id}) => ok(F.items.filter(it => it.type === 'take' && U[it.user] === p_author_id).map(it => ({id: it.id, author_id: U[it.user], author: NAMES[it.user], sport: it.sport, title: it.title, body: it.body, created_at: it.created_at, upvotes: 0, downvotes: 0, my_vote: null})));
F.rpc.ae_take_prestige = () => ok([]);
F.rpc.ae_take_legendary = () => ok([]);
F.rpc.ae_user_champion_picks = () => ok([]);
F.rpc.ae_my_profile_unpopular_take = () => ok(null);
F.rpc.cam_profile_overview = ({p_user}) => ok({user_id: p_user, username: NAMES[byId[p_user]] || 'Aficionado', joined_month: '2026-10',
  takes: {count: 0, up: 0, down: 0, top: null}, picks: {count: 0, won: 0, lost: 0, top: null}, quiniela: {nfl: null, football: null, parties: []}});
})();
""" % {'users': json.dumps(USERS)}


# Detector de textos cortados: cajas con overflow que cortan un texto (salvo
# los «…» y los resúmenes de 2 líneas, que recortan a propósito) y elementos
# que se salen de la pantalla.
CLIPPED = r"""(selector) => {
  const out = [];
  for (const root of document.querySelectorAll(selector)) {
    if (!root.getClientRects().length) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => n.textContent.trim() ? 1 : 2});
    while (walker.nextNode()) {
      const t = walker.currentNode, host = t.parentElement;
      if (!host || !host.getClientRects().length || getComputedStyle(host).visibility === 'hidden') continue;
      if (host.closest('option, select')) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      const rects = [...range.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5);
      let visibleBox = null;  // caja que recorta el texto («…»): lo que se ve es eso
      for (let a = host; a; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.overflowY === 'auto' || s.overflowY === 'scroll' || a.tagName === 'DIALOG') break;
        if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
          const b = a.getBoundingClientRect();
          const l = b.left + a.clientLeft, top = b.top + a.clientTop, r = l + a.clientWidth, bot = top + a.clientHeight;
          const intended = s.textOverflow === 'ellipsis' || (s.webkitLineClamp && s.webkitLineClamp !== 'none');
          if (!visibleBox) visibleBox = {left: l, right: r};
          for (const q of rects) {
            const vertical = q.top < top - 0.75 || q.bottom > bot + 0.75;
            const horizontal = q.left < l - 0.75 || q.right > r + 0.75;
            if ((vertical || horizontal) && !intended) out.push((a.className || a.tagName) + ' corta «' + t.textContent.trim().slice(0, 40) + '»');
            if (intended && vertical && rects.indexOf(q) === 0) out.push((a.className || a.tagName) + ' corta la primera línea de «' + t.textContent.trim().slice(0, 40) + '»');
          }
        }
        if (a === root) break;
      }
      for (const q of rects) {
        const left = visibleBox ? Math.max(q.left, visibleBox.left) : q.left;
        const right = visibleBox ? Math.min(q.right, visibleBox.right) : q.right;
        if (right > innerWidth + 1 || left < -1) out.push('fuera de la pantalla: «' + t.textContent.trim().slice(0, 40) + '»');
      }
    }
  }
  return [...new Set(out)];
}"""
SELECTOR = '#camParty, #camProfileParties, .cam-party-entry-row'


def check_clean(page, where):
    bad = page.evaluate(CLIPPED, SELECTOR)
    assert not bad, (where, bad)
    assert not page.errors, (where, page.errors)


def shot(page, name):
    if SHOTS:
        page.screenshot(path=str(SHOTS / f'{name}.png'))


def calls(page, name):
    return page.evaluate(f"window.__fake.calls.filter(c => c.rpc === {name!r})")


def open_page(fake, dark, width, url=''):
    height = 844 if width < 700 else 900
    ctx = fp.full_page(fake_js='window.__fake=window.__fake||{};' + fake + MODEL, dark=dark, width=width, height=height)
    page = ctx.__enter__()
    page._ctx = ctx
    if url:
        page.evaluate(f"history.replaceState(null, '', {url!r})")
    return page


def close(page):
    page._ctx.__exit__(None, None, None)


def goto(page, query):
    """Recarga la página con unos parámetros (como abrir un enlace)."""
    base = page.url.split('?')[0]
    page.goto(base + query, wait_until='load')
    page.wait_for_timeout(1500)


def visible(page, sel):
    return page.locator(sel).first.is_visible()


def scenario_create_and_ranking(dark, width, tag):
    page = open_page("window.__fake.start='ana';", dark, width)
    try:
        # Perfil propio · pestaña «Mi Party»: parties de quiniela arriba y, al
        # final, los de Picks y Takes («Otros parties»). Takes y Picks ya no los llevan.
        page.evaluate("window.openAeProfile()")
        page.wait_for_selector('#camProfileOverview .cam-fj-modes', timeout=8000)
        assert 'GRUPO' in page.inner_text('#aeProfileTabs').upper()  # pestaña renombrada el 11 nov
        page.click('#aeProfileTabTakes')
        page.wait_for_timeout(300)
        assert not visible(page, '#camProfileParties'), 'Takes sin bloque de grupos'
        page.click('#aeProfileTabParty')
        page.wait_for_selector('#camProfileParties [data-group] .cam-rg-task', timeout=8000)
        txt = page.inner_text('#camProfileParties')
        assert txt.startswith('Tus grupos') and 'Los Compas 🏈' in txt and 'Vas primero y le sacas 6 puntos a @beto_crack.' in txt, txt
        assert 'Los del barrio ⚽' in txt and 'Takes de la oficina' in txt and 'Vas 2.º de 3' in txt, txt
        assert len(calls(page, 'cam_profile_party')) == 1 and len(calls(page, 'cam_party_mine')) == 0, 'una sola llamada al abrir la pestaña'
        page.evaluate("document.getElementById('camProfileParties').scrollIntoView({block:'start'})")
        page.wait_for_timeout(250)
        check_clean(page, tag + ' perfil propio')
        shot(page, f'{tag}-perfil-propio')

        # Crear otro desde el perfil exige elegir el tipo antes de crear.
        page.click('#camProfileParties >> text=Crear otro')
        page.wait_for_selector('#camPartyName', state='visible')
        assert not page.locator('#camParty .cam-party-seg-btn[aria-pressed=true]:visible').count()
        page.fill('#camPartyName', 'Liga del curro')
        page.click('#camParty button[type=submit]')
        assert 'Elige' in page.inner_text('#camParty .cam-party-error') and not calls(page, 'cam_party_create')
        page.click('#camParty [data-value="picks"]')
        page.fill('#camPartyName', 'ab')
        page.click('#camParty button[type=submit]')
        assert 'entre 3 y 40' in page.inner_text('#camParty .cam-party-error')
        page.fill('#camPartyName', '  Liga   del curro 🍻  ')
        assert page.inner_text('#camPartyNameCount') == '16/40', page.inner_text('#camPartyNameCount')
        page.click('#camParty [data-value="football"]')
        check_clean(page, tag + ' crear')
        shot(page, f'{tag}-crear')
        page.click('#camParty button[type=submit]')
        page.wait_for_selector('#camParty .cam-party-code', state='visible')
        create = calls(page, 'cam_party_create')[-1]['args']
        assert create == {'p_name': 'Liga del curro 🍻', 'p_kind': 'picks', 'p_sport': 'football'}, create
        assert page.inner_text('#camParty .cam-party-code') == 'NEWPTY'
        assert page.inner_text('#camParty .cam-party-url') == 'https://camsports.github.io/?party=NEWPTY'
        check_clean(page, tag + ' invitar')
        shot(page, f'{tag}-invitar')
        page.click('#camParty .cam-party-sheet button[aria-label=Cerrar]')
        assert page.inner_text('#camPartyTitle') == 'Liga del curro 🍻'

        # Party existente: clasificación. Beto entró hace 10 días: su Pick de hace
        # 15 días no cuenta; el de hace 5 sí. El Pick NFL de Ana no cuenta en Fútbol.
        page.evaluate("window.camParties.openParty('f1000000-0000-4000-8000-000000000001','hub')")
        page.wait_for_selector('#camPartyBoard .cam-party-row')
        rows = page.eval_on_selector_all('#camPartyBoard .cam-party-row', "rs => rs.map(r => r.innerText.replace(/\\s+/g,' ').trim().toLowerCase())")
        assert rows[0].startswith('1 b @beto_crack') and '+2,40' in rows[0] and '1/1 aciertos' in rows[0], rows
        # La foto de cada miembro es su inicial sobre el escudo de su rango (11 nov 2026).
        faces = page.evaluate("[...document.querySelectorAll('#camPartyBoard .cam-party-avatar')].map(n => [n.classList.contains('cam-rank-avatar'), n.textContent.trim(), !!n.querySelector('.cam-rank-emblem .cam-rank-letter')])")
        assert faces and [f[1] for f in faces] == ['B', 'A', 'D'] and all(f[0] and f[2] for f in faces), faces
        assert '@ana' in rows[1] and '+0,50' in rows[1] and '1/2 aciertos' in rows[1] and 'creador' in rows[1], rows
        assert 'sin resultados' in rows[2] and '0,00' in rows[2], rows
        assert page.locator('#camPartyBoard .cam-party-row.is-me').count() == 1
        before = len(calls(page, 'cam_party_ranking'))
        page.click('#camPartyBoard .cam-party-seg-btn >> text="Total"')
        rows = page.eval_on_selector_all('#camPartyBoard .cam-party-row', "rs => rs.map(r => r.innerText.replace(/\\s+/g,' ').trim().toLowerCase())")
        assert '@ana' in rows[0] and '+3,50' in rows[0] and '2/3 aciertos' in rows[0], rows
        assert len(calls(page, 'cam_party_ranking')) == before, 'Este mes / Total no vuelven a llamar'
        page.click('#camPartyBoard .cam-party-seg-btn >> text="Este mes"')
        check_clean(page, tag + ' clasificación')
        shot(page, f'{tag}-party-clasificacion')

        # Tocar a un miembro abre su actividad dentro del party.
        # Toque en la fila (fuera del @nombre, que lleva al perfil).
        page.click('#camPartyBoard .cam-party-row:nth-child(1) .cam-party-row-open', position={'x': 6, 'y': 6})
        page.wait_for_selector('#camPartyFeed .cam-party-item')
        assert page.locator('#camPartyTabActivity').get_attribute('aria-selected') == 'true'
        titles = page.eval_on_selector_all('#camPartyFeed .cam-party-item-title', 'ns => ns.map(n => n.textContent)')
        assert titles == ['Over 2.5 en Anfield', 'Barça gana en Montjuïc'], titles
        last = calls(page, 'cam_party_activity')[-1]['args']
        assert last['p_member'] == USERS['beto'] and last['p_filter'] == 'all', last
        # Filtros de estado.
        page.click('#camPartyFeed .cam-party-seg-btn >> text="Resueltos"')
        page.wait_for_function("document.querySelectorAll('#camPartyFeed .cam-party-item').length === 1")
        assert 'Acertado · +2,40 pts' in page.inner_text('#camPartyFeed .cam-party-item')
        page.click('#camPartyFeed .cam-party-seg-btn >> text="Pendientes"')
        page.wait_for_function("document.querySelector('#camPartyFeed .cam-party-item-title')?.textContent === 'Over 2.5 en Anfield'")
        assert 'Pendiente · Cuota +150' in page.inner_text('#camPartyFeed .cam-party-item')
        # Todos los miembros + «Ver más» (de 20 en 20).
        page.select_option('#camPartyMember', '')
        page.click('#camPartyFeed .cam-party-seg-btn >> text="Todos"')
        page.wait_for_function("document.querySelectorAll('#camPartyFeed .cam-party-item').length === 20")
        assert visible(page, '#camPartyFeed .cam-party-btn >> text="Ver más"')
        page.evaluate("document.querySelector('#camPartyFeed .cam-party-item').scrollIntoView({block:'start'})")
        check_clean(page, tag + ' actividad')
        shot(page, f'{tag}-party-actividad')
        page.click('#camPartyFeed .cam-party-btn >> text="Ver más"')
        page.wait_for_function("document.querySelectorAll('#camPartyFeed .cam-party-item').length === 27")
        titles = page.eval_on_selector_all('#camPartyFeed .cam-party-item-title', 'ns => ns.map(n => n.textContent)')
        assert 'Clásico sin goles' not in titles and 'Chiefs cubren el spread' not in titles, titles
        assert page.locator('#camPartyFeed .cam-party-btn >> text="Ver más"').count() == 0
        # Una tarjeta abre la vista del Pick que ya existe.
        page.click('#camPartyFeed .cam-party-item >> text=Barça gana en Montjuïc')
        page.wait_for_function("new URL(location.href).searchParams.get('pick') === 'c1000000-0000-4000-8000-000000000002'")
        page.wait_for_selector('#cpDialog[open]')
        page.evaluate("document.getElementById('cpDialog').close()")
        page.wait_for_timeout(200)
        assert visible(page, '#camParty[open]'), 'el grupo sigue abierto debajo'
        check_clean(page, tag + ' tras abrir un Pick')
    finally:
        close(page)


def scenario_takes_and_creator(dark, width, tag):
    page = open_page("window.__fake.start='beto';", dark, width)
    try:
        # Party de Takes (Beto es el creador): un Take abre su conversación.
        page.evaluate("window.camParties.openHub('takes','all')")
        page.wait_for_selector('#camParty .cam-party-card')
        assert page.locator('#camParty .cam-party-seg-btn[aria-pressed=true]').inner_text() == 'Takes'
        check_clean(page, tag + ' mis parties')
        shot(page, f'{tag}-mis-parties')
        page.click('#camParty .cam-party-card >> text=Takes de la oficina')
        # Un grupo de Takes son sus Takes: sin pestañas, tabla ni puntos (tests/grupo-takes.py).
        page.wait_for_selector('#camPartyTakes .cam-gt-ticket')
        assert page.locator('#camParty .cam-party-tab').count() == 0 and page.locator('#camPartyBoard').count() == 0
        assert page.locator('#camPartyTakes .cam-gt-ticket').count() == 2

        # Opciones del creador: renombrar, cambiar código, expulsar.
        page.click('#camPartyMenu')
        page.wait_for_selector('#camParty .cam-party-sheet')
        menu = page.inner_text('#camParty .cam-party-sheet')
        for label in ('Mostrar en mi perfil', 'Renombrar', 'Cambiar código', 'Miembros', 'Salir del grupo', 'Borrar grupo'):
            assert label in menu, (label, menu)
        check_clean(page, tag + ' menú')
        shot(page, f'{tag}-menu-creador')
        page.click('#camParty .cam-party-sheet >> text=Renombrar')
        page.fill('#camPartyRename', 'La oficina 📎')
        page.click('#camParty .cam-party-sheet button[type=submit]')
        page.wait_for_function("document.getElementById('camPartyTitle')?.textContent === 'La oficina 📎'")
        page.click('#camPartyMenu')
        page.click('#camParty .cam-party-sheet >> text=Cambiar código')
        page.click('#camParty .cam-party-sheet .cam-party-btn >> text=Cambiar código')
        page.wait_for_selector('#camParty .cam-party-code')
        assert page.inner_text('#camParty .cam-party-code') == 'NEWPTY'
        assert page.evaluate("window.__fake.rpc.cam_party_preview({p_code:'T4KESZ'}).data.status") == 'not_found', 'el enlace viejo deja de valer'
        page.click('#camParty .cam-party-sheet button[aria-label=Cerrar]')
        page.click('#camPartyMenu')
        page.click('#camParty .cam-party-sheet >> text=Miembros')
        page.wait_for_selector('#camParty .cam-party-member')
        check_clean(page, tag + ' miembros')
        page.click('#camParty .cam-party-member >> text=Expulsar')
        page.click('#camParty .cam-party-sheet .cam-party-btn.is-danger >> text=Expulsar')
        page.wait_for_function("document.querySelector('#camParty .cam-party-members')?.textContent === '1 miembro'")
        assert page.locator('#camPartyTakes .cam-gt-ticket').count() == 2, 'lo que escribió quien salió se queda'

        # Borrar el party (vuelve a «Mis parties»).
        page.click('#camPartyMenu')
        page.click('#camParty .cam-party-sheet >> text=Borrar grupo')
        page.click('#camParty .cam-party-sheet .cam-party-btn.is-danger >> text="Borrar"')
        page.wait_for_function("document.getElementById('camPartyTitle')?.textContent === 'Mis grupos'")
        page.wait_for_function("document.querySelector('#camParty .cam-party-list')?.textContent === 'Aún no estás en ningún grupo de Takes.'")
        assert page.evaluate("window.__fake.parties.length") == 2

        # Como miembro (no creador): salir del party de Picks.
        page.click('#camParty .cam-party-seg-btn >> text="Picks"')
        page.click('#camParty .cam-party-card >> text=Los del barrio ⚽')
        page.wait_for_selector('#camPartyBoard .cam-party-row')
        page.click('#camPartyMenu')
        menu = page.inner_text('#camParty .cam-party-sheet')
        assert 'Renombrar' not in menu and 'Borrar grupo' not in menu and 'Salir del grupo' in menu, menu
        page.click('#camParty .cam-party-sheet >> text=Salir del grupo')
        page.click('#camParty .cam-party-sheet .cam-party-btn.is-danger >> text="Salir"')
        page.wait_for_function("document.getElementById('camPartyTitle')?.textContent === 'Mis grupos'")
        assert page.evaluate("window.__fake.parties[0].members.length") == 2
        check_clean(page, tag + ' tras salir')
    finally:
        close(page)


def scenario_invite(dark, width, tag):
    # Con sesión: Carla abre el enlace y se une.
    page = open_page("window.__fake.start='carla';", dark, width)
    try:
        goto(page, '?party=K7M2QX')
        page.wait_for_selector('#camPartyJoin', state='visible', timeout=8000)
        assert page.inner_text('#camParty .cam-party-kicker').strip().lower() == 'te invitaron a'
        assert page.inner_text('#camPartyTitle') == 'Los del barrio ⚽'
        chips = page.inner_text('#camParty .cam-party-chips')
        assert 'Picks' in chips and 'Fútbol' in chips and '3 miembros' in chips, chips
        assert not page.evaluate("document.getElementById('camWelcomeDialog')?.open"), 'la bienvenida no tapa la invitación'
        check_clean(page, tag + ' invitación')
        shot(page, f'{tag}-invitacion')
        page.click('#camPartyJoin')
        page.wait_for_selector('#camPartyBoard .cam-party-row')
        assert 'party' not in page.url, page.url
        rows = page.eval_on_selector_all('#camPartyBoard .cam-party-row', "rs => rs.map(r => r.innerText.replace(/\\s+/g,' ').trim().toLowerCase())")
        assert len(rows) == 4 and '@carla' in rows[-1] and 'sin resultados' in rows[-1], rows
    finally:
        close(page)

    # Sin sesión: Unirme → iniciar sesión → vuelve sola a la invitación.
    page = open_page('', dark, width)
    try:
        page.route('**/functions/v1/username-auth', lambda r: r.fulfill(status=200, content_type='application/json',
                   body=json.dumps({'session': {'access_token': 'a', 'refresh_token': 'b'}, 'username': 'dani_el_del_parlay_de_los_domingos'})))
        goto(page, '?party=k7m2qx')
        page.evaluate("""() => {
          db.supabaseUrl = 'https://supabase.test'; db.supabaseKey = 'clave-de-prueba';
          db.auth.setSession = async () => { window.__fake.user = window.__fake.asUser('dani'); return {data: {user: window.__fake.user}, error: null}; };
        }""")
        page.wait_for_selector('#camPartyJoin', state='visible', timeout=8000)
        page.click('#camPartyJoin')
        page.wait_for_selector('#userAuthModal:not(.hidden)')
        assert not page.evaluate("document.getElementById('camParty').open")
        assert 'volverás a la invitación' in page.inner_text('#aeAuthPublishHint')
        page.fill('#userAuthUsername', 'dani')
        page.fill('#userAuthPassword', 'secreto123')
        page.click('#authSubmit')
        # Dani ya era miembro: al volver, la invitación ofrece abrir el party.
        page.wait_for_selector('#camParty .cam-party-btn >> text="Abrir grupo"', timeout=8000)
        assert page.inner_text('#camPartyTitle') == 'Los del barrio ⚽'
        page.click('#camParty .cam-party-btn >> text="Abrir grupo"')
        page.wait_for_selector('#camPartyBoard .cam-party-row')
        assert 'party' not in page.url
    finally:
        close(page)


def scenario_invite_login_new_member(dark, width, tag):
    # Igual que arriba pero con alguien que no es miembro (Carla): se une al volver.
    page = open_page('', dark, width)
    try:
        page.route('**/functions/v1/username-auth', lambda r: r.fulfill(status=200, content_type='application/json',
                   body=json.dumps({'session': {'access_token': 'a', 'refresh_token': 'b'}, 'username': 'carla'})))
        goto(page, '?party=K7M2QX')
        page.evaluate("""() => {
          db.supabaseUrl = 'https://supabase.test'; db.supabaseKey = 'clave-de-prueba';
          db.auth.setSession = async () => { window.__fake.user = window.__fake.asUser('carla'); return {data: {user: window.__fake.user}, error: null}; };
        }""")
        page.wait_for_selector('#camPartyJoin', state='visible', timeout=8000)
        page.click('#camPartyJoin')
        page.wait_for_selector('#userAuthModal:not(.hidden)')
        page.fill('#userAuthUsername', 'carla')
        page.fill('#userAuthPassword', 'secreto123')
        page.click('#authSubmit')
        page.wait_for_selector('#camPartyJoin', state='visible', timeout=8000)
        page.click('#camPartyJoin')
        page.wait_for_selector('#camPartyBoard .cam-party-row')
        assert page.evaluate("window.__fake.events").count('join:carla') == 1
        assert 'party' not in page.url
        check_clean(page, tag + ' unirse tras iniciar sesión')
    finally:
        close(page)


def scenario_public_profile(dark, width, tag):
    page = open_page("window.__fake.start='beto';", dark, width)
    try:
        # Beto ve la pestaña «Party» de Ana: nombre, tipo y posición de sus parties.
        page.evaluate(f"window.openAePublicProfile({USERS['ana']!r}, true, 'party')")
        page.wait_for_selector('#camProfileParties .cam-gr-line', timeout=8000)
        txt = page.inner_text('#camProfileParties')
        assert txt.startswith('Sus grupos') and 'Los Compas 🏈' in txt and 'Los del barrio ⚽' in txt and '3 miembros' in txt, txt
        assert 'Crear grupo' not in txt and 'Arma tu propio grupo ›' in txt
        page.evaluate("document.getElementById('camProfileParties').scrollIntoView({block:'center'})")
        page.wait_for_timeout(250)
        check_clean(page, tag + ' perfil público')
        shot(page, f'{tag}-perfil-publico')
        page.evaluate("window.closeAeProfile()")
    finally:
        close(page)

    # Ana oculta el party de su perfil: el perfil público ya no lo muestra.
    page = open_page("window.__fake.start='ana';", dark, width)
    try:
        page.evaluate("window.camParties.openParty('f1000000-0000-4000-8000-000000000001', null)")
        page.wait_for_selector('#camPartyMenu')
        page.click('#camPartyMenu')
        switch = page.locator('#camParty .cam-party-switch')
        assert switch.get_attribute('aria-checked') == 'true'
        switch.click()
        page.wait_for_function("document.querySelector('#camParty .cam-party-switch')?.getAttribute('aria-checked') === 'false'")
        assert calls(page, 'cam_party_set_visibility')[-1]['args'] == {'p_party': 'f1000000-0000-4000-8000-000000000001', 'p_show': False}
        page.evaluate("document.getElementById('camParty').close()")
        page.evaluate("window.__fake.user = window.__fake.asUser('beto')")
        page.evaluate(f"window.openAePublicProfile({USERS['ana']!r}, true, 'party')")
        page.wait_for_selector('#camProfileParties .cam-gr-title', timeout=8000)
        txt = page.inner_text('#camProfileParties')
        assert 'Los del barrio' not in txt, 'el grupo oculto no sale'
        assert 'Takes de la oficina' in txt, txt
        check_clean(page, tag + ' perfil público tras ocultar')
    finally:
        close(page)


def scenario_entries(dark, width, tag):
    page = open_page("window.__fake.start='ana';", dark, width)
    try:
        page.evaluate("filterByCategory('Picks')")
        # En el teléfono está en la pestaña Chefs: ir a él la abre (cam-mobile-sections.js).
        page.evaluate("document.getElementById('camPartyEntryPicks').scrollIntoView({block:'center'})")
        page.wait_for_selector('#camPartyEntryPicks', state='visible', timeout=8000)
        page.wait_for_timeout(300)
        check_clean(page, tag + ' acceso Picks')
        shot(page, f'{tag}-acceso-picks')
        page.click('#camPartyEntryPicks button')
        page.wait_for_selector('#camParty .cam-party-card')
        assert page.locator('#camParty .cam-party-seg-btn[aria-pressed=true]').inner_text() == 'Picks'
        page.evaluate("document.getElementById('camParty').close()")
        # Desde el 15 dic 2026 no hay clasificación de Takes (ni su acceso): se abre «Mis grupos» de Takes.
        page.evaluate("window.camParties.openHub('takes','nfl')")
        page.wait_for_selector('#camParty .cam-party-card')
        assert page.locator('#camParty .cam-party-seg-btn[aria-pressed=true]').inner_text() == 'Takes'
        # Crear desde ahí propone Takes, y un grupo de Takes no es de un deporte.
        page.click('#camParty >> text=Crear grupo')
        assert page.locator('#camParty [data-value="takes"]').get_attribute('aria-pressed') == 'true'
        assert not visible(page, '#camParty [data-value="nfl"]'), 'un grupo de Takes no pide deporte'
        page.click('#camParty [data-value="quiniela"]')
        assert visible(page, '#camParty [data-value="nfl"]')
        assert not page.errors, page.errors
    finally:
        close(page)


def scenario_quiniela(dark, width, tag):
    page = open_page("window.__fake.start='ana';", dark, width)
    try:
        # Crear una party de quiniela desde «Mis parties» de la Quiniela NFL.
        page.evaluate("window.camParties.openHub('quiniela','nfl')")
        page.wait_for_selector('#camParty .cam-party-card')
        segs = page.eval_on_selector_all('#camParty .cam-party-seg-btn', 'ns => ns.map(n => n.textContent)')
        assert segs == ['Quiniela', 'Picks', 'Takes'], segs
        page.click('#camParty >> text=Crear grupo')
        page.wait_for_selector('#camPartyName', state='visible')
        assert page.locator('#camParty [data-value="quiniela"]').get_attribute('aria-pressed') == 'true'
        assert page.locator('#camParty [data-value="nfl"]').get_attribute('aria-pressed') == 'true'
        page.fill('#camPartyName', 'Domingos de NFL')
        check_clean(page, tag + ' crear quiniela')
        page.click('#camParty button[type=submit]')
        page.wait_for_selector('#camParty .cam-party-code', state='visible')
        assert calls(page, 'cam_party_create')[-1]['args'] == {'p_name': 'Domingos de NFL', 'p_kind': 'quiniela', 'p_sport': 'nfl'}
        page.click('#camParty .cam-party-sheet button[aria-label=Cerrar]')
        assert 'QUINIELA' in page.inner_text('#camParty .cam-party-kicker').upper()

        # La party existente: Esta semana · Este mes · Total en una llamada.
        before = len(calls(page, 'cam_party_ranking'))
        page.evaluate("window.camParties.openParty('f5000000-0000-4000-8000-000000000005','hub')")
        page.wait_for_selector('#camPartyBoard .cam-party-row')
        page.wait_for_function("document.getElementById('camPartyTitle')?.textContent === 'Los Compas 🏈'")
        periods = page.eval_on_selector_all('#camPartyBoard .cam-party-seg-btn', 'ns => ns.map(n => n.textContent)')
        assert periods == ['Esta semana', 'Este mes', 'Total'], periods
        assert page.locator('#camPartyBoard .cam-party-seg-btn[aria-pressed=true]').inner_text() == 'Esta semana'
        rows = lambda: page.eval_on_selector_all('#camPartyBoard .cam-party-row', "rs => rs.map(r => r.innerText.replace(/\\s+/g,' ').trim().toLowerCase())")
        r = rows()
        assert '@ana' in r[0] and ' 6 ' in r[0] + ' ' and '1/1 aciertos' in r[0] and '@beto_crack' in r[1] and '0/1 aciertos' in r[1], r
        page.click('#camPartyBoard .cam-party-seg-btn >> text="Total"')
        r = rows()
        # Beto entró hace 3 días: el partido de hace 9 no le cuenta.
        assert '@ana' in r[0] and ' 10 ' in r[0] + ' ' and '2/2 aciertos' in r[0] and '0/1 aciertos' in r[1], r
        page.click('#camPartyBoard .cam-party-seg-btn >> text="Este mes"')
        assert len(calls(page, 'cam_party_ranking')) == before + 1, 'cambiar de periodo no llama'
        check_clean(page, tag + ' clasificación quiniela')
        shot(page, f'{tag}-quiniela-clasificacion')

        # Actividad: solo partidos empezados (nunca la elección de antes del inicio).
        page.click('#camPartyTabActivity')
        page.wait_for_selector('#camPartyFeed .cam-party-item')
        filters = page.eval_on_selector_all('#camPartyFeed .cam-party-seg-btn', 'ns => ns.map(n => n.textContent)')
        assert filters == ['Todos', 'En juego', 'Resueltos'], filters
        txt = page.inner_text('#camPartyFeed')
        assert 'Cowboys @ 49ers' in txt and 'Eligió Cowboys · 24–17' in txt, txt
        assert '49ers @ Cowboys' not in txt, 'el partido de dentro de 2 días no se ve'
        assert page.locator('#camPartyFeed .cam-party-item').count() == 5, page.locator('#camPartyFeed .cam-party-item').count()
        page.click('#camPartyFeed .cam-party-seg-btn >> text="En juego"')
        page.wait_for_function("document.querySelectorAll('#camPartyFeed .cam-party-item').length === 2")
        assert 'En juego · vale' in page.inner_text('#camPartyFeed')
        check_clean(page, tag + ' actividad quiniela')
        shot(page, f'{tag}-quiniela-actividad')
    finally:
        close(page)

    # Invitar y unirse: la invitación dice «Quiniela · NFL».
    page = open_page("window.__fake.start='carla';", dark, width)
    try:
        goto(page, '?party=QNP234')
        page.wait_for_selector('#camPartyJoin', state='visible', timeout=8000)
        chips = page.eval_on_selector_all('#camParty .cam-party-chip', 'ns => ns.map(n => n.textContent)')
        assert chips[:2] == ['Quiniela', 'NFL'], chips
        check_clean(page, tag + ' invitación quiniela')
        shot(page, f'{tag}-invitacion-quiniela')
        page.click('#camPartyJoin')
        page.wait_for_selector('#camPartyBoard .cam-party-row')
        assert page.eval_on_selector_all('#camPartyBoard .cam-party-seg-btn', 'ns => ns.map(n => n.textContent)')[0] == 'Esta semana'
        assert page.locator('#camPartyBoard .cam-party-row').count() == 3
    finally:
        close(page)


def scenario_admin(dark, width, tag):
    # Administradora (tabla editors): ve todos los parties y puede borrar uno ajeno.
    fake = """window.__fake.start='ana'; window.__fake.admin=true;
      window.__fake.tables = window.__fake.tables || {};
      window.__fake.tables.editors = [{user_id: %r}];""" % USERS['ana']
    page = open_page(fake, dark, width)
    try:
        page.evaluate("""() => window.__fake.parties.push({id: 'f3000000-0000-4000-8000-000000000003', name: 'Nombre a moderar', kind: 'takes', sport: 'nfl',
          code: 'MDR234', owner_id: window.__fake.U.carla, members: [{user_id: window.__fake.U.carla, joined_at: new Date().toISOString(), show: true}]})""")
        page.wait_for_function("typeof currentAdmin !== 'undefined' && Boolean(currentAdmin)")
        page.evaluate("window.camParties.openHub('picks','all')")
        page.click('#camParty .cam-party-link >> text="Moderar todos los grupos"')
        page.wait_for_function("document.querySelectorAll('#camParty .cam-party-card').length === 4")
        check_clean(page, tag + ' moderación')
        page.click('#camParty .cam-party-card >> text="Nombre a moderar"')
        # Modera el grupo, pero sus Takes solo los leen los miembros (23 dic 2026).
        page.wait_for_function("document.getElementById('camPartyTitle')?.textContent === 'Nombre a moderar'")
        assert 'solo los leen sus miembros' in page.inner_text('#camParty')
        assert page.locator('#camPartyInvite').count() == 0, 'quien no es miembro no invita'
        page.click('#camPartyMenu')
        menu = page.inner_text('#camParty .cam-party-sheet')
        assert 'Borrar grupo (moderación)' in menu and 'Salir del grupo' not in menu and 'Renombrar' not in menu, menu
        page.click('#camParty .cam-party-sheet >> text="Borrar grupo (moderación)"')
        page.click('#camParty .cam-party-sheet .cam-party-btn.is-danger >> text="Borrar"')
        page.wait_for_function("document.getElementById('camPartyTitle')?.textContent === 'Todos los grupos'")
        page.wait_for_function("document.querySelectorAll('#camParty .cam-party-card').length === 3")
        assert not page.errors, page.errors
    finally:
        close(page)


COMBOS = [(390, False, '390-dia'), (390, True, '390-noche'), (1366, False, '1366-dia'), (1366, True, '1366-noche')]
SCENARIOS = [scenario_create_and_ranking, scenario_takes_and_creator, scenario_invite,
             scenario_invite_login_new_member, scenario_public_profile, scenario_entries, scenario_quiniela, scenario_admin]

for width, dark, tag in COMBOS:
    if ONLY and ONLY != tag:
        continue
    for scenario in SCENARIOS:
        scenario(dark, width, tag)
        print('ok', tag, scenario.__name__)
print('parties: todo OK')
