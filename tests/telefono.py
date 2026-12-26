"""La hora y el gesto de atrás del teléfono, el día en que abre la quiniela NFL y el Take compartido
(25 dic 2026, los cuatro arreglos del audit de experiencia que pidió Eduard).

  · Horas (cam-telefono.js): Hoy, las dos quinielas y sus días van en la zona de quien mira.
  · Atrás: cierra la ventana que esté encima y no mueve la página ni la sección. El borrador se guarda, el
    código de recuperación no se cierra, y el paso de una ventana ya cerrada con la × no se nota.
  · Quiniela NFL: con un partido en juego y ninguno por elegir hoy, abre en el siguiente día abierto.
  · Take compartido (?t=…): se abre solo sobre Takes; si los botones quedan bajo el texto, los trae la barra.

Uso: python3 -B tests/telefono.py [--shots DIR]
"""
import base64, datetime, importlib.util, json, pathlib, re, sys, uuid
from zoneinfo import ZoneInfo
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / f'{name}.png'))

BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
DATA = re.search(r'DATA = r"""(.*?)"""', (ROOT / 'tests/sin-cuenta.py').read_text(encoding='utf-8'), re.S).group(1)
AUTHOR, TAKE = '88f58f66-b74f-4aa2-8b92-23845678cec1', '70000000-0000-4000-8000-000000000001'
LONG = r""";(() => { const F = window.__fake, p = 'Buffalo tiene en sus manos una manera de hacer que los rivales se lo piensen antes de cargar con seis. ';
  F.list[0].body = Array(7).fill(p + p).join('\n\n'); F.rpc.ae_public_take_profile = () => ({data: F.list, error: null});
  F.rpc.ae_take_comment_thread = () => ({data: Array.from({length: 8}, (_, i) => ({id: 'e' + i, parent_id: null, author_id: '7e000000-0000-4000-8000-00000000000' + i, author: 'rayado_' + i,
    body: 'Con ese calendario no los gana cualquiera.', created_at: new Date().toISOString()})), error: null}); })();"""
STATE = """() => ({ open: [...document.querySelectorAll('dialog[open], #userAuthModal:not(.hidden), #articleModal:not(.hidden)')].map(d => d.id), cat: currentCategory, y: Math.round(scrollY), url: location.search,
  bar: document.getElementById('camTvQuick')?.hidden === false ? 'votar' : 'escribir', notice: document.getElementById('communityNotice')?.textContent || '' })"""
def go(page, name): page.locator(f'nav[aria-label^="Secciones principales"] button:has-text("{name}")').click(); page.wait_for_timeout(1300)
def back(page, times=1):
    for _ in range(times): page.evaluate('history.back()'); page.wait_for_timeout(600)
    return page.evaluate(STATE)
def state(page): return page.evaluate(STATE)
def same(got, where, **want):
    for key, value in want.items(): assert got[key] == value, f'{where}: {key} = {got[key]!r}, no {value!r} · {got}'

