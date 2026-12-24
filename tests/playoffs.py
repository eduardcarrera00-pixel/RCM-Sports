"""NFL · El cuadro de playoffs (24 dic 2026): pestaña «Cuadro», tarjeta de Inicio y de Hoy y panel de admin.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red).
  · Fuera de temporada, o sin cuadro abierto, no se descarga ni se ve nada.
  · Abierto: se toca quién pasa y avanza; el 1.º juega contra el peor que siga vivo; cambiar atrás limpia lo que
    ya no es posible y conserva lo demás. Cada toque se guarda; si falla, se dice y se puede reintentar.
  · Sin cuenta se queda en el aparato y se guarda solo al entrar, sin pisar un cuadro ya guardado.
  · Cerrado: aciertos, fallos y lo que sigue en juego; el cuadro de verdad con marcadores; el campeón arriba.
  · Admin: trae los 14, confirma y abre; pone un resultado que falte.
Sin desbordes ni textos cortados o encimados a 320, 390, 820 y 1366 px, de día y de noche.

Uso: python3 -B tests/playoffs.py [--shots DIR]     (la base de datos: tests/playoffs-sql.sh)
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

SEEDS = {'AFC': ['BUF', 'DEN', 'JAX', 'CIN', 'KC', 'PIT', 'NE'], 'NFC': ['SF', 'CHI', 'NYG', 'CAR', 'DET', 'MIN', 'SEA']}
# La web solo mira la fecha para saber si es temporada: la prueba se sitúa siempre el 12 de enero de 2027.
FAKE = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake, S = %s, H = 36e5; F.tables = F.tables || {}; F.rpc = F.rpc || {};
  const RealDate = Date, shift = new RealDate(S.today || '2027-01-12T17:00:00Z').getTime() - RealDate.now();
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); } static now() { return RealDate.now() + shift; } };
  const at = h => new Date(Date.now() + h * H).toISOString();
  if (S.user) F.user = {id: S.user, email: 'u@example.com', user_metadata: {username: 'probador'}};
  if (S.admin) F.tables.editors = [{user_id: S.user}];
  F.po = S.state; F.saves = [];
  F.rpc.cam_playoffs_state = () => { if (!F.po) return {data: null, error: null};
    const s = JSON.parse(JSON.stringify(F.po));
    s.playoffs = {id: 7, season: 2026, opened_at: at(-9), closes_at: at(s.open ? 101 : -30), open: s.open};
    for (const g of s.games) g.kickoff = at(g.h); for (const r of s.results) r.happened = at(r.h ?? -20);
    return {data: s, error: null}; };
  F.rpc.cam_playoffs_save = a => { if (F.failSave) { F.failSave = false; return {data: null, error: {message: 'Failed to fetch'}}; }
    F.saves.push(JSON.parse(JSON.stringify(a.p_picks))); const p = a.p_picks;
    F.po.mine = ['wc', 'div', 'conf'].flatMap(s => p[s].map((t, i) => ({stage: s, slot: i, team_id: t, won: null})).filter(x => x.team_id)).concat(p.sb ? [{stage: 'sb', slot: 0, team_id: p.sb, won: null}] : []);
    return {data: 1, error: null}; };
  F.rpc.cam_playoffs_leaderboard = () => ({data: [{rank_position: 1, user_id: 'x', username: 'marcoramireztrejo12', points: 30, hits: 9, alive: 4, champion_id: 'SF'}, {rank_position: 2, user_id: 'u1', username: 'probador', points: 14, hits: 6, alive: 4, champion_id: 'BUF'}], error: null});
  F.rpc.cam_playoffs_admin_table = () => ({data: S.table, error: null});
  F.rpc.cam_playoffs_admin_open = a => { F.opened = a; F.po = S.opens; return {data: 7, error: null}; };
  F.rpc.cam_playoffs_admin_result = a => { F.hand = a; return {data: true, error: null}; };
  F.rpc.cam_liguilla_state = () => ({data: null, error: null});
})();
"""


