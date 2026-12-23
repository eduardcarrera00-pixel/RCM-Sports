"""Perfil como ficha de jugador (21 dic 2026).

Página completa en Chromium con tests/full-page.py y el Supabase falso de
tests/fake-supabase.js (sin red), a 320, 390 y 1366 px, de día y de noche:
ficha con tres cifras, misión, modos, medallas y campeones; Takes y Picks en una
sola lista sin repetidos ni filas aplastadas; Grupo; editar; perfil ajeno y
vacío; pestañas en la dirección; una llamada por dato; sin textos cortados ni
errores de consola.

Uso: python3 -B tests/profile-overview.py [--shots DIR] [--only 390-dia]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

U = {'ana': 'a0000000-0000-4000-8000-000000000001', 'beto': 'b0000000-0000-4000-8000-000000000002',
     'carla': 'c0000000-0000-4000-8000-000000000003', 'dani': 'd0000000-0000-4000-8000-000000000004',
     'eva': 'e0000000-0000-4000-8000-000000000005'}

MODEL = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {};
const U = %(users)s;
const NAMES = {[U.ana]: 'ana_futbolera', [U.beto]: 'beto_crack', [U.carla]: 'carla', [U.dani]: 'dani', [U.eva]: 'eva_nfl'};
const D = d => new Date(Date.now() - d * 864e5).toISOString();
const ok = data => ({data, error: null});
const me = () => F.user?.id || null;
F.user = F.start ? {id: U[F.start], is_anonymous: false, created_at: '2026-10-12T15:00:00Z', user_metadata: {username: NAMES[U[F.start]]}} : null;
const take = (id, title, extra) => Object.assign({id, title, sport: 'champions', competition: 'Champions League',
  body: 'Con Mbappé en este nivel no hay rival en Europa.', created_at: D(18), upvotes: 9, downvotes: 2, my_vote: null}, extra || {});
const OVERVIEW = {
  // Ana: con datos (mejor Take y mejor Pick).
  [U.ana]: {user_id: U.ana, username: 'ana_futbolera', joined_month: '2026-10',
    takes: {count: 12, up: 40, down: 10, top: take('d1000000-0000-4000-8000-000000000001',
      'El Madrid gana la Champions con Mbappé de figura y Vinícius de socio de lujo en cada partido', {kind: 'best', type: 'take', points: 13})},
    picks: {count: 8, won: 5, lost: 3, top: {kind: 'best', id: 'c1000000-0000-4000-8000-000000000001', title: 'Barça gana',
      legs: [{event: 'Barcelona vs Sevilla', selection: 'Barcelona · MONEYLINE (3-WAY)', sport: 'Fútbol'}],
      american_odds: 240, result_points: 2.4, outcome: 'won', created_at: D(5)}},
    quiniela: {nfl: {position: 4, of: 12, points: 28, hits: 7, resolved: 12}, football: {position: 2, of: 7, points: 10, hits: 3, resolved: 5},
      parties: [{id: 'f1000000-0000-4000-8000-000000000001', name: 'Los Compas', sport: 'all', position: 1, member_count: 5}]}},
  // Beto: sin aciertos (Take más apoyado, Último Pick), solo NFL.
  [U.beto]: {user_id: U.beto, username: 'beto_crack', joined_month: '2026-09',
    takes: {count: 3, up: 6, down: 1, top: take('d1000000-0000-4000-8000-000000000002', 'Los Chiefs vuelven al Super Bowl',
      {kind: 'supported', type: 'take', net: 5, sport: 'nfl', competition: null, upvotes: 6, downvotes: 1})},
    picks: {count: 1, won: 0, lost: 0, top: {kind: 'last', id: 'c1000000-0000-4000-8000-000000000002', title: 'Chiefs',
      legs: [{event: 'Chiefs vs Bills', selection: 'Chiefs · MONEYLINE', sport: 'NFL'}, {event: 'Eagles vs Giants', selection: 'Eagles', sport: 'NFL'}],
      american_odds: 120, result_points: 0, outcome: 'pending', created_at: D(1)}},
    quiniela: {nfl: {position: 9, of: 12, points: 6, hits: 2, resolved: 9}, football: null, parties: []}},
  // Carla y Dani: no han participado.
  [U.carla]: {user_id: U.carla, username: 'carla', joined_month: '2026-11', takes: {count: 0, up: 0, down: 0, top: null},
    picks: {count: 0, won: 0, lost: 0, top: null}, quiniela: {nfl: null, football: null, parties: []}},
  [U.dani]: {user_id: U.dani, username: 'dani', joined_month: '2026-11', takes: {count: 0, up: 0, down: 0, top: null},
    picks: {count: 0, won: 0, lost: 0, top: null}, quiniela: {nfl: null, football: null, parties: []}},
  // Eva: un Take de la NFL sin votos (con la línea de contexto) y dos campeones.
  [U.eva]: {user_id: U.eva, username: 'eva_nfl', joined_month: '2026-11',
    takes: {count: 1, up: 0, down: 0, top: take('d1000000-0000-4000-8000-000000000005', 'Campeón NFL',
      {kind: 'supported', type: 'take', net: 0, sport: 'nfl', competition: null, upvotes: 0, downvotes: 0,
       body: 'NFL · NFC · NFC North\n\nBears, Caleb y su lesión llevarán a Chicago a su superbowl'})},
    picks: {count: 0, won: 0, lost: 0, top: null}, quiniela: {nfl: null, football: null, parties: []}}
};
const CHAMPIONS = {[U.eva]: [
  {competition: 'laliga', season: '2026/27', team: 'FC Barcelona', points: 3, state: 'pending', awarded_points: 0},
  {competition: 'nfl', season: '2026/27', team: 'Kansas City Chiefs', points: 5, state: 'pending', awarded_points: 0}]};
const PARTY = {
  [U.ana]: {parties: [
      {id: 'f1000000-0000-4000-8000-000000000001', name: 'Los Compas', kind: 'quiniela', sport: 'all', member_count: 5, position: 1, week_position: 1, show_on_profile: true, is_owner: true},
      {id: 'f2000000-0000-4000-8000-000000000002', name: 'Domingos de NFL con los del trabajo 🏈', kind: 'quiniela', sport: 'nfl', member_count: 8, position: 3, week_position: 2, show_on_profile: false, is_owner: false},
      {id: 'f3000000-0000-4000-8000-000000000003', name: 'Los del barrio ⚽', kind: 'picks', sport: 'football', member_count: 3, position: 1, show_on_profile: true},
      {id: 'f4000000-0000-4000-8000-000000000004', name: 'Takes de la oficina', kind: 'takes', sport: 'all', member_count: 2, position: 2, show_on_profile: true}],
    quiniela: {nfl: {position: 4, of: 12, points: 28, hits: 7, resolved: 12}, football: {position: 2, of: 7, points: 10, hits: 3, resolved: 5}},
    recent: [
      {sport: 'nfl', competition: 'nfl', home_name: 'Bills', away_name: 'Chiefs', pick_label: 'Bills', state: 'won', points: 4, kickoff: D(2)},
      {sport: 'football', competition: 'laliga', home_name: 'Barcelona', away_name: 'Real Madrid', pick_label: 'Empate', state: 'lost', points: 0, kickoff: D(3)},
      {sport: 'nfl', competition: 'nfl', home_name: 'Jacksonville Jaguars', away_name: 'Tampa Bay Buccaneers', pick_label: 'Jaguars', state: 'won', points: 6, kickoff: D(9)}],
    last_sport: 'nfl'},
  [U.beto]: {parties: [{id: null, name: 'Los Compas', kind: 'quiniela', sport: 'all', member_count: 5, position: 4},
      {id: null, name: 'Picks de los martes', kind: 'picks', sport: 'all', member_count: 6, position: 2}],
    quiniela: {nfl: {position: 9, of: 12, points: 6, hits: 2, resolved: 9}, football: null},
    recent: [{sport: 'nfl', competition: 'nfl', home_name: '49ers', away_name: 'Cowboys', pick_label: '49ers', state: 'lost', points: 0, kickoff: D(4)}],
    last_sport: null},
  [U.carla]: {parties: [], quiniela: {nfl: null, football: null}, recent: [], last_sport: null},
  [U.dani]: {parties: [], quiniela: {nfl: null, football: null}, recent: [], last_sport: null}
};
F.rpc.cam_profile_overview = ({p_user}) => ok(OVERVIEW[p_user] || null);
F.rpc.cam_profile_party = ({p_user}) => ok(Object.assign({own: p_user === me()}, PARTY[p_user] || PARTY[U.carla]));
// La tabla de cada grupo: Ana va detrás de Beto por 2.
F.rpc.cam_party_ranking = ({p_party}) => { const p = PARTY[U.ana].parties.find(x => x.id === p_party); if (!p) return {data: null, error: {message: 'no'}};
  const rows = [{user_id: U.beto, username: 'beto_crack', points: 12, correct: 6, attempts: 9, position: 1}, {user_id: U.ana, username: 'ana_futbolera', points: 10, correct: 5, attempts: 9, position: 2, is_me: true}];
  return ok(Object.assign({party: {...p, code: 'K7M2QX'}, month: rows, total: rows}, p.kind === 'quiniela' ? {week: rows} : {})); };
// Lo que cargan las pestañas Takes y Picks (solo al abrirlas).
const mine = {author_id: U.ana, author: 'ana_futbolera', hidden: false};
const takes = [take('d1000000-0000-4000-8000-000000000001', 'El Madrid gana la Champions', mine),
  take('d1000000-0000-4000-8000-000000000011', 'Segundo Take', {...mine, upvotes: 3, downvotes: 6, created_at: D(20)}),
  take('d1000000-0000-4000-8000-000000000012', 'Tercer Take', {...mine, upvotes: 5, downvotes: 1, created_at: D(22), sport: 'nfl', competition: null}),
  take('d1000000-0000-4000-8000-000000000013', 'Cuarto Take', {...mine, upvotes: 0, downvotes: 0, created_at: D(24)})];
F.rpc.ae_set_my_profile_unpopular_take = () => ok(true);
// Primeros pasos: lo que falta se cuenta sin traer filas (count + head).
F.tables.cam_nfl_picks = []; F.tables.cam_football_picks = []; F.tables.cam_party_members = [];
F.rpc.ae_my_free_takes = () => ok(takes);
F.rpc.ae_public_take_profile = ({p_author_id}) => ok(p_author_id === U.ana ? takes : []);
F.rpc.ae_my_profile_unpopular_take = () => ok(null);
F.rpc.ae_take_prestige = () => ok([]);
F.rpc.ae_take_legendary = () => ok([]);
F.rpc.ae_user_champion_picks = ({p_user_id}) => ok(CHAMPIONS[p_user_id] || []);
F.tables.ae_pick_feed = [{id: 'c1000000-0000-4000-8000-000000000001', user_id: U.ana, author: 'ana_futbolera', title: 'Barça gana',
  legs: [{event: 'Barcelona vs Sevilla', selection: 'Barcelona · MONEYLINE (3-WAY)', sport: 'Fútbol'}], american_odds: 240,
  created_at: D(5), outcome: 'won', result_points: 2.4, moderation_status: 'approved', hidden: false, upvotes: 1, downvotes: 0},
  {id: 'c1000000-0000-4000-8000-000000000011', user_id: U.ana, author: 'ana_futbolera', title: 'Chiefs', legs: [{event: 'Chiefs vs Bills', selection: 'Chiefs · MONEYLINE', sport: 'NFL'}],
   american_odds: -130, created_at: D(1), outcome: 'pending', result_points: 0, moderation_status: 'approved', hidden: false, upvotes: 0, downvotes: 0},
  {id: 'c1000000-0000-4000-8000-000000000012', user_id: U.ana, author: 'ana_futbolera', title: 'Arsenal', legs: [{event: 'Arsenal vs Chelsea', selection: 'Arsenal · MONEYLINE', sport: 'Fútbol'}],
   american_odds: 110, created_at: D(8), outcome: 'lost', result_points: -1, moderation_status: 'approved', hidden: false, upvotes: 0, downvotes: 0}];
F.rpc.cam_party_mine = () => ok([]);
F.rpc.cam_username_status = () => ok({username: NAMES[me()], can_change: true});
})();
""" % {'users': json.dumps(U)}

