"""Quinielas de NFL y Fútbol · «¿Quién gana?» es un templo (22 dic 2026).

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red).
  · El templo sale en Quiniela y en escritorio, en los dos deportes: título en el frontón, ligas
    (Fútbol) o días (NFL) en el friso, dos columnas y, en Fútbol, el pedestal del empate. En Hoy
    del teléfono sigue el boleto (tests/nfl-futbol-unificado.py), con el mismo pick.
  · Un toque en una columna guarda, la deja dorada, atenúa las demás y dice «Guardado».
    Si falla, lo dice y no se marca nada. El foco no se pierde.
  · NFL: tocar un día cambia el partido y la lista.
  · El partido del templo no se repite en la lista; un día sin más partidos no deja caja.
  · En juego, los tantos en las columnas; terminado, «¿Quién ganó?» y oro solo si acertaste.
  · NFL: la elección se confirma sin ofrecer el laurel, tanto en el templo como en la lista.
  · Cerrado, sin cuotas y sin partidos. Los admins conservan los controles del destacado.
Sin desbordes, textos cortados ni botones pequeños a 320 y 390 px, de día y de noche, y a 1366.

Uso: python3 -B tests/templo.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

FAKE = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake, D = 864e5, X = %s;
  F.tables = F.tables || {}; F.rpc = F.rpc || {};
  F.user = {id: 'u1', email: 'u1@example.com', user_metadata: {username: 'probador'}};
  // Días de Toronto a mediodía, para que ninguno cambie de fecha según la hora de la prueba.
  const at = (day, hour) => { const key = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Toronto'}).format(new Date(Date.now() + day * D)); return new Date(key + 'T' + String(hour + 5).padStart(2, '0') + ':00:00Z').toISOString(); };
  const past = new Date(Date.now() - D).toISOString(), year = new Date().getUTCFullYear() - (new Date().getUTCMonth() < 6 ? 1 : 0);
  const n = (id, away, home, day, hour) => Object.assign({id, season: year, week: 16, home_id: home, away_id: away, kickoff: at(day, hour), status: 'scheduled', picks_open: true, odds_locked_at: past,
    points_home: 2, points_away: 2, probability_home: .5, probability_away: .5, home_score: null, away_score: null, winner_id: null}, X.nfl?.[id] || X.nflAll || {});
  F.tables.cam_nfl_games = [n('n1', 'HOU', 'PHI', 2, 14), n('n2', 'GB', 'CHI', 3, 13), n('n3', 'BUF', 'DEN', 3, 16), n('n4', 'SF', 'KC', 4, 13), n('n5', 'ARI', 'NO', 4, 13), n('n6', 'TB', 'ATL', 4, 16)];
  F.tables.cam_nfl_picks = (X.nflPicks || []).map(([g, t]) => ({game_id: g, user_id: 'u1', team_id: t, awarded_points: 0, settled_at: null}));
  F.tables.cam_football_teams = [['86', 'Real Madrid', 'RMA'], ['83', 'Barcelona', 'BAR'], ['94', 'Valencia', 'VAL'], ['1068', 'Atlético Madrid', 'ATM'], ['244', 'Real Betis', 'BET'], ['243', 'Sevilla', 'SEV']]
    .map(([id, name, abbreviation]) => ({id, name, short_name: name, abbreviation, logo: null}));
  const f = (id, home, away, day, hour) => Object.assign({id, competition: 'laliga', season: year, matchday: 20, home_id: home, away_id: away, kickoff: at(day, hour), status: 'scheduled', home_score: null, away_score: null, outcome: null,
    odds_home: 190, odds_draw: 240, odds_away: 130, probability_home: .4, probability_draw: .27, probability_away: .33, points_home: 2, points_draw: 2, points_away: 2, odds_source: 'prueba', odds_locked_at: past, picks_open: true}, X.ft?.[id] || X.ftAll || {});
  F.tables.cam_football_games = X.noFootball ? [] : [f('9001', '83', '86', 3, 15), f('9002', '94', '1068', 3, 11), f('9003', '244', '243', 4, 11)];
  F.tables.cam_football_picks = (X.ftPicks || []).map(([g, p]) => ({game_id: g, user_id: 'u1', pick: p, awarded_points: 0, settled_at: null}));
  const save = (table, row) => { if (F.failNext) { F.failNext = false; return {data: null, error: {message: 'Sin conexión'}}; }
    F.tables[table] = F.tables[table].filter(p => p.game_id !== row.game_id).concat({user_id: 'u1', awarded_points: 0, settled_at: null, ...row}); return {data: true, error: null}; };
  F.rpc.cam_nfl_save_pick = a => save('cam_nfl_picks', {game_id: a.p_game_id, team_id: a.p_team_id});
  F.rpc.cam_football_save_pick = a => save('cam_football_picks', {game_id: a.p_game_id, pick: a.p_pick});
  F.rpc.cam_liguilla_state = () => ({data: null, error: null});
  F.rpc.cam_nfl_pick_split = () => ({data: [{game_id: 'n4', total: 10, away_picks: 7, home_picks: 3}], error: null});
  for (const name of ['cam_nfl_expert_picks', 'cam_nfl_expert_duel']) F.rpc[name] = () => ({data: [], error: null});
})();
"""