def state(open_=True, mine=(), results=(), games=()):
    return {'open': open_, 'mine': list(mine), 'results': list(results), 'games': list(games), 'players': 0, 'points': {'wc': 2, 'div': 4, 'conf': 6, 'sb': 10},
            'seeds': [{'conf': c, 'seed': i + 1, 'team_id': t, 'record': '10-7'} for c in SEEDS for i, t in enumerate(SEEDS[c])]}


def picks(wc, div, conf, sb, won=None):
    rows = [('wc', i, t) for i, t in enumerate(wc)] + [('div', i, t) for i, t in enumerate(div)] + [('conf', i, t) for i, t in enumerate(conf)] + [('sb', 0, sb)]
    return [{'stage': s, 'slot': i, 'team_id': t, 'won': (won or {}).get((s, t))} for s, i, t in rows if t]


def game(week, home, away, hs=None, as_=None, status='final', h=-20):
    done = status == 'final'
    return {'id': f'{week}{home}', 'week': week, 'home_id': home, 'away_id': away, 'h': h, 'status': status, 'home_score': hs, 'away_score': as_, 'winner_id': (home if hs > as_ else away) if done else None}


def result(stage, winner, loser, **k): return {'stage': stage, 'winner_id': winner, 'loser_id': loser, 'by_hand': False, **k}


WILD = [game(19, 'DEN', 'NE', 17, 24), game(19, 'JAX', 'PIT', 27, 13), game(19, 'CIN', 'KC', 20, 23), game(19, 'CHI', 'SEA', 20, 31), game(19, 'NYG', 'MIN', 10, 30), game(19, 'CAR', 'DET', 14, 35)]
WILD_R = [result('wc', *x) for x in (('NE', 'DEN'), ('JAX', 'PIT'), ('KC', 'CIN'), ('SEA', 'CHI'), ('MIN', 'NYG'), ('DET', 'CAR'))]
ALL_R = WILD_R + [result('div', *x) for x in (('BUF', 'NE'), ('KC', 'JAX'), ('SF', 'SEA'), ('DET', 'MIN'))] + [result('conf', 'BUF', 'KC'), result('conf', 'SF', 'DET'), result('sb', 'BUF', 'SF')]
CHOICE = (['NE', 'JAX', 'KC', 'CHI', 'MIN', 'DET'], ['BUF', 'KC', 'SF', 'CHI'], ['BUF', 'SF'], 'BUF')
WON = {**{('wc', t): t != 'CHI' for t in CHOICE[0]}, ('div', 'BUF'): True, ('div', 'CHI'): False}

LOOK = """() => {
  const root = document.getElementById('camPlayoffs'), seen = n => n && n.getClientRects().length > 0, txt = n => n ? n.textContent.replace(/\\s+/g, ' ').trim() : null;
  const teams = [...root.querySelectorAll('.cam-po-team:not(.is-empty)')].filter(seen);
  const hit = teams.filter(t => { const parts = [...t.querySelectorAll('.cam-po-seed,.cam-po-crest,.cam-po-abbr,.cam-po-nick,.cam-po-mark,.cam-po-score')].filter(seen).map(n => { const r = document.createRange(); r.selectNodeContents(n); const b = n.matches('.cam-po-crest,.cam-po-mark') ? n.getBoundingClientRect() : r.getBoundingClientRect(); return b; });
    const box = t.getBoundingClientRect();
    return parts.some(a => a.right > box.right + .5 || a.left < box.left - .5) || parts.some((a, i) => parts.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 3 && b.top < a.bottom - 3)); }).map(t => t.dataset.team);
  const col = name => [...root.querySelectorAll('.cam-po-conf .cam-po-col.is-' + name + ' .cam-po-match')].map(m => [...m.children].map(c => c.dataset.team || '·').join('-'));
  return { title: txt(root.querySelector('.cam-po-title')), meter: txt(root.querySelector('.cam-po-meter')), wc: col('wc'), div: col('div'), conf: col('conf'),
    gold: [...root.querySelectorAll('.cam-po-team.is-gold')].map(n => n.dataset.team).join(), miss: [...root.querySelectorAll('.cam-po-team.is-miss')].map(n => n.dataset.team).join(), live: [...root.querySelectorAll('.cam-po-team.is-live')].map(n => n.dataset.team).join(),
    sb: [...root.querySelectorAll('.cam-tp-side')].map(n => n.dataset.team || '·'), sbOn: root.querySelector('.cam-tp-side.is-selected')?.dataset.team || null, champ: txt(root.querySelector('.cam-po-champ-name')), hint: txt(root.querySelector('.cam-po-hints')),
    crash: hit, over: document.documentElement.scrollWidth - innerWidth, small: [...root.querySelectorAll('button')].filter(b => seen(b) && b.getBoundingClientRect().height < 44).map(txt),
    cut: [...root.querySelectorAll('.cam-po-heads span,.cam-po-name,.cam-po-title,.cam-po-meter,.cam-po-champ-name,.cam-po-name small')].filter(n => seen(n) && n.scrollWidth > n.clientWidth + 1).map(txt) };
}"""


