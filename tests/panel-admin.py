"""Los admins ven la página como cualquier usuario, con un botón más (23 dic 2026). assets/cam-admin-panel.js

Página completa en Chromium con tests/full-page.py y el Supabase falso. Comprueba:
  · en vista de usuario, el admin ve en cada sección lo mismo que un usuario, letra por letra;
  · la llave solo existe para quien está en `editors`; el público no descarga el panel;
  · el panel cambia a vista de admin y de vuelta, y vuelve a la misma sección y pestaña;
  · Publicar, Editar la página y Estadísticas funcionan también desde la vista de usuario;
  · cerrar sesión borra la vista elegida; el pie («Administración») abre el panel;
  · la cabecera cabe a 320, 360, 390, 768, 1024 y 1366 px sin tocar el logo.

Uso: python3 -B tests/panel-admin.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

USER = {'id': 'b0000000-0000-4000-8000-000000000001', 'email': 'eduard@example.com', 'is_anonymous': False,
        'user_metadata': {'username': 'eduardcarrera00', 'display_name': 'eduardcarrera00'}}
ARTICLE = {'id': 'a0000000-0000-4000-8000-000000000001', 'title': 'Cruz Azul, merecido bicampeón', 'category': 'Fútbol',
           'author': 'Eduard Carrera', 'summary': 'Resumen corto.', 'body': '<p>Primer párrafo de la nota.</p>', 'image': None,
           'team': None, 'created_at': '2026-12-15T02:00:00Z', 'is_public': True}
DATA = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
try { localStorage.setItem('cam_intro_seen_v1', JSON.stringify({bienvenida: '2026-12-18', nfl: '2026-12-18', futbol: '2026-12-18', picks: '2026-12-18'})); } catch (e) {}
(() => {
  const F = window.__fake; F.rpc = F.rpc || {};
  const pad = (n, k) => String(n).padStart(8, '0') + '-' + k + '-4000-8000-000000000000';
  const take = (n, sport, competition, title) => ({id: pad(n, 1111), author_id: pad(n, 2222), author: 'aficionado_' + n, sport, competition, title,
    body: 'Mi lectura del partido.', upvotes: 3 + n % 4, downvotes: 1, created_at: new Date(Date.now() - n * 36e5).toISOString(), my_vote: 0});
  const takes = [];
  for (let n = 1; n <= 9; n++) takes.push(take(n, 'nfl', 'NFL', 'Take de NFL número ' + n), take(20 + n, 'football', 'LaLiga', 'Take de Fútbol número ' + n));
  F.rpc.ae_public_take_feed = ({p_sport}) => ({data: takes.filter(t => p_sport === 'all' || t.sport === p_sport)});
  F.rpc.cam_analytics_summary = () => ({data: {total_visits: 1234, daily: [], sources: [], sections: [], campaigns: []}});
})();
"""


def fake(editor=True, user=True):
    return ('window.__fake.tables=' + json.dumps({'articles': [ARTICLE], 'editors': [{'user_id': USER['id']}] if editor else []}) + ';'
            + ('window.__fake.user=' + json.dumps(USER) + ';' if user else '') + DATA)


PLACES = [('Todos', None), ('NFL', 'hoy'), ('NFL', 'quiniela'), ('NFL', 'takes'), ('Fútbol', 'hoy'), ('Fútbol', 'quiniela'), ('Fútbol', 'takes'),
          ('Picks', 'picks'), ('Picks', 'historial'), ('Picks', 'chefs'), ('Takes', None)]


def go(page, category, tab=None):
    page.evaluate("([c, t]) => { filterByCategory(c); if (t) camSectionTabs.select(t); }", [category, tab])
    page.wait_for_timeout(1100)


def visible(page):
    """Todo el texto visible y los botones, sin la llave."""
    page.wait_for_function("() => !/^cargando/i.test(document.body.innerText.trim())", timeout=15000)
    return page.evaluate("""() => {
      const seen = n => { const s = getComputedStyle(n), r = n.getBoundingClientRect(); return s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      return {text: document.body.innerText.replace(/\\s+/g, ' ').trim(),
        controls: [...document.querySelectorAll('button,a,input,summary,select')].filter(n => seen(n) && n.id !== 'camAdminButton')
          .map(n => n.getAttribute('aria-label') || n.textContent.trim() || n.id)};
    }""")