CLIPPED = (ROOT / 'tests/parties.py').read_text(encoding='utf8').split('CLIPPED = r"""', 1)[1].split('"""', 1)[0]
SELECTOR = '#aeProfileTabs, #camProfileOverview, #camProfileParties, #camProfileQuiniela, .cam-profile-head'

STATE = """() => {
  const $ = id => document.getElementById(id);
  const vis = n => Boolean(n && n.getClientRects().length && !n.closest('[hidden]'));
  const tab = [...document.querySelectorAll('#aeProfileTabs button')].find(b => b.getAttribute('aria-selected') === 'true');
  // Texto tal cual está escrito (sin las mayúsculas del CSS), solo lo visible.
  const txt = n => { if (!n) return ''; const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); const out = [];
    while (w.nextNode()) { const t = w.currentNode.textContent.trim(); if (t && w.currentNode.parentElement.getClientRects().length) out.push(t); }
    return out.join(' ').replace(/\\s+/g, ' '); };
  const calls = window.__fake.calls.filter(c => c.rpc || c.table).map(c => c.rpc || ('from:' + c.table));
  return {open: $('aeProfileDialog').open, tab: tab ? tab.id : null,
    tabs: [...document.querySelectorAll('#aeProfileTabs button')].filter(b => !b.hidden).map(b => b.textContent.trim()),
    title: $('aeProfileTitle').textContent, url: location.search, history: history.length,
    overview: vis($('camProfileOverview')), party: vis($('camProfileParties')), takes: vis($('aeProfileTakes')),
    kinds: [...document.querySelectorAll('#camProfileOverview .cam-fj-grid > [data-kind]')].map(n => n.dataset.kind),
    modes: [...document.querySelectorAll('#camProfileOverview .cam-fj-mode')].map(txt),
    mission: txt(document.querySelector('#camProfileOverview .cam-fj-mission')),
    medals: [...document.querySelectorAll('#camProfileOverview .cam-fj-medal')].map(n => [txt(n), n.classList.contains('is-earned')]),
    figures: [...document.querySelectorAll('#camProfileHighlights li')].filter(vis).map(txt),
    edit: vis($('camProfileEditOpen')), invite: vis($('camProfileInvite')),
    shareIcon: $('camProfileShare').classList.contains('is-icon'), shareText: txt($('camProfileShare')),
    kicker: vis($('camProfileKicker')), focus: document.activeElement ? document.activeElement.id || document.activeElement.className : '',
    jornadas: vis($('camProfileQuiniela')),
    partyText: txt($('camProfileParties')),
    calls, overflow: $('aeProfileDialog').scrollWidth - $('aeProfileDialog').clientWidth};
}"""

