"""NFL y Fútbol, pestaña «Hoy» con el boleto del Inicio (22 dic 2026, pedido de Eduard).

  · ¿Quién gana?, el Take y Power Rankings son el mismo boleto: banda, filete, línea de corte, ancho y esquinas;
  · la página es lisa, las muescas son de su color y solo hay Playfair Display e Inter;
  · abierto: botones con el nombre del equipo; un toque guarda, marca el elegido y dice «Guardado»;
  · si no se guarda, lo dice en el papel y se puede repetir;
  · en juego, terminado o sin abrir: sin papel ni botones, con el nombre y los puntos bajo cada escudo;
  · «¿Cambiarías algo?» abre la nota de ese ranking, y sin nota no sale;
  · las pestañas y la barra de abajo no cambian de color entre Hoy, Quiniela y Takes;
  · contraste ≥ 4.5 y botones de 44 px a 320 y 390; en Quiniela va el templo (tests/templo.py); el ordenador, igual.

Uso: python3 -B tests/nfl-futbol-unificado.py
"""
import importlib.util, json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
HOY = (ROOT / 'tests/nfl-futbol-hoy.py').read_text(encoding='utf-8')
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
DATA = re.search(r'DATA = r"""(.*?)"""', HOY, re.S).group(1)
UID = '99999999-0000-4000-8000-000000000001'
USER = "window.__fake.user=" + json.dumps({'id': UID, 'email': 'ana@example.test', 'user_metadata': {'username': 'ana_prueba'}}) + ";"
GAMES = r"""
(() => { const F = window.__fake, T = F.tables, st = '%s', iso = h => new Date(Date.now() + h * 36e5).toISOString();
  const open = st === 'abierto', hours = open || st === 'sincuotas' ? 50 : st === 'enjuego' ? -1 : -5;
  const mode = {enjuego: {status: 'live', picks_open: false}, terminado: {status: 'final', picks_open: false}, sincuotas: {odds_locked_at: null, picks_open: false}}[st] || {};
  const base = {season: 2026, status: 'scheduled', picks_open: true, odds_locked_at: iso(-100), points_home: 2, points_away: 2, points_draw: 2};
  T.cam_nfl_games = [{...base, id: 'n1', week: 16, home_id: 'DEN', away_id: 'BUF', kickoff: iso(hours), ...mode, ...(st === 'enjuego' ? {away_score: 17, home_score: 14} : st === 'terminado' ? {away_score: 31, home_score: 24, winner_id: 'BUF'} : {})}];
  T.cam_football_teams = [['361', 'Newcastle United', 'Newcastle'], ['382', 'Manchester City', 'Man City']].map(([id, name, s]) => ({id, name, short_name: s, abbreviation: s.slice(0, 3).toUpperCase(), logo: ''}));
  T.cam_football_games = [{...base, id: 'f1', competition: 'premier', matchday: 18, home_id: '361', away_id: '382', kickoff: iso(hours), ...mode, ...(st === 'enjuego' ? {home_score: 1, away_score: 1} : st === 'terminado' ? {home_score: 1, away_score: 2, outcome: 'away'} : {})}];
  if (!open) { T.cam_nfl_picks = [{game_id: 'n1', user_id: F.user.id, team_id: 'BUF', awarded_points: 0, settled_at: null}]; T.cam_football_picks = [{game_id: 'f1', user_id: F.user.id, pick: 'home', awarded_points: 0, settled_at: null}]; }
  else { T.cam_nfl_picks = []; T.cam_football_picks = []; }
  T.articles.unshift({...T.articles[0], id: 'a0000021-0000-4000-8000-000000000000', title: 'Power Rankings Champions · Jornada 6', category: 'Fútbol', created_at: new Date().toISOString()});
  F.rpc.cam_nfl_save_pick = a => { if (F.failPick) return {data: null, error: {message: 'No se pudo guardar tu pick.'}}; T.cam_nfl_picks = [{game_id: a.p_game_id, user_id: F.user.id, team_id: a.p_team_id, awarded_points: 0, settled_at: null}]; return {data: true, error: null}; };
  F.rpc.cam_football_save_pick = a => { if (F.failPick) return {data: null, error: {message: 'No se pudo guardar tu pick.'}}; T.cam_football_picks = [{game_id: a.p_game_id, user_id: F.user.id, pick: a.p_pick, awarded_points: 0, settled_at: null}]; return {data: true, error: null}; };
})();
"""
LOOK = """() => {
  const css = (n, p, e) => getComputedStyle(n, e)[p], shown = n => n.getClientRects().length > 0;
  const rgb = c => (c.match(/[\\d.]+/g) || [0, 0, 0]).map(Number);
  const lum = c => { const v = rgb(c).slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const behind = n => { for (; n; n = n.parentElement) { const c = css(n, 'backgroundColor'); if (c !== 'rgba(0, 0, 0, 0)') return c; } return 'rgb(255, 255, 255)'; };
  const ratio = n => { const a = lum(css(n, 'color')), b = lum(behind(n)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
  const roots = ['.cam-dl', '#camHoy', '#camSportNews', '#camFootballSemana .cam-football-leagues'].flatMap(s => [...document.querySelectorAll(s)]).filter(shown);
  const all = s => roots.flatMap(r => [...r.querySelectorAll(s)]).filter(shown);
  const texts = all('*').filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && !n.closest('.cam-news-interactions, .cam-ns-sr, .ae-logo-loaded'));
  const one = s => document.querySelector(s), duel = [...document.querySelectorAll('.cam-dl')].find(shown);   // la otra sección guarda el suyo, oculto
  const tickets = all('.cam-ag-ticket, .cam-boleto-card'), bands = all('.cam-ag-band, .cam-boleto-top'), cuts = all('.cam-ag-cut, .cam-boleto-cut');
  return {
    size: tickets.map(t => [Math.round(t.getBoundingClientRect().left), Math.round(t.getBoundingClientRect().width), css(t, 'borderTopLeftRadius'), css(t, 'boxShadow')].join()),
    band: bands.map(b => [css(b, 'backgroundColor'), css(b, 'borderBottomColor'), css(b, 'borderBottomWidth'), css(b, 'borderRadius'), css(b, 'fontSize'), Math.round(b.getBoundingClientRect().height)].join()),
    cut: cuts.map(c => [css(c, 'height'), css(c, 'backgroundColor'), css(c, 'borderRadius'), css(c, 'backgroundImage', '::after')].join()),
    page: css(document.body, 'backgroundColor'), plain: css(document.body, 'backgroundImage') + css(document.body, 'display', '::before') + css(document.body, 'display', '::after'),
    heads: all('.cam-ag-heading, .cam-boleto-heading, .cam-hoy-title, .cam-sn-title').map(n => n.textContent + '|' + css(n, 'fontSize') + css(n, 'fontWeight') + Math.round(n.getBoundingClientRect().left)),
    more: all('.cam-hoy-more, .cam-boleto-more, .cam-sn-more').map(n => [css(n, 'color'), css(n, 'fontSize'), Math.round(n.getBoundingClientRect().right)].join()),
    fonts: [...new Set(texts.map(n => css(n, 'fontFamily').split(',')[0].replace(/["']/g, '')))].sort(),
    low: texts.filter(n => ratio(n) < 4.5).map(n => n.textContent.trim().slice(0, 30) + ' ' + ratio(n).toFixed(1)),
    small: all('button:not(.cam-sn-open)').filter(n => n.getBoundingClientRect().height < 43.5).map(n => n.textContent),
    cutText: all('.cam-dl-pick, .cam-dl-name, .cam-football-league').filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent),
    over: document.documentElement.scrollWidth - innerWidth,
    title: duel.querySelector('.cam-ag-heading').textContent, bandText: [...duel.querySelectorAll('.cam-ag-band > span')].map(n => n.textContent),
    picks: [...duel.querySelectorAll('.cam-dl-pick')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '') + (b.disabled ? '!' : '')),
    pickBg: [...duel.querySelectorAll('.cam-dl-pick')].map(b => css(b, 'backgroundColor')), stub: !!duel.querySelector('.cam-dl-stub, .cam-ag-cut'),
    sides: [...duel.querySelectorAll('.cam-dl-side')].map(s => [...s.children].slice(1).map(n => n.textContent).join('|') + (s.className.match(/ is-(\\w+)/)?.[1] || '')),
    accents: [...duel.querySelectorAll('.cam-dl-side')].map(s => css(s, 'backgroundColor', '::before')),
    hint: duel.querySelector('.cam-ns-hint')?.textContent || '', live: !!one('.cam-ns-live')?.getClientRects().length, ask: one('#camHoyRank .cam-ag-main')?.textContent || ''
  };
}"""
CHROME = "() => ['#camSectionTabs', 'body > nav.cam-mobile-bottom-nav', '#camSectionTabs [aria-current=true]', 'body > header'].map(s => { const n = document.querySelector(s), c = getComputedStyle(n); return s.includes('header') ? Math.round(n.getBoundingClientRect().height) : c.backgroundColor + c.color; }).join()"
SPORTS = {
    'NFL': {'sides': ['Visitante', 'Local'], 'names': ['Bills', 'Broncos'], 'picks': ['Bills', 'Broncos'], 'band': 'Semana 16', 'rpc': 'cam_nfl_save_pick', 'arg': 'p_team_id', 'values': ['BUF', 'DEN'],
            'score': {'enjuego': ['17|Bills', '14|Broncos'], 'terminado': ['31|Billswinner', '24|Broncosloser']}, 'note': 'Power Rankings NFL Semana 7'},
    'Fútbol': {'sides': ['Local', 'Visitante'], 'names': ['Newcastle', 'Man City'], 'picks': ['Newcastle', 'Empate', 'Man City'], 'band': 'Premier League', 'rpc': 'cam_football_save_pick', 'arg': 'p_pick', 'values': ['home', 'draw', 'away'],
               'score': {'enjuego': ['1|Newcastle', '1|Man City'], 'terminado': ['1|Newcastleloser', '2|Man Citywinner']}, 'note': 'Power Rankings Champions · Jornada 6'},
}

