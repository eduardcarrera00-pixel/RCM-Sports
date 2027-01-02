"""Redacción (9 dic 2026): la página redaccion/ de principio a fin, en Chromium y sin red.

Supabase es el falso de tests/fake-supabase.js (más subida de fotos y sesión con token) y
la función cam-redaccion se responde aquí. Cubre:
  · sin sesión → acceso con usuario y contraseña; cuenta sin permiso → aviso;
  · modo guiado (sin Claude): Power Rankings NFL dictados en lista → 10 puestos con
    flechas frente al ranking vigente, portada y carrusel de 6 fotos (4:5 y 9:16: la noticia, del 10 al 4, el 3,
    el 2, el 1 y la polémica); publicar sube 13 fotos y manda cam_redaccion_publicar con los 10 ids, la semana,
    el texto de X con {enlace} y las fotos de cada red; pantalla «Publicado» con la hora
    de las redes y «Deshacer redes» (cam_redaccion_deshacer);
  · ranking incompleto → pregunta por los puestos que faltan;
  · noticia con foto propia, sin TikTok → 5 fotos y solo X + Instagram;
  · con Claude: el paquete de la función (opinión) llega a la vista previa y se publica
    como opinión con el texto en párrafos;
  · redes sin conectar → casillas desactivadas, aviso y publicación solo en la web;
  · (12 dic) «Dejarla como la escribí» → la nota lleva las palabras del administrador
    aunque Claude la reescriba; por defecto se pide el modo «nota»;
  · (12 dic) Cloudflare gratis: con solo Cloudflare conectado se escribe con la función;
    Conexiones guarda Account ID + token;
  · (24 dic) la portada sale del título: la escena, los nombres y las cifras; cambia al
    cambiar el título, «Otro dibujo», «Quitarlo» y los nombres a mano; X y los enlaces
    llevan la foto con el logo y el título;
  · (12 dic, tarde) quiniela rápida (favoritos, «igual que», texto «Marco: igual que
    Eduard pero Bears»), redes solas sin canción y «Mejorar texto»;
  · (23 dic) la mesa de los Power Rankings: arrastrar, escribir por equipo, pegar o dictar
    (con números, sin ellos o solo el orden), borrador en el teléfono e ida y vuelta;
  · (30 dic) el cuadro de texto de los Power Rankings: pegar reparte solo en los diez, unos pocos equipos
    sin tocar el orden, lo que queda en el cuadro no se pierde y «Editar ranking» de la web trae aquí;
  · (12 dic) secciones: «Power Rankings» (desde el ranking vigente) y
    «Quiniela NFL» (cada admin elige al tocar, por él o por otro admin; imagen 4:5 y
    9:16 con los récords; el total corregido se guarda; publicar en redes);
  · (13 dic) estilo de escritura: el de CAM Sports (quién lo cambió) y el propio; se
    guarda solo lo que cambió, vaciar lo quita, un error no cierra la ventana y, si no
    se pudo leer, no deja escribir encima;
  · (21 dic) el deporte lo dice el texto, y el balón de la portada es el suyo;
  · (29 dic) Top 10 de jugadores: elegir tocando, cambiar de sitio, buscar, añadir a mano, pegar y
    dictar; una lista por admin guardada en la base, sin conexión, la suma de puntos y sus desempates,
    las 8 fotos (del 10 al 4, 3, 2, 1 y los puntos al final) sin adelantar nada, ida y vuelta y publicar;
  · (31 dic) las camisetas de los dos equipos en las notas del partido, y las notas del partido de la NFL;
  · 390 px día y noche y 1280 px sin desbordes ni errores de JavaScript.

Uso: python3 -B tests/redaccion.py [--shots DIR]
"""
import base64, contextlib, functools, http.server, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
FAKE = (ROOT / 'tests/fake-supabase.js').read_text(encoding='utf8')
# La Redacción además sube fotos, pide la sesión con su token y guarda sesiones.
FAKE_EXTRA = """
(() => {
  const make = window.supabase.createClient;
  window.supabase.createClient = (...a) => {
    const c = make(...a), F = window.__fake;
    F.uploads = F.uploads || [];
    c.storage = { from: bucket => ({ upload: async (path, blob, opts) => { F.uploads.push({bucket, path, type: blob.type, size: blob.size, opts}); return {data: {path}, error: null}; } }) };
    c.auth.getSession = async () => ({ data: { session: F.user ? { user: F.user, access_token: 'token-de-prueba' } : null }, error: null });
    c.auth.setSession = async () => { F.user = F.loginUser; return { data: { user: F.user }, error: null }; };
    return c;
  };
})();
"""
ME = 'b5b3c2ca-c2bd-418c-b9ea-6b34612b6976'
NFL = [('SF', 'San Francisco 49ers'), ('BUF', 'Buffalo Bills'), ('CHI', 'Chicago Bears'), ('DEN', 'Denver Broncos'), ('JAX', 'Jacksonville Jaguars'),
       ('DET', 'Detroit Lions'), ('KC', 'Kansas City Chiefs'), ('CIN', 'Cincinnati Bengals'), ('MIN', 'Minnesota Vikings'), ('LAR', 'Los Angeles Rams'),
       ('GB', 'Green Bay Packers'), ('PHI', 'Philadelphia Eagles'), ('DAL', 'Dallas Cowboys'), ('LAC', 'Los Angeles Chargers')]
CLUBS = [('psg', 'Paris Saint-Germain'), ('rma', 'Real Madrid'), ('bar', 'Barcelona'), ('bay', 'Bayern München')]


def setup(user=True, editor=True, claude=False, social=True, imagenes=False, cloudflare=None):
    cloudflare = imagenes if cloudflare is None else cloudflare
    estado = dict(
        redes=dict(activas=social, clave_buffer=social, pausa_hasta=None, ultimo_error=None,
                   canales=[dict(network=n, conectado=True) for n in ('instagram', 'tiktok', 'twitter')]),
        claude=claude, imagenes=imagenes, cloudflare=cloudflare,
        nfl=dict(edition='Week 11', team_ids=['SF', 'BUF', 'CHI', 'DEN', 'JAX', 'DET', 'KC', 'CIN', 'MIN', 'GB'], updated_at='2026-12-03T22:35:06.980689+00:00'),
        champions=dict(id='c0000000-0000-4000-8000-000000000001', season='2026/27', edition='Jornada 5', team_ids=[c[0] for c in CLUBS]),
        publicaciones=[])
    return """
    const F = window.__fake; F.tables = F.tables || {}; F.rpc = F.rpc || {};
    F.loginUser = {id: '%(me)s', email: 'eduardcarrera00@example.com', user_metadata: {username: 'eduardcarrera00', display_name: 'Eduard Carrera'}};
    if (%(user)s) F.user = F.loginUser;
    F.tables.editors = %(editor)s ? [{user_id: '%(me)s'}] : [];
    F.tables.nfl_teams = %(nfl)s;
    F.tables.champions_clubs = %(clubs)s;
    F.estado = %(estado)s;
    F.rpc.cam_redaccion_estado = async () => ({data: JSON.parse(JSON.stringify(F.estado)), error: null});
    F.rpc.cam_redaccion_publicar = async ({p}) => {
      F.published = p;
      const id = 'd0000000-0000-4000-8000-00000000000' + (F.estado.publicaciones.length + 1);
      const at = p.networks.length ? (p.social_at || new Date().toISOString()) : null;
      const link = 'https://camsports.github.io/?article=a1';
      F.estado.publicaciones.unshift({id, kind: p.kind, title: p.title, author: p.author, link, created_at: new Date().toISOString(), social_at: at,
        networks: p.networks, undone_at: null, social_cancelled_at: null,
        redes: Object.fromEntries(p.networks.map(n => [n, {status: 'queued', url: null, error: null}]))});
      return {data: {id, link, networks: p.networks, social_at: at, note: p.networks.length ? null : null}, error: null};
    };
    F.rpc.cam_redaccion_deshacer = async ({p_id, p_quitar_web}) => {
      F.undone = {p_id, p_quitar_web};
      const pub = F.estado.publicaciones.find(x => x.id === p_id);
      for (const d of Object.values(pub.redes)) if (d.status === 'queued') d.status = 'cancelled';
      return {data: {id: p_id, canceladas: pub.networks, ya_salieron: [], web: 'sigue'}, error: null};
    };
    """ % dict(me=ME, user='true' if user else 'false', editor='true' if editor else 'false',
               nfl=json.dumps([dict(id=i, name=n, logo='') for i, n in NFL]),
               clubs=json.dumps([dict(id=i, name=n, logo='') for i, n in CLUBS]), estado=json.dumps(estado))


@contextlib.contextmanager
def page_for(fake_js, width=390, dark=True, function=None, espn=None):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_address[1]}'
    calls = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={'width': width, 'height': 860}, device_scale_factor=2)
        def route(r):
            url = r.request.url
            if 'supabase-js' in url:
                return r.fulfill(status=200, content_type='application/javascript', body=FAKE + FAKE_EXTRA)
            if '/functions/v1/cam-redaccion' in url:
                body = json.loads(r.request.post_data or '{}'); calls.append(body)
                status, out = function(body) if function else (500, {'ok': False, 'error': 'sin función'})
                return r.fulfill(status=status, content_type='application/json', body=json.dumps(out))
            if '/functions/v1/username-auth' in url:
                calls.append(json.loads(r.request.post_data or '{}'))
                return r.fulfill(status=200, content_type='application/json', body=json.dumps({'session': {'access_token': 'a', 'refresh_token': 'b'}, 'username': 'eduardcarrera00'}))
            if url.startswith(base) and url.split('?')[0].endswith('.html') or url.rstrip('/') == base + '/redaccion':
                resp = r.fetch()
                return r.fulfill(response=resp, body=re.sub(r'\s+integrity="[^"]*"', '', resp.text()))
            if url.startswith(base): return r.continue_()
            if espn and url.startswith('https://site.api.espn.com/'):
                out = espn(url.split('/sports/')[1].removeprefix('soccer/'))
                return r.fulfill(status=200 if out else 404, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(out or {}))
            return r.abort()
        ctx.route('**/*', route)
        ctx.add_init_script('window.__fake=window.__fake||{};' + fake_js)
        ctx.add_init_script("try{localStorage.setItem('rcm_sports_theme','%s')}catch(e){}" % ('dark' if dark else 'light'))
        page = ctx.new_page()
        page.errors = []
        page.on('pageerror', lambda e: page.errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        page.calls = calls
        page.goto(base + '/redaccion/index.html', wait_until='load')
        page.wait_for_timeout(500)
        try:
            yield page
        finally:
            browser.close(); srv.shutdown()


def no_overflow(page, label):
    assert not re.search(r'\bnull\b|\bundefined\b', page.inner_text('body')), label + ': texto «null» en la página'
    over = page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    assert over <= 0, f'{label}: la página se desborda {over}px'


def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / f'{name}.png'), full_page=True)


PR_TEXT = """Voy a subir los Power Rankings NFL semana 14
1. 49ers: cuatro triunfos al hilo y una defensa que ahoga a cualquiera.
Lo hicieron sin Purdy, que es lo que más dice de este equipo.
2. Bills: ganan sin brillar, controlan el reloj.
3. Broncos: la defensa sostiene.
4. Bears: Caleb ya juega como franquicia.
5. Chiefs: Mahomes saca agua de las piedras.
6. Lions: muy sólidos en casa.
7. Jaguars: la sorpresa del año no afloja.
8. Bengals: Burrow los mantiene vivos.
9. Vikings: irregulares pero peligrosos.
10. Rams: vuelven al Top 10."""


def no_podium(p):
    """Regla del 24 dic: ni la entradilla ni los textos dicen quién está en el podio."""
    words = ' '.join([p['summary'], *p['texts'].values()])
    return not any(t in words for t in ('49ers', 'Bills', 'Broncos', '1. ', 'Chicago')) and 'Mira el top 10 swipeando' in p['texts']['instagram'] + p['texts']['tiktok']


def test_guided_power_rankings():
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        assert 'Hola, Eduard' in page.inner_text('h1')
        no_overflow(page, 'escribir 390')
        shot(page, 'redaccion-escribir-390-noche')
        assert page.is_visible('text=modo guiado')
        page.fill('#rdText', PR_TEXT)
        page.click('text=Preparar publicación')
        page.wait_for_selector('#rdStrip img')
        rows = page.evaluate('window.camRedaccion._state().pkg.teams.map(t => t.id)')
        assert rows == ['SF', 'BUF', 'DEN', 'CHI', 'KC', 'DET', 'JAX', 'CIN', 'MIN', 'LAR'], rows
        state = page.evaluate('window.camRedaccion._state().pkg')
        assert state['edition'] == 'Semana 14' and state['title'] == 'Power Rankings NFL · Semana 14', state['title']
        moves = [t['move'] for t in state['teams']]
        assert moves == [0, 0, 1, -1, 2, 0, -2, 0, 0, 'new'], moves
        assert 'Purdy' in state['teams'][0]['texto'] and state['teams'][0]['frase'].startswith('Cuatro triunfos')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        assert page.inner_text('#rdSlideCount') == '6 fotos'
        assert state['gancho']['titulo'] == 'Los Packers, fuera del top 10' and state['gancho']['linea'] == 'Eran décimos.', state['gancho']
        assert state['polemica']['texto'] == 'Salen los Packers y entran los Rams.' and state['pregunta'] == '¿Estás de acuerdo?', state['polemica']
        assert page.get_attribute('#rdCoverImg', 'src').startswith('blob:')
        no_overflow(page, 'vista previa 390')
        shot(page, 'redaccion-pr-preview-390-noche')
        page.click('text=TikTok 9:16')
        page.wait_for_function("document.querySelectorAll('#rdStrip .rd-slide-tiktok img').length === 6")
        page.click('#rdStrip .rd-slide >> nth=1')
        page.wait_for_selector('.rd-viewer-img')
        page.click('.rd-dialog [aria-label=Cerrar]')
        assert '{enlace}' in page.input_value('#rdTextX')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        assert p['kind'] == 'power_rankings' and p['sport'] == 'nfl'
        assert p['ranking']['team_ids'] == rows and p['ranking']['edition'] == 'Semana 14'
        assert p['ranking']['expected'] == '2026-12-03T22:35:06.980689+00:00'
        assert sorted(p['networks']) == ['instagram', 'tiktok', 'twitter'], p['networks']
        assert p['aviso'] == []
        assert len(p['images']['instagram']) == 6 and len(p['images']['tiktok']) == 6 and len(p['images']['twitter']) == 1
        assert no_podium(p), p['texts']
        assert all(re.match(r'^https://zahuhmvmqvxaunqebqaa\.supabase\.co/storage/v1/object/public/article-images/redaccion/[0-9a-f-]{36}/(compartir|ig-\d|tt-\d)\.jpg$', u) for u in p['images']['instagram'] + p['images']['tiktok'] + [p['cover_url']])
        assert p['texts']['twitter'].endswith('{enlace}')
        # 31 dic: cinco hashtags como mucho y nunca el de la marca.
        for red in ('instagram', 'tiktok'):
            etiquetas = re.findall(r'#\w+', p['texts'][red])
            assert 3 <= len(etiquetas) <= 5 and '#NFL' in etiquetas and '#CAMSports' not in etiquetas, etiquetas
        assert '<h3 data-cam-rank-team="SF" data-cam-rank="1">1. San Francisco 49ers</h3>' in p['body']
        assert '<p>Lo hicieron sin Purdy, que es lo que más dice de este equipo.</p>' in p['body']
        assert p['social_at'] is None and p['author'] == 'Eduard Carrera'
        ups = page.evaluate('window.__fake.uploads')
        assert len(ups) == 13 and all(u['bucket'] == 'article-images' and u['type'] == 'image/jpeg' and u['size'] > 20000 for u in ups), ups[:2]
        done = page.inner_text('.rd-done')
        assert 'Publicado' in done and 'Subiendo a las redes…' in done and 'Deshacer redes' in done, done
        no_overflow(page, 'publicado 390')
        shot(page, 'redaccion-pr-publicado')
        page.click('text=Deshacer redes')
        page.wait_for_function('window.__fake.undone')
        assert page.evaluate('window.__fake.undone') == {'p_id': 'd0000000-0000-4000-8000-000000000001', 'p_quitar_web': False}
        page.wait_for_function("!document.querySelector('.rd-done').innerText.includes('Deshacer redes')")
        assert 'cancelada' in page.inner_text('.rd-done')
        assert page.is_visible('#rdHistory >> text=Power Rankings NFL · Semana 14')
        assert not page.errors, page.errors


def test_enlace_reservado():
    """2 ene: la nota nace con su dirección para compartir ya publicada, y «Publicado» la manda con el título.
    Si la dirección ya tenía foto, si no quedan o si la base no la acepta, se publica igual que siempre."""
    reservas = json.loads((ROOT / 'assets/cam-article-previews.json').read_text(encoding='utf8'))['reservas']
    accept = """const F = window.__fake, plain = F.rpc.cam_redaccion_publicar;
      F.rpc.cam_redaccion_publicar = async args => { const out = await plain(args); out.data.article_id = args.p.article_id || 'ffffffff-0000-4000-8000-000000000000'; out.data.link = 'https://camsports.github.io/?article=' + out.data.article_id; return out; };
      F.sent = []; navigator.share = async d => { F.sent.push(d); };
      Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async v => { F.sent.push(v); }}});"""
    nota = 'Los 49ers extienden a su coordinador defensivo hasta 2029\n\nLa franquicia aseguró la continuidad del plan defensivo tras cuatro victorias seguidas.\n\nEl vestidor pidió continuidad: el plan funciona incluso sin el quarterback titular.\n\nPara nosotros es la firma más importante del año en San Francisco.'
    def publish(page, text=nota, kind='Noticia'):
        page.wait_for_selector('#rdText'); page.evaluate('() => {' + accept + '}')
        page.fill('#rdText', text)
        if kind == 'Noticia': page.click('.rd-chip >> text=Noticia') # un ranking se reconoce solo
        page.click('text=Preparar publicación'); page.wait_for_function("document.querySelectorAll('#rdStrip img').length > 3"); page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=30000)
        return page.evaluate('window.__fake.published'), page.evaluate('window.__fake.uploads.map(u => u.path)')
    with page_for(setup()) as page:
        p, ups = publish(page)
        assert p['article_id'] in reservas and len(reservas) == 24 and len(set(reservas)) == 24, p['article_id']
        assert all(u.startswith('redaccion/' + p['article_id'] + '/') for u in ups) and ups[0].endswith('/compartir.jpg') and ups[1].endswith('/nota.jpg'), ups
        link = 'https://camsports.github.io/compartir/noticias/' + p['article_id'] + '/'
        # La página que leen WhatsApp y los demás ya existe, y apunta justo a la foto que se acaba de subir.
        card = (ROOT / 'compartir/noticias' / p['article_id'] / 'index.html').read_text(encoding='utf8')
        assert 'property="og:image" content="' + p['images']['twitter'][0] + '"' in card and p['images']['twitter'][0].endswith(ups[0]), card
        page.click('#rdDoneSend >> text=Compartir el enlace'); page.click('#rdDoneSend >> text=Copiar enlace')
        page.wait_for_selector('text=Enlace copiado.')
        assert page.evaluate('window.__fake.sent') == [{'title': p['title'], 'text': p['title'] + '\n', 'url': link}, link], page.evaluate('window.__fake.sent')
        assert 'tardan unas horas' not in page.inner_text('.rd-done')
        no_overflow(page, 'publicado con enlace 390'); shot(page, 'redaccion-publicado-enlace')
        assert not page.errors, page.errors
    with page_for(setup()) as page:  # el ranking lleva una sola foto, con el nombre que espera la tarjeta
        p, ups = publish(page, PR_TEXT, 'Power Rankings')
        assert p['article_id'] in reservas and p['cover_url'] == p['images']['twitter'][0] and ups[0] == 'redaccion/' + p['article_id'] + '/compartir.jpg' and len(ups) == 13, ups
    with page_for(setup()) as page:  # la dirección ya tenía foto: otra corriente, sin parar la publicación
        page.evaluate("""() => { const make = window.supabase.createClient; window.__fake.taken = 0; const from = File; window.__fake.uploads.push = function (u) {
          if (u.path.endsWith('/compartir.jpg') && !window.__fake.taken++) throw Error('The resource already exists'); return Array.prototype.push.call(this, u); }; }""")
        p, ups = publish(page)
        assert p['article_id'] is None and ups[0].endswith('/compartir.jpg') and p['cover_url'].endswith('/nota.jpg') and len({u.split('/')[1] for u in ups}) == 1, (p['article_id'], ups)
        assert 'tardan unas horas' in page.inner_text('.rd-done'); page.click('#rdDoneSend >> text=Copiar enlace'); page.wait_for_selector('text=Enlace copiado.')
        assert page.evaluate('window.__fake.sent')[-1].startswith('https://camsports.github.io/?article=')
    with page_for(setup()) as page:  # una foto propia con muchísimo detalle: la de la tarjeta no pasa de 600 KB
        page.wait_for_selector('#rdText')
        noisy = page.evaluate("""() => { const c = document.createElement('canvas'); c.width = 1800; c.height = 1400; const x = c.getContext('2d'), d = x.createImageData(1800, 1400);
          for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 255; x.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', .9).split(',')[1]; }""")
        page.set_input_files('#rdPhoto', {'name': 'detalle.jpg', 'mimeType': 'image/jpeg', 'buffer': base64.b64decode(noisy)}); page.wait_for_selector('.rd-photo-thumb')
        publish(page); size = page.evaluate("window.__fake.uploads.find(u => u.path.endsWith('/compartir.jpg')).size")
        assert 50000 < size < 600000, size
    with page_for(setup()) as page:  # sin catálogo de reservas
        page.route('**/cam-article-previews.json*', lambda r: r.abort())
        p, ups = publish(page)
        assert p['article_id'] is None and len(ups) > 5 and not page.errors, (p['article_id'], page.errors)


def test_titulo_larguisimo():
    """Un título de más de 200 letras se lee en el teléfono: más renglones antes que letra diminuta. Los normales no cambian."""
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        got = page.evaluate("""async () => { const P = window.CamRedaccionPortadas, S = window.CamRedaccionSlides; await S.prepare({kind: 'noticia'});
          const sizes = [], set = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font').set, fill = CanvasRenderingContext2D.prototype.fillText;
          const run = title => { let big = 0, low = 0; CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { const s = Number(/(\\d+(?:\\.\\d+)?)px/.exec(this.font)?.[1]); if (title.includes(t) && t.length > 3) { big = Math.max(big, s); low = Math.max(low, y); } return fill.apply(this, arguments); };
            const pkg = {kind: 'noticia', title, summary: 'x', body: [], puntos: []}; S.share(pkg, {escena: {escena: 'oraculo', heroe: '', otros: [], cifra: '', palabra: '', premio: '', deporte: 'futbol'}});
            CanvasRenderingContext2D.prototype.fillText = fill; return [Math.round(big), Math.round(low)]; };
          return {largo: run('Internacionalización, sobreentrenamiento y desgaste emocional explican por qué el Borussia Mönchengladbach se desmorona cada diciembre sin que nadie en la directiva quiera mirarlo de frente ni explicarlo a sus aficionados'),
            normal: run('El descenso sí es una posibilidad real para el United')}; }""")
        assert got['largo'][0] >= 42 and got['largo'][1] < 786 and got['normal'][0] >= 70, got


def test_missing_ranks():
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        page.fill('#rdText', 'Power Rankings NFL\n1. 49ers: invictos\n2. Bills: sólidos\n3. Chiefs: vivos')
        page.click('text=Preparar publicación')
        page.wait_for_selector('.rd-question')
        text = page.inner_text('.rd-question')
        assert 'Faltan los puestos 4, 5, 6, 7, 8, 9, 10' in text, text
        assert not page.is_visible('text=Seguir así')
        assert not page.errors, page.errors


def test_news_with_photo_and_networks():
    with page_for(setup(), dark=False) as page:
        page.wait_for_selector('#rdText')
        page.click('.rd-chip >> text=Noticia')
        page.fill('#rdText', 'Los 49ers extienden a su coordinador defensivo hasta 2029\n\nLa franquicia aseguró la continuidad del plan defensivo tras cuatro victorias seguidas.\n\nEl vestidor pidió continuidad: el plan funciona incluso sin el quarterback titular.\n\nPara nosotros es la firma más importante del año en San Francisco.')
        page.set_input_files('#rdPhoto', str(ROOT / 'assets/cam-login-arch-night-20261023.jpg'))
        page.wait_for_selector('.rd-photo-thumb')
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 5")
        assert page.input_value('.rd-card input >> nth=0') == 'Los 49ers extienden a su coordinador defensivo hasta 2029'
        no_overflow(page, 'noticia 390 día')
        shot(page, 'redaccion-noticia-preview-390-dia')
        page.uncheck('.rd-net:has-text("TikTok") input')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        assert p['kind'] == 'noticia' and p['category'] == 'NFL', (p['kind'], p['category'])
        assert sorted(p['networks']) == ['instagram', 'twitter'] and len(p['images']['instagram']) == 5 and 'tiktok' not in p['images']
        assert p['aviso'] == []
        assert p['body'].startswith('<p>La franquicia aseguró') and p['summary'].startswith('La franquicia aseguró')
        assert len(page.evaluate('window.__fake.uploads')) == 7
        assert not page.errors, page.errors


