"""Quiniela y Takes de NFL y Fútbol con el mismo boleto que Hoy (22 dic 2026, pedido de Eduard).

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red). Teléfono, 320, 360, 375 y 390 px:
  · Quiniela: arriba el templo de «¿Quién gana?» (tests/templo.py) y, debajo, la clasificación, el Olimpo
    y los resultados con el boleto; las ligas de Fútbol salen una sola vez y «¿Y tú?» lleva al templo.
  · Clasificación: la tabla de Chefs con cinco puestos y «Ver los 12»; en Fútbol las ligas salen una
    sola vez, en el friso del templo, y «Todas las ligas ›» cambia la tabla.
  · Takes: Populares, Impopulares y Debatidos en un bloque; tres boletos y «Ver 10 Takes más ›»; votar
    llama a la misma función de siempre; sin «Publicar mi Take» al final.
  · En las cuatro: solo Playfair Display e Inter, sin degradados ni sombras, nada cortado ni desbordado
    y botones de 44 px o más.
Escritorio (1366): las piezas del teléfono no salen y siguen las de siempre.

Uso: python3 -B tests/quiniela-takes-unificado.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

DATA = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1');
  sessionStorage.setItem('cam_swipe_hint_session_v1', JSON.stringify({n: 9, at: Date.now()})); localStorage.setItem('cam_swipe_hint_v1', JSON.stringify({count: 9, day: 'x'})); } catch (e) {}
(() => {
  const F = window.__fake; F.tables = F.tables || {}; F.rpc = F.rpc || {};
  const T = F.tables, D = 864e5, uid = 'b0000000-0000-4000-8000-000000000001';
  // A mediodía de Toronto de cada día: el día civil no depende de la hora a la que corra la prueba.
  const today = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  const at = (d, h) => new Date(Date.parse(today + 'T05:00:00Z') + h * 36e5 + d * D).toISOString();
  if (!F.guest) F.user = {id: uid, email: 'x@example.com', user_metadata: {username: 'lector'}};
  const nfl = (id, a, h, k, x) => ({id, season: 2026, week: 16, away_id: a, home_id: h, kickoff: k, status: 'scheduled', picks_open: true, odds_locked_at: at(-3, 1),
    points_home: 2, points_away: 2, probability_home: .7, probability_away: .3, is_bonus: false, ...x});
  T.cam_nfl_games = [nfl('p1', 'WAS', 'TB', at(-1, 13), {status: 'final', picks_open: false, away_score: 24, home_score: 20, winner_id: 'WAS'}),
    nfl('a1', 'GB', 'CHI', at(2, 13)), nfl('a2', 'WAS', 'TB', at(2, 13)), nfl('a3', 'LAR', 'SEA', at(2, 20)), nfl('b1', 'CIN', 'IND', at(3, 13)), nfl('c1', 'NYG', 'DET', at(5, 20))];
  T.cam_football_teams = [['1', 'Bournemouth'], ['2', 'Sunderland'], ['3', 'Aston Villa'], ['4', 'Crystal Palace']].map(([id, name]) => ({id, name, short_name: name, abbreviation: name.slice(0, 3).toUpperCase(), logo: ''}));
  const fb = (id, h, a, k, x) => ({id, competition: 'premier', season: 2026, matchday: 18, home_id: h, away_id: a, kickoff: k, status: 'scheduled', picks_open: true, odds_locked_at: at(-3, 1), points_home: 2, points_draw: 2, points_away: 2, ...x});
  T.cam_football_games = [fb('f0', '1', '2', at(-1, 13), {status: 'final', picks_open: false, home_score: 0, away_score: 2, outcome: 'away'}), fb('f1', '1', '2', at(2, 10)), fb('f2', '3', '4', at(2, 12)), fb('f3', '4', '1', at(3, 12)),
    {...fb('g1', '1', '2', at(20, 12)), competition: 'laliga'}];
  T.cam_nfl_picks = []; T.cam_football_picks = [];
  const save = table => a => { if (F.failSave) return {data: null, error: {message: 'sin red'}}; return {data: true, error: null}; };
  F.rpc.cam_nfl_save_pick = save(); F.rpc.cam_football_save_pick = save();
  for (const n of ['cam_nfl_expert_picks', 'cam_nfl_pick_split', 'cam_nfl_expert_duel']) F.rpc[n] = () => ({data: []});
  const line = {competition: 'nfl', home: 'Los Angeles Chargers', home_score: 10, away_score: 35, away: 'New England Patriots', pick: 'away', odds: 205, chance: 31, day: '2026-11-29'};
  const names = ['eduardcarrera00', 'marcoramireztrejo12', 'adrianmendozac27', 'kingdom_chiefs', 'fly_eagles', 'flock_baltimore', 'sf_49ers', 'greenbay_12', 'buffalo_mafia', 'gunner_norte', 'cule_1899', 'cityzen_10'];
  F.rpc.cam_quiniela_table = () => ({data: {month: '2026-12-01', signed: !F.guest, rows: names.map((username, i) => ({position: i + 1, user_id: 'c000000' + (i % 10) + '-0000-4000-8000-00000000000' + (i % 10), username, played: 122 - i, won: 84 - i, lost: 38, points: 168 - 5 * i,
    accuracy: 60, form: ['won', 'won', 'lost', 'won', 'lost'], zone: null, regular: true, mine: false, best: line, burnt: line, recent: [line, line, line]}))}});
  const TABLES = JSON.parse(__TABLES__);
  F.rpc.cam_sport_tables_get = a => ({data: TABLES[a.p_competition]});
  const id = (n, k) => String(n).padStart(8, '0') + '-' + k + '-4000-8000-000000000000';
  const takes = [];
  for (const [sport, competition, base] of [['nfl', 'NFL', 0], ['football', 'premier', 100]]) for (let n = 1; n <= 16; n++)
    takes.push({id: id(base + n, 1111), author_id: id(base + n, 2222), author: 'aficionado_' + n, sport, competition, title: 'Un equipo que nadie espera ganará su división, versión ' + n, body: 'Mi lectura de la temporada.',
      upvotes: n % 2 ? n : 1, downvotes: n % 2 ? 1 : n, created_at: new Date(Date.now() - n * 36e5).toISOString(), my_vote: 0});
  F.rpc.ae_public_take_feed = ({p_sport}) => ({data: takes.filter(t => p_sport === 'all' || t.sport === p_sport).map(t => ({...t}))});
  F.rpc.ae_public_take_reply_counts = ({p_take_ids}) => ({data: p_take_ids.map(x => ({take_id: x, reply_count: Number(x.slice(0, 8)) % 100 <= 5 ? 6 - Number(x.slice(0, 8)) % 100 : 0}))});
  F.rpc.ae_public_take_verdicts = () => ({data: []});
  F.rpc.ae_vote_free_take = ({p_take_id, p_value}) => { const t = takes.find(t => t.id === p_take_id), next = t.my_vote === p_value ? 0 : p_value; t.my_vote = next; if (next > 0) t.upvotes++; if (next < 0) t.downvotes++; return {data: next}; };
  F.rpc.ae_sport_take_historic = () => ({data: []});
  T.articles = [['d0000001', 'NFL', 'Power Rankings NFL · Semana 14'], ['d0000002', 'Fútbol', 'El descenso sí es una posibilidad']].map(([a, category, title]) => ({id: a + '-0000-4000-8000-000000000000', title, category, author: 'Eduard Carrera', image: '', summary: '', body: '<p>Texto.</p>', created_at: at(-2, 12), is_public: true}));
  T.rcm_comment_totals = T.articles.flatMap((a, k) => [1, 2, 3, 4].map(n => ({id: k * 10 + n, article_id: a.id, article_title: a.title, author: 'lector_' + n, body: 'Un comentario con su razón, bastante largo para ocupar más de una línea.', created_at: at(-1, 12), upvotes: n % 2 ? 9 : 1, downvotes: n % 2 ? 1 : 9, my_vote: 0})));
  T.comments = [];
})();
""".replace('__TABLES__', json.dumps((ROOT / 'tests/fixtures/sport-tables.json').read_text(encoding='utf8')))

