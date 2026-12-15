"""Inicio con rangos y carrusel de Takes. Comanda en Picks, con el cliente local de pruebas.

Uso: python3 -B tests/home-platos-carrusel.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
# El cliente falso ignora gt/lt: los platos separan Mejores (>0) y Peores (<0).
fp.FAKE_CLIENT = fp.FAKE_CLIENT.replace("'gt', 'lt', ", "").replace(
    "q.neq = (col, val) =>",
    "q.gt = (col, val) => { state.filters.push(r => r[col] > val); return q; };\n"
    "    q.lt = (col, val) => { state.filters.push(r => r[col] < val); return q; };\n"
    "    q.neq = (col, val) =>")
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
U = lambda n: '%08d-0000-4000-8000-000000000000' % n

GAMES = [('Querétaro vs. Monterrey', 'Resultado final (tiempo regular): Monterrey', 'Fútbol'),
         ('Detroit Lions vs. New England Patriots', 'Ganador del partido: New England Patriots', 'NFL'),
         ('Atlanta Falcons vs. Kansas City Chiefs', 'Ganador del partido: Kansas City Chiefs', 'NFL'),
         ('Real Betis vs. Atlético Madrid', 'Resultado final (tiempo regular): Atlético Madrid', 'Fútbol')]
SCORES = [9, 6, 3, 2, 2, 1, 1, -5, -4, -4, -3, -2, -1]


def pick(i, score):
    event, selection, sport = GAMES[i % len(GAMES)]
    up, down = (score, 0) if score > 0 else (0, -score)
    return {'id': U(300 + i), 'user_id': U(i + 1), 'author': 'chef_%02d' % i, 'title': event, 'explanation': '',
            'legs': [{'event': event, 'selection': selection, 'sport': sport, 'odds': 110}], 'american_odds': 110 + i,
            'event_date': '2099-11-16', 'created_at': '2026-11-14T12:%02d:00Z' % i, 'moderation_status': 'approved',
            'outcome': 'pending', 'settled_at': None, 'result_points': 0, 'upvotes': up, 'downvotes': down, 'score': score,
            'comments_count': 0, 'my_vote': 0, 'is_current_week': True}


def fake(scores):
    feed = [pick(i, s) for i, s in enumerate(scores)]
    return ("try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}"
            "window.__fake.tables=Object.assign(window.__fake.tables||{}," + json.dumps({'ae_pick_feed': feed}) + ");")


def contrast(a, b):
    lum = lambda c: (lambda r, g, b: 0.2126 * r + 0.7152 * g + 0.0722 * b)(*[(v / 255 / 12.92) if v / 255 <= 0.03928 else ((v / 255 + 0.055) / 1.055) ** 2.4 for v in map(int, c[c.index('(') + 1:c.index(')')].split(',')[:3])])
    la, lb = sorted([lum(a), lum(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


TAKES = r"""
(() => {
  const rows = Array.from({length: 8}, (_, i) => ({
    id: '0000000' + i + '-1111-4000-8000-000000000000',
    author_id: '0000000' + i + '-2222-4000-8000-000000000000',
    author: 'autor_' + i, sport: 'nfl', competition: 'NFL',
    title: i % 2 ? 'Gana Miami' : 'Miami anotará al menos 24 puntos en Green Bay el 20 de diciembre',
    body: 'Análisis', upvotes: i, downvotes: i + 1, created_at: new Date().toISOString(),
    kind: i % 2 ? 'positive' : 'negative', rank_number: i + 1
  }));
  window.__fake.rpc = {
    ae_public_take_feed: () => ({data:rows}),
    ae_home_take_showcase: () => ({data:rows})
  };
})();
"""


def vertical(page, selector, count):
    """Teléfono (diseño D): tres Takes en columna; «Ver todos los Takes» despliega el resto."""
    track = page.locator(selector)
    track.wait_for(state='visible')
    measure = """el => {
      const kids = [...el.children], shown = kids.filter(n => n.getBoundingClientRect().height > 0);
      const r = shown.map(n => n.getBoundingClientRect());
      return {count: kids.length, shown: shown.length, column: r.every((c, i) => !i || c.top >= r[i - 1].bottom - 1),
        lefts: new Set(r.map(c => Math.round(c.left))).size, overflow: el.scrollWidth - el.clientWidth};
    }"""
    m = track.evaluate(measure)
    assert m['count'] == count and m['shown'] == 3 and m['column'] and m['lefts'] == 1 and m['overflow'] <= 0, (selector, m)
    more = page.locator('.cam-ag-more')
    assert more.is_visible() and more.inner_text() == 'Ver todos los Takes ›' and more.get_attribute('aria-controls') == selector[1:]
    more.click()
    assert track.evaluate(measure)['shown'] == count and more.inner_text() == 'Ver menos'
    more.click()
    assert track.evaluate(measure)['shown'] == 3 and more.get_attribute('aria-expanded') == 'false'


def carousel(page, selector, count, width):
    track = page.locator(selector)
    track.wait_for(state='visible')
    metrics = track.evaluate("""el => {
      const rect = el.getBoundingClientRect();
      const cards = [...el.children].map(n => n.getBoundingClientRect());
      return {rows: new Set(cards.map(c => c.top)).size, count: cards.length,
        peek: rect.right - cards[1].left, height: cards[0].height,
        overflow: el.scrollWidth - el.clientWidth, snap: getComputedStyle(el).scrollSnapType};
    }""")
    assert metrics['count'] == count and metrics['rows'] == 1, (selector, metrics)
    assert metrics['overflow'] > 0 and metrics['snap'].startswith('x'), (selector, metrics)
    if width < 600:
        assert 20 <= metrics['peek'] < 100, (selector, metrics)
    track.press('ArrowRight')
    page.wait_for_function('s => document.querySelector(s).scrollLeft > 50', arg=selector)
    track.press('Home')
    page.wait_for_function('s => document.querySelector(s).scrollLeft === 0', arg=selector)
    return metrics['height']


def ticket(page):
    sample = page.locator('#communityPicks .cam-pick-sample')
    sample.wait_for(state='visible')
    assert sample.count() == 1 and 'Cocina tu Pick' in sample.inner_text()
    box = sample.bounding_box()
    chef = page.locator('.ae-picks-heading-cta-row').bounding_box()
    assert box['y'] + box['height'] <= chef['y'] and box['height'] < 240
    assert sample.locator('svg').bounding_box()['width'] <= 30
    assert sample.locator('.cam-pick-sample-selection').all_text_contents() == ['Más de 49.5 · NE–DET', 'Más de 47.5 · KC–ATL']
    assert sample.locator('.cam-pick-sample-leg-odds').all_text_contents() == ['−150', '+125']
    assert sample.locator('.cam-pick-sample-odds').inner_text() == '+275'
    assert sample.evaluate("""el => getComputedStyle(el).maskImage.includes('conic-gradient')
      && [el,...el.querySelectorAll('span')].every(n => n.scrollWidth <= n.clientWidth + 1)""")
    bg = sample.evaluate('el => getComputedStyle(el).backgroundColor')
    for s in ['.cam-pick-sample-title', '.cam-pick-sample-leg-odds', '.cam-pick-sample-cta']:
        assert contrast(sample.locator(s).first.evaluate('el => getComputedStyle(el).color'), bg) >= 4.5
    return sample


def full(width, dark):
    where = f'{width}-{"noche" if dark else "dia"}'
    with fp.full_page(fake(SCORES) + TAKES, dark=dark, width=width, touch=width < 761, reduced_motion=True) as page:
        page.set_default_timeout(6000)
        assert not page.locator('.cam-pick-sample').is_visible()
        assert not page.locator('#camHomePicks,#camHomeBestPlates,#cpWeekly,.cam-ag-pickrow').count()
        assert not page.locator('#cpFeed').is_visible()
        ranks = page.locator('.cam-ag-ranks')
        assert ranks.locator('li').evaluate_all('els => els.map(el => el.title)') == page.evaluate('CamLeagues.levels')
        assert ranks.locator('.cam-rank-emblem svg').count() == 7
        # 15 dic 2026 (diseño D): los siete escudos sobre escalones que suben, en una fila.
        assert ranks.evaluate("""el => {
          const steps = Array.from(el.querySelectorAll('.cam-ag-step'), s => s.getBoundingClientRect());
          return el.scrollWidth <= el.clientWidth && steps.length === 7 &&
            steps.every((r,i) => !i || (Math.abs(r.bottom - steps[0].bottom) < 1 && r.height > steps[i-1].height && r.left >= steps[i-1].right - 1));
        }""")
        assert page.locator('.cam-ag-ends').inner_text().split('\n') == ['Cobre · empiezas aquí', 'Leyenda CAM']
        assert page.locator('.cam-ag-reason').all_inner_texts() == [
            'Tu Take queda con tu nombre y la fecha', 'Sumas puntos en la quiniela y con tus Picks', 'Cada mes, el 20 % mejor sube de rango']
        info = page.get_by_role('button', name='Cómo subir o bajar de rango')
        hint = page.locator('#camAgoraInfo')
        assert info.get_attribute('aria-expanded') == 'false' and not hint.is_visible()
        info.click()
        assert info.get_attribute('aria-expanded') == 'true' and hint.is_visible()
        assert all(rule in hint.inner_text() for rule in ['20 % superior', '20 % inferior', 'dos meses', 'Leyenda CAM'])
        info.press('Enter')
        assert not hint.is_visible()
        assert page.locator('.cam-ag-pick').is_visible() and page.locator('.cam-ag-play').is_visible()
        heights = []
        for i, target in enumerate(['#camHomeTakesRecent', '#aeHomeTakesPositiveList', '#aeHomeTakesNegativeList']):
            page.locator('.cam-take-filter').nth(i).click()
            assert page.locator('.cam-home-takes-track:visible').count() == 1
            if width < 761: vertical(page, target, 8 if i == 0 else 4)
            else: heights.append(carousel(page, target, 8 if i == 0 else 4, width))
            assert page.locator(target + ' .cam-hj-votes').first.locator('button').count() == 3
            label = page.locator(target + ' .cam-hj-support-label').first.inner_text()
            assert re.fullmatch(r'\d{1,3} % lo cree|Sin votos aún', label), label
        assert not heights or max(heights) - min(heights) < 2, heights
        assert page.evaluate('document.documentElement.scrollWidth') <= width
        if SHOTS: page.screenshot(path=str(SHOTS / f'inicio-{where}.png'))
        page.locator('button.category-btn[data-category="Picks"]:visible').click()
        sample = ticket(page)
        assert page.evaluate('document.documentElement.scrollWidth') <= width
        if SHOTS: page.screenshot(path=str(SHOTS / f'picks-{where}.png'))
        for tab in ['chefs','historial','picks']:
            page.locator(f'#camSectionTabs [data-tab="{tab}"]').click()
            assert sample.is_visible() == (tab == 'picks')
        page.evaluate("window.__fake.user={id:'00000000-0000-4000-8000-000000000001'}")
        if width == 390:
            page.locator('#camSectionTabs [data-tab="chefs"]').click()
            page.evaluate("filterByCategory('Todos')")
            ranks.wait_for(state='visible')
            assert not page.locator('#camHomePicks,#cpWeekly,#cpFeed:visible').count()
            page.locator('.cam-ag-pick').click()
        else:
            sample.click()
        page.wait_for_selector('#cpComposePanel[open]')
        assert not page.errors, page.errors
        print('ok', where, flush=True)


for w, dark in [(390, True), (320, False), (390, False), (360, True), (900, True), (1366, False)]:
    full(w, dark)
print('PASS: Inicio sin picks, siete rangos, reglas, tres filtros de Takes y comanda en Picks.')
