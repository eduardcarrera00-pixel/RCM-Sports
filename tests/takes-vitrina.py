"""Los Takes ya dichos y «La Hemeroteca» (21 dic 2026; con el estante, 23 dic 2026). assets/cam-takes-vitrina.js

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red, así que los
escudos no cargan y queda la abreviatura del equipo). Comprueba, a 390 px (noche y día) y 1366 px:
  · Laureles y Columnas caídas: dos filas de tarjetas que se deslizan, como el 21 dic; sello, equipos,
    marcador, título sin la fecha, votos en puntos (llenos = lo firmaron) y los comentarios;
  · el estante: un libro por Take con el protagonista en el lomo; de pie lo cumplido, tumbado lo que
    no, y en juego; tocar un libro lo saca y lo lee; las etiquetas filtran sin repintar la página;
  · los nombres de los lomos caben, también los largos, y salen de quién habla el Take;
  · «Se está debatiendo»: un debate a la vez, con lo último que se dijo y con quién iba;
  · admins: «⋯» abre Quitar sello / Hacer Take histórico / Ocultar; Quitar sello llama a
    ae_set_take_verdict con p_outcome null;
  · «Ver todos» abre la Hemeroteca filtrada; Atrás vuelve a Takes;
  · Hemeroteca: el estante filtra también la lista; buscador, tipo de Take, orden, páginas y Salón;
  · dentro del Take sellado: marcador arriba y qué votó cada quien en su comentario
    (ae_take_comment_sides); los botones de votar se ocultan (lo demás, en tests/take-conversacion.py);
  · en inglés, los títulos cortos salen en inglés y sin la fecha;
  · plano (sin sombras ni degradados en los boletos), botones de 44 px, sin errores ni desbordamiento.

Uso: python3 -B tests/takes-vitrina.py [--shots DIR]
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
  const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {};
  const M = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const day = n => { const d = new Date(Date.now() + n * 864e5); return d.getDate() + ' de ' + M[d.getMonth()]; };
  let k = 0;
  const T = (sport, competition, author, title, up, down, daysAgo, body) => ({
    id: '7b000000-0000-4000-8000-' + String(++k).padStart(12, '0'), author_id: 'u-' + author, author, sport, competition,
    title, body: body || title + '.', created_at: new Date(Date.now() - daysAgo * 864e5).toISOString(), upvotes: up, downvotes: down, my_vote: 0
  });
  const takes = [
    T('football', 'premier', 'cule_1899', 'Liverpool marcará al menos dos goles a Tottenham el ' + day(2), 10, 2, 1, 'Liverpool llega con gol en casa y Tottenham concede a balón parado. Lo demás es paciencia.'),
    T('nfl', 'nfl', 'flock_baltimore', 'Philadelphia vencerá a Houston el ' + day(3), 2, 7, 2, 'Philadelphia ganará en casa contra Houston antes de terminar el juego del jueves.'),
    T('football', 'champions', 'madridista_en_serie', 'Real Madrid ganará en casa del Arsenal el ' + day(-9), 3, 10, 10, 'Mi sorpresa del miércoles es una victoria del Real Madrid en Londres frente al Arsenal. Necesito que el visitante gane.'),
    T('football', 'premier', 'cityzen_10', 'Liverpool marcará ante Leeds el ' + day(-6), 10, 2, 7, 'Espero al menos un gol de Liverpool frente a Leeds el sábado.'),
    T('nfl', 'nfl', 'buffalo_mafia', 'Buffalo ganará en New England el ' + day(-12), 10, 2, 15),
    T('nfl', 'nfl', 'fly_eagles', 'Pittsburgh ganará a Houston el ' + day(-12), 4, 6, 14),
    T('nfl', 'nfl', 'sf_49ers', 'George Kittle recibirá un pase de touchdown ante Chargers el ' + day(-1), 9, 2, 2),
    T('nfl', 'nfl', 'kingdom_chiefs', 'Los Chiefs ganarán el Super Bowl esta temporada', 4, 2, 3),
    T('football', 'Fútbol', 'eduardcarrera00', 'Suárez está más cerca de Cristiano que Cristiano de Messi', 1, 1, 3),
    T('football', 'laliga', 'colchonero_sur', 'Joselu marcará de cabeza el ' + day(4), 3, 2, 1)
  ];
  F.takes = takes;
  F.tables.cam_football_teams = [
    { id: '359', name: 'Arsenal', short_name: 'Arsenal', abbreviation: 'ARS', logo: '' },
    { id: '86', name: 'Real Madrid', short_name: 'Real Madrid', abbreviation: 'RMA', logo: '' },
    { id: '364', name: 'Liverpool', short_name: 'Liverpool', abbreviation: 'LIV', logo: '' },
    { id: '357', name: 'Leeds United', short_name: 'Leeds', abbreviation: 'LEE', logo: '' },
    { id: '367', name: 'Tottenham Hotspur', short_name: 'Spurs', abbreviation: 'TOT', logo: '' }
  ];
  F.rpc.ae_public_take_feed = () => ({ data: takes, error: null });
  const seal = (i, outcome, score) => ({ take_id: takes[i].id, outcome, score, decided_at: new Date().toISOString(), yes_votes: 0, no_votes: 0, my_verdict: null });
  F.rpc.ae_public_take_verdicts = () => ({ data: [seal(2, 'hit', 'Arsenal 2–4 Real Madrid'), seal(3, 'miss', 'Liverpool 0–0 Leeds'), seal(4, 'miss', 'Patriots 26–24 Bills'), seal(5, 'hit', 'Steelers 13–10 Texans')], error: null });
  const counts = { [takes[0].id]: 3, [takes[1].id]: 2, [takes[2].id]: 2, [takes[9].id]: 1 };
  F.rpc.ae_public_take_reply_counts = a => ({ data: (a.p_take_ids || []).map(id => ({ take_id: id, reply_count: counts[id] || 0 })), error: null });
  const talk0 = [
    { id: 'd1', parent_id: null, author_id: 'u-fly_eagles', author: 'fly_eagles', body: 'Viejo comentario.', created_at: new Date(Date.now() - 864e5).toISOString() },
    { id: 'd2', parent_id: null, author_id: 'u-greenbay_12', author: 'greenbay_12', body: 'Tottenham llega sin centrales: el segundo gol cae seguro.', created_at: new Date().toISOString() }];
  F.rpc.ae_take_comment_thread = a => a.p_take_id === takes[0].id ? ({ data: talk0, error: null }) : ({ data: a.p_take_id === takes[2].id ? [
    { id: 'c1', parent_id: null, author_id: 'u-reddevil_77', author: 'reddevil_77', body: 'El Take no depende de que marque Mbappé.', created_at: new Date().toISOString() },
    { id: 'c2', parent_id: null, author_id: 'u-tribuna_azteca', author: 'tribuna_azteca', body: 'No lo veía, el Arsenal no pierde en casa.', created_at: new Date().toISOString() }] : [], error: null });
  F.rpc.ae_take_comment_sides = a => a.p_take_id === takes[0].id ? ({ data: [{ user_id: 'u-greenbay_12', value: -1 }], error: null }) : ({ data: a.p_take_id === takes[2].id ? [{ user_id: 'u-reddevil_77', value: 1 }, { user_id: 'u-tribuna_azteca', value: -1 }] : [], error: null });
  F.rpc.ae_take_reply_vote_totals = () => ({ data: [], error: null });
  F.rpc.ae_sport_take_historic = () => ({ data: [], error: null });
  F.rpc.ae_set_take_verdict = () => ({ data: null, error: null });
  F.user = { id: 'u-me', email: 'yo@example.com', user_metadata: { username: 'yo' } };
})();
"""

