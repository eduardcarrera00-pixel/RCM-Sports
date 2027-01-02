"""El ordenador, sin nada cortado ni escondido (1 ene 2027, pedido de Eduard), en la página completa y con el Supabase falso.

  · La portada de una noticia va entera, en 16:9, y su índice llega a los diez de un Power Rankings.
  · La tabla histórica de la Quiniela NFL no junta los números de tres cifras («146 104», no «146104»).
  · Top 10 del mundo: los cinco puestos se ven sin deslizar.
  · Fútbol › Hoy: mientras se pueda elegir campeón, el Take va a la derecha, debajo de Power Rankings; sin esa pregunta, como NFL.
  · «¿Quién será campeón?»: ningún club se parte en dos, con los seis favoritos y con todos.
  · Publicar Take: la ventana mide lo que lleva dentro y no se mueve al pasar de paso.
  · Un marcador nunca se parte entre dos líneas.
  · 820, 1024, 1280, 1440 y 1920 px. En el teléfono (360 a 430 px), la tabla tampoco junta
    los números, ni cuando los fallos pasan de cien, y cada nombre cabe en una línea.

Uso: python3 -B tests/ordenador-entero.py
"""
import importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
argv, sys.argv = sys.argv, sys.argv[:1]
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
BASE = re.search(r'FAKE = r"""(.*?)"""', (ROOT / 'tests/escritorio-secciones.py').read_text(encoding='utf-8'), re.S).group(1)
src = (ROOT / 'tests/quiniela-tabla.py').read_text(encoding='utf-8').split('\nCALLS = ')[0]   # los datos de la tabla de siempre
qt = {'__file__': str(ROOT / 'tests/quiniela-tabla.py'), '__name__': 'tabla'}; exec(compile(src, 'quiniela-tabla.py', 'exec'), qt)
sys.argv = argv

HIST = qt['table']('nfl', 'all')
ROWS = [('marcoramireztrejo12', 146, 104, 42, 208), ('eduardcarrera00', 146, 102, 44, 204), ('adrianmendozac27', 147, 94, 53, 193), ('fly_eagles', 105, 67, 38, 139), ('flock_baltimore', 105, 67, 38, 139)]
HIST['rows'] = [dict(HIST['rows'][i], username=n, played=j, won=a, lost=f, points=p) for i, (n, j, a, f, p) in enumerate(ROWS)]; HIST['total'] = len(ROWS)
TABLES = {'nfl|all|': HIST, 'nfl|month|': qt['table']('nfl', 'month')}
for c in ('', 'laliga', 'premier', 'ligamx', 'champions'):
    for p in ('all', 'month'): TABLES[f'football|{p}|{c}'] = qt['table']('football', p, c or None)

CLUBS = {   # los de la web el 1 de enero de 2027, del más al menos favorito
    'laliga': 'FC Barcelona|Real Madrid|Atlético de Madrid|Sevilla|Real Sociedad|Athletic Club|Celta|Elche|Espanyol|Getafe|Levante|Otro club|RC Deportivo|Real Betis|Valencia|Villarreal',
    'premier': 'Arsenal|Manchester City|Chelsea|Liverpool|Manchester United|Aston Villa|Bournemouth|Brentford|Crystal Palace|Everton|Fulham|Leeds United|Newcastle United|Nottingham Forest|Otro club|Tottenham',
    'champions': 'FC Barcelona|Paris Saint-Germain|Arsenal|Bayern München|Real Madrid|Manchester City|Otro club|Liverpool|Atlético de Madrid|Manchester United|Aston Villa|Inter de Milán|Borussia Dortmund|Napoli|Sporting CP|Villarreal'}
QUESTIONS = [{'id': 'q-' + c, 'competition': c, 'period': 'season', 'prompt': f'¿Quién será campeón de {c} 2026/27?', 'closes_at': '2099-01-18T23:59:00Z', 'points': 25, 'status': 'open', 'correct_option_id': None, 'settled_at': None} for c in CLUBS]
OPTIONS = [{'id': f'q-{c}-{i}', 'question_id': 'q-' + c, 'label': n, 'points': 2 + i} for c, names in CLUBS.items() for i, n in enumerate(names.split('|'))]
TEAMS = [str(900 + i) for i in range(10)]
NOTE = 'a0000001-0000-4000-8000-000000000000'


