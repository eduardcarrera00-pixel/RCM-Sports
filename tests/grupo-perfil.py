"""Perfil › Grupo (23 dic 2026): arma tu grupo, tus grupos en juego, tus jornadas y tus clasificaciones.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red), a
320, 390 y 1366 px, de día y de noche:

  · sin grupo: elegir Picks, Quiniela o Takes, ponerle nombre y crear ahí mismo;
    «Más opciones» conserva tipo y nombre; al crearlo se abre la invitación;
  · con grupos: un boleto por grupo con su tabla en el primer periodo con resultados,
    a cuánto vas y qué te toca; con cuatro o más, los demás en lista;
  · grupo de una persona: el podio y «Invitar» (menú del teléfono o enlace copiado);
  · «Tus clasificaciones» cierra la pestaña: solo pide las tablas que se juegan, una
    abierta cada vez, «Ver los N», mes e histórico, y «Entra» donde falta;
  · «Tus jornadas»: resumen y, al pedirlo, partido por partido;
  · perfil ajeno: sus grupos y sus tablas, sin papel ni jornadas;
  · nada cortado, nada por debajo de 13 px, botones de 44 px, sin errores.

Uso: python3 -B tests/grupo-perfil.py [--shots DIR] [--only 390-noche]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
CLIPPED = (ROOT / 'tests/parties.py').read_text(encoding='utf8').split('CLIPPED = r"""', 1)[1].split('"""', 1)[0]
ME = 'a0000000-0000-4000-8000-000000000001'
OTHER = 'a0000000-0000-4000-8000-000000000002'

MODEL = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {}; F.applyUpdates = true;
const ME = %(me)s, OTHER = %(other)s, MODE = %(mode)s, VIEWER = %(viewer)s;
const ok = data => ({data, error: null}), at = h => new Date(Date.now() + h * 36e5).toISOString();
const uid = n => 'b0000000-0000-4000-8000-' + String(n).padStart(12, '0');
F.user = {id: VIEWER, is_anonymous: false, email: 'e@ejemplo.com', created_at: '2026-10-12T15:00:00Z', user_metadata: {username: VIEWER === ME ? 'eduardcarrera00' : 'marco'}};
F.tables.editors = [];
const PEOPLE = ['marcoramireztrejo12', 'adrianmendozac27', 'greenbay_12', 'madridista_en_serie', 'cule_1899', 'fly_eagles', 'sf_49ers', 'basil22', 'reddevil_77', 'gunner_norte', 'tribuna_azteca', 'kingdom_chiefs', 'colchonero_sur', 'bianconera_7', 'buffalo_mafia', 'flock_baltimore', 'cityzen_10', 'paula', 'leo'];
// Una tabla pública de `total` puestos con el mío en `pos`.
function board(total, pos, points, won, played, step) {
  const rows = []; let k = 0;
  for (let i = 1; i <= total; i++) { const mine = i === pos;
    rows.push({position: i, user_id: mine ? ME : uid(i), username: mine ? 'eduardcarrera00' : PEOPLE[k++ %% PEOPLE.length], points: mine ? points : points + (pos - i) * step, won: mine ? won : Math.max(0, won + pos - i), played, mine}); }
  return {total, rows};
}
const TABLES = {
  'nfl|all': board(20, 1, 168, 84, 122, 9), 'nfl|month': board(18, 14, 40, 20, 36, 2),
  'football|all': board(18, 16, 1, 1, 9, 5), 'football|month': board(15, 0, 9, 3, 5, 3),
  'ligamx|all': board(17, 15, 1, 1, 8, 2), 'laliga|all': board(16, 16, 0, 0, 1, 2), 'premier|all': board(14, 0, 20, 8, 10, 2), 'champions|all': board(14, 0, 20, 8, 10, 2),
  'picks|all': Object.assign(board(14, 0, 3, 4, 8, 1), {required: 5, me: {played: 2, position: null}})
};
F.rpc.cam_quiniela_table = ({p_sport, p_period, p_competition}) => MODE === 'caido' ? {data: null, error: {message: 'caído'}} : ok(Object.assign({sport: p_sport, period: p_period}, TABLES[(p_competition || p_sport) + '|' + p_period] || board(14, 0, 9, 3, 5, 1)));
F.rpc.cam_chef_table = ({p_period}) => MODE === 'caido' ? {data: null, error: {message: 'caído'}} : ok(Object.assign({period: p_period}, TABLES['picks|all']));
const member = (n, name, points, correct, attempts, extra) => Object.assign({user_id: n === 0 ? ME : uid(n), username: name, points, correct, attempts, is_me: n === 0}, extra);
const rank = list => list.sort((a, b) => b.points - a.points).map((r, i) => Object.assign(r, {position: i + 1}));
const G = {};
const group = (id, name, kind, sport, count, data, shown = true) => { G[id] = {name, shown, data: Object.assign({party: {id, name, kind, sport, code: 'K7M2QX', member_count: count, max_members: 50, is_owner: true, is_member: true, owner_id: ME, show_on_profile: shown}}, data)}; };
if (['grupos', 'caido'].includes(MODE)) {
  group('f1000000-0000-4000-8000-000000000001', 'Los Compas 🏈', 'quiniela', 'all', 5, {
    week: rank([member(0, 'eduardcarrera00', 14, 7, 11), member(1, 'marcoramireztrejo12', 18, 9, 11), member(2, 'adrianmendozac27', 14, 6, 11), member(3, 'paula', 8, 4, 10), member(4, 'leo', 0, 0, 0)]),
    month: rank([member(0, 'eduardcarrera00', 40, 20, 36), member(1, 'marcoramireztrejo12', 16, 8, 15), member(2, 'adrianmendozac27', 22, 11, 15), member(3, 'paula', 8, 4, 10), member(4, 'leo', 0, 0, 0)]), total: rank([member(0, 'eduardcarrera00', 40, 20, 36), member(1, 'marcoramireztrejo12', 40, 21, 40)])});
  group('f2000000-0000-4000-8000-000000000002', 'Picks del curro con los de contabilidad', 'picks', 'football', 2, {month: rank([member(0, 'eduardcarrera00', 0, 0, 0), member(6, 'leo', 0, 0, 0)]), total: rank([member(0, 'eduardcarrera00', 2.4, 1, 2), member(6, 'leo', -1, 0, 1)])}, false);
  group('f3000000-0000-4000-8000-000000000003', 'Primos', 'quiniela', 'nfl', 1, {week: [member(0, 'eduardcarrera00', 0, 0, 0, {position: 1})], month: [], total: []});
  group('f4000000-0000-4000-8000-000000000004', 'Takes de la oficina', 'takes', 'all', 4, {month: [], total: []});
}
F.rpc.cam_party_ranking = ({p_party}) => G[p_party] ? ok(JSON.parse(JSON.stringify(G[p_party].data))) : {data: null, error: {message: 'Solo los miembros pueden ver este party.'}};
F.rpc.cam_party_create = ({p_name, p_kind, p_sport}) => { const id = 'f9000000-0000-4000-8000-000000000009'; group(id, p_name, p_kind, p_sport, 1, {week: [member(0, 'eduardcarrera00', 0, 0, 0, {position: 1})], month: [], total: []}); return ok({id, code: 'K7M2QX'}); };
const played = MODE !== 'nuevo';
F.rpc.cam_profile_party = ({p_user}) => ok({own: p_user === VIEWER, parties: Object.entries(G).filter(([, g]) => p_user === VIEWER || g.shown).map(([id, g]) => ({id: p_user === VIEWER ? id : null, name: g.name, kind: g.data.party.kind, sport: g.data.party.sport, member_count: g.data.party.member_count, position: 1, week_position: 2, show_on_profile: g.shown})),
  quiniela: played ? {nfl: {position: 1, of: 20, points: 168, hits: 84, resolved: 122}, football: {position: 16, of: 18, points: 1, hits: 1, resolved: 9}} : {nfl: null, football: null}, recent: [], last_sport: 'nfl'});
F.rpc.cam_league_identities = ({p_users}) => ok(Object.fromEntries(p_users.map((id, i) => [id, {ranks: [{competition: 'nfl', rank_level: id === ME ? 6 : (id.charCodeAt(35) %% 5)}], awards: []}])));
F.rpc.cam_league_profile = () => ok({ranks: [{competition: 'nfl', rank: 6}, {competition: 'football', rank: 0}, {competition: 'picks', rank: 0}], awards: [], history: []});
F.rpc.cam_profile_overview = ({p_user}) => ok({user_id: p_user, username: p_user === ME ? 'eduardcarrera00' : 'marco', joined_month: '2026-10', takes: {count: 3, up: 1, down: 0, top: null}, picks: {count: 1, won: 0, lost: 0, top: null}, quiniela: {nfl: played ? {position: 1, of: 20, points: 168, hits: 84, resolved: 122} : null, football: null, parties: []}});
F.rpc.cam_username_status = () => ok({username: 'eduardcarrera00', can_change: true}); F.rpc.cam_party_mine = () => ok([]);
// Partidos: la semana 16 de NFL, con uno por jugar, y la 17 sin elegir.
const T = (id, name) => ({id, name}); F.tables.nfl_teams = [T(1, 'Buffalo Bills'), T(2, 'Kansas City Chiefs'), T(3, 'Dallas Cowboys'), T(4, 'San Francisco 49ers')];
const game = (id, week, h, a, hs, as, hours) => ({id, season: 2026, week, kickoff: at(hours), status: hs == null ? 'scheduled' : 'final', picks_open: hs == null, odds_locked_at: at(-200), home_id: h, away_id: a, home_score: hs, away_score: as, winner_id: hs == null ? null : hs > as ? h : a, home: F.tables.nfl_teams[h - 1], away: F.tables.nfl_teams[a - 1], is_bonus: false});
const g1 = game('901', 16, 1, 2, 27, 20, -60), g2 = game('902', 16, 4, 3, 17, 24, -58), g3 = game('903', 16, 3, 1, null, null, 30), g4 = game('904', 16, 2, 4, null, null, 31), g5 = game('905', 15, 1, 3, 31, 10, -230);
F.tables.cam_nfl_games = [g1, g2, g3, g4, g5];
const pick = (g, team, pts) => ({user_id: ME, game_id: g.id, team_id: team, awarded_points: pts, settled_at: pts == null ? null : at(-40), game: g});
F.tables.cam_nfl_picks = played ? [pick(g1, 1, 2), pick(g2, 4, 0), pick(g3, 1, null), pick(g5, 1, 2)] : [];
const fg = {id: '801', season: 2026, competition: 'ligamx', matchday: 17, kickoff: at(-400), status: 'final', outcome: 'draw', home_id: 11, away_id: 12, home_score: 1, away_score: 1, home: {name: 'Club América', short_name: 'América'}, away: {name: 'Cruz Azul', short_name: 'Cruz Azul'}};
F.tables.cam_football_picks = played ? [{user_id: ME, game_id: '801', pick: 'draw', awarded_points: 1, settled_at: at(-390), game: fg}] : [];
F.tables.cam_party_members = [];
})();
"""