failures = []
def check(cond, msg):
    if not cond:
        failures.append(msg)
        print('  ✗', msg)

ROW = """kind => { const box = document.querySelector('#camTakesPage .cam-tkl-row.is-' + kind); if (!box) return null; const track = box.querySelector('.cam-tkl-track');
  return { title: box.querySelector('h2').textContent, sub: box.querySelector('.cam-tkl-banner-sub').textContent, slides: track.scrollWidth > track.clientWidth + 1,
    items: [...box.querySelectorAll('.cam-tkl-card')].map(c => ({ stamp: c.querySelector('.cam-tkl-stamp').textContent,
      teams: [...c.querySelectorAll('.cam-tkv-team')].map(n => n.textContent), crests: [...c.querySelectorAll('.cam-tkv-crest-abbr')].map(n => n.textContent),
      score: c.querySelector('.cam-tkv-score')?.textContent || null, title: c.querySelector('.cam-tkl-title').textContent,
      dots: c.querySelectorAll('.cam-tkv-dots > span').length, on: c.querySelectorAll('.cam-tkv-dots > span.is-on').length,
      votes: c.querySelector('.cam-tkl-votes-text').textContent, cta: c.querySelector('.cam-tkl-cta').textContent })) }; }"""
SHELF = """() => { const box = document.querySelector('#camTakesPage .cam-tkv-shelf'); if (!box) return null;
  const books = [...box.querySelectorAll('.cam-tkv-book')];
  return { books: books.map(b => [b.querySelector('.cam-tkv-book-name').textContent, [...b.classList].filter(c => /^is-(hit|miss|play|wait)$/.test(c))[0].slice(3)]),
    keys: [...box.querySelectorAll('.cam-tkv-key')].map(k => k.textContent.trim() + (k.getAttribute('aria-pressed') === 'true' ? ' *' : '')),
    lying: books.filter(b => b.offsetWidth > b.offsetHeight).length, out: books.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.querySelector('.cam-tkv-book-name').textContent),
    read: box.querySelector('.cam-tkv-shelf-title')?.textContent, state: box.querySelector('.cam-tkv-shelf-state')?.textContent, by: box.querySelector('.cam-tkv-shelf-read .cam-tkv-by')?.textContent,
    tight: books.filter(b => { const n = b.querySelector('.cam-tkv-book-name').getBoundingClientRect(), r = b.getBoundingClientRect(); return n.top < r.top + 14 && n.height > n.width || n.left < r.left || n.right > r.right; }).map(b => b.textContent) }; }"""