def claude_function(body):
    if body.get('accion') == 'preparar':
        return 200, {'ok': True, 'modelo': 'claude-sonnet-5-5', 'paquete': {
            'kind': 'opinion', 'falta': None, 'sport': 'nfl', 'title': 'Mahomes no está en declive: está solo',
            'kicker': 'Opinión NFL', 'summary': 'El problema de Kansas City no es su quarterback.',
            'body': [{'tipo': 'parrafo', 'texto': 'Nadie en esta liga hace más con menos.'}, {'tipo': 'subtitulo', 'texto': 'La línea'},
                     {'tipo': 'parrafo', 'texto': 'El problema está en la línea ofensiva, no en el brazo.'}],
            'puntos': ['Nadie hace más con menos.', 'El problema es la línea, no el brazo.', 'Denle armas y vuelve a ser el mejor.'],
            'pregunta': '¿Estás de acuerdo?', 'x': 'Mahomes no está en declive: está solo.',
            'instagram': 'MAHOMES NO ESTÁ EN DECLIVE\n\nEstá solo.\n\n#CAMSports #NFL', 'tiktok': 'Mahomes está solo #CAMSports'}}
    return 400, {'ok': False, 'error': '?'}


def test_claude_opinion():
    with page_for(setup(claude=True), width=1280, function=claude_function) as page:
        page.wait_for_selector('#rdText')
        assert page.is_visible('text=La Redacción escribe la nota')
        assert page.is_checked('input[name=rdModo][value=nota]')
        page.fill('#rdText', 'quiero decir que mahomes no está en declive, que está solo, que la línea es el problema')
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 5")
        assert page.calls[-1]['accion'] == 'preparar' and page.calls[-1]['autor'] == 'Eduard Carrera'
        assert page.calls[-1]['modo'] == 'nota'
        assert page.input_value('#rdTextX') == 'Mahomes no está en declive: está solo.\n\n{enlace}'
        # 31 dic: sin el hashtag de la marca; los de la nota primero y hasta cinco.
        assert page.input_value('#rdTextIg').endswith('camsports.github.io\n\n#NFL #NFLMexico #FutbolAmericano #Football'), page.input_value('#rdTextIg')
        assert page.input_value('#rdTextTt').startswith('Mahomes está solo\n\n👉') and 'CAMSports' not in page.input_value('#rdTextTt')
        no_overflow(page, 'opinión 1280')
        shot(page, 'redaccion-opinion-preview-1280')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        assert p['kind'] == 'opinion' and p['sport'] == 'nfl'
        # 15 dic: la opinión se publica como noticia (HTML del lector de noticias).
        assert p['body'] == '<p>Nadie en esta liga hace más con menos.</p><h3>La línea</h3><p>El problema está en la línea ofensiva, no en el brazo.</p>', p['body']
        assert not page.errors, page.errors


def test_social_off_and_access():
    with page_for(setup(social=False)) as page:
        page.wait_for_selector('#rdText')
        assert page.is_visible('text=sin conectar: solo se publica en la web')
        page.fill('#rdText', PR_TEXT)
        page.click('text=Preparar publicación')
        page.wait_for_selector('.rd-nets')
        assert page.eval_on_selector_all('.rd-net input', 'els => els.every(e => e.disabled && !e.checked)')
        assert page.is_visible('text=Las redes no están conectadas')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        assert p['networks'] == [] and p['images'] == {}
        assert len(page.evaluate('window.__fake.uploads')) == 1
        assert not page.errors, page.errors
    with page_for(setup(user=False)) as page:
        page.wait_for_selector('.rd-login')
        page.fill('#rdUser', 'eduardcarrera00'); page.fill('#rdPass', 'secreta123')
        page.click('.rd-login button')
        page.wait_for_selector('#rdText')
        assert page.calls[0] == {'action': 'login', 'username': 'eduardcarrera00', 'password': 'secreta123'}
    with page_for(setup(editor=False)) as page:
        page.wait_for_selector('text=solo para los administradores')
        assert not page.is_visible('#rdConnectionsButton')


def test_connections_dialog():
    def fn(body):
        return (200, {'ok': True, 'servicio': body.get('servicio')}) if body.get('accion') == 'conectar' else (400, {})
    with page_for(setup(), function=fn) as page:
        page.wait_for_selector('#rdText')
        assert page.is_visible('text=Escritura: sin conectar')
        page.click('#rdConnectionsButton')
        page.wait_for_selector('.rd-dialog[open] >> text=Cloudflare · gratis')
        assert page.inner_text('.rd-connection >> nth=0').startswith('Cloudflare · gratis')
        assert 'opcional, de pago' in page.inner_text('.rd-connection >> nth=2')
        cf = page.locator('.rd-connection >> nth=0')
        cf.locator('input >> nth=0').fill('xyz')
        cf.locator('text=Guardar').click()
        page.wait_for_selector('text=El Account ID son 32 letras y números.')
        cf.locator('input >> nth=0').fill('0123456789abcdef0123456789abcdef')
        cf.locator('input >> nth=1').fill('cf-token-' + 'x' * 30)
        page.evaluate("window.__fake.estado.cloudflare = true; window.__fake.estado.imagenes = true")
        cf.locator('text=Guardar').click()
        page.wait_for_selector('text=Conectado ✓')
        assert page.calls[-1] == {'accion': 'conectar', 'servicio': 'cloudflare', 'cuenta': '0123456789abcdef0123456789abcdef', 'clave': 'cf-token-' + 'x' * 30}
        page.wait_for_selector('text=Escritura: conectada (gratis)')
        assert page.is_visible('text=La Redacción escribe la nota')
        assert not page.errors, page.errors


def test_free_writer_only():
    with page_for(setup(cloudflare=True), function=claude_function) as page:
        page.wait_for_selector('#rdText')
        page.fill('#rdText', 'mahomes está solo, la línea es el problema')
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 5")
        assert [c['accion'] for c in page.calls][:1] == ['preparar']
        assert not page.is_visible('text=Preparado en modo guiado')
        assert not page.errors, page.errors


def test_free_writer_fallback():
    """13 dic: si la escritura gratis no contesta (502 con «respaldo», cupo agotado o la
    red), la página no se queda en el error: prepara con el texto del admin y lo avisa."""
    for status, out, expect in [
        (502, {'ok': False, 'error': 'La escritura gratis no respondió a tiempo. Inténtalo otra vez.', 'respaldo': True}, 'no respondió esta vez'),
        (429, {'ok': False, 'error': 'Se acabó el cupo gratis de hoy en Cloudflare.'}, 'Se acabó el cupo gratis de hoy para redactar'),
    ]:
        def fn(body, status=status, out=out):
            if body.get('accion') == 'preparar':
                return status, out
            return claude_function(body)
        with page_for(setup(cloudflare=True), function=fn) as page:
            page.wait_for_selector('#rdText')
            page.fill('#rdText', 'Los Chiefs ya no son los de antes\nMahomes está solo y la línea no lo protege.\n\nLa directiva no fichó receptores.\n\nCon Mahomes nunca hay que darlos por muertos.')
            page.click('text=Preparar publicación')
            page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 5")
            assert page.is_visible('text=' + expect), expect
            assert not page.is_visible('text=Preparado en modo guiado')
            assert not page.is_visible('text=La escritura gratis no respondió')
            assert page.calls[0]['accion'] == 'preparar'
            no_overflow(page, 'respaldo ' + str(status))
            shot(page, f'redaccion-respaldo-{status}')
            page.click('.rd-bar >> text=Publicar')
            page.wait_for_selector('.rd-done', timeout=20000)
            p = page.evaluate('window.__fake.published')
            assert p['title'] == 'Los Chiefs ya no son los de antes', p['title']
            assert 'La directiva no fichó receptores.' in p['body'], p['body']
            assert not page.errors, page.errors


def test_guided_parser_spoken():
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        out = page.evaluate("""() => window.camRedaccion._guided(
          'power rankings de la semana 9\\nnúmero uno los Niners que siguen invictos\\nel dos Buffalo, sólidos\\ntercero los Jefes', '')""")
        assert out['kind'] == 'power_rankings' and out['edition'] == 'Semana 9'
        assert [t and t['id'] for t in out['teams'][:3]] == ['SF', 'BUF', 'KC'], out['teams'][:3]
        assert out['teams'][0]['frase'] == 'Que siguen invictos', out['teams'][0]


def test_literal_mode_keeps_words():
    texto = 'Mahomes no está en declive: está solo\n\nNadie en esta liga hace más con menos, eh, de verdad.\n\nLa línea ofensiva es el problema.'
    with page_for(setup(claude=True), function=claude_function) as page:
        page.wait_for_selector('#rdText')
        page.check('input[name=rdModo][value=literal]')
        page.fill('#rdText', texto)
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 5")
        assert page.calls[-1]['modo'] == 'literal'
        assert page.evaluate("localStorage.getItem('cam_redaccion_modo')") == 'literal'
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        # Claude propuso otro texto; la nota lleva lo que se escribió.
        assert p['body'] == '<p>Nadie en esta liga hace más con menos, eh, de verdad.</p><p>La línea ofensiva es el problema.</p>', p['body']
        assert p['title'] == 'Mahomes no está en declive: está solo'
        assert not page.errors, page.errors


def ready(page, fotos=5):
    page.wait_for_function(f"document.querySelector('#rdCoverImg')?.src.startsWith('blob:') && document.querySelectorAll('#rdStrip img').length === {fotos}", timeout=20000)


def scene(page):
    return page.evaluate('window.camRedaccion._artSource().escena')


def test_portada():
    """24 dic: «que el título cree la imagen» y «que se note que son de nosotros»."""
    with page_for(setup(claude=True), function=claude_function) as page:
        page.wait_for_selector('#rdText')
        page.fill('#rdText', 'mahomes está solo, la línea es el problema')
        page.click('text=Preparar publicación')
        ready(page)
        page.wait_for_selector('#rdArtBar >> text=hecho con el título')
        first = scene(page)
        assert first['heroe'] == 'Mahomes' and first['deporte'] == 'nfl', first
        no_overflow(page, 'portada 390')
        shot(page, 'redaccion-portada-390')
        # Cambiar el título cambia el dibujo, los nombres y la cifra.
        src = page.get_attribute('#rdCoverImg', 'src')
        page.fill('#rdTitle', 'Los Jets siguen sin ganar: 0-14 y contando')
        page.wait_for_function("s => document.querySelector('#rdCoverImg').src !== s", arg=src)
        d = scene(page)
        assert (d['escena'], d['heroe'], d['cifra']) == ('cuesta', 'Jets', '0-14'), d
        # Los nombres a mano mandan; el hueco enseña lo que salió solo.
        page.click('#rdArtEdits summary')
        assert page.get_attribute('#rdArt-heroe', 'placeholder') == 'Jets'
        page.fill('#rdArt-heroe', 'Nueva York'); page.fill('#rdArt-otros', 'Bills, Dolphins')
        d = scene(page)
        assert d['heroe'] == 'Nueva York' and d['otros'] == ['Bills', 'Dolphins'] and d['escena'] == 'cuesta', d
        page.fill('#rdArt-heroe', ''); page.fill('#rdArt-otros', '')
        # «Otro dibujo» pasa por los que van con el título, sin repetir, y vuelve al primero.
        seen, total = [scene(page)['escena']], len(scene(page)['escenas'])
        for _ in range(total):
            page.click('#rdArtBar >> text=Otro dibujo'); seen.append(scene(page)['escena'])
        assert total >= 3 and len(set(seen[:-1])) == total and seen[-1] == seen[0], seen
        page.click('#rdArtBar >> text=Quitarlo'); page.wait_for_selector('#rdArtBar >> text=Poner el dibujo')
        assert page.evaluate('window.camRedaccion._artSource()') == {}
        page.click('#rdArtBar >> text=Poner el dibujo'); page.wait_for_selector('#rdArtBar >> text=Quitarlo')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        # La web lleva la escena sola; X (y el enlace), la foto con el logo y el título.
        assert p['cover_url'].endswith('/nota.jpg') and [u.rsplit('/', 1)[1] for u in p['images']['twitter']] == ['compartir.jpg'], p['images']['twitter']
        assert p['cover_url'].rsplit('/', 1)[0] == p['images']['twitter'][0].rsplit('/', 1)[0]
        assert len(page.evaluate('window.__fake.uploads')) == 12
        assert not page.errors, page.errors


UNITED = ('El inicio de la era de Pochettino en el Manchester United ha sido agridulce. El United es último en la Premier League con 11 puntos en 16 partidos.\n\n'
          'Del 27 de diciembre al 10 de febrero enfrentarán 12 partidos en 45 días: Chelsea en FA Cup, Bayern Múnich y Villarreal en Champions, y Liverpool en Old Trafford.\n\n'
          'El equipo comete errores graves en defensa y no tiene gol. El descenso sí es una posibilidad real para el United.')


TITULOS = [  # título, entradilla, escena, escudo
    ('El monopolio del QB en el MVP: temporadas históricas recientes que merecieron más peso', '', 'trono', 'QB'),
    ('El descenso sí es una posibilidad real para el United', 'Último con 11 puntos y 12 partidos en 45 días.', 'caida', 'United'),
    ('Cruz Azul, merecido bicampeón del fútbol mexicano', '', 'campeon', 'Cruz Azul'),
    ('Soldier Field, enero y una ciudad encendida: por qué para Chicago significa más el #1 de la NFC', 'Los Chicago Bears quieren cerrar en casa.', 'estadio', 'Chicago'),
    ('Lamine Yamal se lesiona y el Barça tiembla', '', 'herida', 'Lamine'),
    ('¿Llegará el Arsenal a la final de la Champions?', 'El PSG espera.', 'oraculo', 'Arsenal'),
    ('Rashford llega al Barcelona para quedarse', '', 'viaje', 'Rashford'),
    ('Josh Allen vs. Lamar Jackson: quién es mejor en enero', '', 'duelo', 'Allen'),
    ('Modric dice adiós', '', 'despedida', 'Modric'),
    ('Saquon Barkley y las 2,005 yardas que nadie vio venir', '', 'record', 'Barkley'),
    ('El VAR volvió a decidir el Clásico', '', 'juicio', ''),
    ('12 partidos en 45 días: el calendario que puede hundir al City', '', 'calendario', 'City'),
    ('Por qué el Balón de Oro debería ser de Pedri', 'Raphinha y Lamine tienen argumentos.', 'balanza', 'Pedri'),
    ('Liverpool se salva del descenso en el último minuto', '', 'ascenso', 'Liverpool'),
    ('El Inter no está en crisis', '', 'anfora', 'Inter'),
    ('Tres cosas que aprendimos de la semana 15', 'Rams, Bills y Packers mandaron un mensaje.', 'anfora', 'semana 15'),
    ('Pogacar gana otra vez el Tour de Francia', '', 'campeon', 'Pogacar'),
    ('Una nota cualquiera', '', 'anfora', '')]


def test_art_sport():
    """21 dic: una nota del Manchester United salió con un balón de americano. El deporte lo
    decide el texto si no deja dudas. 24 dic: la escena y los nombres, el título."""
    said = {'sport': 'nfl', 'title': 'El descenso sí es una posibilidad real para el United'}
    def fn(body):
        if body.get('accion') == 'preparar':
            return 200, {'ok': True, 'modelo': 'x', 'paquete': {'kind': 'opinion', 'summary': 'Resumen.', 'portada': {'escena': 'campeon', 'heroe': 'Arsenal', 'otros': []},
                'body': [{'tipo': 'parrafo', 'texto': 'Uno de los párrafos de la nota.'}], 'puntos': ['Primera idea de la nota.', 'Segunda idea de la nota.'], **said}}
        return claude_function(body)
    with page_for(setup(claude=True), function=fn) as page:
        page.wait_for_selector('#rdText')
        def prepare(text):
            page.fill('#rdText', text); page.click('text=Preparar publicación'); page.wait_for_selector('#rdArtBar >> text=Otro dibujo', timeout=15000)
        now = lambda: [scene(page)[k] for k in ('deporte', 'escena', 'heroe')]
        # El modelo dice NFL, un título y otro equipo; el texto es del descenso del United.
        prepare(UNITED)
        assert page.evaluate('window.camRedaccion._state().pkg.sport') == 'futbol' and now() == ['futbol', 'caida', 'United'], now()
        page.click('#rdArtBar >> text=Otro dibujo')
        assert now()[1] != 'caida'
        # Volver y preparar otra nota: su propio dibujo, desde el primero.
        page.click('.rd-bar >> text=Volver'); page.wait_for_selector('#rdText')
        said.update(sport='futbol', title='Los Bears, campeones otra vez')
        prepare(BEARS)
        assert page.evaluate('window.camRedaccion._state().pkg.sport') == 'nfl' and now() == ['nfl', 'campeon', 'Bears'], now()
        # El admin cambia el deporte: el mismo dibujo con otro balón.
        page.select_option('.rd-field:has(label:text-is("Deporte")) select', 'futbol')
        assert now() == ['futbol', 'campeon', 'Bears'], now()
        page.click('.rd-bar >> text=Publicar'); page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        assert p['sport'] == 'futbol' and len(p['images']['twitter']) == 1 and p['cover_url'].endswith('/nota.jpg'), p
        teams = [{'id': i, 'name': n} for i, n in NFL + CLUBS]
        read = lambda pkg: page.evaluate("([p, t]) => window.CamRedaccionPortadas.leer(p, t)", [pkg, teams])
        for title, summary, want, hero in TITULOS:
            got = read({'title': title, 'summary': summary})
            assert (got['escena'], got['heroe']) == (want, hero), (title, got)
        assert read({'title': 'Cruz Azul, merecido bicampeón'})['veces'] == 2
        # Un equipo no es rival de sí mismo, y lo que propone el modelo tiene que estar en la nota.
        assert read({'title': 'Chicago merece más respeto', 'summary': 'Los Chicago Bears ganaron otra vez.'})['otros'] == []
        got = read({'title': 'Esto no lo vio nadie', 'summary': 'La noche de Toluca.', 'portada': {'escena': 'trono', 'heroe': 'Tigres', 'otros': ['Pumas']}})
        assert (got['escena'], got['heroe'], got['otros']) == ('trono', 'Toluca', []), got
        # El lector de deportes, con textos de los de verdad.
        for text, sport in [('Cruz Azul ha sido el equipo más constante de los últimos años en la Liga MX', 'futbol'),
                            ('Al equipo de la NFL que mejor le puede caer el primer sembrado es a los Chicago Bears', 'nfl'),
                            ('El futbol americano colegial tiene nuevo dueño: Ohio State', 'colegial'),
                            ('Alcaraz ganó el US Open con su mejor tenis', 'tenis'), ('Pogacar gana otra vez el Tour de Francia', 'ciclismo'),
                            ('Los Lakers de Doncic mandan en la NBA', 'basquet'), ('Como equipo, nadie los gana', '')]:
            got = page.evaluate('t => window.camRedaccion._readSport(t)', text)
            assert got['sport'] == sport and got['sure'] == bool(sport), (text, got)
        # Todas las escenas con todos los balones, sin nada, con nombres largos y en los tres tamaños:
        # no fallan y no se salen de la foto: en los bordes solo se ve el fondo de montañas (2 ene 2027).
        bad = page.evaluate("""async () => { const P = window.CamRedaccionPortadas, F = window.CamRedaccionSlides.FORMATS, out = [];
          await window.CamRedaccionSlides.prepare({});
          const edge = (cv, x) => cv.getContext('2d').getImageData(x, 0, 1, 1350).data, clean = document.createElement('canvas'); clean.width = 1080; clean.height = 1350; P.fondo(F.post, clean.getContext('2d'));
          const want = {6: edge(clean, 6), 1073: edge(clean, 1073)};
          if (new Set([0, 700, 1349].map(y => want[6].slice(y * 4, y * 4 + 3).join())).size < 3) out.push('fondo liso');
          const datos = [{heroe: '', otros: [], cifra: '', palabra: '', premio: '', veces: 0}, {heroe: 'Borussia Mönchengladbach', otros: ['Wolverhampton Wanderers', 'Real Sociedad', 'Real Betis'], cifra: '1,234 puntos', palabra: 'hundimiento', premio: 'Premier League', veces: 5}];
          for (const deporte of ['futbol', 'nfl', 'tenis', 'basquet', 'ciclismo', 'general']) { await P.cargar(deporte);
            for (const escena of P.escenas) for (const d of datos) { const art = {escena: {...d, escena, deporte}}, pkg = {kind: 'opinion', title: 'Un título de prueba para la portada', author: 'Eduard Carrera'};
              const cv = P.portada(F.post, pkg, art, 1, 5);
              if (deporte === 'futbol') { P.portada(F.tiktok, pkg, art, 1, 5); P.nota(pkg, art); P.compartir(pkg, art); }
              for (const x of [6, 1073]) { const px = edge(cv, x); for (let i = 0; i < px.length; i += 4) if (px[i] !== want[x][i] || px[i + 1] !== want[x][i + 1] || px[i + 2] !== want[x][i + 2]) { out.push([escena, deporte, d.heroe, x, i / 4]); break; } } } }
          return out; }""")
        assert bad == [], bad[:8]
        assert not page.errors, page.errors


MARCO = 'c7baa0e0-2922-4983-84c3-c05335d96354'
ADRIAN = '4380c777-7bc5-4b6c-846d-408070701e3a'


def quiniela_setup():
    games = [
        dict(id='g1', home_id='SF', away_id='MIN', kickoff='2026-12-11T01:15:00Z', status='final', winner_id='MIN', open=False),
        dict(id='g2', home_id='BUF', away_id='KC', kickoff='2026-12-14T18:00:00Z', status='scheduled', winner_id=None, open=True, favorite='BUF'),
        dict(id='g3', home_id='CHI', away_id='GB', kickoff='2026-12-14T18:00:00Z', status='scheduled', winner_id=None, open=True, favorite='GB'),
        dict(id='g4', home_id='DAL', away_id='PHI', kickoff='2026-12-14T21:25:00Z', status='scheduled', winner_id=None, open=True, favorite='PHI')]
    admins = [
        dict(user_id=ME, label='Eduard', picks=dict(g1='MIN', g2='BUF'), prev=dict(won=3, lost=4), week=dict(won=1, lost=0),
             total_before=dict(won=49, lost=18), total_after=dict(won=50, lost=18)),
        dict(user_id=ADRIAN, label='Adrián', picks=dict(g1='SF'), prev=dict(won=0, lost=0), week=dict(won=0, lost=1),
             total_before=dict(won=46, lost=28), total_after=dict(won=46, lost=29)),
        dict(user_id=MARCO, label='Marco', picks={}, prev=dict(won=0, lost=0), week=dict(won=0, lost=0),
             total_before=dict(won=46, lost=13), total_after=dict(won=46, lost=13))]
    q = dict(season=2026, week=14, previous_week=13, weeks=[12, 13, 14, 15], games=games, admins=admins)
    return setup() + """
    F.q = %s; F.elegidas = [];
    F.rpc.cam_redaccion_quiniela = async ({p_week}) => ({data: JSON.parse(JSON.stringify({...F.q, week: p_week || F.q.week})), error: null});
    F.rpc.cam_redaccion_quiniela_elegir = async (a) => { F.elegidas.push(a); return {data: a, error: null}; };
    F.rpc.cam_redaccion_quiniela_records = async (a) => { F.records = a; return {data: {guardados: a.p.length}, error: null}; };
    F.varias = [];
    F.rpc.cam_redaccion_quiniela_elegir_varias = async ({p}) => { F.varias.push(p); return {data: {guardadas: p, saltadas: []}, error: null}; };
    F.rpc.cam_redaccion_publicar_quiniela = async ({p}) => {
      const grupo = p.quiniela?.grupo === true;
      if (grupo && F.falla_grupo) { F.falla_grupo--; return {data: null, error: {message: 'Sin conexión'}}; }
      if (grupo) F.pubg = p; else F.pubq = p;
      const id = 'q0000000-0000-4000-8000-00000000000' + (grupo ? 2 : 1), at = p.social_at || new Date().toISOString();
      F.estado.publicaciones.unshift({id, kind: 'quiniela', title: p.title, author: p.author, link: 'https://camsports.github.io/', created_at: new Date().toISOString(),
        social_at: at, networks: p.networks, undone_at: null, social_cancelled_at: null,
        redes: Object.fromEntries(p.networks.map(n => [n, {status: 'queued', url: null, error: null}]))});
      return {data: {id, link: 'https://camsports.github.io/', networks: p.networks, social_at: at}, error: null};
    };
    """ % json.dumps(q)


