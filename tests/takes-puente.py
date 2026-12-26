"""El mazo de Takes y su puente a la quiniela (26 dic 2026, pedido de Eduard).

  · Orden: primero lo que se decide pronto y habla de alguien conocido; al final, lo lejano y lo desconocido.
    No más de dos seguidas del mismo deporte y la ficha que asoma detrás es la siguiente de verdad;
  · «Esta temporada» no caduca a los 14 días: se queda hasta que se decide y dice el mes. Lo que no da
    ninguna pista sigue saliendo a los 14 días;
  · cada cinco votos aparece «¿Quién gana?»: elegir se guarda (sin cuenta, en el teléfono), «Seguir con los
    Takes» vuelve al mazo y al terminar todo se ofrece el siguiente partido. Sin partidos, no aparece.

Uso: python3 -B tests/takes-puente.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / f'{name}.png'))
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
SIN = re.search(r'DATA = r"""(.*?)"""', (ROOT / 'tests/sin-cuenta.py').read_text(encoding='utf-8'), re.S).group(1)
ANA = {'id': '99999999-0000-4000-8000-000000000001', 'email': 'ana@example.test', 'user_metadata': {'username': 'ana_prueba'}}
# El reloj del navegador, en el 26 de diciembre de 2026: así «pronto» no depende del día en que se prueba.
CLOCK = "(() => { const real = Date, skew = Date.parse('2026-12-26T14:00:00Z') - real.now(); class D extends real { constructor(...a) { a.length ? super(...a) : super(real.now() + skew); } static now() { return real.now() + skew; } } window.Date = D; })();"
TAKES = r"""
(() => {
  const F = window.__fake, rows = [
    ['armstrong', 'football', 'premier', 'Armstrong se ganará el puesto en el once del Everton esta temporada', 0.2],
    ['arbeloa', 'football', 'premier', 'El Fulham de Arbeloa cerrará con cuatro atrás antes de 2030', 0.3],
    ['welbeck', 'football', 'premier', 'Welbeck marcará de cabeza', 1],
    ['chiefs', 'nfl', 'NFL', 'Los Chiefs ganarán el Super Bowl esta temporada', 47],
    ['allen', 'nfl', 'NFL', 'Josh Allen será el MVP de la temporada regular 2026', 47],
    ['green', 'nfl', 'NFL', 'Green Bay ganará la NFC esta temporada', 46],
    ['arsenal', 'football', 'Champions League', 'Arsenal acabará entre los ocho primeros de la fase liga de la Champions 2026/27', 32],
    ['madrid', 'football', 'Champions League', 'El Real Madrid llegará al menos a semifinales de la Champions 2026/27', 42],
    ['lamine', 'football', 'Balón de Oro', 'Lamine Yamal ganará el Balón de Oro 2026', 60],
    ['viejo', 'nfl', 'NFL', 'Los 49ers remontarán en el último cuarto', 38],
    ['pasada', 'nfl', 'NFL', 'Detroit ganará el Super Bowl de la temporada 2025', 400]];
  F.list = rows.map(([id, sport, competition, title, days], i) => ({id, author_id: '88f58f66-b74f-4aa2-8b92-23845678ce0' + i, author: 'aficion_' + i, sport, competition, title,
    body: 'Porque sí y porque se ve.', created_at: new Date(Date.now() - days * 864e5).toISOString(), upvotes: 3, downvotes: 2, my_vote: null}));
  F.tables.cam_demo_accounts = F.list.map(t => ({user_id: t.author_id}));
})();
"""
TOP = "() => document.querySelector('.cam-tk-card.is-top .cam-tk-card-title')?.textContent || null"
def enter(page):
    page.evaluate("filterByCategory('Takes')"); page.wait_for_selector('.cam-tk-card.is-top .cam-tk-choice'); page.wait_for_timeout(500)
def say(page, side='yes'):
    page.click(f'.cam-tk-card.is-top .cam-tk-choice.is-{side}'); page.wait_for_timeout(560)

for width, dark in ((390, True), (390, False), (320, True), (1366, True)):
    where, tag = f'{width} {"noche" if dark else "día"}', f'{width}-{"noche" if dark else "dia"}'
    with fp.full_page(CLOCK + BASE + SIN + TAKES, dark=dark, width=width, touch=width < 761) as page:
        enter(page)
        order = page.evaluate("""() => { const o = window.camTakesOraculo, s = o._state;
          return s.takes.filter(o.isOpen).sort((a, b) => s.rank.get(a.id) - s.rank.get(b.id)).map(t => t.id); }""")
        assert order == ['arsenal', 'green', 'allen', 'madrid', 'chiefs', 'armstrong', 'arbeloa', 'welbeck'], f'{where}: {order}'
        assert page.evaluate("() => ['lamine', 'viejo', 'pasada'].every(id => window.camTakesOraculo.isOld(window.camTakesOraculo._state.takes.find(t => t.id === id)))"), 'algo ya decidido o sin pista sigue en el mazo'
        assert 'Se decide en enero' in page.inner_text('.cam-tk-card.is-top'), page.inner_text('.cam-tk-card.is-top')
        # La que asoma detrás es la que sale después.
        for i in range(4):
            nxt = page.evaluate("() => document.querySelector('.cam-tk-card.is-under[data-depth=\"1\"] .cam-tk-card-title').textContent")
            say(page, 'yes' if i % 2 else 'no'); assert page.evaluate(TOP) == nxt, f'{where}: detrás asomaba «{nxt}» y salió «{page.evaluate(TOP)}»'
        assert not page.locator('.is-match').count(), 'el puente sale antes de tiempo'
        say(page); page.wait_for_selector('.cam-tk-card.is-match')
        text = page.inner_text('.cam-tk-card.is-match'); assert '¿Quién gana?' in text and (width < 360 or 'Cuenta para la quiniela' in text) and 'Seguir con los Takes ›' in text, text
        r = page.evaluate("""() => ({over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.cam-tk-card.is-match button')].filter(b => b.getBoundingClientRect().height < 44).length,
          cut: [...document.querySelectorAll('.cam-tk-card.is-match .cam-tk-choice')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)})""")
        assert r == {'over': 0, 'small': 0, 'cut': []}, f'{where}: {r}'
        page.evaluate("scrollTo(0, 0)"); shot(page, f'puente-{tag}')
        # Elegir: se guarda en el teléfono y no se manda nada.
        page.click('.cam-tk-card.is-match .cam-tk-choice'); page.wait_for_selector('.cam-tk-match-ok')
        kept = page.evaluate("() => JSON.parse(localStorage.cam_sin_cuenta_v1)")
        assert len(kept['nfl']) + len(kept['football']) == 1 and 'Elegiste' in page.inner_text('.cam-tk-match-ok') and 'crea tu cuenta antes' in page.inner_text('.is-match'), kept
        shot(page, f'puente-elegido-{tag}')
        page.click('.is-match .cam-tk-main'); page.wait_for_timeout(560); assert not page.locator('.is-match').count() and page.evaluate(TOP), 'no vuelve a los Takes'
        # Hasta el final: el partido siguiente es lo primero que se ofrece; publicar y repasar siguen ahí.
        for _ in range(3): say(page)
        end = page.inner_text('.cam-tk-card.is-end'); assert 'Ya dijiste lo tuyo en los 8.' in end and 'Ahora, el partido:' in end and 'Publicar mi Take' in end and 'Ver mis votos' in end, end
        shot(page, f'final-{tag}')
        page.click('.is-end .cam-tk-main'); page.wait_for_selector('.is-match'); page.click('.is-match .cam-tk-choice >> nth=1'); page.wait_for_selector('.cam-tk-match-ok')
        kept = page.evaluate("() => JSON.parse(localStorage.cam_sin_cuenta_v1)"); assert len(kept['nfl']) + len(kept['football']) == 2, kept
        page.click('.is-match .cam-tk-main'); page.wait_for_selector('.is-end')
        assert not page.errors, page.errors

# Lo que alguien acaba de publicar va lo primero, aunque hable de algo poco conocido.
with fp.full_page(CLOCK + BASE + SIN + TAKES + "window.__fake.tables.cam_demo_accounts = window.__fake.tables.cam_demo_accounts.filter(r => r.user_id !== window.__fake.list.find(t => t.id === 'welbeck').author_id);", width=390, touch=True) as page:
    enter(page); assert page.evaluate(TOP) == 'Welbeck marcará de cabeza', page.evaluate(TOP)

# Apartarla sin elegir (también deslizando) no guarda nada, y tarda el doble en volver.
with fp.full_page(CLOCK + BASE + SIN + TAKES, width=390, touch=True) as page:
    enter(page)
    for _ in range(5): say(page)
    page.click('.is-match .cam-tk-skip'); page.wait_for_timeout(560)
    assert not page.locator('.is-match').count() and page.evaluate("() => window.camTakesOraculo._state.bridgeGap") == 10
    kept = page.evaluate("() => JSON.parse(localStorage.cam_sin_cuenta_v1)"); assert not kept['nfl'] and not kept['football'], kept
    assert not page.errors, page.errors

# Con cuenta se guarda en el servidor, y lo que ya elegiste no se vuelve a preguntar.
with fp.full_page(CLOCK + BASE + SIN + TAKES + f"window.__fake.user = {json.dumps(ANA)}; window.__fake.tables.cam_nfl_picks = [{{game_id: 'n1', user_id: '{ANA['id']}', team_id: 'BAL', awarded_points: 0}}];", width=390, touch=True) as page:
    enter(page)
    for _ in range(5): say(page)
    page.wait_for_selector('.is-match'); page.click('.is-match .cam-tk-choice'); page.wait_for_selector('.cam-tk-match-ok')
    sent = page.evaluate("() => window.__fake.calls.filter(c => /save_pick/.test(c.rpc || '')).map(c => c.args.p_game_id)")
    assert len(sent) == 1 and sent[0] != 'n1' and not page.locator('.is-match .cam-sc').count(), sent
    # «Ver la quiniela» abre su sección.
    page.click('.is-match .cam-tk-link'); page.wait_for_timeout(1200)
    assert page.evaluate("() => /ae-is-(nfl|football)/.test(document.body.className)"), 'no abre la quiniela'
    assert not page.errors, page.errors

# De noche, el escudo sobre el papel es el de siempre: el claro (Liverpool, blanco) no se vería (cam-escudos.js).
PIXEL = __import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
LOGO = "window.__fake.tables.cam_football_teams.forEach(t => { t.logo = 'https://a.espncdn.com/i/teamlogos/soccer/500/' + t.id + '.png'; }); window.__fake.tables.cam_nfl_games = [];"
with fp.full_page(CLOCK + BASE + SIN + TAKES + LOGO, dark=True, width=390, touch=True) as page:
    page.route('https://a.espncdn.com/**', lambda r: r.fulfill(status=200, content_type='image/png', body=PIXEL))
    enter(page)
    for _ in range(5): say(page)
    page.wait_for_selector('.is-match .cam-pt-crest.is-loaded')
    src = page.evaluate("() => [...document.querySelectorAll('.is-match .cam-pt-crest img')].map(i => i.src)")
    assert len(src) == 2 and all('/500/' in s for s in src), src

# Sin partidos abiertos no hay puente.
with fp.full_page(CLOCK + BASE + SIN + TAKES + "window.__fake.tables.cam_nfl_games = []; window.__fake.tables.cam_football_games = [];", width=390, touch=True) as page:
    enter(page)
    for _ in range(8): say(page)
    assert not page.locator('.is-match').count() and 'Cuando alguien publique un Take nuevo' in page.inner_text('.is-end')
    assert not page.errors, page.errors
print('PASS: el orden del mazo y el puente a la quiniela')