TALK = """() => { const c = document.querySelector('#camTakesPage .cam-tkv-talks'); return c && { band: [...c.querySelectorAll('.cam-tk-band > span')].map(n => n.textContent), take: c.querySelector('.cam-tkv-talk-take').textContent,
  quote: c.querySelector('.cam-tkv-talk-quote')?.textContent, who: c.querySelector('.cam-tkv-talk-who')?.textContent, pos: c.querySelector('.cam-tkv-pager-mini').textContent, cta: c.querySelector('.cam-tkv-cta').textContent }; }"""
FLAT = """() => [...document.querySelectorAll('#camTakesPage *')].filter(n => n.getClientRects().length && !n.closest('.is-under')).flatMap(n => { const s = getComputedStyle(n), r = n.getBoundingClientRect(), out = [];
  if (s.boxShadow !== 'none') out.push('sombra ' + n.className);
  if (n.matches('button, input, textarea') && !n.closest('.cam-tkv-search') && r.height < 43.5 && !n.matches('.cam-tk-card-title, .cam-tkv-title, .cam-tkv-talk-take, .cam-tkl-title')) out.push('bajo ' + n.className + ' ' + r.height);
  if (/Cinzel|Baskerville/.test(s.fontFamily) && [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim())) out.push('letra ' + n.className);
  return out; }).slice(0, 5)"""


def open_takes(page):
    page.wait_for_timeout(500)
    page.click('body > nav.cam-mobile-bottom-nav > button[data-category="Takes"]')
    page.wait_for_function("!document.documentElement.classList.contains('cam-booting')", timeout=8000)
    page.wait_for_timeout(300)