def test_quiniela_section():
    with page_for(quiniela_setup() + "localStorage.setItem('cam_redaccion_cancion', 'app');") as page:
        page.wait_for_selector('#rdText')
        page.click('.rd-sections >> text=Quiniela')
        page.wait_for_selector('.rd-q-game')
        assert page.locator('.rd-q-game').count() == 4
        assert page.get_attribute('.rd-q-who [aria-checked=true]', 'aria-checked') == 'true'
        assert page.inner_text('.rd-q-who [aria-checked=true]').startswith('Eduard · 2/4')
        # El partido que ya se jugó no se puede tocar; el resto se guarda al tocar.
        assert page.locator('.rd-q-game').nth(0).locator('button').first.is_disabled()
        page.locator('.rd-q-game').nth(2).locator('button', has_text='GB').click()
        page.wait_for_function('window.__fake.elegidas.length === 1')
        assert page.evaluate('window.__fake.elegidas[0]') == {'p_user': ME, 'p_game': 'g3', 'p_team': 'GB'}
        assert page.get_attribute('.rd-q-game:nth-child(3) button:has-text("GB")', 'aria-pressed') == 'true'
        # Por otro admin.
        page.click('.rd-q-who >> text=Marco')
        page.locator('.rd-q-game').nth(1).locator('button', has_text='KC').click()
        page.wait_for_function('window.__fake.elegidas.length === 2')
        assert page.evaluate('window.__fake.elegidas[1]') == {'p_user': MARCO, 'p_game': 'g2', 'p_team': 'KC'}
        page.wait_for_function("document.querySelector('#rdQPreview')?.src.startsWith('blob:')", timeout=15000)
        size = page.evaluate("(() => { const i = document.querySelector('#rdQPreview'); return [i.naturalWidth, i.naturalHeight]; })()")
        assert size == [1080, 1350], size
        assert page.is_visible('text=Faltan elecciones')
        page.click('summary:has-text("Récords de la imagen")')
        vals = page.eval_on_selector_all('.rd-q-records input', 'els => els.map(e => e.value)')
        assert vals == ['3-4', '49-18', '0-0', '46-28', '0-0', '46-13'], vals
        page.fill('[aria-label="Récord Total de Marco"]', '45-12')
        no_overflow(page, 'quiniela 390')
        shot(page, 'redaccion-quiniela-390')
        page.click('.rd-chips >> text=TikTok · 9:16')
        page.wait_for_function("(() => { const i = document.querySelector('#rdQPreview'); return i && i.naturalHeight === 1920; })()", timeout=15000)
        page.click('text=Publicar en redes')
        page.wait_for_selector('.rd-done', timeout=20000)
        rec = page.evaluate('window.__fake.records')
        assert rec['p_week'] == 13 and {'user_id': MARCO, 'won': 45, 'lost': 12, 'week_won': 0, 'week_lost': 0} in rec['p'], rec
        assert {'user_id': ME, 'won': 49, 'lost': 18, 'week_won': 3, 'week_lost': 4} in rec['p'], rec
        pub = page.evaluate('window.__fake.pubq')
        assert pub['title'] == 'Quiniela NFL · Pronósticos jornada 14' and pub['week'] == 14, pub['title']
        assert pub['title'] not in pub['texts']['tiktok'] and '¿Con quién vas?' in pub['texts']['tiktok']
        assert pub['texts']['instagram'].startswith(pub['title'])
        assert sorted(pub['networks']) == ['instagram', 'tiktok', 'twitter']
        assert pub['aviso'] == []
        assert len(pub['images']['instagram']) == 1 and pub['images']['instagram'] == pub['images']['twitter'] and len(pub['images']['tiktok']) == 1
        assert '{enlace}' in pub['texts']['twitter']
        ups = page.evaluate('window.__fake.uploads')
        assert [u['path'].split('/')[-1] for u in ups] == ['quiniela-post.jpg', 'quiniela-tiktok.jpg'] + [f'grupo-{n}-{i}.jpg' for n in ('ig', 'tt') for i in (1, 2, 3)], ups
        assert not page.is_visible('text=Ver la nota en la web') and not page.is_visible('text=Quitar de la web')
        assert page.is_visible('text=Deshacer redes')
        assert not page.errors, page.errors
    # La imagen sola, para revisarla.
    if SHOTS:
        with page_for(quiniela_setup()) as page:
            page.evaluate("localStorage.setItem('cam_redaccion_seccion', 'quiniela')")
            page.reload(); page.wait_for_function("document.querySelector('#rdQPreview')?.src.startsWith('blob:')", timeout=15000)
            data = page.evaluate("fetch(document.querySelector('#rdQPreview').src).then(r => r.blob()).then(b => new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b); }))")
            (SHOTS / 'quiniela-imagen-post.jpg').write_bytes(base64.b64decode(data.split(',')[1]))


def open_quiniela(page):
    page.wait_for_selector('#rdText')
    page.click('.rd-sections >> text=Quiniela')
    page.wait_for_function("document.querySelectorAll('#rdQGroupStrip img').length === 3", timeout=15000)


def test_quiniela_grupo():
    """23 dic: con la quiniela de los admins sale otra publicación, «¿Ya creaste tu grupo?»."""
    with page_for(quiniela_setup()) as page:
        open_quiniela(page)
        assert page.is_checked('#rdQGroupOn')
        page.wait_for_function("[...document.querySelectorAll('#rdQGroupStrip img')].every(i => i.naturalWidth === 1080 && i.naturalHeight === 1350)")
        no_overflow(page, 'grupo 390')
        shot(page, 'redaccion-quiniela-grupo-390')
        # Deslizar está en los textos, y el de X cabe.
        page.click('summary:has-text("Textos del grupo")')
        assert 'Desliza para ver si les ganas a los admins' in page.input_value('[aria-label="Texto del grupo para Instagram"]')
        page.fill('[aria-label="Texto del grupo para TikTok"]', '¿Y los tuyos? Desliza.')
        page.click('text=Publicar en redes'); page.wait_for_selector('#rdDoneGroup', timeout=20000)
        q, g = page.evaluate('[window.__fake.pubq, window.__fake.pubg]')
        assert g['title'] == '¿Ya creaste tu grupo? Quiniela NFL · Jornada 14' and g['week'] == 14, g['title']
        assert q['social_at'] is None and sorted(g['networks']) == sorted(q['networks'])
        wait = page.evaluate('new Date(window.__fake.pubg.social_at) - Date.now()')
        assert 4 * 60000 < wait <= 5 * 60000, wait
        assert [len(g['images'][n]) for n in ('instagram', 'tiktok', 'twitter')] == [3, 3, 2], g['images']
        assert g['images']['twitter'] == g['images']['instagram'][:2]
        assert g['texts']['tiktok'] == '¿Y los tuyos? Desliza.' and '{enlace}' in g['texts']['twitter']
        assert len(g['texts']['twitter'].replace('{enlace}', 'x' * 23)) <= 280
        assert 'La del grupo' in page.inner_text('#rdDoneGroup')
        no_overflow(page, 'grupo publicado 390'); shot(page, 'redaccion-quiniela-grupo-publicado-390')
        # Se deshace sola, sin tocar la quiniela.
        page.click('text=Deshacer la del grupo'); page.wait_for_function('window.__fake.undone')
        assert page.evaluate('window.__fake.undone.p_id').endswith('2')
        assert not page.errors, page.errors
    # Sin la casilla solo sale la quiniela, y se recuerda.
    with page_for(quiniela_setup()) as page:
        open_quiniela(page)
        page.uncheck('#rdQGroupOn'); assert not page.is_visible('#rdQGroupStrip')
        assert page.evaluate("localStorage.getItem('cam_redaccion_quiniela_grupo')") == 'no'
        page.click('text=Publicar en redes'); page.wait_for_selector('.rd-done', timeout=20000)
        assert page.evaluate('[!!window.__fake.pubq, !!window.__fake.pubg, window.__fake.uploads.length]') == [True, False, 2]
        assert page.locator('#rdDoneGroup').count() == 0
    # Si la del grupo falla, la quiniela ya salió: se dice y se reintenta sola.
    with page_for(quiniela_setup() + 'F.falla_grupo = 1;') as page:
        open_quiniela(page)
        page.click('text=Publicar en redes'); page.wait_for_selector('text=La quiniela salió, pero la del grupo no', timeout=20000)
        page.evaluate('window.__fake.pubq = null')
        page.click('text=Reintentar la del grupo'); page.wait_for_selector('text=Deshacer la del grupo')
        assert page.evaluate('[window.__fake.pubq, window.__fake.pubg.images.instagram.length]') == [None, 3]
        assert not page.errors, page.errors
    # Con la jornada terminada habla en pasado; programada, sale cinco minutos después de la hora elegida.
    with page_for(quiniela_setup() + "for (const g of F.q.games) { g.status = 'final'; g.winner_id = g.home_id; }") as page:
        open_quiniela(page)
        page.click('#rdQGroup summary')
        assert 'les ganaste a los admins' in page.input_value('[aria-label="Texto del grupo para X"]')
        page.check('input[name=rdQWhen] >> nth=1'); page.fill('[aria-label="Hora de las redes"]', '2099-01-01T10:00')
        page.click('.rd-chips >> text=TikTok · 9:16')
        page.wait_for_function("[...document.querySelectorAll('#rdQGroupStrip img')].some(i => i.naturalHeight === 1920)", timeout=15000)
        page.click('text=Publicar en redes'); page.wait_for_selector('#rdDoneGroup', timeout=20000)
        assert page.evaluate('new Date(window.__fake.pubg.social_at) - new Date(window.__fake.pubq.social_at)') == 5 * 60000
        assert not page.errors, page.errors
    # En TikTok, las tres fotos quedan en la zona que no tapa la app.
    with page_for(quiniela_setup()) as page:
        boxes = page.evaluate("""async () => {
            const out = [];
            for (const cv of await CamStandingsShare.adminGroup({week: 16, games: [], admins: [], boxes: []}, 'tiktok')) {
                const {width: w, height: h} = cv, px = cv.getContext('2d').getImageData(0, 0, w, h).data;
                let l = w, r = 0, t = h, b = 0;
                for (let i = 0; i < w * h; i++) { if (px[i * 4] < 150) continue; const x = i % w, y = (i / w) | 0; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
                out.push([l, r, t, b]);
            }
            return out;
        }""")
        assert len(boxes) == 3 and all(l >= 48 and r <= 915 and t >= 350 and b <= 1550 for l, r, t, b in boxes), boxes


ORDER = "[...document.querySelectorAll('#rdRankList .rd-pr-row')].map(r => r.dataset.id)"
MARKS = "[...document.querySelectorAll('#rdRankList .rd-pr-n small')].map(r => r.textContent)"
RANK = "window.camRedaccion._state().rankDraft"
SAVED = "JSON.parse(localStorage.getItem('cam_redaccion_ranking_borrador') || 'null')"


def open_ranking(page, champions=False):
    page.wait_for_selector('#rdText')
    page.click('.rd-sections >> text=Power Rankings')
    page.wait_for_selector('#rdRankList')
    if champions:
        page.click('.rd-chip >> text=Fútbol · Champions')
        page.wait_for_function("document.querySelector('.rd-chip[aria-checked=true]').textContent.includes('Champions')")


def fill_ranking(page, text):
    """Escrito en el cuadro y repartido con el botón."""
    write_box(page, text)
    page.click('text=Separar en los diez')
    page.wait_for_selector('.rd-pr-note .rd-notice')


def write_box(page, text):
    """Como al teclear: poco a poco, sin pegar (pegar reparte solo)."""
    page.evaluate("""t => { const b = document.querySelector('#rdRankText');
      for (const v of [t.slice(0, 20), t]) { b.value = v; b.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertText'})); } }""", text)


def drag_team(page, team, to, touch=False):
    """Arrastra un equipo por su asa hasta el puesto `to` (1–10)."""
    page.evaluate("t => document.querySelector(`[data-id=\"${t}\"]`).scrollIntoView({block: 'center'})", team)
    grip = page.locator(f'[data-id="{team}"] .rd-pr-grip').bounding_box()
    rows = page.evaluate("[...document.querySelectorAll('#rdRankList .rd-pr-row')].map(r => r.getBoundingClientRect().top)")
    at = page.evaluate(ORDER).index(team)
    x, y = grip['x'] + grip['width'] / 2, grip['y'] + grip['height'] / 2
    page.mouse.move(x, y); page.mouse.down()
    page.mouse.move(x, y + (rows[to - 1] - rows[at]) / 2, steps=4)
    page.mouse.move(x, y + (rows[to - 1] - rows[at]), steps=6)


# 23 dic (Eduard: «que sea más fácil para los admins subirlos»): la mesa de los diez.
def test_ranking_section():
    with page_for(setup()) as page:
        open_ranking(page)
        assert page.input_value('#rdRankEdition') == 'Semana 12'
        assert page.evaluate(ORDER) == ['SF', 'BUF', 'CHI', 'DEN', 'JAX', 'DET', 'KC', 'CIN', 'MIN', 'GB']
        assert page.evaluate(MARKS) == ['='] * 10
        assert page.evaluate(SAVED) is None  # sin tocar nada no hay borrador
        # Arrastrar: Detroit del 6 al 2; los demás se recorren y las flechas se ven antes de soltar.
        drag_team(page, 'DET', 2)
        assert page.evaluate(MARKS) == ['=', '−1', '−1', '−1', '−1', '+4', '=', '=', '=', '='], page.evaluate(MARKS)
        page.mouse.up()
        assert page.evaluate(ORDER) == ['SF', 'DET', 'BUF', 'CHI', 'DEN', 'JAX', 'KC', 'CIN', 'MIN', 'GB']
        assert page.evaluate(MARKS)[1] == '+4'
        # Con teclado, desde el asa.
        page.focus('[data-id=DET] .rd-pr-grip'); page.keyboard.press('ArrowDown')
        assert page.evaluate(ORDER)[1:3] == ['BUF', 'DET']
        assert page.evaluate("document.activeElement.closest('li').dataset.id") == 'DET'
        # Tocar un equipo: se escribe ahí mismo; el texto va con el equipo al moverlo.
        page.click('[data-id=SF] .rd-pr-open')
        page.fill('[aria-label="Texto de San Francisco 49ers"]', 'Cuatro triunfos al hilo. La defensa ahoga.')
        page.click('.rd-pr-down')
        assert page.evaluate(ORDER)[:2] == ['BUF', 'SF']
        assert page.input_value('[aria-label="Texto de San Francisco 49ers"]') == 'Cuatro triunfos al hilo. La defensa ahoga.'
        page.click('.rd-pr-up')
        page.click('.rd-pr-next')  # Siguiente: el 2, con el cursor puesto
        assert page.evaluate("document.activeElement.getAttribute('aria-label')") == 'Texto de Buffalo Bills'
        page.keyboard.type('Ganan sin brillar.')
        assert page.inner_text('#rdRankProgress') == '2 de 10 con texto'
        # Cambiar equipo: solo salen los que no están; el que se va deja su sitio.
        page.click('[data-id=GB] .rd-pr-open')
        page.click('text=Cambiar equipo')
        names = page.eval_on_selector_all('.rd-pr-choice > span:last-child', 'els => els.map(e => e.innerText.trim())')
        assert names == ['Los Angeles Rams', 'Philadelphia Eagles', 'Dallas Cowboys', 'Los Angeles Chargers'], names
        page.click('.rd-pr-choice >> text=Los Angeles Rams')
        assert page.evaluate(ORDER)[9] == 'LAR' and page.evaluate(MARKS)[9] == 'Nuevo'
        assert page.inner_text('.rd-pr-leaving') == 'Sale: Green Bay Packers.'
        no_overflow(page, 'ranking 390')
        shot(page, 'redaccion-ranking-390')
        page.click('text=Ver cómo queda')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        pkg = page.evaluate('window.camRedaccion._state().pkg')
        assert pkg['title'] == 'Power Rankings NFL · Semana 12' and pkg['teams'][9]['id'] == 'LAR' and pkg['teams'][9]['move'] == 'new'
        assert pkg['teams'][0]['frase'] == 'Cuatro triunfos al hilo.' and pkg['teams'][0]['texto'] == 'Cuatro triunfos al hilo. La defensa ahoga.'
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        assert p['ranking']['team_ids'] == ['SF', 'BUF', 'DET', 'CHI', 'DEN', 'JAX', 'KC', 'CIN', 'MIN', 'LAR'] and p['ranking']['edition'] == 'Semana 12'
        # Publicado: el borrador se borra y la siguiente empieza limpia.
        assert page.evaluate(SAVED) is None
        page.click('text=Nueva publicación')
        page.wait_for_selector('#rdRankList')  # vuelve a su sección
        assert page.inner_text('#rdRankProgress') == 'Todavía sin textos'
        assert not page.errors, page.errors


GAMES = """
    F.tables.cam_nfl_games = [
      {week: 12, status: 'final', home_id: 'LAC', away_id: 'SF', home_score: 21, away_score: 31, kickoff: '2026-12-18T01:15:00Z'},
      {week: 12, status: 'final', home_id: 'BUF', away_id: 'CHI', home_score: 34, away_score: 28, kickoff: '2026-12-20T01:20:00Z'},
      {week: 12, status: 'tie', home_id: 'KC', away_id: 'DEN', home_score: 13, away_score: 13, kickoff: '2026-12-20T01:20:00Z'},
      {week: 13, status: 'final', home_id: 'GB', away_id: 'SF', home_score: 7, away_score: 10, kickoff: '2026-12-22T01:20:00Z'},
      {week: 13, status: 'final', home_id: 'MIN', away_id: 'DET', home_score: 24, away_score: 27, kickoff: '2026-12-22T01:20:00Z'},
      {week: 14, status: 'scheduled', home_id: 'SF', away_id: 'DAL', home_score: null, away_score: null, kickoff: '2026-12-27T01:20:00Z'}];
"""


def test_ranking_results():
    """NFL: cómo le fue a cada equipo esa semana; si se saltó una semana, propone la última jugada."""
    with page_for(setup() + GAMES) as page:
        open_ranking(page)
        page.wait_for_function("document.querySelector('#rdRankEdition').value === 'Semana 13'")
        subs = page.eval_on_selector_all('.rd-pr-sub', 'els => els.map(e => e.textContent)')
        assert subs[0] == 'Ganó 10-7 a Packers' and subs[5] == 'Ganó 27-24 a Vikings' and subs[8] == 'Perdió 24-27 con Lions' and subs[1] == 'Descansó', subs
        page.fill('#rdRankEdition', 'Semana 12')
        subs = page.eval_on_selector_all('.rd-pr-sub', 'els => els.map(e => e.textContent)')
        assert subs[:4] == ['Ganó 31-21 a Chargers', 'Ganó 34-28 a Bears', 'Perdió 28-34 con Bills', 'Empató 13-13 con Chiefs'], subs
        page.fill('#rdRankEdition', 'Semana 13')
        page.click('[data-id=SF] .rd-pr-open')
        assert page.inner_text('.rd-pr-info') == 'Sigue: Cowboys en casa'
        assert not page.errors, page.errors


def test_ranking_photos():
    """24 dic: qué dicen las seis fotos. La noticia, los resultados, el podio sin destripar y la polémica."""
    photos = """(o) => { const r = window.camRedaccion, s = r._state(), D = 86400000, at = d => new Date(Date.now() + d * D).toISOString();
      s.rankGames = (o.games || []).map(([week, home_id, away_id, home_score, away_score, d]) => ({week, home_id, away_id, home_score, away_score, status: home_score == null ? 'scheduled' : 'final', kickoff: at(d)}));
      if (o.previous) s.estado[o.sport || 'nfl'].team_ids = o.previous;
      const by = Object.fromEntries(s.teams[o.sport || 'nfl'].map(t => [t.id, t]));
      const p = r._rankPhotos({kind: 'power_rankings', sport: o.sport || 'nfl', edition: o.edition || 'Semana 15', fotos: o.fotos,
        teams: o.order.map((id, i) => { const was = (o.previous || []).indexOf(id); return {...by[id], frase: '', texto: (o.texts || {})[id] || '', move: was < 0 ? 'new' : was - i}; })});
      return {titulo: p.gancho.titulo, linea: p.gancho.linea, portada: p.gancho.portada, numero: p.gancho.numero, tops: p.teams.slice(0, 3).map(t => [t.linea, t.resultado, t.proximo]),
        lista: p.teams.slice(3).map(t => t.resultado), row: p.polemica, ask: p.pregunta, summary: p.summary}; }"""
    base = ['SF', 'CHI', 'DEN', 'BUF', 'DET', 'JAX', 'CIN', 'KC', 'MIN', 'GB']
    games = [[15, 'LAC', 'SF', 21, 31, -4], [15, 'BUF', 'CHI', 34, 28, -3], [15, 'LAR', 'CIN', 45, 20, -3], [15, 'KC', 'PHI', 20, 23, -2], [15, 'MIN', 'DET', 24, 27, -3],
             [16, 'DEN', 'BUF', None, None, 2], [16, 'GB', 'SF', None, None, 3]]
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        run = lambda **o: page.evaluate(photos, o)
        order = ['SF', 'BUF', 'DEN', 'CHI', 'DET', 'JAX', 'CIN', 'GB', 'MIN', 'LAR']
        r = run(previous=base, order=order, games=games, texts={'SF': 'Otra semana. Van 5-0 en casa desde octubre (sin Purdy). Más.', 'BUF': 'Cerraron con 25 puntos —casi nada— en la segunda mitad, algo que nadie esperaba después de una primera parte tan floja y tan lenta.'})
        assert r['titulo'] == 'Los Chiefs, fuera del top 10' and r['linea'] == 'Eran octavos. Perdieron 23-20 con los Eagles.' and r['portada'] == '¿Quién entró en su lugar?', r
        assert r['tops'][0][0] == 'Van 5-0 en casa desde octubre' and r['tops'][1][0].startswith('Cerraron con 25 puntos en la segunda mitad'), r['tops']
        assert r['tops'][0][1] == 'Ganó 31-21 a los Chargers' and 'visitan a los Packers' in r['tops'][0][2]
        # El rival que todavía no ha salido va solo con su número; el que ya salió, con su nombre.
        assert r['tops'][2][2].endswith('reciben al número 2') and r['tops'][1][2].endswith('visitan a los Broncos'), r['tops']
        # Los Ángeles tiene dos equipos: van los apodos. El que pierde y no baja es la segunda opción.
        assert r['row']['texto'] == 'Los Rams les ganaron 45-20 a los Bengals y van tres puestos por debajo.' and r['ask'] == '¿Quién está mal puesto?', r['row']
        assert [e['puesto'] for e in r['row']['equipos']] == [7, 10] and r['summary'].startswith('Los Chiefs, fuera del top 10. Eran octavos.')
        r = run(previous=base, order=base, games=[[15, 'MIN', 'DET', 24, 27, -3]])
        assert r['titulo'] == 'El top 10 de la Semana 15' and r['numero'] == '10' and r['row']['texto'] == 'Los Vikings perdieron 27-24 con los Lions y siguen en el 9.', r
        r = run(previous=base, order=['CHI', 'SF', *base[2:]])
        assert r['titulo'] == 'Hay nuevo número uno' and r['numero'] == '1' and r['row']['texto'] == 'El uno y el dos, según CAM Sports.' and r['tops'][0] == ['', '', ''], r
        r = run(previous=base, order=['SF', 'CHI', 'DEN', 'DET', 'JAX', 'CIN', 'BUF', 'KC', 'MIN', 'GB'])
        assert r['titulo'] == 'Los Bills caen tres puestos' and r['linea'] == 'Del 4 al 7.', r
        r = run(previous=base, order=order, games=games, fotos={'titulo': 'Se acabó la dinastía', 'lineas': {'SF': 'Mandan'}, 'polemica': 'Los Rams, décimos.'})
        assert r['titulo'] == 'Se acabó la dinastía' and r['tops'][0][0] == 'Mandan' and r['row']['texto'] == 'Los Rams, décimos.', r
        # Champions: sin resultados; el club, por su nombre.
        r = page.evaluate("""() => { const r = window.camRedaccion, s = r._state(), ids = ['rma', 'bar', 'psg'];
          s.teams.champions = [['psg', 'Paris Saint-Germain'], ['rma', 'Real Madrid'], ['bar', 'Barcelona'], ['bay', 'Bayern München']].map(([id, name]) => ({id, name, logo: ''}));
          const p = r._rankPhotos({kind: 'power_rankings', sport: 'champions', edition: 'Jornada 6', teams: Array.from({length: 10}, (_, i) => { const t = s.teams.champions.find(x => x.id === ids[i]); return t ? {...t, frase: '', texto: '', move: i ? 0 : 1} : {id: '', name: '', move: 0}; })});
          return [p.gancho.titulo, p.gancho.linea, p.teams[0].resultado]; }""")
        assert r == ['Bayern München, fuera del top 10', 'Estaba en el puesto 4.', ''], r
        # Las seis fotos y la portada se dibujan en los dos formatos aunque falten textos y escudos.
        sizes = page.evaluate("""async () => { const S = window.CamRedaccionSlides, s = window.camRedaccion._state(), long = 'Un texto muy largo que el administrador escribió sin mirar el tamaño de la foto. '.repeat(5);
          const pkg = window.camRedaccion._rankPhotos({kind: 'power_rankings', sport: 'nfl', edition: 'Semana 15', fotos: {titulo: long, lineas: {SF: long}, polemica: long}, teams: s.teams.nfl.slice(0, 10).map(t => ({...t, frase: '', texto: '', move: 0}))});
          pkg.pregunta = long; await S.prepare(pkg);
          return [...['post', 'tiktok'].flatMap(f => S.carousel(pkg, f)), S.cover(pkg)].map(c => c.width + 'x' + c.height); }""")
        assert sizes == ['1080x1350'] * 6 + ['1080x1920'] * 6 + ['1600x900'], sizes
        assert not page.errors, page.errors


