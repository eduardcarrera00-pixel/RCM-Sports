"""Picks unificado (22 dic 2026, pedido de Eduard): las tres pestañas con el boleto de Inicio.

  · Picks, Chefs e Historial: mismos títulos, misma banda azul con filete dorado y mismas esquinas;
  · los colores de fondo, pestañas y barra de abajo son los de Inicio;
  · solo Playfair Display e Inter, sin sombras ni degradados en los boletos;
  · el papel crema solo sale donde te toca a ti (cocinar, publicar, votar, entrar en la tabla);
  · cada pestaña enseña solo lo suyo;
  · contraste ≥ 4.5 en los textos, controles de 44 px y sin desplazamiento horizontal.

Uso: python3 -B tests/picks-unificado.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
# Los mismos Picks y Chefs de prueba que picks-moderno.py y chefs-liga.py.
moderno = (ROOT / 'tests/picks-moderno.py').read_text(encoding='utf-8')
chefs = (ROOT / 'tests/chefs-liga.py').read_text(encoding='utf-8')
exec(moderno[moderno.index("fp.FAKE_CLIENT = fp"):moderno.index("SHOTS = ")] + moderno[moderno.index("U = lambda"):moderno.index("ACTIVE = ")])
exec(chefs[chefs.index("NAMES = ["):chefs.index("ok = lambda")])
FEED[-1].update(result_points=.46, event_date='2026-11-07')   # un acierto en otro día: también es el Pick histórico
FAKE = 'window.__fake.tables=Object.assign(window.__fake.tables||{},' + json.dumps({'ae_pick_feed': FEED, 'ae_editorial_weekly_picks': WEEKLY}) + ');' + fake({'data': table(), 'error': None})

LOOK = """() => {
  const R = document.getElementById('footballTakes'), shown = n => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden', all = s => [...R.querySelectorAll(s)].filter(shown);
  const css = (n, p, e) => getComputedStyle(n, e)[p], rgb = c => (c.match(/[\\d.]+/g) || [0, 0, 0, 0]).map(Number);
  const lum = c => { const v = rgb(c).slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const behind = n => { for (; n; n = n.parentElement) { const c = rgb(css(n, 'backgroundColor')); if (c.length < 4 || c[3] > .5) return css(n, 'backgroundColor'); } return 'rgb(255, 255, 255)'; };
  const ratio = n => { const a = lum(css(n, 'color')), b = lum(behind(n)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
  const texts = all('*').filter(n => !(n instanceof SVGElement) && [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && parseFloat(css(n, 'fontSize')) > 0 && !n.closest('[aria-hidden="true"]:not(.cam-cl-row > *)') && !n.closest('[inert]') && css(n, 'clip') === 'auto');
  const bands = all('.cam-pick-sample-head, .ae-picks-rail-heading, .cam-pk-head, .cam-cl-band, .cam-hist-day[data-open] > .cam-hist-day-head, .cam-historic-byline, .ae-picks-feature-label');
  const tickets = all('.cam-pick-sample, .ae-chef-board, .cp-card.cam-pk, .cam-cl-ticket, .cam-hist-day, .cam-historic-record, #picksFeatured');
  const papers = all('.cam-pick-sample-cta, .cam-pk-actions, .cam-cl-me, .ae-picks-heading-cta-row');
  return {
    page: css(document.body, 'backgroundColor') + css(document.body, 'backgroundImage') + css(document.body, 'display', '::before'),
    heads: all('.cam-bt-head h3, #cpFeedHeading h3, .cam-cl-head h3, .cam-ol-title h3, #cpSettleHistoryTitle, #aeHomePickHistoricTitle').map(n => n.textContent + '|' + [css(n, 'fontFamily').split(',')[0].replace(/["']/g, ''), css(n, 'fontSize'), css(n, 'fontWeight'), css(n, 'color')].join()),
    bands: [...new Set(bands.map(n => [css(n, 'backgroundColor'), css(n, 'borderBottomWidth'), css(n, 'borderBottomColor'), css(n, 'backgroundImage')].join()))], bandCount: bands.length,
    tickets: [...new Set(tickets.map(n => [css(n, 'borderTopLeftRadius'), css(n, 'boxShadow'), css(n, 'borderTopWidth')].join()))], ticketCount: tickets.length,
    papers: [...new Set(papers.map(n => css(n, 'backgroundColor')))], paperCount: papers.length,
    fonts: [...new Set(texts.map(n => css(n, 'fontFamily').split(',')[0].replace(/["']/g, '')))].sort(),
    odd: texts.filter(n => !/^["']?(Inter|Playfair Display)/.test(css(n, 'fontFamily'))).map(n => n.textContent.trim().slice(0, 28) + ' .' + n.className),
    low: texts.filter(n => ratio(n) < 4.5).map(n => n.textContent.trim().slice(0, 28) + ' ' + ratio(n).toFixed(1) + ' .' + n.className),
    grad: all('*').filter(n => /gradient/.test(css(n, 'backgroundImage')) && !n.matches('.cam-ol-column, .cam-ol-capital, .cam-ol-base')).map(n => n.className || n.id),
    small: all('button, a, summary').filter(n => { const r = n.getBoundingClientRect(); return r.height < 43.5 && !n.closest('[inert]') && !n.matches('.cam-historic-open'); }).map(n => (n.textContent.trim() || n.className).slice(0, 30)),
    parts: Object.entries({cocina: '.cam-pick-sample', editor: '#picksFeatured', platos: '.ae-picks-rail', chef: '#cpPublishCta', feed: '#cpFeed', tabla: '#camChefsLiga', grupos: '#camPartyEntryPicks', dias: '#cpSettleHistory', historico: '#aeHomePickHistoric'}).filter(([, s]) => all(s).length).map(([k]) => k),
    dock: (n => n && [css(n, 'backgroundColor'), css(document.querySelector('#camSectionTabs [aria-current="true"]'), 'color')].join())(document.querySelector('body > nav.cam-mobile-bottom-nav')),
    over: document.documentElement.scrollWidth - innerWidth,
  };
}"""
PARTS = {'picks': ['cocina', 'editor', 'platos', 'chef', 'feed'], 'chefs': ['tabla', 'grupos'], 'historial': ['dias', 'historico']}
HEADS = {'picks': ['Cocina tu Pick', 'Platos de la semana', 'Últimos Picks'], 'chefs': ['Clasificación de Chefs', 'El Olimpo'], 'historial': ['Historial de Picks', 'Pick histórico']}

for width, dark in ((390, True), (390, False), (320, True), (320, False), (1366, True), (1366, False)):
    phone, seen = width < 761, set()
    with fp.full_page(FAKE, dark=dark, width=width, height=900, touch=phone) as page:
        page.goto(page.url.split('?')[0] + '?s=picks&v=picks', wait_until='load')
        page.wait_for_selector('#cpFeed > .cam-pk'); page.wait_for_timeout(1500)
        for tab in PARTS:
            where = f'{width} {"noche" if dark else "día"} {tab}'
            page.click(f'#camSectionTabs [data-tab="{tab}"]'); page.wait_for_timeout(600)
            s = page.evaluate(LOOK)
            assert s['page'].startswith('rgb(6, 20, 38)none' if dark else 'rgb(243, 235, 221)none') and s['page'].endswith('none'), f'{where}: fondo {s["page"]}'
            parts = PARTS[tab] + (['tabla'] if tab == 'picks' and not phone else [])   # «Mis grupos» está en los atajos del ordenador
            assert s['parts'] == parts, f'{where}: partes {s["parts"]}'
            assert [h.split('|')[0] for h in s['heads']][:len(HEADS[tab])] == HEADS[tab] and len({h.split('|')[1] for h in s['heads']}) == (1 if width > 360 else len({h.split('|')[1] for h in s['heads']})), f'{where}: títulos {s["heads"]}'
            assert s['bands'] == ['rgb(15, 53, 102),2px,rgb(250, 188, 85),none'] and s['bandCount'] >= 2, f'{where}: bandas {s["bands"]}'
            assert s['tickets'] == ['22px,none,0px'] and s['ticketCount'] >= 2, f'{where}: boletos {s["tickets"]}'
            assert (s['paperCount'] == 0) == (tab == 'historial') and len(s['papers']) <= 1, f'{where}: papel {s["papers"]} {s["paperCount"]}'
            assert set(s['fonts']) <= {'Inter', 'Playfair Display'}, f'{where}: letras {s["fonts"]} {s["odd"]}'
            assert not s['grad'], f'{where}: degradados {s["grad"]}'
            assert not s['low'], f'{where}: contraste {s["low"]}'
            assert not s['small'], f'{where}: controles bajos {s["small"]}'
            assert s['over'] <= 0, f'{where}: desborde {s["over"]}'
            seen.add(s['dock'])
            if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True); page.screenshot(path=str(SHOTS / f'picks-{tab}-{width}-{"noche" if dark else "dia"}.png'), full_page=True)
        if phone:
            assert seen == {'rgb(2, 27, 67),rgb(250, 188, 85)' if dark else 'rgb(255, 251, 244),rgb(122, 82, 41)'}, f'{width}: barra y pestañas {seen}'
        assert not page.errors, page.errors
print('picks-unificado: OK')
