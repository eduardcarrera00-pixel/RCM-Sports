"""Picks › Resultados (31 dic 2026, pedido de Eduard; antes, Historial). La página completa, sin red.

  · la pestaña se llama Resultados y su dirección sigue siendo ?s=picks&v=historial;
  · Contra todo pronóstico y Parecía seguro: lo mejor de los últimos siete días y el récord, y «Ver todos»;
  · Los tuyos: sin votar invita, con votos cuenta los aciertos, sin cuenta y con ella, y crear la cuenta no pierde ninguno;
  · Partido por partido: cada partido una vez, con quién lo vio y quién no; días, deportes y «Míos»;
  · en Inicio no se pide nada de esto; varias cargas a la vez no repiten nada; un fallo de red se dice y se recupera;
  · contraste, controles de 44 px, sin desbordes (320–1366 px, día y noche) y sin español a la vista en inglés.

Uso: python3 -B tests/picks-resultados.py [--shots DIR]
"""
import datetime, importlib.util, json, pathlib, re, sys
from zoneinfo import ZoneInfo
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
SPANISH = eval(re.search(r'^SPANISH = (re\.compile\(.*\))$', (ROOT / 'tests/idioma.py').read_text(encoding='utf-8'), re.M).group(1))
TODAY = datetime.datetime.now(ZoneInfo('America/Toronto')).date()
day = lambda ago: (TODAY - datetime.timedelta(days=ago)).isoformat()
ME = 'a0000000-0000-4000-8000-000000000001'
GAMES = {'g1': ('Crystal Palace', 'Arsenal', 1, 1), 'g2': ('Hull City', 'Liverpool', 1, 1), 'g3': ('Coventry City', 'Brentford', 1, 3), 'g4': ('Manchester United', 'Sunderland', 2, 0),
         'g5': ('Everton', 'Manchester City', 0, 0), 'g6': ('Aston Villa', 'Ipswich Town', 2, 1), 'g7': ('Leeds United', 'Fulham', 0, 2),
         'n1': ('Tampa Bay Buccaneers', 'New Orleans Saints', 20, 32), 'n2': ('Carolina Panthers', 'Cincinnati Bengals', 45, 20), 'n3': ('New England Patriots', 'Buffalo Bills', 26, 24)}
decimal = lambda odds: 1 + (odds / 100 if odds > 0 else 100 / -odds)
def pick(n, author, ago, odds, outcome, legs, **extra):
    rows = [{'source_game_id': g, 'sport': 'NFL' if g[0] == 'n' else 'Fútbol', 'event': f'{GAMES[g][0]} vs. {GAMES[g][1]}', 'selection': s if s == 'Empate' or re.search(r'\d', s) else 'Ganador del partido: ' + s} for g, s in legs]
    return {'id': '%08d-0000-4000-8000-000000000000' % n, 'user_id': 'u%d' % n, 'author': author, 'title': 'Pick %d' % n, 'legs': rows, 'american_odds': odds, 'decimal_odds': decimal(odds), 'outcome': outcome,
            'moderation_status': 'approved', 'result_points': decimal(odds) - 1 if outcome == 'won' else -1, 'event_date': day(ago), 'created_at': day(ago + 1) + 'T12:00:00Z', 'settled_at': day(ago) + 'T23:00:00Z', 'my_vote': 0, 'upvotes': 1, 'downvotes': 1, 'score': 0, 'comments_count': 0, **extra}
