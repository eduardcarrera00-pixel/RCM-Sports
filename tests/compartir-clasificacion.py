"""Compartir la clasificación y la semana de una party (3 dic 2026).

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red).

Cubre:
  · Quiniela NFL (390 día y noche, 320, 1366): botón «Compartir» en la fila de
    debajo de la clasificación, sin desbordar; abre la ventana con «Clasificación
    de CAM Sports» (Top 10) y «Mi puesto» (2.º de 12); la imagen tiene el tamaño
    de cada red (Historia 1080×1920 por defecto en el teléfono, X 1200×675 en el
    ordenador, Foto JPG 1080×1440); nombres de archivo; texto con el puesto;
    cerrar devuelve el foco al botón; el módulo solo se descarga al tocar;
  · «Compartir mis picks» junto a «Ver mis jornadas»: tu jornada en la tabla de
    CAM Sports (Jornada 13, 1080×1920); sin picks, un aviso y nada que compartir;
  · sin sesión: solo «Clasificación de CAM Sports» y sin «Compartir mis picks»;
  · Quiniela de Fútbol: la imagen dice la competición (Liga MX);
  · party de quiniela: botón «Compartir» junto a «Invitar»; «La semana» pide
    cam_party_week_board y, si la semana aún no empieza, la anterior (p_offset -1);
    elige hasta 4 personas (la 5.ª queda deshabilitada); competición; «Clasificación»
    con periodo; en un party de Picks no hay botón.

Uso: python3 -B tests/compartir-clasificacion.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
render_spec = importlib.util.spec_from_file_location('render', ROOT / 'tests/standings-share-render.py')
R = importlib.util.module_from_spec(render_spec); render_spec.loader.exec_module(R)

ME = 'b5b3c2ca-c2bd-418c-b9ea-6b34612b6976'
LEADERBOARD = json.dumps(R.STANDINGS)
upcoming = R.nfl_board(started_upto=0)
upcoming['games'] = [g | dict(status='scheduled', winner_id=None, started=False) for g in upcoming['games']]
upcoming['picks'] = [p for p in upcoming['picks'] if p['user_id'] == ME]
previous = R.nfl_board(all_final=True)
previous['round'] = 12; previous['previous_round'] = 11; previous['offset'] = -1
upcoming['round'] = 13; upcoming['previous_round'] = 12
BOARDS = json.dumps({'0': upcoming, '-1': previous, 'ligamx': R.football_board()})
PARTY = dict(id='a1b2c3d4-0000-4000-8000-000000000001', name='Los del domingo 🏈', kind='quiniela', sport='all', code='ABCDEF',
             owner_id=ME, member_count=5, max_members=50, is_owner=True, is_member=True, is_admin=False, show_on_profile=True)
RANKING = json.dumps({'party': PARTY,
                      'week': [r | dict(position=i + 1) for i, r in enumerate(R.PARTY_ROWS)],
                      'month': R.PARTY_ROWS, 'total': R.PARTY_ROWS})

BASE = """
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake; F.tables = F.tables || {}; F.rpc = F.rpc || {};
  if (!F.anonymous) F.user = {id: '%(me)s', email: 'eduard@example.com', user_metadata: {username: 'eduardcarrera00'}};
  const T = F.tables, H = 36e5, iso = h => new Date(Date.now() + h * H).toISOString();
  T.cam_nfl_games = [0, 1, 2].map(i => ({id: 'n' + i, season: 2026, week: 13, kickoff: iso(30 + i), status: 'scheduled',
    home_id: ['KC', 'SF', 'BUF'][i], away_id: ['DEN', 'SEA', 'NYJ'][i], picks_open: true, odds_locked_at: iso(-5),
    points_home: 2, points_away: 2, probability_home: .5, probability_away: .5, home_score: null, away_score: null, winner_id: null}));
  T.cam_nfl_picks = F.noPicks ? [] : [{game_id: 'n0', user_id: '%(me)s', team_id: 'KC', awarded_points: 0, settled_at: null},
    {game_id: 'n2', user_id: '%(me)s', team_id: 'NYJ', awarded_points: 0, settled_at: null}];
  T.cam_football_teams = [['1', 'América', 'AME'], ['2', 'Chivas', 'GDL']].map(([id, name, abbreviation]) => ({id, name, short_name: name, abbreviation, logo: ''}));
  T.cam_football_games = [{id: 'f1', competition: 'ligamx', season: 2026, matchday: 23, kickoff: iso(40), home_id: '1', away_id: '2',
    status: 'scheduled', picks_open: true, odds_locked_at: iso(-5), points_home: 2, points_draw: 2, points_away: 2,
    probability_home: .4, probability_draw: .3, probability_away: .3, outcome: null, home_score: null, away_score: null}];
  T.cam_football_picks = [];
  const rows = %(rows)s;
  const board = list => ({data: {month: '2026-12-01', signed: !F.anonymous, rows: list.map(r => ({position: r.rank_position, user_id: r.user_id, username: r.username, points: r.points,
    won: r.hits, lost: r.resolved - r.hits, played: r.resolved, accuracy: r.accuracy, mine: !F.anonymous && r.user_id === '%(me)s', regular: true, form: [], best: null, recent: null, burnt: null}))}, error: null});
  F.rpc.cam_quiniela_table = a => board(a.p_sport === 'nfl' ? rows : rows.slice(0, 6));
  const boards = %(boards)s, ranking = %(ranking)s;
  F.rpc.cam_party_ranking = a => ({data: a.p_party === ranking.party.id ? ranking
    : {...ranking, party: {...ranking.party, id: a.p_party, kind: 'picks', name: 'Mis Picks'}}, error: null});
  F.rpc.cam_party_week_board = a => ({data: a.p_board === 'nfl' ? boards[String(a.p_offset)] : {...boards.ligamx, board: a.p_board}, error: null});
  F.rpc.cam_party_activity = () => ({data: {items: [], more: false}, error: null});
})();
""" % dict(me=ME, rows=LEADERBOARD, boards=BOARDS, ranking=RANKING)

DIALOG = """() => {
  const d = document.getElementById('camStandingsShareDialog');
  if (!d) return null;
  const img = d.querySelector('.cam-pick-share-preview img');
  const r = d.getBoundingClientRect();
  return {open: d.open, title: d.querySelector('h2')?.textContent,
    views: [...d.querySelectorAll('.cam-standings-share-view')].map(b => [b.querySelector('span').textContent, b.querySelector('small')?.textContent || '', b.getAttribute('aria-pressed')]),
    sizes: [...d.querySelectorAll('.cam-take-share-destination')].map(b => [b.dataset.size, b.getAttribute('aria-pressed')]),
    img: img ? [img.naturalWidth, img.naturalHeight, img.alt] : null, busy: d.querySelector('.cam-pick-share-preview').getAttribute('aria-busy'),
    empty: d.querySelector('.cam-standings-share-empty')?.textContent || '',
    file: d.querySelector('.cam-pick-share-download')?.download || '', downloadHidden: d.querySelector('.cam-pick-share-download')?.hidden,
    primary: d.querySelector('.cam-take-share-primary')?.textContent, primaryDisabled: d.querySelector('.cam-take-share-primary')?.disabled,
    caption: d.querySelector('textarea')?.value || '',
    members: [...d.querySelectorAll('.cam-standings-share-members input')].map(i => [i.nextElementSibling.textContent, i.checked, i.disabled]),
    selects: [...d.querySelectorAll('.cam-standings-share-controls select')].map(s => [s.closest('label').firstChild.textContent, s.value, [...s.options].map(o => o.textContent)]),
    overflow: Math.round(d.scrollWidth - d.clientWidth), width: Math.round(r.width), vw: innerWidth};
}"""


def wait_image(page, w=None, h=None):
    page.wait_for_function("""([w, h]) => { const i = document.querySelector('#camStandingsShareDialog .cam-pick-share-preview img');
      return i && i.complete && i.naturalWidth && (!w || (i.naturalWidth === w && i.naturalHeight === h)); }""", arg=[w, h], timeout=20000)
    return page.evaluate(DIALOG)


def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / f'{name}.png'))


SHARE = '[aria-label="Compartir la clasificación como imagen"]'   # 22 dic 2026: en el teléfono es un enlace debajo del boleto


def open_quiniela(page, sport):
    page.evaluate('s => filterByCategory(s)', sport)
    page.wait_for_timeout(600)
    target = '#camNflLiga' if sport == 'NFL' else '#camFootballLiga'
    page.wait_for_selector(target + ' ' + SHARE, state='attached', timeout=20000)
    page.evaluate("t => document.querySelector(t).scrollIntoView({block: 'center'})", target + ' ' + SHARE)
    page.wait_for_timeout(300)
    return target


def check_button(page, target, where, touch=False):
    info = page.evaluate("""t => { const b = document.querySelector(t + ' [aria-label="Compartir la clasificación como imagen"]'), o = b.closest('.cam-ql-actions, .cam-ql-links');
      const r = b.getBoundingClientRect(), ro = o.getBoundingClientRect();
      return {text: b.textContent.trim(), label: b.getAttribute('aria-label'), h: r.height, right: r.right, oRight: ro.right,
        overflow: document.documentElement.scrollWidth - innerWidth, inRow: b.parentElement === o,
        loaded: !!window.CamStandingsShare, scripts: [...document.scripts].filter(s => s.src.includes('cam-standings-share')).length}; }""", target)
    assert info['inRow'] and info['text'] in ('Compartir', 'Compartir ›'), f'{where}: botón {info}'
    assert info['right'] <= info['oRight'] + 1 and info['overflow'] <= 0, f'{where}: desborda {info}'
    assert info['h'] >= (44 if touch else 36) - .5, f'{where}: botón bajo {info}'
    return info


def phone_nfl(dark, width=390):
    where = f'nfl-{width}-{"noche" if dark else "dia"}'
    with fp.full_page(fake_js=BASE, dark=dark, width=width, height=844, touch=True) as page:
        target = open_quiniela(page, 'NFL')
        info = check_button(page, target, where, touch=True)
        assert not info['loaded'] and info['scripts'] == 0, f'{where}: el módulo se descargó antes de tocar {info}'
        shot(page, where + '-boton')
        page.click(target + ' ' + SHARE)
        st = wait_image(page, 1080, 1920)
        assert st['open'] and st['title'] == 'Comparte la clasificación', st
        assert [v[0] for v in st['views']] == ['Clasificación de CAM Sports', 'Mi puesto'], st['views']
        assert st['views'][1][1] == '2.º de 12' and st['views'][0][2] == 'true', st['views']
        assert ['story', 'true'] in st['sizes'], f'{where}: Historia por defecto {st["sizes"]}'
        assert st['file'] == 'cam-sports-clasificacion-nfl-historia.png' and not st['downloadHidden'], st['file']
        assert 'Top 10 de la Quiniela NFL' in st['img'][2], st['img']
        assert '1. @marcoramireztrejo12 · 50 pts' in st['caption'], st['caption']
        assert st['overflow'] <= 0 and st['width'] <= st['vw'], f'{where}: ventana desborda {st}'
        shot(page, where + '-top')
        page.click('#camStandingsShareDialog .cam-standings-share-view[data-view="me"]')
        st = wait_image(page, 1080, 1920)
        page.wait_for_function("() => document.querySelector('#camStandingsShareDialog .cam-pick-share-download').download.includes('mi-puesto')")
        st = page.evaluate(DIALOG)
        assert st['file'] == 'cam-sports-mi-puesto-nfl-historia.png', st['file']
        assert st['caption'].startswith('Voy 2.º de 12 en la Quiniela NFL'), st['caption']
        shot(page, where + '-mi-puesto')
        page.click('#camStandingsShareDialog .cam-take-share-destination[data-size="photo"]')
        st = wait_image(page, 1080, 1440)
        assert st['file'].endswith('-foto.jpg') and st['downloadHidden'] and st['primary'] == 'Descargar foto', st
        page.click('#camStandingsShareDialog .cam-take-share-destination[data-size="tiktok"]')
        wait_image(page, 1080, 1920)
        page.click('#camStandingsShareDialog .cam-pick-share-close')
        page.wait_for_function("() => !document.getElementById('camStandingsShareDialog').open")
        focus = page.evaluate("() => document.activeElement?.getAttribute('aria-label')")
        assert focus == 'Compartir la clasificación como imagen', f'{where}: foco al cerrar {focus}'
        assert not page.errors, f'{where}: {page.errors}'


def my_picks(dark):
    where = 'mis-picks-' + ('noche' if dark else 'dia')
    with fp.full_page(fake_js=BASE, dark=dark, width=390, height=844, touch=True) as page:
        page.evaluate("s => filterByCategory(s)", 'NFL')
        page.wait_for_selector('#camNflNav .cam-nfl-share-picks', state='attached', timeout=20000)
        page.evaluate("() => document.querySelector('#camNflWeekActions').scrollIntoView({block: 'center'})")
        page.wait_for_timeout(300)
        nav = page.evaluate("""() => { const n = document.getElementById('camNflNav'), b = n.querySelector('.cam-nfl-share-picks'), row = document.getElementById('camNflWeekActions');   // en el teléfono, #camNflNav no tiene caja propia
          const r = b.getBoundingClientRect(), rn = row.getBoundingClientRect();
          return {texts: [...n.querySelectorAll('button')].map(x => x.textContent.trim()), h: r.height, inside: r.left >= rn.left - 1 && r.right <= rn.right + 1,
            overflow: document.documentElement.scrollWidth - innerWidth}; }""")
        assert nav['texts'][:2] == ['Ver mis jornadas', 'Compartir mis picks'] and nav['inside'] and nav['overflow'] <= 0 and nav['h'] >= 43.5, f'{where}: {nav}'
        shot(page, where + '-boton')
        page.click('#camNflNav .cam-nfl-share-picks')
        st = wait_image(page, 1080, 1920)
        assert st['title'] == 'Comparte tus picks' and st['views'] == [], st
        assert st['file'] == 'cam-sports-mis-picks-nfl-jornada-13-historia.png', st['file']
        assert st['img'][2] == 'Mis pronósticos de la Jornada 13 en la Quiniela NFL de CAM Sports', st['img']
        assert st['caption'].startswith('Mis pronósticos de la Jornada 13 en la Quiniela NFL de CAM SPORTS'), st['caption']
        shot(page, where + '-ficha')
        page.click('#camStandingsShareDialog .cam-take-share-destination[data-size="post"]')
        wait_image(page, 1080, 1350)
        assert not page.errors, f'{where}: {page.errors}'
    # Sin picks en la jornada: aviso claro, sin imagen.
    fake = 'window.__fake = window.__fake || {}; window.__fake.noPicks = true;' + BASE
    with fp.full_page(fake_js=fake, width=390, height=844) as page:
        page.evaluate("s => filterByCategory(s)", 'NFL')
        page.wait_for_selector('#camNflNav .cam-nfl-share-picks', state='attached', timeout=20000)
        page.evaluate("() => document.querySelector('#camNflNav .cam-nfl-share-picks').click()")
        page.wait_for_selector('#camStandingsShareDialog .cam-standings-share-empty', timeout=15000)
        st = page.evaluate(DIALOG)
        assert st['empty'] == 'Elige al menos un partido de la jornada 13 para compartir tus picks.' and st['primaryDisabled'], st
        assert not page.errors, page.errors


def anonymous():
    fake = 'window.__fake = window.__fake || {}; window.__fake.anonymous = true;' + BASE
    with fp.full_page(fake_js=fake, width=390, height=844) as page:
        target = open_quiniela(page, 'NFL')
        page.click(target + ' ' + SHARE)
        st = wait_image(page, 1080, 1920)
        assert [v[0] for v in st['views']] == [], f'sin sesión: una sola vista, sin selector {st["views"]}'
        assert 'Top 10' in st['img'][2], st
        assert page.evaluate("() => !document.querySelector('#camNflNav .cam-nfl-share-picks')"), 'sin sesión no hay «Compartir mis picks»'
        assert not page.errors, page.errors


def football():
    with fp.full_page(fake_js=BASE, width=390, height=844) as page:
        target = open_quiniela(page, 'Fútbol')
        check_button(page, target, 'futbol')
        page.click(target + ' ' + SHARE)
        st = wait_image(page, 1080, 1920)
        assert 'Quiniela Liga MX' in st['img'][2] and st['file'] == 'cam-sports-clasificacion-ligamx-historia.png', st
        assert 'Quiniela Liga MX' in st['caption'], st['caption']
        shot(page, 'futbol-top')
        assert not page.errors, page.errors


def desktop():
    with fp.full_page(fake_js=BASE, width=1366, height=900) as page:
        target = open_quiniela(page, 'NFL')
        check_button(page, target, 'escritorio')
        page.click(target + ' ' + SHARE)
        st = wait_image(page, 1200, 675)
        assert ['card', 'true'] in st['sizes'] and st['file'].endswith('-x.png'), st
        shot(page, 'escritorio-top')
        assert not page.errors, page.errors


def party(dark):
    where = 'party-' + ('noche' if dark else 'dia')
    with fp.full_page(fake_js=BASE, dark=dark, width=390, height=844, touch=True) as page:
        page.evaluate("id => window.camParties.openParty(id)", json.loads(RANKING)['party']['id'])
        page.wait_for_selector('#camPartyShare', timeout=15000)
        row = page.evaluate("""() => { const s = document.getElementById('camPartyShare'), i = document.getElementById('camPartyInvite');
          const a = s.getBoundingClientRect(), b = i.getBoundingClientRect();
          return {same: s.parentElement === i.parentElement, order: a.left < b.left, h: a.height, text: s.textContent.trim(),
            overflow: document.getElementById('camParty').scrollWidth - document.getElementById('camParty').clientWidth}; }""")
        assert row['same'] and row['order'] and row['text'] == 'Compartir' and row['overflow'] <= 0, f'{where}: botón {row}'
        shot(page, where + '-boton')
        page.click('#camPartyShare')
        st = wait_image(page, 1080, 1920)
        calls = page.evaluate("() => window.__fake.calls.filter(c => c.rpc === 'cam_party_week_board').map(c => c.args)")
        assert [c['p_offset'] for c in calls] == [0, -1] and all(c['p_board'] == 'nfl' for c in calls), f'{where}: llamadas {calls}'
        assert st['title'] == 'Comparte tu grupo' and [v[0] for v in st['views']] == ['La semana', 'Clasificación'], st
        sel = {s[0]: s for s in st['selects']}
        assert sel['Competición'][2] == ['NFL', 'Liga MX', 'LaLiga', 'Premier', 'Champions'] and sel['Semana'][1] == '-1', f'{where}: {st["selects"]}'
        checked = [m for m in st['members'] if m[1]]
        assert len(st['members']) == 5 and len(checked) == 4 and st['members'][0][0] == '@eduardcarrera00 (tú)', st['members']
        assert st['members'][4][2], f'{where}: la 5.ª debería estar deshabilitada {st["members"]}'
        assert st['file'] == 'cam-sports-party-semana-nfl-historia.png', st['file']
        shot(page, where + '-semana')
        # Quitar a uno habilita al quinto; el foco sigue en la casilla.
        page.click('#camStandingsShareDialog .cam-standings-share-members label:nth-child(2) input')
        page.wait_for_timeout(400)
        st = page.evaluate(DIALOG)
        assert not st['members'][1][1] and not st['members'][4][2], st['members']
        focused = page.evaluate("() => document.activeElement?.closest('.cam-standings-share-members') != null")
        assert focused, f'{where}: la casilla pierde el foco'
        wait_image(page, 1080, 1920)
        # Esta semana: solo tus elecciones, candados para los demás.
        page.select_option('#camStandingsShareDialog .cam-standings-share-controls label:nth-child(2) select', '0')
        wait_image(page, 1080, 1920)
        # Otra competición.
        page.select_option('#camStandingsShareDialog .cam-standings-share-controls label:nth-child(1) select', 'ligamx')
        page.wait_for_function("() => document.querySelector('#camStandingsShareDialog .cam-pick-share-download').download.includes('ligamx')", timeout=15000)
        st = wait_image(page)
        assert 'Liga MX' in st['img'][2], st['img']
        # Clasificación de la party.
        page.click('#camStandingsShareDialog .cam-standings-share-view[data-view="ranking"]')
        page.wait_for_function("() => document.querySelector('#camStandingsShareDialog .cam-pick-share-download').download.includes('clasificacion')", timeout=15000)
        st = wait_image(page, 1080, 1920)
        assert st['file'] == 'cam-sports-party-clasificacion-week-historia.png' and st['members'] == [], st
        assert 'Clasificación del grupo Los del domingo' in st['img'][2], st['img']
        shot(page, where + '-clasificacion')
        page.keyboard.press('Escape')
        page.wait_for_function("() => !document.getElementById('camStandingsShareDialog').open")
        assert page.evaluate("() => document.getElementById('camParty').open"), f'{where}: Escape cerró también el grupo'
        # Un party de Picks no tiene «Compartir».
        page.evaluate("() => window.camParties.openParty('a1b2c3d4-0000-4000-8000-000000000002')")
        page.wait_for_function("() => document.querySelector('#camParty .cam-party-title')?.textContent === 'Mis Picks'", timeout=15000)
        assert page.evaluate("() => !document.getElementById('camPartyShare')"), f'{where}: grupo de Picks con Compartir'
        assert not page.errors, f'{where}: {page.errors}'


if __name__ == '__main__':
    phone_nfl(False); print('OK nfl 390 día')
    phone_nfl(True); print('OK nfl 390 noche')
    phone_nfl(False, 320); print('OK nfl 320')
    my_picks(False); print('OK mis picks día')
    my_picks(True); print('OK mis picks noche')
    anonymous(); print('OK sin sesión')
    football(); print('OK fútbol')
    desktop(); print('OK escritorio')
    party(False); print('OK party día')
    party(True); print('OK party noche')
    print('OK')