def fake(champion=True, fails=0):
    body = ''.join(f'<h3>{i}. Equipo número {i}</h3><p>Texto del puesto {i}.</p>' for i in range(1, 11))
    return BASE + '(() => { const F = window.__fake, t = F.tables;' + f"""
      Object.assign(t.articles[0], {{title: 'Las notas del Manchester United 2-0 Sunderland', body: {json.dumps(body)}}});
      t.ae_take_questions = {json.dumps(QUESTIONS if champion else [])}; t.ae_take_options = {json.dumps(OPTIONS if champion else [])}; t.ae_take_predictions = [];
      t.champions_clubs = {json.dumps([{'id': k, 'name': 'Club ' + k, 'logo': '', 'season': '2026/27'} for k in TEAMS])};
      t.champions_rankings = [{{id: 'r1', edition: 'Jornada 6', team_ids: {json.dumps(TEAMS)}, published_at: '2026-12-17T18:37:20Z', season: '2026/27'}}];
      F.quiniela = {json.dumps(TABLES)}; for (const r of F.quiniela['nfl|all|'].rows) {{ r.lost += {fails}; r.played += {fails}; }} F.rpc.cam_quiniela_table = a => ({{data: F.quiniela[a.p_sport + '|' + a.p_period + '|' + (a.p_competition || '')], error: null}});
      F.rpc.cam_top10_state = () => ({{data: {{event: {{id: 'jugadores-2026', opens_at: '2026-12-29T23:00:00Z', closes_at: '2099-01-11T04:59:59Z'}}}}, error: null}}); }})();"""


bad, done = [], 0
def check(ok, label):
    global done
    done += 1
    if not ok: bad.append(label); print('MAL', label)

BOX = "(s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return {l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top + scrollY), b: Math.round(r.bottom + scrollY), w: r.width, h: r.height}; })"
box = lambda page, s: page.evaluate(BOX + '(' + json.dumps(s) + ')')
def go(page, cat, tab):
    page.evaluate('c => filterByCategory(c)', cat); page.evaluate('t => window.camSectionTabs?.select(t)', tab); page.wait_for_timeout(1100)
SPLIT = r"""() => { const out = []; for (const b of document.querySelectorAll('#aeSeasonPredictions .cam-camp-option')) { const w = document.createTreeWalker(b, 4);
  for (let n = w.nextNode(); n; n = w.nextNode()) for (const m of n.textContent.matchAll(/[^\s-]+/g)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if (g.getClientRects().length > 1) out.push(m[0]); } } return out; }"""
GAPS = """() => [...document.querySelectorAll('#camNflRanking .cam-cl-row')].map(r => { const box = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
  const n = [...r.querySelectorAll('.cam-cl-n,.cam-cl-pts')].map(box); return Math.min(n[0].left - box(r.querySelector('.cam-cl-name')).right, ...n.slice(1).map((x, i) => x.left - n[i].right)); })"""