def phone(dark):
    tag = 'noche' if dark else 'dia'
    with fp.full_page(fake_js=FAKE, dark=dark, width=390, height=844) as page:
        open_takes(page)
        order = page.evaluate("[...document.querySelectorAll('#camTakesPage > *')].map(n => n.matches('.cam-tkl-row') ? n.className : n.className.split(' ')[0])")
        check(order == ['cam-tk-head', 'cam-tk-deck', 'cam-gt-entry', 'cam-tkl-row is-hit', 'cam-tkl-row is-miss', 'cam-tk-waiting', 'cam-tkv-entry', 'cam-tkv-talks'], f'orden de la página ({order})')
        flat = page.evaluate(FLAT)
        check(not flat, f'plano, con las letras de la casa y botones de 44 px ({flat})')

        # Laureles y Columnas caídas: dos filas de tarjetas (23 dic 2026, Eduard las quiso como antes).
        lau = page.evaluate(ROW, 'hit')
        print(f'[390 {tag}] laureles:', lau)
        check(lau['title'] == 'Laureles' and lau['sub'] == 'Casi nadie lo firmó, y pasó' and lau['slides'], f'Laureles se desliza ({lau})')
        one, two = lau['items'][0], lau['items'][1]
        check(one['stamp'] == 'Se cumplió' and one['crests'] == ['ARS', 'RMA'] and one['score'] == '2–4' and one['title'] == 'Real Madrid ganará en casa del Arsenal', f'laurel: sello, equipos, marcador y título sin la fecha ({one})')
        check(one['dots'] == 13 and one['on'] == 3 and one['votes'] == 'Solo 3 de 13 lo firmaron' and one['cta'] == 'Leer y comentar ›', f'laurel: votos en puntos y comentarios ({one})')
        check(two['crests'] == ['PIT', 'HOU'] and two['cta'] == '¿Lo viste venir? Comenta ›', f'laurel NFL con los equipos de NFL_TEAMS ({two})')
        miss = page.evaluate(ROW, 'miss')
        check(miss['title'] == 'Columnas caídas' and miss['sub'] == 'Casi todos lo firmaron, y no pasó' and miss['items'][0]['stamp'] == 'No se cumplió' and miss['items'][0]['score'] == '0–0' and miss['items'][0]['crests'] == ['LIV', 'LEE'] and miss['items'][0]['votes'] == '10 de 12 lo firmaron', f'columnas caídas ({miss})')
        check('Ya se decidieron' not in page.inner_text('#camTakesPage'), 'sin el boleto «Ya se decidieron»')
        page.evaluate("document.querySelector('#camTakesPage .cam-tkl-row.is-hit .cam-tkl-track').scrollTo({ left: 200, behavior: 'instant' })")
        page.wait_for_timeout(250)
        before = page.evaluate("document.querySelector('#camTakesPage .cam-tkl-row.is-hit .cam-tkl-track').scrollLeft")
        page.evaluate("window.camTakesOraculo.reload()")
        page.wait_for_timeout(400)
        check(before > 0 and abs(page.evaluate("document.querySelector('#camTakesPage .cam-tkl-row.is-hit .cam-tkl-track').scrollLeft") - before) < 2, 'la fila sigue donde estaba al repintar')
        page.evaluate("document.querySelector('#camTakesPage .cam-tkl-row.is-hit .cam-tkl-track').scrollTo({ left: 0, behavior: 'instant' })")
        page.wait_for_timeout(100)

        # El estante.
        shelf = page.evaluate(SHELF)
        print(f'[390 {tag}] estante:', shelf)
        check(sorted(shelf['books']) == sorted([['Real Madrid', 'hit'], ['Pittsburgh', 'hit'], ['Liverpool', 'miss'], ['Buffalo', 'miss'], ['George Kittle', 'wait'], ['Liverpool', 'play'], ['Philadelphia', 'play'], ['Joselu', 'play'], ['Chiefs', 'play']]), f'un libro por Take, con su protagonista ({shelf["books"]})')
        check([b[1] for b in shelf['books'][:4]] == ['hit', 'hit', 'miss', 'miss'] and shelf['lying'] == 2, f'lo cumplido de pie y lo que no, tumbado ({shelf["books"]}, {shelf["lying"]})')
        check(shelf['keys'] == ['2 se cumplieron', '2 no', '4 en juego', '1 sin veredicto'], f'las etiquetas cuentan ({shelf["keys"]})')
        check(not shelf['tight'], f'los nombres caben en el lomo ({shelf["tight"]})')
        check(len(shelf['out']) == 1 and shelf['read'] and shelf['state'].startswith('En juego hasta el'), f'sale abierto uno en juego ({shelf["out"]}, {shelf["state"]})')
        page.click('#camTakesPage .cam-tkv-book.is-miss:has-text("Buffalo")')
        page.wait_for_timeout(250)
        shelf = page.evaluate(SHELF)
        check(shelf['out'] == ['Buffalo'] and shelf['read'] == 'Buffalo ganará en New England' and shelf['state'] == 'No se cumplió · 10 de 12 lo firmaron' and shelf['by'] == '@buffalo_mafia · NFL · terminó 26–24', f'tocar un libro lo lee ({shelf["read"]} / {shelf["state"]} / {shelf["by"]})')
        page.click('#camTakesPage .cam-tkv-key.is-hit')
        page.wait_for_timeout(200)
        shelf = page.evaluate(SHELF)
        check([b[1] for b in shelf['books']] == ['hit', 'hit'] and shelf['keys'][0] == '2 se cumplieron *' and page.evaluate("document.activeElement?.className").startswith('cam-tkv-key'), f'la etiqueta filtra ({shelf["books"]}, {shelf["keys"]})')
        page.click('#camTakesPage .cam-tkv-key.is-hit')
        page.wait_for_timeout(200)
        check(len(page.evaluate(SHELF)['books']) == 9, 'tocarla otra vez los enseña todos')

        # Se está debatiendo: uno a la vez, con el último comentario y con quién iba.
        talk = page.evaluate(TALK)
        print(f'[390 {tag}] debate:', talk)
        check(talk['band'] == ['Premier', '3 comentarios'] and talk['take'] == 'Liverpool marcará al menos dos goles a Tottenham' and talk['pos'] == '1 de 3' and talk['cta'] == 'Responder ›', f'debate: liga, comentarios y Take ({talk})')
        check(talk['quote'] == '«Tottenham llega sin centrales: el segundo gol cae seguro.»' and talk['who'] == '@greenbay_12 votó «Burrada»', f'debate: el último comentario y con quién iba ({talk})')
        page.click('#camTakesPage .cam-tkv-arrow.is-back')
        page.wait_for_timeout(150)
        check(page.evaluate(TALK)['pos'] == '3 de 3' and page.evaluate("document.activeElement?.classList.contains('is-back')"), 'las flechas dan la vuelta')
        check(not page.query_selector('#camTakesPage .cam-tkv-more'), 'el público no ve «⋯»')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'desbordamiento {tag}')
        if SHOTS: page.screenshot(path=str(SHOTS / f'vitrina-390-{tag}.png'), full_page=True)

        # La Hemeroteca.
        page.click('#camTakesPage .cam-tkl-row.is-hit .cam-tkl-all')
        page.wait_for_timeout(400)
        titles = "ns => ns.map(n => n.textContent)"
        hem = page.evaluate("""() => ({ view: window.camTakesOraculo._state.view, title: document.querySelector('#camTakesTitle')?.textContent, temple: !!document.querySelector('#camTakesPage .cam-tkv-temple'),
          items: [...document.querySelectorAll('#camTakesPage .cam-tkv-item')].map(n => n.className), blocks: [...document.querySelectorAll('#camTakesPage > *')].map(n => n.className),
          laurel: document.querySelector('#camTakesPage .cam-tkv-laurel .cam-tkv-title')?.textContent })""")
        print(f'[390 {tag}] hemeroteca:', hem)
        check(hem['view'] == 'hemeroteca' and hem['title'] == 'La Hemeroteca' and not hem['temple'], 'Ver todos abre la Hemeroteca, sin templo')
        check(hem['blocks'] == ['cam-tkv-hem', 'cam-tkv-filters', 'cam-tkv-results', 'cam-tkv-salon'], f'el estante, los filtros, la lista y el Salón ({hem["blocks"]})')
        check(page.evaluate(SHELF)['keys'][0].endswith('*') and hem['items'] and all('is-hit' in c for c in hem['items']), f'viene filtrada por «se cumplieron» ({hem})')
        check(hem['laurel'] == 'Real Madrid ganará en casa del Arsenal', f'Salón: laurel del mes ({hem["laurel"]})')
        flat = page.evaluate(FLAT)
        check(not flat, f'Hemeroteca plana y con botones de 44 px ({flat})')
        page.click('#camTakesPage .cam-tkv-key.is-hit')
        page.wait_for_timeout(200)
        check(page.inner_text('#camTkvCount') == '10 Takes' and page.is_visible('#camTakesPage .cam-tkv-pager'), f'sin filtro, los diez y por páginas ({page.inner_text("#camTkvCount")})')
        page.click('#camTakesPage .cam-tkv-pager .cam-tk-link:last-child')
        page.wait_for_timeout(200)
        check(len(page.query_selector_all('#camTakesPage .cam-tkv-item')) == 2, 'la segunda página')
        page.click('#camTakesPage .cam-tkv-results .cam-tk-tabs [data-key="com"]')
        page.wait_for_timeout(300)
        found = page.eval_on_selector_all('#camTakesPage .cam-tkv-item-title', titles)
        check(found[0] == 'Liverpool marcará al menos dos goles a Tottenham' and len(found) == 8, f'más comentados primero ({found})')
        page.fill('#camTkvSearch', 'buffalo')
        page.wait_for_timeout(250)
        found = page.eval_on_selector_all('#camTakesPage .cam-tkv-item-title', titles)
        check(found == ['Buffalo ganará en New England'] and [b[0] for b in page.evaluate(SHELF)['books']] == ['Buffalo'], f'el buscador filtra la lista y el estante ({found})')
        check(page.evaluate("document.activeElement && document.activeElement.id === 'camTkvSearch'"), 'el cursor sigue en el buscador')
        page.fill('#camTkvSearch', 'nada de nada')
        page.wait_for_timeout(250)
        check('Nada con esos filtros.' in page.inner_text('#camTakesPage .cam-tkv-results') and not page.evaluate(SHELF)['books'], 'sin resultados, lo dice')
        page.click('#camTakesPage .cam-tkv-empty .cam-tk-link')
        page.wait_for_timeout(200)
        page.click('#camTakesPage .cam-tkv-type:has-text("Jugador")')
        page.wait_for_timeout(200)
        found = page.eval_on_selector_all('#camTakesPage .cam-tkv-item-title', titles)
        check(found == ['George Kittle recibirá un pase de touchdown ante Chargers'], f'tipo Jugador ({found})')
        page.click('#camTakesPage .cam-tkv-type:has-text("Temporada")')
        page.wait_for_timeout(200)
        found = page.eval_on_selector_all('#camTakesPage .cam-tkv-item-title', titles)
        check(found == ['Los Chiefs ganarán el Super Bowl esta temporada'], f'tipo Temporada ({found})')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'desbordamiento Hemeroteca {tag}')
        if SHOTS: page.screenshot(path=str(SHOTS / f'hemeroteca-390-{tag}.png'), full_page=True)
        page.go_back()
        page.wait_for_timeout(500)
        check(page.evaluate("window.camTakesOraculo._state.view") == 'takes' and page.is_visible('#camTakesPage .cam-tkl-row.is-hit'), 'Atrás vuelve a Takes')

        page.click('#camTakesPage .cam-tkl-row.is-hit .cam-tkl-cta')
        page.wait_for_timeout(700)
        seal = page.evaluate("""() => ({ seal: document.querySelector('#camTvSeal')?.innerText || '', paper: document.querySelector('#camTvVerdictTitle').textContent,
          sides: [...document.querySelectorAll('#aeTakeDiscussion .cam-tv-side')].map(n => n.textContent),
          votes: getComputedStyle(document.querySelector('#aeDiscussionVotes')).display })""")
        print(f'[390 {tag}] dentro:', seal)
        check('2–4' in seal['seal'].replace('\n', '') and 'Se cumplió' in seal['seal'] and seal['paper'] == 'Laurel · solo 3 de 13 lo firmaron', f'dentro del Take: marcador sellado ({seal})')
        check(seal['sides'] == ['lo firmó', 'votó «Burrada»'], f'comentarios con quién iban ({seal["sides"]})')
        check(seal['votes'] == 'none', 'Take sellado: ya no se vota')
        if SHOTS: page.screenshot(path=str(SHOTS / f'take-sellado-390-{tag}.png'))
        check(not page.errors, f'errores de página {tag}: {page.errors[:3]}')


