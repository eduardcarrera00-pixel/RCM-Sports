"""«Últimos Takes» con el selector de «Últimos Picks» (22 dic 2026).

El ordenador tuvo hasta el 24 dic 2026 una lista con Recientes · Amados · Controversiales; ahora lleva lo del teléfono.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red).
  · Ordenador (1366 px): el mismo carrusel, tres boletos enteros a la vista; las flechas pasan los tres.
  · En el teléfono (23 dic 2026) no hay selector: «Te faltan por votar», un carrusel de boletos que empieza por los que
    nadie ha votado, sigue con los demás y deja al final los que ya votaste (ver también quiniela-takes-unificado.py).
  · 320, 360, 390 y 1366 px, noche y día. Sin Takes, el carrusel no sale.

Uso: python3 -B tests/takes-ultimos-orden.py [--shots DIR]
"""
import importlib.util, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

# n = horas de antigüedad (1 = el más nuevo). El más amado de NFL es el más viejo de 24.
DATA = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake; F.tables = F.tables || {}; F.rpc = F.rpc || {};
  const pad = (n, k) => String(n).padStart(8, '0') + '-' + k + '-4000-8000-000000000000';
  const take = (n, sport, competition, title, up, down) => ({id: pad(n, 1111), author_id: pad(n, 2222),
    author: 'aficionado_' + n, sport, competition, title, body: 'Mi lectura del partido, con lo que se ha visto esta temporada.', upvotes: up, downvotes: down,
    created_at: new Date(Date.now() - n * 36e5).toISOString(), my_vote: 0});
  const nfl = [];
  for (let n = 1; n <= 24; n++) nfl.push(take(n, 'nfl', 'NFL', 'Take de NFL número ' + n, 3, 1));
  Object.assign(nfl[0], {upvotes: 6, downvotes: 2});    // 1: 8 votos
  Object.assign(nfl[1], {upvotes: 1, downvotes: 11});   // 2: 12 votos, casi todos en contra
  Object.assign(nfl[4], {upvotes: 0, downvotes: 0});    // 5: 0
  Object.assign(nfl[6], {upvotes: 6, downvotes: 0});    // 7: empata a favor con el 1, sin votos en contra
  Object.assign(nfl[8], {upvotes: 5, downvotes: 11});   // 9: empata en contra con el 2, más dividido
  Object.assign(nfl[21], {upvotes: 0, downvotes: 0});   // 22: 0, fuera de los 20 primeros
  Object.assign(nfl[23], {upvotes: 13, downvotes: 0});  // 24: 13, fuera de los 20 primeros
  F.takes = F.noTakes ? [] : nfl.concat([take(31, 'football', 'LaLiga', 'Take de Fútbol A', 1, 1),
    take(32, 'football', 'Premier', 'Take de Fútbol B', 9, 1), take(33, 'football', 'Liga MX', 'Take de Fútbol C', 0, 0)]);
  F.user = {id: 'b0000000-0000-4000-8000-000000000001', email: 'x@example.com', user_metadata: {display_name: 'Lector'}};
  F.rpc.ae_public_take_feed = ({p_sport}) => ({data: F.takes.filter(t => p_sport === 'all' || t.sport === p_sport)});
  F.rpc.ae_public_take_reply_counts = ({p_take_ids}) => ({data: p_take_ids.map(id => ({take_id: id, reply_count: id.startsWith('00000024') ? 5 : 0}))});
  F.rpc.ae_vote_free_take = ({p_value}) => ({data: p_value});
})();
"""

STATE = """() => {
  const q = s => document.querySelector(s), bar = q('#aeTakesPickOrder');
  const cards = [...document.querySelectorAll('#freeTakesFeed > article')];
  const count = (c, way, words) => { const n = c.querySelector('[data-vote=' + way + '] .cam-football-vote-count'); if (n) return Number(n.textContent);
    return Number(([...c.querySelectorAll('.cam-tkb-legend span span')].map(x => x.textContent).find(x => words.test(x)) || '0').replace(/\\D/g, '')); };
  const say = n => n.getClientRects().length ? n.textContent.trim() : '';
  const box = n => { const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.top + scrollY), Math.round(r.bottom + scrollY)]; };
  return {
    shown: bar.getClientRects().length > 0, title: say(q('#aeTakesFeedHeading')), says: say(q('#aeTakesOrderHint')),
    pressed: [...bar.querySelectorAll('button')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent.trim()),
    labels: [...bar.querySelectorAll('button')].map(b => b.textContent.trim()),
    hint: q('#aeTakesOrderHint').textContent.trim(),
    ids: cards.map(c => Number(c.dataset.takeId.slice(0, 8))),
    // En el teléfono el Take es un boleto: barra con «25 % 2 burradas» y «6 firmas 75 %», y «5 respuestas ›».
    up: cards.map(c => count(c, 'up', / firmas?/)), down: cards.map(c => count(c, 'down', / burradas?/)),
    replies: cards.length ? (cards[0].querySelector('.ae-take-reply-count') || cards[0].querySelector('.cam-tkb-talk'))?.textContent.replace(/ respuestas? ›/, '') : '',
    // Texto cortado: el contenido no puede ser más ancho que su botón ni partirse en dos líneas.
    cut: [...bar.querySelectorAll('button')].filter(b => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), c = b.getBoundingClientRect(); return t.width > c.width - 4 || t.height > 24; }).map(b => b.textContent.trim()),
    boxes: {heading: box(q('#aeTakesFeedHeading')), bar: box(bar), hint: box(q('#aeTakesOrderHint')), feed: box(q('#freeTakesFeed'))},
    more: q('#aeTakesMoreButton').getClientRects().length ? q('#aeTakesMoreButton').textContent.trim() : '',
    moreBox: box(q('#aeTakesMoreButton')), moreCut: q('#aeTakesMoreButton').scrollWidth > q('#aeTakesMoreButton').clientWidth,
    // Primera tarjeta a la vista dentro de la lista, y dónde está el foco.
    top: (() => { const f = q('#freeTakesFeed').getBoundingClientRect(), c = cards.find(c => c.getBoundingClientRect().bottom > f.top + 40); return c ? Number(c.dataset.takeId.slice(0, 8)) : 0; })(),
    focus: Number(document.activeElement?.closest('#freeTakesFeed > article')?.dataset.takeId.slice(0, 8) || 0),
    scroll: q('#freeTakesFeed').scrollTop, over: document.documentElement.scrollWidth - innerWidth
  };
}"""
LOOK = """sel => { const g = document.querySelector(sel), pick = (n, ks) => { const c = getComputedStyle(n); return ks.map(k => c[k]).join('|'); };
  const bs = [...g.querySelectorAll('button')], on = g.querySelector('[aria-pressed=true]'), off = g.querySelector('[aria-pressed=false]');
  const hint = g.nextElementSibling, b = ['height', 'borderRadius', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textTransform', 'color', 'backgroundImage', 'backgroundColor', 'boxShadow', 'borderTopWidth'];
  return {n: bs.length, group: pick(g, ['display', 'padding', 'borderRadius', 'borderTopWidth', 'borderTopColor', 'backgroundColor', 'height']), on: pick(on, b), off: pick(off, b),
    hint: pick(hint, ['display', 'fontFamily', 'fontSize', 'color', 'marginTop'])}; }"""


def go(page, cat, width, tab='takes'):
    if width < 761:
        page.click(f'body > nav.cam-mobile-bottom-nav > button[data-category="{cat}"]')
    else:
        page.evaluate(f"filterByCategory({cat!r})")
    page.wait_for_timeout(500)
    page.evaluate(f"window.camSectionTabs?.select?.({tab!r})")
    page.wait_for_timeout(900)


def shot(page, name):
    if not SHOTS: return
    page.evaluate("document.getElementById('aeTakesFeedHeading').scrollIntoView({block:'start'});scrollBy(0,-120)")
    page.wait_for_timeout(250)
    page.screenshot(path=str(SHOTS / f'{name}.png'))


def run(width, dark):
    """En el ordenador (24 dic 2026), el mismo carrusel con tres boletos enteros a la vista; las flechas pasan los tres."""
    where = f'{width} {"noche" if dark else "día"}'
    with fp.full_page(DATA, dark=dark, width=width, height=900, reduced_motion=True) as page:
        go(page, 'NFL', width)
        st = page.evaluate(STATE)
        order = [5, 22] + [n for n in range(1, 25) if n not in (5, 22)]
        assert not st['shown'] and st['title'] == 'Te faltan por votar' and st['ids'] == order[:20] and st['more'] == '' and st['over'] <= 0, f'{where}: {st}'
        whole = """() => { const f = document.querySelector('#freeTakesFeed').getBoundingClientRect(); return [...document.querySelectorAll('#freeTakesFeed > article')]
          .map((c, i) => [i + 1, c.getBoundingClientRect()]).filter(([, r]) => r.left >= f.left - 2 && r.right <= f.right + 2).map(([i]) => i); }"""
        state = lambda: (page.evaluate(whole), page.evaluate(CAR)['off'], page.evaluate(CAR)['count'])
        assert state() == ([1, 2, 3], [True, False], '1 a 3 de 24'), f'{where}: al abrir {state()}'
        shot(page, f'faltan-{width}-{"noche" if dark else "dia"}')
        page.locator('#aeTakesNext').click(); page.wait_for_timeout(400)
        assert state() == ([4, 5, 6], [False, False], '4 a 6 de 24'), f'{where}: siguiente {state()}'
        for _ in range(10):
            if page.locator('#aeTakesNext').is_disabled(): break
            page.locator('#aeTakesNext').click(); page.wait_for_timeout(250)
        assert page.evaluate(STATE)['ids'] == order and state() == ([22, 23, 24], [False, True], '22 a 24 de 24'), f'{where}: al final {state()}'
        # Tres o menos: caben todos y las flechas sobran.
        go(page, 'Fútbol', width)
        assert page.evaluate(STATE)['ids'] == [33, 31, 32] and page.evaluate(CAR)['count'] == '', f'{where}: Fútbol {page.evaluate(CAR)}'
        assert not page.errors, page.errors
        print('ok', where, flush=True)


CAR = """() => { const f = document.querySelector('#freeTakesFeed'), c = [...f.querySelectorAll(':scope > article')], nav = document.querySelector('#aeTakesNav');
  const left = f.getBoundingClientRect().left + parseFloat(getComputedStyle(f).paddingLeft), box = x => x.getBoundingClientRect();
  return {count: nav.getClientRects().length ? document.querySelector('#aeTakesCount').textContent : '', seen: getComputedStyle(document.querySelector('#aeTakesCount')).clipPath === 'none', off: [...nav.querySelectorAll('button')].map(b => b.disabled), at: c.findIndex(x => Math.abs(box(x).left - left) < 2 || (x === c.at(-1) && box(x).right <= innerWidth)) + 1,
    heights: [...new Set(c.map(x => Math.round(box(x).height)))], peek: c[1] ? innerWidth - box(c[1]).left : 0, width: box(c[0]).width, n: c.length}; }"""


def phone(width, dark):
    """En el teléfono (23 dic 2026) los Takes van en carrusel: se pasan de lado y los siguientes se añaden solos."""
    where = f'{width} {"noche" if dark else "día"}'
    with fp.full_page(DATA, dark=dark, width=width, height=900, touch=True, reduced_motion=True) as page:
        go(page, 'NFL', width)
        st = page.evaluate(STATE); b = st['boxes']; car = page.evaluate(CAR)
        assert not st['shown'] and st['title'] == 'Te faltan por votar' and st['says'] == '2 todavía no tienen ningún voto.', f'{where}: {st}'
        # Primero los que nadie ha votado; luego los demás, por fecha.
        order = [5, 22] + [n for n in range(1, 25) if n not in (5, 22)]
        assert st['ids'] == order[:20] and st['more'] == '', f'{where}: orden {st["ids"]} {st["more"]!r}'
        assert car['count'] == '1 de 24' and not car['seen'] and car['off'] == [True, False] and car['at'] == 1 and len(car['heights']) == 1 and 15 < car['peek'] < 40, f'{where}: carrusel {car}'
        assert b['heading'][3] <= b['hint'][2] + 24 and b['hint'][3] < b['feed'][2] and st['over'] <= 0, f'{where}: orden en pantalla {b} {st["over"]}'
        shot(page, f'faltan-{width}-{"noche" if dark else "dia"}')
        # Con el dedo: un gesto, un Take; no cambia de apartado. En vertical, la página baja.
        page.evaluate("document.getElementById('freeTakesFeed').scrollIntoView({block:'center', behavior:'instant'})"); page.wait_for_timeout(300)
        r = page.evaluate("() => { const r = document.querySelector('#freeTakesFeed > article').getBoundingClientRect(); return [r.left + r.width * .75, r.top + r.height * .3]; }")
        client = page.context.new_cdp_session(page)
        def swipe(dx, dy=0):
            touch = lambda kind, points: client.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y} for x, y in points]})
            touch('touchStart', [r])
            for i in range(1, 13): touch('touchMove', [(r[0] + dx * i / 12, r[1] + dy * i / 12)]); page.wait_for_timeout(18)
            touch('touchEnd', []); page.wait_for_timeout(900)
        swipe(-width * .6); car = page.evaluate(CAR)
        assert car['count'] == '2 de 24' and car['at'] == 2 and car['off'] == [False, False], f'{where}: al deslizar {car}'
        # Hacia atrás en el primero tampoco salta a Quiniela.
        r[0] = width * .3; swipe(width * .5); swipe(width * .5); car = page.evaluate(CAR)
        assert car['count'] == '1 de 24' and page.evaluate("document.body.dataset.camTab") == 'takes', f'{where}: hacia atrás {car}'
        y = page.evaluate('scrollY'); swipe(0, -160)
        assert page.evaluate('scrollY') > y + 60 and page.evaluate(CAR)['count'] == '1 de 24', f'{where}: en vertical la página no baja'
        # Votar no mueve el carrusel ni los botones (aunque aparezcan los porcentajes) y la cuenta baja.
        page.locator('#aeTakesNext').click(); page.wait_for_timeout(300)
        card, top = page.locator('#freeTakesFeed > article').nth(1), "() => document.querySelectorAll('#freeTakesFeed > article')[1].querySelector('[data-vote=up]').getBoundingClientRect().top"
        assert 'Sé el primero en votar' in card.inner_text(), f'{where}: sin votos no invita'
        card.locator('[data-vote=up]').scroll_into_view_if_needed(); page.wait_for_timeout(200); was = page.evaluate(top)
        card.locator('[data-vote=up]').click(); page.wait_for_timeout(400)
        voted, car = page.evaluate(STATE), page.evaluate(CAR)
        assert voted['ids'] == st['ids'] and voted['up'][1] == 1 and car['count'] == '2 de 24' and car['at'] == 2 and abs(page.evaluate(top) - was) < 1, f'{where}: al votar {voted["ids"]} {voted["up"]} {car} {page.evaluate(top) - was}'
        assert voted['says'] == 'Uno todavía no tiene ningún voto.', f'{where}: cuenta {voted["says"]}'
        # Una lectura nueva puede cambiar el orden: se sigue en el mismo Take.
        page.evaluate("document.dispatchEvent(new CustomEvent('ae:takes-updated', {detail: {source: 'live'}}))"); page.wait_for_timeout(600)
        now, car = page.evaluate(STATE)['ids'], page.evaluate(CAR)
        assert now[car['at'] - 1] == st['ids'][1] == 22, f'{where}: al actualizarse cambia de Take {now[:4]} {car}'
        # Cerca del final se añaden los que faltan; en el último, la flecha se apaga.
        for _ in range(22): page.locator('#aeTakesNext').click(); page.wait_for_timeout(120)
        page.wait_for_timeout(300); st = page.evaluate(STATE); car = page.evaluate(CAR)
        assert st['ids'] == order and car['count'] == '24 de 24' and car['off'] == [False, True] and car['at'] == 24 and len(car['heights']) == 1, f'{where}: al final {st["ids"]} {car}'
        for tab in ('semana', 'hoy'):
            page.evaluate(f"window.camSectionTabs?.select?.({tab!r})")
            page.wait_for_timeout(300)
            assert not page.evaluate(STATE)['title'] and not page.evaluate(CAR)['count'], f'{where}: el título o el carrusel salen en {tab}'
        go(page, 'Fútbol', width)
        st = page.evaluate(STATE)
        assert st['ids'] == [33, 31, 32] and page.evaluate(CAR)['count'] == '1 de 3', f'{where}: Fútbol {st} {page.evaluate(CAR)}'
        # Al volver, el que votaste (y el voto que traigas de otro día) va al final. Con todo votado, cambia el título.
        page.evaluate("() => { for (const t of window.__fake.takes) if (t.id.startsWith('00000022')) t.my_vote = 1; }")
        go(page, 'NFL', width); assert page.evaluate(STATE)['ids'][:3] == [5, 1, 2] and 22 not in page.evaluate(STATE)['ids'], f'{where}: el votado no va al final {page.evaluate(STATE)["ids"]}'
        page.evaluate("() => { for (const t of window.__fake.takes) t.my_vote = 1; }")
        go(page, 'Fútbol', width); st = page.evaluate(STATE)
        assert st['title'] == 'Últimos Takes' and st['says'] == 'Ya votaste todos los que siguen en juego.', f'{where}: todo votado {st["title"]} {st["says"]}'
        assert not page.errors, page.errors
        print('ok', where, flush=True)


def empty():
    with fp.full_page('window.__fake.noTakes=true;' + DATA, dark=True, width=390, height=900, touch=True) as page:
        go(page, 'NFL', 390)
        st = page.evaluate(STATE)
        assert not st['shown'] and not st['says'] and not st['more'] and not page.evaluate("document.querySelector('#aeTakesNav').getClientRects().length"), 'sin Takes, ni el selector ni el botón ni el carrusel deben salir'
        assert not page.errors, page.errors
        print('ok sin Takes', flush=True)


for w, d in ((320, True), (360, True), (390, True), (390, False), (1366, True), (1366, False)):
    (phone if w < 761 else run)(w, d)
empty()
print('takes-ultimos-orden: todo bien')