def visit(width, height):
    desk = width > 760
    with fp.full_page(fake_js=fake(), dark=True, width=width, height=height, scale=1) as page:
        where = f'{width}:'
        # Un marcador no se parte, en Inicio ni en Últimas noticias
        scores = "() => [...document.querySelectorAll('.cam-hj-card-title span, .cam-sn-open span')].filter(s => s.getClientRects().length).map(s => s.textContent + s.getClientRects().length)"
        page.wait_for_selector('.cam-hj-card-title'); check(page.evaluate(scores) == ['2-01'], f'{where} marcador en Inicio {page.evaluate(scores)}')
        # Publicar Take
        page.evaluate("(document.querySelectorAll('#camDeskRail button')[2] || document.querySelector('[aria-label^=\"Publicar mi Take\"]')).click()"); page.wait_for_timeout(700)
        if desk:
            first = box(page, '#aeTakeComposerDialog'); last = page.evaluate("() => { const d = document.getElementById('aeTakeComposerDialog').getBoundingClientRect(); return d.bottom - Math.max(...[...document.querySelectorAll('#aeTakeComposerDialog button')].filter(b => b.getClientRects().length).map(b => b.getBoundingClientRect().bottom)); }")
            check(last < 60, f'{where} la ventana del Take sobra por abajo {last}')
            page.fill('#aeTakeComposerDialog textarea', 'Los Bears ganan la NFC este año'); page.click('#aeTakeComposerDialog button:has-text("Siguiente")'); page.wait_for_timeout(700)
            second = box(page, '#aeTakeComposerDialog')
            check(abs(second['t'] - first['t']) <= 1 and second['t'] >= 0 and second['h'] <= height, f'{where} la ventana del Take se mueve o no cabe {first} {second}')
        page.evaluate("document.getElementById('aeTakeComposerDialog').close()"); page.wait_for_timeout(200)
        # Fútbol › Hoy
        go(page, 'Fútbol', 'hoy')
        check('2-01' in page.evaluate(scores), f'{where} marcador en Últimas noticias {page.evaluate(scores)}')
        left, rank, take, news = box(page, '#freeTakes'), box(page, '#camHoyRank'), box(page, '#camHoy > .cam-boleto'), box(page, '#camSportNews')
        if width >= 1024:
            check(take['l'] >= left['r'] and take['l'] == rank['l'] and take['t'] >= rank['b'], f'{where} el Take, debajo del ranking {left} {rank} {take}')
            check(news['t'] >= max(left['b'], take['b']), f'{where} las noticias cierran {news}')
        else: check(take['t'] >= left['b'] and rank['t'] >= take['b'], f'{where} una columna, en su orden {left} {take} {rank}')
        if desk:
            for cup in range(3):
                page.evaluate("i => document.querySelectorAll('#aeSeasonPredictions .cam-camp-cup')[i].click()", cup); page.wait_for_timeout(250)
                check(not page.evaluate(SPLIT), f'{where} clubes partidos, copa {cup}: {page.evaluate(SPLIT)}')
                page.evaluate("[...document.querySelectorAll('#aeSeasonPredictions button')].find(b => /Ver los/.test(b.innerText)).click()"); page.wait_for_timeout(250)
                check(page.locator('#aeSeasonPredictions .cam-camp-option').count() == 16 and not page.evaluate(SPLIT), f'{where} clubes partidos, copa {cup} entera: {page.evaluate(SPLIT)}')
        # La tabla
        go(page, 'NFL', 'semana'); gaps = page.evaluate(GAPS)
        check(len(gaps) == 5 and min(gaps) >= 5, f'{where} números pegados en la tabla {gaps}')
        # La noticia
        page.evaluate('id => openArticleModal(id)', NOTE); page.wait_for_timeout(700); figure = box(page, '.cam-chronicle-figure')
        if desk: check(abs(figure['w'] / figure['h'] - 16 / 9) < .02, f'{where} portada recortada {figure}')
        check(page.locator('#camChronicleIndex button').count() == 10, f'{where} el índice, con los diez')
        page.evaluate('closeModal()')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 1, f'{where} desborde')
        check(page.evaluate("document.getElementById('camFootYear').textContent") == page.evaluate("'© ' + new Date().getFullYear() + ' CAM SPORTS'"), f'{where} el año del pie')
        # El top 10
        page.goto(page.url.split('?')[0] + '?top10', wait_until='load'); page.wait_for_selector('.tj-filter', timeout=15000); page.wait_for_timeout(600)
        seen = page.evaluate("() => { const f = document.querySelector('.tj-find').getBoundingClientRect(); return [...document.querySelectorAll('.tj-filter')].filter(b => { const r = b.getBoundingClientRect(); return r.right <= f.right && r.height >= 43.5 && b.scrollWidth <= b.clientWidth + 1; }).map(b => b.innerText); }")
        if desk: check(len(seen) == 5, f'{where} puestos del top 10 a la vista {seen}')
        check(not page.errors, f'{where} errores {page.errors}')
    print('·', width)


def without_champion():
    with fp.full_page(fake_js=fake(champion=False), dark=True, width=1440, height=900, scale=1) as page:
        go(page, 'Fútbol', 'hoy'); left, rank, take = box(page, '#freeTakes'), box(page, '#camHoyRank'), box(page, '#camHoy > .cam-boleto')
        check(take['l'] == left['l'] and take['t'] >= left['b'] and rank['l'] >= left['r'], f'sin campeón por elegir, el Take vuelve a la izquierda {left} {take} {rank}')


def phone_table():
    for width, fails in ((360, 0), (375, 0), (412, 0), (430, 0), (390, 90), (430, 90)):
        with fp.full_page(fake_js=fake(fails=fails), dark=True, width=width, height=844, scale=1) as page:
            go(page, 'NFL', 'semana'); gaps = page.evaluate(GAPS)
            lines = page.evaluate("() => [...document.querySelectorAll('#camNflRanking .cam-cl-name')].map(n => Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)))")
            check(len(gaps) == 5 and min(gaps) >= 4.5, f'{width}: números pegados en el teléfono, fallos +{fails}: {gaps}')
            check(max(lines) == 1, f'{width}: un nombre se parte, fallos +{fails}: {lines}')


for size in ((820, 1000), (1024, 768), (1280, 720), (1440, 900), (1920, 1080), (390, 844)): visit(*size)
without_champion()
phone_table()
if bad: sys.exit(f'{len(bad)} de {done} comprobaciones fallan')
print(f'OK · {done} comprobaciones: portada, índice, tabla, top 10, Fútbol › Hoy, clubes, Publicar Take y marcador')
