"""Chefs: tabla de liga y El Olimpo (22 dic 2026) sobre la página completa (Chromium + Supabase falso).
Uso: python3 -B tests/chefs-liga.py [--shots DIR]
Comprueba en 320/390/900/1366 px, día y noche:
  · Mejores: 1.º–10.º; Peores: del último hacia arriba, con su puesto real y sin otra llamada;
  · J · A · F · Pts, últimos 5 y zonas (verde sube, rojo baja; solo en el mes);
  · los nombres se leen enteros: sin «…», y solo se parten tras un guion bajo;
  · tocar una fila despliega su mejor Pick (en Peores, el que se le quemó) y «Ver perfil»;
  · El Olimpo: tres columnas, la I más alta; tocar una cambia los tres Picks de debajo;
  · Histórico, «Tú» (dentro, fuera y sin llegar al mínimo), mes recién empezado y error;
  · sin desplazamiento horizontal, controles de 44 px y sin errores.
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
U = lambda n: '%08d-0000-4000-8000-000000000000' % n
NAMES = ['madridista_en_serie', 'reddevil_77', 'cityzen_10', 'cule_1899', 'colchonero_sur', 'gunner_norte', 'greenbay_12',
         'fly_eagles', 'sf_49ers', 'flock_baltimore', 'kingdom_chiefs', 'tribuna_azteca', 'buffalo_mafia', 'bianconera_7']


def pick(n, odds, *legs, day='2026-12-20', points=None):
    return {'id': U(n), 'title': 'Pick ' + str(n), 'american_odds': odds, 'event_date': day,
            'points': (odds / 100 if odds > 0 else 100 / -odds) if points is None else points,
            'legs': [{'event': e, 'selection': 'Ganador del partido: ' + s, 'sport': 'NFL'} for e, s in legs]}


def table(period='month', me=None, total=14, mine=None):
    rows = []
    for i, name in enumerate(NAMES[:total]):
        pos, won = i + 1, max(1, 6 - i // 3)
        rows.append({'position': pos, 'user_id': U(pos), 'username': name, 'played': 9, 'won': won, 'lost': 9 - won,
                     'points': round(6.25 - i * .87, 2), 'mine': mine == pos,
                     'zone': None if period == 'all' else 'ascenso' if pos <= 3 else 'descenso' if pos > 12 else None,
                     'form': ['lost', 'won', 'won', 'won', 'lost'],
                     'best': [pick(100 * pos + k, o, *l) for k, (o, l) in enumerate([
                         (692 - pos, [('Tampa Bay Buccaneers vs. New Orleans Saints', 'New Orleans Saints'), ('Carolina Panthers vs. Cincinnati Bengals', 'Carolina Panthers')]),
                         (-104, [('Minnesota Vikings vs. Carolina Panthers', 'Minnesota Vikings')]),
                         (-123, [('Buffalo Bills vs. Chicago Bears', 'Buffalo Bills')])][:3 if pos <= 3 else 1])],
                     'burnt': pick(100 * pos + 9, -186, ('Philadelphia Eagles vs. Indianapolis Colts', 'Philadelphia Eagles'), points=-1)})
    return {'period': period, 'month': '2026-12-01', 'required': 5, 'total': total, 'rows': rows, 'me': me}


def fake(month, history=None, user=None):
    return ('window.__fake.user=' + json.dumps(user) + ';window.__fake.rpc=Object.assign(window.__fake.rpc||{},{cam_chef_table:a=>(a.p_period==="month"?'
            + json.dumps(month) + ':' + json.dumps(history or {'data': table('all'), 'error': None}) + ')});')


ok = lambda data: {'data': data, 'error': None}
CALLS = "window.__fake.calls.filter(c=>c.rpc==='cam_chef_table').length"
READ = """() => { const root = document.getElementById('camChefsLiga'), vis = e => !!e && e.getClientRects().length > 0;
  const q = s => [...root.querySelectorAll(s)], items = q('#cpLeaderboard > .cam-cl-item');
  return {
    overflow: document.documentElement.scrollWidth - innerWidth,
    pos: items.map(i => +i.querySelector('.cam-cl-pos').textContent),
    zones: items.map(i => i.dataset.zone || ''),
    names: items.map(i => i.querySelector('.cam-cl-name').textContent),
    // Cada palabra del nombre ocupa una sola línea y cabe en su hueco.
    whole: q('.cam-cl-row .cam-cl-word, .cam-ol-label .cam-cl-word').filter(vis).every(w => w.getClientRects().length === 1),
    clipped: q('.cam-cl-name').filter(vis).filter(n => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline').length,
    nameSize: Math.min(...q('.cam-cl-row .cam-cl-name').map(n => parseFloat(getComputedStyle(n).fontSize))),
    pts: items.map(i => i.querySelector('.cam-cl-pts').textContent),
    form: items.every(i => i.querySelectorAll('.cam-cl-form i').length === 5),
    more: q('.cam-cl-more').filter(vis).map(m => m.innerText),
    small: q('button, a.cam-cl-pick, summary').filter(vis).filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.className || b.id || b.textContent),
    olimpo: vis(document.getElementById('camOlimpo')),
    columns: ['1', '2', '3'].map(n => Math.round(root.querySelector('.cam-ol-god.is-' + n + ' .cam-ol-column')?.getBoundingClientRect().height || 0)),
    order: ['2', '1', '3'].map(n => Math.round(root.querySelector('.cam-ol-god.is-' + n)?.getBoundingClientRect().left || 0)),
    godPicks: q('#camOlimpoPicks > li').map(l => l.innerText.replace(/\\n+/g, ' | ')),
    godTitle: document.getElementById('camOlimpoPicksTitle').textContent,
    legend: q('#cpChefLegend [data-legend]').filter(vis).length,
    me: vis(document.getElementById('cpChefMe')) ? document.getElementById('cpChefMe').innerText : null,
    mine: items.filter(i => i.dataset.mine).length,
    empty: root.querySelector('.cam-cl-empty')?.innerText || null,
    pressed: q('[aria-pressed="true"]').map(b => b.textContent.trim()).slice(0, 2),
    league: root.querySelector('[data-cam-league-slot] .cam-league-entry')?.textContent || null,
  }; }"""


def visit(page):
    page.goto(page.url.split('?')[0] + '?s=picks&v=chefs', wait_until='load'); page.wait_for_timeout(1800)


for width in (320, 390, 900, 1366):
    for dark in (False, True):
        where = f'{width}-{"noche" if dark else "dia"}'
        with fp.full_page(fake(ok(table())), dark=dark, width=width, height=900, scale=2) as page:
            visit(page)
            st = page.evaluate(READ)
            assert st['pos'] == list(range(1, 11)) and st['names'] == NAMES[:10], f'{where}: Mejores 1–10 {st["pos"]}'
            assert st['zones'][:4] == ['ascenso'] * 3 + [''] and st['legend'] == 2, f'{where}: zonas {st["zones"]}'
            assert st['pts'][0] == '+6.3' and st['pts'][9] == '−1.6' and st['form'], f'{where}: puntos {st["pts"]}'
            assert st['whole'] and not st['clipped'] and st['nameSize'] >= 13, f'{where}: nombres enteros {st}'
            assert st['pressed'] == ['Mejores', 'Diciembre'] and st['league'] == 'Liga CAM ›', f'{where}: {st["pressed"]} {st["league"]}'
            assert st['more'] == [] and not st['small'] and st['overflow'] <= 0, f'{where}: recogido, 44 px y sin desborde {st["small"]} {st["overflow"]}'
            assert st['olimpo'] and st['columns'][0] > st['columns'][1] > st['columns'][2] > 40 and st['order'] == sorted(st['order']), f'{where}: Olimpo {st["columns"]} {st["order"]}'
            assert st['godTitle'].endswith(NAMES[0]) and len(st['godPicks']) == 3 and 'New Orleans Saints + Carolina Panthers' in st['godPicks'][0], f'{where}: {st["godPicks"]}'
            assert '¿Y tú?' in st['me'] and '5 Picks' in st['me'], f'{where}: sin sesión {st["me"]}'
            if SHOTS:
                page.locator('#camChefsLiga').screenshot(path=f'{SHOTS}/chefs-{where}.png')
            # Fila, Olimpo y Peores: nada de esto vuelve a pedir datos.
            calls = page.evaluate(CALLS)
            page.click('#cpLeaderboard .cam-cl-row >> nth=1'); page.click('.cam-ol-god.is-3'); page.wait_for_timeout(120)
            st = page.evaluate(READ)
            assert len(st['more']) == 1 and 'Su mejor Pick' in st['more'][0] and '+690' in st['more'][0] and 'Ver perfil' in st['more'][0], f'{where}: fila {st["more"]}'
            assert st['godTitle'].endswith(NAMES[2]), f'{where}: Olimpo · III {st["godTitle"]}'
            page.click('[data-chef-view="worst"]'); page.wait_for_timeout(120)
            page.click('#cpLeaderboard .cam-cl-row >> nth=0')
            st = page.evaluate(READ)
            assert st['pos'] == list(range(14, 4, -1)) and st['zones'][:3] == ['descenso', 'descenso', ''], f'{where}: Peores {st["pos"]} {st["zones"]}'
            assert 'El que se le quemó' in st['more'][0] and '−186' in st['more'][0] and st['olimpo'], f'{where}: quemado {st["more"]}'
            assert page.evaluate(CALLS) == calls, f'{where}: Mejores / Peores no piden datos'
            page.click('#cpRankHistory'); page.wait_for_timeout(300)
            st = page.evaluate(READ)
            assert set(st['zones']) == {''} and st['legend'] == 0 and st['pressed'][1] == 'Histórico', f'{where}: histórico sin zonas {st["zones"]}'
            page.click('.cam-cl-pick >> nth=0'); page.wait_for_timeout(250)
            assert 'pick=' in page.url, f'{where}: el Pick abre su ficha {page.url}'
            assert not page.errors, f'{where}: errores {page.errors}'

USER = {'id': U(12), 'email': 'x@y.z', 'is_anonymous': False}
CASES = [
    ('fuera del top', ok(table(me={'played': 9, 'position': 12}, mine=12)), USER, lambda s: s['me'] and 'tribuna_azteca' in s['me'] and s['mine'] == 0),
    ('dentro del top', ok(table(me={'played': 9, 'position': 2}, mine=2)), USER, lambda s: s['me'] is None and s['mine'] == 1),
    ('sin llegar', ok(table(me={'played': 4, 'position': None})), USER, lambda s: 'Te falta 1 Pick resuelto' in s['me']),
    ('mes recién empezado', ok(table(total=0)), None, lambda s: s['pressed'][1] == 'Histórico' and len(s['pos']) == 10 and s['olimpo']),
    ('error', {'data': None, 'error': {'message': 'sin red'}}, None, lambda s: 'Reintentar' in s['empty'] and not s['olimpo'] and s['me'] is None),
]
for name, month, user, test in CASES:
    with fp.full_page(fake(month, user=user), dark=True, width=390, scale=1) as page:
        visit(page)
        st = page.evaluate(READ)
        assert test(st), f'{name}: {st}'
        if name == 'mes recién empezado':
            page.click('#cpRankMonth'); page.wait_for_timeout(250)
            st = page.evaluate(READ)
            assert 'todavía nadie llega a 5' in st['empty'] and not st['olimpo'], f'{name}: vacío {st["empty"]}'
        assert not page.errors, f'{name}: errores {page.errors}'
print('PASS: Chefs · tabla de liga y El Olimpo (320/390/900/1366, día y noche), nombres enteros, tu puesto, mes vacío y error.')