def admin():
    with fp.full_page(fake_js=FAKE, dark=True, width=390, height=844) as page:
        open_takes(page)
        page.evaluate("() => { currentAdmin = {id: 'u-me'}; window.camTakesOraculo.reload(); }")
        page.wait_for_timeout(500)
        more = '#camTakesPage .cam-tkl-row.is-hit .cam-tkv-more'
        check(page.locator(more).first.is_visible(), 'admin: «⋯» en las tarjetas')
        page.locator(more).first.click()
        page.wait_for_timeout(150)
        items = page.eval_on_selector_all('#camTakesPage .cam-tkv-menu:not([hidden]) .cam-tkv-menu-item', 'ns => ns.map(n => n.textContent)')
        check(items == ['Quitar sello', 'Hacer Take histórico', 'Ocultar Take'], f'admin: menú ({items})')
        if SHOTS: page.locator('#camTakesPage .cam-tkl-row.is-hit').screenshot(path=str(SHOTS / 'vitrina-390-admin.png'))
        page.once('dialog', lambda d: d.accept())
        page.click('#camTakesPage .cam-tkv-menu:not([hidden]) .cam-tkv-menu-item:has-text("Quitar sello")')
        page.wait_for_timeout(300)
        calls = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_set_take_verdict').map(c => c.args)")
        check(calls and calls[-1]['p_outcome'] is None, f'Quitar sello llama a ae_set_take_verdict ({calls})')
        check(not page.errors, f'errores admin: {page.errors[:3]}')


