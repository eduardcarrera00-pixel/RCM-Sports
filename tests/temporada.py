"""La Temporada en NFL y Fútbol › Quiniela (31 dic 2026, pedido de Eduard), en la página completa y con el Supabase falso.

  · Va encima de la clasificación de siempre, igual en los dos deportes, y la clasificación no cambia.
  · Nadie tiene puntos: todos en 0 y cómo se suma. Con puntos: cinco filas, «Ver los N» y, al tocar una, de dónde sale cada punto.
  · El papel: sin cuenta, a jugar; con cuenta y sin entrar, cuánto le falta; fuera de las cinco, su fila.
  · Take del mes: se elige, se confirma ahí mismo y no se cambia; sin Takes, a publicar; si falla, se dice.
  · Si la base no responde, no sale y la clasificación sigue.
  · 320, 390 y 1366 px, noche y día, sin desbordes, sin textos cortados y con 44 px. En inglés no queda español.

Uso: python3 -B tests/temporada.py [--shots DIR]     (la base de datos: tests/temporada-sql.sh)
"""
import importlib.util, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
def module(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / file); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
argv, sys.argv = sys.argv, sys.argv[:1]
fp = module("full_page", "tests/full-page.py")
src = (ROOT / 'tests/quiniela-tabla.py').read_text(encoding='utf-8').split('\nCALLS = ')[0]   # los datos de la tabla de siempre
ns = {'__file__': str(ROOT / 'tests/quiniela-tabla.py'), '__name__': 'tabla'}; exec(compile(src, 'quiniela-tabla.py', 'exec'), ns)
sys.argv = argv
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
U = ns['U']; ME = U(7)
USER = {'id': ME, 'email': 'dani@example.test', 'user_metadata': {'username': 'dani_toronto'}}
NAMES = ['marcoramireztrejo12', 'la_profe_ana', 'eduardcarrera00', 'adrianmendozac27', 'rayados_mx', 'tio_beto', 'dani_toronto', 'sofi10']


def res(comp, month, pos, of, pts, counts=True, open_=False):
    return {'competition': comp, 'month': f'2027-{month:02d}-01', 'position': pos, 'participants': of, 'points': pts, 'counts': counts, 'open': open_}
def state(rows=0, me=None, signed=False, when='open', mine=None):
    table = [
        (68, [res('nfl', 1, 1, 9, 25), res('football', 3, 1, 12, 25), res('football', 2, 3, 11, 15), res('football', 1, 5, 9, 10, False)], [{'competition': 'laliga', 'team': 'FC Barcelona', 'points': 3}], []),
        (56, [res('football', 1, 1, 9, 25), res('football', 2, 2, 11, 18), res('football', 4, 6, 14, 8, True, True)], [], [{'id': U(91), 'title': 'Los Bears llegan a la final de la NFC', 'month': '2027-01-01', 'points': 5}]),
        (40, [res('nfl', 1, 2, 9, 18), res('football', 2, 1, 11, 22)], [], []), (33, [res('nfl', 1, 3, 9, 15), res('football', 1, 2, 9, 18)], [], []),
        (25, [res('football', 5, 1, 12, 25, True, True)], [], []), (18, [res('football', 3, 2, 12, 18)], [], []), (12, [res('nfl', 1, 4, 9, 12)], [], []), (5, [], [], [{'id': U(92), 'title': 'x', 'month': '2027-02-01', 'points': 5}])]
    lines = [{'position': i + 1, 'user_id': U(i + 1), 'username': NAMES[i], 'points': p, 'mine': mine == i + 1, 'results': r, 'champions': c, 'takes': t} for i, (p, r, c, t) in enumerate(table[:rows])]
    return {'season': '2026/27', 'starts_on': '2027-01-01', 'ends_on': '2027-06-05', 'best_of': 3, 'champion_max': 10, 'state': when, 'total': rows, 'rows': lines, 'signed': signed, 'me': me}
