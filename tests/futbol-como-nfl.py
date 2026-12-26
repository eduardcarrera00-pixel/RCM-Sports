"""Fútbol › Hoy con el formato de NFL (26 dic 2026, pedido de Eduard).

  · lo elegido lleva ✓ y, al elegir, sale «Tu jornada»: la misma barra, plegada, que en NFL;
  · se abre con los días, sigue abierta y con el foco al repintar, y cambiar de liga la cierra;
  · mientras quede un partido por elegir, el del boleto es uno de esos, aunque haya uno más conocido en juego;
  · una liga sin nada por elegir lleva papel con «Elige en la Premier», que cambia de liga ahí mismo;
    si no queda nada en ninguna, sin papel; en una liga en pausa (Liga MX), sin barra;
  · 48 px de alto y sin desborde a 320, 390 y en el ordenador, de día y de noche.

Uso: python3 -B tests/futbol-como-nfl.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
DATA = re.search(r'DATA = r"""(.*?)"""', (ROOT / 'tests/nfl-futbol-hoy.py').read_text(encoding='utf-8'), re.S).group(1)
USER = "window.__fake.user=" + json.dumps({'id': '99999999-0000-4000-8000-000000000001', 'email': 'ana@example.test', 'user_metadata': {'username': 'ana_prueba'}}) + ";"
# Partidos: [liga, local, visitante, horas]. Con horas negativas, en juego (-1) o terminado (menos de -4).
WEEK = r"""
(() => { const F = window.__fake, T = F.tables, iso = h => new Date(Date.now() + h * 36e5).toISOString();
  const names = {NEW: ['Newcastle United', 'Newcastle'], MNC: ['Manchester City', 'Man City'], RMA: ['Real Madrid', 'Real Madrid'], BAR: ['Barcelona', 'Barcelona'], BOU: ['AFC Bournemouth', 'Bournemouth'], NFO: ['Nottingham Forest', 'Nottm Forest'], FUL: ['Fulham', 'Fulham'], BRE: ['Brentford', 'Brentford'], CAZ: ['Cruz Azul', 'Cruz Azul'], GDL: ['Guadalajara', 'Guadalajara']};
  T.cam_football_teams = Object.entries(names).map(([id, n]) => ({id, name: n[0], short_name: n[1], abbreviation: id, logo: ''}));
  T.cam_football_games = %s.map(([competition, home_id, away_id, h], i) => ({id: 'f' + i, competition, season: 2026, matchday: 26, home_id, away_id, kickoff: iso(h), odds_locked_at: iso(-100),
    points_home: 2, points_draw: 2, points_away: 2, picks_open: h > 0, status: h > 0 ? 'scheduled' : h > -4 ? 'live' : 'final', ...(h < 0 ? {home_score: 2, away_score: 1} : {}), ...(h < -4 ? {outcome: 'home'} : {})}));
  const pick = (id, value) => ({game_id: id, user_id: F.user?.id, pick: value, awarded_points: 0, settled_at: null});
  T.cam_football_picks = %s.map(i => pick('f' + i, 'home'));
  F.rpc.cam_football_save_pick = a => { T.cam_football_picks = T.cam_football_picks.filter(p => p.game_id !== a.p_game_id).concat(pick(a.p_game_id, a.p_pick)); return {data: true, error: null}; };
})();
"""
SEE = """() => { const root = document.querySelector('#camFootballSemana .cam-dl'), box = root.querySelector('.cam-ns-next'), bar = box?.querySelector('summary'), next = root.querySelector('.cam-dl-next');
  const all = s => [...root.querySelectorAll(s)].filter(n => n.getClientRects().length);
  return { title: root.querySelector('h2').textContent, teams: all('.cam-dl-side').map(n => n.dataset.team), picks: all('.cam-dl-pick').map(n => n.textContent.replace(/\\u00a0/g, ' ')), hint: root.querySelector('.cam-ns-hint')?.textContent || null,
    paper: !!root.querySelector('.cam-dl-stub'), text: bar?.querySelector('.cam-ns-next-left').textContent || null, done: bar?.style.getPropertyValue('--done') || null, open: !!box?.open, height: (bar || next)?.getBoundingClientRect().height,
    days: all('.cam-ns-day').map(n => n.querySelector('.cam-ns-day-status').textContent), next: next?.textContent || null, focus: !!bar && document.activeElement === bar,
    cut: all('.cam-dl-pick, .cam-ns-next-left, .cam-dl-next').filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent), over: document.documentElement.scrollWidth - innerWidth }; }"""

def hoy(games, picks=(), user=True, **kw):
    return fp.full_page(BASE + DATA + (USER if user else 'window.__fake.user=null;') + WEEK % (json.dumps(games), json.dumps(list(picks))), touch=kw.get('width', 390) < 800, **kw)
def go(page, league=None):
    page.evaluate('() => { filterByCategory("Fútbol"); camSectionTabs.select("hoy"); }'); page.wait_for_timeout(1200)
    if league: page.evaluate('id => camFootballQuiniela.selectCompetition(id)', league); page.wait_for_timeout(400)
    page.locator('#camFootballSemana .cam-dl').wait_for(state='visible')
def shot(page, name):
    if SHOTS: page.locator('#camFootballSemana .cam-dl').screenshot(path=str(SHOTS / f'{name}.png'))
def ok(s, where): assert s['height'] == 48 and not s['cut'] and s['over'] <= 0, f'{where}: {s}'

PREMIER = [['premier', 'NEW', 'MNC', 24], ['premier', 'BOU', 'NFO', 48], ['premier', 'FUL', 'BRE', 48]]
MX = [['ligamx', 'CAZ', 'GDL', -300]]
for width, dark in ((390, True), (390, False), (320, True), (320, False), (1366, True)):
    where = f'{width} {"noche" if dark else "día"}'
    with hoy(PREMIER + MX, width=width, dark=dark) as page:
        go(page)
        s = page.evaluate(SEE); assert s['text'] is None and s['picks'] == ['Newcastle', 'Empate', 'Man City'], f'{where}: antes de elegir {s}'
        page.locator('.cam-dl-pick').first.click(); page.wait_for_timeout(800)
        s = page.evaluate(SEE); ok(s, where)
        assert s['picks'] == ['Newcastle ✓', 'Empate', 'Man City'] and s['hint'] == 'Guardado' and s['text'] == 'Te faltan 2 partidos' and s['done'] == '33%' and not s['open'] and not s['days'], f'{where}: {s}'
        shot(page, f'premier-{width}-{"noche" if dark else "dia"}')
        page.locator('.cam-ns-next-bar').click(); page.wait_for_timeout(200)
        page.locator('.cam-ns-next-bar').focus(); page.evaluate('() => camFootballSemana.render()'); page.wait_for_timeout(200)
        s = page.evaluate(SEE); assert s['open'] and s['focus'] and s['days'] == ['1 de 1', '0 de 2'] and s['over'] <= 0, f'{where}: abierta {s}'
        page.locator('.cam-football-league[data-competition="ligamx"]').first.click(); page.wait_for_timeout(500)
        s = page.evaluate(SEE); ok(s, where)
        assert s['title'] == '¿Quién ganó?' and s['paper'] and not s['picks'] and s['hint'] == 'No elegiste en este partido.' and s['next'] == 'Elige en la Premier' and s['text'] is None, f'{where}: Liga MX {s}'
        shot(page, f'ligamx-{width}-{"noche" if dark else "dia"}')
        page.locator('.cam-dl-next').click(); page.wait_for_timeout(500)
        s = page.evaluate(SEE); assert s['picks'][0] == 'Newcastle ✓' and not s['open'], f'{where}: el salto no abre la Premier {s}'
        assert page.evaluate('() => document.activeElement.dataset.competition') == 'premier', f'{where}: se pierde el foco'
        page.locator('.cam-ns-next-bar').click(); page.locator('.cam-ns-day').last.click(); page.wait_for_timeout(600)
        assert page.evaluate('() => [document.body.dataset.camTab, document.activeElement.dataset.gameId || null]') == ['semana', 'f1'], f'{where}: el día no lleva a su partido'
        assert not page.errors, page.errors

# Un clásico en juego no tapa el partido que aún se puede elegir; sale en «En juego».
with hoy([['laliga', 'RMA', 'BAR', -1], ['laliga', 'FUL', 'BRE', 24]]) as page:
    go(page, 'laliga'); s = page.evaluate(SEE)
    assert s['teams'] == ['FUL', 'BRE'] and s['picks'] and '1 partido' in page.locator('#camFootballSemana .cam-ns-live-toggle').inner_text(), s
# Todo en juego: el más conocido, con su marcador, y el paso a la otra liga.
with hoy([['laliga', 'RMA', 'BAR', -1], ['laliga', 'FUL', 'BRE', -1]] + PREMIER, [0]) as page:
    go(page, 'laliga'); s = page.evaluate(SEE)
    assert s['teams'] == ['RMA', 'BAR'] and s['hint'] == 'Tu pick: Real Madrid' and s['next'] == 'Elige en la Premier', s
# Con todo elegido: jornada completa, y desde la liga terminada no hay adónde mandar.
with hoy(PREMIER + MX, [0, 1, 2, 3]) as page:
    go(page); s = page.evaluate(SEE); assert s['text'] == 'Jornada completa ✓' and s['done'] == '100%', s
    go(page, 'ligamx'); s = page.evaluate(SEE); assert not s['paper'] and s['next'] is None and s['hint'] == 'Acertaste: Cruz Azul.', s
# Liga MX en pausa: se puede elegir el partido, pero sin barra (no tiene lista en Quiniela).
with hoy([['ligamx', 'CAZ', 'GDL', 24], ['ligamx', 'GDL', 'CAZ', 48]], [0, 1]) as page:
    go(page, 'ligamx'); s = page.evaluate(SEE); assert len(s['picks']) == 3 and s['text'] is None, s
# Sin cuenta, igual: se guarda en el teléfono.
with hoy(PREMIER, user=False) as page:
    go(page); page.locator('.cam-dl-pick').nth(1).click(); page.wait_for_timeout(600)
    s = page.evaluate(SEE); assert s['picks'][1] == 'Empate ✓' and s['hint'].startswith('Guardado en') and s['text'] == 'Te faltan 2 partidos', s
    assert not page.errors, page.errors
print('futbol-como-nfl: OK')