def walk(editor, width):
    out = {}
    with fp.full_page(fake(editor), width=width, admin_view=False) as page:
        page.wait_for_function("() => currentUser", timeout=15000)
        if editor: page.wait_for_selector('#camAdminButton:not([hidden])', timeout=15000)
        for place in PLACES:
            go(page, *place); out[str(place)] = visible(page)
        go(page, 'Todos'); page.evaluate("() => openArticleModal(articles.find(a => a.remote).id)"); page.wait_for_timeout(900)
        out['nota'] = visible(page); page.evaluate("() => closeModal()")
        page.evaluate("() => openAeProfile()"); page.wait_for_timeout(1200)
        out['perfil'] = visible(page); page.evaluate("() => closeAeProfile()")
        assert page.evaluate("() => currentAdmin") is None
        assert page.locator('#camAdminButton').count() == (1 if editor else 0)
        assert page.locator('#camAdminPanelScript').count() == (1 if editor else 0), 'el panel solo se descarga para admins'
        if not editor:
            page.evaluate("() => openAdminPanel()"); page.wait_for_timeout(300)
            assert page.evaluate("() => !document.getElementById('userAuthModal').classList.contains('hidden')"), 'sin permiso, el pie pide iniciar sesión'
        assert not page.errors, page.errors
    return out


# 1 · Igual que un usuario, sección por sección.
for width in (390, 1366):
    admin, user = walk(True, width), walk(False, width)
    for place in user:
        for kind in ('text', 'controls'):
            assert admin[place][kind] == user[place][kind], f'{width} {place} {kind}: ' + str(
                [x for x in admin[place][kind] if x not in user[place][kind]][:12] if kind == 'controls' else (admin[place][kind][:400], user[place][kind][:400]))
    print(f'[{width}] vista de usuario = usuario en {len(user)} pantallas')

WHERE = "() => [currentCategory, document.body.dataset.camTab || '', location.search]"