TAKES = [{'id': U(81), 'title': 'Los Bills ganan el Super Bowl y Josh Allen es el jugador del partido', 'sport': 'nfl', 'competition': 'NFL'}, {'id': U(82), 'title': 'El Arsenal no gana la Premier', 'sport': 'football', 'competition': 'Premier League'}]
def me(candidates=TAKES, take=None, can=True, progress=()):
    return {'progress': list(progress), 'month': '2027-01-01', 'can_mark': can, 'take': take, 'candidates': candidates}


def fake(season, user=None, down=False):
    return (ns['fake'](user) + 'window.__fake.season=' + json.dumps(season) + ';window.__fake.marked=[];window.__fake.seasonDown=' + json.dumps(down) + r''';
      Object.assign(window.__fake.rpc,{cam_temporada_state:()=>window.__fake.seasonDown?{data:null,error:{message:'sin red'}}:{data:JSON.parse(JSON.stringify(window.__fake.season)),error:null},
        cam_temporada_take:a=>{const F=window.__fake;if(F.failMark)return{data:null,error:{message:F.failMark}};F.marked.push(a.p_take_id);const m=F.season.me;m.take={id:a.p_take_id,title:m.candidates.find(t=>t.id===a.p_take_id).title,outcome:null};m.can_mark=false;return{data:JSON.parse(JSON.stringify(F.season)),error:null};}});''')
READ = """A => { const root = document.getElementById('cam' + A + 'Temporada'); if (!root || root.hidden) return null;
  const vis = e => !!e && e.getClientRects().length > 0, q = s => [...root.querySelectorAll(s)].filter(vis), t = e => e.innerText.replace(/[\\u00a0\\s]+/g, ' ').trim();
  return { title: t(root.querySelector('h3')), band: q('.cam-cl-band p').map(t), zero: q('.cam-tp-start').map(t)[0] || '', rows: q('.cam-cl-body .cam-cl-item > .cam-cl-row').map(t), more: q('.cam-cl-more').map(t), actions: q('.cam-ql-actions button').map(t),
    paper: q('.cam-cl-me, .cam-tp-take').map(t), options: q('.cam-tp-option').map(t), overflow: document.documentElement.scrollWidth - innerWidth,
    small: q('button, summary').filter(b => b.getBoundingClientRect().height < 43.5).map(t),
    cut: q('p, strong, small, span, button').filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && e.clientWidth).map(e => e.className + ':' + t(e)).slice(0, 4),
    out: q('*').filter(e => { const b = e.getBoundingClientRect(), r = root.getBoundingClientRect(); return b.width && (b.right > r.right + 1.5 || b.left < r.left - 1.5); }).map(e => e.className).slice(0, 4),
    first: !!(root.compareDocumentPosition(document.getElementById('cam' + A + 'Liga')) & 4), table: document.querySelectorAll('#cam' + A + 'Ranking > .cam-cl-item').length }; }"""
bad, done = [], 0
def check(ok, label):
    global done
    done += 1
    if not ok: bad.append(label); print('MAL', label)
def visit(page, sport, lang=''):
    page.goto(page.url.split('?')[0] + ('?s=nfl' if sport == 'Nfl' else '?s=futbol') + '&v=quiniela', wait_until='load'); page.wait_for_timeout(2300)
def shot(page, sport, name):
    if not SHOTS: return
    # La barra de abajo y la de arriba tapan la captura de una pieza alta.
    page.add_style_tag(content='nav[class*=bottom],.cam-bottom-nav,#camBottomNav,header.site-header{visibility:hidden!important}')
    page.locator(f'#cam{sport}Temporada').screenshot(path=str(SHOTS / f'{name}.png'))


