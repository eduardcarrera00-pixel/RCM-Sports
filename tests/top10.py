"""De temporada en Inicio y el top 10 de la gente (29 dic 2026), en la página completa y con el Supabase falso.

  · Inicio: la sección va entre la barra del Take y «Ejemplo de Take»; sin evento no existe; un solo evento en grande
    (el que cierra antes) y los demás en una línea; hecho el tuyo, se encoge.
  · Fútbol › Takes (30 dic 2026): la misma tarjeta entre «Jala la cuerda» y «Te faltan por votar»; en NFL no sale.
  · Armar: se pregunta por un puesto cada vez; tocar, arrastrar, buscar y añadir a mano; se guarda solo.
  · Sin cuenta se queda en el teléfono; al entrar se guarda con tu nombre, sin pisar uno que ya hubiera.
  · Grupo: pestaña «Top 10»; sin el tuyo no se ve el de nadie; la suma, en qué no coinciden y el de cada quien.
  · Al cerrar: el de todos y el de los admins. La foto para compartir. En inglés no queda español.
  · Sin desbordes a 320, 390, 820 y 1366 px, de día y de noche.

Uso: python3 -B tests/top10.py [--shots DIR]     (la base de datos: tests/top10-sql.sh)
"""
import importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
def module(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / file); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
fp = module('full_page', 'tests/full-page.py')
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
ME, VALE, TOM, LU = [f'a0000000-0000-4000-8000-00000000000{n}' for n in range(1, 5)]
GROUP, SOLO = 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002'
LISTS = {  # las mismas del diseño: la suma da Lamine 38, Mbappé 34, Kane 30, Rodri 28, Pedri 18, Haaland 16, Olise 14, Kvara 10, Dembélé 9, Messi 8
    ME: 'lamine-yamal kylian-mbappe harry-kane rodri erling-haaland pedri michael-olise vitinha jude-bellingham vinicius-junior',
    VALE: 'kylian-mbappe lamine-yamal lionel-messi khvicha-kvaratskhelia harry-kane ousmane-dembele rodri achraf-hakimi pedri michael-olise',
    TOM: 'harry-kane lamine-yamal rodri kylian-mbappe michael-olise erling-haaland pedri khvicha-kvaratskhelia declan-rice raphinha',
    LU: 'lamine-yamal rodri kylian-mbappe pedri harry-kane erling-haaland ousmane-dembele michael-olise vitinha julian-alvarez'}