# ---------- Atrás ----------
with fp.full_page(BASE + DATA, dark=True, width=390, height=844, touch=True) as page:
    go(page, 'NFL'); go(page, 'Takes')
    write = lambda: (page.locator('[aria-label="Escribir mi Take"]:visible').first.click(), page.wait_for_timeout(500))
    write(); page.fill('#freeTakesForm [name=title]', 'Los Bills ganan el domingo')
    same(back(page), 'formulario', open=[], cat='Takes', notice='Tu borrador quedó guardado.')
    write(); assert page.input_value('#freeTakesForm [name=title]') == 'Los Bills ganan el domingo', 'el borrador se perdió'
    page.fill('#freeTakesForm [name=title]', ''); page.click('#aeTakeComposerClose'); page.wait_for_timeout(300)
    same(back(page), 'tras cerrar con la ×', open=[], cat='NFL')                  # un solo atrás, sin pasos muertos
    go(page, 'Takes'); page.locator('.cam-tk-card.is-top [aria-label^="Abrir Take"]').first.click(); page.wait_for_timeout(600)
    same(state(page), 'Take', open=['aeTakeDiscussion'])
    page.click('#aeDiscussionAuthor'); page.wait_for_timeout(1200); same(state(page), 'perfil', open=['aeProfileDialog'])
    same(back(page), 'perfil', open=[], cat='Takes')
    # La cuenta: se cierra; el código de recuperación, no.
    page.evaluate("openUserAuthModal()"); page.wait_for_timeout(300); same(back(page), 'cuenta', open=[], cat='Takes')
    page.evaluate("openUserAuthModal(); showAuthCode({username: 'ana', created: true, session: {}, recovery_code: 'AAAA-BBBB'}, false)"); page.wait_for_timeout(300)
    same(back(page, 2), 'código', open=['userAuthModal'], cat='Takes'); assert page.input_value('#authRecoveryOutput') == 'AAAA-BBBB'
    page.click('text=Ya lo guardé'); page.wait_for_timeout(300); same(back(page), 'preguntas', open=[], cat='Takes')
    # Una nota: te deja donde estabas, por atrás y por la ×. Con la cuenta encima, primero la cuenta.
    go(page, 'Inicio'); note = page.locator('article:visible button[aria-label^="Fútbol:"], article:visible button[aria-label^="NFL:"]').last
    note.scroll_into_view_if_needed(); page.wait_for_timeout(300); y = state(page)['y']; assert y > 300, y
    note.click(); page.wait_for_timeout(700); same(state(page), 'nota', open=['articleModal'])
    page.evaluate("openUserAuthModal()"); page.wait_for_timeout(300); same(back(page), 'nota y cuenta', open=['articleModal'], y=y)
    same(back(page), 'nota', open=[], cat='Todos', y=y)
    note.click(); page.wait_for_timeout(600); page.click('[aria-label="Cerrar publicación"]'); page.wait_for_timeout(300); same(state(page), 'nota con la ×', open=[], y=y)
    same(back(page), 'la nota cerrada no vuelve', open=[], cat='Takes')
    assert not page.errors, page.errors

# ---------- La quiniela NFL y las horas ----------
NOW = datetime.datetime.now(datetime.timezone.utc)
GAMES = r""";(() => { const F = window.__fake, H = 36e5, iso = h => new Date(Date.now() + h * H).toISOString();
  const g = (id, away, home, h, more) => ({id, season: F.tables.cam_nfl_games[0].season, week: 9, home_id: home, away_id: away, kickoff: iso(h), status: 'scheduled', picks_open: true, odds_locked_at: iso(-200),
    points_home: 2, points_away: 2, probability_home: .5, probability_away: .5, home_score: null, away_score: null, winner_id: null, ...more});
  F.tables.cam_nfl_games = [g('n1', 'LAR', 'SEA', -.02, {status: 'live', picks_open: false}), g('n2', 'CIN', 'IND', 24, {}), g('n3', 'WAS', 'MIN', 27.5, {})]; })();"""
def spoken(hours, zone):
    t = (NOW + datetime.timedelta(hours=hours)).astimezone(ZoneInfo(zone))
    return t, f'{t.hour % 12 or 12}:{t.minute:02d} ' + ('a.m.' if t.hour < 12 else 'p.m.')
def close(text, hours, zone):  # el reloj de la página va unos segundos (o un minuto) por delante
    return any(spoken(hours + m / 60, zone)[1] in text for m in (0, 1, 2))