for width, height in ((390, 844), (320, 640), (1366, 900)):
    for dark in (True, False):
        tag = f'{width} {"noche" if dark else "día"}'; view = dict(width=width, height=height, dark=dark, touch=width < 800, admin_view=False)
        # Nadie tiene puntos, sin cuenta.
        with fp.full_page(fake(state()), **view) as page:
            for sport in ('Nfl', 'Football'):
                visit(page, sport); s = page.evaluate(READ, sport)
                check(s and s['title'] == 'Temporada 2026/27' and s['band'] == ['NFL y Fútbol, juntos', 'Hasta el 5 de junio'], f'{tag} {sport}: cabecera {s and (s["title"], s["band"])}')
                if not s: continue
                check(s['first'] and s['table'] >= 5, f'{tag} {sport}: no va encima de la tabla, o la tabla falta ({s["table"]})')
                check(s['zero'].startswith('Todos empiezan en 0.') and all(x in s['zero'] for x in ('hasta +25', 'hasta +10', '+5')), f'{tag} {sport}: arranque {s["zero"]}')
                check(s['paper'] == ['¿Y tú? Juega la quiniela y entra este mes'], f'{tag} {sport}: papel {s["paper"]}')
                check(s['overflow'] <= 0 and not s['cut'] and not s['small'] and not s['out'], f'{tag} {sport}: {s["overflow"]} {s["cut"]} {s["small"]} {s["out"]}')
                if sport == 'Nfl': shot(page, sport, f'temporada-inicio-{width}-{"noche" if dark else "dia"}')
            if width < 1024: page.locator('#camFootballTemporada summary').click()
            s = page.inner_text('#camFootballTemporada .cam-cl-rules')
            check('Todos empiezan en 0 el 1 de enero. Termina con la final de la Champions, el 5 de junio.' in s and 'Cuentan tus 3 mejores.' in s, f'{tag}: reglas {s}')
            check(not page.errors, f'{tag}: errores {page.errors[:2]}')
        # Con puntos y con cuenta: fuera de los cinco y con Takes para elegir.
        with fp.full_page(fake(state(8, me(progress=[{'competition': 'nfl', 'month': '2027-01-01', 'resolved': 4, 'required': 10, 'position': None}]), True, mine=7), USER), **view) as page:
            visit(page, 'Nfl'); s = page.evaluate(READ, 'Nfl')
            check(s and len(s['rows']) == 5 and s['actions'] == ['Ver los 8'] and not s['zero'], f'{tag}: filas {s and (s["rows"], s["actions"])}')
            if not s: continue
            check('dani_toronto' in s['paper'][0] and '12' in s['paper'][0] and s['paper'][1] == 'Tu Take de enero Elige uno de los tuyos: +5 si se cumple Elegir', f'{tag}: papel {s["paper"]}')
            page.locator('#camNflTemporada .cam-cl-body .cam-cl-row').first.click(); page.wait_for_timeout(300); m = page.evaluate(READ, 'Nfl')
            check(m['more'] and all(x in m['more'][0] for x in ('Enero y febrero · NFL 1.º de 9 +25', 'Enero · Fútbol 5.º de 9 No cuenta', 'Campeón · FC Barcelona LaLiga +3', 'Ver perfil')), f'{tag}: detalle {m["more"]}')
            check(m['overflow'] <= 0 and not m['cut'] and not m['small'] and not m['out'], f'{tag} con puntos: {m["overflow"]} {m["cut"]} {m["small"]} {m["out"]}')
            shot(page, 'Nfl', f'temporada-tabla-{width}-{"noche" if dark else "dia"}')
            page.locator('#camNflTemporada .cam-ql-more').click(); m = page.evaluate(READ, 'Nfl')
            check(len(m['rows']) == 8 and len(m['paper']) == 1, f'{tag}: ver todos {len(m["rows"])} {m["paper"]}')
            page.locator('#camNflTemporada .cam-tp-act').click(); page.locator('#camNflTemporada .cam-tp-option').first.click(); m = page.evaluate(READ, 'Nfl')
            check(len(m['options']) == 2 and 'Uno al mes. Después no se cambia.' in m['paper'][-1] and not m['cut'] and not m['small'] and m['overflow'] <= 0, f'{tag}: elegir {m["options"]} {m["paper"]} {m["cut"]} {m["small"]}')
            shot(page, 'Nfl', f'temporada-elegir-{width}-{"noche" if dark else "dia"}')
            page.evaluate("window.__fake.failMark='Failed to fetch'"); page.locator('#camNflTemporada .cam-tp-ok').click(); page.wait_for_timeout(200)
            check('No se guardó.' in page.evaluate(READ, 'Nfl')['paper'][-1], f'{tag}: no dice que falló')
            page.evaluate("window.__fake.failMark=''"); page.locator('#camNflTemporada .cam-tp-ok').click(); page.wait_for_timeout(250); m = page.evaluate(READ, 'Nfl')
            check(page.evaluate('window.__fake.marked') == [TAKES[0]['id']] and m['paper'][-1].endswith('+5 si se cumple') and not m['options'] and page.locator('#camNflTemporada .cam-tp-act').count() == 0, f'{tag}: marcado {m["paper"]}')
            check(not page.errors, f'{tag}: errores {page.errors[:2]}')

