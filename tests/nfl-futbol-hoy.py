"""NFL y Fútbol, pestaña «Hoy» (22 dic 2026, pedido de Eduard).

  · las dos abren en Hoy con el mismo orden: ¿Quién gana? → Take → Power Rankings → Últimas noticias;
  · sin el bloque grande de noticias: solo las tres últimas de ese deporte, al final de Hoy y de la página de escritorio;
  · Fútbol abre en la liga del próximo partido abierto y respeta la que elige la persona;
  · Power Rankings de Champions: guardar dos veces la misma lista no borra las flechas;
  · ninguna cinta de Power Rankings se mueve sola y la ventana de sección no sale sola (queda en la «i»);
  · votar el Take: sin sesión pide entrar; con sesión guarda y ofrece Comentar o el siguiente, sin porcentajes;
  · las direcciones de antes siguen abriendo: ?v=quiniela, ?v=takes, y ?v=noticias en Hoy;
  · «Ver Top 10» abre la lista de Hoy con los diez; los admins tienen ahí «Editar ranking» en modo edición;
  · escritorio: la página continua de siempre, sin Hoy.

Uso: python3 -B tests/nfl-futbol-hoy.py [--shots DIR]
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
  const F = window.__fake, T = F.tables;
  T.champions_clubs = ['Real Madrid', 'Barcelona', 'Paris Saint-Germain', 'Borussia Dortmund', 'Real Betis', 'Arsenal', 'Bayern', 'Inter', 'Liverpool', 'City', 'Porto']
    .map((name, i) => ({id: String(i + 1), name, logo: '', season: '2026/27', participating: true}));
  const e = (id, edition, h, ids) => ({id, edition, season: '2026/27', published_at: new Date(Date.now() - h * 36e5).toISOString(), team_ids: ids.map(String)});
  T.champions_rankings = [e('r3', 'Jornada 6', 10, [1,2,3,4,5,6,7,8,9,10]), e('r2', 'Jornada 6', 11, [1,2,3,4,5,6,7,8,9,10]), e('r1', 'Jornada 5', 200, [3,2,1,6,7,8,9,10,11,5])];
  const tk = (n, sport, competition, title, up, down, body) => ({id: '70000000-0000-4000-8000-00000000000' + n, author_id: '88f58f66-b74f-4aa2-8b92-23845678cec' + n, author: 'aficion_' + n, sport, competition,
    title, body: body || 'Porque sí.', created_at: new Date(Date.now() - 864e5).toISOString(), upvotes: up, downvotes: down, my_vote: null});
  const list = [tk(1, 'nfl', 'NFL', 'Buffalo ganará la AFC esta temporada', 11, 2), tk(2, 'nfl', 'NFL', 'Un corredor será el MVP', 2, 3),
    tk(3, 'football', 'champions', 'El Arsenal llegará más lejos que el City en esta Champions', 7, 3), tk(4, 'nfl', 'NFL', 'Este ya se selló', 40, 2),
    tk(5, 'champions', 'champions', 'Joselu, el fichaje que acabaría llevando al Madrid a Wembley', 30, 3, 'Ya lo vimos.\n\nEditorial CAM SPORTS.'), tk(6, 'nfl', 'NFL', 'La apuesta que salió mal con Aaron Rodgers y los Jets', 30, 3, 'Ya lo vimos.\n\nEditorial CAM SPORTS.')];
  F.rpc.ae_public_take_feed = a => ({data: list.filter(t => !a?.p_sport || a.p_sport === 'all' || t.sport === a.p_sport).map(t => ({...t})), error: null});
  F.rpc.ae_public_take_verdicts = () => ({data: [{take_id: list[3].id, outcome: 'hit'}], error: null});
  F.rpc.ae_vote_free_take = a => ({data: a.p_value, error: null});
})();
"""
STATE = """() => {
  const top = s => { const n = document.querySelector(s); return n && n.getClientRects().length ? Math.round(n.getBoundingClientRect().top + scrollY) : null; };
  const sem = document.body.dataset.camSection === 'nfl' ? '#camNflSemana' : '#camFootballSemana';
  return {
    tab: document.body.dataset.camTab, tabs: [...document.querySelectorAll('.cam-section-tab')].map(b => b.textContent),
    order: [sem + ' .cam-dl-sides', '#camHoy .cam-boleto:not([hidden]) .cam-boleto-card', '#camHoyRankList', '#camSportNews'].map(top),
    hidden: ['#nflRankings', '#championsRankings', '#camSportNewsCommunity', '#camNflScore', '#camFootballScore', '#freeTakesFeed', '#camNflQuiniela', '#camFootballQuiniela'].filter(s => top(s) != null),
    take: document.querySelector('#camHoy .cam-boleto:not([hidden]) .cam-boleto-title')?.textContent, league: document.querySelector('#camHoy .cam-boleto:not([hidden]) .cam-boleto-top > :last-child')?.textContent, trend: [...document.querySelectorAll('#camHoyRankList .ae-rank-trend')].map(n => n.textContent),
    pct: /\\d+ ?%/.test(document.querySelector('#camHoy .cam-boleto:not([hidden])')?.textContent || ''),
    small: [...document.querySelectorAll('#camHoy button')].filter(b => b.getClientRects().length && b.getBoundingClientRect().height < 44).map(b => b.textContent),
    over: document.documentElement.scrollWidth - innerWidth
  };
}"""
NEWS = """() => ['#aeNewsHeadingRow', '#aeSportLatestNews', '#articlesGrid', '#heroSection', '#noResults', '#aeTrendingPortada', '#aeMoreNews', '.editorial-layout']
  .filter(s => document.querySelector(s)?.getClientRects().length)"""