def test_ranking_photo_fields():
    """Cambiar lo que dicen las fotos: llega a los textos, se guarda al volver a los diez y vacío vuelve a lo automático."""
    with page_for(setup()) as page:
        open_ranking(page)
        fill_ranking(page, PASTE_TEXT.replace('Pittsburgh Steelers', 'Los Angeles Rams'))
        page.click('text=Ver cómo queda')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        assert page.input_value('#rdPhotoHook') == 'Los Packers, fuera del top 10' and page.input_value('#rdPhotoTop3') == 'La defensa sostiene todo', page.input_value('#rdPhotoTop3')
        page.fill('#rdPhotoHook', 'Green Bay se cae'); page.fill('#rdPhotoTop1', 'Nadie les gana'); page.fill('#rdPhotoAsk', '¿Exageramos?')
        no_overflow(page, 'fotos del ranking 390')
        page.click('#rdFoldTexts summary')
        assert page.input_value('#rdTextX').startswith('Green Bay se cae.') and page.input_value('#rdTextTt').startswith('Green Bay se cae. Mira el top 10 swipeando')
        page.click('.rd-bar >> text=Cambiar los diez'); page.wait_for_selector('#rdRankList')
        page.click('text=Ver cómo queda')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        assert [page.input_value('#rdPhoto' + k) for k in ('Hook', 'Top1', 'Ask')] == ['Green Bay se cae', 'Nadie les gana', '¿Exageramos?']
        page.fill('#rdPhotoHook', '')
        assert page.evaluate('window.camRedaccion._state().pkg.gancho.titulo') == 'Los Packers, fuera del top 10'
        assert not page.errors, page.errors


def test_ranking_draft_kept():
    """El borrador sigue ahí al recargar; «Empezar de nuevo» lo borra; avisa si otro publicó antes."""
    with page_for(setup()) as page:
        open_ranking(page)
        page.click('[data-id=SF] .rd-pr-open')
        page.fill('[aria-label="Texto de San Francisco 49ers"]', 'Siguen mandando.')
        page.focus('[data-id=GB] .rd-pr-grip'); page.keyboard.press('ArrowUp')
        page.reload()
        page.wait_for_selector('text=Seguimos donde lo dejaste.')
        assert page.evaluate(ORDER)[8:] == ['GB', 'MIN']
        page.click('[data-id=SF] .rd-pr-open')
        assert page.input_value('.rd-pr-why') == 'Siguen mandando.'
        # Otro admin publicó mientras tanto.
        page.evaluate("""() => { const all = JSON.parse(localStorage.getItem('cam_redaccion_ranking_borrador')); all.nfl.base = 'otro'; window.addEventListener('pagehide', () => localStorage.setItem('cam_redaccion_ranking_borrador', JSON.stringify(all))); }""")
        page.reload()
        page.wait_for_selector('text=se publicó «Week 11»')
        page.click('.rd-pr-note >> text=Empezar de nuevo')
        assert page.evaluate(ORDER)[8:] == ['MIN', 'GB'] and page.inner_text('#rdRankProgress') == 'Todavía sin textos'
        assert page.evaluate(SAVED) is None
        assert not page.errors, page.errors


def test_ranking_preview_back():
    """De la vista previa a la mesa y vuelta: nada de lo cambiado se pierde."""
    with page_for(setup()) as page:
        open_ranking(page)
        fill_ranking(page, PASTE_TEXT.replace('Pittsburgh Steelers', 'Los Angeles Rams'))
        page.click('text=Ver cómo queda')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        assert not page.is_visible('#rdTitle')  # lo que ya está listo va plegado
        shot(page, 'redaccion-ranking-previa-390')
        page.click('#rdFoldNote summary')
        assert '10. Los Angeles Rams' in page.inner_text('.rd-pr-read') and 'Caleb Williams' in page.inner_text('.rd-pr-read')
        page.click('#rdFoldWeb summary')
        page.fill('#rdTitle', 'Los 49ers no sueltan el trono')
        page.click('#rdFoldTexts summary')
        assert page.input_value('#rdTextX').startswith('Los 49ers no sueltan el trono')  # el texto de X sigue al título
        page.fill('#rdTextIg', 'Mi texto de Instagram #CAMSports')
        no_overflow(page, 'ranking previa abierta 390')
        page.click('.rd-bar >> text=Cambiar los diez')
        page.wait_for_selector('#rdRankList')
        page.focus('[data-id=CHI] .rd-pr-grip'); page.keyboard.press('ArrowUp')
        page.click('text=Ver cómo queda')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        pkg = page.evaluate('window.camRedaccion._state().pkg')
        assert pkg['title'] == 'Los 49ers no sueltan el trono' and pkg['texts']['instagram'] == 'Mi texto de Instagram #CAMSports', pkg['texts']
        assert pkg['teams'][0]['id'] == 'CHI' and pkg['texts']['twitter'].startswith('Los 49ers no sueltan el trono. ¿Quién'), pkg['texts']
        assert pkg['summary'].startswith('Los Packers, fuera del top 10.'), pkg['summary']
        # Un título muy corto: el aviso abre lo plegado.
        page.click('#rdFoldWeb summary'); page.fill('#rdTitle', 'Top'); page.click('#rdFoldWeb summary')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('text=El título necesita al menos 5 caracteres.')
        assert page.is_visible('#rdTitle')
        assert not page.errors, page.errors


def test_ranking_dictate():
    """El micrófono del cuadro se apaga al repartir y al cambiar de pantalla."""
    with page_for(setup() + MIC) as page:
        open_ranking(page)
        off = lambda: page.wait_for_function('window.__micOn === false')
        page.click('.rd-pr-box .rd-mic')
        assert page.evaluate('window.__micOn') is True
        page.evaluate("__say('número uno los Bears van en serio', 'número dos los 49ers', 'número tres los Broncos ganan cerrado')")
        page.wait_for_selector('text=Reconozco 3 de 10: Bears, 49ers y Broncos.')
        page.click('text=Separar en los diez'); off()
        page.wait_for_selector('.rd-pr-note .rd-notice')
        assert page.evaluate(ORDER)[:4] == ['CHI', 'SF', 'DEN', 'BUF'] and page.evaluate(RANK + '.nfl.texts.CHI') == 'Van en serio'
        assert page.inner_text('.rd-pr-note').startswith('Puse a Bears, 49ers y Broncos en su puesto. Los demás siguen en su orden.')
        # Lo dictado sin repartir sigue en el cuadro al volver.
        page.click('.rd-pr-box .rd-mic'); page.evaluate("__say('número cuatro Buffalo')")
        page.click('.rd-sections >> text=Notas'); off()
        page.click('.rd-sections >> text=Power Rankings')
        assert page.input_value('#rdRankText') == 'número cuatro Buffalo'
        page.fill('#rdRankText', '')
        # El de un equipo: se guarda con él y se apaga al pasar al siguiente o a otra sección.
        page.click('[data-id=SF] .rd-pr-open'); page.click('.rd-pr-panel .rd-mic')
        page.evaluate("__say('siguen mandando')"); page.click('.rd-pr-next'); off()
        assert page.evaluate(RANK + '.nfl.texts.SF') == 'siguen mandando'
        page.click('.rd-pr-panel .rd-mic'); page.click('.rd-sections >> text=Notas'); off()
        assert not page.errors, page.errors


def test_ranking_paste_button():
    """«Pegar mi texto»: un toque lee lo copiado y lo reparte; si no trae equipos, se queda en el cuadro."""
    with page_for(champions_setup()) as page:
        page.context.grant_permissions(['clipboard-read', 'clipboard-write'])
        open_ranking(page)
        page.evaluate("t => navigator.clipboard.writeText(t)", CHAMPIONS_PASTE)
        page.click('#rdRankPaste')  # está en NFL y pegó el de Champions: se cambia solo
        page.wait_for_selector('text=Listo: los diez en su lugar y con su texto.')
        assert page.evaluate(ORDER) == CHAMPIONS_IDS
        assert page.inner_text('#rdRankProgress') == 'Los diez con su texto'
        page.click('.rd-pr-note >> text=Deshacer')
        assert page.evaluate(ORDER)[0] == '52747' and page.inner_text('#rdRankProgress') == 'Todavía sin textos'
        assert page.input_value('#rdRankText').startswith(CHAMPIONS_PASTE.strip()[:40])  # no se pierde: vuelve al cuadro
        page.fill('#rdRankText', '')
        page.evaluate("navigator.clipboard.writeText('La lista del súper: pan, leche y huevos')")
        page.click('#rdRankPaste')
        page.wait_for_selector('#rdRankHint >> text=no trae equipos')
        assert page.input_value('#rdRankText').startswith('La lista del súper')
        assert not page.errors, page.errors


def test_ranking_box():
    """30 dic: un cuadro a la vista; pegar reparte solo, los textos se ven en su fila y nada se queda fuera."""
    with page_for(setup() + GAMES) as page:
        page.context.grant_permissions(['clipboard-read', 'clipboard-write'])
        open_ranking(page)
        assert page.is_visible('#rdRankText') and page.is_visible('#rdRankPaste') and not page.is_visible('#rdRankSplit')
        # Cada equipo invita a escribir; al tocarlo, el cursor ya está en su explicación y el título sale solo.
        assert page.inner_text('[data-id=SF] .rd-pr-peek') == 'Escribe su explicación'
        assert page.evaluate("(e => e.scrollWidth <= e.clientWidth)(document.querySelector('[data-id=SF] .rd-pr-peek'))"), "la invitación sale cortada"
        page.click('[data-id=SF] .rd-pr-open')
        assert page.evaluate("document.activeElement.getAttribute('aria-label')") == 'Texto de San Francisco 49ers'
        assert 'El título sale solo: «1. San Francisco 49ers».' in page.inner_text('.rd-pr-panel')
        page.keyboard.type('Nadie les mete puntos.'); shot(page, 'redaccion-ranking-equipo-390')
        page.click('[data-id=SF] .rd-pr-open')
        assert page.inner_text('[data-id=SF] .rd-pr-peek') == 'Nadie les mete puntos.'
        page.click('[data-id=SF] .rd-pr-open')  # con texto ya escrito se abre para leerlo, sin teclado
        assert page.evaluate("document.activeElement.className") == 'rd-pr-open'
        page.fill('.rd-pr-why', ''); page.click('[data-id=SF] .rd-pr-open')
        no_overflow(page, 'cuadro vacío 390'); shot(page, 'redaccion-ranking-cuadro-390')
        # Pegar de verdad (Ctrl+V): sin tocar nada más, los diez con su texto y el cuadro limpio.
        page.evaluate("t => navigator.clipboard.writeText(t)", PASTE_TEXT.replace('Pittsburgh Steelers', 'Los Angeles Rams'))
        page.focus('#rdRankText'); page.keyboard.press('Control+V')
        page.wait_for_selector('text=Listo: los diez en su lugar y con su texto.')
        assert page.evaluate(ORDER) == ['SF', 'CHI', 'DEN', 'BUF', 'DET', 'KC', 'JAX', 'CIN', 'MIN', 'LAR']
        assert page.input_value('#rdRankText') == '' and page.inner_text('#rdRankProgress') == 'Los diez con su texto'
        assert page.inner_text('[data-id=KC] .rd-pr-peek') == 'Mahomes saca agua de las piedras.'
        top = page.evaluate("document.querySelector('.rd-pr-note').getBoundingClientRect().top")
        assert 0 < top < 400, top  # queda a la vista
        no_overflow(page, 'cuadro repartido 390'); shot(page, 'redaccion-ranking-repartido-390')
        # Solo el texto de unos pocos, sin número: el orden no se toca.
        fill_ranking(page, 'Lions: Goff no falla en casa.\n\nBears: Caleb manda.')
        assert page.inner_text('.rd-pr-note').startswith('Puse el texto de Lions y Bears. El orden sigue igual.')
        assert page.evaluate(ORDER)[:5] == ['SF', 'CHI', 'DEN', 'BUF', 'DET'] and page.evaluate(RANK + '.nfl.texts.DET') == 'Goff no falla en casa.'
        assert page.evaluate(RANK + '.nfl.texts.KC') == 'Mahomes saca agua de las piedras.'
        # Con número, va a ese puesto y los demás se recorren.
        fill_ranking(page, '1. Broncos: nadie les anota.')
        assert page.evaluate(ORDER)[:4] == ['DEN', 'SF', 'CHI', 'BUF']
        # Lo del cuadro sobrevive a una recarga y no se queda fuera de la nota.
        write_box(page, 'Vikings: J. J. McCarthy ya manda.'); page.wait_for_selector('text=Reconozco 1 de 10: Vikings.')
        page.reload(); page.wait_for_selector('#rdRankList')
        assert page.input_value('#rdRankText') == 'Vikings: J. J. McCarthy ya manda.'
        page.click('text=Ver cómo queda')
        page.wait_for_selector('text=Puse el texto de Vikings.')
        assert page.evaluate(RANK + '.nfl.texts.MIN') == 'J. J. McCarthy ya manda.'
        write_box(page, 'Una semana de locos en la liga.'); page.click('text=Ver cómo queda')
        page.wait_for_selector('#rdRankHint >> text=no trae equipos y no saldría en la nota')
        page.fill('#rdRankText', ''); page.click('text=Ver cómo queda')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        assert page.evaluate("window.camRedaccion._state().pkg.teams.map(t => t.texto)")[4] == 'Goff no falla en casa.'
        assert not page.errors, page.errors


def test_ranking_box_link():
    """«Editar ranking» de la web abre la mesa del deporte que tocaba."""
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        page.goto(page.url.split('#')[0] + '?web=1#power-rankings-champions'); page.wait_for_selector('#rdRankList')
        assert page.inner_text('.rd-chip[aria-checked=true]') == 'Fútbol · Champions' and '#' not in page.url
        assert 'Real Madrid' in page.get_attribute('#rdRankText', 'placeholder')
        assert not page.errors, page.errors


def test_ranking_box_ai():
    """La lectura gratis solo entra si el lector propio no puede; unos pocos equipos no la gastan."""
    def fn(body):
        ids = ['SF', 'BUF', 'CHI', 'DEN', 'JAX', 'DET', 'KC', 'CIN', 'MIN', 'GB']
        return 200, {'ok': True, 'paquete': {'kind': 'power_rankings', 'sport': 'nfl', 'edition': '', 'teams': [{'id': i, 'frase': 'Bien.', 'texto': 'Bien.'} for i in ids]}}
    with page_for(setup(cloudflare=True), function=fn) as page:
        open_ranking(page)
        asked = lambda: [c for c in page.calls if c.get('accion') == 'preparar']
        fill_ranking(page, '1. Broncos: nadie les anota.')
        assert not asked() and page.evaluate(ORDER)[:2] == ['DEN', 'SF']
        fill_ranking(page, 'Esta semana me quedo con San Francisco arriba, después Buffalo, luego Chicago y Denver, y así hasta Green Bay.')
        assert len(asked()) == 1 and page.evaluate(ORDER)[:2] == ['SF', 'BUF']
        assert not page.errors, page.errors


def test_ranking_paste_free():
    """Sin números (como lo escribe Adrián), en un solo renglón dictado y solo el orden."""
    with page_for(setup()) as page:
        open_ranking(page)
        guided = lambda t: page.evaluate("t => window.camRedaccion._guided(t, 'power_rankings_nfl')", t)
        ids = lambda out: [t and t['id'] for t in out['teams']]
        names = ['San Francisco 49ers', 'Denver Broncos', 'Buffalo Bills', 'Chicago Bears', 'Jaguars', 'Kansas City Chiefs', 'Los Bengals', 'Detroit Lions', 'Minnesota Vikings', 'Green Bay Packers']
        want = ['SF', 'DEN', 'BUF', 'CHI', 'JAX', 'KC', 'CIN', 'DET', 'MIN', 'GB']
        body = lambda n: n + '\nLo de ' + n + ' esta semana fue serio, aunque los Bears y los Lions aprietan.\nSegundo párrafo.'
        out = guided('Power rankings semana 12\nQué semana.\n\n' + '\n\n'.join(body(n) for n in names))
        assert ids(out) == want and out['edition'] == 'Semana 12' and out['intro'] == 'Qué semana.', out
        assert out['teams'][3]['texto'].endswith('\n\nSegundo párrafo.') and not out['reversed'], out['teams'][3]
        # Del 10 al 1, sin números: se nota por el ranking vigente.
        out = guided('\n'.join(body(n) for n in reversed(names)))
        assert ids(out) == want and out['reversed'], ids(out)
        # «Equipo: texto» sin número.
        out = guided('49ers: siguen arriba.\nBroncos (12-2): ganan cerrado.\nBills – Allen volvió.')
        assert ids(out)[:3] == ['SF', 'DEN', 'BUF'] and out['teams'][1]['texto'] == 'Ganan cerrado.', out['teams'][:3]
        # Dictado de corrido.
        out = guided('número uno los 49ers siguen siendo el número uno en defensa número dos los Bears que ganaron 3 seguidos en el tercero los Broncos con Bo Nix y número 4 Buffalo')
        assert ids(out)[:4] == ['SF', 'CHI', 'DEN', 'BUF'], out['teams'][:4]
        assert out['teams'][0]['texto'] == 'Siguen siendo el número uno en defensa' and out['teams'][1]['texto'] == 'Que ganaron 3 seguidos', out['teams'][:3]
        # Solo el orden: no toca los textos que ya había y completa con los que estaban.
        page.click('[data-id=KC] .rd-pr-open'); page.fill('.rd-pr-why', 'Mahomes.')
        fill_ranking(page, 'Bears, 49ers, Broncos, Bills, Chiefs, Lions y Rams')
        assert page.evaluate(ORDER) == ['CHI', 'SF', 'DEN', 'BUF', 'KC', 'DET', 'LAR', 'JAX', 'CIN', 'MIN'], page.evaluate(ORDER)
        assert page.evaluate(RANK + '.nfl.texts.KC') == 'Mahomes.'
        note = page.inner_text('.rd-pr-note')
        assert 'los puestos 8, 9 y 10: dejé a Jacksonville Jaguars, Cincinnati Bengals y Minnesota Vikings' in note, note
        # Desde Notas, el botón de Power Rankings trae aquí lo ya escrito.
        page.click('.rd-sections >> text=Notas'); page.fill('#rdText', PASTE_TEXT)
        page.click('.rd-chip >> text=Power Rankings NFL')
        page.wait_for_selector('.rd-pr-note >> text=no reconocí «Pittsburgh Steelers')
        assert page.evaluate(ORDER)[:3] == ['SF', 'CHI', 'DEN']
        assert not page.errors, page.errors


# 17 dic: pegar o dictar el ranking entero (del 10 al 1, con movimientos escritos)
# llena los diez con su explicación; carrusel de 5 fotos y «Guardar las fotos».
PASTE_TEXT = """Power Rankings (Semana 14)
10. Pittsburgh Steelers (Nuevo): entran por la puerta grande tras ganar en Jacksonville.
9. Minnesota Vikings (=) Irregulares pero peligrosos.
8. Cincinnati Bengals (=): Burrow los mantiene vivos.
7. Jacksonville Jaguars (-2): dos derrotas que duelen.
6. Kansas City Chiefs (+1): Mahomes saca agua de las piedras.
5. Detroit Lions (+1): muy sólidos en casa.
4. Buffalo Bills (-2): ganan sin brillar.
3. Denver Broncos (+1): la defensa sostiene todo. Bo Nix ya no regala balones y el calendario que viene es amable.
2. Chicago Bears (+1): Caleb Williams ya juega como franquicia.
Cuatro triunfos seguidos y el ataque más equilibrado de la conferencia.
1. San Francisco 49ers (=): cuatro triunfos al hilo y una defensa que ahoga a cualquiera. Lo hicieron sin Purdy, que es lo que más dice de este equipo."""


def test_ranking_paste():
    with page_for(setup()) as page:
        open_ranking(page)
        fill_ranking(page, PASTE_TEXT)
        # Los Steelers no están en la lista de equipos de la prueba: avisa y deja en el 10 al que ya estaba.
        note = page.inner_text('.rd-pr-note')
        assert 'En el 10 no reconocí «Pittsburgh Steelers' in note and 'dejé a Green Bay Packers' in note, note
        vals = page.evaluate(ORDER)
        assert vals == ['SF', 'CHI', 'DEN', 'BUF', 'DET', 'KC', 'JAX', 'CIN', 'MIN', 'GB'], vals
        assert page.input_value('#rdRankEdition') == 'Semana 14'
        texts = page.evaluate(RANK + '.nfl.texts')
        why = [texts.get(i, '') for i in vals]
        assert why[0].startswith('Cuatro triunfos al hilo') and 'Purdy' in why[0], why[0]
        assert why[1].startswith('Caleb Williams') and 'ataque más equilibrado' in why[1], why[1]
        assert why[6] == 'Dos derrotas que duelen.', why[6]
        assert not any('(' in w for w in why), why
        no_overflow(page, 'ranking pegado 390')
        shot(page, 'redaccion-ranking-pegado-390')
        assert not page.errors, page.errors


def test_ranking_paste_carousel():
    with page_for(setup()) as page:
        open_ranking(page)
        fill_ranking(page, PASTE_TEXT.replace('Pittsburgh Steelers', 'Los Angeles Rams'))
        assert 'Listo: los diez en su lugar y con su texto.' in page.inner_text('.rd-pr-note')
        page.click('text=Ver cómo queda')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        pkg = page.evaluate('window.camRedaccion._state().pkg')
        assert [t['id'] for t in pkg['teams']] == ['SF', 'CHI', 'DEN', 'BUF', 'DET', 'KC', 'JAX', 'CIN', 'MIN', 'LAR']
        assert [t['move'] for t in pkg['teams']] == [0, 1, 1, -2, 1, 1, -2, 0, 0, 'new'], [t['move'] for t in pkg['teams']]
        assert pkg['teams'][2]['texto'].startswith('La defensa sostiene todo.') and pkg['teams'][2]['frase'] == 'La defensa sostiene todo.'
        assert page.evaluate("window.CamRedaccionSlides.plan(window.camRedaccion._state().pkg)") == ['hook', 'list', 'top:3', 'top:2', 'top:1', 'closing']
        if SHOTS:
            for fmt in ('post', 'tiktok'):
                if fmt == 'tiktok':
                    page.click('text=TikTok 9:16')
                    page.wait_for_function("document.querySelectorAll('#rdStrip .rd-slide-tiktok img').length === 6")
                urls = page.eval_on_selector_all('#rdStrip img', """async els => Promise.all(els.map(async e => {
                    const b = await (await fetch(e.src)).blob();
                    return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
                }))""")
                for i, u in enumerate(urls):
                    (SHOTS / f'pr-{fmt}-{i + 1}.jpg').write_bytes(base64.b64decode(u.split(',', 1)[1]))
            cover = page.evaluate("""(async () => { const b = await (await fetch(document.querySelector('#rdCoverImg').src)).blob();
                return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); })()""")
            (SHOTS / 'pr-cover.jpg').write_bytes(base64.b64decode(cover.split(',', 1)[1]))
        # Guardar las fotos: sin hoja de compartir (Chromium de escritorio), se descargan.
        with page.expect_download() as first:
            page.click('#rdSaveSlides')
        assert first.value.suggested_filename.startswith('power-rankings-nfl-semana-14'), first.value.suggested_filename
        page.wait_for_selector('#rdSaveOut >> text=fotos descargadas')
        assert '6 fotos descargadas' in page.inner_text('#rdSaveOut')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        assert page.is_visible('text=Fotos 9:16 · TikTok')
        with page.expect_download() as tall:
            page.click('text=Fotos 9:16 · TikTok')
        assert tall.value.suggested_filename == 'power-rankings-nfl-semana-14-tiktok-1.jpg', tall.value.suggested_filename
        no_overflow(page, 'publicado con fotos 390')
        assert not page.errors, page.errors



# 17 dic (Eduard): el ranking de Champions pegado tal cual de otro sitio, con «## 1. Real
# Madrid» y la explicación debajo, título, entrada y «Fuera del top 10». Antes el lector
# no veía ningún puesto (el «##» delante del número) y lo llenaba el modelo, que no
# copiaba bien las explicaciones del 1 y el 2.
CHAMPIONS_ALL = [('50051', 'Real Madrid'), ('50080', 'Barcelona'), ('52747', 'Paris Saint-Germain'), ('52758', 'Borussia Dortmund'),
                 ('52265', 'Real Betis'), ('52280', 'Arsenal'), ('79946', 'Como'), ('50064', 'Porto'), ('70691', 'Villarreal'),
                 ('50124', 'Atlético de Madrid'), ('52683', 'Aston Villa'), ('7889', 'Liverpool'), ('52919', 'Manchester City'),
                 ('50138', 'Inter'), ('50037', 'Bayern München'), ('50149', 'Sporting CP'), ('50067', 'Galatasaray'), ('59333', 'Bodø/Glimt')]
