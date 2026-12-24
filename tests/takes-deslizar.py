"""El mazo de Takes como en Tinder (21 dic 2026, assets/cam-takes-oraculo.js).

2.ª vuelta («que sea fluido» y «que puedan comentar antes»). Toques reales con el protocolo
del navegador (tests/full-page.py, touch=True) a 390 px:
  · mazo de verdad: la ficha de arriba y dos asomando detrás, del mismo alto y sin poder tocarse;
    cada ficha es un boleto: autor y liga en la banda, cuándo se decide, el Take y los dos botones;
  · amago una vez al día hasta que se desliza (pantalla táctil);
  · a mitad del arrastre la ficha acompaña al dedo, asoma el sello y la de atrás crece;
  · arrastre corto, de vuelta o en vertical: no vota y la ficha vuelve (la página sí baja);
  · deslizar vota al instante: la ficha sale volando, la de atrás pasa arriba sin repintar la
    página y debajo queda «Tu voto» con el resultado y «Comentar» (abre la conversación);
  · «Añade tu razón» antes de votar: el texto se publica con el voto (ae_post_take_reply);
  · con el botón también vuela; al terminar, «Ya dijiste lo tuyo» y «Repasar mis votos»;
  · sin sesión: pide entrar y la ficha vuelve; si el voto falla, el Take vuelve arriba;
  · sin tareas largas durante el gesto; no cambia de sección; sin errores ni desbordamiento.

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
  const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {};
  const M = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const day = n => { const d = new Date(Date.now() + n * 864e5); return d.getDate() + ' de ' + M[d.getMonth()]; };
  let k = 0;
  const T = (author, title, up, down) => ({ id: '7c000000-0000-4000-8000-' + String(++k).padStart(12, '0'), author_id: 'u-' + author, author,
    sport: 'football', competition: 'premier', title, body: title + '.', created_at: new Date(Date.now() - 864e5).toISOString(), upvotes: up, downvotes: down, my_vote: 0 });
  const takes = [
    T('cule_1899', 'Liverpool marcará al menos dos goles a Tottenham el ' + day(2), 10, 2),
    T('reddevil_77', 'Aston Villa ganará a Chelsea el ' + day(3), 3, 8),
    T('gunner_norte', 'Arsenal dejará su portería a cero el ' + day(4), 5, 5)
  ];
  F.tables.cam_football_teams = [
    { id: '364', name: 'Liverpool', short_name: 'Liverpool', abbreviation: 'LIV', logo: '' },
    { id: '367', name: 'Tottenham Hotspur', short_name: 'Tottenham', abbreviation: 'TOT', logo: '' },
    { id: '362', name: 'Aston Villa', short_name: 'Aston Villa', abbreviation: 'AVL', logo: '' },
    { id: '363', name: 'Chelsea', short_name: 'Chelsea', abbreviation: 'CHE', logo: '' },
    { id: '359', name: 'Arsenal', short_name: 'Arsenal', abbreviation: 'ARS', logo: '' }
  ];
  F.rpc.ae_public_take_feed = () => ({ data: takes, error: null });
  F.rpc.ae_public_take_verdicts = () => ({ data: [], error: null });
  F.rpc.ae_public_take_reply_counts = a => ({ data: (a.p_take_ids || []).map(id => ({ take_id: id, reply_count: 2 })), error: null });
  F.rpc.ae_vote_free_take = a => window.__voteFails ? ({ data: null, error: { message: 'Sin conexión' } }) : ({ data: a.p_value, error: null });
  F.rpc.ae_post_take_reply = a => ({ data: { id: 'r-1' }, error: null });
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


def grab(page, dx=0):
    """El dedo empieza en la banda del boleto, en el lado contrario al que se desliza."""
    return page.evaluate("dx => { const r = document.querySelector('#camTakesPage .cam-tk-card.is-top .cam-tk-band').getBoundingClientRect(); return [r.left + r.width * (dx < 0 ? .75 : .2), r.top + r.height / 2]; }", dx)


def drag(page, cdp, dx, dy=0, ms=260, steps=12, end=True):
    x0, y0 = grab(page, dx)
    touch(cdp, 'touchStart', [(x0, y0)])
    for i in range(1, steps + 1):
        page.wait_for_timeout(ms / steps)
        touch(cdp, 'touchMove', [(x0 + dx * i / steps, y0 + dy * i / steps)])
    if end:
        touch(cdp, 'touchEnd', [])
    return x0, y0


def calls(page, rpc):
    return page.evaluate(f"window.__fake.calls.filter(c => c.rpc === '{rpc}').map(c => c.args)")


STATE = """() => { const top = document.querySelector('#camTakesPage .cam-tk-card.is-top');
  const under = [...document.querySelectorAll('#camTakesPage .cam-tk-card.is-under')];
  const rc = document.querySelector('#camTakesPage .cam-tk-receipt');
  return { title: top?.querySelector('.cam-tk-card-title')?.textContent || '', transform: top?.style.transform || '',
    yes: +(top?.querySelector('.cam-tk-swipe-stamp.is-yes')?.style.opacity || 0), no: +(top?.querySelector('.cam-tk-swipe-stamp.is-no')?.style.opacity || 0),
    choices: !!top?.querySelector('.cam-tk-choices'), end: !!top?.classList.contains('is-end'),
    under: under.map(u => [u.dataset.depth, u.getAttribute('aria-hidden'), u.inert, Math.round(u.getBoundingClientRect().height / (+(getComputedStyle(u).transform.match(/matrix\\(([^,]+)/) || [0, 1])[1])), u.style.transform]),
    topH: Math.round(top?.getBoundingClientRect().height || 0),
    band: [...(top?.querySelectorAll('.cam-tk-band > span') || [])].map(n => n.textContent), when: top?.querySelector('.cam-tk-when')?.textContent || '',
    receipt: rc ? rc.innerText.replace(/\\s+/g, ' ') : '', receiptBtn: rc?.querySelector('.cam-tk-receipt-btn')?.textContent || '' }; }"""


def open_takes(page):
    page.wait_for_timeout(500)
    page.click('body > nav.cam-mobile-bottom-nav > button[data-category="Takes"]')
    page.wait_for_function("!document.documentElement.classList.contains('cam-booting')", timeout=8000)
    page.wait_for_timeout(300)
    page.evaluate("document.querySelector('#camTakesPage .cam-tk-deck').scrollIntoView({ block: 'start', behavior: 'instant' }); scrollBy({ top: -60, behavior: 'instant' })")
    page.wait_for_timeout(300)
    page.evaluate("""window.__opened = []; window.aeTakeReplies = { open: (t, o) => window.__opened.push([t.id, o || {}]) };
      window.__long = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: false }); } catch (e) {}""")


def to_deck(page):
    page.evaluate("document.querySelector('#camTakesPage .cam-tk-deck').scrollIntoView({ block: 'start', behavior: 'instant' }); scrollBy({ top: -60, behavior: 'instant' })")
    page.wait_for_timeout(250)


def phone(dark):
    tag = 'noche' if dark else 'dia'
    with fp.full_page(fake_js=FAKE, dark=dark, width=390, height=844, touch=True) as page:
        cdp = page.context.new_cdp_session(page)
        open_takes(page)
        page.wait_for_timeout(1500)
        hinted = page.evaluate("document.querySelector('#camTakesPage .cam-tk-card.is-top').classList.contains('is-hinting') || localStorage.getItem('cam_takes_swipe_hint_v1') === new Date().toDateString()")
        check(hinted, f'amago de deslizar ({tag})')
        page.wait_for_timeout(1800)
        st = page.evaluate(STATE)
        first = st['title']
        print(f'[{tag}] mazo:', first, st['under'], st['topH'], st['band'], st['when'])
        check(len(st['under']) == 2 and all(u[1] == 'true' and u[2] for u in st['under']), f'dos fichas detrás, ocultas al lector y sin tocar ({st["under"]})')
        check(all(abs(u[3] - st['topH']) <= 2 for u in st['under']), f'las tres fichas miden lo mismo ({st["topH"]}, {st["under"]})')
        check(st['band'] == ['@cule_1899', 'Premier'] and st['when'].startswith('Se decide el ') and 'Liverpool marcará al menos dos goles a Tottenham' == first, f'autor y liga, la fecha aparte y el título sin ella ({st["band"]}, {st["when"]}, {first})')
        ticket = page.locator('#camTakesPage .cam-tk-card.is-top')
        check(ticket.evaluate("""card => {
          const title = card.querySelector('.cam-tk-card-title');
          const cut = card.querySelector('.cam-tk-cut');
          const choices = [...card.querySelectorAll('.cam-tk-choice')];
          return getComputedStyle(title).fontStyle === 'italic' && getComputedStyle(card).boxShadow === 'none'
            && cut?.getBoundingClientRect().top >= title.getBoundingClientRect().bottom
            && choices.length === 2 && choices.every(b => b.clientWidth >= b.scrollWidth && b.clientHeight >= 44);
        }"""), f'boleto plano, título en cursiva sobre la línea de corte y dos botones legibles ({tag})')
        if SHOTS: page.screenshot(path=str(SHOTS / f'mazo-{tag}-1-quieto.png'))

        # A mitad del arrastre: la ficha acompaña, asoma «Lo firmo» y la de atrás crece.
        sx, sy = drag(page, cdp, 170, end=False)
        page.wait_for_timeout(80)
        mid = page.evaluate(STATE)
        print(f'[{tag}] a mitad:', mid['transform'], mid['yes'], mid['no'], mid['under'][-1][4])
        check('translate3d(16' in mid['transform'] and mid['yes'] > .9 and mid['no'] == 0, f'a mitad del arrastre ({mid["transform"]}, {mid["yes"]})')
        check('scale(0.9' in mid['under'][-1][4] and 'scale(0.93' not in mid['under'][-1][4], f'la ficha de atrás crece ({mid["under"]})')
        if SHOTS: page.screenshot(path=str(SHOTS / f'mazo-{tag}-2-arrastre.png'))
        for i in range(1, 7):
            touch(cdp, 'touchMove', [(sx + 170 - 160 * i / 6, sy)]); page.wait_for_timeout(25)
        touch(cdp, 'touchEnd', []); page.wait_for_timeout(520)
        st = page.evaluate(STATE)
        check(not calls(page, 'ae_vote_free_take') and st['choices'] and st['title'] == first and st['transform'] == '', f'volver con el dedo: no vota y la ficha se queda ({st["transform"]})')

        drag(page, cdp, 50, ms=400); page.wait_for_timeout(520)
        check(not calls(page, 'ae_vote_free_take') and page.evaluate(STATE)['transform'] == '', 'arrastre corto no vota')
        y0 = page.evaluate('scrollY')
        drag(page, cdp, 20, -220, ms=300); page.wait_for_timeout(400)
        check(not calls(page, 'ae_vote_free_take') and page.evaluate(STATE)['title'] == first, 'en vertical no vota')
        check(page.evaluate('scrollY') > y0, 'en vertical la página baja')
        to_deck(page)

        # Deslizar a la derecha: vota al instante y la de atrás sube sin repintar la página.
        page.evaluate("document.querySelector('#camTakesPage .cam-tkv-entry').dataset.mark = 'quieto'; window.__long = []")
        second = page.evaluate("document.querySelector('#camTakesPage .cam-tk-card.is-under[data-depth=\"1\"] .cam-tk-card-title').textContent")
        drag(page, cdp, 200, ms=220)
        page.wait_for_timeout(30)
        check(calls(page, 'ae_vote_free_take')[-1:] == [{'p_take_id': '7c000000-0000-4000-8000-000000000001', 'p_value': 1}], f'derecha = Lo firmo, al soltar ({calls(page, "ae_vote_free_take")})')
        page.wait_for_timeout(420)
        st = page.evaluate(STATE)
        print(f'[{tag}] tras deslizar:', st['title'], '|', st['receipt'], '|', st['receiptBtn'])
        check(st['title'] == second and st['choices'], f'la de atrás pasa arriba ({st["title"]} / {second})')
        check(page.evaluate("document.querySelector('#camTakesPage .cam-tkv-entry').dataset.mark") == 'quieto', 'el resto de la página no se repinta')
        check('Lo firmaste' in st['receipt'] and 'Vas con la mayoría' in st['receipt'] and 'Liverpool' in st['receipt'] and st['receiptBtn'].startswith('Comentar'), f'«Tu voto» con resultado y Comentar ({st["receipt"]})')
        long = page.evaluate('window.__long')
        check(all(d < 80 for d in long), f'sin tareas largas al deslizar ({long})')
        page.wait_for_timeout(500)
        box = page.evaluate("(() => { const r = document.querySelector('#camTakesPage .cam-tk-receipt').getBoundingClientRect(); const d = document.querySelector('body > nav.cam-mobile-bottom-nav').getBoundingClientRect(); return [Math.round(r.bottom), Math.round(d.top)]; })()")
        check(box[0] <= box[1], f'«Tu voto» queda sobre la barra de abajo ({box})')
        if SHOTS: page.screenshot(path=str(SHOTS / f'mazo-{tag}-3-votado.png'))
        page.click('#camTakesPage .cam-tk-receipt-btn')
        opened = page.evaluate('window.__opened')
        check(opened[-1:] == [['7c000000-0000-4000-8000-000000000001', {'focusComposer': True}]], f'Comentar abre la conversación con el cuadro listo ({opened})')

        # Opinar antes de votar: se publica con el voto.
        to_deck(page)
        page.click('#camTakesPage .cam-tk-card.is-top .cam-tk-opinion-open')
        page.wait_for_timeout(150)
        check(page.evaluate("document.activeElement && document.activeElement.id === 'camTkOpinion'"), 'Añade tu razón abre el cuadro con el cursor dentro')
        page.keyboard.type('Chelsea no defiende nada.')
        page.evaluate('document.activeElement.blur()')
        if SHOTS: page.screenshot(path=str(SHOTS / f'mazo-{tag}-4-opinion.png'))
        to_deck(page)
        drag(page, cdp, -210, ms=220)
        page.wait_for_timeout(500)
        votes = calls(page, 'ae_vote_free_take'); replies = calls(page, 'ae_post_take_reply')
        check(votes[-1]['p_value'] == -1 and votes[-1]['p_take_id'].endswith('2'), f'izquierda = Burrada ({votes})')
        check(replies[-1:] == [{'p_take_id': '7c000000-0000-4000-8000-000000000002', 'p_body': 'Chelsea no defiende nada.', 'p_parent_id': None}], f'la opinión se publica con el voto ({replies})')
        st = page.evaluate(STATE)
        check('Votaste «Burrada»' in st['receipt'] and 'ya está en la conversación' in st['receipt'] and st['receiptBtn'].startswith('Ver'), f'«Tu voto» confirma la opinión ({st["receipt"]} / {st["receiptBtn"]})')
        check(len(st['under']) == 0 and st['title'].startswith('Arsenal'), f'queda una ficha ({st["title"]}, {st["under"]})')

        # Con el botón también vuela; al terminar, «Ya dijiste lo tuyo» y repasar.
        to_deck(page)
        page.click('#camTakesPage .cam-tk-card.is-top .cam-tk-choice.is-yes')
        page.wait_for_timeout(520)
        st = page.evaluate(STATE)
        check(calls(page, 'ae_vote_free_take')[-1]['p_value'] == 1 and st['end'] and 'Ya votaste los 3' in page.text_content('#camTakesPage .cam-tk-progress'), f'fin del mazo ({st["end"]}, {page.text_content("#camTakesPage .cam-tk-progress")})')
        if SHOTS: page.screenshot(path=str(SHOTS / f'mazo-{tag}-5-fin.png'))
        page.click('#camTakesPage .cam-tk-card.is-end .cam-tk-link')
        page.wait_for_timeout(250)
        rev = page.evaluate("document.querySelector('#camTakesPage .cam-tk-card.is-top .cam-tk-reveal-mine')?.textContent || ''")
        check(rev.startswith(('Lo firmaste', 'Votaste «Burrada»')), f'repasar enseña tu voto ({rev!r})')
        if SHOTS: page.screenshot(path=str(SHOTS / f'mazo-{tag}-6-repaso.png'))
        t1 = page.evaluate(STATE)['title']
        to_deck(page)
        drag(page, cdp, 200, ms=220); page.wait_for_timeout(500)
        check(page.evaluate(STATE)['title'] != t1 and len(calls(page, 'ae_vote_free_take')) == 3, f'al repasar, deslizar pasa de ficha sin votar ({t1} → {page.evaluate(STATE)["title"]}, {len(calls(page, "ae_vote_free_take"))} votos)')
        check(page.evaluate("document.body.classList.contains('cam-is-takes')"), 'sigue en Takes (no cambia de sección)')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'desbordamiento {tag}')
        check(not page.errors, f'errores {tag}: {page.errors[:3]}')


def signed_out_and_failure():
    with fp.full_page(fake_js='window.__noUser = true;' + FAKE, dark=True, width=390, height=844, touch=True) as page:
        cdp = page.context.new_cdp_session(page)
        page.evaluate("window.openUserAuthModal = () => { window.__askedLogin = (window.__askedLogin || 0) + 1; }; 0")
        open_takes(page)
        first = page.evaluate(STATE)['title']
        drag(page, cdp, 230); page.wait_for_timeout(560)
        st = page.evaluate(STATE)
        # 23 dic 2026: sin cuenta también se vota; el voto se queda en el teléfono (tests/sin-cuenta.py).
        check(not page.evaluate('window.__askedLogin || 0') and not calls(page, 'ae_vote_free_take'), 'sin sesión: vota sin pedir la cuenta ni mandar nada')
        check(st['title'] != first and 'Lo firmaste' in st['receipt'] and 'Guárdalo con tu nombre' in st['receipt'], f'sin sesión: pasa a la siguiente ({st["title"]} / {st["receipt"]})')
        first = st['title']
        page.click('#camTakesPage .cam-tk-card.is-top .cam-tk-skip')
        page.wait_for_timeout(400)
        check(page.evaluate(STATE)['title'] != first and not calls(page, 'ae_vote_free_take'), 'Saltar pasa a la siguiente sin votar')
        check(not page.errors, f'errores sin sesión: {page.errors[:3]}')
    with fp.full_page(fake_js='window.__voteFails = true;' + FAKE, dark=False, width=390, height=844, touch=True) as page:
        cdp = page.context.new_cdp_session(page)
        open_takes(page)
        first = page.evaluate(STATE)['title']
        drag(page, cdp, 230); page.wait_for_timeout(600)
        st = page.evaluate(STATE)
        check(calls(page, 'ae_vote_free_take') and st['title'] == first and st['choices'] and 'No se guardó tu voto' in st['receipt'], f'si el voto falla, el Take vuelve arriba ({st["title"]} / {st["receipt"]})')
        check(not page.errors, f'errores fallo: {page.errors[:3]}')


phone(True)
phone(False)
signed_out_and_failure()
print('OK' if not failures else f'{len(failures)} fallos')
sys.exit(1 if failures else 0)