LATEST = """() => [...document.querySelectorAll('#camSportNews .cam-sn-open')].filter(b => b.getClientRects().length).map(b => (articles.find(a => a.title === b.textContent) || {}).category)"""
MOVING = "() => ['#rankingTrack', '#championsTrack'].map(s => getComputedStyle(document.querySelector(s)).animationName)"
LEAGUE = "() => window.camFootballQuiniela.snapshot().competition"
votes = "() => window.__fake.calls.filter(c => c.rpc === 'ae_vote_free_take').map(c => c.args)"

def go(page, category, tab=None):
    page.evaluate("([c, t]) => { filterByCategory(c); if (t) camSectionTabs.select(t); }", [category, tab])
    page.wait_for_timeout(1300)

for width, dark in ((320, False), (390, True)):
    with fp.full_page(BASE + DATA + USER, dark=dark, width=width) as page:
        for category, take, trend in (('NFL', 'Buffalo ganará la AFC esta temporada', None),
                                      ('Fútbol', 'El Arsenal llegará más lejos que el City en esta Champions', ['▲ 2', '–', '▼ 2', 'Nuevo', '▲ 5'])):
            go(page, category)
            st, where = page.evaluate(STATE), f'{width} {category}'
            assert st['tab'] == 'hoy' and st['tabs'] == ['Hoy', 'Quiniela', 'Takes'], f'{where}: {st}'
            assert None not in st['order'] and st['order'] == sorted(st['order']), f'{where}: orden {st["order"]}'
            assert not st['hidden'], f'{where}: sobra {st["hidden"]}'
            assert not page.evaluate(NEWS), f'{where}: noticias {page.evaluate(NEWS)}'
            latest = page.evaluate(LATEST)
            assert 1 <= len(latest) <= 3 and set(latest) == {category}, f'{where}: últimas noticias {latest}'
            assert st['take'] == take and not st['pct'], f'{where}: {st["take"]}'
            assert st['league'] == ('NFL' if category == 'NFL' else 'Champions'), f'{where}: liga {st["league"]}'
            if trend: assert st['trend'] == trend, f'{where}: flechas {st["trend"]}'
            assert st['over'] <= 0 and not st['small'], f'{where}: {st}'
            if SHOTS: page.screenshot(path=str(SHOTS / f'hoy-{width}-{category}.png'), full_page=True)
            page.click('.cam-hoy-rank .cam-hoy-more'); page.wait_for_timeout(150)
            assert page.locator('#camHoyRankList > li').count() == 10, f'{where}: los diez'
            page.locator('#camHoyRankList > li').nth(1).click(); page.wait_for_timeout(250)
            assert page.locator('.ae-rank-note-anchor').count() == 1, f'{where}: la nota del equipo'
            page.keyboard.press('Escape')
        assert page.evaluate(MOVING) == ['none', 'none'], 'la cinta se mueve'
        # Fútbol: la liga con partidos; si se elige otra, se queda.
        assert page.evaluate(LEAGUE) == 'champions', page.evaluate(LEAGUE)
        page.click('#camFootballSemana [data-competition="laliga"]'); page.wait_for_timeout(500)
        page.evaluate("() => camFootballQuiniela.refresh()"); page.wait_for_timeout(600)
        assert page.evaluate(LEAGUE) == 'laliga', 'no respetó la liga elegida'
        # Pestañas de siempre.
        for tab, sel in (('quiniela', '#camFootballSemana .cam-templo'), ('takes', '#freeTakesFeed'), ('takes', '#camSportNewsCommunity')):
            go(page, 'Fútbol', tab)
            assert page.locator(sel).is_visible() and not page.locator('#camHoy').is_visible(), tab
            assert not page.evaluate(NEWS) and not page.evaluate(LATEST), f'{tab}: noticias {page.evaluate(NEWS)}'
        page.evaluate("() => camSectionTabs.select('noticias')"); page.wait_for_timeout(300)
        assert page.evaluate("() => [document.body.dataset.camTab, location.search]") == ['hoy', '?s=futbol&v=hoy'], '?v=noticias abre Hoy'
        # «Ver Top 10»: la lista de Hoy, con los diez y a la vista.
        for fn, category in (('openNflTopTen', 'NFL'), ('openChampionsTopTen', 'Fútbol')):
            go(page, 'Todos'); page.evaluate(f'() => {{ camSportHoy._state.ranksOpen = {{}}; {fn}(); }}'); page.wait_for_timeout(1300)
            top = page.evaluate("() => document.getElementById('camHoyRank').getBoundingClientRect().top")
            assert page.evaluate('() => currentCategory') == category and page.locator('#camHoyRankList > li').count() == 10 and 48 <= top < 700, f'{fn}: {top}'
        # «Editar ranking»: solo admins y en modo edición.
        assert page.locator('.cam-hoy-edit').count() == 0, 'editar sin ser admin'
        page.evaluate("() => document.getElementById('championsEditButton').classList.remove('hidden')"); page.wait_for_timeout(200)
        assert page.locator('.cam-hoy-edit').count() == 1 and not page.locator('.cam-hoy-edit').is_visible(), 'editar fuera del modo edición'
        page.evaluate("() => document.documentElement.classList.add('cam-global-edit-active')")
        assert page.locator('.cam-hoy-edit').is_visible(), 'editar en modo edición'
        page.evaluate("() => document.documentElement.classList.remove('cam-global-edit-active')")
        # Hoy: el titular abre la nota y «Ver todas», las de ese deporte.
        go(page, 'Fútbol'); page.locator('#camSportNews .cam-sn-open').first.click(); page.wait_for_timeout(500)
        assert page.evaluate("() => !document.getElementById('articleModal').classList.contains('hidden')"), 'el titular no abre la nota'
        page.keyboard.press('Escape'); page.wait_for_timeout(400)
        page.click('#camSportNews .cam-sn-more'); page.wait_for_timeout(900)
        assert page.evaluate("() => document.getElementById('aeNewsArchiveDialog').open && document.getElementById('aeNewsArchiveTitle').textContent") == 'Noticias de Fútbol', '«Ver todas» de Fútbol'
        page.click('#aeNewsArchiveClose')
        # Inicio: «Ver todas» abre «Todas las noticias».
        go(page, 'Todos'); page.click('[data-ae-news-category="Todas"].cam-hj-more'); page.wait_for_timeout(900)
        assert page.evaluate("() => document.getElementById('aeNewsArchiveDialog').open && document.querySelectorAll('.ae-news-archive-card').length > 0"), '«Ver todas» no abre las noticias'
        page.click('#aeNewsArchiveClose')
        # Buscar desde NFL sí enseña noticias, e Inicio las conserva.
        go(page, 'NFL')
        page.evaluate("() => { currentSearchQuery = 'a'; renderArticlesFeed(); }"); page.wait_for_timeout(200)
        assert '#articlesGrid' in page.evaluate(NEWS), 'la búsqueda no enseña resultados'
        page.evaluate("() => { currentSearchQuery = ''; renderArticlesFeed(); }"); page.wait_for_timeout(200)
        assert not page.evaluate(NEWS), page.evaluate(NEWS)
        assert not page.errors, page.errors

