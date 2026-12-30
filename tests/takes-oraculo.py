"""Sección Takes «El Oráculo» (18 dic 2026): ocupa el lugar de Actualidad.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red).
Comprueba, a 390 px (noche y día) y 1366 px:
  · la barra: Inicio · NFL · Fútbol · Picks · Takes (Actualidad ya no aparece);
  · ?s=takes y el antiguo ?s=opiniones abren Takes, y solo se ve la sección;
  · «¿Qué crees que solo tú crees?» (antes «¿Va a pasar?»): responder llama a ae_vote_free_take y enseña el porcentaje;
    la tarjeta dice con quién vas y ofrece «Comentar» (cuadro en la tarjeta,
    ae_post_take_reply) o «Siguiente Take» (21 dic 2026); «Siguiente» pasa a otro Take;
  · las fichas NFL / Otros filtran; veredicto, Laureles, Columnas caídas y
    «Esperan tu veredicto» con Takes sellados de ejemplo;
  · volver a Inicio oculta la sección; sin errores ni desbordamiento horizontal.

Uso: python3 -B tests/takes-oraculo.py [--shots DIR]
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
(() => {
  const F = window.__fake; F.rpc = F.rpc || {};
  const M = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const day = n => { const d = new Date(Date.now() + n * 864e5); return d.getDate() + ' de ' + M[d.getMonth()]; };
  let k = 0;
  const T = (sport, competition, author, title, up, down, daysAgo) => ({
    id: '7a000000-0000-4000-8000-' + String(++k).padStart(12, '0'), author_id: 'u-' + author, author, sport, competition,
    title, body: title + '.', created_at: new Date(Date.now() - daysAgo * 864e5).toISOString(), upvotes: up, downvotes: down, my_vote: 0
  });
  const takes = [
    T('football', 'premier', 'cule_1899', 'Liverpool marcará al menos dos goles a Tottenham el ' + day(1), 10, 2, 1),
    T('nfl', 'nfl', 'flock_baltimore', 'Seattle ganará en Philadelphia el ' + day(1), 9, 2, 5),
    T('football', 'premier', 'madridista_en_serie', 'Tottenham ganará en Anfield el ' + day(1), 2, 8, 1),
    T('nfl', 'nfl', 'greenbay_12', 'Green Bay anotará al menos 30 puntos ante Miami el ' + day(2), 10, 2, 3),
    T('football', 'champions', 'madridista_en_serie', 'Real Madrid ganará en casa del Arsenal el ' + day(-9), 3, 10, 10),
    T('football', 'premier', 'cityzen_10', 'Liverpool marcará ante Leeds el ' + day(-6), 10, 2, 7),
    T('nfl', 'nfl', 'buffalo_mafia', 'Buffalo ganará en New England el ' + day(-12), 10, 2, 15),
    T('nfl', 'nfl', 'fly_eagles', 'Pittsburgh ganará a Houston el ' + day(-12), 2, 7, 14),
    T('nfl', 'nfl', 'sf_49ers', 'George Kittle recibirá un pase de touchdown ante Chargers el ' + day(-1), 9, 2, 2)
  ];
  F.takes = takes;
  F.rpc.ae_public_take_feed = () => ({ data: takes, error: null });
  const seal = (i, outcome, score) => ({ take_id: takes[i].id, outcome, score, decided_at: new Date().toISOString(), yes_votes: 0, no_votes: 0, my_verdict: null });
  F.rpc.ae_public_take_verdicts = () => ({ data: [seal(4, 'hit', 'Arsenal 2–4 Real Madrid'), seal(5, 'miss', 'Liverpool 0–0 Leeds'), seal(6, 'miss', 'Patriots 26–24 Bills'), seal(7, 'hit', 'Steelers 13–10 Texans'),
    { take_id: takes[8].id, outcome: null, score: null, decided_at: null, yes_votes: 3, no_votes: 1, my_verdict: null }], error: null });
  F.rpc.ae_vote_free_take = args => ({ data: args.p_value, error: null });
  F.rpc.ae_vote_take_verdict = args => ({ data: args.p_value, error: null });
  F.rpc.ae_public_take_reply_counts = () => ({ data: [{ take_id: takes[0].id, reply_count: 3 }], error: null });
  F.rpc.ae_post_take_reply = args => ({ data: { id: 'r-1', body: args.p_body }, error: null });
  F.user = { id: 'u-me', email: 'yo@example.com', user_metadata: { username: 'yo' } };
})();
"""

