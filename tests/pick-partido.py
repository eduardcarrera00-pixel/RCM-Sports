"""Publicar un Pick, con captura o rápido, y voto sin cuenta en Picks (26 dic 2026, pedido de Eduard).

  · la captura va primero («la idea es que suban sus capturas»): en «Cocina tu Pick» y en la ventana que se
    abre desde toda la web; el Pick rápido va debajo;
  · el Pick rápido es el partido de hoy con sus momios: tocar un lado abre el boleto ya puesto;
  · la lista trae los partidos con momio, por día y por deporte; el que ya firmaste no se ofrece;
  · se firma con una razón opcional; la cuenta se pide al publicar y al volver está todo como estaba,
    sin publicarse solo; del navegador solo salen el partido, el lado y el texto;
  · un error del servidor se lee en la ventana y no borra lo escrito;
  · votar un Pick sin cuenta se queda en el teléfono, se puede quitar y se guarda al entrar.

Uso: python3 -B tests/pick-partido.py [--shots DIR]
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
DATA = r"""
(() => {
  const F = window.__fake, odds = [[285, 300, -125], [150, 240, 165]];
  F.tables.cam_football_games.forEach((g, i) => { [g.odds_home, g.odds_draw, g.odds_away] = odds[i % 2]; });
  F.tables.cam_nfl_games.forEach((g, i) => { g.odds_home = i ? -139 : null; g.odds_away = i ? 118 : null; });   // el primero, sin momio
  const day = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Toronto'}).format(new Date(Date.now() + 864e5));
  const pick = (n, up, down) => ({id: '60000000-0000-4000-8000-00000000000' + n, user_id: '88f58f66-b74f-4aa2-8b92-23845678cef' + n, author: 'chef_' + n, title: 'Valencia vs. Atlético Madrid', explanation: 'Llega mejor.',
    legs: [{odds: 150, event: 'Valencia vs. Atlético Madrid', sport: 'Fútbol', market: 'moneyline', selection: 'Ganador del partido: Valencia'}], decimal_odds: 2.5, american_odds: 150, created_at: new Date(Date.now() - n * 6e5).toISOString(),
    hidden: false, is_current_week: true, upvotes: up, downvotes: down, score: up - down, my_vote: 0, comments_count: 0, moderation_status: 'approved', event_date: day, outcome: 'pending', settled_at: null, result_points: null, capture_check: null});
  F.tables.ae_pick_feed = [pick(1, 3, 1), pick(2, 0, 2)];
  F.tables.ae_pick_votes = []; F.tables.ae_pick_comments = [];
  F.rpc.cam_chef_table = () => ({data: {rows: [], total: 0}, error: null});
  F.rpc.ae_pick_comment_vote_totals = () => ({data: [], error: null});
  F.rpc.cam_publish_game_pick = a => F.refuse ? {data: null, error: {code: 'P0001', message: F.refuse}} : {data: '60000000-0000-4000-8000-000000000009', error: null};
})();
"""
SENT = "() => window.__fake.calls.filter(c => c.rpc === 'cam_publish_game_pick').map(c => c.args)"
VOTES = "() => window.__fake.calls.filter(c => c.table === 'ae_pick_votes').map(c => [c.op, c.payload?.value ?? null])"
KEPT = "() => JSON.parse(localStorage.getItem('cam_sin_cuenta_v1') || 'null')"
MODAL = "() => !document.getElementById('userAuthModal').classList.contains('hidden')"
D, UP = '#camPickPartido', '#cpFeed .cp-card >> nth=0 >> .cp-upvote'
def picks(page):
    page.evaluate("filterByCategory('Picks')"); page.wait_for_selector('#camPickEntrada .cam-pp-fast:not([aria-busy])', state='attached'); page.wait_for_timeout(700)
def fits(page, where, root):
    r = page.evaluate("""root => { const box = document.querySelector(root), all = [...box.querySelectorAll('button, textarea')].filter(b => b.getClientRects().length);
      return {over: document.documentElement.scrollWidth - innerWidth, small: all.filter(b => b.getBoundingClientRect().height < 44).map(b => b.textContent),
        cut: all.filter(b => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth + 1).map(b => b.textContent)}; }""", root)
    assert r == {'over': 0, 'small': [], 'cut': []}, f'{where}: {r}'

for width, dark in ((390, True), (390, False), (320, True), (1366, True), (1366, False)):
    where, tag = f'{width} {"noche" if dark else "día"}', f'{width}-{"noche" if dark else "dia"}'
    with fp.full_page(BASE + SIN + DATA, dark=dark, width=width, touch=width < 761) as page:
        picks(page); text = page.inner_text('#camPickEntrada')
        assert 'LaLiga' in text and '+285' in text and '−125' in text and 'Otros partidos ›' in text, text
        assert 0 <= text.find('Sube la captura de tu apuesta') < text.find('Subir mi captura') < text.find('Pick rápido') < text.find('+285'), f'{where}: la captura no va primero: {text}'
        assert 'Cruz Azul' not in page.inner_text('#communityPicks')
        fits(page, where + ' entrada', '#camPickEntrada'); page.evaluate("scrollTo(0, 0)"); shot(page, f'entrada-{tag}')
        # La lista: solo lo que tiene momio, por día; el deporte filtra.
        page.click('#camPickEntrada >> text=Otros partidos'); page.wait_for_selector(D + ' .cam-pp-game'); page.wait_for_timeout(350)
        assert page.inner_text(D + ' h2') == 'Pick rápido' and not page.locator(D + ' .cam-pp-send').count() and 'Sube una captura ›' in page.inner_text(D), page.inner_text(D)
        assert page.locator(D + ' .cam-pp-game').count() == 4 and page.locator(D + ' .cam-pp-day').count() >= 1, page.inner_text(D)
        fits(page, where + ' lista', D); shot(page, f'lista-{tag}')
        page.click(D + ' .cam-pp-chip >> text=NFL'); assert page.locator(D + ' .cam-pp-game').count() == 2 and 'Empate' not in page.inner_text(D)
        page.click(D + ' .cam-pp-chip >> text=Todo'); page.click(D + ' .cam-pp-option[data-pick="draw"] >> nth=0'); page.wait_for_timeout(200)
        text = page.inner_text(D); assert 'Empatan' in text and '+300' in text and 'Si aciertas, +3.00. Si fallas, −1.' in text and 'no se edita ni se borra' in text, text
        page.fill('#camPpReason', 'Se conocen demasiado.'); fits(page, where + ' boleto', D); shot(page, f'boleto-{tag}')
        # La cuenta, al publicar: la ventana se quita, no se manda nada y al entrar sigue todo ahí.
        page.click(D + ' .cam-pp-main'); page.wait_for_timeout(400)
        assert page.evaluate(MODAL) and not page.locator(D + '[open]').count() and not page.evaluate(SENT), f'{where}: no pide la cuenta'
        assert 'Para publicar tu Pick' in page.inner_text('#aeAuthPublishHint')
        page.evaluate(f"window.__fake.signIn({json.dumps(ANA)}); closeUserAuthModal(true);"); page.wait_for_selector(D + '[open]')
        assert page.input_value('#camPpReason') == 'Se conocen demasiado.' and 'Sesión iniciada' in page.inner_text(D) and not page.evaluate(SENT), 'se publicó sin preguntar o perdió lo escrito'
        # Un error se lee aquí y no borra nada; el segundo intento publica una vez.
        page.evaluate("window.__fake.refuse = 'Ya firmaste un Pick de este partido'"); page.click(D + ' .cam-pp-main'); page.wait_for_selector(D + ' .cam-pp-note.is-error')
        assert page.inner_text(D + ' .cam-pp-note') == 'Ya firmaste un Pick de este partido' and page.input_value('#camPpReason') == 'Se conocen demasiado.'
        page.evaluate("window.__fake.refuse = ''; window.__fake.calls.length = 0"); page.dblclick(D + ' .cam-pp-main'); page.wait_for_selector(D + '[data-paso="listo"]')
        sent = page.evaluate(SENT); assert sent == [{'p_sport': 'football', 'p_game_id': 'f1', 'p_pick': 'draw', 'p_reason': 'Se conocen demasiado.'}], sent
        fits(page, where + ' listo', D); shot(page, f'listo-{tag}'); page.wait_for_timeout(700)
        page.click(D + ' >> text=Otro Pick rápido'); page.wait_for_selector(D + '[data-paso="partidos"]')
        assert 'Ya lo firmaste' in page.inner_text(D + ' .cam-pp-game.is-signed') and page.locator(D + ' .cam-pp-game.is-signed button:enabled').count() == 0
        page.click(D + ' .is-close'); page.wait_for_timeout(600); assert '+285' not in page.inner_text('#camPickEntrada'), 'la entrada vuelve a ofrecer lo ya firmado'
        assert not page.errors, page.errors

# Tocar un lado en la entrada abre su boleto; cerrar y volver no pierde la razón; la captura, a un toque.
with fp.full_page(BASE + SIN + DATA, width=390, touch=True) as page:
    picks(page); page.click('#camPickEntrada .cam-pp-option[data-pick="home"]'); page.wait_for_selector(D + '[data-paso="firma"]')
    assert 'Gana Barcelona' in page.inner_text(D) and 'Si aciertas, +2.85.' in page.inner_text(D), page.inner_text(D)
    page.fill('#camPpReason', 'En casa no perdona.'); page.click(D + ' .is-close'); page.evaluate("aeOpenPickComposer()")
    assert page.input_value('#camPpReason') == 'En casa no perdona.'
    # Desde cualquier botón de publicar, la ventana pone la captura delante y el Pick rápido detrás.
    page.click(D + ' [aria-label="Elegir otro partido"]'); page.wait_for_selector(D + ' .cam-pp-send'); page.wait_for_timeout(350); text = page.inner_text(D)
    assert page.inner_text(D + ' h2') == 'Publica tu Pick' and text.find('Sube la captura') < text.find('Pick rápido') < text.find('+285') and not page.locator(D + ' .cam-pp-capture').count(), text
    fits(page, 'ventana', D); shot(page, 'publica-390')
    page.evaluate(f"window.__fake.user = {json.dumps(ANA)}"); page.click(D + ' .cam-pp-send'); page.wait_for_selector('#cpComposePanel[open]')
    assert not page.locator(D + '[open]').count(); page.evaluate("document.getElementById('cpComposePanel').close()")
    page.click('#camPickEntrada .cam-pp-upload'); page.wait_for_selector('#cpComposePanel[open]'); page.evaluate("document.getElementById('cpComposePanel').close()")
    # «Publicar Pick» y desde otra sección, la misma ventana.
    page.click('#cpPublishCta'); page.wait_for_selector(D + '[open]'); page.click(D + ' .is-close')
    page.evaluate("filterByCategory('Todos')"); page.evaluate("aeOpenPickComposer()"); page.wait_for_selector(D + '[open]')
    assert not page.errors, page.errors

# Sin partidos con momio: queda la captura, sin huecos.
with fp.full_page(BASE + SIN + DATA + "window.__fake.tables.cam_nfl_games = []; window.__fake.tables.cam_football_games = [];", width=390, touch=True) as page:
    picks(page); text = page.inner_text('#camPickEntrada'); assert 'Subir mi captura' in text and 'Pick rápido' not in text and 'Otros partidos' not in text, text
    assert not page.errors, page.errors

# ---------- Votar sin cuenta ----------
for width in (390, 1366):
    with fp.full_page(BASE + SIN + DATA, dark=True, width=width, touch=width < 761) as page:
        picks(page); page.click(UP); page.wait_for_selector('#cpFeed .cam-sc')
        assert not page.evaluate(MODAL) and not page.evaluate(VOTES) and page.evaluate(KEPT)['votos']['60000000-0000-4000-8000-000000000001']['v'] == 1
        assert page.inner_text(UP) == '▲ 4' and page.get_attribute(UP, 'aria-pressed') == 'true' and page.locator('#cpFeed .cam-sc').count() == 1
        cut = page.evaluate("() => { const o = document.querySelector('#cpFeed .cam-sc').getBoundingClientRect(), c = document.querySelector('#cpFeed .cp-card').getBoundingClientRect(); return o.left < c.left || o.right > c.right || o.width < c.width * .7; }")
        assert not cut, 'la oferta de guardar el voto sale cortada'
        assert page.evaluate("document.documentElement.scrollWidth - innerWidth") == 0; page.locator('#cpFeed .cp-card').first.scroll_into_view_if_needed(); shot(page, f'voto-{width}')
        page.click(UP); page.wait_for_timeout(500); assert page.inner_text(UP) == '▲ 3' and page.evaluate(KEPT) is None and not page.locator('#cpFeed .cam-sc').count(), 'no se quita'
        page.click('#cpFeed .cp-card >> nth=1 >> .cp-downvote'); page.wait_for_timeout(400); page.click(UP); page.wait_for_timeout(400)
        page.evaluate("openUserAuthModal()"); assert 'Tienes 2 votos en este' in page.inner_text('#aeAuthPublishHint'), page.inner_text('#aeAuthPublishHint')
        page.evaluate(f"window.__fake.signIn({json.dumps(ANA)})"); page.wait_for_timeout(900)
        assert sorted(page.evaluate(VOTES)) == [['insert', -1], ['insert', 1]] and page.evaluate(KEPT) is None, (page.evaluate(VOTES), page.evaluate(KEPT))
        page.evaluate("closeUserAuthModal(true)"); page.wait_for_timeout(800); assert page.inner_text('#communityNotice') == 'Guardados con tu nombre: 2 votos.', page.inner_text('#communityNotice')
        assert not page.errors, page.errors
# Con cuenta, como siempre.
with fp.full_page(BASE + SIN + DATA + f"window.__fake.user = {json.dumps(ANA)};", width=390, touch=True) as page:
    picks(page); page.click(UP); page.wait_for_timeout(500); assert page.evaluate(VOTES) == [['insert', 1]] and page.evaluate(KEPT) is None
print('PASS: Pick con captura o rápido, y voto sin cuenta en Picks')