VIS = "const vis = n => !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden' && !n.closest('details:not([open]) > :not(summary)'), q = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)].filter(vis), text = n => n.textContent.replace(/\\s+/g, ' ').trim();"
QUINIELA = "A => {" + VIS + """ const l = '#cam' + A + 'Liga ', s = '#cam' + A + 'Score ';
  return {titles: all('#freeTakes :is(h1,h2,h3)').map(text), leagues: all('.cam-football-leagues').length,
    rows: all(l + '.cam-cl-list .cam-cl-item').length, more: all(l + '.cam-ql-more').map(text), links: all(l + '.cam-cl-head button, ' + l + '.cam-ql-share, ' + l + '.cam-ql-all, ' + l + '.cam-cl-rules > summary').map(text), rules: all(l + '.cam-cl-rules[open] li').length, me: all(l + '.cam-cl-me strong').map(text), table: text(q(l + '.cam-cl-head h3')),
    olimpo: all(l + '.cam-ol-god').length, results: all(s + '.cam-ns-result').map(text), rowsBelow: all(s + '.cam-st-toggle .cam-st-title').map(text), bottom: all('#cam' + A + 'WeekActions button').map(text)}; }"""
TAKES = "() => {" + VIS + """
  return {titles: all('#freeTakes :is(h1,h2)').concat(all('#aeTakesFeedHeading')).map(text), tabs: all('#aeSportTakeLeaders .cam-tv-tabs button').map(b => text(b) + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')), list: all('#aeSportTakeLeaders li.cam-op-row').length,
    first: all('#aeSportTakeLeaders li.cam-op-row .cam-op-score').map(text)[0], more: all('[data-tv-more]').map(text), groups: all('#aeSportTakeLeaders .ae-sport-takes-group').length, old: all('#camSportDebatedList, .ae-takes-head, #aeSportTakePublish, .cam-tk-excerpt').length,
    cards: all('#freeTakesFeed > article').length, choices: all('#freeTakesFeed > article:first-child .cam-boleto-choice').map(b => text(b) + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')), votes: text(q('#freeTakesFeed .cam-tkb-votes') || document.createElement('i')), bar: all('#freeTakesFeed > article:first-child .cam-tkb-legend > span').map(n => [...n.children].map(text).join(' ')), track: all('#freeTakesFeed > article:first-child .cam-tkb-track > i').map(n => Math.round(n.getBoundingClientRect().width)),
    talk: all('#freeTakesFeed .cam-tkb-talk').map(text).slice(0, 3), next: all('#aeTakesMoreButton, #aeTakesCount').map(text), band: all('#freeTakesFeed > article:first-child .cam-boleto-top > span').map(text), leaders: all('#camSportLeadersList .cam-snc-leaders-group').length,
    leaderTabs: all('#camSportLeadersList .cam-tv-tabs button').map(text)}; }"""