ROWS = [
    pick(1, 'gunner_norte', 1, -125, 'won', [('g3', 'Brentford')]), pick(2, 'madridista_en_serie', 1, 200, 'won', [('g4', 'Manchester United'), ('g3', 'Brentford')]),
    pick(3, 'colchonero_sur', 1, 360, 'lost', [('g4', 'Sunderland')]), pick(4, 'cityzen_10', 1, 150, 'lost', [('g3', 'Brentford'), ('g7', 'Leeds United')]),
    pick(5, 'cule_1899', 1, -110, 'won', [('g6', 'Aston Villa')]), pick(6, 'cule_1899', 1, -105, 'lost', [('g5', 'Manchester City')]),
    pick(7, 'tribuna_azteca', 3, 370, 'won', [('g1', 'Empate')]), pick(8, 'reddevil_77', 3, 365, 'won', [('g1', 'Empate')]), pick(9, 'bianconera_7', 4, 330, 'won', [('g2', 'Empate')]),
    pick(10, 'greenbay_12', 4, -175, 'lost', [('g2', 'Liverpool')]), pick(11, 'bianconera_7', 5, -150, 'lost', [('g5', 'Manchester City')]),
    pick(12, 'madridista_en_serie', 11, 692, 'won', [('n1', 'New Orleans Saints'), ('n2', 'Carolina Panthers')]), pick(13, 'greenbay_12', 25, -780, 'lost', [('n3', 'Buffalo Bills')]),
    pick(14, 'fly_eagles', 11, 240, 'lost', [('n2', 'Más de 70.5 puntos totales del partido')]),
] + [pick(100 + i, f'chef_{i}', 30 + i, 210 + i, 'won', [('n3', 'New England Patriots')]) for i in range(24)]
WAIT = pick(90, 'cityzen_10', -1, 120, 'pending', [('g5', 'Everton')])
def game(g): h, a, x, y = GAMES[g]; return {'id': g, 'home_score': x, 'away_score': y, 'home': {'name': h}, 'away': {'name': a}}
def fake(rows=ROWS + [WAIT], user=None, extra=''):
    tables = {'ae_pick_feed': rows, 'cam_nfl_games': [game(g) for g in GAMES if g[0] == 'n'], 'cam_football_games': [game(g) for g in GAMES if g[0] == 'g']}
    return 'window.__fake.strict=true;window.__fake.tables=' + json.dumps(tables) + ';' + (f'window.__fake.user={json.dumps(user)};' if user else '') + extra
bad = []
def check(ok, label):
    if not ok: bad.append(label); print('MAL', label)
READ = """() => { const root = document.getElementById('cpSettleHistory'), line = n => n.textContent.replace(/\\s+/g, ' ').trim(), all = (s, r = root) => [...r.querySelectorAll(s)];
  const top = kind => { const b = root.querySelector('.cam-res-top[data-outcome="' + kind + '"]'); return !b || b.hidden ? null : {title: line(b.querySelector('h4')), rows: all('.cam-res-row', b).map(r => [line(r.querySelector('.cam-res-game')), line(r.querySelector('.cam-res-who')), all('.cam-res-chance > *', r).map(line).join(' '), r.dataset.record != null]), buttons: all('button', b).map(line)}; };
  return {tab: line(document.querySelector('#camSectionTabs [aria-current="true"]')), title: line(document.getElementById('cpSettleHistoryTitle')), won: top('won'), lost: top('lost'),
    order: [...root.children].map(n => n.className), mine: line(root.querySelector('.cam-res-mine') || root), mineRows: all('.cam-res-mine-row').map(r => [r.dataset.outcome, line(r)]),
    chips: all('.cam-hist-chip').map(b => line(b) + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')),
    days: all('.cam-res-days .cam-hist-day').map(d => [line(d.querySelector('.cam-hist-day-name')), line(d.querySelector('.cam-hist-tally')), d.dataset.open != null]),
    games: all('.cam-res-match').map(m => [line(m.querySelector('h5')), all('li', m).map(li => li.dataset.outcome + ' ' + line(li))]), text: line(root), busy: root.getAttribute('aria-busy')}; }"""
def show(page, wait=1500): page.goto(page.url.split('?')[0] + '?s=picks&v=historial', wait_until='load'); page.wait_for_timeout(wait); return page.evaluate(READ)