def opened(st=None, tab=True, **k):
    data = {'state': st, 'user': k.pop('user', 'u1'), 'admin': k.pop('admin', False), 'today': k.pop('today', None), 'table': k.pop('table', None), 'opens': k.pop('opens', None)}
    extra = k.pop('extra', '')
    ctx = fp.full_page(fake_js=FAKE % json.dumps(data) + extra, height=900, **{'width': 390, 'scale': 1, **k})
    return ctx


def bracket(page):
    page.goto(page.url.split('?')[0] + '?s=nfl&v=cuadro'); page.wait_for_function("() => document.body.dataset.camTab === 'cuadro' && document.querySelector('#camPlayoffs > *')", timeout=15000)
    page.wait_for_timeout(500)
    return page.evaluate(LOOK)


def tidy(st, where): assert not st['crash'] and st['over'] <= 0 and not st['small'] and not st['cut'], f'{where}: {st["crash"]} {st["over"]} {st["small"]} {st["cut"]}'
def tap(page, stage, team): page.click(f'#camPlayoffs button[data-stage="{stage}"][data-team="{team}"]'); page.wait_for_timeout(60)
def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / f'{name}.png'), full_page=True)


# 1 · Fuera de temporada y sin cuadro: ni archivos ni pestaña ni tarjeta.
for st, today in ((state(), '2027-04-10T17:00:00Z'), (None, None)):
    with opened(st, today=today) as page:
        page.evaluate("filterByCategory('NFL')"); page.wait_for_timeout(900)
        got = page.evaluate("() => [document.querySelectorAll('script[src*=\"cam-playoffs.js\"]').length, document.querySelectorAll('.cam-po-card').length, [...document.querySelectorAll('.cam-section-tab')].map(b => b.textContent).join(), window.__fake.calls.filter(c => c.rpc === 'cam_playoffs_state').length > 0]")
        assert got == [0, 0, 'Hoy,Quiniela,Takes', st is None], f'fuera de temporada: {got}'
        assert not page.errors, page.errors