def desktop():
    with fp.full_page(fake_js=FAKE, dark=True, width=1366, height=900, scale=1) as page:
        page.wait_for_timeout(500)
        page.click('body > header nav.ae-sport-nav > button[data-category="Takes"]')
        page.wait_for_function("!document.documentElement.classList.contains('cam-booting')", timeout=8000)
        page.wait_for_timeout(300)
        check(page.is_visible('#camTakesPage .cam-tkl-row.is-hit') and page.is_visible('#camTakesPage .cam-tkv-shelf'), 'ordenador: Laureles y el estante')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, 'ordenador: desbordamiento')
        if SHOTS: page.screenshot(path=str(SHOTS / 'vitrina-1366-noche.png'), full_page=True)
        page.click('#camTakesPage .cam-tkv-entry .cam-tk-link')
        page.wait_for_timeout(400)
        check(page.is_visible('#camTakesPage .cam-tkv-hem .cam-tkv-shelf'), 'ordenador: Hemeroteca')
        if SHOTS: page.screenshot(path=str(SHOTS / 'hemeroteca-1366-noche.png'), full_page=True)
        check(not page.errors, f'errores ordenador: {page.errors[:3]}')


def spines():
    """De quién habla cada Take: el nombre del lomo."""
    with fp.full_page(fake_js=FAKE, dark=True, width=390, height=844) as page:
        cases = {'Un portero mexicano de 23 años o menos será campeón como titular en Liga MX antes de 2030': 'Portero mexicano',
                 'Antes de acabar la temporada 2028, un equipo ganará el Super Bowl con su suplente de septiembre': 'Equipo',
                 'El Manchester United estará a una victoria del líder': 'Manchester United', 'Gilberto Mora balón de oro 2030': 'Gilberto Mora',
                 'Mike Danna se quedará en la rotación de Buffalo en 2027': 'Mike Danna', 'Campeón NFL': 'Campeón NFL', 'Messi va a ganar otro Mundial': 'Messi',
                 'Los Chiefs no ganarán ni un partido más': 'Chiefs', 'La próxima franquicia que estrene su palmarés de Super Bowl será Detroit': 'Próxima franquicia',
                 'Rulli le ganará el puesto a Donnarumma hasta mayo de 2027': 'Rulli', 'Haaland llegara al Barca la temporada (27/28)': 'Haaland', 'Mbappé no se la dará a nadie': 'Mbappé',
                 'Los 49ers remontan en el último cuarto': '49ers', 'A quarterback from the 2024 draft will win MVP before the 2028 season is over': 'Quarterback',
                 'An offensive lineman will get a first-place vote for NFL MVP before 2031': 'Offensive lineman', 'The Chiefs will win the Super Bowl this season': 'Chiefs',
                 "Arbeloa's Fulham will finish the season with four at the back": "Arbeloa's Fulham"}
        got = page.evaluate("cases => cases.map(title => window.camTakesVitrina._test.spineName({ title, sport: title.includes('49ers') ? 'nfl' : 'otros' }))", list(cases))
        check(got == list(cases.values()), f'nombres de los lomos ({got})')


