"""Liga CAM: la clasificación entera con el formato del top 10 (22 dic 2026), sobre la página completa.
Uso: python3 -B tests/liga-cam-tabla.py [--shots DIR]
Comprueba en 320/390/900/1366 px, día y noche, en Picks, Quiniela NFL y Quiniela Fútbol:
  · salen todos (clasificados y «Por clasificar»), en orden y con la misma fila que en Chefs;
  · verde quien sube, rojo los puestos de descenso (20 % de abajo) y quien baja por inactividad;
  · la fila propia marcada y «Tu carrera» debajo de la tabla;
  · tocar una fila dice qué le pasaría a su rango y deja abrir su perfil;
  · nombres enteros, tres cifras en J, controles de 44 px y sin desplazamiento horizontal;
  · sin cam_league_form la tabla sale igual, sin los últimos 5.
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
U = lambda n: '%08d-0000-4000-8000-000000000000' % n
NAMES = ['madridista_en_serie', 'reddevil_77', 'cityzen_10', 'cule_1899', 'colchonero_sur', 'gunner_norte', 'greenbay_12',
         'fly_eagles', 'sf_49ers', 'flock_baltimore', 'kingdom_chiefs', 'tribuna_azteca', 'buffalo_mafia', 'bianconera_7']


def row(comp, i, points, correct, resolved, before=0, after=None, zone='permanencia', eligible=True, required=5, total=14, name=None):
    return {'competition': comp, 'season_month': '2026-12-01', 'user_id': U(i), 'username': name or NAMES[i - 1], 'points': points,
            'correct': correct, 'resolved': resolved, 'required': required, 'available': 121, 'eligible': eligible,
            'position': i if eligible else None, 'participants': total, 'rank_before': before,
            'rank_after': before if after is None else after, 'zone': zone, 'next_inactive': 0, 'next_streak': 0}


up = {'zone': 'ascenso', 'after': 1}
PICKS = [row('picks', i + 1, round(6.25 - i * .87, 2), max(1, 6 - i // 3), 9, **(up if i < 3 else {})) for i in range(14)]
# NFL: el 13.º es Bronce y baja; el 14.º es Leyenda CAM y conserva el rango; dos sin clasificar, uno baja por inactividad.
NFL = [row('nfl', i + 1, 65 - 2 * i, 30 - i, 44, required=22, **(up if i < 3 else {'before': 1, 'after': 0, 'zone': 'descenso'} if i == 12
       else {'before': 6} if i == 13 else {})) for i in range(14)]
NFL += [row('nfl', 15, 22, 11, 15, before=2, after=1, zone='inactividad', eligible=False, required=22, name='marcoramireztrejo12'),
        row('nfl', 16, 0, 0, 0, zone='pausa', eligible=False, required=22, name='basil22')]
FOOT = [row('football', i + 1, 100 - 3 * i, 45 - i, 104, required=52, **(up if i < 3 else {})) for i in range(14)]
FORM = {U(i): ['lost', 'won', 'won', 'won', 'lost'] for i in range(1, 16)}


def fake(boards, forms=True, user=None):
    data = {k: {'data': {'competition': k, 'month': '2026-12-01', 'closed': False, 'rows': v}, 'error': None} for k, v in boards.items()}
    form = 'cam_league_form:()=>(' + json.dumps({'data': FORM, 'error': None} if forms else {'data': None, 'error': {'message': 'no existe'}}) + ')'
    return ('window.__fake.user=' + json.dumps(user) + ';window.__fake.rpc=Object.assign(window.__fake.rpc||{},{cam_league_board:a=>('
            + json.dumps(data) + ')[a.p_competition],' + form + '});')


READ = """() => { const d = document.getElementById('camLeagueDialog'), root = document.getElementById('camLeagueBoard');
  const vis = e => !!e && e.getClientRects().length > 0, q = s => [...root.querySelectorAll(s)], items = q('.cam-cl-item');
  const css = (s, k) => { const n = root.querySelector(s); return n ? getComputedStyle(n)[k] : null; };
  return {
    title: document.getElementById('camLeagueTitle').textContent,
    pos: items.map(i => i.querySelector('.cam-cl-pos').textContent), names: items.map(i => i.querySelector('.cam-cl-name').textContent),
    zones: items.map(i => i.dataset.zone || ''), pts: items.map(i => i.querySelector('.cam-cl-pts').textContent),
    nums: items.map(i => [...i.querySelectorAll('.cam-cl-n')].map(n => +n.textContent)),
    dots: items.map(i => i.querySelectorAll('.cam-cl-form i').length), need: q('.cam-cl-need').map(n => n.textContent),
    // Solo un nombre de 19 letras sin guiones (marcoramireztrejo12) puede partirse, y solo en 320 px.
    whole: q('.cam-cl-word').filter(vis).filter(w => innerWidth > 320 || w.textContent.length < 19).every(w => w.getClientRects().length === 1),
    spill: q('.cam-cl-row > *').filter(vis).filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className + ':' + n.textContent),
    height: Math.max(...q('.cam-cl-row').slice(0, 14).map(r => r.getBoundingClientRect().height)),
    more: q('.cam-cl-more').filter(vis).map(m => m.innerText), mine: items.filter(i => i.dataset.mine).map(i => i.querySelector('.cam-cl-name').textContent),
    legend: q('.cam-cl-legend span').map(n => n.textContent), small: [...d.querySelectorAll('button, summary')].filter(vis).filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.className || b.textContent),
    race: root.querySelector('.cam-league-my-race') ? root.querySelector('.cam-cl-board').compareDocumentPosition(root.querySelector('.cam-league-my-race')) === 4 : null,
    overflow: Math.max(d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - innerWidth),
    up: css('.cam-cl-item[data-zone="ascenso"]', 'borderTopWidth'), mark: getComputedStyle(items.find(i => i.dataset.zone === 'descenso') || document.body, '::before').backgroundColor,
    status: root.innerText.slice(0, 200),
  }; }"""


def show(page, comp):
    page.evaluate('c => window.CamLeagues.open(c)', comp); page.wait_for_timeout(350)
    return page.evaluate(READ)


BOARDS = {'picks': PICKS, 'nfl': NFL, 'football': FOOT}
for width in (320, 390, 900, 1366):
    for dark in (False, True):
        where = f'{width}-{"noche" if dark else "dia"}'
        with fp.full_page(fake(BOARDS), dark=dark, width=width, height=780, scale=2) as page:
            for comp in BOARDS:
                st, at = show(page, comp), f'{where}-{comp}'
                assert st['pos'][:14] == [str(n) for n in range(1, 15)] and st['names'][:14] == NAMES, f'{at}: entera y en orden {st["pos"]}'
                assert st['zones'][:14] == ['ascenso'] * 3 + [''] * 9 + ['descenso'] * 2, f'{at}: zonas {st["zones"]}'
                assert st['mark'] == ('rgb(224, 122, 107)' if dark else 'rgb(194, 86, 63)'), f'{at}: rojo {st["mark"]}'
                assert st['dots'][:14] == [5] * 14 and all(j == a + f for j, a, f in st['nums']), f'{at}: últimos 5 y J = A + F'
                assert st['whole'] and not st['spill'] and st['overflow'] <= 0 and not st['small'], f'{at}: {st["whole"]} {st["spill"]} {st["overflow"]} {st["small"]}'
                assert st['height'] <= 84 and st['more'] == [] and st['mine'] == [] and st['race'] is None, f'{at}: filas {st["height"]}'
                assert st['legend'] == ['Sube de rango', 'Zona de descenso', 'Últimos 5 Picks' if comp == 'picks' else 'Últimos 5 partidos'], f'{at}: {st["legend"]}'
                if SHOTS:
                    page.set_viewport_size({'width': width, 'height': 1700}); page.wait_for_timeout(150)
                    page.locator('#camLeagueDialog').screenshot(path=f'{SHOTS}/liga-{at}.png')
                    page.set_viewport_size({'width': width, 'height': 780})
                if comp == 'picks':
                    assert st['pts'][0] == '+6.3' and st['pts'][13] == '−5.1' and len(st['pos']) == 14, f'{at}: puntos {st["pts"]}'
                if comp == 'nfl':
                    assert st['pts'][0] == '65' and st['pos'][14:] == ['–', '–'] and st['zones'][14:] == ['descenso', ''], f'{at}: sin clasificar {st["pos"]} {st["zones"]}'
                    assert st['need'] == ['15 de 22 partidos', '0 de 22 partidos'], f'{at}: {st["need"]}'
                    for n in (0, 11, 12, 13, 14):
                        page.click(f'#camLeagueBoard .cam-cl-row >> nth={n}')
                    more = page.evaluate(READ)['more']
                    for text, part in zip(more, ['subiría a Bronce', 'seguiría en Cobre', 'bajaría a Cobre', 'seguiría en Leyenda CAM', 'bajaría a Bronce (dos meses seguidos']):
                        assert part in text and 'Ver perfil' in text, f'{at}: detalle {text}'
            assert not page.errors, f'{where}: errores {page.errors}'

with fp.full_page(fake(BOARDS, forms=False, user={'id': U(14), 'email': 'x@y.z', 'is_anonymous': False}), dark=True, width=390, scale=1) as page:
    st = show(page, 'picks')
    assert len(st['pos']) == 14 and set(st['dots']) == {0} and len(st['legend']) == 2, f'sin últimos 5: {st["dots"]} {st["legend"]}'
    assert st['mine'] == ['bianconera_7'] and st['race'] is True, f'fila propia: {st["mine"]} {st["race"]}'
    page.click('#camLeagueBoard .cam-cl-row >> nth=13')
    assert 'de Cobre no se puede bajar' in page.evaluate(READ)['more'][0], 'Cobre en zona de descenso'
    page.click('#camLeagueBoard .cam-cl-profile >> visible=true'); page.wait_for_timeout(300)
    assert not page.evaluate("document.getElementById('camLeagueDialog').open"), '«Ver perfil» cierra la ventana'
    assert not page.errors, page.errors
with fp.full_page(fake({**BOARDS, 'picks': []}), width=390, scale=1) as page:
    assert 'Todavía no hay participantes' in show(page, 'picks')['status'], 'mes recién empezado'
print('PASS: Liga CAM · clasificación entera con el formato del top 10 (Picks, NFL y Fútbol; 320/390/900/1366, día y noche).')