# 2 · Elegir, con cuenta. Tarjeta → pestaña; reglas del cuadro; guardar; fallo y reintento.
with opened(state()) as page:
    page.wait_for_selector('#camHomeJornada .cam-po-card')
    order = page.evaluate("() => ['.cam-ag-intro', '.cam-po-slot', '.cam-ag-compete'].map(s => document.querySelector('#camHomeJornada ' + s).getBoundingClientRect().top)")
    assert order == sorted(order), f'la tarjeta va tras la barra de escribir: {order}'
    assert '¿Quién gana el Super Bowl?' in page.inner_text('.cam-po-card') and 'cierra en 4' in page.inner_text('.cam-po-card')
    page.click('.cam-po-card'); page.wait_for_timeout(800)
    assert 'v=cuadro' in page.url and page.evaluate('scrollY') == 0
    st = page.evaluate(LOOK); tidy(st, 'vacío')
    assert st['wc'][:3] == ['CIN-KC', 'JAX-PIT', 'DEN-NE'] and st['div'][:2] == ['BUF-·', '·-·'] and st['meter'] == '0 de 13' and 'Se cierra' in st['hint'], st
    tap(page, 'wc', 'KC'); st = page.evaluate(LOOK)
    assert st['div'][0] == 'BUF-KC' and page.locator('#camPlayoffs button[data-stage="div"]').count() == 0, f'a medias se ve pero no se toca: {st["div"]}'
    # Pasa el 7.º: su partido sube junto al 1.º. Los otros dos se cruzan.
    tap(page, 'wc', 'JAX'); tap(page, 'wc', 'NE'); st = page.evaluate(LOOK)
    assert st['wc'][:3] == ['DEN-NE', 'CIN-KC', 'JAX-PIT'] and st['div'][:2] == ['BUF-NE', 'JAX-KC'], st
    assert page.evaluate("() => document.activeElement.dataset.team") == 'NE', 'el foco se queda en lo tocado'
    for s, t in (('div', 'BUF'), ('div', 'KC'), ('conf', 'KC'), ('wc', 'CHI'), ('wc', 'MIN'), ('wc', 'DET'), ('div', 'SF'), ('div', 'DET'), ('conf', 'SF')): tap(page, s, t)
    st = page.evaluate(LOOK); assert st['sb'] == ['KC', 'SF'] and st['sbOn'] is None and 'Te falta el campeón' in st['hint'], st
    page.wait_for_timeout(300); tap(page, 'sb', 'KC'); page.wait_for_timeout(500)
    st = page.evaluate(LOOK); tidy(st, 'lleno'); assert st['champ'] == 'Kansas City Chiefs' and st['meter'] == '13 de 13' and st['hint'].startswith('Guardado'), st
    assert page.evaluate('() => window.__fake.saves.at(-1)') == {'wc': ['NE', 'JAX', 'KC', 'CHI', 'MIN', 'DET'], 'div': ['BUF', 'KC', 'SF', 'DET'], 'conf': ['KC', 'SF'], 'sb': 'KC'}
    # Cambiar el 7.º por el 2.º: el 1.º pasa a jugar contra el 5.º, que era su rival en la final: cae lo imposible y se queda lo demás.
    tap(page, 'wc', 'DEN'); st = page.evaluate(LOOK)
    assert st['div'][:2] == ['BUF-KC', 'DEN-JAX'] and st['sb'] == ['·', 'SF'] and st['champ'] is None, st
    assert 'DET' in st['gold'] and st['conf'][1] == 'SF-DET', f'la NFC no se toca: {st}'
    # Tocar otra vez lo elegido lo quita.
    tap(page, 'conf', 'SF'); assert page.evaluate(LOOK)['sb'] == ['·', '·']
    page.wait_for_timeout(300); page.evaluate('() => { window.__fake.failSave = true; }'); n = page.evaluate('() => window.__fake.saves.length')
    tap(page, 'conf', 'SF'); page.wait_for_timeout(300); assert 'No se pudo guardar' in page.evaluate(LOOK)['hint']
    page.click('.cam-po-hints .cam-po-link'); page.wait_for_timeout(300)
    assert page.evaluate('() => window.__fake.saves.length') == n + 1 and page.evaluate(LOOK)['hint'].startswith('Guardado')
    # Atrás vuelve a Inicio, y allí la tarjeta sigue el cuadro.
    page.go_back(); page.wait_for_timeout(700); assert 'Termina tu cuadro' in page.inner_text('#camHomeJornada .cam-po-card')
    assert not page.errors, page.errors

# 3 · Sin cuenta: en el aparato; al entrar se guarda solo, sin pisar uno que ya hubiera.
with opened(state(), user=None) as page:
    st = bracket(page); tap(page, 'wc', 'KC'); st = page.evaluate(LOOK)
    assert 'Guardado en este' in st['hint'] and 'crea tu cuenta' in st['hint'] and not page.evaluate('() => window.__fake.saves.length'), st['hint']
    page.reload(); page.wait_for_selector('#camPlayoffs .cam-po-team.is-gold'); assert page.evaluate(LOOK)['gold'] == 'KC'
    draft = page.evaluate("() => localStorage.getItem('cam:playoffs:anon:7')"); assert draft
