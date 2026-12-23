"""Quinielas NFL y Fútbol: la tabla de Chefs y El Olimpo (22 dic 2026) sobre la página completa (Chromium + Supabase falso).
Uso: python3 -B tests/quiniela-tabla.py [--shots DIR]
Comprueba en 320/390/1366 px, día y noche:
  · mismo diseño que Chefs: fuente, color y medidas de título, selector, filas y columnas del Olimpo;
  · abre en Histórico; Mejores 1.º–10.º (cinco en el teléfono), «Ver los N», Peores solo con quien juega y sin los tres primeros;
  · Diciembre con zonas (verde sube, rojo baja) y sin zonas cuando la liga no las trae;
  · nombres enteros, también «marcoramireztrejo12» y en El Olimpo;
  · fila: su acierto más improbable (en Peores, el favorito que le falló), % y distancia al 1.º;
  · El Olimpo: tres columnas, el acierto más improbable y los últimos; sin improbable, solo los últimos;
  · Fútbol: sigue a la liga que se juega y cambia de liga en la tabla, con «Todas»;
  · «Tú» dentro, fuera y sin partidos; vacío, error y reintento; 44 px y sin desplazamiento horizontal.
"""
import importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
U = lambda n: '%08d-0000-4000-8000-000000000000' % n
NAMES = ['eduardcarrera00', 'marcoramireztrejo12', 'adrianmendozac27', 'kingdom_chiefs', 'fly_eagles', 'flock_baltimore', 'buffalo_mafia',
         'sf_49ers', 'colchonero_sur', 'cule_1899', 'madridista_en_serie', 'bianconera_7', 'reddevil_77', 'gunner_norte']


def line(n, pick, home, away, score, odds, chance, sport='nfl'):
    return {'id': str(n), 'competition': sport, 'pick': pick, 'home': home, 'away': away, 'home_score': score[0], 'away_score': score[1],
            'day': '2026-12-21', 'odds': odds, 'chance': chance}


def table(sport='nfl', period='all', competition=None, mine=None, total=14, signed=False, zones=True):
    nfl = sport == 'nfl'
    rare = line(1, 'away', 'Kansas City Chiefs', 'New England Patriots', (20, 23), 415, 19) if nfl else line(1, 'draw', 'Man City', 'Aston Villa', (3, 3), 320, 22, competition or 'premier')
    last = [line(10 + i, 'home', a, b, (28, 7), o, 70) for i, (a, b, o) in enumerate([('Green Bay Packers', 'Miami Dolphins', -1320), ('Los Angeles Rams', 'Dallas Cowboys', -262), ('Arizona Cardinals', 'New York Jets', None)])]
    rows = []
    for i, name in enumerate(NAMES[:total]):
        pos, won = i + 1, 84 - 5 * i
        rows.append({'position': pos, 'user_id': U(pos), 'username': name, 'played': 122 - i, 'won': won, 'lost': 122 - i - won, 'points': 168 - 10 * i,
                     'accuracy': round(100 * won / (122 - i), 1), 'mine': mine == pos, 'regular': pos != 14,
                     'zone': None if period == 'all' or competition or not zones else 'ascenso' if pos <= 3 else 'descenso' if pos > 11 else None,
                     'form': ['won', 'won', 'lost', 'won', 'lost'], 'best': None if pos == 3 else rare, 'recent': last if pos <= 3 else None,
                     'burnt': line(3, 'away', 'New England Patriots', 'Buffalo Bills', (26, 24), -780, 85)})
    return {'sport': sport, 'period': period, 'competition': competition, 'month': '2026-12-01', 'total': total, 'rows': rows, 'signed': signed}


def fake(user=None, **kw):
    data = {f'{s}|{p}|{c or ""}': table(s, p, c, signed=bool(user), **kw) for s, c in [('nfl', None)] + [('football', c) for c in (None, 'laliga', 'premier', 'ligamx', 'champions')] for p in ('month', 'all')}
    return (BASE + 'window.__camIntroTest=true;window.__fake.user=' + json.dumps(user) + ';window.__fake.quiniela=' + json.dumps(data)
            + ';window.__fake.rpc=Object.assign(window.__fake.rpc||{},{cam_quiniela_table:a=>window.__fake.down?({data:null,error:{message:"sin red"}}):({data:window.__fake.quiniela[a.p_sport+"|"+a.p_period+"|"+(a.p_competition||"")],error:null})});')