# Lo que hace que se vea como una sola web: letra, planos, tamaños y nada cortado.
LOOK = "() => {" + VIS + """ const out = new Set(), root = q('#freeTakes'), W = innerWidth;
  for (const n of root.querySelectorAll('*')) {
    if (!vis(n) || n.closest('svg, .cam-rank-avatar, .cam-football-league-logo')) continue; const c = getComputedStyle(n), r = n.getBoundingClientRect(), id = n.className || n.id || n.tagName;
    if (r.width < 2 || c.clipPath !== 'none' || /^rect/.test(c.clip)) continue;
    if ([...n.childNodes].some(t => t.nodeType === 3 && t.data.trim()) && !/^"?(Playfair Display|Inter)/.test(c.fontFamily)) out.add('letra ' + c.fontFamily.slice(0, 20) + ' en ' + id);
    if (/gradient/.test(c.backgroundImage) && !n.closest('.cam-templo, .cam-cl-olimpo')) out.add('degradado en ' + id);
    if (c.boxShadow !== 'none' && !/inset/.test(c.boxShadow)) out.add('sombra en ' + id);
    if ((r.right > W + 1 || r.left < -1) && !n.closest('.cam-nfl-days, .cam-snc-track, #freeTakesFeed')) out.add('fuera ' + id);
    if (n.matches('button') && r.height < 43.5 && !n.matches('.cam-tkb-author, .cam-op-author, .cam-op-title, .cam-tkb-open')) out.add('chico ' + id + ' ' + Math.round(r.height));
  }
  const walk = document.createTreeWalker(root, 4); let t;
  while ((t = walk.nextNode())) { const p = t.parentElement; if (!t.data.trim() || !vis(p) || getComputedStyle(p).clipPath !== 'none' || /^rect/.test(getComputedStyle(p).clip) || p.closest('.cam-ns-take-placeholder, .sr-only, #aeTakesOrderHint')) continue;
    for (const m of t.data.matchAll(/[\\p{L}\\p{N}]{4,}/gu)) { const g = document.createRange(); g.setStart(t, m.index); g.setEnd(t, m.index + m[0].length); if (new Set([...g.getClientRects()].filter(x => x.width).map(x => Math.round(x.top))).size > 1) out.add('partida ' + m[0]); }
    const g = document.createRange(), b = p.closest('button'); g.selectNodeContents(t); const w = g.getBoundingClientRect(), o = b?.getBoundingClientRect(); if (o && w.width && (w.right > o.right + 1.5 || w.left < o.left - 1.5)) out.add('corta ' + t.data.trim().slice(0, 24)); }
  if (document.documentElement.scrollWidth > W) out.add('la página desborda'); return [...out]; }"""


