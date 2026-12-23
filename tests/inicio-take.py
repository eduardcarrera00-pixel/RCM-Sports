"""Inicio: «El Take del día» y «Ahora, demuéstralo» (22 dic 2026, pedido de Eduard).

  · un solo Take para votar ahí mismo, sin carrusel, pestañas ni porcentajes;
  · es del último día con Takes y, ese día, van primero los de la gente;
  · nunca pregunta «¿Va a pasar?» de algo que ya pasó, ni en Inicio ni en el mazo de Takes; esos textos
    siguen en la Hemeroteca y en el debate, sin la etiqueta «iba con…»;
  · votar: sin sesión pide entrar; con sesión guarda y ofrece Comentar o el siguiente;
  · «Ahora, demuéstralo»: un solo botón, a la quiniela que cierra antes, sin frase ni enlaces (23 dic 2026).

Uso: python3 -B tests/inicio-take.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
USER = "window.__fake.user=" + json.dumps({'id': '99999999-0000-4000-8000-000000000001', 'email': 'ana@example.test', 'user_metadata': {'username': 'ana_prueba'}}) + ";"
DATA = r"""
window.__camIntroTest = true;
(() => {
  const F = window.__fake, ed = 'Se ve en el campo.\n\nEditorial CAM SPORTS.';
  const tk = (n, sport, competition, title, days, up, body) => ({id: '70000000-0000-4000-8000-00000000000' + n, author_id: '88f58f66-b74f-4aa2-8b92-23845678cec' + n, author: 'aficion_' + n,
    sport, competition, title, body: body || 'Porque sí.', created_at: new Date(Date.now() - days * 864e5).toISOString(), upvotes: up, downvotes: 1, my_vote: null});
  const list = [tk(1, 'nfl', 'NFL', 'Buffalo ganará la AFC esta temporada', 3, 40), tk(2, 'football', 'laliga', 'El Betis acabará cuarto en LaLiga', 0, 9, ed),
    tk(3, 'football', 'champions', 'El Arsenal llegará a la final de la Champions', 0, 0), tk(4, 'football', 'champions', 'Joselu, el fichaje que acabaría llevando al Madrid a Wembley', 0, 50, ed),
    tk(5, 'nfl', 'nfl', 'El último elegido del draft llevaría a San Francisco al Super Bowl', 0, 50, ed), tk(6, 'nfl', 'NFL', 'Este ya se selló y ganará', 0, 60),
    tk(7, 'football', 'Fútbol', 'Real Madrid campeón', 1, 0)];
  F.rpc.ae_public_take_feed = a => ({data: list.filter(t => !a?.p_sport || a.p_sport === 'all' || t.sport === a.p_sport).map(t => ({...t})), error: null});
  F.rpc.ae_public_take_verdicts = () => ({data: [{take_id: list[5].id, outcome: 'hit'}], error: null});
  F.rpc.ae_vote_free_take = a => { list.find(t => t.id === a.p_take_id).my_vote = a.p_value; return {data: a.p_value, error: null}; };
})();
"""
GAMES = r"""
(() => {
  const at = h => new Date(Date.now() + h * 36e5 + 3e4).toISOString();
  for (const g of window.__fake.tables.cam_nfl_games || []) g.kickoff = at(%d);
  for (const g of window.__fake.tables.cam_football_games || []) g.kickoff = at(%d);
})();
"""
STATE = """() => {
  const shown = n => n && n.getClientRects().length > 0, q = s => document.querySelector('#camHomeJornada ' + s);
  const top = s => shown(q(s)) ? Math.round(q(s).getBoundingClientRect().top + scrollY) : null;
  return {
    order: ['.cam-ag-intro', '.cam-boleto', '.cam-ag-compete', '[data-row="news"]'].map(top),
    head: q('.cam-boleto-heading')?.textContent, title: q('.cam-boleto-title')?.textContent, meta: [...document.querySelectorAll('#camHomeJornada .cam-boleto-top > span')].map(n => n.textContent),
    pct: /\\d ?%/.test(q('.cam-boleto')?.textContent || ''), old: [...document.querySelectorAll('.cam-take-filters, .cam-home-takes-track, #aeHomeTakesPopular, #aeHomeTakesUnpopular, .cam-ag-reasons')].filter(shown).length,
    band: [...document.querySelectorAll('.cam-ag-band > span')].map(n => n.textContent.replace(/\\u00a0/g, ' ')),
    main: [...document.querySelectorAll('.cam-ag-main-text > *')].map(n => n.textContent.replace(/\\u00a0/g, ' ')), extra: document.querySelectorAll('.cam-ag-link, .cam-ag-lead').length,
    small: [...document.querySelectorAll('.cam-boleto button, .cam-ag-compete button')].filter(b => shown(b) && Math.min(b.getBoundingClientRect().height, b.getBoundingClientRect().width) < 44).map(b => b.textContent),
    cut: [...document.querySelectorAll('.cam-boleto button, .cam-ag-compete button, .cam-ag-main-text > *')].filter(b => shown(b) && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent),
    overflow: document.documentElement.scrollWidth - innerWidth
  };
}"""
VOTES = "() => window.__fake.calls.filter(c => c.rpc === 'ae_vote_free_take').map(c => c.args)"
CHOICE = '#camHomeJornada .cam-boleto-choice'

for width, dark, nfl, football in ((390, True, 59, 90), (390, False, 90, 5), (320, True, 90, 16), (320, False, 59, 90), (1366, True, 59, 90), (1366, False, 90, 5)):
    where = f'{width} {"noche" if dark else "día"}'
    with fp.full_page(BASE + DATA + GAMES % (nfl, football) + USER, dark=dark, width=width, touch=width < 761) as page:
        page.wait_for_selector('#camHomeJornada .cam-boleto-card'); page.wait_for_timeout(600)
        s = page.evaluate(STATE)
        assert None not in s['order'] and s['order'] == sorted(s['order']), f'{where}: orden {s["order"]}'
        assert s['head'] == 'El Take del día' and s['title'] == 'El Arsenal llegará a la final de la Champions', f'{where}: {s["title"]}'
        assert s['meta'] == ['@aficion_3', 'Champions'], f'{where}: {s["meta"]}'
        assert not s['pct'] and not s['old'], f'{where}: porcentaje o listas de antes {s}'
        first = nfl < football
        left = {59: '2 d 11 h', 5: '5 h', 16: '16 h'}[min(nfl, football)]
        assert s['main'] == ['¿Le ganas al editor?' if first else '¿Quién gana?', 'Elige quién gana cada partido'], f'{where}: {s["main"]}'
        assert s['band'] == ['Quiniela NFL' if first else 'Quiniela de fútbol', 'Cierra en ' + left], f'{where}: {s["band"]}'
        assert s['extra'] == 0, f'{where}: sobran la frase o los enlaces de antes'
        assert not s['small'] and not s['cut'] and s['overflow'] <= 0, f'{where}: {s["small"]} {s["cut"]} {s["overflow"]}'
        if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True); page.screenshot(path=str(SHOTS / f'inicio-{width}-{"noche" if dark else "dia"}.png'), full_page=True)
        page.click('.cam-ag-main'); page.wait_for_timeout(500)
        assert page.evaluate("() => document.body.classList.contains('ae-is-nfl')") == first, f'{where}: el botón abre la otra quiniela'
        assert not page.errors, page.errors

with fp.full_page(BASE + DATA, width=390) as page:
    page.wait_for_selector(CHOICE)
    page.click(CHOICE + '.is-yes'); page.wait_for_timeout(400)
    assert not page.evaluate(VOTES), 'votó sin sesión'

with fp.full_page(BASE + DATA + USER, width=390) as page:
    page.wait_for_selector(CHOICE)
    seen = []
    for i in range(4):
        seen.append(page.inner_text('#camHomeJornada .cam-boleto-title'))
        page.click(CHOICE + ('.is-no' if i else '.is-yes')); page.wait_for_timeout(500)
        text = page.inner_text('#camHomeJornada .cam-boleto')
        assert ('Dijiste: ' + ('No va' if i else 'Va') + ' a pasar') in text and 'Comentar' in text and '%' not in text, text
        assert ('Siguiente Take' in text) == (i < 3), text
        if i < 3: page.click(CHOICE + '.is-plain'); page.wait_for_timeout(300)
    assert seen == ['El Arsenal llegará a la final de la Champions', 'El Betis acabará cuarto en LaLiga', 'Real Madrid campeón', 'Buffalo ganará la AFC esta temporada'], seen
    assert [v['p_value'] for v in page.evaluate(VOTES)] == [1, -1, -1, -1]
    # Sin más Takes: el botón lleva a la sección, y ahí lo ya pasado no se vota pero se puede leer.
    page.click(CHOICE + '.is-plain'); page.wait_for_timeout(1200)
    assert page.evaluate("() => currentCategory") == 'Takes'
    st = page.evaluate("""() => { const o = window.camTakesOraculo, t = o._state.takes;
      return {vota: t.filter(o.isOpen).map(x => x.title), mazo: document.querySelector('.cam-tk-deck').textContent}; }""")
    assert 'Real Madrid campeón' in st['vota'] and not any(re.search('Joselu|último elegido', x) for x in st['vota']), st
    assert not re.search('Joselu|último elegido', st['mazo']), st
    page.evaluate("() => window.camTakesOraculo.openHemeroteca({})"); page.wait_for_timeout(600)
    page.evaluate("() => document.querySelector('.cam-tkv-page, #camTakesOraculo, main').scrollIntoView()")
    body = page.inner_text('#mainContent')
    assert 'Joselu' in body and 'último elegido' in body, 'los Takes de algo ya pasado no están en la Hemeroteca'
    assert not page.errors, page.errors

# Lo ya pasado se comenta sin «iba con…», en «Se está debatiendo» y dentro de la conversación; un Take que se vota sí lo lleva.
TALK = r"""
(() => {
  const F = window.__fake, at = new Date().toISOString();
  F.rpc.ae_public_take_reply_counts = a => ({data: a.p_take_ids.filter(id => /[14]$/.test(id)).map(id => ({take_id: id, reply_count: 1})), error: null});
  F.rpc.ae_take_comment_thread = a => ({data: [{id: 'c' + a.p_take_id, take_id: a.p_take_id, parent_id: null, author_id: 'u-1', author: 'colchonero', body: 'Lo vi venir.', created_at: at}], error: null});
  F.rpc.ae_take_reply_vote_totals = () => ({data: [], error: null});
  F.rpc.ae_take_comment_sides = () => ({data: [{user_id: 'u-1', value: -1}], error: null});
})();
"""
with fp.full_page(BASE + DATA + TALK + USER, width=390) as page:
    page.evaluate("filterByCategory('Takes')"); page.wait_for_selector('.cam-tkv-talks .cam-tkv-talk-who')
    page.wait_for_timeout(600)
    # 23 dic 2026: un debate a la vez, con flechas.
    read = lambda: page.evaluate("() => { const c = document.querySelector('.cam-tkv-talks'); return [c.querySelector('.cam-tkv-talk-take').textContent.split(/[ ,]/)[0], c.querySelector('.cam-tkv-talk-who').textContent, c.querySelector('.cam-tkv-pager-mini').textContent]; }")
    seen = {}
    for _ in range(2):
        name, who, pos = read(); seen[name] = who.replace('@colchonero', '').strip(); assert pos.endswith('de 2'), pos
        page.click('.cam-tkv-talks .cam-tkv-arrow.is-next'); page.wait_for_timeout(200)
    assert seen == {'Joselu': '', 'Buffalo': 'iba con No va a pasar'}, seen
    for name, pills in (('Joselu', []), ('Buffalo', ['iba con No va a pasar'])):
        if read()[0] != name: page.click('.cam-tkv-talks .cam-tkv-arrow.is-next'); page.wait_for_timeout(200)
        page.click('.cam-tkv-talks .cam-tkv-talk-say')
        page.wait_for_selector('#aeTakeDiscussion[open]'); page.wait_for_function("() => document.querySelector('#aeTakeDiscussion').textContent.includes('Lo vi venir.')")
        assert page.evaluate("() => [...document.querySelectorAll('#aeTakeDiscussion .cam-tv-side')].map(n => n.textContent)") == pills, name
        page.click('#aeDiscussionClose'); page.wait_for_timeout(400)
    assert not page.errors, page.errors

# A quien lo escribió no se le pide votar su propio Take.
with fp.full_page(BASE + DATA.replace("'88f58f66-b74f-4aa2-8b92-23845678cec' + n", "n === 3 ? '99999999-0000-4000-8000-000000000001' : '88f58f66-b74f-4aa2-8b92-23845678cec' + n") + USER, width=390) as page:
    page.wait_for_selector(CHOICE); page.wait_for_timeout(500)
    assert page.inner_text('#camHomeJornada .cam-boleto-title') == 'El Betis acabará cuarto en LaLiga', 'le ofrece su propio Take'

# Sin conexión a los Takes, el resto de Inicio sigue.
with fp.full_page(BASE + DATA + "window.__fake.rpc.ae_public_take_feed = () => ({data: null, error: {message: 'x'}});", width=390) as page:
    page.wait_for_selector('.cam-ag-compete'); page.wait_for_timeout(800)
    s = page.evaluate(STATE)
    assert s['order'][1] is None and s['order'][2] and s['order'][3], s
print('inicio-take: OK')
