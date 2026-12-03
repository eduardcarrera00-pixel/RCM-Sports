"""Fichas para compartir clasificaciones y la semana de una party (3 dic 2026).

Dibuja en Chromium (página completa, Supabase falso, sin red) las imágenes de
assets/cam-standings-share.js en los cinco formatos y comprueba:
  · tamaño exacto de cada formato (Historia/TikTok 1080×1920, Publicación
    1080×1350, Foto 1080×1440, X 1200×675) y fondo azul en las esquinas;
  · que nada quede fuera de la zona segura de cada red (filas de píxeles
    claros fuera de la caja del contenido);
  · Mis picks (una columna), Top 10, Mi puesto, clasificación de la party y la semana (NFL con escudos,
    fútbol con empate, candados antes del partido, 4 columnas y 3 en TikTok).

Uso: python3 -B tests/standings-share-render.py [--shots DIR]
"""
import base64, importlib.util, io, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
from PIL import Image, ImageDraw

BASE = "try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}"

# Escudo de prueba servido con permiso CORS (como el CDN de ESPN).
def crest_png():
    im = Image.new('RGBA', (120, 120), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((8, 8, 112, 112), fill=(200, 60, 60, 255), outline=(255, 255, 255, 255), width=6)
    d.rectangle((40, 50, 80, 70), fill=(255, 255, 255, 255))
    buf = io.BytesIO(); im.save(buf, 'PNG'); return buf.getvalue()
CREST = crest_png()

ROWS = [
    ('c7baa0e0-2922-4983-84c3-c05335d96354', 'marcoramireztrejo12', 50, 25, 30, 83.3),
    ('b5b3c2ca-c2bd-418c-b9ea-6b34612b6976', 'eduardcarrera00', 46, 23, 30, 76.7),
    ('4380c777-7bc5-4b6c-846d-408070701e3a', 'adrianmendozac27', 40, 20, 30, 66.7),
    ('u4', 'fly_eagles', 38, 19, 28, 67.9), ('u5', 'lalo', 30, 15, 26, 57.7),
    ('u6', 'un_nombre_de_usuario_larguisimo_40', 28, 14, 24, 58.3), ('u7', 'chiva_de_corazon', 26, 13, 24, 54.2),
    ('u8', 'pats4ever', 22, 11, 22, 50), ('u9', 'tigre', 20, 10, 20, 50), ('u10', 'rayados', 18, 9, 20, 45),
    ('u11', 'gol_de_oro', 14, 7, 18, 38.9), ('u12', 'ultimo', 6, 3, 12, 25)]
STANDINGS = [dict(rank_position=i + 1, user_id=u, username=n, points=p, hits=h, resolved=r, accuracy=a)
             for i, (u, n, p, h, r, a) in enumerate(ROWS)]

NFL_GAMES = [('g1', 'GB', 'LAR', 'LAR'), ('g2', 'CHI', 'DET', 'CHI'), ('g3', 'PHI', 'DAL', 'DAL'), ('g4', 'KC', 'BUF', 'BUF'),
             ('g5', 'DEN', 'PIT', 'DEN'), ('g6', 'NYG', 'IND', 'NYG'), ('g7', 'ATL', 'MIN', 'MIN'), ('g8', 'TEN', 'JAX', 'JAX'),
             ('g9', 'BAL', 'HOU', 'HOU'), ('g10', 'NO', 'CIN', 'CIN'), ('g11', 'NYJ', 'MIA', 'NYJ'), ('g12', 'NE', 'LAC', None),
             ('g13', 'SEA', 'SF', None), ('g14', 'WAS', 'ARI', None), ('g15', 'LV', 'CLE', None), ('g16', 'CAR', 'TB', None)]
MEMBERS = [('b5b3c2ca-c2bd-418c-b9ea-6b34612b6976', 'eduardcarrera00', True), ('4380c777-7bc5-4b6c-846d-408070701e3a', 'adrianmendozac27', False),
           ('c7baa0e0-2922-4983-84c3-c05335d96354', 'marcoramireztrejo12', False), ('u4', 'fly_eagles', False), ('u5', 'lalo', False)]
CHOICES = {  # elección por miembro (índice de MEMBERS) y partido
    0: ['LAR', 'CHI', 'DAL', 'BUF', 'DEN', 'NYG', 'MIN', 'JAX', 'HOU', 'CIN', 'NYJ', 'NE', 'SF', 'WAS', 'CLE', 'CAR'],
    1: ['GB', 'CHI', 'DAL', 'KC', 'PIT', 'NYG', 'MIN', 'JAX', 'HOU', 'CIN', 'NYJ', 'LAC', 'SEA', 'WAS', 'CLE', 'CAR'],
    2: ['GB', 'CHI', 'DAL', 'BUF', 'DEN', 'NYG', 'MIN', 'JAX', 'HOU', 'CIN', 'NYJ', 'NE', 'SEA', 'WAS', 'CLE', 'CAR'],
    3: ['LAR', 'DET', 'PHI', 'BUF', 'DEN', 'IND', 'MIN', 'TEN', 'BAL', 'NO', 'MIA', 'NE', 'SF', 'ARI', 'LV', None],
    4: ['GB', None, 'DAL', 'BUF', 'PIT', 'NYG', 'ATL', 'JAX', 'HOU', 'CIN', 'NYJ', 'LAC', 'SF', 'WAS', 'CLE', 'TB']}


def nfl_board(started_upto=12, all_final=False):
    games, picks = [], []
    for i, (gid, away, home, win) in enumerate(NFL_GAMES):
        final = all_final or win is not None
        winner = win if win else (home if all_final else None)
        started = all_final or i < started_upto
        games.append(dict(id=gid, kickoff=f'2026-11-{26 + i // 6:02d}T{18 + i % 6:02d}:00:00Z', status='final' if final else 'scheduled',
                          home_id=home, away_id=away, winner_id=winner if final else None, started=started, is_bonus=i == 3))
        for m, (uid, _, me) in enumerate(MEMBERS):
            ch = CHOICES[m][i]
            if ch is None: continue
            visible = started or me
            res = None
            if final and visible: res = 'won' if ch == winner else 'lost'
            picks.append(dict(game_id=gid, user_id=uid, pick=ch if visible else None, locked=not visible, result=res))
    members = [dict(user_id=u, username=n, is_me=me, week=dict(won=9 + k, lost=4 - k % 3, points=20), prev=dict(won=9 - k, lost=4 + k, points=18),
                    total=dict(won=51 - k * 4, lost=19 + k * 3, points=100 - k * 6)) for k, (u, n, me) in enumerate(MEMBERS)]
    return dict(party=dict(id='p1', name='Los del domingo 🏈', sport='all'), board='nfl', boards=['nfl', 'ligamx'], offset=0,
                season=2026, round=12, previous_round=11, games=games, members=members, picks=picks)


def football_board():
    teams = [('América', 'AME'), ('Chivas', 'GDL'), ('Tigres', 'TIG'), ('Monterrey', 'MTY'), ('Toluca', 'TOL'), ('Cruz Azul', 'CAZ'), ('Pumas', 'PUM'), ('León', 'LEO')]
    games, picks = [], []
    outcomes = ['home', 'draw', None, None]
    for i in range(4):
        h, a = teams[i * 2], teams[i * 2 + 1]
        out = outcomes[i]
        games.append(dict(id=f'f{i}', kickoff=f'2026-12-0{4 + i}T02:00:00Z', status='final' if out else 'scheduled',
                          home_id=f'h{i}', away_id=f'a{i}', home_name=h[0], away_name=a[0], home_abbr=h[1], away_abbr=a[1],
                          home_logo=f'https://a.espncdn.com/i/teamlogos/soccer/500/{100 + i}.png', away_logo=f'https://a.espncdn.com/i/teamlogos/soccer/500/{200 + i}.png',
                          outcome=out, started=i < 3, is_bonus=False))
        for m, (uid, _, me) in enumerate(MEMBERS[:3]):
            ch = ['home', 'draw', 'away'][(i + m) % 3]
            visible = i < 3 or me
            picks.append(dict(game_id=f'f{i}', user_id=uid, pick=ch if visible else None, locked=not visible,
                              result=None if not (out and visible) else ('won' if ch == out else 'lost')))
    members = [dict(user_id=u, username=n, is_me=me, week=dict(won=1, lost=1, points=2), prev=dict(won=5, lost=4, points=10),
                    total=dict(won=20, lost=12, points=40)) for (u, n, me) in MEMBERS[:3]]
    return dict(party=dict(id='p1', name='Liguilla en casa', sport='football'), board='ligamx', boards=['ligamx'], offset=0,
                season=2026, round=23, previous_round=22, games=games, members=members, picks=picks)


PARTY_ROWS = [dict(user_id=u, username=n, points=p, correct=h, attempts=r, position=i + 1, is_me=u.startswith('b5b3'))
              for i, (u, n, p, h, r, _) in enumerate(ROWS[:5])]

RENDER = r"""async ([cards, sizes]) => {
  const T = window.CamStandingsShare._test;
  await Promise.all([T.prepareFonts(), T.prepareLogo()]);
  const out = {};
  for (const [name, spec] of Object.entries(cards)) {
    for (const size of sizes) {
      let card;
      if (spec.kind === 'standings') card = T.standingsCard(spec.src, spec.view);
      else if (spec.kind === 'mine') card = T.myPicksCard({...spec.src, picks: new Map(Object.entries(spec.src.picks))});
      else if (spec.kind === 'party') card = T.partyRankingCard(spec.party, spec.rows, spec.period);
      else {
        const teams = (typeof NFL_TEAMS !== 'undefined' ? NFL_TEAMS : []);
        const urls = new Set();
        for (const g of spec.data.games) {
          if (spec.data.board === 'nfl') { urls.add(teams.find(t => t.id === g.home_id)?.logo); urls.add(teams.find(t => t.id === g.away_id)?.logo); }
          else { urls.add(g.home_logo); urls.add(g.away_logo); }
        }
        const crest = new Map();
        await Promise.all([...urls].filter(Boolean).map(async u => crest.set(u, await T.loadCrest(u))));
        card = T.weekCard(spec.data, spec.chosen, size, u => crest.get(u) || null);
      }
      const canvas = T.compose(card, size);
      out[name + '-' + size] = canvas.toDataURL('image/png');
    }
  }
  return out;
}"""


def corners_blue(im):
    for xy in [(2, 2), (im.width - 3, 2), (2, im.height - 3), (im.width - 3, im.height - 3)]:
        r, g, b = im.getpixel(xy)[:3]
        assert b > r and b > 30 and r < 60, f'esquina {xy} no es azul: {(r, g, b)}'


def bright_rows_outside(im, box):
    """Filas de texto (píxeles muy claros) fuera de la zona segura."""
    px = im.convert('L').load(); bad = []
    x0, x1 = box['l'] - 4, box['r'] + 4
    for y in range(0, im.height, 3):
        for x in range(0, im.width, 3):
            if px[x, y] > 200 and not (x0 <= x <= x1 and box['t'] - 8 <= y <= box['link'] + 12):
                bad.append((x, y)); break
    return bad


def main():
    sizes = ['story', 'tiktok', 'post', 'card', 'photo']
    me_src = dict(sport='nfl', scope='month', month='2026-12', rows=STANDINGS, userId='b5b3c2ca-c2bd-418c-b9ea-6b34612b6976')
    cards = {
        'top-nfl': dict(kind='standings', view='top', src=me_src),
        'mi-puesto': dict(kind='standings', view='me', src=me_src),
        'top-champions-historica': dict(kind='standings', view='top', src=dict(sport='football', competition='Champions League', scope='all', rows=STANDINGS[:4], userId=None)),
        'party-clasificacion': dict(kind='party', party=dict(id='p1', name='Los del domingo 🏈', sport='nfl'), rows=PARTY_ROWS, period='week'),
        'party-semana-nfl': dict(kind='week', data=nfl_board(), chosen=[m[0] for m in MEMBERS[:4]]),
        'party-semana-nfl-antes': dict(kind='week', data=nfl_board(started_upto=0) | dict(games=[g | dict(status='scheduled', winner_id=None, started=False) for g in nfl_board(started_upto=0)['games']]), chosen=[m[0] for m in MEMBERS[:3]]),
        'party-semana-futbol': dict(kind='week', data=football_board(), chosen=[m[0] for m in MEMBERS[:3]]),
        'mis-picks': dict(kind='mine', src=dict(season=2026, week=12, username='eduardcarrera00',
            games=[dict(id=g, season=2026, week=12, kickoff=f'2026-11-{26 + i // 6:02d}T18:00:00Z', status='final' if w else 'scheduled',
                        home_id=h, away_id=a, winner_id=w) for i, (g, a, h, w) in enumerate(NFL_GAMES)],
            picks={g: CHOICES[0][i] for i, (g, *_r) in enumerate(NFL_GAMES)})),
    }
    # Antes de empezar: sin resultados, candados para los demás.
    pre = cards['party-semana-nfl-antes']['data']
    pre['picks'] = [p | (dict(pick=p['pick'], locked=False, result=None) if p['user_id'] == MEMBERS[0][0] else dict(pick=None, locked=True, result=None))
                    for p in nfl_board(all_final=True)['picks']]
    with fp.full_page(fake_js=BASE, width=390, height=844) as page:
        page.route('**/a.espncdn.com/**', lambda r: r.fulfill(status=200, content_type='image/png', body=CREST,
                                                             headers={'Access-Control-Allow-Origin': '*'}))
        page.add_script_tag(url='/assets/cam-standings-share.js?v=test')
        page.wait_for_function('!!window.CamStandingsShare')
        out = page.evaluate(RENDER, [cards, sizes])
        boxes = page.evaluate('window.CamStandingsShare._test.SIZES')
        assert not page.errors, page.errors
    expected = {'story': (1080, 1920), 'tiktok': (1080, 1920), 'post': (1080, 1350), 'card': (1200, 675), 'photo': (1080, 1440)}
    problems = []
    for key, url in out.items():
        im = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGB')
        size = key.rsplit('-', 1)[1]
        assert im.size == expected[size], f'{key}: {im.size}'
        corners_blue(im)
        if size != 'card':
            bad = bright_rows_outside(im, boxes[size])
            if bad: problems.append(f'{key}: texto fuera de la zona segura en {bad[:3]}')
        if SHOTS: im.save(SHOTS / f'{key}.png')
    assert not problems, '\n'.join(problems)
    print(f'OK · {len(out)} imágenes')


if __name__ == '__main__':
    main()