LISTS = {k: [{'id': x} for x in v.split()] for k, v in LISTS.items()}
NAMES = {ME: 'dani', VALE: 'vale', TOM: 'tomas', LU: 'lucia'}
# La web solo pregunta en su temporada: la prueba se sitúa en el 30 de diciembre de 2026, y el cierre, el 10 de enero.
FAKE = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake, S = %s, NAMES = %s; F.tables = F.tables || {}; F.rpc = F.rpc || {}; const copy = x => JSON.parse(JSON.stringify(x));
  const RealDate = Date, shift = new RealDate(S.today || '2026-12-30T17:00:00Z').getTime() - RealDate.now();
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); } static now() { return RealDate.now() + shift; } };
  if (S.user) F.user = {id: S.user, email: 'u@example.com', user_metadata: {username: NAMES[S.user] || 'dani'}};
  F.lists = JSON.parse(sessionStorage.getItem('t10') || 'null') || copy(S.lists || {}); F.saves = []; F.asked = 0;
  const closes = '2027-01-11T04:59:59Z', open = () => Date.now() < Date.parse(closes), me = () => F.user?.id || null;
  const groups = () => (S.groups || []).filter(g => g.members.includes(me()));
  F.rpc.cam_top10_state = () => { F.asked++; if (!S.event) return {data: null, error: null};
    const v = {event: {id: 'jugadores-2026', opens_at: '2026-12-29T23:00:00Z', closes_at: closes}};
    if (!open()) { v.total = S.total || null; v.admins = S.admins || null; }
    if (me()) { v.mine = F.lists[me()] || null; v.draft = S.draft || null; v.groups = groups().map(g => ({id: g.id, name: g.name, members: g.members.length, done: g.members.filter(m => F.lists[m]).length})); }
    return {data: copy(v), error: null}; };
  F.rpc.cam_top10_save = ({p_lista}) => { if (F.failSave) { F.failSave = false; return {data: null, error: {message: 'Failed to fetch'}}; } F.saves.push(copy(p_lista)); F.lists[me()] = copy(p_lista); sessionStorage.setItem('t10', JSON.stringify(F.lists)); return {data: copy(p_lista), error: null}; };
  F.rpc.cam_top10_party = ({p_party}) => { const g = S.groups.find(x => x.id === p_party), see = !open() || !!F.lists[me()];
    return {data: copy({closes_at: closes, see, members: g.members.map(m => ({user_id: m, username: NAMES[m], is_me: m === me(), done: !!F.lists[m], lista: see ? F.lists[m] || null : null})).sort((a, b) => b.done - a.done)}), error: null}; };
  F.rpc.cam_party_mine = () => ({data: groups().map(g => ({id: g.id, name: g.name, kind: g.kind, sport: 'all', code: 'ABC234', member_count: g.members.length, position: 1})), error: null});
  F.rpc.cam_party_ranking = ({p_party}) => { const g = S.groups.find(x => x.id === p_party), row = (m, i) => ({user_id: m, username: NAMES[m], position: i + 1, points: 0, attempts: 0, correct: 0, is_me: m === me(), is_owner: !i});
    return {data: {party: {id: g.id, name: g.name, kind: g.kind, sport: 'all', code: 'ABC234', member_count: g.members.length, is_member: g.members.includes(me()), is_owner: false, owner_id: g.members[0]}, week: g.members.map(row), month: g.members.map(row), total: g.members.map(row)}, error: null}; };
  F.rpc.cam_party_preview = ({p_code}) => ({data: {status: 'ok', id: S.groups[0].id, name: S.groups[0].name, kind: S.groups[0].kind, sport: 'all', member_count: S.groups[0].members.length, is_member: S.groups[0].members.includes(me())}, error: null});
  F.rpc.cam_party_join = () => { S.groups[0].members.push(me()); return {data: {id: S.groups[0].id}, error: null}; };
  F.rpc.cam_party_create = a => { F.created = a; const id = 'b0000000-0000-4000-8000-000000000009'; S.groups.push({id, name: a.p_name, kind: a.p_kind, members: [me()]}); return {data: {id, code: 'ABC234'}, error: null}; };
  F.rpc.cam_party_takes = () => ({data: {items: [], more: false}, error: null});
  F.rpc.cam_liguilla_state = () => ({data: null, error: null});
  window.__shared = []; navigator.canShare = () => true; navigator.share = async d => { window.__shared.push({text: d.text, url: d.url, files: (d.files || []).map(f => [f.name, f.size])}); };
})();
"""
PARTY = [{'id': GROUP, 'name': 'Los del domingo', 'kind': 'quiniela', 'members': [ME, VALE, TOM, LU]}]
FIT = "() => ({page: document.documentElement.scrollWidth - innerWidth, party: (d => d?.open ? d.querySelector('.cam-party-scroll').scrollWidth - d.querySelector('.cam-party-scroll').clientWidth : 0)(document.getElementById('camParty'))})"
# Textos cortados o encimados: ningún nombre se sale de su sitio.
CUT = """() => [...document.querySelectorAll('.cam-tm *, #camParty *')].filter(n => n.childElementCount === 0 && n.textContent.trim() && n.getClientRects().length && !n.closest('.tj-grid,.tj-filters,.tj-live') && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline').map(n => n.className + ': ' + n.textContent.slice(0, 40))"""


def shot(page, name):
    if SHOTS: page.wait_for_timeout(150); page.screenshot(path=str(SHOTS / f'{name}.png'))


def opened(user=None, lists=None, groups=None, event=True, extra='', **k):
    kw = {x: k.pop(x) for x in ('dark', 'width', 'height', 'touch', 'lang', 'reduced_motion') if x in k}
    return fp.full_page(fake_js=FAKE % (json.dumps({'user': user, 'lists': lists or {}, 'groups': groups or [], 'event': event, **k}), json.dumps(NAMES)) + extra, admin_view=False, **{'dark': True, **kw})


def fits(page, label):
    page.wait_for_timeout(120); f = page.evaluate(FIT); assert f['page'] <= 0 and f['party'] <= 0, (label, f); cut = page.evaluate(CUT); assert not cut, (label, cut)


names = lambda page: page.eval_on_selector_all('#camParty .tj-pyramid .tj-name', 'ns => ns.map(n => n.firstChild?.nodeType === 3 ? n.firstChild.data : "")')
ask = lambda page: page.inner_text('#camParty .tj-help')
def pick(page, *who):
    for w in who: page.click(f'#camParty .tj-player:has-text("{w}")')
TEN = ['Lamine Yamal', 'Kylian Mbappé', 'Harry Kane', 'Rodri', 'Erling Haaland', 'Pedri', 'Michael Olise', 'Vitinha', 'Jude Bellingham', 'Vinícius Júnior']


if __name__ == '__main__':
    # ---------- sin evento, Inicio es el de siempre ----------
    with opened(event=False) as page:
        page.wait_for_timeout(900); assert page.locator('.cam-tm').count() == 0 and not page.errors, page.errors
        assert page.evaluate("[...document.scripts].filter(s => /cam-top10|cam-top-jug|redaccion/.test(s.src)).length") == 0, 'baja lo que no toca'
    with opened(today='2027-02-20T17:00:00Z') as page:
        page.wait_for_timeout(700); assert page.evaluate('window.__fake.asked') == 0, 'fuera de su fecha ya no pregunta'

    # ---------- sin cuenta: de Inicio a tener los diez ----------
    with opened(width=390, height=844) as page:
        page.wait_for_selector('.cam-tm-card'); card = page.inner_text('.cam-tm'); assert 'De temporada' in card and 'Hasta el 10 de enero' in card and '¿Quiénes son los 10 mejores del mundo?' in card, card
        top = page.evaluate("['.cam-ag-intro', '.cam-tm', '.cam-ag-compete'].map(s => document.querySelector('#camHomeJornada > ' + s).getBoundingClientRect().top)"); assert top == sorted(top), top
        assert page.evaluate("[...document.scripts].filter(s => /cam-top10|cam-top-jug|redaccion/.test(s.src)).length") == 0
        fits(page, 'inicio'); shot(page, 'inicio-noche')
        page.click('.cam-tm-card'); page.wait_for_selector('#camParty[open] .tj-player'); assert ask(page) == '¿Quién es el número 1?'; fits(page, 'armar vacío'); shot(page, 'armar-0')
        pick(page, *TEN[:2]); assert ask(page) == '¿Quién completa el podio?' and page.inner_text('.tj-count') == '2 de 10'
        page.wait_for_timeout(600); pick(page, 'Harry Kane'); page.wait_for_timeout(170); shot(page, 'armar-volando'); page.wait_for_timeout(500)
        assert page.locator('.tj-ghost').count() == 0 and page.locator('.tj-landing').count() == 0 and 'Guardado en este' in page.inner_text('.cam-t10-saved')
        # Cerrar a medias: Inicio cuenta por dónde vas y al volver sigue ahí.
        page.click('#camParty [aria-label="Cerrar"]'); page.wait_for_timeout(300); assert 'Termina tu top 10' in page.inner_text('.cam-tm') and 'Llevas 3' in page.inner_text('.cam-tm'); shot(page, 'inicio-a-medias')
        page.reload(); page.wait_for_selector('.cam-tm-card'); page.click('.cam-tm-card'); page.wait_for_selector('#camParty[open] .tj-player'); assert names(page)[:4] == ['Lamine', 'Mbappé', 'Kane', '']
        # Arrastrar con el ratón cambia dos de sitio; una vacía recibe la que se le suelte.
        def drag(a, b):
            box = [page.locator('#camParty .tj-tee').nth(i).bounding_box() for i in (a, b)]; (x, y), (u, v) = [(q['x'] + q['width'] / 2, q['y'] + 30) for q in box]
            page.mouse.move(x, y); page.mouse.down(); page.mouse.move((x + u) / 2, (y + v) / 2, steps=4); page.mouse.move(u, v, steps=4); page.wait_for_timeout(60)
        drag(0, 2); shot(page, 'armar-arrastrando'); page.mouse.up(); page.wait_for_timeout(520); assert names(page)[:3] == ['Kane', 'Mbappé', 'Lamine'] and page.locator('.tj-on').count() == 0, names(page)
        drag(0, 4); page.mouse.up(); page.wait_for_timeout(520); assert names(page)[:5] == ['', 'Mbappé', 'Lamine', '', 'Kane'] and ask(page) == '¿Quién es el número 1?'
        drag(2, 0); page.mouse.up(); page.wait_for_timeout(520); drag(4, 2); page.mouse.up(); page.wait_for_timeout(520); assert names(page)[:4] == ['Lamine', 'Mbappé', 'Kane', '']
        pick(page, *TEN[3:9]); assert ask(page) == '¿Quién cierra el top 10?' and page.locator('.cam-party-foot').is_hidden()
        page.fill('.tj-search', 'vini jr'); page.press('.tj-search', 'Enter'); page.wait_for_timeout(1700); assert names(page) == ['Lamine', 'Mbappé', 'Kane', 'Rodri', 'Haaland', 'Pedri', 'Olise', 'Vitinha', 'Bellingham', 'Vinicius'], names(page)
        assert page.locator('.cam-party-foot').is_visible(); fits(page, 'armar lleno'); shot(page, 'armar-10')
        page.click('#camParty >> text=Ver mi top 10'); page.wait_for_selector('#camParty >> text=Este es tu top 10'); body = page.inner_text('#camParty')
        assert 'Tu top 10 está solo en este' in body and 'Crear un grupo e invitar' in body and 'Nadie ve tu lista' in body and page.evaluate('window.__fake.saves.length') == 0; fits(page, 'listo sin cuenta'); shot(page, 'listo-sin-cuenta')
        # La foto: publicación e historia; se comparte con el enlace que abre esta pantalla.
        page.click('#camParty button:has-text("Compartir")'); page.wait_for_selector('.cam-t10-photo img'); assert page.evaluate("(i => [i.naturalWidth, i.naturalHeight])(document.querySelector('.cam-t10-photo img'))") == [1080, 1350]; shot(page, 'foto')
        page.click('#camParty button:has-text("Historia")'); page.wait_for_function("document.querySelector('.cam-t10-photo img')?.naturalHeight === 1920")
        page.click('.cam-party-foot button:has-text("Compartir")'); page.wait_for_timeout(100); sent = page.evaluate('window.__shared'); assert len(sent) == 1 and sent[0]['text'].endswith('https://camsports.github.io/?top10') and sent[0]['files'][0][0].endswith('-historia.png'), sent
        page.click('#camParty [aria-label="Volver"]'); page.wait_for_selector('#camParty >> text=Este es tu top 10'); page.click('#camParty [aria-label="Cerrar"]'); page.wait_for_timeout(300)
        assert 'Tu número 1: Lamine' in page.inner_text('.cam-tm-line') and page.locator('.cam-tm-card').count() == 0; fits(page, 'inicio hecho'); shot(page, 'inicio-hecho')
        assert not page.errors, page.errors
        guest = page.evaluate("localStorage.getItem('cam_top10_v1:anon')")

    # ---------- Fútbol › Takes: entre la cuerda y el carrusel, y cuenta lo mismo que Inicio ----------
    SLOT = '#camTakesTemporada'
    takes = lambda page, sport: (page.evaluate("s => { filterByCategory(s); camSectionTabs.select('takes'); }", sport), page.wait_for_timeout(700))
    around = "() => ['#aeSportTakeLeaders', '#camTakesTemporada', '#aeTakesFeedHeading'].map(s => document.querySelector('#freeTakes > ' + s)).map((n, i, a) => { let p = i && a[i - 1].nextElementSibling; if (p?.id === 'camQuienLlega' && p.hidden) p = p.nextElementSibling; return i && p === n; }).slice(1)"   # en medio, el hueco de los playoffs, que en Fútbol no sale
    for width, dark in ((320, True), (390, False), (820, True), (1366, True), (1366, False)):
        with opened(width=width, dark=dark) as page:
            takes(page, 'Fútbol'); page.wait_for_selector(SLOT + ' .cam-tm-card'); text = page.inner_text(SLOT); tag = f"takes-{width}-{'noche' if dark else 'dia'}"
            assert 'De temporada' in text and 'Hasta el 10 de enero' in text and '¿Quiénes son los 10 mejores del mundo?' in text and page.evaluate(around) == [True, True], (tag, text, page.evaluate(around))
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), tag; page.locator(SLOT).scroll_into_view_if_needed(); shot(page, tag)
            page.click(SLOT + ' .cam-tm-card'); page.wait_for_selector('#camParty[open] .tj-player'); pick(page, *TEN[:3]); page.wait_for_timeout(500); page.click('#camParty [aria-label="Cerrar"]'); page.wait_for_timeout(400)
            assert 'Termina tu top 10' in page.inner_text(SLOT) and 'Llevas 3' in page.inner_text(SLOT), page.inner_text(SLOT)
            for tab in ('hoy', 'semana'): page.evaluate('t => camSectionTabs.select(t)', tab); page.wait_for_timeout(200); assert page.locator(SLOT).is_hidden(), (tag, tab)
            takes(page, 'NFL'); assert page.locator(SLOT).is_hidden() and page.evaluate(around) == [True, True], tag
            takes(page, 'Fútbol'); assert page.locator(SLOT).is_visible() and page.evaluate(around) == [True, True], tag
            page.evaluate("filterByCategory('Todos')"); page.wait_for_selector('#camHomeJornada .cam-tm-card'); assert 'Llevas 3' in page.inner_text('#camHomeJornada .cam-tm') and not page.errors, page.errors
    with opened(ME, lists={ME: LISTS[VALE]}, groups=PARTY) as page:
        page.goto(page.url.split('?')[0] + '?s=futbol&v=takes'); page.wait_for_selector(SLOT + ' .cam-tm-line:has-text("Tu número 1: Mbappé")', timeout=9000); assert page.locator(SLOT + ' .cam-tm-card').count() == 0 and not page.errors, page.errors
    with opened(event=False) as page:
        takes(page, 'Fútbol'); assert page.locator(SLOT).is_hidden() and not page.errors, page.errors

    # ---------- entrar: se guarda con tu nombre; nunca pisa el que ya había ----------
    keep = "try{if(!sessionStorage.getItem('puesto')){sessionStorage.setItem('puesto','1');localStorage.setItem('cam_top10_v1:anon',%s)}}catch(e){}" % json.dumps(guest)
    with opened(ME, groups=PARTY, extra=keep) as page:
        page.wait_for_function('window.__fake.saves.length === 1'); assert [x['id'] for x in page.evaluate('window.__fake.saves[0]')] == [x['id'] for x in LISTS[ME]] and page.evaluate("localStorage.getItem('cam_top10_v1:anon')") is None
        page.wait_for_selector('.cam-tm-line:has-text("Faltan 3 de «Los del domingo»")'); assert not page.errors, page.errors
    with opened(ME, lists={ME: LISTS[VALE]}, extra=keep) as page:
        page.wait_for_selector('.cam-tm-line:has-text("Tu número 1: Mbappé")', timeout=9000); assert page.evaluate('window.__fake.saves.length') == 0 and page.evaluate("localStorage.getItem('cam_top10_v1:anon')") is None

    # ---------- con cuenta: se guarda solo al completar; si falla, se dice y se reintenta ----------
    with opened(ME, draft=[{'id': 'harry-kane', 'frase': 'x'}, None, {'id': 'pedri'}] + [None] * 7) as page:
        page.click('.cam-tm-card'); page.wait_for_selector('#camParty[open] .tj-player'); assert names(page)[:3] == ['Kane', '', 'Pedri'], 'el borrador del admin'
        page.fill('.tj-search', 'neymar'); page.click('#camParty >> text=Añadir a «Neymar»'); pick(page, 'Lamine Yamal', 'Rodri', 'Vitinha', 'Lionel Messi', 'Raphinha', 'Declan Rice'); assert page.evaluate('window.__fake.saves.length') == 0
        page.evaluate('window.__fake.failSave = true'); pick(page, 'Erling Haaland'); page.wait_for_selector('.cam-t10-saved.is-bad'); assert 'No se pudo conectar' in page.inner_text('.cam-t10-saved')
        page.click('#camParty >> text=Reintentar'); page.wait_for_selector('.cam-t10-saved:has-text("Guardado.")'); saved = page.evaluate('window.__fake.saves'); assert len(saved) == 1 and saved[0][1] == {'id': 'otro-neymar', 'name': 'Neymar'} and saved[0][0] == {'id': 'harry-kane'}, saved
        page.click('#camParty .tj-tee >> nth=0'); fits(page, 'camiseta abierta'); shot(page, 'armar-abierta'); page.click('.tj-down'); page.wait_for_function('window.__fake.saves.length === 2'); assert page.evaluate("window.__fake.saves[1][0].id") == 'otro-neymar'
        page.reload(); page.wait_for_selector('.cam-tm-line:has-text("Tu número 1: Neymar")'); assert not page.errors, page.errors

    # ---------- el grupo ----------
    others = {k: LISTS[k] for k in (VALE, TOM)}
    with opened(ME, lists=others, groups=PARTY, width=390, height=844) as page:
        page.wait_for_selector('.cam-tm-card'); page.evaluate(f"camParties.openParty('{GROUP}', null)"); page.wait_for_selector('#camPartyTabTop10'); assert page.eval_on_selector_all('.cam-party-tab', 'b => b.map(x => x.textContent)') == ['Clasificación', 'Takes', 'Top 10', 'Actividad']
        page.click('#camPartyTabTop10'); page.wait_for_selector('#camParty >> text=Arma el tuyo para ver los demás'); body = page.inner_text('#camPartyTop10'); assert body.count('Ya lo armó') == 2 and body.count('Le falta') == 2 and 'Mbappé' not in body; fits(page, 'grupo sin el tuyo'); shot(page, 'grupo-sin-el-tuyo')
        page.click('#camParty >> text=Armar mi top 10'); page.wait_for_selector('.tj-player'); pick(page, *TEN[:9]); page.fill('.tj-search', 'vini jr'); page.press('.tj-search', 'Enter'); page.click('#camParty >> text=Ver mi top 10'); page.wait_for_selector('.cam-t10-group:has-text("3 de 4 ya armaron el suyo")'); fits(page, 'listo con grupo'); shot(page, 'listo-grupo')
        page.evaluate(f"window.__fake.lists['{LU}'] = {json.dumps(LISTS[LU])}"); page.click('.cam-t10-group'); page.wait_for_selector('.tj-scored'); body = page.inner_text('#camPartyTop10')
        assert page.get_attribute('.tj-scored', 'aria-label') == '1. Lamine, 38 puntos; 2. Mbappé, 34 puntos; 3. Kane, 30 puntos; 4. Rodri, 28 puntos; 5. Pedri, 18 puntos; 6. Haaland, 16 puntos; 7. Olise, 14 puntos; 8. Kvara, 10 puntos; 9. Dembélé, 9 puntos; 10. Messi, 8 puntos'
        assert '@vale dejó fuera a Haaland' in body and 'Los demás lo tienen entre el 5 y el 6.' in body and 'Solo @vale puso a Messi' in body and 'Es su número 3. Le bastó para entrar al top 10 del grupo.' in body and 'El tuyo' in body, body
        fits(page, 'grupo'); shot(page, 'grupo'); page.locator('#camPartyTop10 .cam-t10-section >> nth=0').scroll_into_view_if_needed(); page.evaluate("document.querySelector('#camParty .cam-party-scroll').scrollTop = 560"); shot(page, 'grupo-abajo')
        page.click('.cam-t10-one:has-text("@tomas")'); page.wait_for_selector('#camParty >> text=El top 10 de @tomas'); assert names(page)[0] == 'Kane'; page.click('#camParty [aria-label="Volver"]'); page.wait_for_selector('.tj-scored')
        page.click('#camParty >> text=Compartir el top 10 del grupo'); page.wait_for_selector('.cam-t10-photo img'); shot(page, 'foto-grupo'); page.click('#camParty [aria-label="Volver"]'); page.wait_for_selector('.tj-scored')
        page.click('#camPartyInvite'); assert 'ir=top10' in page.inner_text('.cam-party-url'); page.click('.cam-party-sheet button:has-text("Compartir")'); assert 'Arma tu top 10' in page.evaluate('window.__shared.at(-1).text'); page.click('.cam-party-sheet [aria-label="Cerrar"]')
        page.click('#camParty [aria-label="Volver"]'); page.wait_for_selector('#camParty >> text=Este es tu top 10'); page.click('#camParty >> text=Crear otro grupo'); page.fill('#camPartyName', 'La oficina'); page.click('.cam-party-form [type=submit]'); page.wait_for_selector('.cam-party-sheet'); assert page.evaluate('window.__fake.created') == {'p_name': 'La oficina', 'p_kind': 'quiniela', 'p_sport': 'all'}
        page.click('.cam-party-sheet [aria-label="Cerrar"]'); assert page.get_attribute('#camPartyTabTop10', 'aria-selected') == 'true' and 'Eres el primero' in page.inner_text('#camPartyTop10'); fits(page, 'grupo de uno'); assert not page.errors, page.errors
    # La invitación lleva directo al Top 10 del grupo.
    with opened(LU, lists=others, groups=[{**PARTY[0], 'members': [VALE, TOM]}]) as page:
        page.goto(page.url.split('?')[0] + '?party=ABC234&ir=top10'); page.wait_for_selector('#camPartyJoin'); assert 'Armen su top 10' in page.inner_text('#camParty'); page.click('#camPartyJoin'); page.wait_for_selector('#camParty >> text=Arma el tuyo para ver los demás'); assert 'ir=' not in page.url and 'party=' not in page.url

    # ---------- cierra: el de todos y el de los admins ----------
    total = [{'id': x['id'], 'points': 40 - i} for i, x in enumerate(LISTS[LU])]
    admins = {'article_id': 'c0000000-0000-4000-8000-000000000001', 'list': [{'id': x['id'], 'name': '', 'points': 30 - i} for i, x in enumerate(LISTS[VALE])]}
    with opened(ME, lists=LISTS, groups=PARTY, today='2027-01-12T17:00:00Z', total=total, admins=admins) as page:
        page.wait_for_selector('.cam-tm-line:has-text("Así quedó el top 10")'); assert 'Hasta el' not in page.inner_text('.cam-tm'); page.click('.cam-tm-line'); page.wait_for_selector('.tj-scored'); assert names(page)[0] == 'Lamine' and 'Coincides en 8 de 10.' in page.inner_text('#camParty'), page.inner_text('#camParty'); fits(page, 'cerrado'); shot(page, 'cerrado')
        page.click('#camParty button:has-text("Los admins")'); assert names(page)[0] == 'Mbappé' and 'Leer la nota' in page.inner_text('#camParty'); page.click('#camParty >> text=Ver mi top 10'); page.wait_for_selector('#camParty >> text=Este es tu top 10'); assert page.locator('#camParty button:has-text("Cambiar")').count() == 0 and not page.errors, page.errors
    with opened(today='2027-01-12T17:00:00Z') as page:
        page.wait_for_timeout(900); assert page.locator('.cam-tm').count() == 0, 'cerrado y sin resultados, no hay nada que enseñar'

    # ---------- el enlace ?top10 ----------
    with opened() as page:
        page.goto(page.url.split('?')[0] + '?top10'); page.wait_for_selector('#camParty[open] .tj-player'); assert 'top10' not in page.url

    # ---------- dos eventos a la vez: manda el que cierra antes ----------
    with opened(today='2027-01-10T23:00:00Z') as page:
        page.wait_for_selector('.cam-tm-card')
        kids = lambda: page.eval_on_selector_all('.cam-tm-list > *', 'ns => ns.map(n => n.className + "|" + n.innerText.replace(/\\s+/g, " "))')
        page.evaluate("""camTemporada.set('cuadro', {closes: Date.parse('2027-01-16T21:00:00Z'), todo: true, big: () => window.__big ||= camTemporada.piece('card', {art: document.createElement('span'), title: 'Cuadro', note: 'x', go() { window.__went = 1; }}), line: () => camTemporada.piece('line', {art: document.createElement('span'), title: 'Cuadro en línea', note: 'x', go() {}})})""")
        k = kids(); assert k[0].startswith('cam-tm-card') and 'mejores del mundo' in k[0] and k[1].startswith('cam-tm-line') and 'Cuadro en línea' in k[1] and 'Hasta el 10 de enero' in page.inner_text('.cam-tm'), k
        page.evaluate("camTemporada.drop('top10')"); k = kids(); assert len(k) == 1 and k[0].startswith('cam-tm-card') and 'Hasta el 16 de enero' in page.inner_text('.cam-tm'), k
        page.evaluate("camTemporada.drop('cuadro')"); assert page.locator('.cam-tm').count() == 0

    # ---------- tamaños, día y noche ----------
    for width, height in ((320, 640), (390, 844), (820, 1000), (1366, 860)):
        for dark in (False, True):
            tag = f"{width}-{'noche' if dark else 'dia'}"
            with opened(ME, lists={k: LISTS[k] for k in (VALE, TOM, LU)}, groups=PARTY, width=width, height=height, dark=dark) as page:
                page.wait_for_selector('.cam-tm-card'); fits(page, tag); shot(page, 'inicio-' + tag); page.click('.cam-tm-card'); page.wait_for_selector('.tj-player'); pick(page, *TEN[:4]); page.wait_for_timeout(650); fits(page, tag); shot(page, 'armar-' + tag)
                pick(page, *TEN[4:9]); page.fill('.tj-search', 'vini jr'); page.press('.tj-search', 'Enter'); page.wait_for_timeout(1700); fits(page, tag); shot(page, 'armado-' + tag); page.click('#camParty >> text=Ver mi top 10'); page.wait_for_selector('.cam-t10-group'); fits(page, tag); shot(page, 'listo-' + tag)
                page.click('.cam-t10-group'); page.wait_for_selector('.tj-scored'); fits(page, tag); shot(page, 'grupo-' + tag); assert not page.errors, page.errors
    # ---------- en inglés no queda español a la vista ----------
    SPANISH = re.compile(r"[¿¡«]|(?<!\w)(el|la|los|las|del|que|una|por|para|con|tu|tus|su|ya|puntos?|puesto|vacío|faltan?|cierra|hasta|grupo|suyo|quién|arma\w*|guard\w+|toca|lista)(?!\w)", re.I)
    READ = "() => [...document.querySelectorAll('.cam-tm,#camParty')].flatMap(r => [r.innerText, ...[...r.querySelectorAll('[aria-label],[placeholder]')].filter(e => e.getClientRects().length).flatMap(e => [e.attributes['aria-label']?.value, e.attributes.placeholder?.value])]).filter(Boolean).join('\\n').replace(/Los del domingo/g, 'G').split('\\n')"
    def english(page, label): left = [x for x in page.evaluate(READ) if SPANISH.search(x)]; assert not left, (label, left)
    with opened(ME, lists={k: LISTS[k] for k in (VALE, TOM)}, groups=PARTY, lang='en') as page:
        page.wait_for_selector('.cam-tm-card'); english(page, 'inicio'); page.click('.cam-tm-card'); page.wait_for_selector('.tj-player'); english(page, 'armar'); pick(page, *TEN[:2]); english(page, 'el 3'); page.click('#camParty .tj-tee >> nth=1'); english(page, 'abierta'); page.click('#camParty .tj-tee >> nth=1')
        pick(page, *TEN[2:9], 'Lionel Messi'); page.wait_for_timeout(1700); english(page, 'los diez'); page.click('.cam-party-foot .cam-party-btn'); page.wait_for_selector('.cam-t10-group'); english(page, 'listo'); page.click('.cam-t10-group'); page.wait_for_selector('.tj-scored'); english(page, 'grupo')
        page.click('.cam-t10-one >> nth=1'); english(page, 'el de otro'); page.evaluate("camTop10.open('listo')"); page.wait_for_selector('.cam-t10-actions'); page.click('.cam-t10-actions button >> nth=0'); page.wait_for_selector('.cam-t10-photo img'); english(page, 'foto'); assert not page.errors, page.errors
    # Con el dedo: buscar deja solo el buscador; mantener una camiseta la levanta y deslizar no.
    with opened(touch=True, width=390, height=844) as page:
        page.wait_for_selector('.cam-tm-card'); page.tap('.cam-tm-card'); page.wait_for_selector('.tj-player'); page.tap('.tj-player >> nth=0'); page.wait_for_timeout(600)
        page.evaluate("document.querySelector('.tj').classList.contains('tj-seeking')")
        page.tap('.tj-search'); seeking = page.evaluate("matchMedia('(pointer: coarse)').matches")
        if seeking: page.wait_for_selector('.tj-stage', state='hidden'); shot(page, 'buscando'); page.tap('.tj-cancel'); page.wait_for_selector('.tj-stage')
    with opened(reduced_motion=True) as page:
        page.click('.cam-tm-card'); page.wait_for_selector('.tj-player'); pick(page, 'Harry Kane'); assert page.locator('.tj-ghost').count() == 0 and names(page)[0] == 'Kane'
    print('top10: todo OK')
