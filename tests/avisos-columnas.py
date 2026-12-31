"""Notificaciones en dos columnas (23 dic 2026).

Página completa en Chromium con tests/full-page.py y el Supabase falso. A 320, 390
y 1366 px, de día y de noche:

  · Respuestas a la izquierda y Reacciones a la derecha, a la misma altura, sin
    encimarse ni desbordar, cada una con su propio desplazamiento;
  · los avisos de una misma publicación van juntos bajo su título; las reacciones,
    sumadas («9 me gusta» y quiénes);
  · cada respuesta enseña lo que escribió la persona (noticias, Picks y Takes); si el
    texto no llega, el aviso sale igual;
  · tres respuestas a la vista por publicación y «Ver N más»;
  · lo nuevo queda resaltado; al abrir no hay aro en la ×; sin avisos, cada columna
    dice para qué sirve;
  · un aviso lleva a su publicación; refrescar no mueve la lista ni la repinta;
  · con el panel abierto, la página de detrás no se mueve: ni con el dedo (título, boletos,
    nombres de las columnas, fondo) ni con la rueda. Las columnas y los boletos, sí.

Uso: python3 -B tests/avisos-columnas.py [--shots DIR] [--only 390-noche]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
CLIPPED = (ROOT / 'tests/parties.py').read_text(encoding='utf8').split('CLIPPED = r"""', 1)[1].split('"""', 1)[0]
ME = 'a0000000-0000-4000-8000-000000000001'

MODEL = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {}; F.applyUpdates = true;
const ME = %(me)s, MODE = %(mode)s;
F.user = {id: ME, is_anonymous: false, email: 'ana@ejemplo.com', created_at: '2026-10-12T15:00:00Z', user_metadata: {username: 'ana_futbolera', display_name: 'Ana'}};
F.tables.editors = [];
const at = m => new Date(Date.now() - m * 6e4).toISOString();
const BARCA = 'Con diez, y el Barça ni lo notó: las notas del 3-0 a la Real Sociedad', UNITED = 'El descenso sí es una posibilidad real para el United',
  RANK = 'Power Rankings Champions · Jornada 6', SUAREZ = 'Suárez está más cerca de Cristiano que Cristiano de Messi';
let n = 0; const list = []; F.tables.comments = []; F.tables.ae_pick_comments = []; const thread = [];
const add = (key, kind, target, title, who, min, extra = {}) => { const id = 'n' + (++n); const row = Object.assign({id, recipient_id: ME, event_key: key, target_kind: kind, target_id: target,
  source_id: target, actor_name: who, context_title: title, vote_value: null, created_at: at(min), read_at: at(1)}, extra); list.push(row); return row; };
const reply = (key, kind, target, title, who, min, body, extra) => { const r = add(key, kind, target, title, who, min, extra); r.source_id = 's' + n;
  (key === 'article_reply' ? F.tables.comments : key === 'pick_reply' ? F.tables.ae_pick_comments : thread).push({id: r.source_id, body}); };
if (MODE !== 'vacio') {
  reply('article_reply', 'article', 'barca', BARCA, 'colchonero_sur', 34, '¿Mantendrían a Koundé de titular si vuelve a estar disponible toda la defensa? Esa recuperación del puesto me parece lo mejor de las notas.', {read_at: null});
  reply('article_reply', 'article', 'united', UNITED, 'flock_baltimore', 36, 'Las ocasiones de Rashford y Dalot dejan algo rescatable. El problema es tener que convertir casi todas para compensar lo que se concede atrás.', {read_at: null});
  reply('article_reply', 'article', 'united', UNITED, 'bianconera_7', 190, 'Entre Bayern, Liverpool y Villarreal hay apenas una semana.');
  for (const [i, who] of ['flock_baltimore', 'kingdom_chiefs', 'reddevil_77', 'gunner_norte'].entries())
    reply('article_reply', 'article', 'barca', BARCA, who, 200 + i * 5, ['A Gordon le daría algo más por el trabajo sin balón. Desde el minuto 38, cada regreso por la banda le ahorraba una salida a un central.',
      'El primer control de Raphinha merece otra repetición.', '¿Un 8.5 para Cancelo si casi nada de lo que intentó le salió?', 'Le subiría la nota a Rodri.'][i]);
  reply('article_reply', 'article', 'rank', RANK, 'madridista_en_serie', 5 * 1440, 'En el Como separaría controlar la pelota de generar remates con buenas opciones.');
  reply('take_reply', 'take', 'suarez', SUAREZ, 'tribuna_azteca', 20 * 1440, 'Con los números en la mano, no veo cómo.');
  reply('pick_reply', 'pick', 'c1000001', 'Chiefs ganan y más de 45.5 puntos', 'buffalo_mafia', 21 * 1440, 'Buen momio.');
  ['cule_1899', 'cityzen_10', 'bianconera_7', 'greenbay_12', 'colchonero_sur', 'buffalo_mafia', 'tribuna_azteca', 'kingdom_chiefs', 'reddevil_77'].forEach((who, i) =>
    add('article_like', 'article', 'barca', BARCA, who, 90 + i, {vote_value: 1, read_at: i < 2 ? null : at(1)}));
  ['flock_baltimore', 'fly_eagles', 'basil22'].forEach((who, i) => add('article_like', 'article', 'united', UNITED, who, 1500 + i, {vote_value: 1}));
  add('take_vote', 'take', 'suarez', SUAREZ, 'gunner_norte', 6 * 1440, {vote_value: -1});
  ['madridista_en_serie', 'sf_49ers'].forEach((who, i) => add('take_vote', 'take', 'suarez', SUAREZ, who, 7 * 1440 + i, {vote_value: 1}));
  add('comment_vote', 'article', 'rank', RANK, 'cule_1899', 9 * 1440, {vote_value: 1, source_id: 'micomentario'});
  add('pick_vote', 'pick', 'c1000001', 'Chiefs ganan y más de 45.5 puntos', 'fly_eagles', 30 * 1440, {vote_value: 1});
}
F.tables.ae_notifications = list.sort((a, b) => b.created_at.localeCompare(a.created_at));
F.rpc.ae_take_comment_thread = ({p_take_id}) => ({data: p_take_id === 'suarez' ? thread : [], error: null});
if (MODE === 'sin-textos') { F.tableErrors = {comments: 'caído', ae_pick_comments: 'caído'}; F.rpc.ae_take_comment_thread = () => ({data: null, error: {message: 'caído'}}); }
F.rpc.cam_league_profile = () => ({data: {ranks: [], awards: [], history: []}, error: null});
F.rpc.cam_profile_overview = ({p_user}) => ({data: {user_id: p_user, username: 'ana_futbolera', joined_month: '2026-10', takes: {count: 0, up: 0, down: 0, top: null}, picks: {count: 0, won: 0, lost: 0, top: null}, quiniela: {nfl: null, football: null, parties: []}}, error: null});
F.rpc.cam_profile_party = () => ({data: {own: false, parties: [], quiniela: {nfl: null, football: null}, recent: [], last_sport: null}, error: null});
F.rpc.cam_username_status = () => ({data: {username: 'ana_futbolera', can_change: true}, error: null});
F.rpc.cam_party_mine = () => ({data: [], error: null});
})();
"""