# ---------- lo que se encuentra ----------
with fp.full_page(fake(), dark=True, height=844, touch=True, admin_view=False) as page:
    home = page.evaluate("window.__fake.calls.filter(c => c.op === 'select' && /decimal_odds|^id,event_date,outcome$/.test(c.columns || '')).length")
    check(home == 0, f'Inicio pide los resultados de los Picks ({home})')
    s = show(page)
    check(s['tab'] == 'Resultados' and s['title'] == '¿Quién lo vio venir?', f'nombre {s["tab"]} · {s["title"]}')
    check(s['order'] == ['cam-res-tops', 'cam-res-mine', 'cam-res-days'], f'orden {s["order"]}')
    check(s['won']['title'] == 'Contra todo pronóstico' and [r[0] for r in s['won']['rows']] == ['Crystal Palace 1–1 Arsenal', 'Hull City 1–1 Liverpool', 'Ganan Saints y Panthers'], f'pronóstico {s["won"]}')
    check(s['won']['rows'][0][1:] == ['@tribuna_azteca vio el empate', '21 % +370', False] and s['won']['rows'][2][2:] == ['13 % +692', True], f'pronóstico, detalle {s["won"]["rows"]}')
    check([r[0] for r in s['lost']['rows']] == ['Hull City 1–1 Liverpool', 'Everton 0–0 Manchester City', 'Patriots 26–24 Bills'], f'seguro {s["lost"]}')
    check(s['lost']['rows'][0][1] == '@greenbay_12 iba con Liverpool' and s['lost']['rows'][2][1].startswith('@greenbay_12 iba con los Bills · ') and s['lost']['rows'][2][2:] == ['89 % −780', True], f'seguro, detalle {s["lost"]["rows"]}')
    check('Vota un Pick y mira aquí si acertaste' in s['mine'] and not s['mineRows'], f'los tuyos sin votar {s["mine"]}')
    check(s['chips'] == ['Todos*', 'NFL', 'Fútbol'] and s['days'][0][0].startswith('Ayer, ') and s['days'][0][1:] == ['5 partidos', True] and not any(d[2] for d in s['days'][1:]), f'días {s["chips"]} {s["days"]}')
    # Primero, donde unos acertaron y otros no; una combinada rota en otro partido lo dice.
    check(s['games'][0] == ['Manchester United 2–0 Sunderland', ['won @madridista_en_serie · Gana Manchester United · combinada de 2', 'lost @colchonero_sur · Gana Sunderland']] and len(s['games']) == 3, f'partidos {s["games"]}')
    check(s['games'][1][0] == 'Coventry City 1–3 Brentford' and 'won @cityzen_10 · Gana Brentford · falló la combinada' in s['games'][1][1], f'combinada rota {s["games"][1]}')
    page.click('.cam-res-days .cam-res-more'); check(len(page.evaluate(READ)['games']) == 5, 'Ver los 5 partidos')
    # «Ver todos»: la lista entera de 20 en 20 y vuelta.
    page.click('.cam-res-top[data-outcome="won"] .cam-res-more'); page.wait_for_timeout(300); t = page.evaluate(READ)['won']
    check(len(t['rows']) == 20 and t['buttons'] == ['Ver más', 'Ver menos'] and t['rows'][0][0] == 'Ganan Saints y Panthers', f'ver todos {len(t["rows"])} {t["buttons"]}')
    page.click('.cam-res-top[data-outcome="won"] .cam-res-more'); page.wait_for_timeout(300); t = page.evaluate(READ)['won']
    check(len(t['rows']) == 29 and t['buttons'] == ['Ver menos'], f'ver más {len(t["rows"])} {t["buttons"]}')
    page.click('.cam-res-top[data-outcome="won"] .cam-res-more'); page.wait_for_timeout(200); check(len(page.evaluate(READ)['won']['rows']) == 3, 'ver menos')
    # Días: se abren y se cierran sin pedir nada más; los anteriores se suman.
    before = page.evaluate('window.__fake.calls.length'); page.locator('.cam-hist-toggle').nth(1).click(); s = page.evaluate(READ)
    check(s['days'][1][2] and page.evaluate('window.__fake.calls.length') == before and page.evaluate("document.activeElement.className") == 'cam-hist-toggle', 'abrir otro día')
    count = len(s['days']); page.click('.cam-hist-older'); page.wait_for_timeout(400); s = page.evaluate(READ)
    check(count == 7 and len(s['days']) == 21 and s['days'][1][2], f'días anteriores {count} → {len(s["days"])}')
    page.click('.cam-hist-chip[data-key="NFL"]'); page.wait_for_timeout(400); s = page.evaluate(READ)
    check(s['chips'] == ['Todos', 'NFL*', 'Fútbol'] and s['games'][0][0] in ('Panthers 45–20 Bengals', 'Buccaneers 20–32 Saints') and s['won']['rows'][0][0] == 'Crystal Palace 1–1 Arsenal', f'NFL {s["chips"]} {s["games"]}')
    check(any('dijo' not in row and 'Más de 70.5 puntos en total' in row for g in s['games'] for row in g[1]), f'otros mercados {s["games"]}')
    # «Votar hoy» lleva a los Picks abiertos.
    page.click('.cam-res-mine-go'); page.wait_for_timeout(700)
    check(page.evaluate("camSectionTabs.current().tab") == 'picks' and 0 < page.evaluate("document.getElementById('cpFeedHeading').getBoundingClientRect().top") < 420, 'Votar hoy no lleva a los Picks')
    page.click('#cpFeed .cp-upvote'); page.wait_for_timeout(700); page.click('#camSectionTabs [data-tab="historial"]'); page.wait_for_timeout(400)
    check('1 en juego' in page.evaluate(READ)['mine'], f'voto en juego {page.evaluate(READ)["mine"]}')
    # Tocar un acierto abre su Pick.
    page.click('.cam-res-top[data-outcome="won"] .cam-res-link'); page.wait_for_timeout(500)
    check('pick=00000007' in page.url and page.evaluate("document.getElementById('cpDialog').open"), 'no abre el Pick')
    check(not page.errors, f'errores {page.errors[:2]}')