for before, want in (([], 'KC'), (picks(['DEN'] + [None] * 5, [], [], None), 'DEN')):
    with opened(state(mine=before), extra="try{localStorage.setItem('cam:playoffs:anon:7',%s)}catch(e){}" % json.dumps(draft)) as page:
        st = bracket(page); assert st['gold'] == want, f'al entrar: {st["gold"]}'
        assert page.evaluate("() => (window.__fake.po.mine || []).map(p => p.team_id).join()") == want

# 4 · Cerrado, a medias y terminado; anchos, noche y día.
mid = WILD_R + [result('div', 'BUF', 'NE')]
games = WILD + [game(20, 'BUF', 'NE', 34, 17, h=-6), game(20, 'JAX', 'KC', 14, 10, 'live', -1), game(20, 'SF', 'SEA', status='scheduled', h=20)]
for width, dark in ((320, True), (320, False), (390, True), (390, False), (820, True), (1366, True), (1366, False)):
    where = f'{width} {"noche" if dark else "día"}'
    with opened(state(mine=picks(*CHOICE)), width=width, dark=dark) as page:
        tidy(bracket(page), where + ' abierto'); shot(page, f'abierto-{width}-{"noche" if dark else "dia"}')
    with opened(state(False, picks(*CHOICE, WON), mid, games), width=width, dark=dark) as page:
        st = bracket(page); tidy(st, where + ' cerrado')
        assert st['title'] == 'Tu cuadro' and st['meter'] == '14 puntos · 6 de 13' and st['miss'] == 'CHI,CHI' and st['live'] == 'KC,BUF,SF,SF' and st['champ'] == 'Buffalo Bills', f'{where}: {st}'
        assert page.locator('#camPlayoffs button.cam-po-team, #camPlayoffs button.cam-tp-side').count() == 0
        page.click('.cam-po-switch button >> nth=1'); page.wait_for_timeout(200); st = page.evaluate(LOOK); tidy(st, where + ' de verdad')
        assert st['gold'] == 'NE,KC,JAX,BUF,SEA,DET,MIN' and st['div'] == ['BUF-NE', 'JAX-KC', 'SF-SEA', 'DET-MIN'] and st['conf'][0] == 'BUF-·' and page.locator('.cam-po-score').count() == 16, f'{where}: {st}'
        page.click('.cam-po-board > .cam-po-link'); page.wait_for_timeout(300); assert page.locator('.cam-po-list li').count() == 2; tidy(page.evaluate(LOOK), where + ' tabla')
        shot(page, f'cerrado-{width}-{"noche" if dark else "dia"}')
        page.evaluate("filterByCategory('Todos')"); page.wait_for_timeout(500)
        assert 'lleva 14 puntos' in page.inner_text('.cam-po-card') and 'Bills siguen vivos' in page.inner_text('.cam-po-card') and page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0
# Los nombres más largos de la liga, con marca y con marcador.
LONG = {'AFC': ['DEN', 'PIT', 'NE', 'IND', 'LAC', 'JAX', 'HOU'], 'NFC': ['TB', 'WAS', 'ARI', 'SEA', 'CAR', 'MIN', 'DAL']}
SEEDS_, SEEDS = SEEDS, LONG
long_mine = picks(['PIT', 'NE', 'LAC', 'WAS', 'ARI', 'SEA'], ['DEN', 'PIT', 'TB', 'WAS'], ['DEN', 'WAS'], 'WAS')
long_games = [game(19, 'PIT', 'HOU', 24, 10), game(19, 'NE', 'JAX', 24, 10), game(19, 'IND', 'LAC', 10, 24), game(19, 'WAS', 'DAL', 24, 10), game(19, 'ARI', 'MIN', 24, 10), game(19, 'SEA', 'CAR', 24, 10), game(20, 'TB', 'SEA', 24, 10), game(20, 'WAS', 'ARI', 24, 10), game(20, 'DEN', 'LAC', 24, 10), game(20, 'PIT', 'NE', 24, 10)]
long_r = [result('wc' if g['week'] == 19 else 'div', g['winner_id'], g['away_id'] if g['winner_id'] == g['home_id'] else g['home_id']) for g in long_games]
for width in (320, 390, 430, 700, 760, 900, 1024, 1280, 1366, 1600):
    with opened(state(mine=long_mine), width=width) as page: tidy(bracket(page), f'nombres largos {width}')
    with opened(state(False, [], long_r, long_games), width=width) as page: tidy(bracket(page), f'nombres largos con marcador {width}')