# La ventana de sección no sale sola; la «i» sigue abriéndola.
with fp.full_page(BASE + DATA, width=390) as page:
    go(page, 'NFL'); page.wait_for_timeout(2500)
    assert not page.evaluate("() => camIntro.isOpen() || camIntro.pending()"), 'la ventana salió sola'
    page.click('.cam-intro-info'); page.wait_for_timeout(400)
    assert page.evaluate("() => camIntro.isOpen()"), 'la «i» no abre'
    page.evaluate("() => camIntro.close()"); page.wait_for_timeout(500)
    page.click('#camHoy .cam-boleto:not([hidden]) .cam-boleto-choice.is-yes'); page.wait_for_timeout(400)
    assert not page.evaluate(votes), 'votó sin sesión'

with fp.full_page(BASE + DATA + USER, width=390) as page:
    go(page, 'NFL')
    page.click('#camHoy .cam-boleto:not([hidden]) .cam-boleto-choice.is-yes'); page.wait_for_timeout(500)
    assert [v['p_value'] for v in page.evaluate(votes)] == [1], page.evaluate(votes)
    text = page.inner_text('#camHoy .cam-boleto:not([hidden])')
    assert 'Lo firmaste. ¿Por qué?' in text and 'Comentar' in text and '%' not in text, text
    page.click('#camHoy .cam-boleto:not([hidden]) .cam-boleto-choice.is-plain'); page.wait_for_timeout(300)
    assert page.inner_text('#camHoy .cam-boleto:not([hidden]) .cam-boleto-title') == 'Un corredor será el MVP', 'siguiente Take'
    page.evaluate("() => { window.__fake.rpc.ae_vote_free_take = () => ({data: null, error: {message: 'x'}}); }")
    page.click('#camHoy .cam-boleto:not([hidden]) .cam-boleto-choice.is-no'); page.wait_for_timeout(300)
    assert 'No se guardó tu voto' in page.inner_text('#camHoy .cam-boleto:not([hidden])')

with fp.full_page(BASE + DATA + USER, dark=True, width=1366) as page:
    for category in ('NFL', 'Fútbol'):
        go(page, category)
        assert page.evaluate("() => !document.body.dataset.camTab && !document.getElementById('camHoy').getClientRects().length"), category
        assert page.evaluate(MOVING) == ['none', 'none']
        assert not page.evaluate(NEWS), f'escritorio {category}: noticias {page.evaluate(NEWS)}'
        assert page.locator('#camSportNewsCommunity').is_visible() and page.locator('#nflRankings' if category == 'NFL' else '#championsRankings').is_visible(), category
        assert set(page.evaluate(LATEST)) == {category} and page.evaluate("() => document.getElementById('camDeskMain').lastElementChild.id") == 'camSportNews', f'escritorio {category}: últimas noticias al final'
        assert page.evaluate("() => document.documentElement.scrollWidth - innerWidth") <= 0
        if SHOTS: page.screenshot(path=str(SHOTS / f'hoy-1366-{category}.png'))
print('nfl-futbol-hoy: OK')