STATE = """() => {
  const nfl = document.body.classList.contains('ae-is-nfl'), root = document.getElementById(nfl ? 'camNflSemana' : 'camFootballSemana'), t = root.querySelector('.cam-templo:not(.is-bar)');
  const txt = n => n ? n.textContent.replace(/\\s+/g, ' ').trim() : null, list = document.getElementById(nfl ? 'camNflGames' : 'camFootballGames');
  const seen = n => !!n && !!n.getClientRects().length;
  const options = [...t.querySelectorAll('.cam-tp-side,.cam-tp-draw')];
  const cut = [...t.querySelectorAll('.cam-tp-title,.cam-tp-name,.cam-tp-sub,.cam-tp-hint,.cam-tp-when span,.cam-football-league-label,.cam-tp-day small,.cam-tp-day-name')].filter(n => seen(n) && n.scrollWidth > n.clientWidth + 1).map(txt);
  return {
    state: t.dataset.state, title: txt(t.querySelector('.cam-tp-title')), temples: root.querySelectorAll('.cam-templo').length,
    cells: [...t.querySelectorAll('.cam-tp-frieze button')].map(txt), on: txt(t.querySelector('.cam-tp-frieze .is-active')), counts: [...t.querySelectorAll('.cam-tp-day small')].map(txt),
    options: options.map(n => ({tag: n.tagName, name: txt(n.querySelector('.cam-tp-name')), sub: txt(n.querySelector('.cam-tp-sub')), score: txt(n.querySelector('.cam-tp-score')), on: n.classList.contains('is-selected'), dim: n.classList.contains('is-dim'), tick: !!n.querySelector('.cam-tp-check'), label: n.getAttribute('aria-label')})),
    when: txt(t.querySelector('.cam-tp-when')), hint: txt(t.querySelector('.cam-tp-hint')), note: txt(t.querySelector('.cam-tp-note')), message: txt(t.querySelector('.is-message')),
    rows: seen(list) ? [...list.querySelectorAll('.cam-nfl-game')].filter(seen).map(n => n.dataset.gameId) : null, inner: seen(list) ? list.scrollHeight - list.clientHeight : 0,
    small: [...root.querySelectorAll('button'), ...list.querySelectorAll('button')].filter(b => seen(b) && (b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 38)).map(txt),
    cut, over: document.documentElement.scrollWidth - innerWidth, status: document.activeElement?.className
  };
}"""


def go(page, sport, tab='semana'):
    if page.evaluate('innerWidth') <= 760: page.click(f'body > nav.cam-mobile-bottom-nav > button[data-category="{sport}"]')
    else: page.evaluate('s => filterByCategory(s)', sport)
    page.wait_for_function("s => window[s] && window[s].snapshot && window[s].snapshot().loaded && !window[s].snapshot().loading", arg='camNflQuiniela' if sport == 'NFL' else 'camFootballQuiniela', timeout=15000)
    if sport == 'Fútbol':
        page.evaluate("() => window.camFootballQuiniela.selectCompetition('laliga')"); page.wait_for_timeout(500)
    page.evaluate('t => camSectionTabs.select(t)', tab)
    page.wait_for_timeout(700)
    return page.evaluate(STATE)


