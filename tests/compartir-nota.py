"""Compartir una nota desde la web, como lo recibe el teléfono (2 ene 2027, docs/compartir-notas.md).

  · «Compartir» y «Copiar enlace» mandan el título y un enlace limpio, en español y en inglés;
  · el enlace abre la nota; si su página no existe, 404.html la abre igual, y lo demás ve una página nuestra;
  · todas las páginas de compartir/ del repositorio están completas: título, texto sin cortar, foto y destino.

Página completa, Chromium + Supabase falso, sin red. Uso: python3 -B tests/compartir-nota.py [--shots DIR]
"""
import functools, html, http.server, importlib.util, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
CATALOG = json.loads((ROOT / 'assets/cam-article-previews.json').read_text(encoding='utf8'))
VIEJA, NUEVA, SIN = '7a900368-d23a-4750-93d1-35ba91a4e4ce', CATALOG['reservas'][0], '30000000-0000-4000-8000-000000000003'
LARGO = 'Un resumen que es un párrafo entero. ' * 12
IMG = (ROOT / 'assets/cam-welcome-dia-oleo-960.webp').read_bytes()
NOTAS = [{'id': i, 'legacy_id': None, 'title': t, 'category': 'Fútbol', 'football_team': None, 'author': 'Eduard Carrera', 'image': 'https://img.test/1.webp',
          'image_focus_x': 50, 'image_focus_y': 50, 'image_zoom_pct': 100, 'summary': LARGO, 'body': '<p>' + 'Texto de la nota. ' * 40 + '</p>', 'featured': False,
          'created_at': f'2026-12-3{n}T01:00:00Z', 'is_public': True}
         for n, (i, t) in enumerate([(VIEJA, 'Las notas del Manchester United 2-0 Sunderland'), (NUEVA, 'Una nota recién publicada')])]
NOTAS.append({**NOTAS[0], 'id': SIN, 'title': 'Una nota sin página todavía'})
FAKE = ('window.__fake.tables=' + json.dumps({'articles': NOTAS}) + ";window.__fake.user=null;try{sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1','1')}catch(e){}"
        "window.__sent=[];navigator.share=async d=>{window.__sent.push(d)};Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>{window.__sent.push(v)}}});")
BASE = 'https://camsports.github.io/'


def sent(lang, note):
    with fp.full_page(fake_js=FAKE, width=390, height=900, dark=True) as page:
        page.route('https://img.test/**', lambda r: r.fulfill(status=200, content_type='image/webp', body=IMG))
        page.goto(page.url.split('?')[0] + f'?s=futbol&fbclid=ABC123&lang={lang}&article={note}', wait_until='load', timeout=60000)
        page.wait_for_selector('#articleModal:not(.hidden)', timeout=20000)
        page.evaluate('window.camArticleSeo.ready'); page.wait_for_timeout(300)
        page.evaluate('shareArticle()'); page.evaluate('copyShareLink()'); page.wait_for_timeout(200)
        assert not page.errors, page.errors
        return page.evaluate('window.__sent')


def test_mensaje():
    for note, title in ((VIEJA, NOTAS[0]['title']), (NUEVA, NOTAS[1]['title'])):
        link = BASE + 'compartir/noticias/' + note + '/'
        assert sent('es', note) == [{'title': title, 'text': title + '\n', 'url': link}, link], note
        en = sent('en', note)
        assert en[0]['url'] == en[1] == link + 'en/' and 'párrafo' not in en[0]['text'], en
    # Sin página publicada: el enlace de siempre, pero limpio.
    assert sent('es', SIN)[1] == BASE + '?article=' + SIN


def test_enlaces():
    class Pages(http.server.SimpleHTTPRequestHandler):  # como GitHub Pages: lo que no existe enseña 404.html
        def log_message(self, *a): pass
        def send_error(self, code, *a, **k):
            if code != 404: return super().send_error(code, *a, **k)
            data = (ROOT / '404.html').read_bytes()
            self.send_response(404); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Pages, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    home = f'http://127.0.0.1:{srv.server_port}/'
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for lang, words in (('es-MX', 'Esta página ya no está aquí'), ('en-CA', 'This page isn’t here anymore')):
            ctx = browser.new_context(viewport={'width': 390, 'height': 760}, locale=lang, device_scale_factor=2)
            def route(r):
                u = r.request.url
                if r.request.is_navigation_request() and ('?article=' in u): return r.fulfill(status=200, content_type='text/html', body='<title>nota</title>')
                if u.startswith(BASE + 'assets/'): return r.fulfill(path=str(ROOT / u.removeprefix(BASE).split('?')[0]))
                return r.continue_() if u.startswith(home) else r.abort()
            ctx.route('**/*', route); page = ctx.new_page()
            for path, want in ((f'compartir/noticias/{VIEJA}/', BASE + '?article=' + VIEJA), (f'compartir/noticias/{VIEJA}/en/', BASE + '?article=' + VIEJA + '&lang=en'),
                               (f'compartir/noticias/{NUEVA}/', BASE + '?article=' + NUEVA),
                               (f'compartir/noticias/{SIN}/', home + '?article=' + SIN), (f'compartir/noticias/{SIN}', home + '?article=' + SIN), (f'compartir/noticias/{SIN}/en/', home + '?article=' + SIN + '&lang=en')):
                page.goto(home + path); page.wait_for_url(want, timeout=5000)
            page.goto(home + 'una/direccion/rara')
            assert page.inner_text('h1') == words and page.get_attribute('#a', 'href') == BASE and page.evaluate('document.documentElement.scrollWidth') <= 390
            assert page.evaluate("document.querySelector('img').naturalWidth") > 0
            if SHOTS: page.screenshot(path=str(SHOTS / f'404-{lang}.png'))
            ctx.close()
        browser.close()
    srv.shutdown()


def test_tarjetas():
    ids, reservas = CATALOG['ids'], CATALOG['reservas']
    assert len(reservas) == 24 and not set(ids) & set(reservas)
    for note in ids + reservas:
        for lang, folder in (('es', ''), ('en', 'en/')):
            name = f'{note}/{folder}'; text = (ROOT / 'compartir/noticias' / name / 'index.html').read_text(encoding='utf8')
            tags = {k: html.unescape(v) for k, v in re.findall(r'<meta (?:property|name)="([^"]+)" content="([^"]*)"', text)}
            assert f'<html lang="{lang}">' in text and tags['og:url'] == BASE + 'compartir/noticias/' + name, name
            assert 5 <= len(tags['og:title']) <= 180 and '| CAM' not in tags['og:title'], (name, tags['og:title'])
            assert 20 <= len(tags['og:description']) <= 160, (name, tags['og:description'])
            assert tags['og:image'].startswith('https://') and tags['og:image'] == tags['twitter:image'] == tags['og:image:secure_url'] and tags['twitter:card'] == 'summary_large_image', name
            if tags['og:image'].startswith(BASE): assert (ROOT / tags['og:image'].removeprefix(BASE).split('?')[0]).exists(), (name, tags['og:image'])
            assert re.search(r'location\.replace\("' + re.escape(BASE + '?article=' + note) + (r'&lang=en' if lang == 'en' else '') + r'"\)', text), name
            assert not re.search(r'undefined|null|NaN', text), name


if __name__ == '__main__':
    for name, fn in list(globals().items()):
        if name.startswith('test_'): fn(); print('ok', name)
