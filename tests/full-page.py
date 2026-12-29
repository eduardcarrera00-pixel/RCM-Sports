"""Carga index.html completo (con todos sus scripts) sobre un servidor local,
cambiando Supabase por tests/fake-supabase.js y bloqueando la red externa.
Uso como módulo: with full_page(fake_js=..., dark=False) as page: ...
Las horas de los partidos van en la del teléfono (cam-telefono.js): aquí, Toronto si no se pide otra (timezone=).
"""
import contextlib, functools, http.server, pathlib, re, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
FAKE_CLIENT = (ROOT / 'tests/fake-supabase.js').read_text(encoding='utf8')


@contextlib.contextmanager
def _server():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        yield f'http://127.0.0.1:{srv.server_address[1]}'
    finally:
        srv.shutdown()


@contextlib.contextmanager
def full_page(fake_js='', dark=False, width=390, height=900, scale=2, touch=False, reduced_motion=False, clock=False, admin_view=True, timezone='America/Toronto', lang=''):
    with _server() as base, sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=scale,
                                  locale='en-US' if lang == 'en' else 'es-MX',  # la web sale en el idioma del navegador (docs/idiomas.md)
                                  color_scheme='dark' if dark else 'light', has_touch=touch, timezone_id=timezone,
                                  reduced_motion='reduce' if reduced_motion else 'no-preference')
        def route(r):
            url = r.request.url
            if 'supabase-js' in url:
                return r.fulfill(status=200, content_type='application/javascript', body=FAKE_CLIENT)
            if 'dompurify' in url:
                return r.fulfill(status=200, content_type='application/javascript',
                                 body='window.DOMPurify={sanitize:s=>String(s)};')
            if url.startswith(base) and url.split('?')[0].endswith('.html'):
                # Las librerías del CDN llevan huella de integridad (SRI) y aquí se sirven falsas:
                # el HTML de prueba se entrega sin huellas para que el navegador las acepte.
                resp = r.fetch()
                return r.fulfill(response=resp, body=re.sub(r'\s+integrity="[^"]*"', '', resp.text()))
            if url.startswith(base):
                return r.continue_()
            return r.abort()
        ctx.route('**/*', route)
        ctx.add_init_script('window.__fake=window.__fake||{};' + fake_js)
        if admin_view:
            # Los admins entran con la vista de usuario (cam-admin-panel.js). Las pruebas de siempre
            # miran los controles de admin: aquí entran ya en vista de admin. admin_view=False la deja como es.
            ctx.add_init_script("try{const u=window.__fake.user;if(u)sessionStorage.setItem('cam_admin_view',u.id)}catch(e){}")
        ctx.add_init_script("try{localStorage.setItem('rcm_sports_theme','%s')}catch(e){}" % ('dark' if dark else 'light'))
        if lang:
            ctx.add_init_script("try{if(!localStorage.getItem('cam_idioma_elegido'))localStorage.setItem('cam_idioma_elegido','%s')}catch(e){}" % lang)
        if clock:
            ctx.clock.install()   # reloj controlable (page.clock.fast_forward); por defecto avanza solo
        page = ctx.new_page()
        page.errors = []
        page.on('pageerror', lambda e: page.errors.append(str(e)))
        page.goto(base + '/index.html', wait_until='load', timeout=60000)
        page.wait_for_timeout(1200)
        try:
            yield page
        finally:
            browser.close()