def opened(data=None, **k):
    return fp.full_page(fake_js=FAKE % json.dumps(data or {}), height=900, **{'width': 390, **k})


def tidy(st, where):
    assert st['over'] <= 0 and not st['small'] and not st['cut'] and st['inner'] <= 1, f'{where}: {st["over"]} {st["small"]} {st["cut"]} {st["inner"]}'


def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / f'{name}.png'), full_page=True)


for width, dark in ((320, False), (390, True), (390, False)):
    where = f'{width} {"noche" if dark else "día"}'
    with opened(width=width, dark=dark) as page:
        # Fútbol: ligas en el friso, local a la izquierda y el empate en el centro.
        st = go(page, 'Fútbol'); tidy(st, where)
        assert st['title'] == '¿Quién gana?' and st['temples'] == 1 and st['state'] == 'open' and st['cells'] == ['Liga MX', 'Champions', 'LaLiga', 'Premier'] and st['on'] == 'LaLiga', f'{where}: {st}'
        assert [(o['tag'], o['name'], o['sub']) for o in st['options']] == [('BUTTON', 'Barcelona', 'Local'), ('BUTTON', 'Empate', None), ('BUTTON', 'Real Madrid', 'Visitante')], f'{where}: {st["options"]}'
        assert not st['hint'] and not any(o['on'] or o['dim'] for o in st['options']), f'{where}: {st}'
        page.click('#camFootballSemana .cam-tp-side[data-side="away"]'); page.wait_for_timeout(500)
        st = page.evaluate(STATE); tidy(st, where)
        assert [(o['on'], o['dim'], o['tick']) for o in st['options']] == [(False, True, False), (False, True, False), (True, False, True)], f'{where}: {st["options"]}'
        assert st['hint'] == 'Guardado' and 'cam-tp-side' in st['status'], f'{where}: {st["hint"]} {st["status"]}'
        page.click('#camFootballSemana .cam-tp-draw'); page.wait_for_timeout(500)
        assert page.evaluate("() => window.__fake.tables.cam_football_picks.find(p => p.game_id === '9001').pick") == 'draw' and page.evaluate(STATE)['options'][1]['on'], f'{where}: el empate no se guarda'
        # El del templo no se repite y la fila guarda con un toque.
        st = page.evaluate(STATE); tidy(st, where)
        assert st['rows'] == ['9002'], f'{where}: {st["rows"]}'
        page.click('#camFootballGames .cam-nfl-game[data-game-id="9002"] .cam-nfl-team[data-side="home"]'); page.wait_for_timeout(500)
        assert page.locator('#camFootballGames [data-game-id="9002"] .cam-nfl-badge').inner_text() == 'Guardado'
        assert page.evaluate("() => window.__fake.tables.cam_football_picks.length") == 2, f'{where}: la fila no guarda'
        page.click('#camFootballDayNav .cam-nfl-day:not(.is-active)'); page.wait_for_timeout(300)
        assert page.evaluate(STATE)['rows'] == ['9003'], f'{where}: el otro día'
        shot(page, f'futbol-quiniela-{width}-{"noche" if dark else "dia"}')

        # En Hoy, el boleto, con lo elegido en la quiniela.
        page.evaluate("() => camSectionTabs.select('hoy')"); page.wait_for_timeout(500)
        assert page.locator('.cam-templo:visible').count() == 0 and page.inner_text('#camFootballSemana .cam-dl-pick[aria-pressed="true"]').strip() == 'Empate ✓', f'{where}: Hoy'
        assert page.locator('#camFootballSemana .cam-football-league').count() == 4, f'{where}: las ligas de Hoy'

        # NFL: los días en el friso; abre en el siguiente con partidos.
        st = go(page, 'NFL'); tidy(st, where)
        assert len(st['cells']) == 3 and st['counts'] == ['1 partido', '2 partidos', '3 partidos'], f'{where}: {st["cells"]}'
        assert [o['sub'] for o in st['options']] == ['Visitante', 'Local'] and 'Semana16' in page.inner_text('#camNflSemana .cam-tp-base').replace('\n', ''), f'{where}: {st["options"]}'
        page.click('#camNflSemana .cam-tp-day >> nth=2'); page.wait_for_timeout(400)
        st = page.evaluate(STATE); tidy(st, where)
        assert 'cam-tp-day' in st['status'], f'{where}: el foco se pierde al tocar un día ({st["status"]})'
        first = st['options'][0]['name']
        page.click('#camNflSemana .cam-tp-side >> nth=0'); page.wait_for_timeout(500)
        st = page.evaluate(STATE)
        assert st['options'][0]['on'] and st['options'][1]['dim'] and st['counts'][2] == '1 de 3' and st['hint'] == 'Guardado', f'{where}: {st}'
        assert first == '49ers' and st['note'] == 'La comunidad: 70 % 49ers · 30 % Chiefs', f'{where}: {first} {st["note"]}'
        assert 'cam-tp-side' in st['status'], f'{where}: foco al guardar'
        assert page.evaluate("() => window.__fake.tables.cam_nfl_picks.find(p => p.game_id === 'n4').team_id") == 'SF'
        row = page.locator('#camNflGames [data-game-id="n5"]')
        row.locator('.cam-nfl-team[data-side="home"]').click()
        row.locator('.cam-nfl-badge', has_text='Guardado').wait_for(state='visible')
        assert row.locator('.cam-nfl-badge').inner_text() == 'Guardado'
        assert not page.locator('#camNflLaurelRule, .cam-tp-laurel, .cam-nfl-laurel, .cam-nfl-chip-laurel, .has-laurel').count()
        assert not page.evaluate("() => window.__fake.calls.some(c => c.rpc?.includes('laurel'))")
        # Hoy conserva su boleto y, al volver, el día sigue elegido.
        page.evaluate("() => camSectionTabs.select('hoy')"); page.wait_for_timeout(500)
        assert page.locator('#camNflSemana .cam-dl').is_visible() and page.locator('.cam-templo:visible').count() == 0, f'{where}: Hoy NFL'
        page.evaluate("() => camSectionTabs.select('semana')"); page.wait_for_timeout(500)
        st = page.evaluate(STATE); tidy(st, where)
        assert st['options'][0]['name'] == first and len(st['rows']) == 2, f'{where}: {st["rows"]} {st["options"]}'
        assert not page.locator('#camNflDayNav').is_visible(), f'{where}: la barra de días sobra'
        page.click('#camNflSemana .cam-tp-day >> nth=0'); page.wait_for_timeout(400)
        st = page.evaluate(STATE)
        assert st['options'][0]['name'] == 'Texans' and not st['rows'] and not page.locator('#camNflGames').is_visible(), f'{where}: queda una caja vacía {st["rows"]}'
        shot(page, f'nfl-quiniela-{width}-{"noche" if dark else "dia"}')
        # Ir a un partido desde Inicio o el perfil: su día y, si es el del templo, el templo.
        page.evaluate("() => camNflQuiniela.focus('n3')"); page.wait_for_timeout(600)
        assert 'Packers' in str(page.evaluate(STATE)['options']) or 'Bills' in str(page.evaluate(STATE)['options']), f'{where}: focus'
        # Si falla al guardar, lo dice y no se marca nada.
        page.evaluate("() => { window.__fake.failNext = true; }"); page.click('#camNflSemana .cam-tp-side >> nth=1'); page.wait_for_timeout(500)
        st = page.evaluate(STATE)
        assert not any(o['on'] for o in st['options']) and 'Sin conexión' in st['hint'] and 'Guardado' not in st['hint'], f'{where}: fallo {st["hint"]}'
        assert not page.errors, f'{where}: {page.errors}'