CHAMPIONS_PASTE = """Power Rankings Champions · 17 de diciembre
El orden mezcla lo hecho en la Champions, la forma del 4 al 14 de diciembre (la jornada 6 y dos jornadas de liga) y el peso de cada equipo en su liga.
## 1. Real Madrid
Es el único con pleno en la Champions y el primer clasificado para octavos. Su gran virtud es atacar el espacio a toda velocidad: en el Emirates aprovechó la línea alta del Arsenal y le ganó 2-4, con doblete de Mbappé. Después le metió cinco al Osasuna. Sube dos puestos.
## 2. Barcelona
Ganó sus tres partidos (4-1 al Celta, 2-1 al City y 0-6 en Málaga) y le saca ocho puntos al Madrid en LaLiga. Se queda segundo solo porque el Madrid no ha perdido ni un punto en Europa.
## 3. Paris Saint-Germain
Sigue invicto en esta Champions. Baja dos puestos por lo de Birmingham: rescató el 1-1 con un cabezazo de Pacho en el 88.
## 4. Borussia Dortmund
Ganó sus tres partidos y es líder de la Bundesliga. Entra al top 10.
## 5. Real Betis
Ganó 5-6 en el campo del Atlético. Sube cinco puestos.
## 6. Arsenal
Cortó seis partidos sin ganar con el 4-1 al Bournemouth. Se mantiene sexto.
## 7. Como
Perdió 2-0 con el Monza. Baja tres puestos. El sábado visita al Milan.
## 8. Porto
Ganó 1-2 en Anfield, su primera victoria de Champions en Inglaterra. Entra al top 10.
## 9. Villarreal
El 3-1 a la Real Sociedad fue su cuarta victoria seguida.
## 10. Atlético de Madrid
Es tercero en LaLiga. Cayó 5-6 en casa con el Betis. En la Champions es 19.º. Entra al top 10.
## Fuera del top 10
Aston Villa, que goleó 6-0 en Coventry; Liverpool, que perdió 1-2 en casa con el Porto; y Bayern, que perdió 3-5 con el Slavia."""
CHAMPIONS_IDS = ['50051', '50080', '52747', '52758', '52265', '52280', '79946', '50064', '70691', '50124']


def champions_setup():
    return setup() + """
    F.tables.champions_clubs = %s;
    F.estado.champions = {id: 'c0000000-0000-4000-8000-000000000001', season: '2026/27', edition: 'Champions + forma · 3 dic',
      team_ids: ['52747', '50080', '50051', '79946', '50138', '52280', '52919', '7889', '50037', '52265']};
    """ % json.dumps([dict(id=i, name=n, logo='', season='2026/27', participating=True) for i, n in CHAMPIONS_ALL])


def test_ranking_paste_formatted():
    with page_for(champions_setup()) as page:
        open_ranking(page, champions=True)
        fill_ranking(page, CHAMPIONS_PASTE)
        assert 'Listo: los diez en su lugar y con su texto.' in page.inner_text('.rd-pr-note')
        vals = page.evaluate(ORDER)
        assert vals == CHAMPIONS_IDS, vals
        assert page.input_value('#rdRankEdition') == 'Jornada 6'
        texts = page.evaluate(RANK + '.champions.texts')
        why = [texts.get(i, '') for i in vals]
        # El 1 y el 2, completos y con las palabras del admin.
        assert why[0].startswith('Es el único con pleno') and 'le metió cinco al Osasuna.' in why[0], why[0]
        assert why[1].startswith('Ganó sus tres partidos') and why[1].endswith('ni un punto en Europa.'), why[1]
        # Lo que sobra: movimientos escritos, «Fuera del top 10», título y entrada.
        joined = ' '.join(why)
        for extra in ('Sube dos puestos', 'Sube cinco puestos', 'Entra al top 10', 'Se mantiene sexto', 'Baja tres puestos', '##',
                      'Fuera del top', 'Aston Villa', 'Bayern', '17 de diciembre', 'El orden mezcla'):
            assert extra not in joined, (extra, why)
        # Una frase que además explica algo se queda.
        assert why[2] == 'Sigue invicto en esta Champions. Baja dos puestos por lo de Birmingham: rescató el 1-1 con un cabezazo de Pacho en el 88.', why[2]
        assert why[6] == 'Perdió 2-0 con el Monza. El sábado visita al Milan.', why[6]
        assert why[9] == 'Es tercero en LaLiga. Cayó 5-6 en casa con el Betis. En la Champions es 19.º.', why[9]
        no_overflow(page, 'ranking champions pegado 390')
        page.click('text=Ver cómo queda')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 6")
        pkg = page.evaluate('window.camRedaccion._state().pkg')
        assert [t['id'] for t in pkg['teams']] == CHAMPIONS_IDS
        assert [t['move'] for t in pkg['teams']] == [2, 0, -2, 'new', 5, 0, -3, 'new', 'new', 'new'], [t['move'] for t in pkg['teams']]
        assert pkg['teams'][0]['frase'] == 'Es el único con pleno en la Champions y el primer clasificado para octavos.'
        assert pkg['intro'].startswith('El orden mezcla') and '17 de diciembre' not in pkg['intro'], pkg['intro']
        html = page.evaluate('window.camRedaccion._articleHtml(window.camRedaccion._state().pkg)')
        assert html.startswith('<p>El orden mezcla') and 'Fuera del top' not in html and 'Aston Villa' not in html, html[:300]
        assert not page.errors, page.errors


def test_ranking_paste_other_formats():
    with page_for(champions_setup()) as page:
        page.wait_for_selector('#rdText')
        guided = lambda text: page.evaluate("t => window.camRedaccion._guided(t, 'power_rankings_champions')", text)
        # Negritas con nota y movimiento detrás; el nombre con guion en el mismo renglón.
        out = guided("**1. Real Madrid — 91,3 (sube 2)**\nPleno en Europa.\n**2. Barcelona (=)**\nNueve de nueve.\n"
                     "3. Paris Saint-Germain: Sigue invicto. Sube dos puestos.\n4. BORUSSIA DORTMUND\nLíder en Alemania.\n"
                     "Fuera del top 10: Aston Villa, Liverpool y Bayern.")
        t = out['teams']
        assert [x and x['id'] for x in t[:4]] == ['50051', '50080', '52747', '52758'], t[:4]
        assert t[0]['texto'] == 'Pleno en Europa.' and t[1]['texto'] == 'Nueve de nueve.', (t[0], t[1])
        assert t[2]['texto'] == 'Sigue invicto.' and t[2]['frase'] == 'Sigue invicto.', t[2]
        assert t[3]['texto'] == 'Líder en Alemania.', t[3]
        # «Bodø/Glimt» se escribe como una palabra: no se come la primera de la explicación.
        out = guided('5. Bodø/Glimt: Ganaron en Lens.')
        assert out['teams'][4]['texto'] == 'Ganaron en Lens.', out['teams'][4]
        assert not page.errors, page.errors


def test_sharper_crests():
    # 17 dic: los escudos de la Champions (70×70 en la base) se piden de 240×240; si ese
    # no llega, el de siempre.
    import io
    from PIL import Image
    png = lambda n: Image.new('RGBA', (n, n), (200, 160, 40, 255))
    def as_bytes(img):
        b = io.BytesIO(); img.save(b, 'PNG'); return b.getvalue()
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        sharper = page.evaluate("u => window.CamRedaccionSlides._test.sharperCrest(u)", 'https://img.uefa.com/imgml/TP/teams/logos/70x70/50051.png')
        assert sharper == 'https://img.uefa.com/imgml/TP/teams/logos/240x240/50051.png', sharper
        nfl = 'https://a.espncdn.com/i/teamlogos/nfl/500/buf.png'
        assert page.evaluate("u => window.CamRedaccionSlides._test.sharperCrest(u)", nfl) == nfl
        cors = {'Access-Control-Allow-Origin': '*'}
        page.route('https://img.uefa.com/**', lambda r: r.fulfill(status=200, content_type='image/png', headers=cors,
                   body=as_bytes(png(240 if '/240x240/' in r.request.url else 70))))
        w = page.evaluate("async u => (await window.CamRedaccionSlides._test.loadCrest(u))?.naturalWidth", 'https://img.uefa.com/imgml/TP/teams/logos/70x70/50051.png')
        assert w == 240, w
        page.unroute('https://img.uefa.com/**')
        page.route('https://img.uefa.com/**', lambda r: r.fulfill(status=404, body='') if '/240x240/' in r.request.url
                   else r.fulfill(status=200, content_type='image/png', headers=cors, body=as_bytes(png(70))))
        w = page.evaluate("async u => (await window.CamRedaccionSlides._test.loadCrest(u))?.naturalWidth", 'https://img.uefa.com/imgml/TP/teams/logos/70x70/50080.png')
        assert w == 70, w
        assert not page.errors, page.errors

def test_quiniela_tiktok_photo():
    # Jornada completa. Medimos la tinta del lienzo, sin depender de las fuentes del sistema.
    with page_for(quiniela_setup()) as page:
        bounds = page.evaluate("""async () => {
            const games = Array.from({length: 16}, (_, id) => ({id, away_id: 'SEA', home_id: 'PHI'}));
            const picks = Object.fromEntries(games.map(g => [g.id, 'SEA']));
            const admins = window.__fake.q.admins.map(a => ({label: a.label, picks}));
            const boxes = ['SEMANA PREVIA', 'TOTAL'].map(s => ({label: ['RÉCORD', s], values: ['11-4', '11-4', '12-3']}));
            const cv = await CamStandingsShare.adminWeek({week: 15, games, admins, boxes}, 'tiktok');
            const {width: w, height: h} = cv;
            const px = cv.getContext('2d').getImageData(0, 0, w, h).data;
            let left = w, right = 0, top = h, bottom = 0;
            for (let i = 0; i < w*h; i++) {
                if (px[i*4] < 150) continue; // descarta el fondo azul
                const x = i % w, y = Math.floor(i / w);
                left = Math.min(x, left); right = Math.max(x, right);
                top = Math.min(y, top); bottom = Math.max(y, bottom);
            }
            return {w, h, left, right, top, bottom};
        }""")
        assert (bounds['w'], bounds['h']) == (1080, 1920), bounds
        # Recorte de la foto en el teléfono, buscador, acciones y descripción.
        assert 350 <= bounds['top'] < 460 and 1450 < bounds['bottom'] <= 1550, bounds
        assert bounds['left'] >= 48 and bounds['right'] <= 915, bounds
        assert bounds['right'] - bounds['left'] >= 800, bounds


def test_quick_quiniela():
    with page_for(quiniela_setup()) as page:
        page.wait_for_selector('#rdText')
        page.click('.rd-sections >> text=Quiniela')
        page.wait_for_selector('.rd-q-game')
        # Favoritos de un toque para Eduard: solo lo que cambia (g2 ya era BUF).
        page.click('text=Favoritos para Eduard')
        page.wait_for_function('window.__fake.varias.length === 1')
        assert page.evaluate('window.__fake.varias[0]') == [
            {'user_id': ME, 'game_id': 'g3', 'team_id': 'GB'}, {'user_id': ME, 'game_id': 'g4', 'team_id': 'PHI'}]
        page.wait_for_selector('text=Listo: Eduard 2.')
        assert page.inner_text('.rd-q-who [aria-checked=true]').startswith('Eduard · 4/4')
        # Texto (como dictado): Marco copia a Eduard pero cambia un partido; Adrián, equipos sueltos.
        page.click('summary:has-text("Escribir o dictar")')
        page.fill('#rdQText', 'Marco igual que Eduard pero los Bears. Adrián: Chiefs, Packers y Eagles')
        page.click('text=Elegir con este texto')
        page.wait_for_function('window.__fake.varias.length === 2')
        items = page.evaluate('window.__fake.varias[1]')
        marco = {i['game_id']: i['team_id'] for i in items if i['user_id'] == MARCO}
        adrian = {i['game_id']: i['team_id'] for i in items if i['user_id'] == ADRIAN}
        assert marco == {'g2': 'BUF', 'g3': 'CHI', 'g4': 'PHI'}, marco   # g1 ya empezó
        assert adrian == {'g2': 'KC', 'g3': 'GB', 'g4': 'PHI'}, adrian
        page.wait_for_selector('#rdQStatus >> text=Listo')
        # «Todos: favoritos» y algo que no se entiende.
        assert page.is_visible('#rdQText')  # sigue abierto
        page.fill('#rdQText', 'todos favoritos')
        page.click('text=Elegir con este texto')
        page.wait_for_selector('#rdQStatus >> text=Listo')
        page.fill('#rdQText', 'mañana vemos')
        page.click('text=Elegir con este texto')
        page.wait_for_selector('.rd-q-tools >> text=No reconocí equipos')
        no_overflow(page, 'quiniela rápida 390')
        shot(page, 'redaccion-quiniela-rapida-390')
        assert not page.errors, page.errors


def improve_function(body):
    if body.get('accion') == 'mejorar':
        return 200, {'ok': True, 'para': body['para'], 'texto': 'MEJORADO ' + body['para'] + ('\n\n{enlace}' if body['para'] == 'twitter' else '')}
    return claude_function(body)


def test_song_and_improve():
    with page_for(setup(cloudflare=True) + "localStorage.setItem('cam_redaccion_cancion', 'app');", function=improve_function) as page:
        page.wait_for_selector('#rdText')
        page.fill('#rdText', 'mahomes está solo, la línea es el problema')
        # Mejorar el texto antes de preparar: se ve cómo quedó y se elige.
        page.click('.rd-compose >> text=✨ Mejorar texto')
        page.wait_for_selector('.rd-compose >> text=Así quedó:')
        assert page.inner_text('.rd-compose .rd-improve-text') == 'MEJORADO nota'
        page.click('.rd-compose >> text=Usar este')
        assert page.input_value('#rdText') == 'MEJORADO nota'
        page.click('.rd-compose >> text=Deshacer')
        assert page.input_value('#rdText') == 'mahomes está solo, la línea es el problema'
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 5")
        # Mejorar el texto de X.
        xbox = page.locator('#rdTextX ~ .rd-improve')
        xbox.locator('text=✨ Mejorar texto').click()
        xbox.locator('text=Usar este').click()
        assert page.input_value('#rdTextX') == 'MEJORADO twitter\n\n{enlace}'
        assert [c['para'] for c in page.calls if c.get('accion') == 'mejorar'] == ['nota', 'twitter']
        # 15 dic: sin opción de canción; las tres redes salen solas y al momento,
        # aunque quede guardada la preferencia vieja «app».
        assert page.locator('input[name=rdSong]').count() == 0
        assert page.is_visible('text=Instagram y TikTok salen solos, sin canción')
        assert page.is_checked('input[name=rdWhen][value=now]') and page.is_visible('text=La web y las redes al momento.')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        assert sorted(p['networks']) == ['instagram', 'tiktok', 'twitter'] and p['aviso'] == [], p['aviso']
        assert p['social_at'] is None and p['texts']['twitter'].startswith('MEJORADO twitter')
        assert not page.is_visible('text=Te llegará un aviso de Buffer')
        assert page.evaluate("localStorage.getItem('cam_redaccion_cancion')") is None
        assert not page.errors, page.errors


STYLE_FAKE = """
    F.estiloStore = {casa: {texto: 'Frases cortas. Tuteamos al lector.', por: 'Adrián', cuando: new Date(Date.now() - 2 * 3600e3).toISOString()}, mio: null};
    F.estiloSaves = [];
    F.rpc.cam_redaccion_estilo = async () => F.estiloFalla ? {data: null, error: {message: 'Failed to fetch'}} : {data: JSON.parse(JSON.stringify(F.estiloStore)), error: null};
    F.rpc.cam_redaccion_estilo_guardar = async ({p_alcance, p_texto}) => {
      F.estiloSaves.push({p_alcance, p_texto});
      if (F.guardarFalla) return {data: null, error: {message: 'El estilo puede tener hasta 2.000 caracteres'}};
      F.estiloStore[p_alcance] = p_texto ? (p_alcance === 'casa' ? {texto: p_texto, por: 'ti', cuando: new Date().toISOString()} : {texto: p_texto, cuando: new Date().toISOString()}) : null;
      return {data: JSON.parse(JSON.stringify(F.estiloStore)), error: null};
    };
"""


def test_writing_style():
    """13 dic: «¿podemos darle un prompt para que siga cierto tipo de escritura?»."""
    for dark in (True, False):
        with page_for(setup(cloudflare=True) + STYLE_FAKE, dark=dark) as page:
            page.wait_for_selector('#rdStyleRow')
            row = page.inner_text('#rdStyleRow')
            assert 'el de CAM Sports' in row and 'Cambiar' in row, row
            page.click('#rdStyleRow >> text=Cambiar')
            page.wait_for_selector('#rdStyleCasa')
            assert page.input_value('#rdStyleCasa') == 'Frases cortas. Tuteamos al lector.'
            assert page.input_value('#rdStyleMio') == ''
            assert 'Lo cambió Adrián hace\u00a02\u00a0h.' in page.inner_text('.rd-dialog'), page.inner_text('.rd-dialog')
            assert page.is_visible('text=nunca inventa datos')
            no_overflow(page, 'estilo')
            shot(page, 'redaccion-estilo-390-' + ('noche' if dark else 'dia'))
            if not dark:
                continue
            # Solo se guarda lo que cambió.
            page.fill('#rdStyleMio', 'Escribo directo, como hablo. Cierro con «A darle, CAM».')
            assert page.inner_text('.rd-style-count >> nth=1').startswith('55 /'), page.inner_text('.rd-style-count >> nth=1')
            page.click('.rd-style-actions >> text=Guardar')
            page.wait_for_selector('text=Guardado ✓')
            assert page.evaluate('window.__fake.estiloSaves') == [{'p_alcance': 'mio', 'p_texto': 'Escribo directo, como hablo. Cierro con «A darle, CAM».'}]
            page.wait_for_function("!document.querySelector('#rdDialog').open")
            assert 'el de CAM Sports y el tuyo' in page.inner_text('#rdStyleRow')
            # Vaciar el de CAM Sports lo quita.
            page.click('#rdStyleRow >> text=Cambiar')
            page.fill('#rdStyleCasa', '')
            page.click('.rd-style-actions >> text=Guardar')
            page.wait_for_function("!document.querySelector('#rdDialog').open")
            assert page.evaluate('window.__fake.estiloSaves[1]') == {'p_alcance': 'casa', 'p_texto': ''}
            assert 'el tuyo' in page.inner_text('#rdStyleRow') and 'CAM Sports' not in page.inner_text('#rdStyleRow')
            # Un error no cierra la ventana ni pierde lo escrito.
            page.evaluate('window.__fake.guardarFalla = true')
            page.click('#rdStyleRow >> text=Cambiar')
            page.fill('#rdStyleCasa', 'Algo nuevo')
            page.click('.rd-style-actions >> text=Guardar')
            page.wait_for_selector('text=El estilo puede tener hasta 2.000 caracteres')
            assert page.evaluate("document.querySelector('#rdDialog').open") and page.input_value('#rdStyleCasa') == 'Algo nuevo'
            assert not page.errors, page.errors
    # Si no se pudo leer el estilo guardado, no deja escribir encima.
    with page_for(setup(cloudflare=True) + STYLE_FAKE + 'F.estiloFalla = true;') as page:
        page.wait_for_selector('#rdStyleRow')
        assert 'sin estilo guardado' in page.inner_text('#rdStyleRow')
        page.click('#rdStyleRow >> text=Añadir')
        page.wait_for_selector('text=No pude cargar el estilo guardado')
        assert page.query_selector('#rdStyleCasa') is None
        assert page.evaluate('window.__fake.estiloSaves') == []
    # Sin quien escriba (modo guiado) no aparece.
    with page_for(setup() + STYLE_FAKE) as page:
        page.wait_for_selector('#rdText')
        assert page.query_selector('#rdStyleRow') is None
        assert not page.errors, page.errors


BEARS = ('Los Bears llegan a la recta final con todo en sus manos\n\n'
         'Chicago tiene marca de 11-3 y depende de sí mismo para ser el primer sembrado de la NFC por primera vez desde 2006. '
         'El domingo recibe a los 49ers en el Soldier Field, un partido que puede decidir la siembra.\n\n'
         'Caleb Williams ha dado estabilidad en la posición de quarterback: lleva seis partidos seguidos sin entregar el balón. '
         'La defensa también respondió y permitió solo 17 puntos por partido en diciembre.\n\n'
         'El calendario ayuda, porque después vienen Lions y Packers en casa. Si ganan dos de tres, el bye de la primera ronda es suyo.\n\n'
         'Para mí, este equipo ya no es una sorpresa: es candidato al Super Bowl. ¿Podrán los Bears sostener el ritmo ante San Francisco?')


def ideas_on_page(page):
    return [page.input_value(f'.rd-field:has(label:text-is("Idea {i}")) textarea') for i in range(1, 7)]


def test_six_ideas():
    """14 dic (Eduard, con captura de Adrián): las ideas del carrusel salen solas del
    texto, hasta 6, en el orden de la nota, y se pueden cambiar o vaciar."""
    # Sin modelo (guiado): 6 frases del admin, las que más dicen, en su orden.
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        page.click('.rd-chip >> text=Noticia')
        page.fill('#rdText', BEARS)
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 8")
        ideas = ideas_on_page(page)
        assert ideas[0].startswith('Chicago tiene marca de 11-3') and ideas[1].startswith('El domingo recibe a los 49ers'), ideas
        assert ideas[2].startswith('Caleb Williams') and ideas[3].startswith('La defensa') and ideas[4].startswith('El calendario'), ideas
        assert ideas[5].startswith('Para mí, este equipo'), ideas
        assert all(len(x) > 0 for x in ideas), ideas
        assert page.inner_text('#rdSlideCount') == '8 fotos'
        # Cada cuadro enseña la idea entera (crece con el texto).
        page.wait_for_function("[...document.querySelectorAll('.rd-idea')].every(b => b.scrollHeight <= b.clientHeight + 2)")
        no_overflow(page, 'seis ideas 390')
        shot(page, 'redaccion-seis-ideas-390')
        # Vaciar la 2.ª y cambiar la 3.ª: salen 5 ideas (7 fotos) y lo cambiado.
        page.fill('.rd-field:has(label:text-is("Idea 2")) textarea', '')
        page.fill('.rd-field:has(label:text-is("Idea 3")) textarea', 'Caleb Williams no entrega el balón desde hace seis partidos.')
        page.press('.rd-field:has(label:text-is("Idea 3")) textarea', 'Enter')
        assert '\n' not in page.input_value('.rd-field:has(label:text-is("Idea 3")) textarea')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 7")
        assert page.evaluate("window.CamRedaccionSlides.plan(window.camRedaccion._state().pkg).length") == 7
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=20000)
        p = page.evaluate('window.__fake.published')
        assert len(p['slides']) == 5 and p['slides'][1] == 'Caleb Williams no entrega el balón desde hace seis partidos.', p['slides']
        assert len(p['images']['instagram']) == 7 and len(p['images']['tiktok']) == 7 and len(p['images']['twitter']) == 1
        assert not page.errors, page.errors

    # Con modelo: si devuelve 3, se completan con la nota hasta 6 sin repetir ni
    # cambiar el orden de las suyas.
    def fn(body):
        if body.get('accion') == 'preparar':
            paras = BEARS.split('\n\n')[1:]
            return 200, {'ok': True, 'modelo': '@cf/mistralai/mistral-small-3.1-24b-instruct', 'paquete': {
                'kind': 'opinion', 'falta': None, 'sport': 'nfl', 'title': 'Los Bears llegan con todo en sus manos', 'kicker': 'Opinión NFL',
                'summary': 'Chicago depende de sí mismo para ser el primer sembrado.',
                'body': [{'tipo': 'parrafo', 'texto': t} for t in paras],
                'puntos': ['Chicago puede ser el primer sembrado de la NFC por primera vez desde 2006.',
                           'Caleb Williams lleva seis partidos seguidos sin entregar el balón.',
                           'Para Eduard, los Bears ya son candidatos al Super Bowl.'],
                'pregunta': '¿Podrán los Bears sostener el ritmo?', 'x': 'Los Bears llegan con todo en sus manos.',
                'instagram': 'Los Bears llegan con todo.\n\n#CAMSports #NFL', 'tiktok': 'Los Bears llegan con todo #CAMSports'}}
        return claude_function(body)
    with page_for(setup(cloudflare=True), function=fn) as page:
        page.wait_for_selector('#rdText')
        page.fill('#rdText', BEARS)
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 8")
        ideas = ideas_on_page(page)
        assert ideas[0].startswith('Chicago puede ser') and ideas[1].startswith('El domingo recibe a los 49ers'), ideas
        assert ideas[2].startswith('Caleb Williams lleva seis') and ideas[3].startswith('La defensa') and ideas[4].startswith('El calendario'), ideas
        assert ideas[5] == 'Para Eduard, los Bears ya son candidatos al Super Bowl.', ideas
        assert not page.errors, page.errors

    # Respuesta real de Mistral (14 dic) con este texto: 6 ideas, pero la 3.ª frase de la
    # nota primero. Salen en el orden de la nota.
    real_body = ['Los Chicago Bears llegan a la recta final de la temporada con una marca de 11-3 y dependen de sí mismos para ser el primer sembrado de la NFC por primera vez desde 2006. El domingo recibirán a los 49ers en el Soldier Field, un partido que podría definir la siembra de la NFC.',
                 'Caleb Williams ha sido clave en la estabilidad de la posición de quarterback. Lleva seis partidos seguidos sin entregar el balón, lo que ha permitido a la defensa responder de manera efectiva. En diciembre, la defensa de los Bears ha permitido solo 17 puntos por partido.',
                 'El calendario también juega a favor de Chicago. Después del partido contra los 49ers, los Bears enfrentarán a los Lions y a los Packers en casa. Si logran ganar dos de los tres partidos restantes, el bye de la primera ronda será suyo.',
                 'Este equipo ya no es una sorpresa: es candidato al Super Bowl. La pregunta es si podrán sostener el ritmo ante San Francisco y mantenerse como líderes de la NFC.']
    real_ideas = ['Caleb Williams lleva seis partidos sin entregar balón.',
                  'Los Bears tienen marca de 11-3 y dependen de sí mismos para ser el primer sembrado de la NFC.',
                  'La defensa de Chicago permitió solo 17 puntos por partido en diciembre.',
                  'Los Bears enfrentan a los 49ers en el Soldier Field.',
                  'El calendario favorece a Chicago: Lions y Packers en casa.',
                  'Los Bears son candidatos al Super Bowl.']
    def real(body):
        if body.get('accion') == 'preparar':
            return 200, {'ok': True, 'modelo': '@cf/mistralai/mistral-small-3.1-24b-instruct', 'paquete': {
                'kind': 'opinion', 'sport': 'nfl', 'title': 'Chicago, líder de la NFC', 'summary': 'Los Bears tienen todo en sus manos.',
                'body': [{'tipo': 'parrafo', 'texto': t} for t in real_body], 'puntos': real_ideas,
                'pregunta': '¿Podrán los Bears sostener el ritmo ante San Francisco?'}}
        return claude_function(body)
    with page_for(setup(cloudflare=True), function=real) as page:
        page.wait_for_selector('#rdText')
        page.fill('#rdText', BEARS)
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 8")
        got = ideas_on_page(page)
        assert got == [real_ideas[i] for i in (1, 3, 0, 2, 4, 5)], got
        assert not page.errors, page.errors

    # Texto corto: no se rellena (con 8 palabras, las 3 del modelo y nada más).
    with page_for(setup(claude=True), function=claude_function) as page:
        page.wait_for_selector('#rdText')
        page.fill('#rdText', 'mahomes está solo, la línea es el problema')
        page.click('text=Preparar publicación')
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 5")
        assert ideas_on_page(page)[3:] == ['', '', ''], ideas_on_page(page)