ERRORS_JS = "window.__consoleErrors || []"


def open_page(start, dark, width, query=''):
    height = 844 if width < 700 else 900
    fake = ("window.__fake=window.__fake||{};" + (f"window.__fake.start={start!r};" if start else '') + MODEL)
    ctx = fp.full_page(fake_js=fake, dark=dark, width=width, height=height, scale=2 if width < 700 else 1)
    page = ctx.__enter__()
    page._ctx = ctx
    page.console_errors = []
    page.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and page.console_errors.append(m.text))
    if query:
        page.goto(page.url.split('?')[0] + query, wait_until='load')
        page.wait_for_timeout(1500)
    return page


def close(page):
    page._ctx.__exit__(None, None, None)


def state(page):
    return page.evaluate(STATE)


def check_clean(page, where):
    bad = page.evaluate(CLIPPED, SELECTOR)
    assert not bad, (where, bad)
    assert not page.errors, (where, page.errors)
    assert not page.console_errors, (where, page.console_errors)
    assert state(page)['overflow'] <= 1, (where, 'desbordamiento horizontal')


def shot(page, name):
    if SHOTS:
        page.screenshot(path=str(SHOTS / f'{name}.png'), full_page=False)


def shot_full(page, name, panel):
    """Captura toda la ventana del perfil hasta el final de la pestaña (para revisar)."""
    if not SHOTS:
        return
    page.evaluate("document.getElementById('aeProfileDialog').scrollTop = 0")
    h = page.evaluate(f"""(() => {{ const d = document.getElementById('aeProfileDialog');
      const p = document.getElementById({panel!r}); return Math.ceil(p.getBoundingClientRect().bottom - d.getBoundingClientRect().top + d.scrollTop) + 8; }})()""")
    vp = page.viewport_size
    page.set_viewport_size({'width': vp['width'], 'height': max(vp['height'], h)})
    page.wait_for_timeout(250)
    page.screenshot(path=str(SHOTS / f'{name}.png'))
    page.set_viewport_size(vp)
    page.wait_for_timeout(150)