PAST = '2020-01-01T18:00:00Z'
F_LIVE = {'status': 'live', 'home_score': 1, 'away_score': 2, 'picks_open': False}
F_FINAL = {'status': 'final', 'home_score': 1, 'away_score': 2, 'outcome': 'away', 'picks_open': False}


def one(data, sport, tab='semana'):
    with opened(data) as page:
        st = go(page, sport, tab); tidy(st, str(data)[:60])
        assert not page.errors, page.errors
        return st


# En juego: los goles en las columnas y el pick en dorado; ya no se puede tocar.
st = one({'ft': {'9001': F_LIVE}, 'ftPicks': [['9001', 'away']]}, 'Fútbol')
# 26 dic 2026: como en NFL, el que está en juego no tapa a los que aún se pueden elegir.
assert st['state'] == 'open' and [o['name'] for o in st['options']][::2] == ['Valencia', 'Atlético Madrid'], st
st = one({'ftAll': F_LIVE, 'ftPicks': [['9001', 'away']]}, 'Fútbol')
assert st['state'] == 'live' and [o['score'] for o in st['options']] == ['1', None, '2'] and st['when'] == 'En juego' and st['options'][2]['on'] and st['options'][0]['tag'] == 'DIV' and st['title'] == '¿Quién gana?', st
# Terminado y acertado; terminado y fallado: el oro es solo para el acierto.
st = one({'ftAll': F_FINAL, 'ftPicks': [['9001', 'away']]}, 'Fútbol')
assert st['state'] == 'final' and st['title'] == '¿Quién ganó?' and st['options'][2]['on'] and st['options'][0]['dim'] and st['hint'].startswith('Acertaste'), st
st = one({'ftAll': F_FINAL, 'ftPicks': [['9001', 'home']]}, 'Fútbol')
assert not any(o['on'] for o in st['options']) and st['options'][0]['dim'] and st['options'][0]['sub'] == 'Tu pick' and not st['options'][2]['dim'] and st['hint'] == 'Elegiste Barcelona.', st
st = one({'nflAll': {'status': 'live', 'home_score': 17, 'away_score': 24, 'picks_open': False}, 'nflPicks': [['n4', 'SF']]}, 'NFL')
assert st['state'] == 'live' and [o['score'] for o in st['options']] == ['24', '17'], st
# Cerrado con la jornada en marcha, sin cuotas y sin partidos.
st = one({'ftAll': {'picks_open': False, 'kickoff': PAST}, 'ftPicks': [['9001', 'draw']]}, 'Fútbol')
assert st['state'] == 'closed' and st['options'][1]['on'] and 'pronósticos cerrados' in st['hint'], st
st = one({'nflAll': {'picks_open': False, 'odds_locked_at': None}}, 'NFL')
assert st['state'] == 'closed' and st['hint'] == 'Se abre cuando lleguen las cuotas.' and all(o['tag'] == 'DIV' for o in st['options']), st
st = one({'noFootball': True}, 'Fútbol')
assert st['state'] == 'empty' and not st['options'] and st['message'] == 'Todavía no hay partidos de esta competición.' and len(st['cells']) == 4, st