# Sin red no hay escudos: uno vacío en cada equipo, para que los nombres tengan el sitio de verdad.
CREST = """() => document.querySelectorAll('.cam-nfl-games .cam-nfl-team').forEach(b => { if (b.querySelector('img')) return;
  const i = new Image(40, 40); i.alt = ''; i.src = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22/%3E'; b.prepend(i); })"""


def visit(page, sport, tab):
    page.goto(page.url.split('?')[0] + f'?s={sport}&v={tab}', wait_until='load'); page.wait_for_timeout(2000)


def tap(page, selector, wait=500):
    page.locator(selector).first.click(); page.wait_for_timeout(wait)


def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / f'{name}.png'), full_page=True)


def quiniela(page, sport, where):
    visit(page, sport, 'quiniela'); A = 'Nfl' if sport == 'nfl' else 'Football'; read = lambda: page.evaluate(QUINIELA, A)
    # Arriba, el templo de «¿Quién gana?» con sus partidos (tests/templo.py); aquí, que lo demás lo acompañe.
    s = read()
    assert s['titles'][:2] == ['¿Quién gana?', 'Clasificación' if sport == 'nfl' else 'Clasificación Premier'], f'{where}: arranque {s["titles"]}'
    assert s['leagues'] == (0 if sport == 'nfl' else 1), f'{where}: las ligas salen {s["leagues"]} veces'
    page.evaluate(CREST); page.wait_for_timeout(200)
    look = page.evaluate(LOOK); assert not look, f'{where}: {look}'
    shot(page, where.replace(' ', '-') + '-quiniela')
    # Guardar en el templo y no perder nada de lo de abajo.
    tap(page, f'#cam{A}Semana .cam-tp-side', 900)
    assert page.locator(f'#cam{A}Semana .cam-tp-side.is-selected').count() == 1 and not page.evaluate(LOOK), f'{where}: con pick {page.evaluate(LOOK)}'
    s = read()
    # Clasificación
    assert s['rows'] == 5 and s['more'] == ['Ver los 12'] and s['me'] == ['Tú'] and s['olimpo'] == 3 and s['rules'] == 0, f'{where}: tabla {s["rows"]} {s["more"]} {s["me"]}'
    assert s['links'] == ['Liga CAM ›', 'Compartir'] + ([] if sport == 'nfl' else ['Todas las ligas ›']) + ['¿Cómo funcionan los puntos?'], f'{where}: enlaces {s["links"]}'
    liga = f'#cam{A}Liga '
    tap(page, liga + '.cam-ql-more'); page.locator(liga + '.cam-cl-rules > summary').click(); page.wait_for_timeout(300); s = read()
    assert s['rows'] == 12 and s['more'] == ['Ver solo los 5 primeros'] and s['rules'] >= 5, f'{where}: abierta {s["rows"]} {s["more"]} {s["rules"]}'
    assert not page.evaluate(LOOK), f'{where}: tabla abierta {page.evaluate(LOOK)}'
    if sport != 'nfl':
        assert s['table'] == 'Clasificación Premier'; page.locator(liga + '.cam-ql-all').click(); page.wait_for_timeout(400); s = read()
        assert s['table'] == 'Las cuatro ligas' and s['links'][2] == 'Solo Premier ›' and page.evaluate("window.__fake.calls.filter(c=>c.rpc==='cam_quiniela_table').at(-1).args.p_competition") is None, f'{where}: todas {s["table"]} {s["links"]}'
    # Resultados, liga y anotadores en un boleto; los dos últimos se abren debajo.
    assert s['results'] == (['Commanders 24 – 20 BuccaneersSorpresa'] if sport == 'nfl' else ['Bournemouth 0 – 2 Sunderland']) and len(s['rowsBelow']) == 2, f'{where}: marcador {s["results"]} {s["rowsBelow"]}'
    tap(page, f'#cam{A}Score .cam-st-toggle', 700); assert read()['results'] and not page.evaluate(LOOK), f'{where}: liga abierta {page.evaluate(LOOK)}'
    assert set(s['bottom']) == ({'Mis grupos', 'Ver mis jornadas', 'Compartir mis picks'} if sport == 'nfl' else {'Mis grupos', 'Ver mis jornadas ›'}), f'{where}: final {s["bottom"]}'
    # «¿Y tú?» lleva al templo, donde empieza la quiniela.
    tap(page, f'#cam{A}Liga .cam-cl-me button', 700)
    assert page.evaluate("i => { const r = document.getElementById(i).getBoundingClientRect(); return r.top > 0 && r.top < 200; }", f'cam{A}Semana'), f'{where}: «¿Y tú?» no lleva al templo'