def bottom_of(page, panel):
    """Altura (en px de pantalla) desde arriba del perfil hasta el final de un panel."""
    return page.evaluate(f"""(() => {{ const d = document.getElementById('aeProfileDialog');
      d.scrollTop = 0; const p = document.getElementById({panel!r});
      return p.getBoundingClientRect().bottom - d.getBoundingClientRect().top; }})()""")


def open_own(page, width):
    if width < 700:
        page.click('#camNavProfile')           # barra inferior del teléfono
    else:
        page.evaluate("document.getElementById('aeMyTakesButton').click()")
    page.wait_for_selector('#camProfileOverview .cam-fj-modes', timeout=8000)
    page.wait_for_timeout(250)


TABS = ['Resumen', 'Takes', 'Picks', 'Rangos', 'Grupo']


def scenario_own(dark, width, tag):
    page = open_page('ana', dark, width)
    try:
        open_own(page, width)
        st = state(page)
        assert st['tab'] == 'aeProfileTabOverview' and st['overview'] and not st['takes'], (tag, 'abre en Resumen', st)
        assert st['tabs'] == TABS, (tag, st['tabs'])
        assert not st['kicker'] and st['focus'] == 'aeProfileTitle', (tag, 'el foco va al nombre', st['focus'])
        assert st['edit'] and not st['invite'] and st['shareText'] == 'Compartir perfil', (tag, st)
        assert st['figures'] == ['2.º Histórico Fútbol', '60 % Acierto', '10 Puntos'], st['figures']
        # Una llamada por dato; el resumen no carga Takes, Picks ni Grupo.
        for name in ('cam_profile_overview', 'ae_user_champion_picks', 'ae_take_prestige'):
            assert st['calls'].count(name) == 1, (tag, name, st['calls'])
        assert not any(c in st['calls'] for c in ('ae_my_free_takes', 'from:ae_pick_feed', 'cam_profile_party')), (tag, st['calls'])
        # Con los cuatro pasos hechos no hay misión.
        assert st['kinds'] == ['modes', 'medals'], (tag, st['kinds'])
        assert st['modes'] == ['Quiniela NFL 7 de 12 aciertos · 28 pts 4.º', 'Quiniela Fútbol 3 de 5 aciertos · 10 pts 2.º',
                               'Los Compas Grupo de 5 personas 1.º', 'Picks 5 de 8 acertados 8', 'Takes 80 % de apoyo · 50 votos 12'], st['modes']
        assert st['medals'] == [['Podio Fútbol', True], ['Primer Pick acertado', True], ['Un Take cumplido', True], ['Campeón acertado', False]], st['medals']
        if width == 390:
            h = bottom_of(page, 'camProfileOverview')
            assert h <= 1.5 * 844, (tag, 'ficha + resumen en 1,5 pantallas', h)
        check_clean(page, tag + ' resumen propio')
        shot_full(page, f'{tag}-perfil-completo', 'camProfileOverview')

        # Takes: una sola lista, sin repetidos; el título abre la conversación.
        page.click('#camProfileOverview [data-mode=takes]')
        page.wait_for_selector('#aeProfileTakes .cam-fj-take')
        page.wait_for_timeout(200)
        st = state(page)
        assert st['tab'] == 'aeProfileTabTakes' and st['calls'].count('ae_my_free_takes') == 1, (tag, st['calls'])
        titles = page.eval_on_selector_all('#aeProfileDialog .ae-profile-take-title-link', 'ns => ns.map(n => n.textContent)')
        assert len(titles) == len(set(titles)) == 4, titles
        assert page.locator('#aeProfilePublish').is_visible() and page.inner_text('#aeProfileTakeAccuracy').split() == ['4', 'Takes', '65', '%', 'Apoyo', '26', 'Votos']
        page.click('#aeProfileTakes [data-order=debate]')
        assert page.locator('#aeProfileTakes .ae-profile-take-title-link').first.inner_text() == 'Segundo Take', 'el más cuestionado primero'
        # Unpopular Take: se elige arriba y queda marcado en la lista.
        page.click('.cam-fj-choose')
        page.select_option('.ae-profile-unpopular-select', label=page.locator('.ae-profile-unpopular-select option').nth(2).inner_text())
        page.click('.ae-profile-unpopular-save')
        page.wait_for_selector('#aeProfileTakes .cam-fj-take.is-chosen')
        assert page.locator('.cam-fj-choose').count() == 0
        check_clean(page, tag + ' takes')
        shot(page, f'{tag}-takes')
        page.locator('#aeProfileTakes .ae-profile-take-title-link').first.click()
        page.wait_for_selector('#aeTakeDiscussion[open]')
        page.evaluate("document.getElementById('aeTakeDiscussion').close()")
        page.wait_for_timeout(200)

        # Picks: filas completas (ninguna aplastada), filtro y ficha.
        page.click('#aeProfileTabPicks')
        page.wait_for_selector('#aeProfilePicks .cam-fj-pick')
        page.wait_for_timeout(200)
        heights = page.eval_on_selector_all('#aeProfilePicks .cam-fj-pick', 'ns => ns.map(n => n.getBoundingClientRect().height)')
        assert len(heights) == 3 and min(heights) >= 60, heights
        assert page.locator('#aeProfilePicks .cam-fj-pick').first.inner_text().split('\n') == ['Pendiente', page.locator('.cam-fj-pick-meta span').nth(1).inner_text(), 'Chiefs vs Bills', 'Chiefs gana', '-130'], page.locator('#aeProfilePicks .cam-fj-pick').first.inner_text()
        assert 'MONEYLINE' not in page.inner_text('#aeProfilePicks')
        assert page.inner_text('#aeProfileAccuracy .cam-fj-strip').split('\n')[-2] == '+1,40'
        check_clean(page, tag + ' picks')
        shot(page, f'{tag}-picks')
        page.click('#aeProfilePicks [data-order=won]')
        assert page.locator('#aeProfilePicks .cam-fj-pick').count() == 1
        page.click('#aeProfilePicks .cam-fj-pick')
        page.wait_for_function("new URL(location.href).searchParams.get('pick') === 'c1000000-0000-4000-8000-000000000001'")
        page.evaluate("document.getElementById('cpDialog')?.close()")
        page.wait_for_timeout(250)

        # Grupo: una fila de la quiniela lleva allí, con las jornadas y las clasificaciones debajo.
        page.click('#aeProfileTabOverview')
        page.wait_for_timeout(200)
        page.click('#camProfileOverview [data-mode=football]')
        page.wait_for_selector('#camProfileParties [data-group] .cam-rg-task', timeout=8000)
        page.wait_for_selector('#camProfileQuiniela .cam-qh-message', timeout=8000)
        page.wait_for_timeout(250)
        st = state(page)
        assert st['tab'] == 'aeProfileTabParty' and st['party'] and st['jornadas'] and not st['overview'], (tag, st)
        txt = st['partyText']
        assert txt.startswith('Tus grupos') and 'Los Compas Vas 2.º de 2, a 2 puntos de @beto_crack.' in txt and 'Oculto en tu perfil' in txt, txt
        assert 'Crear otro' in txt and 'Más grupos' in txt and 'Takes de la oficina' in txt and 'parties' not in txt, txt
        check_clean(page, tag + ' grupo')
        shot_full(page, f'{tag}-grupo-completo', 'camProfileQuiniela')
        assert st['calls'].count('cam_profile_party') == 1 and st['calls'].count('cam_profile_overview') == 1, (tag, 'sin llamadas repetidas', st['calls'])

        # Editar: ocupa la ventana, sin nada de la ficha debajo; y se vuelve.
        page.click('#camProfileEditOpen')
        page.wait_for_timeout(200)
        shown = page.evaluate("[...document.getElementById('aeProfileDialog').children].filter(n => n.getClientRects().length).map(n => n.id)")
        assert shown == ['camProfileEdit'], (tag, 'editar', shown)
        page.click('#camProfileEditBack')
        assert page.locator('#aeProfileTabs').is_visible()
    finally:
        close(page)