# ---------- El resto de estados, en el teléfono ----------
PHONE = dict(width=390, height=844, dark=True, touch=True, admin_view=False)
def paper(season, user=USER, sport='Nfl'):
    with fp.full_page(fake(season, user), **PHONE) as page:
        visit(page, sport); s = page.evaluate(READ, sport); check(not page.errors, f'errores {page.errors[:2]}'); return s['paper'] if s else None
p = paper(state(3, me([], progress=[{'competition': 'nfl', 'month': '2027-01-01', 'resolved': 4, 'required': 10, 'position': None}]), True))
check(p == ['Tú, desde 0 Llevas 4 de los 10 partidos para entrar (NFL)', 'Tu Take de enero Publica uno y márcalo aquí: +5 si se cumple Publicar'], f'sin entrar: {p}')
p = paper(state(3, me(take={'id': U(81), 'title': 'Los Bills ganan', 'outcome': 'hit'}, can=False), True, mine=2), sport='Football')
check(p == ['Tu Take de enero Los Bills ganan Se cumplió: +5'], f'en la tabla y cumplido: {p}')
p = paper(state(3, me(take={'id': None, 'title': None, 'outcome': None}, can=False), True, mine=2))
check(p == ['Tu Take de enero Ya no está publicado: este mes no suma.'], f'borrado: {p}')
with fp.full_page(fake(state(8, when='closed')), **PHONE) as page:
    visit(page, 'Football'); s = page.evaluate(READ, 'Football'); check(s['band'][1] == 'Terminó el 5 de junio', f'terminada: {s["band"]}')
with fp.full_page(fake(None, down=True), **PHONE) as page:
    visit(page, 'Nfl'); check(page.evaluate(READ, 'Nfl') is None and page.locator('#camNflRanking > .cam-cl-item').count() == 5, 'sin red, la tabla de siempre no aguanta')
# Inglés
SPANISH = re.compile(r'[¿¡«]|(?<!\w)(el|la|los|las|del|que|en|una|por|para|con|tu|tus|más|ver|todos|mes|puntos?|puestos?|meses|campe\w+|enero|febrero|marzo|mayo|junio|abril|cuenta|uno|quiniela|temporada|jornada|hasta|fútbol|elegir|toma)(?!\w)', re.I)
with fp.full_page(fake(state(8, me(progress=[]), True, mine=7), USER), lang='en', **PHONE) as page:
    visit(page, 'Nfl'); page.locator('#camNflTemporada .cam-cl-body .cam-cl-row').first.click(); page.locator('#camNflTemporada summary').click(); page.locator('#camNflTemporada .cam-tp-act').click(); page.locator('#camNflTemporada .cam-tp-option').first.click(); page.wait_for_timeout(300)
    seen = page.evaluate("""() => { const out = [], w = document.createTreeWalker(document.getElementById('camNflTemporada'), 4); while (w.nextNode()) { const n = w.currentNode; if (n.nodeValue.trim() && n.parentElement.getClientRects().length && !n.parentElement.closest('.cam-cl-name,.cam-tp-option')) out.push(n.nodeValue.trim()); }
      document.querySelectorAll('#camNflTemporada [aria-label]').forEach(e => { const v = e.attributes['aria-label'].value; if (!e.closest('.cam-tp-option')) out.push(v); }); return out; }""")
    left = [x for x in seen if SPANISH.search(re.sub(r'\w*_\w+', '', x))]; check(not left, f'en inglés queda: {left}')
    shot(page, 'Nfl', 'temporada-en-390')
print(f'{done} comprobaciones, {len(bad)} mal'); sys.exit(1 if bad else 0)