STATE = """() => ({
  cat: currentCategory, url: location.search,
  page: !!document.getElementById('camTakesPage') && document.getElementById('camTakesPage').getClientRects().length > 0,
  others: [...document.querySelectorAll('#mainContent > :not(#camTakesPage):not(#camDeskRail)')].filter(n => n.getClientRects().length > 0).map(n => n.id || n.className).slice(0, 5),
  title: document.querySelector('#camTakesPage .cam-tk-card.is-top .cam-tk-card-title')?.textContent || null,
  leagues: [...document.querySelectorAll('#camTakesPage .cam-tk-stack .cam-tk-band > span:last-child')].map(n => n.textContent),
  overflow: document.documentElement.scrollWidth - innerWidth,
  dock: [...document.querySelectorAll('body > nav.cam-mobile-bottom-nav > button')].filter(b => getComputedStyle(b).display !== 'none').map(b => b.dataset.category || b.id),
  header: [...document.querySelectorAll('body > header nav.ae-sport-nav > button')].filter(b => getComputedStyle(b).display !== 'none').map(b => b.dataset.category || b.id)
})"""

failures = []
def check(cond, msg):
    if not cond:
        failures.append(msg)
        print('  ✗', msg)


def phone(dark):
    tag = 'noche' if dark else 'dia'
    with fp.full_page(fake_js=FAKE, dark=dark, width=390, height=844) as page:
        page.wait_for_timeout(600)
        s = page.evaluate(STATE)
        print(f'[390 {tag}] barra:', s['dock'])
        check(s['dock'] == ['Todos', 'NFL', 'Fútbol', 'Picks', 'Takes'], f'barra del teléfono {tag}: {s["dock"]}')
        page.click('body > nav.cam-mobile-bottom-nav > button[data-category="Takes"]')
        # 24 dic 2026: la pantalla con el logo es solo la entrada a la web; entre secciones no tapa nada.
        check(page.evaluate("!document.documentElement.classList.contains('cam-booting')"), f'al tocar Takes no sale la pantalla de carga ({tag})')
        page.wait_for_function("!document.documentElement.classList.contains('cam-switching')", timeout=1500)
        page.wait_for_timeout(200)
        s = page.evaluate(STATE)
        check(s['cat'] == 'Takes' and 's=takes' in s['url'], f'Takes abre ?s=takes ({s["url"]})')
        check(s['page'] and not s['others'], f'solo se ve la sección Takes {tag}: {s["others"]}')
        check(s['title'] and 'Liverpool marcará al menos dos goles' in s['title'], f'primer Take del mazo {tag}: {s["title"]}')
        check(s['overflow'] <= 0, f'desbordamiento horizontal {tag}: {s["overflow"]}')
        text = page.inner_text('#camTakesPage')
        # Lo ya decidido, el estante y los debates: tests/takes-vitrina.py.
        check('Oráculo' not in text and 'Un Take a la vez' not in text, f'sin «El Oráculo · Takes» ni el texto viejo ({tag})')
        progress = page.evaluate("(() => { const p = document.querySelector('#camTakesPage .cam-tk-progress'); return [...p.querySelectorAll('*')].filter(n => n.children.length === 0 && n.textContent.trim() && n.getBoundingClientRect().width > 1).map(n => n.textContent); })()")
        check(not progress, f'sobre el mazo no hay texto a la vista ({progress})')
        for want in ['¿Qué crees que solo tú crees?', '«Gilberto Mora balón de oro 2030»', 'Una vez publicado, quedará para la historia.', 'Se decide el', 'La Hemeroteca', 'Laureles', 'Columnas caídas', 'Esperan tu veredicto', '2–4', 'Real Madrid']:
            check(want in text, f'falta «{want}» ({tag})')
        if SHOTS: page.screenshot(path=str(SHOTS / f'takes-390-{tag}.png'), full_page=True)
        first = s['title']
        # 21 dic 2026 (mazo fluido): votar hace volar la ficha; debajo queda «Tu voto» con «Comentar».
        page.evaluate("window.__opened = []; window.aeTakeReplies = { open: (t, o) => window.__opened.push([t.id, o || {}]) }")
        page.click('#camTakesPage .cam-tk-card.is-top .cam-tk-choice.is-yes')
        page.wait_for_timeout(900)
        calls = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_vote_free_take').map(c => c.args)")
        check(calls and calls[-1]['p_value'] == 1, f'responder «Lo firmo» vota +1 ({calls})')
        receipt = page.inner_text('#camTakesPage .cam-tk-receipt')
        check('Vas con la mayoría' in receipt and 'Liverpool' in receipt, f'tras responder dice con quién vas ({receipt!r})')
        check(page.evaluate(STATE)['title'] != first, 'la siguiente ficha pasa arriba')
        check('3' in page.inner_text('#camTakesPage .cam-tk-receipt-btn'), 'Comentar enseña cuántos comentarios hay')
        box = page.evaluate("(() => { const r = document.querySelector('#camTakesPage .cam-tk-receipt').getBoundingClientRect(); const d = document.querySelector('body > nav.cam-mobile-bottom-nav').getBoundingClientRect(); return [r.bottom, d.top]; })()")
        check(box[0] <= box[1] + 1, f'«Tu voto» queda sobre la barra de abajo ({box})')
        if SHOTS: page.locator('#camTakesPage .cam-tk-deck').screenshot(path=str(SHOTS / f'takes-390-respuesta-{tag}.png'))
        page.click('#camTakesPage .cam-tk-receipt-btn')
        opened = page.evaluate('window.__opened')
        check(opened and opened[-1][1] == {'focusComposer': True}, f'Comentar abre la conversación con el cuadro listo ({opened})')
        # Opinar antes de votar: se publica con el voto.
        page.click('#camTakesPage .cam-tk-card.is-top .cam-tk-opinion-open')
        page.wait_for_timeout(150)
        check(page.evaluate("document.activeElement && document.activeElement.id === 'camTkOpinion'"), 'Añade por qué abre el cuadro con el cursor dentro')
        page.fill('#camTkOpinion', 'Lo veo: llegan sin defensa.')
        if SHOTS: page.locator('#camTakesPage .cam-tk-card.is-top').screenshot(path=str(SHOTS / f'takes-390-comentar-{tag}.png'))
        page.click('#camTakesPage .cam-tk-card.is-top .cam-tk-choice.is-no')
        page.wait_for_timeout(900)
        rcalls = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_take_reply').map(c => c.args)")
        check(rcalls and rcalls[-1]['p_body'] == 'Lo veo: llegan sin defensa.' and rcalls[-1]['p_parent_id'] is None, f'la opinión se publica con el voto ({rcalls})')
        check('ya está en la conversación' in page.inner_text('#camTakesPage .cam-tk-receipt'), 'tras publicar: aviso en «Tu voto»')
        page.click('#camTakesPage .cam-tk-chip:has-text("NFL")')
        page.wait_for_timeout(200)
        s = page.evaluate(STATE)
        check(s['leagues'] and all(l == 'NFL' for l in s['leagues']), f'ficha NFL filtra el mazo: {s["leagues"]}')
        check('Real Madrid' not in ' '.join(page.eval_on_selector_all('#camTakesPage .cam-tkl-row', 'ns => ns.map(n => n.textContent)')), 'Laureles de NFL')
        page.click('#camTakesPage .cam-tk-chip:has-text("Otros")')
        page.wait_for_timeout(200)
        check('nadie ha dicho nada' in page.inner_text('#camTakesPage'), 'Otros vacío invita a publicar')
        page.click('#camTakesPage .cam-tk-chip:has-text("Todo")')
        page.wait_for_timeout(200)
        page.click('#camTakesPage .cam-tk-wait-btn.is-yes')
        page.wait_for_timeout(200)
        vcalls = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_vote_take_verdict').map(c => c.args)")
        check(vcalls and vcalls[-1]['p_value'] is True, f'«Se cumplió» vota el veredicto ({vcalls})')
        page.click('body > nav.cam-mobile-bottom-nav > button[data-category="Todos"]')
        page.wait_for_timeout(500)
        s = page.evaluate(STATE)
        check(s['cat'] == 'Todos' and not s['page'], 'Inicio oculta la sección Takes')
        check(not page.errors, f'errores de página {tag}: {page.errors[:3]}')


