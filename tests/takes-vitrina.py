"""Takes más visuales y «La Hemeroteca» (21 dic 2026, assets/cam-takes-vitrina.js).

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red, así que los
escudos no cargan y queda la abreviatura del equipo). Comprueba, a 390 px (noche y día) y 1366 px:
  · filas Se está debatiendo, Laureles y Columnas caídas con tarjetas de partido: sello,
    abreviaturas de los equipos (catálogos de la quiniela), marcador, título sin la fecha,
    votos en puntos (llenos = le creyeron) y «Leer y comentar ›» / «Sé el primero…»;
  · admins: «⋯» abre Quitar sello / Hacer Take histórico / Ocultar; Quitar sello llama a
    ae_set_take_verdict con p_outcome null;
  · «Ver todos ›» de Laureles abre la Hemeroteca filtrada; Atrás vuelve a Takes;
  · Hemeroteca: cuatro cifras que filtran, buscador, tipo de Take, Salón con el laurel del mes;
  · dentro del Take sellado: marcador arriba y «iba con …» en cada comentario
    (ae_take_comment_sides); el bloque «¿Qué opinas?» se oculta;
  · sin errores ni desbordamiento horizontal.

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

CARD = """sel => { const c = document.querySelector(sel); if (!c) return null; return {
  stamp: c.querySelector('.cam-tkv-stamp')?.textContent,
  crests: [...c.querySelectorAll('.cam-tkv-crest-abbr')].map(n => n.textContent),
  score: c.querySelector('.cam-tkv-score')?.textContent || null,
  title: c.querySelector('.cam-tkv-title')?.textContent,
  dots: c.querySelectorAll('.cam-tkv-dots > span').length, on: c.querySelectorAll('.cam-tkv-dots > span.is-on').length,
  votes: c.querySelector('.cam-tkv-votes-text')?.textContent, cta: c.querySelector('.cam-tkv-cta')?.textContent,
  radius: getComputedStyle(c.querySelector('.cam-tkv-crest')).borderRadius } }"""


def open_takes(page):
    page.wait_for_timeout(500)
    page.click('body > nav.cam-mobile-bottom-nav > button[data-category="Takes"]')
    page.wait_for_function("!document.documentElement.classList.contains('cam-booting')", timeout=8000)
    page.wait_for_timeout(300)


def phone(dark):
    tag = 'noche' if dark else 'dia'
    with fp.full_page(fake_js=FAKE, dark=dark, width=390, height=844) as page:
        open_takes(page)
        text = page.inner_text('#camTakesPage')
        for want in ['Se está debatiendo', 'Laureles', 'Columnas caídas', 'Abrir la Hemeroteca ›']:
            check(want in text, f'falta «{want}» ({tag})')
        lau = page.evaluate(CARD, '#camTakesPage .cam-tkv-row.is-hit .cam-tkv-card')
        print(f'[390 {tag}] laurel:', lau)
        check(lau and lau['stamp'] == 'Se cumplió' and lau['crests'] == ['ARS', 'RMA'] and lau['score'] == '2–4', f'laurel con sello, escudos y marcador ({lau})')
        check(lau and lau['title'] == 'Real Madrid ganará en casa del Arsenal', f'el título va sin la fecha ({lau and lau["title"]})')
        check(lau and lau['dots'] == 13 and lau['on'] == 3 and lau['votes'] == 'Solo 3 de 13 le creyeron', f'votos en puntos ({lau})')
        check(lau and lau['cta'] == 'Leer y comentar ›' and lau['radius'] == '50%', f'«Leer y comentar ›» y escudo redondo ({lau})')
        nfl = page.evaluate(CARD, '#camTakesPage .cam-tkv-row.is-hit .cam-tkv-slot:nth-child(2) .cam-tkv-card')
        check(nfl and nfl['crests'] == ['PIT', 'HOU'] and nfl['cta'] == '¿Lo viste venir? Comenta ›', f'laurel NFL con escudos de NFL_TEAMS ({nfl})')
        miss = page.evaluate(CARD, '#camTakesPage .cam-tkv-row.is-miss .cam-tkv-card')
        check(miss and miss['stamp'] == 'No se cumplió' and miss['score'] == '0–0' and miss['crests'] == ['LIV', 'LEE'], f'columna caída ({miss})')
        deb = page.evaluate(CARD, '#camTakesPage .cam-tkv-row.is-open .cam-tkv-card')
        # 21 dic 2026: «Se está debatiendo» enseña lo último que se dijo, quién y con quién iba.
        talk = page.evaluate("(() => { const c = document.querySelector('#camTakesPage .cam-tkv-row.is-open .cam-tkv-card'); return c && { crests: [...c.querySelectorAll('.cam-tkv-crest-abbr')].map(n => n.textContent), take: c.querySelector('.cam-tkv-talk-take')?.textContent, quote: c.querySelector('.cam-tkv-talk-quote')?.textContent, who: c.querySelector('.cam-tkv-talk-who')?.innerText.replace(/\\s+/g, ' '), cta: c.querySelector('.cam-tkv-cta')?.textContent }; })()")
        print(f'[390 {tag}] debate:', talk)
        check(talk and talk['crests'] == ['LIV', 'TOT'] and talk['take'] == 'Liverpool marcará al menos dos goles a Tottenham', f'debate: el partido y el Take arriba ({talk})')
        check(talk and talk['quote'] == '«Tottenham llega sin centrales: el segundo gol cae seguro.»' and '@greenbay_12' in talk['who'] and 'iba con No va a pasar' in talk['who'] and talk['cta'] == 'Responder ›', f'debate: el último comentario y con quién iba ({talk})')
        # 21 dic 2026 (12:23): «Se está debatiendo» va al final de Takes, y un Take sin equipos
        # enseña el deporte en un disco de 32 px (antes el icono ocupaba toda la tarjeta).
        order = page.evaluate("[...document.querySelectorAll('#camTakesPage > *')].filter(n => n.matches('.cam-tkv-row, .cam-tkv-entry, .cam-tk-waiting')).map(n => n.className)")
        print(f'[390 {tag}] orden:', order)
        check(order and 'is-open' in order[-1] and any('cam-tkv-entry' in c for c in order[:-1]), f'«Se está debatiendo» al final, después de La Hemeroteca ({order})')
        solo = page.evaluate("(() => { const i = document.querySelector('#camTakesPage .cam-tkv-row.is-open .cam-tkv-mini-icon'); if (!i) return null; const r = i.getBoundingClientRect(), c = i.closest('.cam-tkv-card').getBoundingClientRect(), t = i.closest('.cam-tkv-card').querySelector('.cam-tkv-talk-take').getBoundingClientRect(); return { w: r.width, h: r.height, card: c.height, take: t.width, radius: getComputedStyle(i).borderRadius }; })()")
        print(f'[390 {tag}] sin equipos:', solo)
        check(solo and solo['w'] == 32 and solo['h'] == 32 and solo['radius'] == '50%' and solo['take'] > 150 and solo['card'] < 320, f'icono pequeño y redondo junto al Take ({solo})')
        check('La mayoría acertó' in text and not page.query_selector('#camTakesPage .cam-tk-verdict'), 'el veredicto va dentro de La Hemeroteca')
        check(not page.query_selector('#camTakesPage .cam-tkv-more'), 'el público no ve «⋯»')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'desbordamiento {tag}')
        if SHOTS: page.screenshot(path=str(SHOTS / f'vitrina-390-{tag}.png'), full_page=True)

        page.click('#camTakesPage .cam-tkv-row.is-hit .cam-tkv-all')
        page.wait_for_timeout(400)
        hem = page.evaluate("""() => ({ view: window.camTakesOraculo._state.view, title: document.querySelector('#camTakesPage .cam-tkv-hero-title')?.textContent,
          pressed: document.querySelector('#camTakesPage .cam-tkv-stat[aria-pressed="true"]')?.className,
          items: [...document.querySelectorAll('#camTakesPage .cam-tkv-item')].map(n => n.className),
          laurel: document.querySelector('#camTakesPage .cam-tkv-laurel-title')?.textContent })""")
        print(f'[390 {tag}] hemeroteca:', hem)
        check(hem['view'] == 'hemeroteca' and hem['title'] == 'La Hemeroteca', 'Ver todos abre la Hemeroteca')
        check(hem['pressed'] and 'is-hit' in hem['pressed'] and hem['items'] and all('is-hit' in c for c in hem['items']), f'viene filtrada por «Se cumplieron» ({hem})')
        check(hem['laurel'] == 'Real Madrid ganará en casa del Arsenal', f'Salón: laurel del mes ({hem["laurel"]})')
        page.click('#camTakesPage .cam-tkv-stat.is-hit')
        page.wait_for_timeout(200)
        page.fill('#camTkvSearch', 'buffalo')
        page.wait_for_timeout(250)
        found = page.eval_on_selector_all('#camTakesPage .cam-tkv-item-title', 'ns => ns.map(n => n.textContent)')
        check(found == ['Buffalo ganará en New England'], f'el buscador filtra ({found})')
        check(page.evaluate("document.activeElement && document.activeElement.id === 'camTkvSearch'"), 'el cursor sigue en el buscador')
        page.fill('#camTkvSearch', '')
        page.wait_for_timeout(200)
        page.click('#camTakesPage .cam-tkv-type:has-text("Jugador")')
        page.wait_for_timeout(200)
        found = page.eval_on_selector_all('#camTakesPage .cam-tkv-item-title', 'ns => ns.map(n => n.textContent)')
        check(found == ['George Kittle recibirá un pase de touchdown ante Chargers'], f'tipo Jugador ({found})')
        page.click('#camTakesPage .cam-tkv-type:has-text("Temporada")')
        page.wait_for_timeout(200)
        found = page.eval_on_selector_all('#camTakesPage .cam-tkv-item-title', 'ns => ns.map(n => n.textContent)')
        check(found == ['Los Chiefs ganarán el Super Bowl esta temporada'], f'tipo Temporada ({found})')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'desbordamiento Hemeroteca {tag}')
        if SHOTS: page.screenshot(path=str(SHOTS / f'hemeroteca-390-{tag}.png'), full_page=True)
        page.go_back()
        page.wait_for_timeout(500)
        check(page.evaluate("window.camTakesOraculo._state.view") == 'takes' and page.is_visible('#camTakesPage .cam-tkv-row'), 'Atrás vuelve a Takes')

        page.click('#camTakesPage .cam-tkv-row.is-hit .cam-tkv-cta')
        page.wait_for_timeout(700)
        seal = page.evaluate("""() => ({ seal: document.querySelector('#camTvSeal')?.innerText || '',
          sides: [...document.querySelectorAll('#aeTakeDiscussion .cam-tv-side')].map(n => n.textContent),
          verdict: getComputedStyle(document.querySelector('#aeTakeDiscussion .cam-tv-verdict')).display })""")
        print(f'[390 {tag}] dentro:', seal)
        check('2–4' in seal['seal'] and 'Laurel' in seal['seal'], f'dentro del Take: marcador sellado ({seal["seal"]!r})')
        check(seal['sides'] == ['iba con Va a pasar', 'iba con No va a pasar'], f'comentarios con quién iban ({seal["sides"]})')
        check(seal['verdict'] == 'none', 'Take sellado: sin «¿Qué opinas?»')
        if SHOTS: page.screenshot(path=str(SHOTS / f'take-sellado-390-{tag}.png'))
        check(not page.errors, f'errores de página {tag}: {page.errors[:3]}')


def admin():
    with fp.full_page(fake_js=FAKE, dark=True, width=390, height=844) as page:
        open_takes(page)
        page.evaluate("() => { currentAdmin = {id: 'u-me'}; window.camTakesOraculo.reload(); }")
        page.wait_for_timeout(500)
        more = '#camTakesPage .cam-tkv-row.is-hit .cam-tkv-card .cam-tkv-more'
        check(page.is_visible(more), 'admin: «⋯» en las tarjetas')
        page.click(more)
        page.wait_for_timeout(150)
        items = page.eval_on_selector_all('#camTakesPage .cam-tkv-menu:not([hidden]) .cam-tkv-menu-item', 'ns => ns.map(n => n.textContent)')
        check(items == ['Quitar sello', 'Hacer Take histórico', 'Ocultar Take'], f'admin: menú ({items})')
        if SHOTS: page.locator('#camTakesPage .cam-tkv-row.is-hit').screenshot(path=str(SHOTS / 'vitrina-390-admin.png'))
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
        check(page.is_visible('#camTakesPage .cam-tkv-row.is-hit'), 'ordenador: filas visibles')
        check(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, 'ordenador: desbordamiento')
        page.click('#camTakesPage .cam-tkv-entry-go')
        page.wait_for_timeout(400)
        check(page.is_visible('#camTakesPage .cam-tkv-stats'), 'ordenador: Hemeroteca')
        if SHOTS: page.screenshot(path=str(SHOTS / 'hemeroteca-1366-noche.png'), full_page=True)
        check(not page.errors, f'errores ordenador: {page.errors[:3]}')


phone(True)
phone(False)
admin()
desktop()
print('OK' if not failures else f'{len(failures)} fallos')
sys.exit(1 if failures else 0)