CALLS = "window.__fake.calls.filter(c=>c.rpc==='cam_quiniela_table').map(c=>[c.args.p_sport,c.args.p_period,c.args.p_competition||''].join('|'))"
READ = """A => { const root = document.getElementById('cam' + A + 'Liga'), vis = e => !!e && e.getClientRects().length > 0;
  const q = s => [...root.querySelectorAll(s)], items = q('#cam' + A + 'Ranking > .cam-cl-item'), one = s => root.querySelector(s);
  return {
    overflow: document.documentElement.scrollWidth - innerWidth, heading: one('.cam-cl-head h3').textContent,
    pos: items.map(i => +i.querySelector('.cam-cl-pos').textContent), zones: items.map(i => i.dataset.zone || ''),
    pts: items.map(i => i.querySelector('.cam-cl-pts').textContent), form: items.every(i => i.querySelectorAll('.cam-cl-form i').length === 5),
    whole: q('.cam-cl-word').filter(vis).filter(w => w.getClientRects().length !== 1).map(w => w.textContent),
    more: q('.cam-cl-more').filter(vis).map(m => m.innerText.replace(/\\u00a0/g, ' ')),
    small: q('button, summary').filter(vis).filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.className || b.textContent),
    olimpo: vis(one('.cam-cl-olimpo')), sub: one('[data-ql="olimpo-sub"]').textContent,
    columns: ['1', '2', '3'].map(n => Math.round(one('.cam-ol-god.is-' + n + ' .cam-ol-column')?.getBoundingClientRect().height || 0)),
    odds: ['1', '2', '3'].map(n => one('.cam-ol-god.is-' + n + ' .cam-ol-odds')?.textContent || ''),
    god: one('[data-ql="god"]').innerText.replace(/\\u00a0/g, ' '),
    legend: q('[data-legend]').filter(vis).length, me: vis(one('[data-ql="me"]')) ? one('[data-ql="me"]').innerText : null,
    mine: items.filter(i => i.dataset.mine).length, empty: one('.cam-cl-empty')?.innerText || null,
    pressed: q('.cam-cl-board [aria-pressed="true"]').map(b => b.textContent.trim()), league: one('[data-cam-league-slot] .cam-league-entry')?.textContent || null,
    actions: q('.cam-ql-actions button').filter(vis).map(b => b.textContent),
  }; }"""
# Lo que hace que se vean iguales: estilo calculado de las piezas compartidas.
LOOK = """root => { const get = (q, keys) => { const c = getComputedStyle(document.querySelector(root + ' ' + q)); return keys.map(k => c[k]).join(' | '); };
  const box = ['backgroundColor', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'padding', 'minHeight'], text = ['fontFamily', 'fontSize', 'fontWeight', 'color'];
  return Object.fromEntries([...['.cam-cl-board', '.cam-cl-ticket', '.cam-cl-body', '.cam-cl-band', '.cam-cl-seg', '.cam-cl-seg [aria-pressed="true"]', '.cam-cl-row', '.cam-cl-crest', '.cam-cl-form i', '.cam-cl-olimpo', '.cam-ol-god.is-1 .cam-ol-column',
    '.cam-ol-god.is-2 .cam-ol-column', '.cam-ol-capital', '.cam-ol-base', '.cam-ol-picks', '.cam-cl-odds'].map(q => ['caja ' + q, get(q, box)]),
    ...['.cam-cl-head h3', '.cam-cl-seg [aria-pressed="true"]', '.cam-cl-seg [aria-pressed="false"]', '.cam-cl-period [aria-pressed="true"]', '.cam-league-entry', '.cam-cl-cols > :nth-child(2)', '.cam-cl-pos',
    '.cam-cl-rules summary', '.cam-ol-title h3', '.cam-cl-olimpo .cam-cl-band p', '.cam-ol-roman', '.cam-ol-odds', '.cam-ol-pts', '.cam-ol-picks h4', '.cam-cl-odds', '.cam-cl-pick-name', '.cam-cl-pick-meta'].map(q => ['texto ' + q, get(q, text)])]); }"""


def visit(page, sport):
    page.goto(page.url.split('?')[0] + ('?s=nfl' if sport == 'nfl' else '?s=futbol') + '&v=quiniela', wait_until='load'); page.wait_for_timeout(2300)
    return 'Nfl' if sport == 'nfl' else 'Football'


def click(page, A, selector):
    page.click(f'#cam{A}Liga {selector}'); page.wait_for_timeout(200)
    return page.evaluate(READ, A)