STATE = r"""() => {
  const p = document.getElementById('aeNotificationsDialog'), box = n => { const r = n.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom}; };
  const text = n => n ? n.textContent.replace(/\s+/g, ' ').trim() : null;
  const cols = [...p.querySelectorAll('.cam-av-col')].map(c => { const s = c.querySelector('.cam-av-scroll'); return {name: text(c.querySelector('h3')), title: c.querySelector('h3').getBoundingClientRect().height, box: box(c), wide: s.scrollWidth - s.clientWidth, tall: s.scrollHeight - s.clientHeight,
    out: [...c.querySelectorAll('*')].filter(n => n.getClientRects().length && n.getBoundingClientRect().right > c.getBoundingClientRect().right + 0.6).length}; });
  const small = [...p.querySelectorAll('*')].filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && n.getClientRects().length && parseFloat(getComputedStyle(n).fontSize) < 13).map(n => text(n));
  return {open: p.open, box: box(p), vw: innerWidth, vh: innerHeight, cols, small,
    groups: [...p.querySelectorAll('.cam-av-group')].map(g => ({kind: text(g.querySelector('.cam-av-kind')), title: text(g.querySelector('.cam-av-title')), rows: [...g.querySelectorAll('.cam-av-reply')].map(r => ({name: text(r.querySelector('.cam-av-name')), text: text(r.querySelector('.cam-av-text')), time: text(r.querySelector('time')), unread: r.classList.contains('is-unread')})), more: text(g.querySelector('.cam-av-more'))})),
    reactions: [...p.querySelectorAll('.cam-av-reaction')].map(r => ({count: text(r.querySelector('.cam-av-count')), on: text(r.querySelector('.cam-av-on')), people: text(r.querySelector('.cam-av-people')), time: text(r.querySelector('time')), unread: r.classList.contains('is-unread')})),
    empty: [...p.querySelectorAll('.cam-av-empty')].map(text), touch: [...p.querySelectorAll('button')].filter(b => b.getClientRects().length && b.getBoundingClientRect().height < 44).length,
    ring: document.activeElement?.id === 'aeNotificationsClose', focus: document.activeElement?.id};
}"""

