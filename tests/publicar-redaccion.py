"""Publicar (+) abre la Redacción (17 dic 2026).
El formulario viejo «Publicar Nuevo Artículo» ya no se abre para publicar; queda solo
para «Editar publicación» de una nota que ya existe.
Uso: python3 -B tests/publicar-redaccion.py
"""
import importlib.util, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)

USER = {'id': 'u1', 'email': 'eduard@example.com', 'is_anonymous': False,
        'user_metadata': {'username': 'eduardcarrera00', 'display_name': 'Eduard Carrera'}}
ARTICLE = {'id': 'a0000000-0000-4000-8000-000000000001', 'title': 'Cruz Azul, merecido bicampeón',
           'category': 'Fútbol', 'author': 'Eduard Carrera', 'summary': 'Resumen corto.',
           'body': '<p>Primer párrafo de la nota.</p>', 'image': None, 'team': None,
           'created_at': '2026-12-15T02:00:00Z', 'is_public': True}


def fake():
    return ('window.__fake.tables=' + json.dumps({'articles': [ARTICLE], 'editors': [{'user_id': USER['id']}]}) + ';'
            'window.__fake.user=' + json.dumps(USER) + ';'
            "try{localStorage.setItem('cam_sports_admin_welcome_preview_u1','1')}catch(e){}")


def run():
    for width in (390, 1366):
        with fp.full_page(fake_js=fake(), width=width, dark=True) as page:
            page.wait_for_function("typeof currentAdmin !== 'undefined' && currentAdmin && currentAdmin.id === 'u1'", timeout=15000)
            assert page.locator('#camRedaccionLink').count() == 0, 'el enlace viejo a la Redacción se quitó'
            assert page.locator('#aeOpinionsWrite').count() == 0, '«Escribir opinión» se quitó: se publica en la Redacción'

            # Editar una nota que ya existe sigue usando la ventana de siempre.
            page.wait_for_function("articles.some(a => a.remote)", timeout=15000)
            page.evaluate("openArticleModal(articles.find(a => a.remote).id)")
            page.locator('#editArticleButton').click()
            page.wait_for_selector('#publishModal:not(.hidden)')
            assert page.locator('#pubModalTitle').inner_text() == 'Editar publicación'
            assert page.locator('#pubTitle').input_value() == ARTICLE['title']
            page.evaluate("closePublishModal(); closeModal()")
            page.keyboard.press('Escape')

            # Publicar (+) lleva a la Redacción, sin abrir el formulario viejo.
            button = page.locator('#loggedAdminContainer .ae-publish-action')
            assert button.is_visible(), 'el botón Publicar se ve para los admins'
            with page.expect_navigation(timeout=15000):
                button.click()
            assert page.url.rstrip('/').endswith('/redaccion'), page.url
            page.wait_for_selector('.rd-brand', timeout=15000)
            assert not page.errors, page.errors
    print('PASS: Publicar (+) abre la Redacción; «Editar publicación» sigue funcionando.')


if __name__ == '__main__':
    run()