# ---------- los tuyos ----------
votes = {ROWS[2]['id']: -1, ROWS[6]['id']: 1, ROWS[9]['id']: 1}
local = "try{localStorage.setItem('cam_sin_cuenta_v1',JSON.stringify({votos:%s}))}catch(e){}" % json.dumps({k: {'v': v, 'd': '', 'at': 1} for k, v in votes.items()})
with fp.full_page(fake(extra=local), height=844, touch=True, admin_view=False) as page:
    s = show(page)
    check('Acertaste 2 de 3' in s['mine'] and [r[0] for r in s['mineRows']] == ['won', 'won', 'lost'] and 'Votaste en contra de @colchonero_sur · Gana Sunderland' in s['mineRows'][0][1], f'votos sin cuenta {s["mine"]}')
# Al crear la cuenta, los votos de Picks ya cerrados no se pierden: el servidor no los acepta, así que siguen en este
# teléfono a nombre de esa cuenta. El de un Pick abierto sí se guarda, y otra cuenta no ve los de nadie.
OLD = pick(91, 'fly_eagles', 1, 140, 'pending', [('g7', 'Leeds United')]); VOID = pick(92, 'fly_eagles', 2, 140, 'void', [('g7', 'Leeds United')])
before = {**votes, WAIT['id']: 1, OLD['id']: -1, VOID['id']: 1}
local = "try{if(!sessionStorage.sembrado){sessionStorage.sembrado=1;localStorage.setItem('cam_sin_cuenta_v1',JSON.stringify({votos:%s}))}}catch(e){}" % json.dumps({k: {'v': v, 'd': '', 'at': 1} for k, v in before.items()})
with fp.full_page(fake(ROWS + [WAIT, OLD, VOID], extra=local), height=844, touch=True, admin_view=False) as page:
    s = show(page); check('Acertaste 2 de 3' in s['mine'] and '1 en juego' in s['mine'], f'antes de la cuenta {s["mine"]}')
    STORE = "() => [JSON.parse(localStorage.getItem('cam_sin_cuenta_v1')), JSON.parse(localStorage.getItem('cam_votos_cerrados_v1'))]"
    page.evaluate("id => window.__fake.signIn({id, email: 'a@b.c'})", ME); page.wait_for_timeout(1200); s = page.evaluate(READ); left, kept = page.evaluate(STORE)
    sent = page.evaluate("window.__fake.calls.filter(c => c.table === 'ae_pick_votes' && c.op === 'insert').map(c => [c.table, JSON.stringify(c.row ?? c.rows ?? c.value ?? c.args ?? c)])")
    check(len(sent) == 1 and WAIT['id'] in sent[0][1], f'votos mandados {sent}')
    check(not (left or {}).get('votos') and sorted((kept or {}).get(ME, {})) == sorted([*votes, OLD['id']]), f'guardados aparte {left} {kept}')
    check('Acertaste 2 de 3' in s['mine'] and [r[0] for r in s['mineRows']] == ['won', 'won', 'lost'], f'después de crear la cuenta {s["mine"]}')
    page.evaluate("id => { window.__fake.tables.ae_pick_feed.find(p => p.id === id).outcome = 'lost'; window.updateAePicksAdmin(); }", OLD['id']); page.wait_for_timeout(900); s = page.evaluate(READ)
    check('Acertaste 3 de 4' in s['mine'], f'el que se resolvió después {s["mine"]}'); check(not page.errors, f'errores {page.errors[:2]}')
