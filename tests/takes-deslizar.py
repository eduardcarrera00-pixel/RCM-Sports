"""Deslizar la ficha del mazo de Takes como en Tinder (21 dic 2026, assets/cam-takes-oraculo.js).

Toques reales con el protocolo del navegador (tests/full-page.py, touch=True) a 390 px:
  · amago una vez al día hasta que se desliza (pantalla táctil);
  · a mitad del arrastre la ficha acompaña al dedo y asoma el sello del lado;
  · arrastre corto o en vertical: no vota y la ficha vuelve (la página sí baja);
  · a la derecha vota «Va a pasar» (ae_vote_free_take 1); a la izquierda, «No va a pasar» (-1);
  · después de votar: resultado, «Comentar» (abre el cuadro «Va a pasar porque…») y «Siguiente Take ›»;
  · sin sesión: pide entrar y la ficha vuelve a su sitio;
  · no cambia de sección; sin errores ni desbordamiento; noche y día.

Uso: python3 -B tests/takes-deslizar.py [--shots DIR]
"""
import importlib.util, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

FAKE = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
try { localStorage.setItem('cam_intro_seen_v1', JSON.stringify({bienvenida: '2026-12-18', nfl: '2026-12-18', futbol: '2026-12-18', picks: '2026-12-18'})); } catch (e) {}
try { localStorage.setItem('cam_swipe_learned_v1', '1'); } catch (e) {}
(() => {
  // Pantalla táctil para el amago (Chromium de escritorio con toques no responde «pointer: coarse»).
  const mm = window.matchMedia.bind(window);
  window.matchMedia = q => /pointer:\s*coarse/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q);
  const F = window.__fake; F.rpc = F.rpc || {};
  const M = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const day = n => { const d = new Date(Date.now() + n * 864e5); return d.getDate() + ' de ' + M[d.getMonth()]; };
  let k = 0;
  const T = (author, title, up, down) => ({ id: '7c000000-0000-4000-8000-' + String(++k).padStart(12, '0'), author_id: 'u-' + author, author,
    sport: 'football', competition: 'premier', title, body: title + '.', created_at: new Date(Date.now() - 864e5).toISOString(), upvotes: up, downvotes: down, my_vote: 0 });
  const takes = [
    T('cule_1899', 'Liverpool marcará al menos dos goles a Tottenham el ' + day(2), 10, 2),
    T('reddevil_77', 'Aston Villa ganará en Stamford Bridge el ' + day(3), 3, 8),
    T('gunner_norte', 'Arsenal dejará su portería a cero el ' + day(4), 5, 5)
  ];
  F.rpc.ae_public_take_feed = () => ({ data: takes, error: null });
  F.rpc.ae_public_take_verdicts = () => ({ data: [], error: null });
  F.rpc.ae_public_take_reply_counts = a => ({ data: (a.p_take_ids || []).map(id => ({ take_id: id, reply_count: 0 })), error: null });
  F.rpc.ae_vote_free_take = a => ({ data: a.p_value, error: null });
  F.rpc.ae_sport_take_historic = () => ({ data: [], error: null });
  F.user = window.__noUser ? null : { id: 'u-me', email: 'yo@example.com', user_metadata: { username: 'yo' } };
})();
"""

failures = []
def check(cond, msg):
    if not cond:
        failures.append(msg)
        print('  ✗', msg)


def touch(cdp, kind, points):
    cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y} for x, y in points]})


def drag(page, cdp, dx, dy=0, ms=260, steps=12, end=True):
    box = page.evaluate("(() => { const r = document.querySelector('#camTakesPage .cam-tk-card .cam-tk-by').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
    x0, y0 = box
    touch(cdp, 'touchStart', [(x0, y0)])
    for i in range(1, steps + 1):
        page.wait_for_timeout(ms / steps)
        touch(cdp, 'touchMove', [(x0 + dx * i / steps, y0 + dy * i / steps)])
    if end:
        touch(cdp, 'touchEnd', [])
        page.wait_for_timeout(600)
    return x0, y0


def votes(page):
    return page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_vote_free_take').map(c => c.args.p_value)")


def card_state(page):
    return page.evaluate("""() => { const c = document.querySelector('#camTakesPage .cam-tk-card');
      return { title: c.querySelector('.cam-tk-card-title')?.textContent, transform: c.style.transform,
        yes: +(c.querySelector('.cam-tk-swipe-stamp.is-yes')?.style.opacity || 0), no: +(c.querySelector('.cam-tk-swipe-stamp.is-no')?.style.opacity || 0),
        choices: !!c.querySelector('.cam-tk-choices'), said: c.querySelector('.cam-tk-said-head')?.textContent || '',
        comment: c.querySelector('.cam-tk-comment-btn')?.textContent || '', next: !!c.querySelector('.cam-tk-next') }; }""")


def open_takes(page):
    page.wait_for_timeout(500)
    page.click('body > nav.cam-mobile-bottom-nav > button[data-category="Takes"]')
    page.wait_for_timeout(700)


def phone(dark):
    tag = 'noche' if dark else 'dia'
    with fp.full_page(fake_js=FAKE, dark=dark, width=390, height=844, touch=True) as page:
        cdp = page.context.new_cdp_session(page)
        open_takes(page)
        page.locator('#camTakesPage .cam-tk-card').scroll_into_view_if_needed()
        page.wait_for_timeout(1500)
        hinted = page.evaluate("document.querySelector('#camTakesPage .cam-tk-card').classList.contains('is-hinting') || localStorage.getItem('cam_takes_swipe_hint_v1') === new Date().toDateString()")
        check(hinted, f'amago de deslizar ({tag})')
        page.wait_for_timeout(1800)
        first = card_state(page)['title']

        # A mitad del arrastre: la ficha acompaña y asoma «Va a pasar».
        sx, sy = drag(page, cdp, 170, end=False)
        page.wait_for_timeout(60)
        mid = card_state(page)
        print(f'[{tag}] a mitad:', mid['transform'], mid['yes'], mid['no'])
        check('translateX(' in mid['transform'] and mid['yes'] > .9 and mid['no'] == 0, f'a mitad del arrastre ({mid})')
        if SHOTS: page.screenshot(path=str(SHOTS / f'deslizar-{tag}-derecha.png'))
        # Volver con el dedo cerca del inicio y soltar: no vota.
        for i in range(1, 7):
            touch(cdp, 'touchMove', [(sx + 170 - 160 * i / 6, sy)]); page.wait_for_timeout(25)
        touch(cdp, 'touchEnd', []); page.wait_for_timeout(500)
        check(not votes(page) and card_state(page)['choices'], 'volver con el dedo: no vota')

        before = len(votes(page))
        drag(page, cdp, 50)
        st = card_state(page)
        check(len(votes(page)) == before and st['choices'] and st['transform'] in ('', 'translateX(0px) rotate(0deg)'), f'arrastre corto no vota ({st}, {votes(page)})')
        y0 = page.evaluate('scrollY')
        drag(page, cdp, 20, -220, ms=300)
        check(len(votes(page)) == before and card_state(page)['choices'], 'en vertical no vota')
        check(page.evaluate('scrollY') > y0, 'en vertical la página baja')
        page.locator('#camTakesPage .cam-tk-card').scroll_into_view_if_needed()
        page.wait_for_timeout(300)

        if not votes(page):
            drag(page, cdp, 230)
            page.wait_for_timeout(300)
            st = card_state(page)
            print(f'[{tag}] tras deslizar a la derecha:', st)
            check(votes(page)[-1:] == [1], f'derecha = Va a pasar ({votes(page)})')
            check(st['title'] == first and not st['choices'] and st['said'] and 'Comentar' in st['comment'] and st['next'], f'después de votar: resultado, Comentar y Siguiente ({st})')
            if SHOTS: page.screenshot(path=str(SHOTS / f'deslizar-{tag}-votado.png'))
            page.click('#camTakesPage .cam-tk-comment-btn')
            page.wait_for_timeout(250)
            ph = page.get_attribute('#camTkComment', 'placeholder')
            check(ph == 'Va a pasar porque…', f'Comentar tras deslizar ({ph})')
            page.click('#camTakesPage .cam-tk-compose-cancel')
            page.wait_for_timeout(150)
            page.click('#camTakesPage .cam-tk-next')
            page.wait_for_timeout(400)
            page.locator('#camTakesPage .cam-tk-card').scroll_into_view_if_needed()
            drag(page, cdp, -230)
            page.wait_for_timeout(300)
            st = card_state(page)
            check(votes(page)[-1:] == [-1] and not st['choices'] and st['said'], f'izquierda = No va a pasar ({votes(page)}, {st})')
        check(page.evaluate("document.body.classList.contains('cam-is-takes')"), 'sigue en Takes (no cambia de sección)')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'desbordamiento {tag}')
        check(not page.errors, f'errores {tag}: {page.errors[:3]}')


def signed_out():
    with fp.full_page(fake_js='window.__noUser = true;' + FAKE, dark=True, width=390, height=844, touch=True) as page:
        cdp = page.context.new_cdp_session(page)
        page.evaluate("window.openUserAuthModal = () => { window.__askedLogin = (window.__askedLogin || 0) + 1; }")
        open_takes(page)
        page.locator('#camTakesPage .cam-tk-card').scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        drag(page, cdp, 230)
        page.wait_for_timeout(400)
        st = card_state(page)
        check(page.evaluate('window.__askedLogin || 0') >= 1, 'sin sesión: pide entrar')
        check(not votes(page) and st['choices'] and st['yes'] == 0 and st['transform'] in ('', 'translateX(0px) rotate(0deg)'), f'sin sesión: la ficha vuelve ({st})')
        check(not page.errors, f'errores sin sesión: {page.errors[:3]}')


phone(True)
phone(False)
signed_out()
print('OK' if not failures else f'{len(failures)} fallos')
sys.exit(1 if failures else 0)
