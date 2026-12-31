"""NFL › Takes: «¿Quiénes llegan a los playoffs?» (31 dic 2026, pedido de Eduard), en la página completa y con el Supabase falso.

  · Va entre «Jala la cuerda» y «Te faltan por votar», solo en NFL › Takes y solo si hay algo que elegir o ya elegiste.
  · Tocar un equipo levanta su columna; tocarlo otra vez la quita. Con los siete, el techo se enciende y se pasa a la otra.
  · No deja una división sin nadie ni pasarse de siete.
  · Sin cuenta se queda en el aparato; al entrar se guarda, sin pisar lo que la cuenta ya tuviera. Si falla, se reintenta.
  · Con los catorce, al volver sale en una línea. Lo decidido no se cambia: acierto o columna caída. Después, «Acertaste…».
  · 320, 390, 820 y 1366 px, de día y de noche, sin desbordes ni textos cortados. En inglés no queda español.

Uso: python3 -B tests/clasificados.py [--shots DIR] [--escudos DIR]     (la base de datos: tests/clasificados-sql.sh)
"""
import importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
def module(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / file); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
def option(name):
    return pathlib.Path(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else None
SHOTS, CRESTS = option('--shots'), option('--escudos')
argv, sys.argv = sys.argv, sys.argv[:1]
fp = module('full_page', 'tests/full-page.py')
sys.argv = argv
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

# La tabla de ESPN del 31 de diciembre de 2026: dentro (in), fuera (out) o en la pelea (None).
TABLE = {
    'AFC East': 'BUF 13-2 1 in, NE 8-7 7, NYJ 6-9 9 out, MIA 1-14 16 out', 'AFC North': 'CIN 10-5 4, PIT 8-6-1 6, CLE 8-7 8, BAL 5-9-1 12 out',
    'AFC South': 'JAX 11-4 3 in, HOU 6-9 11 out, IND 4-11 13 out, TEN 3-12 15 out', 'AFC West': 'DEN 11-4 2 in, KC 10-5 5, LV 6-9 10 out, LAC 3-12 14 out',
    'NFC East': 'NYG 8-6-1 4, WAS 7-7-1 10, DAL 5-10 13 out, PHI 4-11 16 out', 'NFC North': 'CHI 12-3 2 in, DET 12-3 5 in, MIN 10-5 6, GB 8-7 9',
    'NFC South': 'CAR 9-6 3 in, TB 6-9 11 out, NO 5-10 12 out, ATL 4-11 14 out', 'NFC West': 'SF 13-2 1 in, SEA 10-5 7, LAR 8-7 8, ARI 4-11 15 out'}
def teams(**changed):
    out = []
    for div, line in TABLE.items():
        for item in line.split(', '):
            id_, rec, seed, *st = item.split(); out.append({'id': id_, 'conf': div[:3], 'div': div, 'rec': rec, 'seed': int(seed), 'st': changed.get(id_, st[0] if st else None)})
    return out
FINAL = dict(CIN='in', KC='in', PIT='out', NE='in', CLE='in', NYG='in', WAS='out', MIN='in', GB='out', SEA='in', LAR='out')
ME = 'a0000000-0000-4000-8000-000000000001'
FAKE = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake, S = %s; F.tables = F.tables || {}; F.rpc = F.rpc || {}; const copy = x => JSON.parse(JSON.stringify(x));
  const RealDate = Date, shift = new RealDate(S.today || '2026-12-31T17:00:00Z').getTime() - RealDate.now();
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); } static now() { return RealDate.now() + shift; } };
  if (S.user) F.user = {id: S.user, email: 'u@example.com', user_metadata: {username: 'dani'}};
  F.asked = 0; F.saves = []; F.teams = S.teams; F.mine = S.mine || null;
  F.rpc.cam_clasificados_state = () => { F.asked++; if (!S.teams) return {data: null, error: null};
    const closes = '2027-01-10T18:00:00Z', v = {season: 2026, closes_at: closes, open: Date.now() < Date.parse(closes), teams: F.teams}; if (F.user) v.mine = F.mine; return {data: copy(v), error: null}; };
  F.rpc.cam_clasificados_save = ({p_teams}) => { if (F.failSave) { F.failSave = false; return {data: null, error: {message: 'Failed to fetch'}}; }
    F.saves.push(copy(p_teams)); F.mine = {base: F.mine?.base || F.teams.filter(t => t.st === 'in' && !p_teams.includes(t.id)).map(t => t.id), picks: copy(p_teams)}; return {data: copy(F.mine), error: null}; };
  F.rpc.cam_liguilla_state = () => ({data: null, error: null});
  F.rpc.cam_playoffs_state = () => ({data: null, error: null});
  const take = (n, author, title, up, down) => ({id: String(n).padStart(8, '0') + '-1111-4000-8000-000000000000', author_id: String(n).padStart(8, '0') + '-2222-4000-8000-000000000000', author, sport: 'nfl', competition: 'NFL', title, body: 'Mi lectura.', upvotes: up, downvotes: down, created_at: new Date(Date.now() - n * 36e5).toISOString(), my_vote: 0});
  F.rpc.ae_public_take_feed = () => ({data: [take(1, 'flock_baltimore', 'Lamar Jackson lanzará 40 pases de touchdown en una temporada antes de 2030', 0, 0), take(3, 'buffalo_mafia', 'Josh Allen será MVP otra vez', 4, 2)]});
})();
"""
BOX = '#camQuienLlega'


def opened(user=None, table=None, mine=None, today=None, extra='', go=True, **k):
    data = {'user': user, 'teams': teams() if table is None else table, 'mine': mine, 'today': today}
    ctx = fp.full_page(fake_js=FAKE % json.dumps(data) + extra, admin_view=False, **{'dark': True, 'height': 844, **k})
    class Page:
        def __enter__(self):
            page = ctx.__enter__()
            if CRESTS:   # los escudos de verdad, para mirar las capturas
                def crest(r):
                    m = re.search(r'/nfl/(500(?:-dark)?)/(\w+)\.png', r.request.url); f = CRESTS / f'{m[1]}-{m[2]}.png' if m else None
                    return r.fulfill(status=200, content_type='image/png', body=f.read_bytes()) if f and f.exists() else r.abort()
                page.route('https://a.espncdn.com/**', crest)
            if go: tab(page)
            return page
        def __exit__(self, *a): return ctx.__exit__(*a)
    return Page()


def tab(page, name='takes', sport='NFL'):
    page.evaluate("s => filterByCategory(s)", sport); page.wait_for_timeout(450)
    page.evaluate("t => window.camSectionTabs?.select?.(t)", name); page.wait_for_timeout(900)


SEEN = "() => (n => !!n && !n.hidden && n.getClientRects().length > 0)(document.querySelector('#camQuienLlega'))"
FIT = """() => { const root = document.querySelector('#camQuienLlega'), seen = n => n.getClientRects().length > 0 && !n.closest('.cam-cf-sr');
  const cut = [...root.querySelectorAll('*')].filter(n => seen(n) && !n.closest('svg') && n.childElementCount === 0 && n.textContent.trim() && getComputedStyle(n).display !== 'inline' && !n.matches('.cam-cf-initials') && n.scrollWidth > n.clientWidth + 1).map(n => n.className + ': ' + n.textContent);
  const small = [...root.querySelectorAll('button')].filter(n => seen(n) && !n.matches('.cam-cf-link') && (n.offsetHeight < 44 || n.offsetWidth < 44)).map(n => n.className);
  const names = [...root.querySelectorAll('.cam-cf-team')].filter(seen).filter(b => { const r = document.createRange(); r.selectNodeContents(b.querySelector('.cam-cf-name')); return r.getBoundingClientRect().width > b.clientWidth - 6; }).map(b => b.textContent);
  return {over: document.documentElement.scrollWidth - innerWidth, cut, small, names}; }"""
def fits(page, label):
    page.wait_for_timeout(150); f = page.evaluate(FIT); assert f['over'] <= 0 and not f['cut'] and not f['small'] and not f['names'], (label, f)
def shot(page, name, whole=False):
    if not SHOTS: return
    page.evaluate("document.querySelector('#camQuienLlega').scrollIntoView({block: 'start', behavior: 'instant'}); scrollBy(0, -130)"); page.wait_for_timeout(250)
    page.screenshot(path=str(SHOTS / f'{name}.png'))
def pick(page, *who):
    for w in who: page.click(f'{BOX} .cam-cf-conf.is-active .cam-cf-team[data-key="{w}"]' if page.viewport_size['width'] < 700 else f'{BOX} .cam-cf-team[data-key="{w}"]')
seats = lambda page, conf: page.eval_on_selector_all(f'{BOX} [data-conf={conf}] .cam-cf-seat', "ns => ns.map(n => n.className.replace('cam-cf-seat is-', '') + ' ' + n.querySelector('.cam-cf-abbr').textContent.trim())")
text = lambda page, sel='': page.inner_text(f'{BOX} {sel}'.strip())


if __name__ == '__main__':
    # ---------- cuándo sale ----------
    with opened(table=[]) as page: assert page.evaluate(SEEN) is False and page.evaluate('window.__fake.asked') == 1 and not page.errors, (page.evaluate('window.__fake.asked'), page.errors)
    with opened(today='2026-10-20T17:00:00Z') as page: assert page.evaluate(SEEN) is False and page.evaluate("[...document.scripts].filter(s => /cam-clasificados/.test(s.src)).length") == 0, 'fuera de su temporada no baja nada'
    with opened(table=teams(**FINAL), today='2027-01-12T17:00:00Z') as page: assert page.evaluate(SEEN) is False, 'cerrado, quien no eligió no ve nada'
    with opened(go=False) as page:
        assert page.evaluate("[...document.scripts].filter(s => /cam-clasificados/.test(s.src)).length") == 0, 'en Inicio no baja'
        tab(page, 'hoy'); assert page.evaluate(SEEN) is False
        tab(page, 'takes', 'Fútbol'); assert page.evaluate(SEEN) is False
        tab(page); assert page.evaluate(SEEN) is True
        order = page.evaluate("['#aeSportTakeLeaders', '#camQuienLlega', '#aeTakesFeedHeading'].map(s => document.querySelector(s).getBoundingClientRect().top)"); assert order == sorted(order) and len(set(order)) == 3, order

    # ---------- sin cuenta, en el teléfono ----------
    with opened(width=390, touch=True) as page:
        assert '¿Quiénes llegan a los playoffs?' in text(page) and 'Ya hay 7 dentro. Elige a los 7 que faltan.' in text(page), text(page)
        assert seats(page, 'AFC') == ['in BUF', 'in DEN', 'in JAX'] + ['empty '] * 4 and 'Quedan 4 lugares' in text(page); fits(page, 'vacío'); shot(page, '1-vacio')
        pick(page, 'CIN'); page.wait_for_timeout(180); shot(page, '2-volando'); page.wait_for_timeout(500)
        assert seats(page, 'AFC')[3] == 'mine CIN' and 'Te faltan 3.' in text(page) and 'Guardado en este' in text(page) and page.locator(f'{BOX} > .is-flying').count() == 0
        pick(page, 'CIN'); assert seats(page, 'AFC')[3] == 'empty ' and 'Guardado' not in text(page)
        pick(page, 'CIN', 'KC', 'PIT', 'NE'); page.wait_for_timeout(700); assert 'Estos son tus siete de la AFC.' in text(page) and page.locator(f'{BOX} [data-conf=AFC] .cam-cf-scene.is-lit').count() == 1; fits(page, 'AFC'); shot(page, '3-afc')
        pick(page, 'CLE'); assert 'Ya elegiste a los 4 que faltan' in text(page) and len([s for s in seats(page, 'AFC') if 'mine' in s]) == 4
        page.click(f'{BOX} .cam-cf-next:visible'); assert page.locator(f'{BOX} .cam-cf-tab[aria-pressed=true]').inner_text().startswith('NFC') and page.evaluate("document.activeElement.dataset.key") == 'tabNFC'
        pick(page, 'MIN', 'SEA', 'GB'); assert 'De la NFC Este siempre entra uno' in text(page) and page.locator(f'{BOX} .is-hint').count() == 2; fits(page, 'división'); shot(page, '4-division')
        pick(page, 'NYG'); page.wait_for_timeout(700); assert 'Ya elegiste a tus 14' in text(page) and 'Puedes cambiarlos hasta el 10 de enero' in text(page); fits(page, 'NFC'); shot(page, '5-nfc')
        assert page.evaluate('window.__fake.saves.length') == 0
        # Al volver, una línea; al tocarla, otra vez los templos.
        tab(page, 'hoy'); tab(page); assert page.locator(f'{BOX} .cam-tm-line').count() == 1 and page.locator(f'{BOX} .cam-cf-card').count() == 0; fits(page, 'línea'); shot(page, '6-linea')
        page.click(f'{BOX} .cam-tm-line'); assert page.locator(f'{BOX} .cam-cf-card').count() == 1
        page.reload(); page.wait_for_timeout(1200); tab(page); assert page.locator(f'{BOX} .cam-tm-line').count() == 1, 'se recuerda en el teléfono'
        # Entra: se guarda con su nombre y se borra de «sin cuenta».
        page.evaluate("id => { window.__fake.user = {id, email: 'u@example.com', user_metadata: {username: 'dani'}}; currentUser = window.__fake.user; window.dispatchEvent(new Event('cam:admin-state-change')); }", ME); page.wait_for_timeout(700)
        assert page.evaluate('window.__fake.saves') == [['CIN', 'KC', 'PIT', 'NE', 'MIN', 'SEA', 'NYG']], page.evaluate('window.__fake.saves')
        assert page.evaluate("Object.keys(localStorage).filter(k => k.startsWith('cam:clasificados'))") == [] and not page.errors, page.errors

    # ---------- con cuenta ----------
    with opened(user=ME, width=390) as page:
        page.evaluate('window.__fake.failSave = true'); pick(page, 'KC'); page.wait_for_timeout(300); assert 'No se pudo guardar.' in text(page)
        page.click(f'{BOX} >> text=Reintentar'); page.wait_for_timeout(300); assert page.evaluate('window.__fake.saves') == [['KC']] and 'Guardado. Puedes cambiarlos' in text(page)
    guest = "try{localStorage.setItem('cam:clasificados:anon:2026', JSON.stringify({base: [], picks: ['CLE']}))}catch(e){}"
    with opened(user=ME, mine={'base': ['BUF', 'DEN', 'JAX', 'SF', 'CHI', 'CAR', 'DET'], 'picks': ['KC']}, extra=guest) as page:
        assert seats(page, 'AFC')[3] == 'mine KC' and page.evaluate('window.__fake.saves') == [], 'lo de la cuenta manda'

    # ---------- se van decidiendo ----------
    base = ['BUF', 'DEN', 'JAX', 'SF', 'CHI', 'DET', 'CAR']; mine = {'base': base, 'picks': ['CIN', 'KC', 'PIT', 'NE', 'MIN', 'LAR', 'NYG']}
    with opened(user=ME, mine=mine, table=teams(KC='in', LAR='out', MIN='in'), today='2027-01-05T17:00:00Z', width=390) as page:
        assert 'Llevas 2 aciertos de 3' in text(page) and 'Faltan 4 por decidirse' in text(page), text(page); shot(page, '7-linea-a-medias')
        page.click(f'{BOX} .cam-tm-line'); assert seats(page, 'AFC')[3:] == ['mine CIN', 'hit KC', 'mine PIT', 'mine NE']; fits(page, 'a medias'); shot(page, '8-a-medias')
        page.click(f'{BOX} .cam-cf-tab >> text=NFC'); assert seats(page, 'NFC')[4:] == ['hit MIN', 'miss LAR', 'mine NYG'] and page.locator(f'{BOX} .is-active .cam-cf-team').count() == 4; shot(page, '9-columna-caida')
    # Entra uno que no estaba y le queda un sitio: lo ocupa.
    with opened(user=ME, mine={'base': base, 'picks': ['CIN']}, table=teams(MIN='in'), today='2027-01-05T17:00:00Z', width=390) as page:
        page.click(f'{BOX} .cam-cf-tab >> text=NFC'); assert 'in MIN' in seats(page, 'NFC') and seats(page, 'NFC').count('empty ') == 2 and 'Ya hay 8 dentro. Elige a los 6 que faltan.' in text(page), text(page)
    with opened(user=ME, mine=mine, table=teams(**FINAL), today='2027-01-12T17:00:00Z', width=390) as page:
        assert 'Acertaste 5 de 7' in text(page); shot(page, '10-final-linea'); page.click(f'{BOX} .cam-tm-line'); assert 'También entraron: Browns, Seahawks' in text(page).replace('Seahawks, Browns', 'Browns, Seahawks') and page.locator(f'{BOX} .cam-cf-team').count() == 0; fits(page, 'final'); shot(page, '11-final')

    # ---------- todos los tamaños ----------
    for width in (320, 390, 820, 1366):
        for dark in (True, False):
            name = f'{width}-{"noche" if dark else "dia"}'
            with opened(width=width, dark=dark, height=900) as page:
                fits(page, name); pick(page, 'CIN', 'KC'); page.wait_for_timeout(650); fits(page, name); shot(page, 'z-' + name); assert not page.errors, page.errors

    # ---------- en inglés ----------
    with opened(width=390, lang='en') as page:
        seen = [text(page)]; pick(page, 'CIN'); seen.append(text(page)); pick(page, 'KC', 'PIT', 'NE'); seen.append(text(page)); pick(page, 'CLE'); seen.append(text(page)); shot(page, 'en-afc')
        page.click(f'{BOX} .cam-cf-next:visible'); seen.append(text(page)); pick(page, 'MIN', 'SEA', 'GB'); seen.append(text(page)); pick(page, 'WAS'); page.wait_for_timeout(600); seen.append(text(page)); tab(page, 'hoy'); tab(page); seen.append(text(page)); shot(page, 'en-linea')
    with opened(user=ME, mine=mine, table=teams(**FINAL), today='2027-01-12T17:00:00Z', width=390, lang='en') as page: seen.append(text(page)); page.click(f'{BOX} .cam-tm-line'); seen.append(text(page))
    with opened(user=ME, mine=mine, table=teams(KC='in', LAR='out'), today='2027-01-05T17:00:00Z', width=390, lang='en') as page: seen.append(text(page)); page.click(f'{BOX} .cam-tm-line'); seen.append(text(page))
    left = sorted({w for s in seen for l in s.splitlines() for w in [l] if re.search(r'[áéíóúñ¿¡«»]|\b(los|las|que|del?|para|faltan?|siete|ya|tus?|elige|elegiste|hasta|enero|dentro|completa|guardado|lugares|una?|entra|acertaste|llevas|toca)\b', l, re.I)})
    assert not left, left
    print('clasificados: todo OK')