def go(page, category):
    page.evaluate('c => { filterByCategory(c); camSectionTabs.select("hoy"); }', category); page.wait_for_timeout(1200)
    if category == 'Fútbol': page.click('#camFootballSemana [data-competition="premier"]'); page.wait_for_timeout(600)
    root = '#camNflSemana' if category == 'NFL' else '#camFootballSemana'
    page.locator(root + ' .cam-dl').wait_for(state='visible')

def same(s, where):
    for key in ('size', 'band', 'cut', 'more'):
        assert len(set(s[key])) == 1, f'{where}: {key} distinto entre boletos {s[key]}'
    assert len({h.split('|')[1] for h in s['heads']}) == 1 and len(s['heads']) == 4, f'{where}: {s["heads"]}'
    assert s['fonts'] == ['Inter', 'Playfair Display'], f'{where}: letras {s["fonts"]}'
    assert not s['low'], f'{where}: contraste {s["low"]}'
    assert not s['small'] and not s['cutText'] and s['over'] <= 0, f'{where}: {s["small"]} {s["cutText"]} {s["over"]}'

for width, dark in ((390, True), (390, False), (320, True), (320, False)):
    with fp.full_page(BASE + DATA + USER + GAMES % 'abierto', dark=dark, width=width, touch=True) as page:
        for sport, w in SPORTS.items():
            where = f'{width} {"noche" if dark else "día"} {sport}'
            go(page, sport); s = page.evaluate(LOOK); same(s, where)
            assert len(s['size']) == 3 and ',22px,none' in s['size'][0], f'{where}: {s["size"]}'
            assert s['page'] == ('rgb(6, 20, 38)' if dark else 'rgb(243, 235, 221)') and s['plain'] == 'nonenonenone' and s['page'] in s['cut'][0], f'{where}: fondo {s["page"]} {s["plain"]}'
            assert s['title'] == '¿Quién gana?' and s['bandText'][0] == w['band'] and re.search(r'^(mañana|\w{3} \d+) · \d+:\d\d [ap]\.m\.$', s['bandText'][1]), f'{where}: {s["bandText"]}'
            assert s['sides'] == w['sides'] and s['picks'] == w['picks'] and s['stub'] and not s['hint'], f'{where}: {s}'
            assert len(set(s['accents'])) == 2, f'{where}: franjas {s["accents"]}'
            # Falla: lo dice, no marca nada y se puede repetir.
            page.evaluate('() => { window.__fake.failPick = true; }'); page.locator('.cam-dl-pick').last.click(); page.wait_for_timeout(700)
            s = page.evaluate(LOOK)
            assert s['hint'] and page.locator('.cam-dl .cam-ns-hint.is-error').count() == 1 and not any('!' in p for p in s['picks']), f'{where}: fallo {s["hint"]} {s["picks"]}'
            assert not s['low'], f'{where}: {s["low"]}'
            page.evaluate('() => { window.__fake.failPick = false; }')
            # Un toque guarda; después se puede cambiar.
            for i in (len(w['values']) - 1, 0):
                page.locator('.cam-dl-pick').nth(i).click(); page.wait_for_timeout(800)
                s = page.evaluate(LOOK)
                saved = page.evaluate("r => window.__fake.calls.filter(c => c.rpc === r).pop().args", w['rpc'])
                assert saved[w['arg']] == w['values'][i], f'{where}: guardó {saved}'
                assert [k for k, p in enumerate(s['picks']) if '*' in p] == [i] and s['pickBg'][i] == 'rgb(250, 188, 85)', f'{where}: elegido {s["picks"]} {s["pickBg"]}'
                assert s['hint'] == 'Guardado', f'{where}: {s["hint"]}'
                assert page.evaluate('() => document.activeElement?.classList.contains("cam-dl-pick") && document.activeElement.getAttribute("aria-pressed")') == 'true', f'{where}: foco'
            same(s, where + ' guardado')
            # Las pestañas y las barras son iguales en las tres.
            chrome = page.evaluate(CHROME)
            for tab in ('semana', 'takes'):
                page.evaluate('t => camSectionTabs.select(t)', tab); page.wait_for_timeout(500)
                assert page.evaluate(CHROME) == chrome, f'{where} {tab}: {page.evaluate(CHROME)} != {chrome}'
            page.evaluate('() => camSectionTabs.select("hoy")'); page.wait_for_timeout(500)
            assert page.locator('.cam-dl').count() >= 1, f'{where}: al volver a Hoy no hay boleto'
            # «¿Cambiarías algo?» abre la nota de ese ranking.
            assert s['ask'] == '¿Cambiarías algo?Lee el análisis y dilo', f'{where}: {s["ask"]}'
            page.click('#camHoyRank .cam-ag-main'); page.wait_for_timeout(500)
            assert w['note'] in page.inner_text('#articleModal'), f'{where}: no abrió «{w["note"]}»'
            page.keyboard.press('Escape'); page.wait_for_timeout(400)
            page.click('.cam-dl .cam-hoy-more'); page.wait_for_timeout(500)
            assert page.evaluate('() => document.body.dataset.camTab') == 'semana', f'{where}: «Ver todos»'
        # Sin nota del ranking, no hay pregunta.
        go(page, 'NFL'); page.evaluate("() => { for (const a of articles) a.body = ''; camSportHoy.refresh(); }"); page.wait_for_timeout(300)
        assert page.locator('#camHoyRank .cam-ag-main').count() == 0 and page.locator('#camHoyRankList > li').count() == 5
        assert not page.errors, page.errors