def takes(page, sport, where):
    visit(page, sport, 'takes'); read = lambda: page.evaluate(TAKES); s = read()
    assert s['titles'] == ['¿Qué crees que va a pasar?', 'Los más votados', 'Opinadores distinguidos', 'Últimos Takes'] and not s['old'], f'{where}: {s["titles"]} {s["old"]}'
    assert s['tabs'] == ['Populares*', 'Impopulares', 'Debatidos'] and s['groups'] == 1 and s['list'] == 3 and s['first'] == '▲14' and s['more'] == ['Ver los 7 ›'], f'{where}: votados {s}'
    look = page.evaluate(LOOK); assert not look, f'{where}: {look}'
    shot(page, where.replace(' ', '-') + '-takes')
    tap(page, '[data-tv-more]'); assert read()['list'] == 7 and read()['more'] == ['Ver tres'], f'{where}: todos {read()["list"]}'
    tap(page, '.cam-tv-tabs [data-tv=questioned]'); s = read(); assert s['tabs'][1] == 'Impopulares*' and s['list'] == 3 and s['more'] == ['Ver los 8 ›'], f'{where}: impopulares {s}'
    tap(page, '.cam-tv-tabs [data-tv=debated]'); s = read(); assert s['tabs'][2] == 'Debatidos*' and s['list'] == 3 and s['first'] == '5 resp.' and not s['more'], f'{where}: debatidos {s}'
    # El boleto: los votos de siempre, y volver a tocar lo retira.
    assert s['cards'] == 16 and s['band'] == ['@aficionado_1 · ' + s['band'][0].split(' · ')[1], 'NFL' if sport == 'nfl' else 'Premier'] and s['choices'] == ['No va a pasar', 'Va a pasar'] and s['votes'] == '2 votos', f'{where}: boleto {s}'
    assert s['bar'] == ['50 % 1 en contra', '50 % 1 a favor'] and abs(s['track'][0] - s['track'][1]) <= 1, f'{where}: barra {s["bar"]} {s["track"]}'
    assert s['talk'][0] == '5 respuestas ›', f'{where}: respuestas {s["talk"]}'
    tap(page, '#freeTakesFeed > article:first-child [data-vote=up]', 700); s = read()
    assert s['choices'] == ['No va a pasar', 'Va a pasar*'] and s['votes'] == '3 votos' and s['bar'] == ['33 % 1 en contra', '67 % 2 a favor'] and 1.9 < s['track'][1] / s['track'][0] < 2.15, f'{where}: voto {s["choices"]} {s["votes"]} {s["bar"]} {s["track"]}'
    call = page.evaluate("window.__fake.calls.filter(c=>c.rpc==='ae_vote_free_take').at(-1).args"); assert call['p_value'] == 1, f'{where}: {call}'
    tap(page, '#freeTakesFeed > article:first-child [data-vote=up]', 700); assert read()['choices'] == ['No va a pasar', 'Va a pasar'], f'{where}: retirar {read()["choices"]}'
    # Se pasan de lado: cuántos van y las flechas (los gestos, en tests/takes-ultimos-orden.py).
    assert s['next'] == ['1 de 16']; tap(page, '#aeTakesNext', 900); s = read(); assert s['next'] == ['2 de 16'], f'{where}: carrusel {s["next"]}'
    assert not page.evaluate(LOOK), f'{where}: segundo Take {page.evaluate(LOOK)}'
    tap(page, '#aeTakesPickOrder [data-order=loved]'); assert read()['next'] == ['1 de 16'], f'{where}: otro orden vuelve al primero'
    assert s['leaders'] == 1 and s['leaderTabs'] == ['Más apoyados', 'Más cuestionados'], f'{where}: opinadores {s["leaders"]}'
    # Sin «1 de 5» a la vista en ninguno de los dos carruseles.
    assert page.evaluate("() => [...document.querySelectorAll('.cam-snc-carousel-count, #aeTakesCount')].every(n => getComputedStyle(n).clipPath !== 'none')"), f'{where}: el contador se ve'
    tap(page, '#camSportLeadersList .cam-tv-tabs button:nth-child(2)'); assert read()['leaders'] == 1 and page.locator('#camSportLeadersList .is-questioned').is_visible(), f'{where}: cuestionados'
    assert not page.evaluate(LOOK), f'{where}: {page.evaluate(LOOK)}'