for zone in ('America/Toronto', 'America/Mexico_City', 'Europe/Madrid', 'Pacific/Auckland'):
    with fp.full_page(BASE + DATA + GAMES, dark=True, width=390, height=844, touch=True, timezone=zone) as page:
        go(page, 'NFL'); page.wait_for_timeout(700)
        hoy = page.inner_text('#camNflSemana'); assert close(hoy, 24, zone) or close(hoy, 27.5, zone), f'{zone} hoy: {hoy[:200]}'
        assert re.search(r'Desde las? \d{1,2}:\d\d [ap]\.m\.', page.evaluate("document.querySelector('.cam-ns-live')?.textContent || ''")), zone
        page.evaluate("window.camSectionTabs.select('quiniela')"); page.wait_for_timeout(900)
        text = page.inner_text('#camNflSemana'); day = spoken(24, zone)[0]
        assert '¿Quién gana?' in text and 'Pronósticos cerrados' not in text, f'{zone}: abre en un partido cerrado: {text[:200]}'
        pressed = page.get_attribute('#camNflSemana nav [aria-pressed="true"], #camNflSemana nav [aria-current="true"]', 'aria-label')
        assert f', {day.day} de' in pressed, f'{zone}: {pressed} no es el día {day.day}'
        rest = text + page.inner_text('#camNflGames'); assert close(rest, 24, zone) or close(rest, 27.5, zone), f'{zone}: {rest[:300]}'
        shot(page, 'quiniela-' + zone.split('/')[1]); assert not page.errors, page.errors

# ---------- El Take compartido ----------
pack = lambda value: base64.urlsafe_b64encode(uuid.UUID(value).bytes).decode().rstrip('=')
for width, dark in ((390, True), (390, False), (320, True), (1366, True)):
    where = f'{width} {"noche" if dark else "día"}'
    with fp.full_page(BASE + DATA + LONG, dark=dark, width=width, height=844, touch=width < 761) as page:
        base = page.url.split('?')[0]
        for query in (f'?t={pack(AUTHOR)}.{pack(TAKE)}', f'?perfil={AUTHOR}&take={TAKE}'):   # el corto y los largos de antes
            page.goto(base + query, wait_until='load'); page.wait_for_selector('#aeTakeDiscussion[open]'); page.wait_for_timeout(1000)
            same(state(page), where, open=['aeTakeDiscussion'], cat='Takes', bar='votar')
        shot(page, f'take-{width}-{"noche" if dark else "dia"}')
        box = page.evaluate("() => [...document.querySelectorAll('#camTvQuick button')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.height), r.bottom <= innerHeight, r.right <= innerWidth, b.disabled]; })")
        assert box == [[50, True, True, False]] * 2, f'{where}: {box}'
        high = page.evaluate("document.querySelector('.cam-tv-composer').offsetHeight")
        page.evaluate("document.querySelector('.cam-tv-scroll').scrollTop = 1e5"); page.wait_for_timeout(200); same(state(page), where + ' abajo', bar='escribir')
        assert abs(page.evaluate("document.querySelector('.cam-tv-composer').offsetHeight") - high) <= 1, f'{where}: la barra cambia de alto'
        page.evaluate("document.querySelector('.cam-tv-scroll').scrollTop = 0"); page.wait_for_timeout(200)
        page.click('#camTvQuick [data-vote=up]'); page.wait_for_timeout(1000); same(state(page), where + ' votado', bar='escribir', open=['aeTakeDiscussion'])
        seen = page.evaluate("() => { const r = document.getElementById('aeDiscussionUp').getBoundingClientRect(); return [document.getElementById('aeDiscussionUp').getAttribute('aria-pressed'), r.top > 0 && r.bottom < innerHeight]; }")
        assert seen == ['true', True], f'{where}: no se ve cómo quedó {seen}'
        page.click('#aeDiscussionClose'); page.wait_for_timeout(400); same(state(page), where + ' cerrado', open=[], cat='Takes', url='?s=takes')
        page.goto(base + f'?t={pack(AUTHOR)}.{pack("70000000-0000-4000-8000-0000000000aa")}', wait_until='load'); page.wait_for_timeout(1500)
        same(state(page), where + ' borrado', open=[], url='?s=takes', notice='Este Take ya no está disponible.')
        assert not page.errors, page.errors
print('teléfono: bien')