BAND = {'enjuego': 'En juego', 'terminado': 'Final', 'sincuotas': None}
HINT = {'enjuego': ('Tu pick: Bills · pronósticos cerrados', 'Tu pick: Newcastle'), 'terminado': ('Acertaste: Bills.', 'Elegiste Newcastle.'), 'sincuotas': ('Se abre cuando lleguen las cuotas.',) * 2}
for state in BAND:
    for width, dark in ((390, True), (320, False)):
        with fp.full_page(BASE + DATA + USER + GAMES % state, dark=dark, width=width, touch=True) as page:
            for k, (sport, w) in enumerate(SPORTS.items()):
                where = f'{state} {width} {sport}'
                go(page, sport); s = page.evaluate(LOOK); same(s, where)
                assert s['title'] == ('¿Quién ganó?' if state == 'terminado' else '¿Quién gana?') and (BAND[state] is None or s['bandText'][1] == BAND[state]), f'{where}: {s["title"]} {s["bandText"]}'
                assert not s['picks'] and not s['stub'] and s['hint'] == HINT[state][k], f'{where}: {s["picks"]} {s["hint"]}'
                assert s['sides'] == w['score'].get(state, [f'{n}|{sub}' for n, sub in zip(w['names'], w['sides'])]), f'{where}: {s["sides"]}'
                assert not s['live'], f'{where}: el único partido en juego ya está en el boleto'
            assert not page.errors, page.errors