STATE = r"""() => {
  const $ = id => document.getElementById(id), text = n => n ? n.textContent.replace(/\s+/g, ' ').trim() : null;
  const vis = n => Boolean(n && n.getClientRects().length), all = (s, r = document) => [...r.querySelectorAll(s)].filter(vis);
  const sections = ['camProfileParties', 'camProfileQuiniela', 'camProfileStandings'].map($), box = n => n.getBoundingClientRect();
  const nodes = sections.filter(vis).flatMap(s => [...s.querySelectorAll('*')].filter(vis));
  const small = nodes.filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && parseFloat(getComputedStyle(n).fontSize) < 13).map(text);
  const touch = nodes.filter(n => n.matches('button,select,input') && box(n).height < 43.5).map(n => text(n) + ' ' + box(n).height);
  return {titles: all('.cam-gr .cam-rg-title').map(text), order: sections.filter(vis).map(s => [s.id, Math.round(box(s).top)]), small, touch,
    out: nodes.filter(n => box(n).right > innerWidth + 1 || box(n).left < -1).map(n => n.className), wide: $('aeProfileDialog').scrollWidth - $('aeProfileDialog').clientWidth,
    groups: all('#camProfileParties .cam-rg-ticket[data-group]').map(t => ({band: text(t.querySelector('.cam-rg-band-name')), on: text(t.querySelector('[aria-pressed="true"]')), head: text(t.querySelector('.cam-rg-head')), sub: text(t.querySelector('.cam-rg-sub')), rows: all('.cam-rg-row', t).map(text), podium: vis(t.querySelector('.cam-gr-podium')), task: text(t.querySelector('.cam-rg-task')), go: all('.cam-rg-go', t).map(text)})),
    more: all('#camProfileParties .cam-gr-line').map(text), tables: all('#camProfileStandings .cam-gr-line').map(text), panel: all('.cam-gr-panel .cam-rg-row').map(text), standings: text($('camProfileStandings')),
    jornadas: text($('camProfileQuiniela')), games: all('.cam-gr-game').map(text), calls: window.__fake.calls.filter(c => c.rpc).map(c => c.rpc + (c.args?.p_competition ? ':' + c.args.p_competition : c.args?.p_sport && /table/.test(c.rpc) ? ':' + c.args.p_sport : ''))};
}"""