for width in (320, 390, 1366):
    for dark in (False, True):
        for sport in ('nfl', 'football'):
            where = f'{sport}-{width}-{"noche" if dark else "dia"}'
            # 22 dic 2026 (noche): en el teléfono, cinco puestos y las ligas solo en el friso del templo.
            phone = width < 761; first_rows = 5 if phone else 10
            with fp.full_page(fake(), dark=dark, width=width, height=900) as page:
                A = visit(page, sport)
                st = page.evaluate(READ, A)
                assert st['pos'] == list(range(1, first_rows + 1)) and st['pts'][0] == '168' and st['form'], f'{where}: Mejores {st["pos"]}'
                assert st['pressed'][-2:] == ['Histórico', 'Mejores'] and set(st['zones']) == {''} and st['legend'] == 0, f'{where}: abre en Histórico {st["pressed"]}'
                assert not st['whole'], f'{where}: nombres partidos {st["whole"]}'
                assert st['league'] == 'Liga CAM ›' and st['actions'] == ['Ver los 14', 'Compartir'], f'{where}: {st["league"]} {st["actions"]}'
                assert not st['small'] and st['overflow'] <= 0 and st['more'] == [], f'{where}: 44 px y sin desborde {st["small"]} {st["overflow"]}'
                assert st['olimpo'] and st['columns'][0] > st['columns'][1] > st['columns'][2] > 40, f'{where}: Olimpo {st["columns"]}'
                rare = 'Gana New England Patriots' if sport == 'nfl' else 'Empate'
                assert st['odds'] == (['+415', '+415', ''] if sport == 'nfl' else ['+320', '+320', '']), f'{where}: {st["odds"]}'
                assert 'Los aciertos de eduardcarrera00' in st['god'] and 'le daban' in st['god'] and rare in st['god'] and 'Los últimos' in st['god'] and '−1320' in st['god'] and '70 %' in st['god'], f'{where}: {st["god"]}'
                assert '¿Y tú?' in st['me'], f'{where}: {st["me"]}'
                if SHOTS: page.locator(f'#cam{A}Liga').screenshot(path=f'{SHOTS}/quiniela-{where}.png')
                calls = page.evaluate(CALLS)
                st = click(page, A, '.cam-ol-god.is-3')
                assert 'adrianmendozac27' in st['god'] and 'improbable' not in st['god'] and 'Los últimos' in st['god'], f'{where}: sin improbable {st["god"]}'
                st = click(page, A, '.cam-cl-row >> nth=1')
                assert 'Su acierto más improbable' in st['more'][0] and rare in st['more'][0] and '65 % de acierto · a 10 puntos del 1.º' in st['more'][0] and 'Ver perfil' in st['more'][0], f'{where}: fila {st["more"]}'
                st = click(page, A, '.cam-ql-more')
                assert st['pos'] == list(range(1, 15)) and st['actions'][0] == f'Ver solo los {first_rows} primeros', f'{where}: todos {st["pos"]}'
                st = click(page, A, '[data-ql-view="worst"]')
                assert st['pos'] == list(range(13, 3, -1)) and st['actions'] == ['Compartir'], f'{where}: Peores {st["pos"]}'
                st = click(page, A, '.cam-cl-row >> nth=0')
                assert 'El favorito que le falló' in st['more'][0] and '−780' in st['more'][0], f'{where}: {st["more"]}'
                assert page.evaluate(CALLS) == calls, f'{where}: Mejores / Peores no piden datos'
                click(page, A, '[data-ql-view="best"]')
                if sport == 'football':
                    first = page.evaluate("camFootballQuiniela.snapshot().competition")
                    assert calls[-1] == f'football|all|{first}', f'{where}: sigue a la liga {calls} {first}'
                    st = click(page, A, '.cam-ql-all' if phone else '[data-ql-league=""]')
                    assert st['heading'] == ('Las cuatro ligas' if phone else 'Clasificación Quiniela') and (phone or st['pressed'][0] == 'Todas') and st['sub'] == 'Los tres mejores de las cuatro ligas' and page.evaluate(CALLS)[-1] == 'football|all|', f'{where}: Todas {st["pressed"]}'
                st = click(page, A, '[data-ql-period="month"]')
                assert st['pressed'][-2] == 'Diciembre' and st['zones'][:4] == ['ascenso'] * 3 + [''] and st['legend'] == 2 and st['sub'].endswith('en diciembre'), f'{where}: mes {st["zones"]} {st["sub"]}'
                if sport == 'football' and phone:
                    st = click(page, A, '.cam-ql-all')
                    assert st['heading'].startswith('Clasificación ') and page.evaluate("camFootballQuiniela.snapshot().competition") == first, f'{where}: vuelve a su liga {st["heading"]}'
                    page.evaluate("id => camFootballQuiniela.selectCompetition(id)", 'premier' if first != 'premier' else 'ligamx'); page.wait_for_timeout(400)
                    st = page.evaluate(READ, A)
                    assert st['heading'] == ('Clasificación Premier' if first != 'premier' else 'Clasificación Liga MX'), f'{where}: sigue a la nueva liga {st["heading"]}'
                elif sport == 'football':
                    st = click(page, A, '[data-ql-league="laliga"]')
                    assert set(st['zones']) == {''} and st['legend'] == 0 and st['sub'] == 'Los tres mejores de LaLiga en diciembre', f'{where}: LaLiga {st["zones"]}'
                    assert page.evaluate("camFootballQuiniela.snapshot().competition") == first, f'{where}: la tabla no cambia los partidos'
                    page.evaluate("id => camFootballQuiniela.selectCompetition(id)", 'premier' if first != 'premier' else 'ligamx'); page.wait_for_timeout(400)
                    st = page.evaluate(READ, A)
                    assert st['pressed'][0] == ('Premier' if first != 'premier' else 'Liga MX'), f'{where}: sigue a la nueva liga {st["pressed"]}'
                assert not page.errors, f'{where}: errores {page.errors}'