closed = "try{localStorage.setItem('cam_votos_cerrados_v1',JSON.stringify({%s:%s}))}catch(e){}" % (json.dumps(ME), json.dumps({k: {'v': v, 'at': 1} for k, v in votes.items()}))
for who, want in ((ME, 'Acertaste 2 de 3'), ('b0000000-0000-4000-8000-000000000002', 'Vota un Pick'), (None, 'Vota un Pick')):
    with fp.full_page(fake(user={'id': who, 'email': 'a@b.c'} if who else None, extra=closed), height=844, touch=True, admin_view=False) as page:
        s = show(page); check(want in s['mine'], f'al volver, {who}: {s["mine"]}')
rows = [{**r, 'my_vote': votes.get(r['id'], 0), **({'user_id': ME, 'author': 'eduard'} if r is ROWS[0] else {})} for r in ROWS] + [WAIT]
with fp.full_page(fake(rows, {'id': ME, 'email': 'a@b.c'}), dark=True, height=844, touch=True, admin_view=False) as page:
    s = show(page)
    check('Acertaste 3 de 4' in s['mine'] and any('Tu Pick · Gana Brentford' in r[1] for r in s['mineRows']) and s['chips'][-1] == 'Míos', f'con cuenta {s["mine"]} {s["chips"]}')
    page.click('.cam-hist-chip[data-key="mios"]'); page.wait_for_timeout(400); s = page.evaluate(READ)
    check([d[1] for d in s['days']] == ['Acertaste 1 de 1'] and s['games'] == [['Coventry City 1–3 Brentford', ['won @eduard · Gana Brentford']]], f'míos {s["days"]} {s["games"]}')

# ---------- vacío, fallo y cargas a la vez ----------
with fp.full_page(fake([]), height=844, touch=True, admin_view=False) as page:
    s = show(page); check('Todavía no hay Picks resueltos.' in s['text'] and s['won'] is None and s['lost'] is None and s['busy'] == 'false', f'vacío {s["text"]}')
with fp.full_page(fake(extra="window.__fake.tableErrors={ae_pick_feed:'Sin conexión'};"), height=844, touch=True) as page:
    s = show(page); check('No pudimos cargar los resultados. Sin conexión' in s['text'] and s['busy'] == 'false', f'fallo {s["text"]}')
    page.evaluate("window.__fake.tableErrors=null; Promise.all([1,2,3].map(()=>window.updateAePicksAdmin())); 0"); page.wait_for_timeout(900); s = page.evaluate(READ)
    check(len(s['days']) == 7 and len(s['won']['rows']) == 3 and len(page.query_selector_all('#cpSettleHistory .cam-res-days')) == 1, f'tres cargas a la vez {len(s["days"])}')

