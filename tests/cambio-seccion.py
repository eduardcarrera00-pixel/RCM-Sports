"""Cambiar de sección sin pantalla de carga (24 dic 2026, pedido de Eduard: «Cargando» no debe tapar todo).

  · la pantalla con el logo sale al abrir la web, también en un enlace directo, y en ningún cambio de sección;
  · la cabecera, la barra y las pestañas no se mueven ni desaparecen mientras se cambia;
  · la primera vez el contenido sale en menos de 0,5 s aunque la base tarde 0,9 s; al volver, en el acto;
  · en el teléfono, «¿Quién gana?» guarda su sitio: el boleto vacío mide lo mismo que el de verdad;
  · toques seguidos acaban en la última sección, y atrás del navegador tampoco abre la pantalla;
  · con movimiento reducido no hay fundido.

Uso: python3 -B tests/cambio-seccion.py [--shots DIR] [--rapido]   (--rapido: solo movimiento reducido y enlace directo)
"""
import importlib.util, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
# Un partido próximo de NFL y otro de fútbol, para que «¿Quién gana?» tenga qué enseñar.
GAMES = re.search(r'GAMES = r"""(.*?)"""', (ROOT / 'tests/inicio-take.py').read_text(encoding='utf-8'), re.S).group(1) % (20.4, 60)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
LAT = 900
# Cada respuesta de la base de mentira tarda window.__lat ms, como una conexión lenta.
SLOW = """
(() => { let real; Object.defineProperty(window, 'supabase', {configurable: true, get() { return real; }, set(v) {
  real = {...v, createClient: (...a) => { const c = v.createClient(...a), wait = () => new Promise(r => setTimeout(r, window.__lat || 0));
    const rpc = c.rpc; c.rpc = async (...x) => { await wait(); return rpc(...x); };
    const from = c.from; c.from = t => { const q = from(t), then = q.then;
      q.then = (ok, ko) => wait().then(() => new Promise((r, j) => then(r, j))).then(ok, ko);
      for (const k of ['single', 'maybeSingle']) { const f = q[k]; q[k] = () => wait().then(() => f()); } return q; };
    return c; }}; }}); })();
window.__camIntroTest = true;
""" + f"window.__lat = {LAT};"
PROBE = """([cat, ms]) => new Promise(done => {
  const root = document.documentElement, shown = n => n && n.getClientRects().length && +getComputedStyle(n).opacity > .99 && getComputedStyle(n).visibility !== 'hidden';
  const nav = [...document.querySelectorAll('body > nav.cam-mobile-bottom-nav > button, body > header nav.ae-sport-nav > button')].filter(b => b.dataset.category === cat && b.getClientRects().length)[0];
  const header = document.querySelector('body > header'), bar = nav.closest('nav'), top = header.getBoundingClientRect().top, barTop = bar.getBoundingClientRect().top;
  const out = {cover: false, chrome: true, ms: 0, fade: false}, t0 = performance.now(); nav.click();
  const tick = () => { const now = performance.now(), loader = document.getElementById('camPageLoader');
    if (root.classList.contains('cam-booting') || (loader && getComputedStyle(loader).display !== 'none' && getComputedStyle(loader).visibility !== 'hidden')) out.cover = true;
    if (!shown(header) || !shown(bar) || Math.abs(header.getBoundingClientRect().top - top) > 1 || Math.abs(bar.getBoundingClientRect().top - barTop) > 1) out.chrome = false;
    const tabs = document.getElementById('camSectionTabs'); if (tabs && getComputedStyle(tabs).display !== 'none' && +getComputedStyle(tabs).opacity < .99) out.chrome = false;
    if (root.classList.contains('cam-switching')) out.ms = Math.round(now - t0);
    if (root.classList.contains('cam-entering')) out.fade = true;
    now - t0 < ms ? requestAnimationFrame(tick) : done(out); };
  requestAnimationFrame(tick); })"""
TICKET = """box => { const n = document.querySelector(box + ' .cam-dl'), t = n?.querySelector('.cam-ag-ticket'); if (!t) return null; const r = n.getBoundingClientRect();
  return {wait: n.classList.contains('is-wait'), top: Math.round(r.top + scrollY), height: Math.round(r.height), role: n.getAttribute('role'), wide: document.documentElement.scrollWidth - innerWidth}; }"""
READY = "!/cam-(booting|switching|entering)/.test(document.documentElement.className)"
fails = []


def check(ok, msg):
    print(('  ok · ' if ok else '  ✗ ') + msg)
    if not ok: fails.append(msg)