def scenario_own_empty(dark, width, tag):
    page = open_page('dani', dark, width)
    try:
        open_own(page, width)
        page.wait_for_selector('#camProfileOverview .cam-fj-mission', timeout=8000)
        st = state(page)
        assert st['kinds'] == ['mission', 'modes', 'medals'], (tag, st['kinds'])
        assert st['mission'] == 'Tu siguiente misión 0 de 4 Publica tu primer Take Di qué va a pasar Escribir', st['mission']
        assert [m.split(' ›')[0].split()[-1] for m in st['modes']] == ['Jugar', 'Jugar', 'Subir', 'Escribir'], st['modes']
        assert not st['figures'] and not any(m[1] for m in st['medals']), st
        check_clean(page, tag + ' resumen vacío')
        shot(page, f'{tag}-perfil-vacio')
        # Con un Take publicado, la misión pasa al siguiente paso.
        page.evaluate("""(() => { const o = window.__fake.rpc.cam_profile_overview; window.__fake.rpc.cam_profile_overview = a => {
          const r = o(a); r.data = JSON.parse(JSON.stringify(r.data)); r.data.takes = {count: 1, up: 0, down: 0, top: null}; return r; }; })()""")
        page.evaluate("closeAeProfile()")
        page.wait_for_timeout(200)
        open_own(page, width)
        page.wait_for_selector('#camProfileOverview .cam-fj-mission[data-step=quiniela]', timeout=8000)
        assert '1 de 4' in state(page)['mission']
        # Grupo vacío: invitación con las palabras de la web.
        page.click('#aeProfileTabParty')
        page.wait_for_selector('#camProfileParties .cam-gr-start')
        txt = state(page)['partyText']
        assert txt.startswith('Arma tu grupo') and 'Crear grupo' in txt and 'Tengo un código' in txt, txt
        check_clean(page, tag + ' grupo vacío')
        # La misión «Juega la quiniela» lleva a la quiniela NFL.
        page.click('#aeProfileTabOverview')
        page.click('#camProfileOverview .cam-fj-mission-go')
        page.wait_for_timeout(800)
        assert not page.evaluate("document.getElementById('aeProfileDialog').open")
        assert page.evaluate("currentCategory") == 'NFL'
        assert not page.errors and not page.console_errors, (page.errors, page.console_errors)
    finally:
        close(page)


