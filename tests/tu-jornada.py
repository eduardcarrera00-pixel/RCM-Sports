"""NFL › Hoy · «Tu jornada» plegada en una barra (25 dic 2026, pedido de Eduard).

  · cerrada: solo cuántos partidos faltan por elegir, con el dorado en proporción a lo elegido;
  · un toque la abre con los días; sigue abierta y con el foco al repintar, y otro toque la cierra;
  · al elegir baja la cuenta; con todo elegido, «Jornada completa ✓»;
  · lo que empezó sin elección no cuenta como pendiente; antes de elegir el partido, no sale;
  · 48 px de alto, sin desborde y contraste de sobra, a 320 y 390, de día y de noche.

Uso: python3 -B tests/tu-jornada.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
DATA = re.search(r'DATA = r"""(.*?)"""', (ROOT / 'tests/nfl-futbol-hoy.py').read_text(encoding='utf-8'), re.S).group(1)
USER = "window.__fake.user=" + json.dumps({'id': '99999999-0000-4000-8000-000000000001', 'email': 'ana@example.test', 'user_metadata': {'username': 'ana_prueba'}}) + ";"
WEEK = r"""
(() => { const F = window.__fake, T = F.tables, iso = h => new Date(Date.now() + h * 36e5).toISOString();
  const teams = 'BUF DEN HOU PHI CIN IND SF KC NYG DET DAL WAS CHI GB MIA NE LAR SEA NYJ TEN'.split(' ');
  const pick = (id, team) => ({game_id: id, user_id: F.user.id, team_id: team, awarded_points: 0, settled_at: null});
  T.cam_nfl_games = %s.map((h, i) => ({id: 'n' + i, week: 16, season: 2026, status: h < 0 ? 'live' : 'scheduled', picks_open: h >= 0, odds_locked_at: iso(-100), points_home: 2, points_away: 2,
    away_id: teams[2 * i], home_id: teams[2 * i + 1], kickoff: iso(h), ...(h < 0 ? {away_score: 7, home_score: 3} : {})}));
  T.cam_nfl_picks = %s.map(i => pick('n' + i, teams[2 * i]));
  F.rpc.cam_nfl_save_pick = a => { T.cam_nfl_picks = T.cam_nfl_picks.filter(p => p.game_id !== a.p_game_id).concat(pick(a.p_game_id, a.p_team_id)); return {data: true, error: null}; };
})();
"""
SEE = """() => { const box = document.querySelector('.cam-dl .cam-ns-next'); if (!box) return null;
  const bar = box.querySelector('summary'), text = bar.querySelector('.cam-ns-next-left'), r = bar.getBoundingClientRect(), chips = [...box.querySelectorAll('.cam-ns-day')].filter(n => n.getClientRects().length);
  return { text: text.textContent, said: bar.textContent, done: bar.style.getPropertyValue('--done'), open: box.open, height: r.height, ink: getComputedStyle(text).color, days: chips.map(n => n.textContent),
    small: chips.filter(n => n.getBoundingClientRect().height < 44).length, over: document.documentElement.scrollWidth - innerWidth, cut: text.scrollWidth > text.clientWidth + 1, focus: document.activeElement === bar }; }"""

def hoy(hours, picks, **kw):
    return fp.full_page(BASE + DATA + USER + WEEK % (json.dumps(hours), json.dumps(picks)), touch=True, **kw)
def go(page):
    page.evaluate('() => { filterByCategory("NFL"); camSectionTabs.select("hoy"); }'); page.wait_for_timeout(1200)
    page.locator('#camNflSemana .cam-dl').wait_for(state='visible')
def shot(page, name):
    if SHOTS: page.locator('#camNflSemana .cam-dl').screenshot(path=str(SHOTS / f'{name}.png'))

DAYS = [24, 48, 48, 48, 72]
for width, dark in ((390, True), (390, False), (320, True), (320, False)):
    where = f'{width} {"noche" if dark else "día"}'
    with hoy(DAYS, [0], width=width, dark=dark) as page:
        go(page)
        assert page.evaluate(SEE) is None, f'{where}: sale antes de elegir el partido'
        page.locator('.cam-dl-pick').first.click(); page.wait_for_timeout(800)
        s = page.evaluate(SEE)
        assert s['text'] == 'Te faltan 3 partidos' and s['said'] == 'Tu jornada: Te faltan 3 partidos' and s['done'] == '40%' and not s['open'] and not s['days'], f'{where}: {s}'
        assert s['height'] == 48 and s['ink'] == 'rgb(2, 27, 67)' and s['over'] <= 0 and not s['cut'], f'{where}: {s}'
        shot(page, f'cerrada-{width}-{"noche" if dark else "dia"}')
        page.locator('.cam-ns-next-bar').click(); page.wait_for_timeout(200)
        s = page.evaluate(SEE)
        assert s['open'] and [re.sub(r'^\D+', '', d) for d in s['days']] == ['1 de 1', '1 de 3', '0 de 1'] and not s['small'] and s['over'] <= 0, f'{where}: {s}'
        shot(page, f'abierta-{width}-{"noche" if dark else "dia"}')
        page.locator('.cam-ns-next-bar').focus(); page.evaluate('() => camNflSemana.render()'); page.wait_for_timeout(200)
        s = page.evaluate(SEE); assert s['open'] and s['focus'], f'{where}: se cierra o pierde el foco al repintar {s}'
        page.locator('.cam-ns-next-bar').click(); page.wait_for_timeout(200)
        page.evaluate('() => camNflSemana.render()'); page.wait_for_timeout(200)
        assert not page.evaluate(SEE)['open'], f'{where}: no se queda cerrada'
        page.locator('.cam-ns-next-bar').click(); page.locator('.cam-ns-day').last.click(); page.wait_for_timeout(500)
        assert page.evaluate('() => document.body.dataset.camTab') == 'semana', f'{where}: el día no lleva a la quiniela'
        assert not page.errors, page.errors

for hours, picks, text, done, days in (([24, 48, 48], [0, 1, 2], 'Jornada completa ✓', '100%', 2), ([24, 48, 48], [0, 1], 'Te falta 1 partido', '67%', 2), ([-.05, 48], [1], 'No quedan partidos por elegir', '100%', 2), ([48, 48], [0, 1], 'Jornada completa ✓', '100%', 1)):
    with hoy(hours, picks, dark=True) as page:
        go(page)
        s = page.evaluate(SEE); assert s and s['text'] == text and s['done'] == done, f'{hours} {picks}: {s}'
        page.locator('.cam-ns-next-bar').click(); page.wait_for_timeout(200)
        assert len(page.evaluate(SEE)['days']) == days, f'{hours} {picks}: días'
        assert not page.errors, page.errors
with hoy([24, 48, 48], [0, 1, 2], width=1366) as page:
    page.evaluate('() => filterByCategory("NFL")'); page.wait_for_timeout(1200)
    s = page.evaluate(SEE); assert s['text'] == 'Jornada completa ✓' and s['height'] == 48 and not s['open'], f'ordenador: {s}'
    shot(page, 'ordenador')
print('tu-jornada: OK')