def test_sin_limite():
    """14 dic (Eduard: «que no haya límite de texto o caracteres»): nada de lo que escriben
    los admins se corta. Solo quedan los límites de las redes, con su contador."""
    largo = ' '.join(f'Los Bears ganaron el partido {i} con una defensa que no dejó respirar a nadie en el Soldier Field.' for i in range(260))
    assert len(largo) > 24000
    idea_larga = ('Caleb Williams lleva seis partidos seguidos sin entregar el balón, la defensa permitió solo 17 puntos por partido en diciembre '
                  'y el calendario cierra con Lions y Packers en casa, así que el primer sembrado de la NFC está en sus manos por primera vez desde 2006.')
    titulo_largo = 'Los Bears llegan a la recta final con todo en sus manos: primer sembrado, bye y un calendario que ayuda en el Soldier Field ante Lions y Packers'
    with page_for(setup()) as page:
        page.wait_for_selector('#rdText')
        assert page.get_attribute('#rdText', 'maxlength') is None
        page.click('.rd-chip >> text=Noticia')
        page.fill('#rdText', titulo_largo + '\n\n' + largo)
        assert len(page.input_value('#rdText')) > 24000
        page.click('text=Preparar publicación')
        page.wait_for_selector('#rdStrip img', timeout=20000)
        for sel in ['.rd-field:has(label:text-is("Título")) input', '.rd-field:has(label:text-is("Entradilla")) textarea',
                    '.rd-field:has(label:text-is("Pregunta del cierre")) input', '.rd-field:has(label:text-is("Idea 1")) textarea']:
            assert page.get_attribute(sel, 'maxlength') is None, sel
        # Título, idea y pregunta largos: se quedan enteros y la foto los dibuja.
        page.fill('.rd-field:has(label:text-is("Título")) input', titulo_largo)
        page.fill('.rd-field:has(label:text-is("Idea 1")) textarea', idea_larga)
        pregunta = '¿Podrán los Bears sostener el ritmo ante San Francisco, Detroit y Green Bay hasta el final de la temporada regular?'
        page.fill('.rd-field:has(label:text-is("Pregunta del cierre")) input', pregunta)
        assert page.input_value('.rd-field:has(label:text-is("Idea 1")) textarea') == idea_larga
        # La foto de la idea no corta: la letra baja hasta que cabe.
        fit = page.evaluate("""() => { const c = document.createElement('canvas').getContext('2d');
            const t = %s; return window.CamRedaccionSlides._fitWrap
              ? window.CamRedaccionSlides._fitWrap(c, t, 900, s => s + 'px serif', 72, 42, 7).lines.join(' ') : null; }""" % json.dumps(idea_larga + ' ' + idea_larga))
        assert fit is not None
        if fit is not None:
            assert '…' not in fit and fit.split() == (idea_larga + ' ' + idea_larga).split(), fit[-80:]
        # Instagram: el único límite es el de la red, con contador.
        page.fill('#rdTextIg', 'Los Bears. ' * 230)
        assert page.inner_text('.rd-field:has(#rdTextIg) .rd-counter').endswith('/ 2,200') or page.inner_text('.rd-field:has(#rdTextIg) .rd-counter').endswith('/ 2200')
        assert 'rd-over' in page.get_attribute('.rd-field:has(#rdTextIg) .rd-counter', 'class')
        ig_on = page.evaluate("window.camRedaccion._state().networks.instagram")
        if ig_on:
            page.click('.rd-bar >> text=Publicar')
            page.wait_for_selector('.rd-form-status .rd-notice', timeout=5000)
            assert 'límite de Instagram' in page.inner_text('.rd-form-status'), page.inner_text('.rd-form-status')
        page.fill('#rdTextIg', 'Los Bears llegan con todo. #CAMSports')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=30000)
        p = page.evaluate('window.__fake.published')
        assert p['title'] == titulo_largo and p['slides'][0] == idea_larga, (p['title'], p['slides'][:1])
        assert len(p['prompt']) > 24000 and len(p['body']) > 24000
        assert not page.errors, page.errors

    # Más largo de lo que lee el modelo: no se le manda; sale con las palabras del admin.
    enorme = 'Los Bears dominan la NFC con una defensa feroz y un ataque paciente. ' * 2300
    assert len(enorme) > 150000
    calls = []
    def fn(body):
        calls.append(body.get('accion'))
        return claude_function(body)
    with page_for(setup(cloudflare=True), function=fn) as page:
        page.wait_for_selector('#rdText')
        page.click('.rd-chip >> text=Opinión')
        page.evaluate("t => { const a = document.querySelector('#rdText'); a.value = t; a.dispatchEvent(new Event('input', {bubbles: true})); }", 'Los Bears mandan\n\n' + enorme)
        page.click('text=Preparar publicación')
        page.wait_for_selector('#rdStrip img', timeout=30000)
        assert 'preparar' not in calls, calls
        assert 'muy largo' in page.inner_text('body')
        assert not page.errors, page.errors


# Notas del partido, pegadas como las escriben los admins: con y sin dos puntos, coma o
# punto en la nota, «Suplentes» a media lista y el entrenador al final con «MVP».
PARTIDO_TEXT = """Joan García: 8.75
A pesar de su inicio irregular, vuelve a ser ese portero al que nada entra

Jules Kounde: 9.15
El fichaje del Barça, volver de esta manera es impresionante

Cubarsí: 9.20
Está muy normalizado lo bueno que es, como roba sin faltas

Eric García 9.00
Tiene unos aires de líder desde la anterior temporada

Gerard Martín 4
No puedes dejar al equipo con 10 tan temprano, se salva que el Barça gana 3-0.

Rodri: 9,75
Lo de este tío es distinto, el Barça se queda con 10 y se pone de central

Olmo 9.85
Desde que llegó ha madurado mucho

Fermín 8.25
Partido correcto, siempre con su buena energía

Adeyemi 8
Hace jugadas maradonianas y luego falla solo ante la portería

Gordon 5.5
No es mal partido, pero tiene que dar algo más

Raphina 10
La sangre fría para pararla en el minuto 1 delante del portero, arte

Suplentes
Cancelo: 8.50
Golazo, pero no le salió casi nada

Pedri:8
De menos a más

Gavi: 5.75
No se encuentra en la cancha

Flick: 10 MVP
Con 10 se inventó a Rodri de central y el Barça ni lo notó
"""


def fill_match(page, text=PARTIDO_TEXT, score=('Barça', '3', 'Real Sociedad', '0'), system='4-2-3-1'):
    page.click('.rd-section-tab:has-text("Partido")')
    page.click('text=Escribir el partido a mano')
    page.click('text=Pegar las notas ya escritas')
    page.click('text=Jornada, frase y firma')
    for key, value in zip(('home', 'hg', 'away', 'ag'), score):
        page.fill('#rdMatch-' + key, value)
    page.fill('#rdPartidoText', text)
    page.get_by_label('Sistema').select_option(system)


def match_plan(page):
    return page.evaluate('window.CamRedaccionPartido.plan(window.camRedaccion._state().pkg)')


def test_partido():
    def fn(body):
        if body.get('accion') == 'mejorar':
            assert body['para'] == 'nota' and '## Joan García' in body['texto'], body
            return 200, {'ok': True, 'texto': body['texto'].replace('al que nada entra', 'al que no le entra nada')}
        return 500, {'ok': False, 'error': 'x'}
    with page_for(setup(cloudflare=True), function=fn) as page:
        fill_match(page)
        page.get_by_label('Competición y jornada').fill('LaLiga, jornada 17')
        page.get_by_label('Frase del título (opcional)').fill('Con diez, y ni lo notó')
        no_overflow(page, 'partido 390')
        shot(page, 'redaccion-partido-escribir')
        page.click('text=Preparar publicación')
        page.wait_for_selector('.rd-slide', timeout=20000)
        pkg = page.evaluate('window.camRedaccion._state().pkg')
        assert pkg['kind'] == 'partido' and len(pkg['players']) == 15, len(pkg['players'])
        by = {p['name']: p for p in pkg['players']}
        assert [p['name'] for p in pkg['players'] if p['role'] == 'suplente'] == ['Cancelo', 'Pedri', 'Gavi'], by
        assert by['Flick']['role'] == 'dt' and by['Flick']['mvp'] and by['Rodri']['grade'] in ('9.75', 9.75), by['Flick']
        best = page.evaluate('window.CamRedaccionPartido.bestOf(window.camRedaccion._state().pkg).map(p => p.name)')
        assert best == ['Raphina', 'Olmo', 'Rodri'], best
        assert match_plan(page) == ['result', 'low', 'back', 'bench', 'front', 'coach', 'podium', 'final']
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 8", timeout=20000)
        assert page.input_value('#rdTitle') == 'Con diez, y ni lo notó: las notas del Barça 3-0 Real Sociedad', page.input_value('#rdTitle')
        # Cambiar de puesto intercambia a los dos, y nunca quedan dos en el mismo.
        page.click('text=Cambiar nombres, notas, puestos o frases')
        page.get_by_label('Puesto de Adeyemi').select_option('ED')
        slots = page.evaluate("window.camRedaccion._state().pkg.players.filter(p => p.role === 'titular').map(p => p.slot)")
        assert len(slots) == 11 and len(set(slots)) == 11, slots
        page.click('text=✨ Mejorar los textos')
        page.wait_for_selector('.rd-improve-done')
        texts = page.evaluate('window.camRedaccion._state().pkg.players.map(p => p.texto)')
        assert 'no le entra nada' in texts[0] and all(texts), texts[0]
        no_overflow(page, 'partido vista previa 390')
        shot(page, 'redaccion-partido-preview')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=60000)
        p = page.evaluate('window.__fake.published')
        assert p['kind'] == 'noticia' and p['category'] == 'Fútbol' and p['ranking'] is None, (p['kind'], p['category'], p['ranking'])
        assert len(p['images']['instagram']) == 8 and len(p['images']['tiktok']) == 8 and len(p['images']['twitter']) == 2, p['images']
        assert 'Raphina' in p['body'] and 'Gerard Martín' in p['body'] and 'no le entra nada' in p['body']
        # La web abre con la cancha y las notas; X, con el resultado y después la pizarra (22 dic).
        assert p['cover_url'].endswith('/nota.jpg') and [u.rsplit('/', 1)[1] for u in p['images']['twitter']] == ['compartir.jpg', 'x-2.jpg'], p['images']['twitter']
        assert p['texts']['twitter'].endswith('{enlace}') and len(page.evaluate('window.__fake.uploads')) == 19
        assert not page.errors, page.errors


def test_partido_otros():
    """Sin suplentes ni entrenador, con muchos medios, y lo que falta por escribir."""
    lines = lambda grades: '\n\n'.join(f'{n}: {g}\nHizo su partido.' for n, g in zip(
        ['Lammens', 'Alexander-Arnold', 'Yoro', 'De Ligt', 'Dorgu', 'Mainoo', 'Bruno', 'Casemiro', 'Mbeumo', 'Cunha', 'Šeško'], grades))
    cases = [
        ('4-3-3', [9, 8.5, 9.5, 8.75, 5, 6, 7, 4, 6.5, 3, 7], ['result', 'low', 'back', 'mid', 'att', 'podium', 'final']),
        ('4-4-2', [6, 6, 6, 6, 5, 9, 5.5, 6, 7.5, 8, 9.5], ['result', 'low', 'back', 'front', 'podium', 'final']),
        ('3-5-2', [6, 6, 6, 5, 6, 7, 8, 'S/C', 9, 9, 6], ['result', 'low', 'back', 'front', 'podium', 'final']),
    ]
    for system, grades, want in cases:
        with page_for(setup()) as page:
            fill_match(page, lines(grades), ('Manchester United', '1', 'Nottingham Forest', '1'), system)
            page.click('text=Preparar publicación')
            if 'S/C' in grades: page.click('text=Seguir y dejarlos sin calificar')
            page.wait_for_selector('.rd-slide', timeout=20000)
            assert match_plan(page) == want, (system, match_plan(page))
            page.wait_for_function(f"document.querySelectorAll('#rdStrip img').length === {len(want)}", timeout=20000)
            page.click('text=TikTok 9:16')
            page.wait_for_function(f"document.querySelectorAll('#rdStrip .rd-slide-tiktok img').length === {len(want)}", timeout=20000)
            assert not page.errors, page.errors
    # Solo diez con nota: avisa y no pasa a la vista previa.
    with page_for(setup()) as page:
        fill_match(page, lines([6] * 10), ('Barça', '3', 'Real Sociedad', '0'))
        page.click('text=Preparar publicación')
        page.wait_for_timeout(500)
        assert not page.query_selector('.rd-slide')
        assert '11' in page.inner_text('body') or 'once' in page.inner_text('body')
        assert not page.errors, page.errors
    # TikTok: todo dentro de la zona que se ve en el teléfono (3:4 del centro).
    with page_for(setup()) as page:
        t = page.evaluate('window.CamRedaccionSlides.kit.FORMATS.tiktok')
        assert t['t'] >= 370 and t['foot'] <= 1530 and t['l'] >= 80 and t['r'] <= 910, t


def test_partido_intriga():
    """23 dic: tres notas de verdad sin nombre en la primera foto, textos que no cuentan el final y pizarra sin pisarse."""
    with page_for(setup()) as page:
        fill_match(page)
        page.click('text=Preparar publicación')
        page.wait_for_selector('.rd-slide', timeout=20000)
        teaser = page.evaluate('window.CamRedaccionPartido.teaserOf(window.camRedaccion._state().pkg).map(p => Number(p.grade))')
        grades = page.evaluate("window.camRedaccion._state().pkg.players.filter(p => p.role !== 'dt' && p.grade).map(p => Number(p.grade))")
        assert len(teaser) == 3 and teaser[1] == max(grades) and teaser[2] == min(grades) and teaser[0] in grades and min(grades) < teaser[0] < max(grades), (teaser, grades)
        texts = page.evaluate('window.camRedaccion._state().pkg.texts')
        for net in ('instagram', 'tiktok', 'twitter'):
            t = texts[net]
            assert t.startswith('FC Barcelona 3-0 Real Sociedad.') and '¿Quiénes fueron las claves del partido?' in t, t
            assert not any(n in t for n in ('Raphina', 'Raphinha', 'Olmo', 'Rodri', 'Flick', 'Gerard')), t
        assert 'Hay dos dieces, un ' in texts['instagram'] and 'uno de los dieces no jugó ni un minuto' in texts['instagram'], texts['instagram']
        bad = page.evaluate("""async () => {
          await window.CamRedaccionSlides.prepare({kind: 'partido'});
          const P = window.CamRedaccionPartido, bad = [], H = 104 / 120;
          const names = ['Lammens', 'Alexander-Arnold', 'Yoro', 'De Ligt', 'Gerard Martín', 'Mainoo', 'Bruno Fernandes', 'Casemiro', 'Mbeumo', 'Fermín López', 'Šeško'];
          for (const formation of P.formations) {
            const slots = P.slotsOf(formation); let turn = 0;
            for (let a = 0; a < 11; a++) for (let b = a + 1; b < 11; b++) for (let c = b + 1; c < 11; c++) {
              if (turn++ % 9) continue;
              const players = slots.map((s, i) => ({name: names[i], grade: [a, b, c].includes(i) ? '9.75' : '7.25', role: 'titular', slot: s.code, frase: 'Hizo su partido y poco más: cumplió atrás y le faltó soltarse con la pelota.'}));
              P.slide({match: {home: 'Barça', away: 'Real Sociedad', hg: '3', ag: '0', comp: '', ours: 'home'}, formation, players, pregunta: '¿A quién le cambias la nota?'}, 'final', 'post', 7, 7);
              const {at, u, y0, y1} = P._test.board(), id = formation + ' ' + [a, b, c].map(i => slots[i].code);
              for (const p of at) {
                const top = p.y + p.w * H + 8 * u, end = top + 28 * u;
                if (p.y < y0 - 2 || end > y1) bad.push(id + ': ' + p.text + ' se sale');
                if (p.size < 14 * u) bad.push(id + ': ' + p.text + ' a ' + Math.round(p.size));
                for (const q of at) if (q !== p && Math.abs(p.x - q.x) < p.name + q.w * .5 - 3 && top < q.y + q.w * H && end > q.y + 8 * u) bad.push(id + ': ' + p.text + ' cae sobre ' + q.text);
              }
            }
          }
          return [bad.length, bad.slice(0, 20)];
        }""")
        assert bad[0] == 0, bad
        assert not page.errors, page.errors


def test_partido_portada():
    """Portada de la web: el once con sus notas, sin pisarse, en todos los sistemas y con cualquier trío de mejores."""
    with page_for(setup()) as page:
        bad = page.evaluate("""async () => {
          await window.CamRedaccionSlides.prepare({kind: 'partido'});
          const P = window.CamRedaccionPartido, {wideLayout, PITCH} = P._test, bad = [];
          const long = ['Alexander-Arnold', 'Gerard Martín', 'Christensen', 'Eric García', 'Lewandowski', 'Szczesny', 'Aubameyang', 'Zubimendi', 'Mkhitaryan', 'Oyarzabal', 'Kvaratskhelia'];
          for (const formation of P.formations) {
            const slots = P.slotsOf(formation);
            for (let a = 0; a < 11; a++) for (let b = a + 1; b < 11; b++) for (let c = b + 1; c < 11; c++) {
              const players = slots.map((s, i) => ({name: long[i], grade: [a, b, c].includes(i) ? '9.75' : '7.25', role: 'titular', slot: s.code}));
              const at = wideLayout({formation, players}), id = formation + ' ' + [a, b, c].map(i => slots[i].code);
              if (at.length !== 11) bad.push(id + ': ' + at.length + ' jugadores');
              if (at[0].w < 116) bad.push(id + ': camiseta de ' + Math.round(at[0].w));
              const box = q => [[q.x - q.half, q.y, q.x + q.half, q.y + q.h], [q.x - q.name, q.y + q.h, q.x + q.name, q.y + q.h + q.line]];
              at.forEach((p, i) => {
                box(p).forEach(r => { if (r[0] < PITCH.l || r[2] > PITCH.r || r[1] < PITCH.t - 2 || r[3] > PITCH.b + 2) bad.push(id + ': fuera ' + p.p.slot); });
                at.slice(i + 1).forEach(q => { for (const r of box(p)) for (const s of box(q)) if (r[0] < s[2] - 1 && s[0] < r[2] - 1 && r[1] < s[3] - 2 && s[1] < r[3] - 2) bad.push(id + ': ' + p.p.slot + ' pisa a ' + q.p.slot); });
              });
            }
          }
          return [bad.length, bad.slice(0, 25)];
        }""")
        assert bad[0] == 0, bad
        assert not page.errors, page.errors


def test_partido_camisetas():
    """31 dic: cada equipo con su camiseta. Todos los de la lista la tienen, dos rivales nunca salen iguales y el uniforme de ESPN llega a la foto."""
    def con_uniforme(path):
        out = espn(path)
        if out and 'summary?event=401882762' in path:
            out['boxscore'] = {'teams': [{'homeAway': 'home', 'team': {'id': '83', 'color': '990000', 'uniform': {'type': 'home', 'color': '0b4ea2', 'alternateColor': 'a50044'}}},
                                         {'homeAway': 'away', 'team': {'id': '89', 'color': '0067b1', 'alternateColor': 'ffffff', 'uniform': {'type': 'third', 'color': '222222', 'alternateColor': 'ffcc00'}}}]}
        return out
    with page_for(setup(), espn=con_uniforme) as page:
        r = page.evaluate("""() => {
          const K = window.CamCamisetas, names = [...new Set([...'abcdefghijklmnopqrstuvwxyz'].flatMap(l => window.CamRedaccionOnce.clubs(l, 999)).map(c => c.name))];
          const none = names.filter(n => !K.known(n)), same = [];
          for (const home of names) for (const away of names) { if (home === away) continue; const [a, b] = K.pair({home, away}); if (K.alike(a, b)) same.push(home + ' - ' + away); }
          const [, levante] = K.pair({home: 'Barça', away: 'Levante'}, {away: {type: 'away', color: '#f2f2f2', alt: '0f4c9c'}}), [casa] = K.pair({home: 'Levante', away: 'Barça'});
          const [raro, nada] = K.pair({home: 'Tudelano', away: 'Un equipo sin datos'}, {home: {type: '', color: 'ff7700', alt: '000000'}});
          return {total: names.length, none, same: same.slice(0, 20), levante: levante.uno, casa: casa.dibujo, raro: raro.uno, nada: nada.uno, forest: K.kitOf('Nottingham Forest', {type: 'third', color: '68b4df'}).uno};
        }""")
        assert r['total'] > 120 and r['none'] == ['Sabah'], (r['total'], r['none'])
        assert not r['same'], r['same']
        # La de siempre manda, aunque ese día jugara con otra; el visitante cambia solo si se parecen.
        assert r['levante'] == '#F2F2F2' and r['casa'] == 'rayas' and r['raro'] == '#FF7700' and r['nada'] == '#F3EBDD' and r['forest'] == '#D8101C', r
        page.click('.rd-section-tab:has-text("Partido")')
        page.click('.rd-chip:has-text("Barça")')
        page.wait_for_selector('.rd-pitch input.rd-tee-grade')
        wear = page.evaluate('window.camRedaccion._state().partido.wear')
        assert wear['away'] == {'type': 'third', 'color': '222222', 'alt': 'ffcc00'} and wear['home']['type'] == 'home', wear
        # Llega al paquete; si se escribe otro rival, el uniforme de antes ya no vale.
        page.focus('[aria-label="Nota de Joan García"]'); page.keyboard.type('87591592098075' + '825985800550950')
        page.click('text=Preparar publicación')
        if page.query_selector('text=Seguir y dejarlos sin calificar'): page.click('text=Seguir y dejarlos sin calificar')
        page.wait_for_selector('.rd-slide', timeout=20000)
        assert page.evaluate('window.camRedaccion._state().pkg.uniforms.away.color') == '222222'
        page.click('text=Volver'); page.wait_for_selector('.rd-pitch')
        page.evaluate("document.querySelector('#rdMatch-away').closest('details').open = true")
        page.fill('#rdMatch-away', 'Getafe')
        page.click('text=Preparar publicación')
        if page.query_selector('text=Seguir y dejarlos sin calificar'): page.click('text=Seguir y dejarlos sin calificar')
        page.wait_for_selector('.rd-slide', timeout=20000)
        assert page.evaluate('window.camRedaccion._state().pkg.uniforms') == {'home': wear['home'], 'away': None}
        assert not page.errors, page.errors


# ESPN de verdad (Bears 21-19 Packers, 25 dic 2026), recortado a lo que lee la página.
NFL_CAJA = {
    'passing': (['C/ATT', 'YDS', 'AVG', 'TD', 'INT', 'SACKS', 'RTG'], [('Caleb Williams', ['16/26', '119', '4.6', '1', '0', '3-13', '85.3'])]),
    'rushing': (['CAR', 'YDS', 'AVG', 'TD', 'LONG'], [("D'Andre Swift", ['17', '59', '3.5', '2', '19']), ('Kyle Monangai', ['12', '49', '4.1', '0', '12']), ('Caleb Williams', ['3', '8', '2.7', '0', '6'])]),
    'receiving': (['REC', 'YDS', 'AVG', 'TD', 'LONG', 'TGTS'], [('Luther Burden III', ['3', '22', '7.3', '0', '14', '3']), ('Colston Loveland', ['3', '22', '7.3', '0', '13', '5']), ("D'Andre Swift", ['2', '17', '8.5', '0', '10', '2']), ('Rome Odunze', ['2', '16', '8.0', '1', '15', '2'])]),
    'defensive': (['TOT', 'SOLO', 'SACKS', 'TFL', 'PD', 'QB HTS', 'TD'], [("D'Marco Jackson", ['7', '2', '0', '0', '0', '0', '0']), ('Jeffery Simmons', ['7', '1', '0', '0', '0', '1', '0']), ('Cam Lewis', ['6', '3', '0', '0', '2', '0', '0']), ('Dillon Thieneman', ['5', '2', '0', '0', '1', '0', '0']), ('Montez Sweat', ['3', '0', '1.5', '0', '0', '4', '0'])]),
    'interceptions': (['INT', 'YDS', 'TD'], [('Dillon Thieneman', ['1', '17', '0']), ('Cam Lewis', ['1', '0', '0'])]),
    'kicking': (['FG', 'PCT', 'LONG', 'XP', 'PTS'], [('Cairo Santos', ['0/0', '0.0', '26', '3/3', '3'])])}