def admin_fold():
    """21 dic 2026: en el mazo, sellar va plegado tras «Admin · Sellar»; en «Esperan» sigue a la vista."""
    with fp.full_page(fake_js=FAKE, dark=True, width=390, height=844) as page:
        page.wait_for_timeout(600)
        page.click('body > nav.cam-mobile-bottom-nav > button[data-category="Takes"]')
        page.wait_for_timeout(600)
        page.evaluate("() => { currentAdmin = {id: 'u-me'}; window.camTakesOraculo.reload(); }")
        page.wait_for_timeout(500)
        card = '#camTakesPage .cam-tk-card.is-top'
        check(page.is_visible(card + ' .cam-tk-admin-toggle'), 'admin: el mazo enseña «Admin · Sellar»')
        check(not page.query_selector(card + ' .cam-tk-admin'), 'admin: el mazo no enseña los controles plegados')
        check(page.query_selector('#camTakesPage .cam-tk-wait .cam-tk-admin') is not None, 'admin: «Esperan tu veredicto» sigue con sus controles')
        if SHOTS: page.locator(card).screenshot(path=str(SHOTS / 'takes-390-admin-plegado.png'))
        page.click(card + ' .cam-tk-admin-toggle')
        page.wait_for_timeout(200)
        check(page.is_visible(card + ' .cam-tk-admin .is-hit') and page.evaluate("document.activeElement && document.activeElement.matches('.cam-tk-admin-score input')"), 'admin: Sellar abre marcador y botones con el cursor en el marcador')
        if SHOTS: page.locator(card).screenshot(path=str(SHOTS / 'takes-390-admin-abierto.png'))
        page.click(card + ' .cam-tk-admin-close')
        page.wait_for_timeout(200)
        check(page.is_visible(card + ' .cam-tk-admin-toggle') and not page.query_selector(card + ' .cam-tk-admin'), 'admin: Cerrar vuelve a plegar')
        check(not page.errors, f'errores admin: {page.errors[:3]}')