# Ordenador (24 dic 2026): Hoy con el mismo boleto que el teléfono, y el templo en Quiniela.
with fp.full_page(BASE + DATA + USER + GAMES % 'abierto', dark=True, width=1366) as page:
    for sport, w in SPORTS.items():
        page.evaluate('c => filterByCategory(c)', sport); page.wait_for_timeout(1200)
        if sport == 'Fútbol': page.locator('#camFootballSemana [data-competition="premier"]').first.click(); page.wait_for_timeout(600)
        root = '#camNflSemana' if sport == 'NFL' else '#camFootballSemana'
        assert page.locator(root + ' .cam-dl button.cam-dl-pick').count() == (2 if sport == 'NFL' else 3) and page.locator(root + ' .cam-templo').count() == 0, f'escritorio {sport}: Hoy sin su boleto'
        page.click('#camSectionTabs [data-tab="semana"]'); page.wait_for_timeout(500)
        assert page.locator(root + ' button.cam-tp-side').count() == 2 and page.locator(root + ' .cam-dl').count() == 0, f'escritorio {sport}'
        page.locator(root + ' button.cam-tp-side').first.click(); page.wait_for_timeout(800)
        assert page.locator(root + ' button.cam-tp-side.is-selected').count() == 1, f'escritorio {sport}: no guarda'
        assert page.evaluate(f"() => document.activeElement?.closest('{root}') && document.activeElement.getAttribute('aria-pressed')") == 'true', f'escritorio {sport}: foco'
    assert not page.errors, page.errors
print('nfl-futbol-unificado: OK')
