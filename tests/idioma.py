"""La web en inglés de Estados Unidos (docs/idiomas.md): python3 -B tests/idioma.py [carpeta para capturas]

  · En español nada cambia: ni un texto traducido ni el diccionario descargado, solo el botón «EN».
  · Sale el idioma principal del aparato, también a quien ya había entrado. El botón manda y se recuerda; ?lang=en vale
    para esa visita. Un buscador ve español.
  · En inglés no queda español a la vista en ninguna sección, ni en el perfil, el grupo, los rangos o los avisos.
  · El código sigue leyendo el texto en español, y la vista de admin va en español.
  · Lo que llega de la base sale traducido si tiene traducción, con el original al lado (title_es), y si no, tal cual.
"""
import functools, http.server, importlib.util, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
def source(name): return re.search(r'MODEL = r"""(.*?)"""', (ROOT / f'tests/{name}.py').read_text(encoding='utf-8'), re.S).group(1)
ME, OTHER = 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002'
def model(name, mode='sin', viewer=ME): return source(name) % {'me': json.dumps(ME), 'other': json.dumps(OTHER), 'mode': json.dumps(mode), 'viewer': json.dumps(viewer)}
# Lo que se ve. Los nombres de usuario y lo que escribe la gente no se traducen aquí: los datos de prueba no tienen traducción.
SEEN = """root => { const r = document.querySelector(root); if (!r) return []; const out = new Set(), w = document.createTreeWalker(r, 4);
  while (w.nextNode()) { const n = w.currentNode, p = n.parentElement, s = n.nodeValue.replace(/\\s+/g, ' ').trim();
    if (s && p.getClientRects().length && !p.closest('script,style,[translate=no]')) out.add(s); }
  r.querySelectorAll('[aria-label],[placeholder],[title]').forEach(e => { if (!e.getClientRects().length || e.closest('[translate=no]')) return;
    for (const a of ['aria-label', 'placeholder', 'title']) { const v = e.attributes[a]?.value; if (v) out.add(v.trim()); } });
  return [...out]; }"""
SPANISH = re.compile(r'[¿¡«]|(?<!\w)(el|la|los|las|del|que|en|una|por|para|con|tu|tus|sus|más|ver|todos|todas|semana|jornada|partidos?|puntos?|gana|elige|hoy|votos?|equipos?|ya|cerrar|abrir|aciertos?|fallos?|todavía|hace|ayer|mañana|puesto|grupo|quiniela|clasificación|perfil|compartir)(?!\w)', re.I)
def left(page, root, own=()): return [s for s in page.evaluate(SEEN, root) if SPANISH.search(re.sub(r'@?\w*_\w+', '', s)) and not any(o in s for o in own)]
def shot(page, name):
    if OUT: OUT.mkdir(parents=True, exist_ok=True); page.screenshot(path=str(OUT / f'{name}.png'))
bad = []
def check(ok, label):
    if not ok: bad.append(label); print('MAL', label)

# ---------- español: como siempre ----------
with fp.full_page(admin_view=False, dark=True) as page:
    asked = page.evaluate("performance.getEntriesByType('resource').map(x => x.name).filter(x => /cam-idioma-en/.test(x))")
    check(not asked, f'en español baja el diccionario {asked}')
    check(page.evaluate('camIdioma.actual') == 'es' and page.evaluate('document.documentElement.lang') == 'es', 'no abre en español')
    check(page.inner_text('#camIdioma') == 'EN', 'sin botón EN')
    check(page.evaluate("camIdioma.t('Quiniela') === 'Quiniela' && new Intl.DateTimeFormat('es-MX', {month: 'long', timeZone: 'UTC'}).format(new Date(0)) === 'enero'"), 'traduce en español')
    page.click('#camIdioma'); page.wait_for_function("window.camIdioma?.actual === 'en' && document.getElementById('camIdioma')?.innerText === 'ES'")
    check(page.inner_text('#camIdioma') == 'ES' and page.evaluate('document.documentElement.lang') == 'en', 'el botón no pasa a inglés')
    page.reload(wait_until='load'); page.wait_for_timeout(900)
    check(page.evaluate('camIdioma.actual') == 'en', 'no recuerda el inglés')
    page.click('#camIdioma'); page.wait_for_function("window.camIdioma?.actual === 'es'")
    check(not page.errors, f'errores {page.errors[:2]}')