def scenario_public(dark, width, tag):
    page = open_page('dani', dark, width, f"?perfil={U['ana']}")
    try:
        page.wait_for_selector('#camProfileOverview .cam-fj-modes', timeout=8000)
        st = state(page)
        assert st['tab'] == 'aeProfileTabOverview' and st['title'] == '@ana_futbolera' and st['tabs'] == TABS, st
        assert st['invite'] and not st['edit'] and not page.locator('#aeNotificationsButton').is_visible(), (tag, 'sin editar ni avisos', st)
        assert st['kinds'] == ['modes', 'takes', 'medals'], (tag, 'su mejor Take a la vista', st['kinds'])
        take = page.inner_text('#camProfileOverview [data-kind=takes]')
        assert 'Se cumplió' in take and 'pts' not in take, take
        before = st['history']
        page.click('#aeProfileTabPicks')
        page.wait_for_timeout(300)
        st = state(page)
        assert 'tab=picks' in st['url'] and st['history'] == before, (tag, 'cambiar de pestaña no suma pasos', st)
        page.click('#aeProfileTabTakes')
        page.wait_for_selector('#aeProfileTakes .cam-fj-vote')
        assert not page.locator('#aeProfilePublish').is_visible() and page.locator('.cam-fj-choose').count() == 0
        page.click('#aeProfileTabOverview')
        page.wait_for_timeout(200)
        assert 'tab=' not in state(page)['url']
        check_clean(page, tag + ' público')
        shot_full(page, f'{tag}-publico-completo', 'camProfileOverview')
    finally:
        close(page)
    # Campeones elegidos: plegados; al abrir, con su estado.
    page = open_page('dani', dark, width, f"?perfil={U['eva']}")
    try:
        page.wait_for_selector('#camProfileOverview .cam-fj-more', timeout=8000)
        st = state(page)
        assert st['kinds'] == ['modes', 'takes', 'champions'], (tag, 'sin medallas ganadas no se enseñan', st['kinds'])
        page.click('#camProfileOverview .cam-fj-more-head')
        page.wait_for_selector('#camProfileOverview .cam-ov-champ')
        champs = page.inner_text('#camProfileOverview .cam-fj-more')
        assert 'FC Barcelona' in champs and 'Kansas City Chiefs' in champs and 'en juego' in champs.lower(), champs
        check_clean(page, tag + ' campeones')
        shot(page, f'{tag}-campeones')
    finally:
        close(page)
    page = open_page('dani', dark, width, f"?perfil={U['beto']}&tab=party")
    try:
        page.wait_for_selector('#camProfileParties .cam-gr-line', timeout=8000)
        txt = state(page)['partyText']
        assert txt.startswith('Sus grupos Grupos de amigos 4.º Los Compas Quiniela · 5 miembros') and 'Crear grupo' not in txt, txt
        assert page.locator('#camProfileParties button.cam-gr-line').count() == 0, 'sin id no se abre'
        check_clean(page, tag + ' grupo público')
    finally:
        close(page)
    # Perfil público vacío: una sola línea.
    page = open_page('dani', dark, width, f"?perfil={U['carla']}")
    try:
        page.wait_for_selector('#camProfileOverview .cam-ov-status', timeout=8000)
        page.wait_for_timeout(300)
        assert page.inner_text('#camProfileOverview').strip() == '@carla todavía no ha participado'
        check_clean(page, tag + ' público vacío')
    finally:
        close(page)