# Igual que Chefs, pieza a pieza, en el teléfono.
CHEFS = {'period': 'month', 'month': '2026-12-01', 'required': 5, 'total': 4, 'me': None, 'rows': [
    {'position': i + 1, 'user_id': U(i + 1), 'username': 'cule_1899', 'played': 9, 'won': 5, 'lost': 4, 'points': 3.1, 'mine': False, 'zone': None, 'form': ['won', 'won', 'lost', 'won', 'lost'],
     'best': [{'id': U(90), 'title': 'Pick', 'american_odds': 150, 'event_date': '2026-12-20', 'points': 1.5, 'legs': [{'event': 'A vs. B', 'selection': 'Ganador del partido: A', 'sport': 'NFL'}]}], 'burnt': None} for i in range(4)]}
for dark in (False, True):
    with fp.full_page(fake() + 'window.__fake.rpc.cam_chef_table=()=>({data:' + json.dumps(CHEFS) + ',error:null});', dark=dark, width=390) as page:
        page.goto(page.url.split('?')[0] + '?s=picks&v=chefs', wait_until='load'); page.wait_for_timeout(1800)
        chefs = page.evaluate(LOOK, '#camChefsLiga')
        for sport in ('nfl', 'football'):
            A = visit(page, sport)
            look = page.evaluate(LOOK, f'#cam{A}Liga')
            assert look == chefs, f'{sport}: distinto de Chefs ' + str({k: (look[k], chefs[k]) for k in chefs if look[k] != chefs[k]})

USER = {'id': U(12), 'email': 'x@y.z', 'is_anonymous': False}
for name, kw, test in [
    ('fuera del top', dict(mine=12), lambda s: 'bianconera_7' in s['me'] and s['mine'] == 0),
    ('dentro del top', dict(mine=2), lambda s: s['me'] is None and s['mine'] == 1),
    ('sin partidos', dict(), lambda s: 'Tú' in s['me'] and 'primer partido' in s['me']),
    ('dos personas', dict(total=2), lambda s: s['pos'] == [1, 2] and not s['olimpo'] and s['actions'] == ['Compartir']),
    ('vacío', dict(total=0), lambda s: 'Aún no hay clasificación' in s['empty'] and not s['olimpo'] and s['me'] is None and not s['actions']),
]:
    with fp.full_page(fake(USER, **kw), dark=True, width=390, scale=1) as page:
        A = visit(page, 'nfl'); st = page.evaluate(READ, A)
        assert test(st) and not page.errors, f'{name}: {st} {page.errors}'
        if name == 'vacío':
            st = click(page, A, '[data-ql-period="month"]')
            assert 'En diciembre todavía no hay partidos resueltos' in st['empty'], st['empty']
with fp.full_page(fake() + 'window.__fake.down=true;', width=390, scale=1) as page:
    A = visit(page, 'nfl'); st = page.evaluate(READ, A)
    assert 'Reintentar' in st['empty'] and not st['olimpo'], f'error: {st}'
    page.evaluate("window.__fake.down=false"); st = click(page, A, '.cam-cl-empty button')
    assert len(st['pos']) == 5 and st['olimpo'], f'reintento: {st}'
print('PASS: quinielas NFL y Fútbol con la tabla de Chefs y El Olimpo (320/390/1366, día y noche), ligas, meses, nombres enteros, tu puesto, vacío y error.')