# Admin: el partido del templo conserva sus controles en la lista.
with opened() as page:
    go(page, 'NFL', 'semana')
    assert page.locator('#camNflGames .cam-nfl-admin-game').count() == 0
    page.evaluate("() => { currentAdmin = {id: 'u-1'}; window.dispatchEvent(new Event('cam:admin-state-change')); camNflQuiniela.selectDay(camNflQuiniela.snapshot().day); }"); page.wait_for_timeout(400)
    assert page.locator('#camNflGames .is-featured .cam-nfl-admin-game').is_visible() and not page.locator('#camNflGames .is-featured .cam-nfl-sides').is_visible(), 'admin: faltan los controles del destacado'

# Ordenador: el templo no se estira y sus partidos van al lado, uno por fila.
for sport in ('NFL', 'Fútbol'):
    with opened(width=1366, dark=sport == 'NFL') as page:
        st = go(page, sport)
        wide = page.evaluate("() => document.querySelector('.cam-templo:not(.is-bar)').getBoundingClientRect().width") if sport == 'Fútbol' else page.evaluate("() => document.querySelector('#camNflSemana .cam-templo').getBoundingClientRect().width")
        assert wide <= 460 and st['over'] <= 0 and not st['cut'] and st['state'] == 'open', f'1366 {sport}: {wide} {st}'
        shot(page, f'escritorio-{sport}')
        assert not page.errors, page.errors
print('templo: OK')
