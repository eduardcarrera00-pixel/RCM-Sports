"""El ordenador es la versión del teléfono, repartida en una pantalla grande (24 dic 2026, pedido de Eduard).

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red). Cubre, a 820, 1024,
1440 y 1920 px, de día y de noche:
  · NFL y Fútbol llevan Hoy · Quiniela · Takes, con las mismas direcciones que el teléfono, y Picks las suyas;
  · cada pestaña enseña los mismos títulos que en el teléfono: ni piezas viejas ni piezas de menos;
  · hasta 1023 px, una columna; desde 1024, dos: Hoy (¿Quién gana? y el Take | Power Rankings, los diez),
    Quiniela (el templo | sus partidos o el marcador; la tabla | El Olimpo), Takes (la cuerda | votar y el
    porqué; dos o tres boletos enteros) y Takes de todos (el mazo | lo que se debate y el grupo);
  · los nombres de los equipos van enteros, nada se recorta ni hay scroll horizontal, sin errores;
  · Inicio sin el hueco de la portada antigua y «Lo más leído» sin caja;
  · Perfil en dos columnas, con sus botones siempre a la vista aunque la pestaña sea más alta que la ventana;
  · Historial y el pie empiezan y acaban donde el contenido de las demás secciones (25 dic 2026);
  · al cambiar de tamaño, cada cosa vuelve a su sitio.

Uso: python3 -B tests/escritorio-secciones.py [--shots DIR]
"""
import importlib.util, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