def ready(page, more=500):
    page.wait_for_function(READY, timeout=20000); page.wait_for_timeout(more)


def run(width, dark):
    tag = f'{width} {"noche" if dark else "día"}'
    print(f'[{tag}]')
    with fp.full_page(SLOW + BASE + GAMES, dark=dark, width=width, height=844, touch=width < 761, scale=1) as page:
        check(page.evaluate("!!document.getElementById('camPageLoader')"), 'al abrir la web sale la pantalla con el logo')
        ready(page)
        for turn in (1, 2):
            for cat in ('NFL', 'Fútbol', 'Picks', 'Takes', 'Todos'):
                r = page.evaluate(PROBE, [cat, 1500])
                limit = 500 if turn == 1 and cat != 'Todos' else 120
                check(not r['cover'] and r['chrome'] and r['ms'] < limit, f'{cat}, vez {turn}: sin tapar, cabecera y barra quietas, {r["ms"]} ms')
        page.evaluate("history.back()"); page.wait_for_timeout(60)
        check(not page.evaluate("document.documentElement.classList.contains('cam-booting')"), 'atrás no abre la pantalla de carga')
        ready(page, 100)
        page.evaluate("['NFL','Picks','Fútbol'].forEach(c => window.filterByCategory(c))"); ready(page, 50)
        check(page.evaluate("currentCategory === 'Fútbol'"), 'toques seguidos: se queda en la última')
        page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}))"); page.wait_for_timeout(40)
        check(not page.evaluate("document.documentElement.classList.contains('cam-booting')"), 'volver desde otra página tampoco')
        check(not page.errors, f'sin errores {page.errors}')


def ticket(width, dark):
    print(f'[{width} {"noche" if dark else "día"}] el sitio de «¿Quién gana?»')
    with fp.full_page(SLOW + BASE + GAMES, dark=dark, width=width, height=844, touch=True, scale=1) as page:
        ready(page)
        for cat, box in (('NFL', '#camNflSemana'), ('Fútbol', '#camFootballSemana')):
            page.click(f'body > nav.cam-mobile-bottom-nav > button[data-category="{cat}"]'); page.wait_for_timeout(650)
            a = page.evaluate(TICKET, box)
            if SHOTS: page.screenshot(path=str(SHOTS / f'cambio-{cat}-{width}-{"noche" if dark else "dia"}-hueco.png'))
            page.wait_for_function("box => document.querySelector(box + ' .cam-dl:not(.is-wait)')", arg=box, timeout=8000); page.wait_for_timeout(200)
            b = page.evaluate(TICKET, box)
            if SHOTS: page.screenshot(path=str(SHOTS / f'cambio-{cat}-{width}-{"noche" if dark else "dia"}-listo.png'))
            check(a and a['wait'] and a['role'] == 'status' and a['wide'] <= 0, f'{cat}: boleto vacío mientras carga {a}')
            check(a and b and not b['wait'] and a['top'] == b['top'] and abs(a['height'] - b['height']) <= 20, f'{cat}: nada salta al llegar {b}')


def quiet():
    print('[movimiento reducido y enlace directo]')
    with fp.full_page(SLOW + BASE + GAMES, dark=True, width=390, height=844, touch=True, scale=1) as page:
        ready(page)
        page.emulate_media(reduced_motion='reduce')
        r = page.evaluate("""() => new Promise(done => { window.filterByCategory('Picks'); const t0 = performance.now(), main = document.getElementById('mainContent');
          const tick = () => document.documentElement.classList.contains('cam-entering') ? done([...main.children].filter(n => n.getClientRects().length).map(n => getComputedStyle(n).transitionDuration)) : performance.now() - t0 > 2000 ? done(null) : requestAnimationFrame(tick); tick(); })""")
        check(r is not None and all(v in ('0s', '') or set(v.split(', ')) == {'0s'} for v in r), f'sin fundido con movimiento reducido {r}')
        page.goto(page.url.split('?')[0] + '?s=nfl', wait_until='domcontentloaded')
        check(page.evaluate("document.documentElement.classList.contains('cam-booting')"), 'abrir ?s=nfl enseña la pantalla con el logo')
        ready(page, 100)
        check(page.evaluate("currentCategory") == 'NFL', 'y abre en NFL')


if '--rapido' not in sys.argv:
    for width, dark in ((390, True), (390, False), (1366, True), (1366, False)): run(width, dark)
    for width, dark in ((390, True), (390, False), (320, True)): ticket(width, dark)
quiet()
print('cambio-seccion:', f'{len(fails)} fallos' if fails else 'OK')
sys.exit(bool(fails))