NFL_PLANTILLA = [('Caleb Williams', 'QB'), ("D'Andre Swift", 'RB'), ('Kyle Monangai', 'RB'), ('Luther Burden III', 'WR'), ('Colston Loveland', 'TE'), ('Rome Odunze', 'WR'), ("D'Marco Jackson", 'LB'), ('Jeffery Simmons', 'DT'),
                 ('Cam Lewis', 'CB'), ('Dillon Thieneman', 'S'), ('Montez Sweat', 'DE'), ('Cairo Santos', 'PK'), ('Jaylon Johnson', 'CB'), ('Roschon Johnson', 'RB')]
NFL_GAMES = """(() => { const at = d => new Date(Date.now() - d * 864e5).toISOString(); window.__fake.tables = Object.assign(window.__fake.tables || {}, {cam_nfl_games: [
  {id: '401873141', week: 16, home_id: 'CHI', away_id: 'GB', home_score: 21, away_score: 19, status: 'final', kickoff: at(4)},
  {id: '401873126', week: 15, home_id: 'BUF', away_id: 'CHI', home_score: 34, away_score: 28, status: 'final', kickoff: at(11)},
  {id: '401873999', week: 17, home_id: 'DET', away_id: 'CHI', home_score: null, away_score: null, status: 'scheduled', kickoff: at(-3)}]}); })();"""


def espn_nfl(path):
    who = lambda n: {'id': str(abs(hash(n)) % 10**6), 'displayName': n}
    if path.startswith('football/nfl/summary?event=401873141'):
        box = lambda team, groups: {'team': {'abbreviation': team}, 'statistics': [{'name': k, 'labels': l, 'athletes': [{'athlete': who(n), 'stats': s} for n, s in rows]} for k, (l, rows) in groups.items()]}
        return {'boxscore': {'players': [box('GB', {'passing': (['C/ATT', 'YDS'], [('Jordan Love', ['20/30', '200'])])}), box('CHI', NFL_CAJA)]}}
    if path.startswith('football/nfl/teams/chi/roster'):
        return {'athletes': [{'position': 'todos', 'items': [{**who(n), 'jersey': '1', 'position': {'abbreviation': p}} for n, p in NFL_PLANTILLA]}], 'coach': [{'firstName': 'Ben', 'lastName': 'Johnson'}]}
    return None


def test_partido_nfl():
    """31 dic: las notas del partido también en la NFL, con los jerseys, el campo y los que destacaron ya puestos."""
    with page_for(setup() + NFL_GAMES + MIC, espn=espn_nfl) as page:
        same = page.evaluate("""() => { const K = window.CamCamisetas, ids = window.camRedaccion._state().teams.nfl.map(t => t.name.split(' ').at(-1)), out = [];
          for (const home of ids) for (const away of ids) { if (home === away) continue; if (!K.known(home, 'nfl')) out.push(home); const [a, b] = K.pair({home, away}, null, 'nfl'); if (K.alike(a, b)) out.push(home + ' - ' + away); } return out; }""")
        assert not same, same
        page.click('.rd-section-tab:has-text("Partido")')
        page.click('.rd-sports .rd-chip:has-text("NFL")')
        page.select_option('#rdNflTeam', 'CHI')
        page.wait_for_selector('[aria-label="Nota de Caleb Williams"]')
        assert 'Bears 21-19 Packers' in page.inner_text('.rd-games') and 'Semana 16' in page.inner_text('.rd-games')
        page.wait_for_function("window.camRedaccion._state().partidoNfl.players.some(p => p.name === 'Ben Johnson')")
        got = page.evaluate("window.camRedaccion._state().partidoNfl.players.map(p => [p.name, p.role === 'dt' ? 'dt' : p.code])")
        assert dict(got) == {'Caleb Williams': 'QB', "D'Andre Swift": 'RB', 'Kyle Monangai': 'RB', 'Luther Burden III': 'WR', 'Colston Loveland': 'TE', "D'Marco Jackson": 'LB', 'Jeffery Simmons': 'DL', 'Cam Lewis': 'CB', 'Montez Sweat': 'DL',
                             'Dillon Thieneman': 'S', 'Cairo Santos': 'K', 'Ben Johnson': 'dt'}, got
        text = page.inner_text('.rd-nfl-players')
        assert '16 de 26, 119 yardas, 1 TD' in text and '17 acarreos, 59 yardas, 2 TD · 2 recepciones, 17 yardas' in text and '1.5 capturas' in text and 'extras 3 de 3' in text, text
        no_overflow(page, 'partido nfl 390')
        shot(page, 'redaccion-partido-nfl')
        # Menos de cinco con número: avisa y no pasa.
        page.fill('[aria-label="Nota de Caleb Williams"]', '75'); page.press('[aria-label="Nota de Caleb Williams"]', 'Enter')
        assert page.input_value('[aria-label="Nota de Caleb Williams"]') == '7.5'
        page.click('text=Preparar publicación')
        page.wait_for_selector('text=Pon nota al menos a cinco jugadores.')
        # Dictar: cada nota a su jugador; el que no estaba entra con su posición de la plantilla.
        page.click('text=Dictar notas'); page.wait_for_function('window.__micOn')
        page.evaluate("window.__say('Swift nueve, dos anotaciones y todas las difíciles. Montez Sweat ocho y medio. Jaylon Johnson siete, seguro.')")
        page.wait_for_selector('.rd-heard-notes li')
        page.click('.rd-dialog >> text=Poner las notas')
        notes = "Object.fromEntries(window.camRedaccion._state().partidoNfl.players.filter(p => p.grade).map(p => [p.name, [p.grade, p.code]]))"
        now = page.evaluate(notes)
        assert now == {'Caleb Williams': ['7.5', 'QB'], "D'Andre Swift": ['9', 'RB'], 'Montez Sweat': ['8.5', 'DL'], 'Jaylon Johnson': ['7', 'CB']}, now
        # Pegar: por el apellido, con la posición entre paréntesis y con los rótulos.
        page.evaluate("document.querySelector('#rdPaste').open = true")
        page.fill('#rdNflText', 'Ataque\nLoveland: 8\nAbrió el campo.\n\nDefensa\nThieneman: 9.5 MVP\nLa intercepción que cerró el partido.\nCam Lewis: 5\nLo buscaron toda la tarde.\nT.J. Edwards (LB): 6.5\n\nEspeciales\nCairo Santos: 6\n\nEntrenador\nBen Johnson: 9\nNo le tembló la mano.')
        page.click('text=Preparar publicación')
        page.wait_for_selector('.rd-slide', timeout=20000)
        pkg = page.evaluate('window.camRedaccion._state().pkg')
        by = {p['name']: (p['grade'], p['role'] if p['role'] == 'dt' else p['code'], p['mvp']) for p in pkg['players']}
        assert by == {'Caleb Williams': ('7.5', 'QB', False), "D'Andre Swift": ('9', 'RB', False), 'Montez Sweat': ('8.5', 'DL', False), 'Jaylon Johnson': ('7', 'CB', False), 'Colston Loveland': ('8', 'TE', False),
                      'Dillon Thieneman': ('9.5', 'S', True), 'Cam Lewis': ('5', 'CB', False), 'T.J. Edwards': ('6.5', 'LB', False), 'Cairo Santos': ('6', 'K', False), 'Ben Johnson': ('9', 'dt', False)}, by
        assert match_plan(page) == ['result', 'low', 'def', 'off', 'coach', 'podium', 'final'], match_plan(page)
        assert pkg['sport'] == 'nfl' and pkg['category'] == 'NFL' and pkg['title'] == 'Las notas de los Bears, 21-19 a los Packers', pkg['title']
        for t in pkg['texts'].values():
            assert t.startswith('Bears 21, Packers 19.') and not any(n in t for n in ('Thieneman', 'Swift', 'Sweat', 'Johnson')), t
        assert '#NFL' in pkg['texts']['instagram'] and '#Futbol ' not in pkg['texts']['instagram'] and '#CAMSports' not in pkg['texts']['instagram'], pkg['texts']['instagram']
        page.wait_for_function("document.querySelectorAll('#rdStrip img').length === 7", timeout=20000)
        no_overflow(page, 'partido nfl vista previa')
        page.click('text=TikTok 9:16')
        page.wait_for_function("document.querySelectorAll('#rdStrip .rd-slide-tiktok img').length === 7", timeout=20000)
        page.click('text=Cambiar nombres, notas, puestos o frases')
        page.get_by_label('Puesto de T.J. Edwards').select_option('DL')
        assert not page.query_selector('text=Sistema')
        page.click('.rd-bar >> text=Publicar')
        page.wait_for_selector('.rd-done', timeout=60000)
        p = page.evaluate('window.__fake.published')
        assert p['kind'] == 'noticia' and p['sport'] == 'nfl' and p['category'] == 'NFL' and len(p['images']['instagram']) == 7 and len(p['images']['twitter']) == 2, (p['kind'], p['sport'], p['category'])
        assert '<h3>La defensa</h3>' in p['body'] and '<h3>El ataque</h3>' in p['body'] and '<strong>Dillon Thieneman: 9.5, MVP.</strong>' in p['body'], p['body']
        assert page.evaluate('window.camRedaccion._state().partidoNfl') is None
        # El campo: en cualquier reparto, nadie pisa a nadie ni se sale, en la última foto y en la portada.
        bad = page.evaluate("""async () => {
          const P = window.CamRedaccionPartido, H = 104 / 120, bad = []; await window.CamRedaccionSlides.prepare({kind: 'partido', sport: 'nfl'});
          const names = ['Caleb Williams', 'Jaxon Smith-Njigba', 'Amon-Ra St. Brown', 'Marquez Valdes-Scantling', 'Kenneth Walker III', 'Dante Fowler Jr.', 'Kool-Aid McKinstry', 'Olumuyiwa Fashanu'];
          for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8; b++) { if (a + b < 5) continue; for (const turn of [0, 1, 2]) {
            const players = [...names.slice(0, a).map((name, i) => ({name, code: 'WR', i})), ...names.slice(0, b).map((name, i) => ({name: name + 'z', code: 'LB', i: a + i}))].map(p => ({...p, role: 'titular', grade: (p.i + turn) % 3 ? '7.25' : '9.75', frase: 'Hizo su partido y poco más: cumplió y le faltó soltarse con la pelota.'}));
            players.push({name: 'Ben Johnson', role: 'dt', grade: '9', frase: ''});
            const pkg = {sport: 'nfl', match: {home: 'Buccaneers', away: 'Commanders', hg: '31', ag: '28', comp: '', ours: 'home'}, players, pregunta: '¿A quién le cambias la nota?'};
            for (const draw of [() => P.slide(pkg, 'final', 'post', 7, 7), () => P.slide(pkg, 'final', 'tiktok', 7, 7), () => P.cover(pkg)]) {
              draw(); const {at, u, y0, y1} = P._test.board(), id = a + '+' + b;
              if (at.length !== a + b) bad.push(id + ': ' + at.length);
              for (const p of at) {
                const box = q => [[q.x - q.w * (q.star ? .97 : .5), q.y, q.x + q.w * (q.star ? .97 : .5), q.y + q.w * H], [q.x - q.name, q.y + q.w * H + 4 * u, q.x + q.name, q.y + q.w * (H + .33)]];
                if (p.y < y0 + 10 * u || p.y + p.w * (H + .33) > y1 - 8 * u) bad.push(id + ': ' + p.text + ' se sale');
                if (p.size < 13 * u) bad.push(id + ': ' + p.text + ' a ' + Math.round(p.size / u));
                for (const q of at) if (q !== p) for (const r of box(p)) for (const s of box(q)) if (r[0] < s[2] - 1 && s[0] < r[2] - 1 && r[1] < s[3] - 1 && s[1] < r[3] - 1) bad.push(id + ': ' + p.text + ' pisa a ' + q.text);
              }
            }
          } }
          return [bad.length, [...new Set(bad)].slice(0, 25)];
        }""")
        assert bad[0] == 0, bad
        assert not page.errors, page.errors


# ESPN de verdad (Barça 3-0 Real Sociedad, 19 dic 2026), recortado a lo que lee la página.
ESPN_ONCE = [('1', 'Joan García', 'G'), ('24', 'Eric García', 'CD-L'), ('5', 'Pau Cubarsí', 'CD-R'), ('18', 'Gerard Martín', 'LB'), ('23', 'Jules Koundé', 'RB'), ('16', 'Rodri', 'CM'),
             ('20', 'Dani Olmo', 'LM'), ('7', 'Fermín López', 'RM'), ('11', 'Raphinha', 'F'), ('17', 'Anthony Gordon', 'LF'), ('14', 'Karim Adeyemi', 'RF')]
ESPN_CAMBIOS = ['João Cancelo', 'Pedri', 'Dominik Livakovic', 'Gabriel Jesus', 'Gavi']
ESPN_BANCA = ['Alejandro Balde', 'Xavi Espart', 'Marc Bernal']
ESPN_PLANTILLA = [('Frenkie de Jong', 'M'), ('Lamine Yamal', 'F'), ('Roony Bardghji', 'F'), ('Alejandro Balde', 'D'), ('João Cancelo', 'D'), ('Pedri', 'M'), ('Gavi', 'M'), ('Joan García', 'G'), ('Eric García', 'D')]


def espn(path, once=True):
    team = lambda i, name, home, score: {'homeAway': home, 'score': {'displayValue': score} if score else None, 'team': {'id': i, 'displayName': name, 'shortDisplayName': name}}
    event = lambda i, date, slug, state, *t: {'id': i, 'date': date, 'league': {'slug': slug}, 'competitions': [{'status': {'type': {'state': state}}, 'competitors': list(t)}]}
    if path.startswith('all/teams/83/schedule'):
        if 'fixture' in path:
            return {'events': [event('900', '2099-01-02T20:00Z', 'esp.1', 'pre', team('88', 'Espanyol', 'home', ''), team('83', 'Barcelona', 'away', ''))]}
        return {'events': [event('401882762', '2026-12-19T20:00Z', 'esp.1', 'post', team('83', 'Barcelona', 'home', '3'), team('89', 'Real Sociedad', 'away', '0')),
                           event('401938080', '2026-12-15T20:00Z', 'esp.copa_del_rey', 'post', team('3842', 'Real Zaragoza', 'home', '0'), team('83', 'Barcelona', 'away', '2'))]}
    if path.startswith('esp.1/teams/83/roster'):
        return {'athletes': [{'displayName': n, 'position': {'abbreviation': p}} for n, p in ESPN_PLANTILLA]}
    if 'summary?event=401882762' in path:
        man = lambda num, n, pos, starter, entered=False: {'jersey': num, 'starter': starter, 'subbedIn': entered, 'position': {'abbreviation': pos}, 'athlete': {'displayName': n}}
        goal = lambda n, m, kind='goal': {'scoringPlay': True, 'type': {'type': kind}, 'clock': {'displayValue': m}, 'participants': [{'athlete': {'displayName': n}}]}
        change = [{'type': {'type': 'substitution'}, 'participants': [{'athlete': {'displayName': n}}]} for n in ESPN_CAMBIOS]
        roster = [man(*x, True) for x in ESPN_ONCE] + [man('', n, 'SUB', False, True) for n in reversed(ESPN_CAMBIOS)] + [man('', n, 'SUB', False) for n in ESPN_BANCA]
        return {'header': {'league': {'slug': 'esp.1'}, 'competitions': [{'competitors': [{'homeAway': 'home', 'score': '3'}, {'homeAway': 'away', 'score': '0'}]}]},
                'keyEvents': [goal('Raphinha', "1'"), goal('Raphinha', "5'", 'goal---free-kick'), *change, goal('João Cancelo', "51'")],
                'rosters': [{'homeAway': 'home', 'formation': '4-3-3', 'roster': roster if once else []}, {'homeAway': 'away', 'roster': []}]}
    return None


# Un micrófono de mentira: window.__say('…') es lo que «oyó».
MIC = """window.SpeechRecognition = class { constructor(){ window.__mic = this; } start(){ window.__micOn = true; } stop(){ window.__micOn = false; setTimeout(() => this.onend && this.onend(), 0); } };
window.__say = (...parts) => { const res = parts.map(p => Object.assign([].concat(p).map(t => ({transcript: t})), {isFinal: true})); window.__mic.onresult({results: res}); };"""

on_pitch = """() => Object.fromEntries(window.camRedaccion._state().partido.players.filter(p => p.role === 'titular').map(p => [p.slot, p.name]))"""
on_notes = """() => Object.fromEntries(window.camRedaccion._state().partido.players.filter(p => p.grade).map(p => [p.name, p.grade]))"""


def test_partido_cancha():
    """Un toque en el equipo trae el once de su último partido; se pone el número en cada camiseta."""
    with page_for(setup() + MIC, espn=espn) as page:
        page.click('.rd-section-tab:has-text("Partido")')
        no_overflow(page, 'cancha vacía')
        page.click('.rd-chip:has-text("Barça")')
        page.wait_for_selector('.rd-pitch input.rd-tee-grade')
        assert page.evaluate(on_pitch) == {'POR': 'Joan García', 'LD': 'Jules Koundé', 'DFC1': 'Pau Cubarsí', 'DFC2': 'Eric García', 'LI': 'Gerard Martín', 'MCD': 'Rodri', 'MC1': 'Fermín López', 'MC2': 'Dani Olmo',
                                          'ED': 'Karim Adeyemi', 'EI': 'Anthony Gordon', 'DC': 'Raphinha'}, page.evaluate(on_pitch)
        assert 'Barça 3-0 Real Sociedad' in page.inner_text('.rd-games') and 'LaLiga' in page.inner_text('.rd-games')
        d = page.evaluate('window.camRedaccion._state().partido')
        assert d['match']['goals'] == 'Raphinha 1’ y 5’ · João Cancelo 51’' and d['match']['hg'] == '3' and d['match']['ours'] == 'home', d['match']
        assert [p['name'] for p in d['players'] if p['role'] == 'suplente'] == ESPN_CAMBIOS
        assert [p['name'] for p in d['players'] if p['role'] == 'dt'] == ['Flick']
        # Solo teclas: «875» es 8.75 y pasa solo al siguiente; con Enter también se avanza.
        page.focus('[aria-label="Nota de Joan García"]')
        page.keyboard.type('875915920')
        page.keyboard.type('9'); page.keyboard.press('Enter'); page.keyboard.type('4'); page.keyboard.press('Enter')
        page.keyboard.type('9,75'); page.keyboard.type('825985'); page.keyboard.type('8'); page.keyboard.press('Enter'); page.keyboard.type('55'); page.keyboard.press('Enter'); page.keyboard.type('10')
        got = page.evaluate(on_notes)
        assert got == {'Joan García': '8.75', 'Jules Koundé': '9.15', 'Pau Cubarsí': '9.2', 'Eric García': '9', 'Gerard Martín': '4', 'Rodri': '9.75', 'Fermín López': '8.25', 'Dani Olmo': '9.85', 'Karim Adeyemi': '8',
                       'Anthony Gordon': '5.5', 'Raphinha': '10'}, got
        assert 'Los 11 tienen nota' in page.inner_text('.rd-tally')
        assert page.evaluate("document.activeElement.getAttribute('aria-label')") == 'Nota de João Cancelo'
        page.keyboard.type('850')
        # El texto de uno, dictado en su cuadro.
        page.click('.rd-spot-name:has-text("Raphinha")')
        page.click('#rdNote .rd-mic'); page.evaluate("__say('La sangre fría para pararla en el minuto 1')"); page.click('#rdNote .rd-mic')
        assert page.input_value('#rdNote textarea') == 'La sangre fría para pararla en el minuto 1'
        page.click('#rdNote .rd-chip:has-text("MVP")')
        no_overflow(page, 'cancha 390')
        shot(page, 'redaccion-partido-cancha')
        # En los nueve sistemas, ninguna camiseta tapa a otra ni se sale de la cancha.
        for system in ['4-2-3-1', '4-4-2', '4-1-4-1', '4-3-1-2', '3-5-2', '3-4-3', '5-3-2', '5-4-1', '4-3-3']:
            page.select_option('.rd-system', system)
            bad = page.evaluate('''() => { const f = document.querySelector('.rd-pitch').getBoundingClientRect(), t = [...document.querySelectorAll('.rd-pitch .rd-tee')].map(n => n.getBoundingClientRect());
              const out = t.filter(r => r.left < f.left || r.right > f.right || r.top < f.top || r.bottom > f.bottom).length;
              return out + t.filter((a, i) => t.some((b, j) => j > i && a.left < b.right - 4 && b.left < a.right - 4 && a.top < b.bottom - 4 && b.top < a.bottom - 4)).length; }''')
            assert page.locator('.rd-pitch .rd-tee').count() == 11 and bad == 0, (system, bad)
        # Se cierra y se vuelve a abrir: sigue ahí.
        page.wait_for_timeout(500); page.reload(); page.wait_for_selector('.rd-pitch input.rd-tee-grade')
        assert page.evaluate(on_notes)['Raphinha'] == '10' and 'Seguimos donde lo dejaste' in page.inner_text('body')
        page.click('text=Preparar publicación')
        page.wait_for_selector('.rd-slide', timeout=20000)
        pkg = page.evaluate('window.camRedaccion._state().pkg')
        assert [p['name'] for p in pkg['players'] if p['role'] == 'suplente'] == ['João Cancelo'], 'los suplentes sin número no salen'
        assert [p['name'] for p in pkg['players'] if p['mvp']] == ['Raphinha'] and not [p for p in pkg['players'] if p['role'] == 'dt']
        assert pkg['title'] == 'Las notas del Barça 3-0 Real Sociedad'
        assert not page.errors, page.errors


def test_partido_dictado():
    """La alineación y las notas, dictadas sin comas y con los nombres mal oídos."""
    with page_for(setup() + MIC, espn=lambda p: espn(p, once=False)) as page:
        page.click('.rd-section-tab:has-text("Partido")')
        page.click('.rd-chip:has-text("Barça")')
        page.wait_for_selector('text=todavía no tiene alineación')
        assert page.locator('.rd-empty').count() == 11
        shot(page, 'redaccion-partido-sin-once')
        page.click('text=Dictar alineación')
        assert page.evaluate('window.__micOn') is True, 'el micrófono arranca solo'
        # Android repite lo dicho en cada resultado y propone varias; vale la que reconoce más nombres.
        page.evaluate("__say('joan garcía', 'joan garcía cancelo cubar sí erik garcía balde', ['pero y y ga vi y de yon', 'pedri gavi y de jong'], 'la mina yamal raphinha y fermín suplentes marc bernal entrenador hansi flick')")
        assert 'Entendí 1' in page.inner_text('.rd-heard')
        shot(page, 'redaccion-partido-dictar')
        no_overflow(page, 'dictar')
        page.click('text=Poner en la cancha >> visible=true')
        page.wait_for_function('window.__micOn === false')  # al cerrar deja de escuchar
        got = page.evaluate(on_pitch)
        assert got['POR'] == 'Joan García' and got['LD'] == 'João Cancelo' and got['DFC2'] == 'Eric García' and got['LI'] == 'Alejandro Balde' and got['MC2'] == 'Frenkie de Jong', got
        roles = page.evaluate("window.camRedaccion._state().partido.players.filter(p => p.role !== 'titular').map(p => p.role + ':' + p.name)")
        assert 'dt:Flick' in roles and 'suplente:Marc Bernal' in roles, roles
        # Un cambio suelto no borra lo demás.
        page.click('text=Dictar alineación'); page.evaluate("__say('lateral izquierdo gavi')"); page.click('text=Poner en la cancha >> visible=true')
        assert page.evaluate(on_pitch)['LI'] == 'Gavi' and page.evaluate(on_pitch)['POR'] == 'Joan García'
        # Notas: nombre, número y lo que piensa; un «10» dentro del texto no abre jugador.
        page.click('text=Dictar notas')
        page.evaluate("__say('juan garcía ocho setenta y cinco muy seguro cancelo nueve quince golazo raphinha un 10 mvp con 10 jugadores corrió por todos flick nueve y medio')")
        shot(page, 'redaccion-partido-dictar-notas')
        page.click('text=Poner en la cancha >> visible=true')
        p = {x['name']: x for x in page.evaluate('window.camRedaccion._state().partido.players')}
        assert p['Joan García']['grade'] == '8.75' and p['Joan García']['texto'] == 'Muy seguro' and p['João Cancelo']['texto'] == 'Golazo'
        assert p['Raphinha']['grade'] == '10' and p['Raphinha']['mvp'] and p['Raphinha']['texto'] == 'Con 10 jugadores corrió por todos' and p['Flick']['grade'] == '9.5', p['Raphinha']
        # Faltan notas: avisa y deja seguir.
        page.click('text=Preparar publicación')
        page.wait_for_selector('text=Seguir y dejarlos sin calificar')
        # Solo los números, del portero al delantero.
        page.click('text=Dictar notas'); page.evaluate("__say('8 7 6 seis y medio 5 9 75 8 7 6 5 10')"); page.click('text=Poner en la cancha >> visible=true')
        got = page.evaluate("(() => { const d = window.camRedaccion._state().partido; return window.CamRedaccionOnce.order(d).slice(0, 11).map(p => p.grade); })()")
        assert got == ['8', '7', '6', '6.5', '5', '9.75', '8', '7', '6', '5', '10'], got
        page.click('text=Preparar publicación')
        page.wait_for_selector('.rd-slide', timeout=20000)
        assert not page.errors, page.errors