failures = []
def check(ok, label):
    if not ok:
        failures.append(label); print('  FALLA:', label)
def model(mode, viewer=ME): return MODEL % {'me': json.dumps(ME), 'other': json.dumps(OTHER), 'mode': json.dumps(mode), 'viewer': json.dumps(viewer)}

def shot(page, name):
    if not SHOTS: return
    page.screenshot(path=str(SHOTS / (name + '.png')))
def tall(page, name, width):
    """La pestaña entera, en una sola captura."""
    if not SHOTS: return
    h = page.evaluate("document.getElementById('aeProfileDialog').scrollHeight")
    page.set_viewport_size({'width': width, 'height': min(4200, h + 40)}); page.wait_for_timeout(500)
    page.screenshot(path=str(SHOTS / (name + '-entera.png')))

def open_tab(page, own=True):
    page.wait_for_timeout(200)
    page.evaluate("openAeProfile('party')" if own else f"openAePublicProfile('{ME}',false,'party')")
    page.wait_for_selector('#camProfileParties .cam-rg-title, #camProfileParties .cam-rg-link', timeout=8000); page.wait_for_timeout(900)
    return page.evaluate(STATE)

def common(page, s, t):
    check(not s['small'], f'{t}: letra menor de 13 px {s["small"][:3]}')
    check(not s['touch'], f'{t}: botones de menos de 44 px {s["touch"][:4]}')
    check(not s['out'] and s['wide'] <= 0, f'{t}: algo se sale de la pantalla {s["out"][:4]} {s["wide"]}')
    bad = page.evaluate(CLIPPED, '#camProfileParties, #camProfileQuiniela, #camProfileStandings'); check(not bad, f'{t}: textos cortados {bad}')
    check([x[1] for x in s['order']] == sorted(x[1] for x in s['order']) and s['order'][-1][0] == 'camProfileStandings', f'{t}: las clasificaciones no van al final {s["order"]}')
    check(not page.errors, f'{t}: errores {page.errors[:2]}')

