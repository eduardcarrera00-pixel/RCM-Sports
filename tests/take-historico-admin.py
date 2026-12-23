"""Take histórico elegido por los admins en NFL y Fútbol (15 dic 2026).

Pedido de Eduard: sin clasificación de Takes (Top 10 Mensual/Histórico) en las
pestañas Takes de NFL y Fútbol; en su lugar, un Take histórico por deporte que
eligen los admins con un botón en cada Take.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red).
  · Visitante: no hay clasificación; sin elegir, no se ve el Take histórico ni el
    botón; con uno elegido, se ve con laurel (sin puntos) antes de «Demuestra tu
    conocimiento».
  · Admin (fila en editors): cada Take de NFL y de Fútbol tiene «Hacer Take
    histórico»; sin elegir, el admin ve cómo elegirlo. Elegir llama a
    ae_set_sport_take_historic con su deporte, lo muestra y marca el botón;
    volver a tocarlo lo quita (p_take_id = null).
  · 390 px de noche y de día, y 1366 px; sin desbordes ni errores.

Uso: python3 -B tests/take-historico-admin.py [--shots DIR]
"""
import importlib.util, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

DATA = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake; F.tables = F.tables || {}; F.rpc = F.rpc || {};
  const id = n => '0000000' + n + '-1111-4000-8000-000000000000';
  const take = (n, sport, competition, title, up, down) => ({id: id(n), author_id: '0000000' + n + '-2222-4000-8000-000000000000',
    author: 'aficionado_' + n, sport, competition, title, body: 'Mi lectura del partido.', upvotes: up, downvotes: down,
    created_at: new Date(Date.now() - n * 36e5).toISOString(), my_vote: 0});
  F.takes = [take(1, 'nfl', 'NFL', 'Joe Burrow lanzará al menos tres touchdowns ante Kansas City', 2, 10),
    take(2, 'nfl', 'NFL', 'Green Bay anotará al menos 30 puntos ante Miami', 10, 2),
    take(3, 'football', 'Premier', 'Manchester City marcará al menos dos goles a Hull', 7, 2),
    take(4, 'football', 'Liga MX', 'Cruz Azul ganará por al menos dos goles la ida', 2, 8)];
  F.historic = F.historic || {nfl: null, football: null};
  F.rpc.ae_public_take_feed = () => ({data: F.takes});
  F.rpc.ae_public_take_reply_counts = () => ({data: []});
  F.rpc.ae_sport_take_historic = ({p_sport}) => {
    const t = F.takes.find(x => x.id === F.historic[p_sport]);
    return {data: t ? [Object.assign({}, t, {points: 0})] : []};
  };
  F.rpc.ae_set_sport_take_historic = ({p_sport, p_take_id}) => { F.historic[p_sport] = p_take_id; return {data: p_take_id}; };
  if (F.admin) {
    F.user = {id: 'a0000000-0000-4000-8000-000000000001', email: 'admin@example.com', user_metadata: {display_name: 'Admin'}};
    F.tables.editors = [{user_id: F.user.id}];
  }
})();
"""

STATE = """() => {
  const q = s => document.querySelector(s);
  const shown = n => !!n && n.getClientRects().length > 0 && n.getBoundingClientRect().height > 1;
  const top = n => shown(n) ? Math.round(n.getBoundingClientRect().top + scrollY) : null;
  const feed = q('#freeTakes'), hist = q('#aeSportTakeHistoric');
  return {
    ranking: shown(q('#aeSportTakeRanking')),
    historic: shown(hist), historicTitle: q('#aeSportTakeHistoricTake .ae-discovery-title')?.textContent || '',
    hint: shown(q('#aeSportTakeHistoricTake .ae-discovery-empty')) ? q('#aeSportTakeHistoricTake .ae-discovery-empty').textContent : '',
    laurel: !!q('#aeSportTakeHistoricTake .cam-take-record-medal.is-chosen svg path[d]') && !q('#aeSportTakeHistoricTake .cam-take-record-medal strong'),
    order: [top(q('#aeTakesFeedHeading')), top(hist), top(feed.querySelector(':scope > .ae-takes-head'))],
    buttons: [...document.querySelectorAll('#freeTakesFeed .cam-tk-historic')].filter(shown).map(b => [b.closest('article').dataset.takeId.slice(0, 8), b.getAttribute('aria-pressed'), b.textContent.trim()]),
    over: document.documentElement.scrollWidth - innerWidth
  };
}"""


def go(page, cat, width):
    if width < 761:
        page.click(f'body > nav.cam-mobile-bottom-nav > button[data-category="{cat}"]')
    else:
        page.evaluate(f"filterByCategory({cat!r})")
    page.wait_for_timeout(500)
    page.evaluate("window.camSectionTabs?.select?.('takes')")
    page.wait_for_function("() => document.querySelectorAll('#freeTakesFeed article[data-take-id]').length > 0", timeout=6000)
    page.wait_for_timeout(700)
    return page.evaluate(STATE)


def shot(page, name):
    if not SHOTS: return
    page.locator('#aeSportTakeHistoric').scroll_into_view_if_needed() if page.locator('#aeSportTakeHistoric').is_visible() else None
    page.screenshot(path=str(SHOTS / f'{name}.png'))


def visitor(width, dark):
    where = f'visitante {width} {"noche" if dark else "día"}'
    with fp.full_page(DATA, dark=dark, width=width, height=900, touch=width < 761) as page:
        st = go(page, 'NFL', width)
        assert not st['ranking'], f'{where}: aún se ve la clasificación'
        assert not st['historic'] and not st['buttons'], f'{where}: sin elegir no se ve nada {st}'
        # Un admin elige el de NFL (en otra sesión): el visitante lo ve con laurel antes de «Demuestra tu conocimiento».
        page.evaluate("window.__fake.historic.nfl = '00000002-1111-4000-8000-000000000000'; window.refreshAeSportTopTakes(true)")
        page.wait_for_timeout(500)
        st = page.evaluate(STATE)
        assert st['historic'] and st['historicTitle'] == 'Green Bay anotará al menos 30 puntos ante Miami' and st['laurel'], f'{where}: {st}'
        heading, hist, cta = st['order']
        assert (heading < hist < cta if width > 760 else cta is None), f'{where}: orden {st["order"]}'
        assert not st['buttons'] and st['over'] <= 0, f'{where}: {st}'
        shot(page, f'visitante-nfl-{width}-{"noche" if dark else "dia"}')
        # Fútbol sin elegir: nada; el de NFL no se cuela.
        st = go(page, 'Fútbol', width)
        assert not st['ranking'] and not st['historic'], f'{where} Fútbol: {st}'
        assert not page.errors, page.errors
        print('ok', where, flush=True)


def admin(width, dark):
    where = f'admin {width} {"noche" if dark else "día"}'
    with fp.full_page('window.__fake = {admin: true};' + DATA, dark=dark, width=width, height=900, touch=width < 761) as page:
        page.on('dialog', lambda d: d.accept())
        st = go(page, 'NFL', width)
        assert not st['ranking'], f'{where}: aún se ve la clasificación'
        assert st['historic'] and 'Hacer Take histórico' in st['hint'], f'{where}: sin elegir, el admin ve cómo elegirlo {st}'
        assert [b[1:] for b in st['buttons']] == [['false', 'Hacer Take histórico']] * 2, f'{where}: botones {st["buttons"]}'
        page.locator('#freeTakesFeed article[data-take-id]').nth(1).locator('.cam-tk-historic').click()
        page.wait_for_function("() => document.querySelector('#aeSportTakeHistoricTake .ae-discovery-title')", timeout=4000)
        call = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_set_sport_take_historic').pop().args")
        chosen = page.evaluate("document.querySelectorAll('#freeTakesFeed article[data-take-id]')[1].dataset.takeId")
        assert call == {'p_sport': 'nfl', 'p_take_id': chosen}, f'{where}: llamada {call}'
        page.wait_for_timeout(300)
        st = page.evaluate(STATE)
        pressed = [b for b in st['buttons'] if b[1] == 'true']
        assert len(pressed) == 1 and pressed[0][0] == chosen[:8] and pressed[0][2] == 'Take histórico', f'{where}: {st["buttons"]}'
        assert st['laurel'] and st['over'] <= 0, f'{where}: {st}'
        shot(page, f'admin-nfl-{width}-{"noche" if dark else "dia"}')
        # Volver a tocarlo lo quita.
        page.locator('#freeTakesFeed .cam-tk-historic[aria-pressed="true"]').click()
        page.wait_for_function("() => !document.querySelector('#aeSportTakeHistoricTake .ae-discovery-title')", timeout=4000)
        call = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_set_sport_take_historic').pop().args")
        assert call == {'p_sport': 'nfl', 'p_take_id': None}, f'{where}: quitar {call}'
        # Fútbol: sus Takes eligen el de Fútbol.
        st = go(page, 'Fútbol', width)
        assert not st['ranking'] and len(st['buttons']) == 2, f'{where} Fútbol: {st}'
        page.locator('#freeTakesFeed article .cam-tk-historic').first.click()
        page.wait_for_function("() => document.querySelector('#aeSportTakeHistoricTake .ae-discovery-title')", timeout=4000)
        call = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_set_sport_take_historic').pop().args")
        assert call['p_sport'] == 'football', f'{where}: deporte {call}'
        assert not page.errors, page.errors
        print('ok', where, flush=True)


for w, dark in [(390, True), (390, False), (1366, False)]:
    visitor(w, dark)
    admin(w, dark)
print('PASS: sin clasificación de Takes; Take histórico de NFL y Fútbol elegido por los admins.')