def scenario_jornadas(dark, width, tag):
    # ?perfil=<propio>&tab=quiniela y «Ver mis jornadas» abren Grupo en las jornadas.
    page = open_page('ana', dark, width, f"?perfil={U['ana']}&tab=quiniela")
    try:
        page.wait_for_function("document.getElementById('aeProfileTabParty').getAttribute('aria-selected') === 'true'", timeout=8000)
        page.wait_for_selector('#camProfileQuiniela .cam-qh-message', timeout=8000)
        page.wait_for_timeout(400)
        st = state(page)
        assert st['jornadas'] and st['party'] and 'tab=party' in st['url'], (tag, st)
        # Baja hasta Tus jornadas (con el historial vacío, hasta el final).
        pos = page.evaluate("""(() => { const d = document.getElementById('aeProfileDialog'), r = document.getElementById('camProfileQuiniela').getBoundingClientRect();
          return {top: r.top, bottom: r.bottom, h: innerHeight, scrolled: d.scrollTop, max: d.scrollHeight - d.clientHeight}; })()""")
        assert pos['top'] < pos['h'] - 80 and (pos['top'] < 260 or pos['scrolled'] >= pos['max'] - 2), (tag, 'baja hasta Tus jornadas', pos)
        page.click('#aeProfileTabOverview')
        page.wait_for_timeout(200)
        assert not state(page)['jornadas']
        page.evaluate("window.camOpenQuinielaHistory('football')")
        page.wait_for_timeout(500)
        st = state(page)
        assert st['tab'] == 'aeProfileTabParty' and st['jornadas'], (tag, st)
        assert page.locator('#camProfileQuiniela [data-sport=football]').get_attribute('aria-pressed') == 'true'
        check_clean(page, tag + ' jornadas')
    finally:
        close(page)
    # Un perfil ajeno nunca enseña jornadas privadas.
    page = open_page('dani', dark, width, f"?perfil={U['beto']}&tab=quiniela")
    try:
        page.wait_for_function("document.getElementById('aeProfileTabParty').getAttribute('aria-selected') === 'true'", timeout=8000)
        page.wait_for_timeout(500)
        assert not state(page)['jornadas']
        assert not any(c in state(page)['calls'] for c in ('from:cam_nfl_picks', 'from:cam_football_picks'))
    finally:
        close(page)