def test_partido_pegar_en_once():
    """Con el once de ESPN puesto, lo pegado va a cada jugador, aunque el nombre venga mal escrito."""
    with page_for(setup() + MIC, espn=espn) as page:
        page.click('.rd-section-tab:has-text("Partido")')
        page.click('.rd-chip:has-text("Barça")'); page.wait_for_selector('.rd-pitch input.rd-tee-grade')
        page.click('text=Pegar las notas ya escritas'); page.fill('#rdPartidoText', PARTIDO_TEXT)
        page.click('#rdPaste >> text=Poner en la cancha')
        p = {x['name']: x for x in page.evaluate('window.camRedaccion._state().partido.players')}
        assert len(p) == 17 and p['Raphinha']['grade'] == '10' and p['Fermín López']['slot'] == 'MC1' and p['Gavi']['role'] == 'suplente' and p['Flick']['mvp'], p.keys()
        # Cambiar de puesto en la cancha.
        page.click('.rd-spot-name:has-text("Gordon")'); page.click('text=Cambiar nombre o puesto')
        page.get_by_label('Puesto', exact=True).select_option('ED')
        assert page.evaluate(on_pitch)['ED'] == 'Anthony Gordon' and page.evaluate(on_pitch)['EI'] == 'Karim Adeyemi'
        page.click('text=Preparar publicación'); page.wait_for_selector('.rd-slide', timeout=20000)
        assert match_plan(page) == ['result', 'low', 'back', 'bench', 'front', 'coach', 'podium', 'final']
        # «Volver» conserva la cancha.
        page.click('.rd-bar >> text=Volver'); page.wait_for_selector('.rd-pitch')
        assert page.evaluate(on_pitch)['ED'] == 'Anthony Gordon'
        assert not page.errors, page.errors


# ---------- Top 10 de jugadores del mundo (29 dic) ----------
ADMINS = [(ME, 'Eduard'), ('4380c777-7bc5-4b6c-846d-408070701e3a', 'Adrián'), ('c7baa0e0-2922-4983-84c3-c05335d96354', 'Marco')]
TOP_E = 'lamine-yamal kylian-mbappe harry-kane pedri vitinha raphinha lionel-messi erling-haaland rodri michael-olise'.split()
TOP_A = 'harry-kane lamine-yamal rodri jude-bellingham erling-haaland kylian-mbappe ousmane-dembele declan-rice pedri vitinha'.split()
TOP_M = 'cristiano-ronaldo harry-kane lamine-yamal lionel-messi khvicha-kvaratskhelia michael-olise vinicius-junior rodri erling-haaland achraf-hakimi'.split()
TOP_PLAN = ['gala', '10-7', '6-4', '3', '2', '1', 'puntos', 'blank']
top_list = lambda page: page.evaluate("(t => t.admins.find(a => a.id === t.who).lista.map(p => p && p.short))(window.camRedaccion._state().top)")
top_base = lambda page, who: page.evaluate("who => window.__fake.top10[who]?.lista", who)


def top_setup(**lists):
    """La base falsa de cam_redaccion_top10; lists: eduard=[ids], adrian=, marco=. Se conserva al recargar."""
    rows = {ADMINS[i][0]: dict(lista=[dict(id=x) for x in lists[k]], cuando='2026-12-29T17:00:00Z', por=None) for i, k in enumerate(('eduard', 'adrian', 'marco')) if k in lists}
    return setup() + """;(() => { const F = window.__fake, admins = %s;
      F.top10 = JSON.parse(sessionStorage.getItem('top10') || 'null') || %s; F.saves = 0;
      F.rpc.cam_redaccion_top10 = async () => F.topDown ? {data: null, error: {message: 'Failed to fetch'}} : ({data: {yo: '%s', admins: admins.map(([user_id, label]) => ({user_id, label, lista: null, cuando: null, por: null, ...JSON.parse(JSON.stringify(F.top10[user_id] || {}))}))}, error: null});
      F.rpc.cam_redaccion_top10_guardar = async ({p_user, p_lista}) => { if (F.topDown) return {data: null, error: {message: 'Failed to fetch'}};
        F.saves++; const cuando = new Date().toISOString(); F.top10[p_user] = {lista: JSON.parse(JSON.stringify(p_lista)), cuando, por: p_user === '%s' ? null : 'Eduard'}; sessionStorage.setItem('top10', JSON.stringify(F.top10)); return {data: cuando, error: null}; };
    })();""" % (json.dumps(ADMINS), json.dumps(rows), ME, ME)


def open_top(page):
    page.click('.rd-section-tab:has-text("Top 10")')
    page.wait_for_selector('.tj-pyramid')


def pick_top(page, names):
    for n in names: page.click(f'.tj-player:has-text("{n}")')


def saved(page): page.wait_for_selector('#rdTopSaved:has-text("Guardada")', timeout=5000)


def test_top_elegir():
    """Tocar a diez en orden; cambiar de sitio, quitar, un hueco concreto, buscar y añadir a mano; se guarda solo en la base."""
    with page_for(top_setup()) as page:
        open_top(page); no_overflow(page, 'top 10')
        # Entra en la lista de quien ha iniciado sesión y la pestaña abierta se ve entera en el teléfono.
        assert page.inner_text('.rd-top-who [aria-checked="true"]').startswith('Eduard')
        assert page.evaluate("(() => { const t = document.querySelector('.rd-section-tab[aria-current]').getBoundingClientRect(), n = document.querySelector('.rd-sections').getBoundingClientRect(); return t.right <= n.right + 1 && t.left >= n.left; })()")
        pick_top(page, ['Harry Kane', 'Kylian Mbappé', 'Lamine Yamal', 'Vitinha'])
        assert page.inner_text('#rdTopProgress') == 'Llevas 4 · sigue el 5' and top_list(page)[:5] == ['Kane', 'Mbappé', 'Lamine', 'Vitinha', None]
        # Tocar otra vez a uno lo quita; el siguiente ocupa ese hueco.
        page.click('.tj-player:has-text("Kylian Mbappé")'); assert top_list(page)[1] is None
        page.click('.tj-player:has-text("Pedri")'); assert top_list(page)[:4] == ['Kane', 'Pedri', 'Lamine', 'Vitinha']
        # Un hueco tocado: el que se elija va justo ahí.
        page.click('.tj-tee >> nth=9'); page.wait_for_selector('text=¿Quién va en el 10?')
        page.fill('.tj-search', 'real madrid'); page.click('.tj-player:has-text("Kylian Mbappé")')
        assert top_list(page)[9] == 'Mbappé' and page.input_value('.tj-search') == ''
        # Dos camisetas tocadas se cambian de sitio; subir y quitar.
        page.click('.tj-tee >> nth=0'); page.click('.tj-tee >> nth=2'); assert top_list(page)[:3] == ['Lamine', 'Pedri', 'Kane']
        page.click('.tj-tee >> nth=2'); page.click('.tj-up'); assert top_list(page)[:3] == ['Lamine', 'Kane', 'Pedri']
        page.fill('.rd-pr-why', '61 goles con el Bayern. Nadie remata como él.')
        page.click('.tj-tee >> nth=1')
        # Buscar por país y añadir a quien no está.
        page.fill('.tj-search', 'colombia'); assert page.locator('.tj-player').count() == 2
        page.fill('.tj-search', 'neymar'); page.click('text=Añadir a «Neymar»'); assert top_list(page)[4] == 'Neymar'
        page.click('.tj-tee >> nth=4'); page.get_by_label('País de Neymar').fill('Brasil'); page.click('.tj-tee >> nth=4')
        pick_top(page, ['Raphinha', 'Lionel Messi', 'Erling Haaland', 'Michael Olise'])
        assert page.inner_text('#rdTopProgress') == 'Faltan Adrián y Marco'
        # Con los diez, uno más no entra ni echa a nadie.
        before = top_list(page); assert page.locator('.tj-player').count() == 0; page.click('text=Ver a los jugadores'); page.click('.tj-player:has-text("Declan Rice")'); assert None not in before and top_list(page) == before and page.locator('.tj-full').count() == 1
        saved(page); shot(page, 'redaccion-top-elegir')
        base = top_base(page, ME)
        assert [x['id'] for x in base][:5] == ['lamine-yamal', 'harry-kane', 'pedri', 'vitinha', 'otro-neymar'] and base[1]['frase'].startswith('61 goles') and base[4]['country'] == 'Brasil', base
        page.reload(); page.wait_for_selector('.tj-pyramid'); assert top_list(page) == before
        page.click('.tj-tee >> nth=1'); assert page.input_value('.rd-pr-why') == '61 goles con el Bayern. Nadie remata como él.'
        assert not page.errors, page.errors


def test_top_pegar_y_dictar():
    """La lista pegada (numerada, al revés, por comas, con porqués) o dictada llena la pirámide."""
    with page_for(top_setup() + MIC) as page:
        open_top(page)
        def paste(text):
            page.evaluate("t => { Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {readText: async () => t}}); }", text)
            page.click('#rdTopPaste'); page.wait_for_timeout(150)
            return top_list(page)
        ten = ['Kane', 'Mbappé', 'Lamine', 'Vitinha', 'Pedri', 'Raphinha', 'Messi', 'Haaland', 'Olise', 'Bellingham']
        assert paste('Mi top 10 del mundo\n1. Kane: 61 goles.\n2. Mbappe\n3) Yamal\n4 Vitinha\n5. Pedri\n6. Rafinha\n7. Leo Messi\n8. Haaland\n9. Olise\n10. Bellingham') == ten
        saved(page); assert top_base(page, ME)[0] == {'id': 'harry-kane', 'frase': '61 goles.'}
        page.click('text=Deshacer'); assert top_list(page) == [None] * 10
        assert paste('\n'.join(f'{10 - i}. {n}' for i, n in enumerate(reversed(ten)))) == ten
        assert paste('Kane, Mbappé, Lamine, Vitinha, Pedri, Raphinha, Messi, Haaland, Olise y Bellingham') == ten
        # Uno que falta y otro que no está en la lista: se dice, no se inventa.
        got = paste('1. Kane\n2. Mbappé\n3. Neymar\n5. Pedri')
        assert got[:5] == ['Kane', 'Mbappé', 'Neymar', None, 'Pedri']
        note = page.inner_text('.rd-pr-note'); assert 'Falta' in note and 'Neymar' in note, note
        # Un texto sin jugadores no borra lo que había.
        paste('esto no es una lista de nada'); page.wait_for_selector('text=no trae jugadores'); assert top_list(page) == got
        page.click('.rd-dialog-head button')
        page.click('#rdTopDictate'); page.evaluate("__say('kane mbappé lamine yamal vitinha pedri rafiña messi haaland olise bellingham')"); page.click('text=Poner a los diez')
        assert top_list(page) == ten, top_list(page)
        assert not page.errors, page.errors


def test_top_cada_uno_el_suyo():
    """Cada admin con su lista; se ve cómo va la suma; sin conexión no se pierde nada; con una o dos listas también se puede."""
    with page_for(top_setup(adrian=TOP_A)) as page:
        open_top(page); assert not page.is_visible('#rdTopSum')
        assert [x.replace('\n', '') for x in page.locator('.rd-top-who .rd-chip').all_inner_texts()] == ['Eduard0/10', 'Adrián✓', 'Marco0/10']
        page.click('text=Ver cómo queda'); page.wait_for_selector('text=Faltan Eduard (no ha empezado) y Marco (no ha empezado).')
        # Sin conexión: se queda en el teléfono y se manda al volver.
        page.evaluate("window.__fake.topDown = true"); pick_top(page, ['Harry Kane', 'Lamine Yamal'])
        page.wait_for_selector('#rdTopSaved:has-text("Se queda en este teléfono")'); assert top_base(page, ME) is None
        page.reload(); page.wait_for_selector('.tj-pyramid'); assert top_list(page)[:3] == ['Kane', 'Lamine', None]
        saved(page); assert [x and x['id'] for x in top_base(page, ME)][:2] == ['harry-kane', 'lamine-yamal']
        assert page.evaluate("localStorage.getItem('cam_redaccion_top10')") is None
        # La suma va saliendo: Kane, 1.º en las dos.
        assert page.inner_text('#rdTopSum h2') == 'Así va la suma' and re.sub(r'\s+', ' ', page.inner_text('#rdTopSum tbody tr >> nth=0')) == '1Kane 10 10 – 20', page.inner_text('#rdTopSum tbody tr >> nth=0')
        # La de otro admin: se puede poner por él y queda quién la guardó.
        page.click('.rd-top-who .rd-chip:has-text("Marco")'); pick_top(page, ['Cristiano Ronaldo'])
        page.wait_for_selector('#rdTopSaved:has-text("Guardada por")'); assert top_base(page, ADMINS[2][0])[0]['id'] == 'cristiano-ronaldo'
        # Mientras tanto Marco termina la suya en su teléfono: al volver a la página, está.
        page.evaluate("([id, ids]) => { window.__fake.top10[id] = {lista: ids.map(id => ({id})), cuando: new Date(Date.now() + 1000).toISOString(), por: null}; window.camRedaccion._state().top.at = 0; document.dispatchEvent(new Event('visibilitychange')); }", [ADMINS[2][0], TOP_M])
        page.wait_for_function("document.querySelectorAll('.tj-has').length === 10"); assert top_list(page)[1] == 'Kane'
        # Falta Eduard: se puede seguir con dos.
        page.click('text=Ver cómo queda'); page.click('text=Seguir con Adrián y Marco'); ready(page, 8)
        pkg = 'window.camRedaccion._state().pkg'
        assert page.evaluate(f"window.CamTopJugadores.plan({pkg})") == TOP_PLAN
        # O solo el de uno, con su propio formato.
        page.click('text=Cambiar las listas'); page.wait_for_selector('.tj-pyramid'); page.click('text=Ver cómo queda'); page.click('text=Solo el de Marco'); ready(page, 8)
        assert page.input_value('#rdTopHook') == 'Mbappé, fuera del top 10 de Marco' and page.input_value('#rdTitle') == 'El top 10 de Marco: los mejores jugadores del mundo'
        assert not page.errors, page.errors


def test_top_borrador_de_antes():
    """Quien empezó su lista cuando todavía se guardaba en el teléfono no la pierde."""
    old = json.dumps({'v': 1, 'at': 0, 'lista': ['pedri', None, 'rodri'] + [None] * 7, 'frases': {'pedri': 'Juega a otra cosa.'}})
    with page_for(top_setup() + ";try{if(!sessionStorage.getItem('top10'))localStorage.setItem('cam_redaccion_top10', %s)}catch(e){}" % json.dumps(old)) as page:
        open_top(page); assert top_list(page)[:3] == ['Pedri', None, 'Rodri']; saved(page)
        assert top_base(page, ME)[0] == {'id': 'pedri', 'frase': 'Juega a otra cosa.'} and not page.errors, page.errors


def test_top_publicar():
    """Los tres juntos, como una gala: ocho fotos, 3, 2, 1 y los puntos al final; los textos no dicen quién gana, y se publica como noticia de Fútbol."""
    with page_for(top_setup(eduard=TOP_E, adrian=TOP_A, marco=TOP_M)) as page:
        open_top(page); assert page.inner_text('#rdTopProgress') == 'Los 3, listos' and page.inner_text('#rdTopSum h2') == 'El top 10 de los tres'
        page.wait_for_timeout(200); shot(page, 'redaccion-top-suma')
        page.click('.tj-tee >> nth=0'); page.fill('.rd-pr-why', 'Decide partidos grandes. Nadie hace lo que hace él.\nY acaba de empezar.')
        page.click('text=Ver cómo queda'); ready(page, 8); no_overflow(page, 'top 10 vista previa'); shot(page, 'redaccion-top-previa')
        pkg = 'window.camRedaccion._state().pkg'
        assert page.evaluate(f"window.CamTopJugadores.plan({pkg})") == TOP_PLAN
        # Ni el titular ni los textos dicen el podio o los puntos.
        assert page.input_value('#rdTopHook') == '¿Quién gana nuestro Balón de Oro?' and page.input_value('#rdTopWhen') and not page.locator('#rdTopOut, #rdTopAsk').count()
        def said(): return page.evaluate(f"(p => [p.title, p.summary, p.texts.twitter, p.texts.instagram, p.texts.tiktok].join(' '))({pkg})")
        assert '3, 2, 1' in said() and 'Eduard, Adrián y Marco' in said() and not re.search(r'Lamine|Kane|Mbapp|Cristiano|\d puntos|Empate', said()), said()
        assert len(page.input_value('#rdTextX').replace('{enlace}', 'x' * 23)) <= 280
        page.fill('#rdTopHook', 'Tres admins y un solo ganador'); assert 'Tres admins y un solo ganador.' in said() and '¿Quién gana' not in said()
        # Lo que escribe el admin en un texto ya no se rehace.
        page.click('#rdFoldTexts summary'); page.fill('#rdTextX', 'Mi texto {enlace}'); page.fill('#rdTopHook', 'Tres listas y una sorpresa')
        assert page.evaluate(pkg + '.texts.twitter') == 'Mi texto {enlace}' and 'Tres listas y una sorpresa.' in page.evaluate(pkg + '.texts.instagram')
        # Volver a las listas y regresar conserva todo.
        page.click('text=Cambiar las listas'); page.wait_for_selector('.tj-pyramid'); page.click('text=Ver cómo queda'); ready(page, 8)
        assert page.input_value('#rdTopHook') == 'Tres listas y una sorpresa' and page.evaluate(pkg + '.texts.twitter') == 'Mi texto {enlace}'
        page.click('.rd-tab:has-text("TikTok")'); ready(page, 8)
        sizes = page.evaluate(f"['post','tiktok'].map(f => window.CamRedaccionSlides.carousel({pkg}, f).map(c => c.width + 'x' + c.height).join())")
        assert sizes == [','.join(['1080x1350'] * 8), ','.join(['1080x1920'] * 8)], sizes
        page.click('.rd-bar >> text=Publicar'); page.wait_for_selector('text=Publicado', timeout=30000)
        p = page.evaluate('window.__fake.published')
        assert p['kind'] == 'noticia' and p['category'] == 'Fútbol' and p['ranking'] is None and p['title'] == 'Nuestro Balón de Oro: el top 10 de los admins' and p['author'] == 'Eduard, Adrián y Marco'
        assert len(p['images']['instagram']) == 8 and len(p['images']['tiktok']) == 8 and p['images']['twitter'][0].endswith('/compartir.jpg') and p['cover_url'].endswith('/nota.jpg')
        s = p['slides']; assert [l['nombre'] for l in s['listas']] == ['Eduard', 'Adrián', 'Marco'] and s['fuera'] is None
        # 8 + 10 + 9 = 27 y 10 + 9 + 8 = 27: empate, y va antes el del Balón de Oro.
        assert [(x['nombre'], x['puntos'], x['votos']) for x in s['suma']][:3] == [('Harry Kane', 27, [8, 10, 9]), ('Lamine Yamal', 27, [10, 9, 8]), ('Kylian Mbappé', 14, [9, 5, 0])], s['suma']
        # La nota, igual: del 10 al 1, después los puntos y la lista de cada uno.
        body = p['body'].replace('\u00a0', ' '); heads = re.findall(r'<h3>(.*?)</h3>', body)
        assert heads[0].startswith('10. ') and heads[8:] == ['2. Lamine Yamal', '1. Harry Kane', 'Los puntos', 'El top 10 de Eduard', 'El top 10 de Adrián', 'El top 10 de Marco'], heads
        assert 'puntos</strong>' not in body[:body.index('<h3>Los puntos')] and 'Empate a 27 puntos. Va antes Kane: quedó mejor en el Balón de Oro.' in body, body
        assert '1. Harry Kane: <strong>27 puntos</strong> (Eduard 8 · Adrián 10 · Marco 9)<br>2. Lamine Yamal' in body, body
        assert '<p><strong>Eduard:</strong> Decide partidos grandes. Nadie hace lo que hace él.</p><p>Y acaba de empezar.</p>' in body and body.count('Decide partidos') == 1, body
        # Las listas se quedan para la próxima.
        assert len(top_base(page, ME)) == 10
        assert not page.errors, page.errors


def test_top_datos():
    """La lista de jugadores, la suma y sus desempates, y las fotos con nombres larguísimos, sin datos o con listas iguales."""
    with page_for(top_setup(eduard=TOP_E, adrian=TOP_A, marco=TOP_M), width=1280, dark=False) as page:
        open_top(page); no_overflow(page, 'top 10 escritorio'); page.wait_for_timeout(300); shot(page, 'redaccion-top-dia')
        bad = page.evaluate("""(() => { const T = window.CamTopJugadores, seen = new Set(), out = [];
          for (const p of T.PLAYERS) { if (seen.has(p.id)) out.push('repetido ' + p.id); seen.add(p.id); if (!p.country || !p.club || !T.clue(p) || !p.short) out.push('sin datos ' + p.name); }
          const gold = T.PLAYERS.map(p => p.balon).filter(Boolean).sort((a, b) => a - b).join(); if (gold !== [...Array(28).keys()].map(i => i + 1).join() + ',29,29') out.push(gold);
          for (const [q, id] of [['yamal', 'lamine-yamal'], ['vini jr', 'vinicius-junior'], ['cr7', 'cristiano-ronaldo'], ['dibu', 'emiliano-martinez'], ['mbappe', 'kylian-mbappe'], ['hakimi', 'achraf-hakimi']]) if (T.find(q)?.id !== id) out.push(q);
          return out; })()""")
        assert not bad, bad
        sums = page.evaluate("""([e, a, m]) => { const T = window.CamTopJugadores, L = ids => ({nombre: 'X', jugadores: ids.map(id => id && T.byId(id))});
          const all = T.sum([L(e), L(a), L(m)]), half = T.sum([L(['pedri', null, 'rodri']), L(['rodri'])]);
          // Empate a 10: uno en dos listas (5.º y 7.º) va antes que un 1.º en una sola.
          const tie = T.sum([L(['pedri', null, null, null, 'rodri']), L([null, null, null, null, null, null, 'rodri'])]);
          const win = (...x) => T.verdict(T.sum(x.map(L)));
          return {total: all.reduce((n, x) => n + x.puntos, 0), half: half.map(x => [x.p.id, x.puntos]), tie: tie.map(x => [x.p.id, x.puntos]), gold: win(e, a, m), more: win(['pedri', null, null, null, 'rodri'], [null, null, null, null, null, null, 'rodri']), high: win(['pedri', null, null, null, 'rodri'], [null, null, null, null, 'rodri', null, null, null, null, 'pedri']), clear: win(e, e, e)}; }""", [TOP_E, TOP_A, TOP_M])
        assert sums['total'] == 165 and sums['half'] == [['rodri', 18], ['pedri', 10]] and sums['tie'] == [['rodri', 10], ['pedri', 10]], sums
        assert sums['gold'] == {'titulo': 'Empate a 27 puntos', 'linea': 'Va antes Kane: quedó mejor en el Balón de Oro'} and sums['more']['linea'] == 'Va antes Rodri: está en más listas' and sums['high']['titulo'] == 'Rodri ganó por 1 punto', sums
        assert sums['clear'] == {'titulo': 'Lamine ganó por 3 puntos', 'linea': '10 puntos al 1.º, 9 al 2.º… y 1 al 10.º'}, sums
        n = page.evaluate("""(async e => { const T = window.CamTopJugadores, S = window.CamRedaccionSlides; await S.prepare({kind: 'x'});
          const long = k => Array.from({length: 10}, (_, i) => ({...T.custom('Maximiliano Echeverrigaray-Goikoetxea ' + k + i), frase: i < 3 ? 'Una frase larguísima que no se acaba nunca. '.repeat(9) : ''}));
          const listas = ['Eduard', 'Maximiliano', 'Marco'].map((nombre, k) => ({nombre, jugadores: long(k)})), same = ['Eduard', 'Adrián', 'Marco'].map(nombre => ({nombre, jugadores: e.map(T.byId)}));
          const count = pkg => T.carousel(pkg, 'post').length + T.carousel(pkg, 'tiktok').length + [T.cover(pkg), T.share(pkg)].length;
          return [count({jugadores: long(1), dueno: 'Sofi'}), count({listas}), count({listas: same})]; })""", TOP_E)
        assert n == [18, 18, 18] and page.evaluate("window.CamTopJugadores.story({jugadores: [], dueno: 'Sofi'}).titulo") == 'Kane, fuera del top 10 de Sofi', n
        assert not page.errors, page.errors

if __name__ == '__main__':
    for name, fn in list(globals().items()):
        if name.startswith('test_'):
            fn(); print('ok', name)