def english():
    """En inglés, los títulos de las tarjetas salen traducidos y sin la fecha, los haya traducido la web o la base."""
    with fp.full_page(fake_js=FAKE, admin_view=False, dark=True, width=390, height=844, lang='en') as page:
        cases = {'Carolina vencerá a Pittsburgh el 27 de diciembre': 'Carolina will beat Pittsburgh', 'Carolina derrotará a Cincinnati el 20 de diciembre': 'Carolina will beat Cincinnati',
                 'Liverpool marcará ante Leeds el 12 de diciembre': 'Liverpool will score against Leeds', 'Aston Villa ganará en Stamford Bridge el 21 de diciembre': 'Aston Villa will win at Stamford Bridge',
                 'Hull will score at Bournemouth on December 5': 'Hull will score at Bournemouth', 'The 49ers come back in the fourth quarter': 'The 49ers come back in the fourth quarter',
                 'Un titular que nadie ha traducido todavía': 'Un titular que nadie ha traducido todavía'}
        got = page.evaluate("cases => cases.map(title => window.camTakesVitrina.shortTitle({ title }))", list(cases))
        check(got == list(cases.values()), f'títulos cortos en inglés ({got})')
        page.evaluate("filterByCategory('Takes')"); page.wait_for_timeout(1500)
        rows = page.evaluate("[...document.querySelectorAll('#camTakesPage .cam-tkl-title')].map(b => b.innerText.trim())")
        check(rows and not [r for r in rows if ' el ' in r or 'rá ' in r or ' on ' in r], f'filas en inglés ({rows})')
        if SHOTS: page.screenshot(path=str(SHOTS / 'takes-en-390.png'), full_page=True)
        check(not page.errors, f'errores en inglés: {page.errors[:3]}')
    # Un Take traducido por la base (title en inglés, title_es en español) tiene su libro igual que en español.
    more = "takes.push({...T('nfl', 'nfl', 'flock_baltimore', 'Lamar Jackson will throw 40 touchdown passes in a season before 2030', 1, 1, 2, 'x'), title_es: 'Lamar Jackson lanzará 40 pases de touchdown en una temporada antes de 2030'});\n  F.takes = takes;"
    with fp.full_page(fake_js=FAKE.replace('F.takes = takes;', more, 1), admin_view=False, dark=True, width=390, height=844, lang='en') as page:
        page.evaluate("filterByCategory('Takes')"); page.wait_for_timeout(1500)
        book = page.evaluate("[...document.querySelectorAll('#camTakesPage .cam-tkv-shelf [data-take]')].map(b => b.innerText.trim()).filter(x => /Lamar/.test(x))")
        check(book == ['Lamar Jackson'], f'el Take traducido está en el estante ({book})')
        check(page.evaluate("window.camTakesVitrina._test.kindOf({ title: 'Buffalo will win', title_es: 'Buffalo ganará en New England', sport: 'nfl' }, true)") == 'quien', 'el tipo de Take se lee del español')