# ---------- quién ve qué al llegar ----------
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def copyfile(self, *a):
        try: super().copyfile(*a)
        except (BrokenPipeError, ConnectionResetError): pass   # se cierra la página antes de acabar
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{srv.server_address[1]}'
with sync_playwright() as p:
    browser = p.chromium.launch()
    def arrive(want, label, path='/index.html', locale='en-US', agent=None, before='', langs=None):
        ctx = browser.new_context(locale=locale, **({'user_agent': agent} if agent else {})); ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        if before: ctx.add_init_script(before)
        if langs: ctx.add_init_script("Object.defineProperty(navigator,'languages',{get:()=>%s})" % json.dumps(langs))
        page = ctx.new_page(); page.goto(base + path, wait_until='domcontentloaded'); page.wait_for_function('window.camIdioma')
        got = page.evaluate('camIdioma.actual'); check(got == want, f'{label}: {got}'); url = page.url; ctx.close(); return url
    arrive('en', 'navegador de Estados Unidos'); arrive('es', 'navegador en español', locale='es-MX')
    arrive('en', '?lang=en en un navegador en español', '/index.html?lang=en', 'es-MX'); arrive('es', '?lang=es', '/index.html?lang=es')
    arrive('es', 'buscador', agent='Mozilla/5.0 (compatible; Googlebot/2.1)'); arrive('en', 'buscador con ?lang=en', '/index.html?lang=en', agent='Mozilla/5.0 (compatible; Googlebot/2.1)')
    OLD = "try{localStorage.setItem('rcm_sports_theme','dark');localStorage.setItem('cam_idioma','es')}catch(e){}"
    arrive('en', 'quien ya usaba la web con el aparato en inglés', before=OLD); arrive('es', 'quien ya usaba la web con el aparato en español', locale='es-MX', before=OLD.replace("'es')", "'en')"))
    arrive('es', 'quien eligió español con el botón', before="try{localStorage.setItem('cam_idioma_elegido','es')}catch(e){}")
    arrive('en', 'inglés primero y español después', langs=['en-US', 'es-MX']); arrive('es', 'español primero y inglés después', langs=['es-US', 'en-US'])
    arrive('es', 'francés y después español', langs=['fr-CA', 'es-ES', 'en']); arrive('en', 'francés sin español', langs=['fr-CA', 'fr'])
    # Un enlace en inglés vale para esa visita: la siguiente vuelve al idioma del aparato.
    ctx = browser.new_context(locale='es-MX'); ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    for path, want in (('/index.html?lang=en', 'en'), ('/index.html', 'en')):
        if path.endswith('=en'): page = ctx.new_page()
        page.goto(base + path, wait_until='domcontentloaded'); page.wait_for_function('window.camIdioma'); check(page.evaluate('camIdioma.actual') == want, f'visita con enlace en inglés: {path}')
    page = ctx.new_page(); page.goto(base + '/index.html', wait_until='domcontentloaded'); page.wait_for_function('window.camIdioma'); check(page.evaluate('camIdioma.actual') == 'es', 'la visita siguiente no vuelve al idioma del aparato'); ctx.close()
    url = arrive('en', 'la dirección /en/', '/en/index.html?article=123&s=nfl', 'es-MX')
    check('article=123' in url and 's=nfl' in url, f'/en/ pierde la dirección {url}')
    browser.close()
srv.shutdown()