def run(width, dark):
    tag = f'{width}-{"noche" if dark else "dia"}'
    if ONLY and ONLY != tag: return
    print(tag)
    kw = dict(dark=dark, width=width, height=844 if width < 761 else 900)

    with fp.full_page(fake_js=model('sin'), **kw) as page:
        s = open_tab(page); t = tag + ' sin grupo'; common(page, s, t)
        check(s['titles'] == ['Arma tu grupo', 'Tus jornadas', 'Tus clasificaciones'], f'{t}: títulos {s["titles"]}')
        got = s['tables']
        check(len(got) == 7 and got[0].startswith('1.ºQuiniela NFLde 20') and got[0].endswith('168 pts') and got[1].startswith('16.ºQuiniela Fútbol') and got[1].endswith('1 pt') and got[2].startswith('15.ºLiga MX') and got[3].startswith('16.ºLaLiga') and all('Entra' in x for x in got[4:]) and '2 de 5 Picks' in got[6], f'{t}: tablas {got}')
        check(len(s['panel']) == 5 and 'Tú' in s['panel'][0] and 'le sacas 9' in s['panel'][1], f'{t}: trozo de tabla {s["panel"]}')
        check('Jornada 16: 1 de 2' in s['jornadas'] and '2 puntos, falta 1 partido.' in s['jornadas'] and not s['games'], f'{t}: jornadas {s["jornadas"]}')
        page.evaluate("document.getElementById('camProfileParties').scrollIntoView({block:'start'})"); page.wait_for_timeout(150); shot(page, tag + '-sin-grupo')
        # Desplegar, ver toda la tabla, cambiar de periodo.
        page.evaluate("document.querySelector('#camProfileStandings [data-table=ligamx]').click()"); page.wait_for_timeout(250); s = page.evaluate(STATE)
        check(page.locator('#camProfileStandings [aria-expanded=true]').count() == 1 and len(s['panel']) == 5 and any('Tú' in x for x in s['panel']), f'{t}: no se abre Liga MX {s["panel"]}')
        page.evaluate("[...document.querySelectorAll('.cam-gr-panel button')].find(b=>b.textContent.startsWith('Ver los 17')).click()"); page.wait_for_timeout(250)
        check(len(page.evaluate(STATE)['panel']) == 17, f'{t}: «Ver los 17» no enseña la tabla entera')
        page.evaluate("document.querySelector('#camProfileStandings [data-period=month]').click()"); page.wait_for_timeout(500); s = page.evaluate(STATE)
        check(s['tables'][0].startswith('14.ºQuiniela NFL') and 'te saca 2' in ' '.join(s['panel']), f'{t}: el mes no cambia las tablas {s["tables"][:2]}')
        calls = [c for c in s['calls'] if 'quiniela_table' in c]; check(len(calls) == 12, f'{t}: {len(calls)} llamadas de tablas: {calls}')
        # Partido por partido.
        page.evaluate("document.querySelector('.cam-gr-toggle').click()"); page.wait_for_timeout(200); s = page.evaluate(STATE)
        check(len(s['games']) == 3 and s['games'][0].startswith('✓Chiefs 20–27 BillsElegiste Bills · acertaste+2') and '✕Cowboys 24–17 49ers' in s['games'][1] and s['games'][2].startswith('•Bills vs Cowboys'), f'{t}: partidos {s["games"]}')
        common(page, s, t + ' desplegado')
        page.evaluate("document.querySelector('#camProfileStandings [data-period=all]').click()"); page.wait_for_timeout(300); tall(page, tag + '-sin-grupo', width)
        page.set_viewport_size({'width': width, 'height': kw['height']}); page.wait_for_timeout(200)
        # Sin tipo no se crea nada, ni siquiera con un nombre válido.
        choices = page.locator('.cam-gr-start > :first-child [data-kind]')
        check(choices.all_text_contents() == ['Picks', 'Quiniela', 'Takes'] and not page.locator('.cam-gr-start [aria-pressed=true]').count(), f'{t}: falta elegir el tipo al principio')
        page.fill('#camGrupoName', 'Los del barrio'); page.click('.cam-gr-form .cam-rg-go')
        check('Elige' in page.inner_text('#camGrupoError') and 'cam_party_create' not in page.evaluate(STATE)['calls'], f'{t}: se puede crear sin tipo')
        # En las seis combinaciones de tamaño y tema se crean los tres tipos.
        kind = {320: 'picks', 390: 'quiniela', 1366: 'takes'}[width]
        if dark: kind = {'picks': 'quiniela', 'quiniela': 'takes', 'takes': 'picks'}[kind]
        for i in range(3):
            choices.nth(i).click()
            check(page.locator('.cam-gr-start [aria-pressed=true]').count() == 1 and page.input_value('#camGrupoName') == 'Los del barrio', f'{t}: al cambiar de tipo')
        page.click(f'.cam-gr-start [data-kind="{kind}"]')
        page.click('.cam-gr-form >> text=Más opciones')
        check(page.input_value('#camPartyName') == 'Los del barrio' and page.locator(f'#camParty [data-value="{kind}"]').get_attribute('aria-pressed') == 'true', f'{t}: Más opciones pierde el nombre o el tipo')
        check(page.locator('#camParty [data-value=nfl]').is_hidden() == (kind == 'takes'), f'{t}: deporte en Más opciones')
        page.evaluate("document.getElementById('camParty').close()")
        # Crear: avisa si es corto; una idea rellena el nombre; al crear, la invitación.
        page.fill('#camGrupoName', 'ab'); page.click('.cam-gr-form .cam-rg-go'); check('entre 3 y 40' in page.inner_text('#camGrupoError'), f'{t}: no avisa del nombre corto')
        page.click('.cam-gr-idea >> nth=2'); check(page.input_value('#camGrupoName') == 'Los primos' and not page.locator('#camGrupoError').is_visible(), f'{t}: la idea no rellena el nombre')
        page.click('.cam-gr-form .cam-rg-go'); page.wait_for_selector('#camParty .cam-party-code', timeout=6000); page.wait_for_timeout(300)
        made = [c for c in page.evaluate("window.__fake.calls") if c.get('rpc') == 'cam_party_create']
        check([m['args'] for m in made] == [{'p_name': 'Los primos', 'p_kind': kind, 'p_sport': 'all'}], f'{t}: crear {made}')
        shot(page, tag + '-creado'); bad = page.evaluate(CLIPPED, '#camParty'); check(not bad, f'{t}: textos cortados al invitar {bad}')
        page.evaluate("document.getElementById('camParty').close()"); page.wait_for_timeout(600); s = page.evaluate(STATE)
        check(s['titles'][0] == 'Tu grupo' and s['groups'] and s['groups'][0]['band'] == kind.capitalize() and s['groups'][0]['head'] == 'Los primos' and s['groups'][0]['podium'], f'{t}: el grupo nuevo no sale al volver {s["titles"]}')

    with fp.full_page(fake_js=model('grupos'), **kw) as page:
        s = open_tab(page); t = tag + ' con grupos'; common(page, s, t); g = s['groups']
        check(s['titles'][0] == 'Tus grupos' and len(g) == 3 and len(s['more']) == 1 and 'Takes de la oficina' in s['more'][0], f'{t}: {len(g)} boletos y {s["more"]}')
        check(g[0]['band'] == 'Quiniela' and g[0]['on'] == 'Semana' and g[0]['sub'] == 'Vas 2.º de 5, a 4 puntos de @marcoramireztrejo12.' and len(g[0]['rows']) == 5 and 'te saca 4' in g[0]['rows'][0] and 'mismos puntos' in g[0]['rows'][2], f'{t}: primer grupo {g[0]}')
        check(g[0]['task'] == 'Te falta 1 partido de la semana 16' and g[0]['go'] == ['Elegir mis partidos', 'Invitar'], f'{t}: papel {g[0]["task"]} {g[0]["go"]}')
        check(g[1]['band'] == 'Picks · Fútbol' and g[1]['on'] == 'Total' and g[1]['sub'].startswith('Vas primero y le sacas 3.4 puntos a @leo.') and 'Oculto en tu perfil' in g[1]['sub'], f'{t}: segundo grupo {g[1]}')
        check(g[2]['podium'] and g[2]['go'] == ['Invitar'] and g[2]['on'] is None and 'solo estás tú' in g[2]['sub'], f'{t}: grupo de una persona {g[2]}')
        page.evaluate("document.getElementById('camProfileParties').scrollIntoView({block:'start'})"); page.wait_for_timeout(150); shot(page, tag + '-con-grupos')
        page.evaluate("document.querySelector('[data-group] [data-period=month]').click()"); page.wait_for_timeout(200)
        check(page.evaluate(STATE)['groups'][0]['sub'] == 'Vas primero y le sacas 18 puntos a @adrianmendozac27.', f'{t}: cambiar a Mes {page.evaluate(STATE)["groups"][0]["sub"]}')
        # Invitar sin menú del teléfono: copia el enlace y lo dice.
        page.evaluate("Object.defineProperty(navigator,'share',{value:undefined,configurable:true});Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__copied=t}},configurable:true});[...document.querySelectorAll('[data-group] .cam-rg-go')].find(b=>b.textContent==='Invitar').click()"); page.wait_for_timeout(200)
        check(page.evaluate("window.__copied") == 'https://camsports.github.io/?party=K7M2QX' and 'Enlace copiado' in page.inner_text('[data-group] .cam-gr-status'), f'{t}: invitar no copia el enlace')
        tall(page, tag + '-con-grupos', width)
        page.evaluate("[...document.querySelectorAll('[data-group] .cam-rg-link')][0].click()"); page.wait_for_selector('#camParty[open] .cam-party-row', timeout=5000)
        page.set_viewport_size({'width': width, 'height': kw['height']}); page.wait_for_timeout(300); shot(page, tag + '-ventana'); check(not page.errors, f'{t}: errores {page.errors[:2]}')

    if width == 390:
        with fp.full_page(fake_js=model('nuevo'), **kw) as page:
            s = open_tab(page); t = tag + ' recién llegado'; common(page, s, t)
            check([x for x in s['tables'] if 'Entra' in x] == s['tables'] and len(s['tables']) == 3, f'{t}: {s["tables"]}')
            check('Aún no has guardado pronósticos de NFL.' in s['jornadas'], f'{t}: jornadas {s["jornadas"]}'); tall(page, tag + '-nuevo', width)
        with fp.full_page(fake_js=model('caido'), **kw) as page:
            s = open_tab(page); t = tag + ' sin tablas'
            check('No se pudieron cargar las tablas.' in s['standings'] and 'Reintentar' in s['standings'] and len(s['groups']) == 3, f'{t}: {s["standings"]}'); check(not page.errors, f'{t}: errores {page.errors[:2]}')
        with fp.full_page(fake_js=model('grupos', OTHER), **kw) as page:
            s = open_tab(page, False); t = tag + ' perfil ajeno'; common(page, s, t)
            check(s['titles'] == ['Sus grupos', 'Sus clasificaciones'] and not s['groups'] and len(s['more']) == 3 and page.locator('.cam-gr .cam-rg-paper').count() == 0, f'{t}: {s["titles"]} {s["more"]}')
            check(len(s['tables']) == 4 and not any('Entra' in x for x in s['tables']) and page.locator('#camProfileQuiniela').is_hidden(), f'{t}: {s["tables"]}'); tall(page, tag + '-ajeno', width)

for w in (320, 390, 1366):
    for d in (True, False):
        run(w, d)
print('FALLAS:' if failures else 'PASA: perfil › Grupo.')
for f in failures: print(' -', f)
sys.exit(1 if failures else 0)