def running():
    """Un Take que solo dice desde cuándo cuenta sigue «En juego» en el estante y en la lista: no pasa a debate."""
    more = "takes.push(T('football', 'premier', 'gunner_norte', 'Tzolis se ganará diez titularidades con el Arsenal hasta mayo', 10, 2, 1, 'Va a empezar al menos diez partidos entre el 1 de enero y el final de la liga.'));\n  F.takes = takes;"
    with fp.full_page(fake_js=FAKE.replace('F.takes = takes;', more, 1), dark=True, width=390, height=844) as page:
        open_takes(page)
        book = page.evaluate("[...document.querySelectorAll('#camTakesPage .cam-tkv-shelf [data-take]')].map(b => b.getAttribute('aria-label')).filter(x => /Tzolis/.test(x || ''))")
        check(book == ['En juego: Tzolis se ganará diez titularidades con el Arsenal hasta mayo'], f'en el estante, en juego ({book})')
        page.evaluate("window.camTakesOraculo.openHemeroteca()"); page.fill('#camTkvSearch', 'Tzolis'); page.wait_for_timeout(700)
        item = page.evaluate("[...document.querySelectorAll('#camTakesPage .cam-tkv-item')].filter(b => /Tzolis/.test(b.textContent)).map(b => [b.className, b.textContent.includes('hasta el')])")
        check(item and 'is-play' in item[0][0], f'en la lista, en juego ({item})')
        check(not page.errors, f'errores: {page.errors[:3]}')


phone(True)
phone(False)
spines()
running()
english()
admin()
desktop()
print('OK' if not failures else f'{len(failures)} fallos')
sys.exit(1 if failures else 0)