failures = []
TAKES = """
window.__fake.tableErrors={ae_free_takes:'permission denied for table ae_free_takes'};
window.__fake.rpc.ae_public_take_feed=()=>({data:[{id:'suarez',author_id:'a0000000-0000-4000-8000-000000000001',author:'ana_futbolera',sport:'football',competition:'LaLiga',
 title:'Suárez está más cerca de Cristiano que Cristiano de Messi',body:'Los números lo dicen.',created_at:new Date().toISOString(),upvotes:2,downvotes:1,my_vote:null}],error:null});
"""

def check(ok, label):
    if not ok:
        failures.append(label); print('  FALLA:', label)

def model(mode='normal'): return MODEL % {'me': json.dumps(ME), 'mode': json.dumps(mode)}

def open_panel(page):
    page.wait_for_timeout(300)
    page.click('#camNavProfile'); page.wait_for_timeout(900)
    page.click('#aeNotificationsButton'); page.wait_for_timeout(700)
    return page.evaluate(STATE)

def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / (name + '.png')))

def layout(s, t):
    check(s['open'], f'{t}: el panel no abre')
    check([c['name'] for c in s['cols']] == ['Respuestas', 'Reacciones'], f'{t}: columnas {[c["name"] for c in s["cols"]]}')
    a, b = s['cols']
    check(abs(a['box']['y'] - b['box']['y']) < 1 and abs(a['box']['h'] - b['box']['h']) < 1, f'{t}: las columnas no van a la par')
    check(a['box']['right'] <= b['box']['x'] and a['box']['x'] >= s['box']['x'] and b['box']['right'] <= s['vw'] + .5, f'{t}: columnas encimadas o fuera')
    check(a['box']['w'] > b['box']['w'], f'{t}: Respuestas debería ser la más ancha')
    check(b['box']['bottom'] <= s['vh'] + .5, f'{t}: las columnas se salen por abajo')
    check(all(c['wide'] <= 0 and c['out'] == 0 for c in s['cols']), f'{t}: algo se desborda a lo ancho {[(c["wide"], c["out"]) for c in s["cols"]]}')
    check(all(c['title'] < 22 for c in s['cols']), f'{t}: el nombre de una columna se parte en dos líneas')
    check(not s['small'], f'{t}: letra menor de 13 px {s["small"][:3]}')
    check(s['touch'] == 0, f'{t}: {s["touch"]} botones de menos de 44 px')
    check(not s['ring'] and s['focus'] == 'aeNotificationsTitle', f'{t}: al abrir, el foco va a {s["focus"]}')