FAKE = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake; F.tables = F.tables || {}; F.rpc = F.rpc || {};
  const tables = F.tables;
  const H = 36e5, iso = h => new Date(Date.now() + h * H).toISOString();
  const art = (n, category, days, title) => ({id: 'a000000' + n + '-0000-4000-8000-000000000000', title, category,
    author: 'Eduard Carrera', image: '', summary: 'Resumen de la nota ' + n + ' para la portada.', body: '<p>Texto de la nota ' + n + '.</p>', featured: false,
    created_at: new Date(Date.now() - days * 864e5).toISOString(), is_public: true, image_focus_x: 50, image_focus_y: 50});
  tables.articles = [art(1, 'Fútbol', 1, 'Sin margen para aprender, toca ganar'), art(2, 'NFL', 2, 'Power Rankings NFL Semana 7'),
    art(3, 'Fútbol', 3, 'El guardián olvidado'), art(4, 'NFL', 4, 'Cleveland Browns: un carrusel de QBs y la reconstrucción que busca despegarse de la etiqueta perdedora'),
    art(5, 'Fútbol', 5, 'La Champions de los porteros'), art(6, 'NFL', 6, 'Sexta nota que no cabe en la portada')];
  tables.nfl_rankings = [{id: 1, edition: 'Semana 7', team_ids: ['SF','MIN','BUF','KC','JAX','CHI','DEN','CIN','GB','SEA']}];
  tables.nfl_ranking_history = [{team_ids: ['SF','BUF','MIN','KC','JAX','CHI','DEN','CIN','GB','CLE']}];
  const nfl = (id, h, a, hours, ph, pa) => ({id, season: 2026, week: 9, home_id: h, away_id: a, kickoff: iso(hours), status: 'scheduled', picks_open: true, odds_locked_at: iso(-100), points_home: ph, points_away: pa});
  tables.cam_nfl_games = [nfl('n1', 'BAL', 'JAX', 48, 3, 5), nfl('n2', 'KC', 'NYJ', 100, 3, 10), nfl('n3', 'SF', 'LV', 103, 2, 10)];
  const fb = (id, c, h, a, hours, ph, pd, pa) => ({id, competition: c, season: 2026, matchday: 19, home_id: h, away_id: a, kickoff: iso(hours), status: 'scheduled', picks_open: true, odds_locked_at: iso(-100), points_home: ph, points_draw: pd, points_away: pa});
  tables.cam_football_games = [fb('f1', 'champions', '436', '364', 16, 10, 9, 4), fb('f2', 'champions', '887', '86', 16, 12, 12, 3),
    fb('f3', 'laliga', '243', '96', 66, 4, 7, 8), fb('f4', 'ligamx', '15720', '17851', 71, 4, 8, 9)];
  tables.cam_football_teams = [['436', 'Fenerbahce'], ['364', 'Liverpool'], ['887', 'AEK Athens'], ['86', 'Real Madrid'], ['243', 'Sevilla'],
    ['96', 'Alavés'], ['15720', 'Atl. San Luis'], ['17851', 'Juárez']].map(([id, name]) => ({id, name, short_name: name, abbreviation: name.slice(0, 3).toUpperCase(), logo: ''}));
  tables.ae_editorial_weekly_picks = [{id: 'w1', title: 'El Clásico', event_name: 'FC Barcelona vs Real Madrid', selection: 'Over 4.5', american_odds: 125,
    analysis: 'Será cine.', created_at: iso(-20), expires_at: iso(30), is_published: true, banner_focus_x: 50, banner_focus_y: 50, image_focus_x: 50, image_focus_y: 50}];
  const take = (n, sport, competition, title, body, up, down) => ({id: '8d48deaf-c697-44a9-8804-f8aa9a58290' + n, author_id: '88f58f66-b74f-4aa2-8b92-23845678cecd',
    author: 'aficionado' + n, sport, competition, title, body, created_at: iso(-10 * n), upvotes: up, downvotes: down, my_vote: null});
  const takes = [take(1, 'football', 'Champions League', 'Real Madrid Campeón Champions', 'Se viene la orejona a casa', 0, 1),
    take(2, 'football', 'Balón de Oro', 'Lamine Yamal Balón de Oro 2026', 'Hay futbolistas que se ven por pasión, y otros, como Lamine, por el privilegio de contemplar su arte.', 3, 0),
    take(3, 'nfl', 'NFL', 'Los Chiefs vuelven al Super Bowl', 'Mahomes no perdona en enero.', 2, 1),
    take(4, 'football', 'LaLiga', 'El Barça gana la Liga', 'Flick ya encontró el equipo.', 1, 0),
    take(5, 'nfl', 'NFL', 'Los 49ers ganan su división', 'Purdy sigue creciendo.', 0, 0),
    take(6, 'football', 'Premier', 'El Arsenal por fin', 'Este año sí.', 4, 2)];
  F.rpc.ae_public_take_feed = () => ({data: takes, error: null});
})();
"""

TEXT_CHECK = r"""(scopes) => {
  // Textos recortados: una caja con overflow que esconde parte del texto (por el borde
  // o por su esquina redondeada). Los recortes buscados («…», clamp) y los carruseles no cuentan.
  const bad = [];
  const intended = el => { for (let e = el; e && e !== document.body; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none')) return true; } return false; };
  for (const sel of scopes) for (const scope of document.querySelectorAll(sel)) {
    if (!scope.getClientRects().length) continue;
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const host = node.parentElement;
      if (!host || !host.getClientRects().length || getComputedStyle(host).visibility === 'hidden') continue;
      if (host.closest('.sr-only,[hidden],details:not([open])') || intended(host)) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5);
      if (!rects.length) continue;
      for (let box = host; box && box !== document.body; box = box.parentElement) {
        const cs = getComputedStyle(box);
        if (/auto|scroll/.test(cs.overflowX + cs.overflowY)) break;  // se desplaza: no es un recorte
        if (!/hidden|clip/.test(cs.overflowX + cs.overflowY)) continue;
        const b = box.getBoundingClientRect();
        if (b.width < 3 || b.height < 3) break;
        const raw = cs.borderTopLeftRadius.split(' ')[0];
        const rad = Math.min(raw.endsWith('%') ? parseFloat(raw) * b.width / 100 : parseFloat(raw) || 0, b.width / 2, b.height / 2);
        for (const r of rects) {
          // Un texto que queda entero fuera de la caja está plegado a propósito (desplegables), no cortado.
          const inside = r.right > b.left + 1 && r.left < b.right - 1 && r.bottom > b.top + 1 && r.top < b.bottom - 1;
          if (!inside) continue;
          const out = r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 2 || r.bottom > b.bottom + 2;
          let corner = false;
          if (rad > 2) for (const [x, y, cx, cy] of [[r.left, r.top, b.left + rad, b.top + rad], [r.right, r.top, b.right - rad, b.top + rad],
                                                [r.left, r.bottom, b.left + rad, b.bottom - rad], [r.right, r.bottom, b.right - rad, b.bottom - rad]]) {
            const inX = (x < cx && cx - x < rad) || (x > cx && x - cx < rad), inY = (y < cy && cy - y < rad) || (y > cy && y - cy < rad);
            if (((x < b.left + rad) || (x > b.right - rad)) && ((y < b.top + rad) || (y > b.bottom - rad)) && inX && inY &&
                Math.hypot(x - cx, y - cy) > rad + 2) corner = true;
          }
          if (out || corner) { bad.push((host.id || host.className || host.tagName) + ' «' + node.textContent.trim().slice(0, 40) + '» ' + (out ? 'borde' : 'esquina') + ' de ' + (box.id || box.className || box.tagName)); break; }
        }
        break;
      }
    }
  }
  return [...new Set(bad)].slice(0, 12);
}"""

errors = []
def check(ok, message):
    if not ok: errors.append(message)
def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / (name + '.png')), full_page=True)

# Los títulos que se ven, sin los de lectores de pantalla ni los atajos y «Lo más leído», que solo tiene el ordenador.
HEADINGS = r"""() => [...document.querySelectorAll('#mainContent :is(h1,h2,h3)')].filter(n => {
  const r = n.getBoundingClientRect();
  return r.width > 2 && r.height > 2 && !n.closest('#camDeskRail,#camDeskAside,article,.cam-snc-leaders-group,.cam-st-item');
}).map(n => n.textContent.trim()).sort()"""
STATE = r"""() => {
  const box = s => { const n = [...document.querySelectorAll(s)].find(e => e.getClientRects().length); if (!n) return null;
    const r = n.getBoundingClientRect(); return {l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top + scrollY), b: Math.round(r.bottom + scrollY)}; };
  const bar = document.querySelector('#camSectionTabs');
  return {url: location.search, tabs: bar.hidden ? [] : [...bar.querySelectorAll('.cam-section-tab')].map(b => b.textContent),
    on: bar.querySelector('[aria-current="true"]')?.textContent || null, over: document.documentElement.scrollWidth - innerWidth,
    duel: box('#camNflSemana,#camFootballSemana'), take: box('#camHoy > .cam-boleto'), rank: box('#camHoyRank'), ranks: document.querySelectorAll('#camHoyRankList > *').length, news: box('#camSportNews'),
    list: box('#camNflGames,#camFootballGames'), board: box('.cam-quiniela-liga .cam-cl-board'), olimpo: box('.cam-quiniela-liga .cam-cl-olimpo'), score: box('#camNflScoreBody,#camFootballScoreBody'),
    scene: box('.cam-cu-scene'), vote: box('.cam-cu-choices'), feed: box('#freeTakesFeed'),
    whole: [...document.querySelectorAll('#freeTakesFeed > article')].filter(n => { const r = n.getBoundingClientRect(), f = n.parentElement.getBoundingClientRect(); return r.width && r.left >= f.left - 1 && r.right <= f.right + 1; }).length,
    broken: [...document.querySelectorAll(':is(#camNflGames,#camFootballGames) .cam-nfl-team-name strong')].filter(n => n.getClientRects().length && n.getBoundingClientRect().height > 26).map(n => n.textContent),
    deck: box('#camTakesPage > .cam-tk-deck'), group: box('#camTakesGrupo'), talks: box('#camTakesPage > .cam-tkv-talks'),
    content: (n => { const r = n.getBoundingClientRect(), c = getComputedStyle(n); return [Math.round(r.left + parseFloat(c.paddingLeft)), Math.round(r.right - parseFloat(c.paddingRight))]; })(document.getElementById('mainContent')),
    history: box('#cpSettleHistorySection'), foot: box('#camFooter .cam-foot-base'),
    old: ['#nflRankings', '#championsRankings', '.editorial-layout', '#aeTakesMore', '#aeTakesPickOrder'].filter(box),
    most: getComputedStyle(document.querySelector('#aeTrendingPortada')).borderTopWidth};
}"""
PLACES = [('?s=nfl', 'nfl-hoy'), ('?s=nfl&v=quiniela', 'nfl-quiniela'), ('?s=nfl&v=takes', 'nfl-takes'), ('?s=futbol', 'futbol-hoy'),
          ('?s=futbol&v=quiniela', 'futbol-quiniela'), ('?s=futbol&v=takes', 'futbol-takes'), ('?s=takes', 'takes'), ('?s=picks', 'picks'), ('?s=picks&v=chefs', 'chefs'), ('?s=picks&v=historial', 'historial'), ('', 'inicio')]

def visit(page, query):
    page.goto(page.url.split('?')[0] + query, wait_until='load', timeout=60000)
    page.wait_for_timeout(1500)

def titles():
    seen = {}
    with fp.full_page(fake_js=FAKE, dark=True, width=390, height=844, scale=1) as page:
        for query, name in PLACES:
            visit(page, query); seen[name] = page.evaluate(HEADINGS)
    return seen

def desk(width, dark, phone):
    with fp.full_page(fake_js=FAKE, dark=dark, width=width, height=900, scale=1) as page:
        for query, name in PLACES:
            where = f'{width}-{"noche" if dark else "dia"} {name}'
            visit(page, query); st = page.evaluate(STATE); shot(page, f'{width}-{"noche" if dark else "dia"}-{name}')
            wide = width >= 1024
            check(st['over'] <= 0, f'{where}: scroll horizontal {st["over"]}')
            near = lambda b: b and abs(b['l'] - st['content'][0]) <= 1 and abs(b['r'] - st['content'][1]) <= 1
            check(near(st['foot']), f'{where}: el pie no va con el contenido {st["foot"]} {st["content"]}')
            if name == 'historial': check(near(st['history']), f'{where}: el Historial no va con las demás pestañas {st["history"]} {st["content"]}')
            check(not st['old'], f'{where}: salen piezas del diseño anterior {st["old"]}')
            clipped = page.evaluate(TEXT_CHECK, ['#mainContent', 'body > header'])
            check(not clipped, f'{where}: textos recortados {clipped}')
            missing = [t for t in phone[name] if t not in page.evaluate(HEADINGS)]
            check(not missing, f'{where}: faltan títulos del teléfono {missing}')
            if 'nfl-' in name or 'futbol-' in name:
                check(st['tabs'] == ['Hoy', 'Quiniela', 'Takes'], f'{where}: pestañas {st["tabs"]}')
                check(st['on'] == {'hoy': 'Hoy', 'quiniela': 'Quiniela', 'takes': 'Takes'}[name.split('-')[1]], f'{where}: pestaña activa {st["on"]}')
                extra = [t for t in page.evaluate(HEADINGS) if t not in phone[name]]
                check(not extra, f'{where}: títulos que el teléfono no tiene {extra}')
            if name.endswith('hoy'):
                check(st['duel'] and st['take'] and (st['rank'] or name != 'nfl-hoy') and st['take']['t'] >= st['duel']['b'], f'{where}: ¿Quién gana? y debajo el Take {st}')
                if not st['rank']: continue
                if wide: check(st['rank']['l'] >= st['duel']['r'] and abs(st['rank']['t'] - st['duel']['t']) < 4 and st['ranks'] == 10, f'{where}: Power Rankings al lado, los diez {st["rank"]} {st["ranks"]}')
                else: check(st['rank']['t'] >= st['take']['b'] and st['ranks'] == 5, f'{where}: una columna y cinco puestos {st["rank"]} {st["ranks"]}')
                if st['news']: check(st['news']['t'] >= max(st['rank']['b'], st['take']['b']), f'{where}: las noticias cierran {st["news"]}')
            if name.endswith('quiniela'):
                check(not st['broken'], f'{where}: nombres partidos {st["broken"]}')
                if wide and st['list']: check(st['list']['l'] >= st['duel']['r'], f'{where}: los partidos, al lado del templo {st["duel"]} {st["list"]}')
                if wide and st['board'] and st['olimpo']: check(st['olimpo']['l'] >= st['board']['r'], f'{where}: El Olimpo, al lado de la tabla {st["board"]} {st["olimpo"]}')
            if name.endswith('-takes'):
                if wide and st['scene']: check(st['vote']['l'] >= st['scene']['r'], f'{where}: el voto, al lado de la cuerda {st["scene"]} {st["vote"]}')
                total = page.locator('#freeTakesFeed > article').count()
                check(st['whole'] >= min(total, 3 if width >= 1200 else 2), f'{where}: boletos enteros {st["whole"]} de {total}')
            if name == 'takes' and st['deck'] and st['group'] and wide:
                check(st['group']['l'] >= st['deck']['r'], f'{where}: el grupo, al lado del mazo {st["deck"]} {st["group"]}')
            if name == 'inicio': check(st['most'] == '0px', f'{where}: «Lo más leído» sin caja {st["most"]}')
        check(not page.errors, f'{width}: errores {page.errors}')

def resize():
    with fp.full_page(fake_js=FAKE, dark=True, width=1440, height=900, scale=1) as page:
        visit(page, '?s=nfl&v=takes')
        page.set_viewport_size({'width': 390, 'height': 844}); page.wait_for_timeout(700)
        st = page.evaluate("() => ({desk: 'camDesk' in document.body.dataset, rail: !!document.getElementById('camDeskRail'), tab: document.body.dataset.camTab, url: location.search, profile: document.getElementById('camNavProfile')?.parentElement?.className || ''})")
        check(st['desk'] is False and not st['rail'] and st['tab'] == 'takes' and 'v=takes' in st['url'] and 'ae-header-actions' in st['profile'], f'al pasar a teléfono: {st}')
        page.set_viewport_size({'width': 1440, 'height': 900}); page.wait_for_timeout(700)
        check(page.evaluate("document.body.dataset.camTab") == 'takes' and page.evaluate("!!document.querySelector('#camDeskRail .cam-hj-shortcuts')"), 'al volver a ordenador se sigue en Takes, con los atajos')
        page.click('#camSectionTabs [data-tab="semana"]'); page.wait_for_timeout(400)
        check('v=semana' in page.evaluate('location.search') and page.evaluate('scrollY') == 0, 'la pestaña cambia la dirección y empieza arriba')
        page.click('body > header button[data-category="Todos"]'); page.wait_for_timeout(700)
        check(page.evaluate("!!document.querySelector('#camDeskAside #aeTrendingPortada')"), 'Inicio recupera «Lo más leído» a la derecha')
        check(not page.errors, f'cambio de tamaño: errores {page.errors}')

_po_spec = importlib.util.spec_from_file_location('profile_overview', ROOT / 'tests/profile-overview.py')
PO = importlib.util.module_from_spec(_po_spec)
_argv = sys.argv; sys.argv = sys.argv[:1]
_po_spec.loader.exec_module(PO)
sys.argv = _argv

PROFILE = r"""() => {
  const d = document.getElementById('aeProfileDialog');
  const rect = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return {l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom)}; };
  const close = d.querySelector('.ae-profile-close'), cr = close.getBoundingClientRect();
  const hit = document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height / 2);
  return {open: d.open, dialog: rect(d), head: rect(d.querySelector(':scope > .cam-profile-head')), tabs: rect(d.querySelector('#aeProfileTabs')),
    overview: rect(d.querySelector('#camProfileOverview')), figures: rect(d.querySelector('#camProfileHighlights')), share: rect(d.querySelector('#camProfileShare')), actions: rect(d.querySelector(':scope > .cam-profile-footer-actions')),
    closeOk: !!hit && !!hit.closest('.ae-profile-close'), overflow: d.scrollWidth - d.clientWidth};
}"""

def profile(width, dark):
    where = f'{width}-{"noche" if dark else "dia"}'
    page = PO.open_page('ana', dark, width)
    try:
        PO.open_own(page, width)
        pr = page.evaluate(PROFILE)
        check(pr['open'] and pr['closeOk'], f'{where}: perfil abierto con «Cerrar» a la vista {pr}')
        if width >= 1024:
            check(pr['head']['r'] <= pr['tabs']['l'] and pr['head']['r'] <= pr['overview']['l'], f'{where}: perfil en dos columnas {pr}')
            check(pr['actions'] and pr['actions']['r'] <= pr['tabs']['l'] and pr['actions']['t'] >= pr['figures']['b'], f'{where}: Compartir, debajo de las cifras {pr}')
        check(pr['overflow'] <= 1, f'{where}: el perfil se desborda en horizontal {pr["overflow"]}')
        clipped = page.evaluate(TEXT_CHECK, ['#aeProfileDialog'])
        check(not clipped, f'{where} Perfil: textos recortados {clipped}')
        page.click('#aeProfileTabTakes'); page.wait_for_timeout(500)
        pr2 = page.evaluate(PROFILE)
        if width >= 1024:
            check(pr2['head']['r'] <= pr2['tabs']['l'], f'{where}: Takes sigue en dos columnas {pr2}')
            # Con la pestaña más alta que la ventana, arriba del todo y a medio bajar, el botón se ve entero.
            page.evaluate("document.getElementById('aeProfileTakes')?.style.setProperty('min-height', '2400px', 'important')")
            for top in (0, 700):
                page.evaluate("t => { document.getElementById('aeProfileDialog').scrollTop = t; }", top); page.wait_for_timeout(150)
                p3 = page.evaluate(PROFILE)
                check(p3['share'] and p3['dialog']['t'] <= p3['share']['t'] and p3['share']['b'] <= p3['dialog']['b'], f'{where}: «Compartir perfil» cortado a {top} px {p3["share"]} {p3["dialog"]}')
        shot(page, f'{where}-perfil')
        page.click('#aeProfileDialog .ae-profile-close'); page.wait_for_timeout(400)
        check(not page.evaluate("document.getElementById('aeProfileDialog').open"), f'{where}: «Cerrar» no cierra el perfil')
        check(not page.errors, f'{where}: errores {page.errors}')
    finally:
        PO.close(page)

PHONE = titles()
for width in (820, 1024, 1440, 1920):
    for dark in (True, False) if width in (1024, 1440) else (True,):
        desk(width, dark, PHONE)
for width in (1024, 1440): profile(width, True)
resize()

if errors:
    print('FALLOS:'); print('\n'.join('  · ' + e for e in errors)); sys.exit(1)
print('OK: el ordenador enseña lo mismo que el teléfono en NFL, Fútbol, Takes, Picks e Inicio, en una o dos columnas (820/1024/1440/1920), y el perfil en dos.')