for width in (320, 360, 375, 390):
    for dark in (True, False):
        with fp.full_page(DATA, dark=dark, width=width, touch=True, reduced_motion=True) as page:
            for sport in ('nfl', 'futbol'):
                where = f'{width} {"noche" if dark else "dia"} {sport}'
                quiniela(page, sport, where); takes(page, sport, where)
                # En Hoy no asoma nada de esto.
                page.evaluate("camSectionTabs.select('hoy')"); page.wait_for_timeout(500)
                assert page.evaluate("() => ['#freeTakesFeed', '#aeTakesFeedHeading', '#camNflScore', '#camFootballScore', '#camNflGames', '#camFootballGames'].every(s => [...document.querySelectorAll(s)].every(n => !n.getClientRects().length))"), f'{where}: Hoy enseña partes de otra pestaña'
                print('ok', where, flush=True)
            assert not page.errors, page.errors

with fp.full_page('window.__fake.guest = true;' + DATA, dark=True, width=390, touch=True) as page:
    visit(page, 'nfl', 'quiniela'); s = page.evaluate(QUINIELA, 'Nfl')
    assert s['me'] == ['¿Y tú?'] and not page.evaluate(LOOK), f'sin cuenta: {s["me"]} {page.evaluate(LOOK)}'
    print('ok sin cuenta', flush=True)

with fp.full_page(DATA, dark=True, width=1366) as page:
    for sport in ('nfl', 'futbol'):
        page.goto(page.url.split('?')[0] + f'?s={sport}', wait_until='load'); page.wait_for_timeout(2000)
        assert page.evaluate("() => ['.cam-tv-head', '.cam-tv-tabs', '.cam-ql-all', '.cam-tkb', '#aeSportTakeDebated', '.cam-snc-comment-name'].every(s => [...document.querySelectorAll(s)].every(n => !n.getClientRects().length))"), f'escritorio {sport}: salen piezas del teléfono'
        assert page.evaluate("() => ['[data-block=\"duelo\"]', '.cam-cl-seg', '#aeSportTakePositive', '#aeSportTakeNegative', '#camSportDebatedList', '#aeSportTakePublish', '#freeTakesFeed .cam-tk'].every(s => [...document.querySelectorAll(s)].some(n => n.getClientRects().length))"), f'escritorio {sport}: falta algo de lo de siempre'
    # Al estrechar la ventana se dibuja lo del teléfono, y al revés.
    page.set_viewport_size({'width': 390, 'height': 900}); page.wait_for_timeout(1200); page.evaluate("camSectionTabs.select('semana')"); page.wait_for_timeout(500)
    s = page.evaluate(QUINIELA, 'Football'); assert s['rows'] == 5 and s['table'] == 'Clasificación Premier', f'al estrechar: {s["rows"]} {s["links"]}'
    page.set_viewport_size({'width': 1366, 'height': 900}); page.wait_for_timeout(1200)
    assert page.evaluate("() => document.querySelectorAll('#camFootballRanking > .cam-cl-item').length") == 10 and page.evaluate("() => document.querySelector('#camFootballLiga .cam-cl-head h3').textContent") == 'Clasificación Quiniela', 'al ensanchar no vuelve la tabla de escritorio'
    assert not page.errors, page.errors
    print('ok escritorio', flush=True)
print('quiniela-takes-unificado: OK')