SEEDS = SEEDS_
won = {**WON, ('div', 'KC'): True, ('div', 'SF'): True, ('conf', 'BUF'): True, ('conf', 'SF'): True, ('sb', 'BUF'): True}
with opened(state(False, picks(*CHOICE, won), ALL_R, games)) as page:
    st = bracket(page); tidy(st, 'final'); assert st['champ'] == 'Buffalo Bills' and st['meter'] == '44 puntos · 11 de 13' and 'Acertaste el campeón' in page.inner_text('#camPlayoffs'), st
    page.evaluate("filterByCategory('Todos')"); page.wait_for_timeout(500); assert 'Bills, campeones' in page.inner_text('.cam-po-card'); shot(page, 'final-inicio')
with opened(state(False, [], [{**r, 'h': -24 * 9} for r in ALL_R], games)) as page:
    page.wait_for_timeout(800); assert page.locator('.cam-po-card').count() == 0, 'nueve días después del Super Bowl la tarjeta ya no está'
    assert bracket(page)['champ'] == 'Buffalo Bills', 'el cuadro sigue en su pestaña'

# 5 · Admin: traer, confirmar en dos pasos y abrir; y un resultado a mano.
table = [{'conf': c, 'seed': i + 1, 'team_id': t, 'record': '10-7', 'in': i < 5} for c in SEEDS for i, t in enumerate(SEEDS[c] + [{'AFC': 'CLE', 'NFC': 'LAR'}[c]])]
with opened(None, admin=True, table=table, opens=state(), admin_view=False) as page:
    page.wait_for_timeout(600); page.evaluate("filterByCategory('NFL')"); page.wait_for_timeout(600)
    assert 'Cuadro' not in page.inner_text('#camSectionTabs'), 'en vista de usuario un admin no ve nada nuevo'
    page.click('#camAdminButton'); page.click('.cam-ap-row[data-action="bracket"]'); page.wait_for_load_state('load'); page.wait_for_selector('.cam-po-admin', timeout=15000)
    page.click('.cam-po-admin .cam-po-btn'); page.wait_for_selector('.cam-po-form'); assert '10 de 14' in page.inner_text('.cam-po-admin-note')
    page.select_option('.cam-po-form select[name="AFC7"]', 'BUF'); page.click('.cam-po-confirm button'); assert 'repetido' in page.inner_text('.cam-po-admin-note') and not page.evaluate('() => window.__fake.opened')
    page.select_option('.cam-po-form select[name="AFC7"]', 'CLE'); page.click('.cam-po-confirm button'); assert not page.evaluate('() => window.__fake.opened')
    page.click('.cam-po-confirm button'); page.wait_for_timeout(700)
    sent = page.evaluate('() => window.__fake.opened'); assert sent['p_season'] == 2026 and len(sent['p_teams']) == 14 and sent['p_teams'][6]['team_id'] == 'CLE'
    assert page.evaluate(LOOK)['title'] == 'Arma tu cuadro'; assert not page.errors, page.errors
with opened(state(False, [], [r for r in WILD_R if r['winner_id'] != 'KC'], [g for g in WILD if g['home_id'] != 'CIN'] + [game(19, 'CIN', 'KC', status='scheduled', h=-20)]), admin=True) as page:
    bracket(page); assert page.locator('.cam-po-admin-row').count() == 1
    page.click('.cam-po-admin-row button >> nth=1'); page.wait_for_timeout(300)
    assert page.evaluate('() => window.__fake.hand') == {'p_playoffs': 7, 'p_stage': 'wc', 'p_winner': 'KC', 'p_loser': 'CIN'}
print('playoffs: todo OK')