def run(width, dark):
    tag = f'{width}-{"noche" if dark else "dia"}'
    if ONLY and ONLY != tag: return
    print(tag)
    height = 844 if width < 761 else 900
    with fp.full_page(fake_js=model(), dark=dark, width=width, height=height) as page:
        s = open_panel(page); layout(s, tag); shot(page, tag)
        if width < 761: check(abs(s['box']['bottom'] - s['vh']) < 1 and abs(s['box']['w'] - s['vw']) < 1, f'{tag}: no es una hoja desde abajo')
        else: check(abs(s['box']['right'] - s['vw']) < 1 and abs(s['box']['h'] - s['vh']) < 1 and s['box']['w'] <= 660.5, f'{tag}: no es un panel lateral')
        g = s['groups']
        check([(x['kind'], len(x['rows']), x['more']) for x in g] == [('Noticia', 3, 'Ver 2 más ›'), ('Noticia', 2, None), ('Noticia', 1, None), ('Take', 1, None), ('Pick', 1, None)], f'{tag}: grupos {[(x["kind"], len(x["rows"]), x["more"]) for x in g]}')
        check(g[0]['title'].startswith('Con diez') and g[0]['rows'][0]['name'] == '@colchonero_sur' and g[0]['rows'][0]['text'].startswith('¿Mantendrían a Koundé') and g[0]['rows'][0]['text'].endswith('…'), f'{tag}: primera respuesta {g[0]["rows"][0]}')
        check(g[0]['rows'][0]['time'] == 'hace 34 min' and g[2]['rows'][0]['time'] == 'hace 5 días', f'{tag}: horas {g[0]["rows"][0]["time"]}, {g[2]["rows"][0]["time"]}')
        check(g[3]['rows'][0]['text'] == 'Con los números en la mano, no veo cómo.' and g[4]['rows'][0]['text'] == 'Buen momio.', f'{tag}: faltan los textos de Take o Pick')
        check([r['unread'] for r in g[0]['rows']] == [True, False, False] and [r['unread'] for r in g[1]['rows']] == [True, False], f'{tag}: resaltados mal')
        r = s['reactions']
        check([x['count'] for x in r] == ['9me gusta', '3me gusta', '1burrada', '2firmas', '1a favor', '1a favor'], f'{tag}: reacciones {[x["count"] for x in r]}')
        check(r[0]['people'] == '@cule_1899, @cityzen_10 y 7 más' and r[1]['people'] == '@flock_baltimore, @fly_eagles y @basil22' and r[3]['people'] == '@madridista_en_serie y @sf_49ers', f'{tag}: nombres {[x["people"] for x in r]}')
        check(r[4]['on'].startswith('Tu comentario en Power'), f'{tag}: voto a un comentario {r[4]["on"]}')
        check([x['unread'] for x in r] == [True] + [False] * 5, f'{tag}: reacciones resaltadas mal')
        bad = page.evaluate(CLIPPED, '#aeNotificationsDialog'); check(not bad, f'{tag}: textos cortados {bad}')
        # Desplazamiento propio: mover la izquierda no mueve la derecha, y refrescar no la devuelve arriba.
        check(s['cols'][0]['tall'] > 0, f'{tag}: la izquierda no se desplaza')
        page.evaluate("document.querySelector('[data-side=replies]').scrollTop=120;document.querySelector('.cam-av-entry').dataset.mark='1';window.dispatchEvent(new Event('focus'))"); page.wait_for_timeout(400)
        kept = page.evaluate("[document.querySelector('[data-side=replies]').scrollTop,document.querySelector('[data-side=reactions]').scrollTop,Boolean(document.querySelector('[data-mark]'))]")
        check(kept == [120, 0, True], f'{tag}: refrescar mueve o repinta la lista {kept}')
        page.evaluate("document.querySelector('[data-side=replies]').scrollTop=9999"); page.wait_for_timeout(100); shot(page, tag + '-abajo')
        page.evaluate("document.querySelector('.cam-av-more').click()"); page.wait_for_timeout(150)
        g = page.evaluate(STATE)['groups'][0]
        check(len(g['rows']) == 5 and g['more'] is None, f'{tag}: «Ver 2 más» no abre las cinco')
        # Un aviso cierra el panel y el perfil y abre su publicación.
        page.evaluate("window.__opened=[];window.aeOpenPickDetail=id=>window.__opened.push(id);0")
        page.locator('.cam-av-reaction').last.click(); page.wait_for_timeout(500)
        gone = page.evaluate("[document.getElementById('aeNotificationsDialog').open,document.getElementById('aeProfileDialog').open,window.__opened]")
        check(gone == [False, False, ['c1000001']], f'{tag}: el aviso no lleva a su Pick {gone}')
        check(not page.errors, f'{tag}: errores {page.errors[:2]}')
    with fp.full_page(fake_js=model('vacio'), dark=dark, width=width, height=height) as page:
        s = open_panel(page); layout(s, tag + ' vacío'); shot(page, tag + '-vacio')
        check(len(s['empty']) == 2, f'{tag}: sin avisos, faltan las dos frases {s["empty"]}')
        bad = page.evaluate(CLIPPED, '#aeNotificationsDialog'); check(not bad, f'{tag} vacío: textos cortados {bad}')
    if width == 390:
        # Un aviso de un Take abre su conversación. La tabla de Takes no se puede leer desde la página:
        # sale de la lista pública. Si ya no está, el panel vuelve a abrirse y lo dice.
        with fp.full_page(fake_js=model('lleno') + TAKES, dark=dark, width=width, height=height) as page:
            open_panel(page); page.evaluate("[...document.querySelectorAll('.cam-av-reply')].find(b=>b.textContent.includes('tribuna_azteca')).click()"); page.wait_for_timeout(900)
            seen = page.evaluate("[document.getElementById('aeTakeDiscussion')?.open,document.getElementById('aeDiscussionAuthor')?.textContent,document.getElementById('aeNotificationsDialog').open]")
            check(seen == [True, '@ana_futbolera', False], f'{tag}: el aviso del Take no abre su conversación {seen}')
            check(not page.errors, f'{tag} Take: errores {page.errors[:2]}')
        with fp.full_page(fake_js=model('lleno') + TAKES + 'window.__fake.rpc.ae_public_take_feed=()=>({data:[],error:null});', dark=dark, width=width, height=height) as page:
            open_panel(page); page.evaluate("[...document.querySelectorAll('.cam-av-reply')].find(b=>b.textContent.includes('tribuna_azteca')).click()"); page.wait_for_timeout(900)
            seen = page.evaluate("[document.getElementById('aeNotificationsDialog').open,document.getElementById('aeNotificationsStatus').textContent]")
            check(seen == [True, 'Este Take ya no está disponible.'], f'{tag}: un Take que ya no está no se avisa {seen}')
    if width == 390:
        with fp.full_page(fake_js=model('sin-textos'), dark=dark, width=width, height=height) as page:
            s = open_panel(page); layout(s, tag + ' sin textos')
            check(all(r['text'] == 'Te respondió.' for g in s['groups'] for r in g['rows']), f'{tag}: sin textos, el aviso no sale')
            check(not page.errors, f'{tag} sin textos: errores {page.errors[:2]}')