# ---------- las secciones ----------
with fp.full_page(admin_view=False, dark=True, lang='en') as page:
    for name in ('Inicio', 'NFL', 'Fútbol', 'Picks', 'Takes'):
        page.evaluate(f'filterByCategory({json.dumps(name)})'); page.wait_for_timeout(1100)
        tabs = page.locator('#camSectionTabs button:visible')
        for i in range(max(1, tabs.count())):
            if tabs.count() and tabs.nth(i).inner_text().strip(): tabs.nth(i).click(); page.wait_for_timeout(900)
            check(not (l := left(page, 'body')), f'{name} {i}: queda español {l[:6]}'); shot(page, f'{name}-{i}')
    check(page.evaluate("[...document.querySelectorAll('nav button, nav a')].some(b => /Fútbol/.test(b.textContent)) && document.body.innerText.includes('Soccer')"), 'el código ya no lee el español')
    check(page.evaluate("new Date(Date.UTC(2026, 11, 9, 20)).toLocaleString('es-MX', {timeZone: 'UTC', month: 'long', day: 'numeric'})") == 'December 9', 'fecha a la española')
    # Lo que llega de la base.
    got = page.evaluate("""async () => { const real = window.fetch, api = 'https://zahuhmvmqvxaunqebqaa.supabase.co/rest/v1/', one = camIdioma.huella('Un Take de prueba que nadie tradujo a mano'); let sent = null;
      window.fetch = async (u, i) => { if (/cam_textos_en/.test(u)) { sent = JSON.parse(i.body).p_huellas; return new Response(JSON.stringify({[one]: 'A test Take'})); } return real(u, i); };
      const r = await camIdioma.datos(Promise.resolve(new Response(JSON.stringify([{id: 1, title: 'Un Take de prueba que nadie tradujo a mano', username: 'los_del_gol'}, {id: 2, title: 'Otro que no tiene traducción'}]), {headers: {'content-type': 'application/json'}})), api + 'community_takes?select=*', 'GET');
      window.fetch = real; return {rows: await r.json(), sent}; }""")
    check(got['rows'][0]['title'] == 'A test Take' and got['rows'][0]['title_es'].startswith('Un Take') and got['rows'][0]['username'] == 'los_del_gol', f'no traduce lo que llega {got}')
    check(got['rows'][1]['title'] == 'Otro que no tiene traducción' and len(got['sent']) == 2, f'cambia lo que no sabe {got}')
    check(not page.errors, f'errores en inglés {page.errors[:2]}')

# ---------- con sesión ----------
OWN = {'grupo-perfil': ('Los Compas', 'Takes de la oficina', 'del curro'), 'perfil-picks': ('Las Vegas', 'Los Angeles', 'Me quedo con', 'El doble exige', 'ganan sus partidos del', 'en casa')}
for name, modes in (('grupo-perfil', (('grupos', ME), ('sin', ME), ('sin', OTHER))), ('perfil-picks', (('varios', ME), ('varios', OTHER)))):
    for mode, viewer in modes:
        with fp.full_page(fake_js=model(name, mode, viewer), admin_view=False, dark=True, height=844, touch=True, lang='en') as page:
            page.evaluate("openAeProfile('perfil')" if viewer == ME else f"openAePublicProfile('{ME}', true)"); page.wait_for_timeout(1800)
            tabs = page.locator('#aeProfileTabs button:visible')
            check(tabs.count() > 2, f'{name}: no abre el perfil')
            for i in range(tabs.count()):
                tabs.nth(i).click(); page.wait_for_timeout(1300)
                check(not (l := left(page, '#aeProfileDialog', OWN[name])), f'{name} {mode} {"propio" if viewer == ME else "ajeno"} {i}: queda español {l[:6]}'); shot(page, f'{name}-{mode}-{"yo" if viewer == ME else "otro"}-{i}')
            check(not page.errors, f'{name} {mode}: errores {page.errors[:2]}')

# ---------- el admin edita en español ----------
with fp.full_page(fake_js=model('grupo-perfil'), dark=True, lang='en') as page:
    check(page.evaluate('camIdioma.actual') == 'es' and page.evaluate("camIdioma.t('Quiniela')") == 'Quiniela', 'la vista de admin sale en inglés')

print('MAL: ' + str(len(bad)) if bad else 'PASS la web en inglés'); sys.exit(1 if bad else 0)