# ---------- cómo se ve ----------
LOOK = """() => { const R = document.getElementById('cpSettleHistorySection'), css = (n, p) => getComputedStyle(n)[p], rgb = c => (c.match(/[\\d.]+/g) || [0, 0, 0, 0]).map(Number), all = s => [...R.querySelectorAll(s)].filter(n => n.getClientRects().length);
  const over = (top, under) => { const a = top.length > 3 ? top[3] : 1; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)); };
  const behind = n => { const stack = []; for (; n; n = n.parentElement) { const c = rgb(css(n, 'backgroundColor')); stack.push(c); if (c.length < 4) break; } return stack.reverse().reduce((under, c) => over(c, under), [255, 255, 255]); };
  const lum = v => { const c = v.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const ratio = n => { const a = lum(rgb(css(n, 'color')).slice(0, 3)), b = lum(behind(n)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
  const texts = all('*').filter(n => !(n instanceof SVGElement) && [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()));
  return {low: texts.filter(n => ratio(n) < 4.5).map(n => n.textContent.trim().slice(0, 24) + ' ' + ratio(n).toFixed(1)), fonts: [...new Set(texts.map(n => css(n, 'fontFamily').split(',')[0].replace(/["']/g, '')))].sort(),
    small: all('button, a').filter(n => n.getBoundingClientRect().height < 43.5).map(n => n.textContent.trim().slice(0, 30)), cut: all('.cam-res-link, .cam-res-pick, .cam-res-mine-link, .cam-hist-toggle').filter(n => n.scrollWidth > n.clientWidth + 1).length,
    side: all('.cam-res-top').length === 2 && all('.cam-res-top')[0].getBoundingClientRect().top === all('.cam-res-top')[1].getBoundingClientRect().top, over: document.documentElement.scrollWidth - innerWidth}; }"""
for width in (320, 390, 768, 1024, 1366):
    for dark in (True, False):
        where = f'{width} {"noche" if dark else "día"}'
        with fp.full_page(fake(rows, {'id': ME, 'email': 'a@b.c'}), dark=dark, width=width, height=900, scale=2 if width < 761 else 1, touch=width < 761, admin_view=False, reduced_motion=True) as page:
            show(page); s = page.evaluate(LOOK)
            check(not s['low'], f'{where}: contraste {s["low"]}'); check(not s['small'], f'{where}: controles bajos {s["small"]}')
            check(set(s['fonts']) == {'Inter', 'Playfair Display'}, f'{where}: letras {s["fonts"]}'); check(s['over'] <= 0 and not s['cut'], f'{where}: desborde {s["over"]} {s["cut"]}')
            check(s['side'] == (width >= 900), f'{where}: los dos boletos {"uno al lado del otro" if width >= 900 else "uno debajo del otro"}'); check(not page.errors, f'{where}: {page.errors[:2]}')
            if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True); page.screenshot(path=str(SHOTS / f'resultados-{width}-{"noche" if dark else "dia"}.png'), full_page=True)

# ---------- en inglés ----------
with fp.full_page(fake(rows, {'id': ME, 'email': 'a@b.c'}), dark=True, height=844, touch=True, admin_view=False, lang='en') as page:
    show(page); page.click('.cam-res-top[data-outcome="won"] .cam-res-more'); page.click('.cam-hist-toggle >> nth=1'); page.wait_for_timeout(500)
    seen = page.evaluate("""() => { const r = document.getElementById('cpSettleHistorySection'), out = new Set(), w = document.createTreeWalker(r, 4); while (w.nextNode()) out.add(w.currentNode.nodeValue.trim());
      r.querySelectorAll('[aria-label]').forEach(e => out.add(e.attributes['aria-label'].value)); return [...out]; }""")
    left = [x for x in seen if SPANISH.search(re.sub(r'@?\w*_\w+', '', x))]
    check(not left, f'queda español {left[:8]}')
    check(page.locator('#cpSettleHistoryTitle').inner_text() == 'Who saw it coming?' and 'called the draw' in ' '.join(seen), 'el título o las frases no salen en inglés')

print('MAL: ' + str(len(bad)) if bad else 'PASS Picks › Resultados'); sys.exit(1 if bad else 0)
