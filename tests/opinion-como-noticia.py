"""Opiniones de la Redacción como noticias (15 dic 2026): un enlace viejo ?opinion=<id>
(ya compartido en redes) abre la noticia con el mismo id en el lector de siempre:
Me gusta, Compartir, Copiar enlace, Comentarios y «Sigue leyendo».
Página completa, Chromium + Supabase falso, sin red. 390 px, noche (como la captura).
Uso: python3 -B tests/opinion-como-noticia.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
IMG = (ROOT / 'assets/cam-welcome-dia-oleo-960.webp').read_bytes()

ID = '714872f4-1309-490c-b45e-c3d29ed9b322'
OTRA = '20000000-0000-4000-8000-000000000002'
ARTICULOS = [
    {'id': ID, 'legacy_id': None, 'title': 'Cruz Azul, merecido bicampeón del fútbol mexicano',
     'category': 'Fútbol', 'football_team': None, 'author': 'Adrian Mendoza', 'image': 'https://img.test/1.webp',
     'image_focus_x': 50, 'image_focus_y': 40, 'image_zoom_pct': 100, 'summary': 'La Máquina se coronó.',
     'body': '<p>Cruz Azul ha sido el equipo más constante.</p><p>Joel Huiqui ya es un técnico histórico.</p>',
     'featured': False, 'created_at': '2026-12-15T02:07:50Z', 'is_public': True},
    {'id': OTRA, 'legacy_id': None, 'title': 'Un clásico que no perdona', 'category': 'Fútbol', 'football_team': None,
     'author': 'Eduard Carrera', 'image': 'https://img.test/2.webp', 'image_focus_x': 50, 'image_focus_y': 50,
     'image_zoom_pct': 100, 'summary': 'Resumen.', 'body': '<p>' + 'Texto de la crónica. ' * 60 + '</p>',
     'featured': False, 'created_at': '2026-12-04T01:00:00Z', 'is_public': True},
]
FAKE = ('window.__fake.tables=' + json.dumps({'articles': ARTICULOS, 'ae_opinions': [], 'ae_opinion_views': []}) +
        ";window.__fake.user=null;try{sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1','1')}catch(e){}")


def run():
    with fp.full_page(fake_js=FAKE, width=390, height=900, dark=True) as page:
        page.route('https://img.test/**', lambda r: r.fulfill(status=200, content_type='image/webp', body=IMG))
        page.goto(page.url.split('?')[0] + '?opinion=' + ID, wait_until='load', timeout=60000)
        page.wait_for_selector('#articleModal:not(.hidden)', timeout=20000)
        assert 'article=' + ID in page.url and 'opinion=' not in page.url, page.url
        assert page.text_content('#modalTitle') == ARTICULOS[0]['title']
        assert page.text_content('#modalAuthor') == 'Adrian Mendoza'
        assert not page.locator('#aeOpinionReader[open]').count(), 'No debe abrirse la ventana vieja de opinión'
        for sel in ('#modalLikeBtn', '#relatedStoriesSection', '#modalCommentsList'):
            page.eval_on_selector(sel, 'el=>el.scrollIntoView({block:"center"})')
            assert page.locator(sel).is_visible(), sel
        assert page.locator('#relatedStoriesList .cam-related-item').count() == 1
        assert 'Un clásico que no perdona' in page.text_content('#relatedStoriesList')
        if SHOTS:
            page.eval_on_selector('#relatedStoriesSection', 'el=>el.scrollIntoView({block:"start"})')
            page.wait_for_timeout(400)
            page.screenshot(path=f'{SHOTS}/opinion-como-noticia-390-noche.png')
        assert not page.errors, page.errors

    # Primera versión borrada al volver a publicar la misma nota: lleva a la vigente.
    with fp.full_page(fake_js=FAKE, width=390, height=900, dark=True) as page:
        page.route('https://img.test/**', lambda r: r.fulfill(status=200, content_type='image/webp', body=IMG))
        page.goto(page.url.split('?')[0] + '?opinion=ad971667-ff38-41c9-9f4b-740cb710ed7b', wait_until='load', timeout=60000)
        page.wait_for_selector('#articleModal:not(.hidden)', timeout=20000)
        assert 'article=' + ID in page.url, page.url
        assert page.text_content('#modalTitle') == ARTICULOS[0]['title']
        assert not page.errors, page.errors

    # Una opinión que ya no existe en ningún sitio: aviso «No encontramos esta publicación».
    with fp.full_page(fake_js=FAKE, width=390, height=900, dark=True) as page:
        page.goto(page.url.split('?')[0] + '?opinion=99999999-0000-4000-8000-000000000000', wait_until='load', timeout=60000)
        page.wait_for_selector('#articleMissing:not(.hidden)', timeout=20000)
        assert not page.errors, page.errors
    print('PASS: ?opinion=<id> abre la noticia con el mismo id (Me gusta, comentarios, «Sigue leyendo»); '
          'la versión borrada lleva a la vigente; si no existe, aviso de publicación no encontrada.')


if __name__ == '__main__':
    try:
        run()
    except AssertionError:
        import traceback; traceback.print_exc(); sys.exit(1)