# 2 · Cambiar de vista, en el mismo sitio.
for width, dark in ((390, True), (1366, False)):
    with fp.full_page(fake(), width=width, dark=dark, admin_view=False) as page:
        page.wait_for_selector('#camAdminButton:not([hidden])', timeout=15000)
        go(page, 'NFL', 'takes')
        assert page.locator('.cam-tk-hide').count() == 0 and page.locator('#loggedAdminContainer').is_hidden()
        where = page.evaluate(WHERE)
        page.click('#camAdminButton'); page.wait_for_timeout(350)
        if SHOTS: page.screenshot(path=str(SHOTS / f'panel-{width}.png'))
        assert page.evaluate("() => [...document.querySelectorAll('.cam-ap-view')].map(b => b.getAttribute('aria-pressed'))") == ['true', 'false']
        small = page.evaluate("() => [...document.querySelectorAll('#camAdminPanel button')].filter(b => b.getBoundingClientRect().height < 44).length")
        assert small == 0, 'botones de menos de 44 px'
        assert set(page.evaluate("() => [...document.querySelectorAll('#camAdminPanel :is(button,strong,small,p)')].map(n => getComputedStyle(n).fontFamily.split(',')[0])")) == {'Inter'}
        with page.expect_navigation(): page.click('.cam-ap-view[data-view=admin]')
        page.wait_for_selector('#camAdminButton.is-admin-view', timeout=15000); page.wait_for_timeout(1800)
        assert page.evaluate(WHERE) == where, f'{page.evaluate(WHERE)}, era {where}'
        assert page.evaluate("() => currentAdmin?.id") == USER['id']
        assert page.locator('.cam-tk-hide').first.is_visible() and page.locator('.ae-publish-action').is_visible()
        if SHOTS: page.screenshot(path=str(SHOTS / f'admin-{width}.png'))
        page.reload(); page.wait_for_selector('#camAdminButton.is-admin-view', timeout=15000)
        page.click('#camAdminButton')
        with page.expect_navigation(): page.click('.cam-ap-view[data-view=user]')
        page.wait_for_selector('#camAdminButton:not([hidden])', timeout=15000); page.wait_for_timeout(1200)
        assert page.evaluate("() => currentAdmin") is None and page.locator('.cam-tk-hide').count() == 0
        # Un cambio de sesión en segundo plano no devuelve los controles.
        page.evaluate("() => loadAdminSession()"); page.wait_for_timeout(400)
        assert page.evaluate("() => currentAdmin") is None and page.locator('#camAdminButton').is_visible()

        # 3 · Lo demás del panel, desde la vista de usuario.
        page.evaluate("() => document.querySelector('.cam-foot-admin').click()")
        page.wait_for_selector('#camAdminPanel[open]')
        page.click('[data-action=stats]'); page.wait_for_selector('#camAnalyticsDialog[open]')
        assert page.locator('#camAnalyticsTotal').inner_text().replace('.', '').replace(',', '') == '1234'
        page.evaluate("() => renderAdminUI()")
        assert page.locator('#camAnalyticsDialog[open]').count() == 1, 'las estadísticas no se cierran solas'
        page.click('#camAnalyticsClose')
        page.click('#camAdminButton')
        with page.expect_navigation(): page.click('[data-action=edit]')
        page.wait_for_selector('.cam-ap-editbar:not([hidden])', timeout=15000)
        assert page.evaluate("() => camGlobalEditMode.isActive() && Boolean(currentAdmin)")
        page.wait_for_timeout(1500)
        if SHOTS: page.screenshot(path=str(SHOTS / f'editar-{width}.png'))
        page.click('.cam-ap-editbar button')
        assert not page.evaluate("() => camGlobalEditMode.isActive()") and page.locator('.cam-ap-editbar').is_hidden()
        page.click('#camAdminButton')
        with page.expect_navigation(): page.click('.cam-ap-view[data-view=user]')
        page.wait_for_selector('#camAdminButton:not([hidden])', timeout=15000)
        page.click('#camAdminButton')
        with page.expect_navigation(): page.click('[data-action=publish]')
        page.wait_for_selector('.rd-brand', timeout=15000)
        assert page.url.rstrip('/').endswith('/redaccion'), page.url
        assert not page.errors, page.errors
    print(f'[{width}] cambio de vista, estadísticas, edición y publicar')

# 4 · Cerrar sesión.
with fp.full_page(fake(), width=390) as page:
    page.wait_for_selector('#camAdminButton.is-admin-view', timeout=15000)
    page.evaluate("async () => { __fake.user = null; await handleAdminLogout(); }"); page.wait_for_timeout(400)
    assert page.evaluate("() => [verifiedAdmin, currentAdmin, sessionStorage.getItem('cam_admin_view')]") == [None, None, None]
    assert page.locator('#camAdminButton').is_hidden(), 'la llave se va al salir'

# 5 · La cabecera cabe.
FIT = """() => {
  const boxes = [...document.querySelectorAll('body > header :is(.cam-brand-art, .ae-header-actions button, nav.ae-sport-nav .category-btn)')]
    .map(n => ({n, r: n.getBoundingClientRect()})).filter(x => x.r.width && x.r.height).sort((a, b) => a.r.left - b.r.left);
  const touch = [];
  for (let i = 1; i < boxes.length; i++) if (boxes[i - 1].r.right > boxes[i].r.left + .5) touch.push([boxes[i - 1].n.id || boxes[i - 1].n.className, boxes[i].n.id || boxes[i].n.className]);
  return {touch, over: document.documentElement.scrollWidth - innerWidth, right: Math.max(...boxes.map(x => x.r.right)) <= innerWidth};
}"""
for width in (320, 360, 390, 768, 1024, 1366):
    for view in (False, True):
        with fp.full_page(fake(), width=width, dark=True, admin_view=view) as page:
            page.wait_for_selector('#camAdminButton:not([hidden])', timeout=15000)
            page.evaluate("() => { const b = document.getElementById('camHeaderRank'); b.querySelector('.cam-control-icon').replaceChildren(CamLeagues.emblem(1)); b.hidden = false; }")
            page.wait_for_timeout(300)
            fit = page.evaluate(FIT)
            assert not fit['touch'] and fit['over'] <= 0 and fit['right'], f'{width} {"admin" if view else "usuario"}: {fit}'
print('OK')