def scenario_author(dark, width, tag):
    # El @autor de un Take abre el perfil en «Perfil».
    page = open_page('dani', dark, width)
    try:
        page.evaluate("""window.aeTakeReplies.open({id: 'd1000000-0000-4000-8000-000000000002', author_id: '%s', author: 'beto_crack',
          title: 'Los Chiefs vuelven al Super Bowl', body: 'Mahomes', sport: 'nfl', created_at: new Date().toISOString(), upvotes: 6, downvotes: 1})""" % U['beto'])
        page.wait_for_selector('#aeTakeDiscussion[open]')
        page.click('#aeDiscussionAuthor')
        page.wait_for_selector('#camProfileOverview .cam-fj-modes', timeout=8000)
        st = state(page)
        assert st['tab'] == 'aeProfileTabOverview' and st['title'] == '@beto_crack' and f"perfil={U['beto']}" in st['url'], st
        assert not page.errors, page.errors
    finally:
        close(page)


COMBOS = [(320, False, '320-dia'), (320, True, '320-noche'), (390, False, '390-dia'), (390, True, '390-noche'),
          (1366, False, '1366-dia'), (1366, True, '1366-noche')]
SCENARIOS = [scenario_own, scenario_own_empty, scenario_public, scenario_jornadas, scenario_author]

if __name__ == '__main__':
    for width, dark, tag in COMBOS:
        if ONLY and ONLY != tag:
            continue
        for scenario in SCENARIOS:
            scenario(dark, width, tag)
            print('ok', tag, scenario.__name__)
    print('profile-overview: todo OK')