HITS = """window.__fake.rpc.cam_my_hits=()=>({data:[1,2,3].map(i=>({kind:'quiniela',key:'q'+i,sport:'nfl',round:17-i,hits:11,resolved:16,total:16,points:22,
 at:new Date(Date.now()-i*2*864e5).toISOString(),fresh:false})),error:null});"""
SPOTS = """() => { const mid = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + Math.min(r.height / 2, innerHeight / 2)]; };
  const p = document.getElementById('aeNotificationsDialog').getBoundingClientRect();
  return {'título': mid('#aeNotificationsTitle'), boletos: mid(".cam-av-ticket"), banda: mid('.is-replies .cam-av-band'), fondo: p.y > 20 ? [innerWidth / 2, p.y / 2] : [p.x / 2, innerHeight / 2],
    izquierda: mid('[data-side=replies]'), derecha: mid('[data-side=reactions]')}; }"""
WHERE = "[scrollY,document.querySelector('[data-side=replies]').scrollTop,document.querySelector('[data-side=reactions]').scrollTop,document.querySelector('.cam-av-tickets')?.scrollLeft||0]"

def still(width, mode='normal'):
    """La página de detrás se queda quieta con el panel abierto y vuelve a moverse al cerrarlo."""
    phone, tag = width < 761, f'{width} quieto{"" if mode == "normal" else " " + mode}'
    print(tag)
    with fp.full_page(fake_js=model(mode) + HITS, dark=True, width=width, height=780 if phone else 700, touch=phone) as page:
        cdp = page.context.new_cdp_session(page)
        def drag(x, y, dx, dy):
            if not phone:
                page.mouse.move(x, y); page.mouse.wheel(-dx, -dy); page.wait_for_timeout(350); return
            touch = lambda kind, *at: cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': at[0], 'y': at[1]}] if at else []})
            touch('touchStart', x, y)
            for i in range(1, 13): touch('touchMove', x + dx * i / 12, y + dy * i / 12); page.wait_for_timeout(16)
            page.wait_for_timeout(120); touch('touchEnd'); page.wait_for_timeout(450)
        # Abrir el perfil deja la página arriba: se baja con el panel ya abierto.
        open_panel(page); spots = page.evaluate(SPOTS)
        page.evaluate("scrollTo({top:100,behavior:'instant'})"); page.wait_for_timeout(200); start = page.evaluate('scrollY')
        check(start == 100, f'{tag}: la página de prueba no tiene desplazamiento')
        for name, (x, y) in spots.items():
            page.evaluate("document.querySelectorAll('.cam-av-scroll').forEach(n=>n.scrollTop=0)")
            before = page.evaluate(WHERE); drag(x, y, 0, -200); after = page.evaluate(WHERE)
            check(after[0] == before[0] == start, f'{tag}: arrastrar en {name} mueve la página de detrás {before[0]} → {after[0]}')
            if mode == 'normal' and name in ('izquierda', 'derecha'):
                at = 1 if name == 'izquierda' else 2
                check(after[at] > 50 and after[3 - at] == before[3 - at], f'{tag}: la columna {name} no se desplaza sola {before} → {after}')
        if mode == 'normal':
            for name in ('izquierda', 'derecha'):
                page.evaluate("document.querySelectorAll('.cam-av-scroll').forEach(n=>n.scrollTop=99999)"); drag(*spots[name], 0, -200)
                check(page.evaluate('scrollY') == start, f'{tag}: al llegar al final de la columna {name}, se mueve la página de detrás')
        if phone:
            drag(*spots['boletos'], -200, 0); check(page.evaluate(WHERE)[3] > 50, f'{tag}: los boletos no pasan de lado')
        shot(page, tag.replace(' ', '-'))
        page.evaluate("document.getElementById('aeNotificationsClose').click();window.closeAeProfile?.()"); page.wait_for_timeout(500)
        check(page.evaluate('scrollY') == start, f'{tag}: al cerrar, la página no está donde estaba')
        page.evaluate('scrollBy({top:80,behavior:"instant"})'); check(page.evaluate('scrollY') == start + 80, f'{tag}: al cerrar, la página ya no se desplaza')
        check(not page.errors, f'{tag}: errores {page.errors[:2]}')

for w in (320, 390, 1366):
    for d in (True, False):
        run(w, d)
if not ONLY:
    for w in (320, 390, 1366): still(w)
    still(390, 'vacio')
print('FALLAS:' if failures else 'PASA: notificaciones en dos columnas.')
for f in failures: print(' -', f)
sys.exit(1 if failures else 0)