def old_address():
    with fp.full_page(fake_js=FAKE, dark=True, width=390, height=844) as page:
        base = page.url.split('?')[0]
        page.goto(base + '?s=opiniones', wait_until='load')
        page.wait_for_timeout(1500)
        s = page.evaluate(STATE)
        check(s['cat'] == 'Takes' and s['page'], f'?s=opiniones abre Takes ({s["cat"]})')
        check(not page.errors, f'errores ?s=opiniones: {page.errors[:3]}')


def desktop():
    with fp.full_page(fake_js=FAKE, dark=True, width=1366, height=900, scale=1) as page:
        page.wait_for_timeout(600)
        s = page.evaluate(STATE)
        print('[1366] cabecera:', s['header'])
        check('Takes' in s['header'] and 'Opiniones' not in s['header'], f'cabecera del ordenador: {s["header"]}')
        page.click('body > header nav.ae-sport-nav > button[data-category="Takes"]')
        page.wait_for_timeout(800)
        s = page.evaluate(STATE)
        check(s['page'] and not s['others'], f'ordenador: solo Takes ({s["others"]})')
        check(s['overflow'] <= 0, f'ordenador: desbordamiento {s["overflow"]}')
        if SHOTS: page.screenshot(path=str(SHOTS / 'takes-1366-noche.png'), full_page=True)
        check(not page.errors, f'errores ordenador: {page.errors[:3]}')


def last_day():
    """«Se decide el…» es el día en que acaba, no el día desde el que cuenta."""
    with fp.full_page(fake_js=FAKE, dark=True, width=390, height=844) as page:
        cases = {'El partido del 5 de enero lo gana el Barça': '2027-01-05', 'Hará diez goles entre el 1 de enero y el final de la liga': None,
                 'Será titular desde el 1 de marzo': None, 'Hará cuatro goles entre el 1 de enero y el 30 de abril': '2027-04-30',
                 'Del 1 de enero al 31 de marzo no perderá': '2027-03-31', 'Marcará desde el sábado 2 de enero hasta el 9 de enero': '2027-01-09'}
        got = page.evaluate("""cases => cases.map(title => window.camTakesOraculo.decides({ title, body: '', sport: 'football', created_at: '2026-12-27T11:10:00Z' })?.toLocaleDateString('sv') ?? null)""", list(cases))
        check(got == list(cases.values()), f'el día en que se decide ({got})')
        body = page.evaluate("""() => window.camTakesOraculo.decides({ title: 'Tzolis se ganará diez titularidades con el Arsenal hasta mayo', sport: 'football', created_at: '2026-12-27T11:10:00Z',
            body: 'Christos Tzolis va a empezar al menos diez partidos entre el 1 de enero y el final de la temporada 2026/27.' })""")
        check(body is None, f'la fecha de inicio del texto no es el final ({body})')


phone(True)
phone(False)
last_day()
admin_fold()
old_address()
desktop()
print('OK' if not failures else f'{len(failures)} fallos')
sys.exit(1 if failures else 0)
