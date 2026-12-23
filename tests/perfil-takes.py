"""Perfil › Takes (23 dic 2026): el estante, un Take a la vez y el papel.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red), a 320, 390 y
1366 px, de día y de noche:

  · propio: barra de papel, hueco del próximo Take, un libro por Take y sin repetidos;
  · dorado = se cumplió, rojo y tumbado = no; las etiquetas filtran y el orden cambia los libros;
  · el Take que se lee: estado, marcador, explicación, votos, respuestas; las flechas no se mueven;
  · Unpopular Take: se marca y se quita en su boleto, con la cinta en el libro;
  · con pocos votos, «Compartir y pedir votos»; con ninguno publicado, el estante por estrenar;
  · ajeno: se vota ahí mismo (no lo sellado), sin barra, hueco ni herramientas;
  · oculto por moderación, 44 Takes y sin conexión (Reintentar);
  · nada cortado, nada por debajo de 13 px, botones de 44 px, sin errores.

Uso: python3 -B tests/perfil-takes.py [--shots DIR] [--only 390-noche]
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
OTHER = 'a0000000-0000-4000-8000-000000000002'

MODEL = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {}; F.applyUpdates = true;
const ME = %(me)s, OTHER = %(other)s, MODE = %(mode)s, VIEWER = %(viewer)s;
const ok = data => ({data: JSON.parse(JSON.stringify(data)), error: null}), at = d => new Date(Date.now() - d * 864e5).toISOString();
const NAME = MODE === 'dos' || MODE === 'cero' ? 'eduardcarrera00' : 'buffalo_mafia';
F.user = {id: VIEWER, is_anonymous: false, email: 'e@ejemplo.com', created_at: '2026-10-12T15:00:00Z', user_metadata: {username: VIEWER === ME ? NAME : 'marco'}};
if (!VIEWER) F.user = null;
F.tables.editors = [];
const tk = (n, sport, title, body, days, up, down, replies, seal) => ({id: 'c' + String(n).padStart(7, '0') + '-0000-4000-8000-000000000000', sport, title, body, created_at: at(days), hidden: false, upvotes: up, downvotes: down, _r: replies, _v: seal || null});
const soon = new Date(Date.now() + 5 * 864e5), M = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const SETS = {
  cero: [],
  dos: [
    tk(1, 'football', 'Suárez está más cerca de Cristiano que Cristiano de Messi', 'Solemos meter a Cristiano y a Messi en el mismo saco, pero en el campo se parecen poco. Cristiano es un depredador del área: vive del desmarque, del remate y del gol. Eso mismo es lo que aporta Luis Suárez, un nueve que juega para definir, que pelea cada balón y que mide su partido en goles. Messi es otra cosa. Él no solo termina las jugadas: las inventa, conduce, asiste y hace jugar al equipo entero. Por eso, en lo futbolístico, Suárez está mucho más cerca de Cristiano que Cristiano de Messi', 21, 0, 0, 3),
    tk(2, 'football', 'Lamine Yamal Balón de Oro 2026', 'Hay futbolistas que se ven por pasión, y otros, como Lamine, por el privilegio de contemplar su arte. Su magia no vive de una noche: florece cada fin de semana, hasta convertir lo extraordinario en costumbre, Merecido balón de oro\n- Los madridistas llorarán, porque no todos los ojos saben reconocer la belleza del fútbol.', 65, 0, 1, 1)],
  seis: [
    tk(11, 'nfl', 'Buffalo ganará en Miami el ' + soon.getDate() + ' de ' + M[soon.getMonth()], 'Miami concede demasiado por fuera y Buffalo sabe atacar justo ahí. Si el partido se rompe pronto, no hay vuelta.', 1, 2, 9, 2),
    tk(12, 'nfl', 'Dallas ganará su división en la temporada 2027 y caerá en su debut de playoffs', 'La parte que más me cuesta comprar de Dallas es cómo se reparte la responsabilidad cuando el partido obliga a improvisar. Con Dak Prescott, una cosa es elegir el emparejamiento que quieres atacar durante la semana y otra encontrar una segunda respuesta cuando te quitan la primera lectura.\n\nHay un antecedente que explica el miedo. Dallas ganó la NFC Este en 2023 y Green Bay lo eliminó 48-32 en casa. Si la defensa vuelve a conceder demasiado pronto, el ataque tendrá que enseñar todas sus cartas desde el segundo cuarto.', 2, 3, 7, 3),
    tk(13, 'nfl', 'Buffalo ganará en New England el 6 de diciembre', 'Buffalo ganará su visita a New England el 6 de diciembre, contando una eventual prórroga. No necesito una paliza para defender la tesis: basta con que los Bills terminen por delante.', 20, 10, 2, 2, {outcome: 'miss', score: 'Patriots 26–24 Bills'}),
    tk(14, 'football', 'Hull marcará en Bournemouth el 5 de diciembre', 'Me inclino por un gol de Hull en su visita del sábado a Bournemouth. Es una postura arriesgada porque exige romper una secuencia defensiva favorable al local, sin necesitar que el visitante gane.', 21, 2, 7, 2, {outcome: 'hit', score: 'Bournemouth 0–2 Hull'}),
    tk(15, 'nfl', 'Buffalo ganará la AFC esta temporada', 'Este año veo a Buffalo ganando la AFC. La victoria en Minnesota me refuerza: puede sacar partidos sin necesitar un festival de puntos.', 42, 11, 2, 5),
    tk(16, 'nfl', 'Josh Allen será el MVP de la temporada regular 2026', 'Me mojo: Allen se llevará el MVP de esta temporada regular. Para mí, su candidatura crecerá si Buffalo sigue ganando y él sabe alternar las jugadas grandes con decisiones sencillas.', 44, 5, 8, 3),
    tk(17, 'football', 'Guardiola cambió más el fútbol que Cruyff', 'Uno puso la idea; el otro la llevó a todos los campos.', 50, 0, 0, 0)]
};
SETS.muchos = Array.from({length: 44}, (_, i) => Object.assign({}, SETS.seis[i %% 7], {id: 'd' + String(i).padStart(7, '0') + '-0000-4000-8000-000000000000', created_at: at(i + 1)}));
SETS.uno = SETS.seis.slice(1, 2);
SETS.oculto = [SETS.seis[4], Object.assign({}, SETS.seis[5], {hidden: true})];
const TAKES = SETS[MODE] || SETS.seis;
const strip = t => { const {_r, _v, ...rest} = t; return rest; };
let unpopular = MODE === 'seis' ? TAKES[5].id : null;
const my = new Map();
F.rpc.ae_my_free_takes = () => MODE === 'caido' ? {data: null, error: {message: 'caído'}} : ok(TAKES.map(strip));
F.rpc.ae_public_take_profile = () => MODE === 'caido' ? {data: null, error: {message: 'caído'}} : ok(TAKES.filter(t => !t.hidden).map(t => ({...strip(t), author_id: ME, author: NAME, my_vote: my.get(t.id) || null})));
F.rpc.ae_public_take_feed = () => ok(TAKES.filter(t => !t.hidden).map(t => ({...strip(t), author_id: ME, author: NAME, competition: t.sport === 'nfl' ? 'NFL' : 'Fútbol', my_vote: null})));
F.rpc.ae_public_take_verdicts = () => ok(TAKES.filter(t => t._v).map(t => ({take_id: t.id, ...t._v, decided_at: at(3), yes_votes: 0, no_votes: 0, my_verdict: null})));
F.rpc.ae_my_profile_unpopular_take = () => ok(unpopular);
F.rpc.ae_set_my_profile_unpopular_take = ({p_take_id}) => { unpopular = p_take_id; return ok(p_take_id); };
F.rpc.ae_vote_free_take = ({p_take_id, p_value}) => { const t = TAKES.find(x => x.id === p_take_id), was = my.get(t.id) || 0; if (was) t[was === 1 ? 'upvotes' : 'downvotes']--; if (was === p_value) my.delete(t.id); else { my.set(t.id, p_value); t[p_value === 1 ? 'upvotes' : 'downvotes']++; } return ok(my.get(t.id) || null); };
F.rpc.ae_public_take_reply_counts = ({p_take_ids}) => ok(TAKES.filter(t => p_take_ids.includes(t.id) && t._r).map(t => ({take_id: t.id, reply_count: t._r})));
F.tables.ae_public_take_replies = TAKES.flatMap(t => Array.from({length: t._r}, (_, i) => ({id: t.id.slice(0, 8) + '-1111-4000-8000-00000000000' + i, take_id: t.id, parent_id: null})));
F.tables.ae_take_replies = F.tables.ae_public_take_replies;
F.rpc.ae_user_champion_picks = () => ok([]); F.rpc.ae_take_prestige = () => ok([]);
F.rpc.cam_league_identities = ({p_users}) => ok(Object.fromEntries(p_users.map(id => [id, {ranks: [{competition: 'nfl', rank_level: 6}], awards: []}])));
F.rpc.cam_league_profile = () => ok({ranks: [{competition: 'nfl', rank: 6}, {competition: 'football', rank: 0}, {competition: 'picks', rank: 0}], awards: [], history: []});
F.rpc.cam_profile_overview = ({p_user}) => ok({user_id: p_user, username: NAME, joined_month: '2026-10', takes: {count: TAKES.length, up: 1, down: 0, top: null}, picks: {count: 1, won: 0, lost: 0, top: null}, quiniela: {nfl: {position: 1, of: 20, points: 168, hits: 84, resolved: 122}, football: null, parties: []}});
F.rpc.cam_profile_party = () => ok({own: true, parties: [], quiniela: {}, recent: []});
F.rpc.cam_username_status = () => ok({username: NAME, can_change: true}); F.rpc.cam_party_mine = () => ok([]);
const T = (id, name, logo) => ({id, name, short_name: name, abbreviation: name.slice(0, 3).toUpperCase(), logo});
F.tables.cam_football_teams = [T(1, 'Bournemouth', ''), T(2, 'Hull City', ''), T(3, 'Barcelona', '')];
})();
"""
def model(mode, viewer=ME): return MODEL % {'me': json.dumps(ME), 'other': json.dumps(OTHER), 'mode': json.dumps(mode), 'viewer': json.dumps(viewer)}

STATE = r"""() => {
  const root = document.getElementById('aeProfileTakes'), text = n => n ? n.textContent.replace(/\s+/g, ' ').trim() : null;
  const vis = n => Boolean(n && n.getClientRects().length), all = s => [...root.querySelectorAll(s)].filter(vis), one = s => text(root.querySelector(s)), box = n => n.getBoundingClientRect();
  const nodes = all('*');
  return {title: one('.cam-rg-title'), sum: one('.cam-tp-sum'), write: vis(root.querySelector('.cam-tp-write')), slot: one('.cam-tp-slot'), gaps: all('.cam-tp-gap').length,
    books: all('.cam-tkv-book').map(b => text(b) + '|' + [...b.classList].filter(c => /^is-(hit|miss|play|wait|debate|hidden)$/.test(c)).join().slice(3)), on: text(root.querySelector('.cam-tkv-book[aria-pressed="true"]')),
    onIn: (() => { const b = root.querySelector('.cam-tkv-book[aria-pressed="true"]'), t = root.querySelector('.cam-tkv-shelf-track'); return !b || (box(b).left >= box(t).left - 1 && box(b).right <= box(t).right + 1); })(),
    keys: all('.cam-tkv-key').map(text), order: vis(root.querySelector('.cam-tp-order')), band: [one('.cam-rg-band-name'), one('.cam-gr-band-note')], take: one('.cam-tp-take'), result: one('.cam-tp-result'), why: one('.cam-tp-why'),
    choices: all('.cam-tp-choice').map(b => text(b) + ':' + b.getAttribute('aria-pressed')), meter: root.querySelector('.cam-tp-meter')?.getAttribute('aria-label') || null, votes: one('.cam-tp-votes'), talk: one('.cam-tp-talk'),
    go: one('.cam-rg-go'), tools: all('.cam-tp-tools button').map(text), ribbon: text(root.querySelector('.cam-tp-ribbon')?.closest('.cam-tkv-book')), arrows: all('.cam-tp-arrow').map(b => [Math.round(box(b).top), b.disabled]), focus: document.activeElement?.dataset?.f || null, all: text(root),
    small: nodes.filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && parseFloat(getComputedStyle(n).fontSize) < 13).map(text),
    touch: nodes.filter(n => n.matches('button,select') && !n.closest('.cam-tp-take') && box(n).height < 43.5).map(n => text(n) + ' ' + box(n).height),
    out: nodes.filter(n => !n.closest('.cam-tkv-shelf-track') && (box(n).right > innerWidth + 1 || box(n).left < -1)).map(n => n.className), wide: document.getElementById('aeProfileDialog').scrollWidth - document.getElementById('aeProfileDialog').clientWidth,
    calls: window.__fake.calls.filter(c => c.rpc).map(c => c.rpc)};
}"""

failures = []
def check(ok, label):
    if not ok:
        failures.append(label); print('  FALLA:', label)
def open_tab(page, own=True):
    page.wait_for_timeout(200)
    page.evaluate("openAeProfile('takes')" if own else f"openAePublicProfile('{ME}',false,'takes')")
    page.wait_for_selector('#aeProfileTakes :is(.cam-tp,.cam-rg-empty)', timeout=8000); page.wait_for_timeout(900)
    return page.evaluate(STATE)
def common(page, s, t):
    check(not s['small'], f'{t}: letra menor de 13 px {s["small"][:3]}')
    check(not s['touch'], f'{t}: botones de menos de 44 px {s["touch"][:4]}')
    check(not s['out'] and s['wide'] <= 0, f'{t}: algo se sale de la pantalla {s["out"][:4]} {s["wide"]}')
    bad = [x for x in page.evaluate(CLIPPED, '#aeProfileTakes') if not x.startswith('cam-tkv-shelf-track ')]   # el estante se desliza
    check(not bad, f'{t}: textos cortados {bad}')
    check(not page.errors, f'{t}: errores {page.errors[:2]}')
def tall(page, name, width, height):
    if not SHOTS: return
    h = page.evaluate("document.getElementById('aeProfileDialog').scrollHeight")
    page.set_viewport_size({'width': width, 'height': min(4200, h + 40)}); page.wait_for_timeout(400); page.screenshot(path=str(SHOTS / (name + '.png')))
    page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(200)
def press(page, selector, wait=350):
    page.evaluate("s => { const n = document.querySelector('#aeProfileTakes ' + s); n.focus({preventScroll: true}); n.click(); }", selector); page.wait_for_timeout(wait)
    return page.evaluate(STATE)

def run(width, dark):
    tag = f'{width}-{"noche" if dark else "dia"}'
    if ONLY and ONLY != tag: return
    print(tag)
    height = 844 if width < 761 else 900
    kw = dict(dark=dark, width=width, height=height)

    with fp.full_page(fake_js=model('dos'), **kw) as page:
        s = open_tab(page); t = tag + ' dos Takes'; common(page, s, t); tall(page, tag + '-dos', width, height)
        check(s['title'] == 'Tus Takes' and s['write'] and s['slot'] == 'Tu próximo Take' and s['sum'] == '2 Takes · 1 voto · 4 respuestas', f'{t}: cabecera {s["title"]} {s["slot"]} {s["sum"]}')
        check(s['books'] == ['Suárez|debate', 'Lamine Yamal|debate'] and s['gaps'] == 3 and not s['keys'] and not s['order'], f'{t}: libros {s["books"]} {s["keys"]}')
        check(s['band'][0].startswith('Fútbol · ') and s['band'][1] == 'Para debatir' and s['take'].startswith('Suárez está') and s['votes'] == 'Aún sin votos' and s['talk'] == '3 respuestas ›' and s['go'] == 'Compartir y pedir votos', f'{t}: boleto {s["band"]} {s["votes"]} {s["go"]}')
        s = press(page, '[data-f=next]')
        check(s['take'] == 'Lamine Yamal Balón de Oro 2026' and s['on'] == 'Lamine Yamal' and s['focus'] == 'back' and [a[1] for a in s['arrows']] == [False, True], f'{t}: flecha {s["take"]} {s["on"]} {s["focus"]}')
        check(page.locator('#aeProfilePublish').is_hidden() and s['calls'].count('ae_my_free_takes') == 1 and s['calls'].count('ae_public_take_verdicts') <= 2, f'{t}: llamadas {s["calls"]}')

    with fp.full_page(fake_js=model('seis'), **kw) as page:
        s = open_tab(page); t = tag + ' siete Takes'; common(page, s, t); tall(page, tag + '-propio', width, height)
        check([b.split('|')[1] for b in s['books']] == ['play', 'play', 'miss', 'hit', 'play', 'play', 'debate'] and s['ribbon'] == 'Josh Allen', f'{t}: libros {s["books"]} cinta {s["ribbon"]}')
        check(s['keys'] == ['1 se cumplió', '1 no', '4 en juego', '1 debate'] and s['order'], f'{t}: etiquetas {s["keys"]}')
        check(s['band'][1].startswith('Se decide el ') and not s['choices'] and s['go'] is None and s['tools'] == ['Cambiar comunidad', 'Marcar Unpopular Take'], f'{t}: propio {s["band"]} {s["tools"]}')
        top = s['arrows'][0][0]
        seen = [s['take']]
        for _ in range(6):
            s = press(page, '[data-f=next]', 250); seen.append(s['take'])
            check(s['arrows'][0][0] == top, f'{t}: las flechas se mueven {top} {s["arrows"]}')
            if s['take'].startswith('Hull'): check(s['band'][1] == '✓ Se cumplió' and s['result'] == 'Terminó Bournemouth 0–2 Hull', f'{t}: cumplido {s["band"]} {s["result"]}')
            if s['take'].startswith('Buffalo ganará en New'): check(s['band'][1] == '✕ No se cumplió' and '83 % a favor, 10 votos' in s['meter'], f'{t}: fallado {s["band"]} {s["meter"]}'); common(page, s, t + ' fallado')
        page.wait_for_timeout(500); s = page.evaluate(STATE)
        check(len(set(seen)) == 7 and s['onIn'], f'{t}: con las flechas se leen {len(set(seen))} de 7; libro a la vista {s["onIn"]}')
        s = press(page, '.cam-tkv-key.is-play'); check(len(s['books']) == 4 and s['slot'] is None and s['focus'] == 'key-play', f'{t}: filtrar {s["books"]} {s["focus"]}')
        s = press(page, '.cam-tkv-key.is-play'); check(len(s['books']) == 7, f'{t}: quitar el filtro {len(s["books"])}')
        page.select_option('#aeProfileTakes .cam-tp-order', 'top'); page.wait_for_timeout(250); s = page.evaluate(STATE)
        check(s['take'] == 'Buffalo ganará la AFC esta temporada', f'{t}: más apoyados {s["take"]}')
        page.select_option('#aeProfileTakes .cam-tp-order', 'debate'); page.wait_for_timeout(250); s = page.evaluate(STATE)
        check(s['take'].startswith('Buffalo ganará en Miami'), f'{t}: más cuestionados {s["take"]}')
        s = press(page, '[data-f=mark]', 500); check(s['tools'][1] == '✓ Tu Unpopular Take' and s['ribbon'] == 'Buffalo' and s['focus'] == 'mark', f'{t}: marcar {s["tools"]} {s["ribbon"]}')
        s = press(page, '[data-f=mark]', 500); check(s['ribbon'] is None and s['tools'][1] == 'Marcar Unpopular Take', f'{t}: desmarcar {s["tools"]}')
        page.evaluate("window.aeTakeCategoryEdit = {open: x => { window.__moved = x; }}"); press(page, '[data-f=move]'); check(page.evaluate("window.__moved && window.__moved.sport") == 'nfl', f'{t}: cambiar comunidad')
        page.evaluate("window.aeOpenTakeComposer = () => { window.__wrote = true; }"); press(page, '.cam-tp-write')
        check(page.evaluate("window.__wrote === true && !document.getElementById('aeProfileDialog').open"), f'{t}: la barra no abre el editor')

    with fp.full_page(fake_js=model('seis', OTHER), **kw) as page:
        s = open_tab(page, False); t = tag + ' ajeno'; common(page, s, t); tall(page, tag + '-ajeno', width, height)
        check(s['title'] == 'Sus Takes' and not s['write'] and s['slot'] is None and not s['tools'] and s['ribbon'] is None, f'{t}: cabecera {s["title"]} {s["tools"]}')
        check(s['choices'] == ['No va a pasar:false', 'Va a pasar:false'] and s['votes'] == '11 votos', f'{t}: votar {s["choices"]} {s["votes"]}')
        s = press(page, '[data-f=vote1]', 700); check(s['choices'] == ['No va a pasar:false', 'Va a pasar:true'] and '25 % a favor, 3 votos' in s['meter'] and s['votes'] == '12 votos' and s['focus'] == 'vote1', f'{t}: voto {s["choices"]} {s["meter"]} {s["focus"]}')
        s = press(page, '[data-f=vote1]', 700); check(s['choices'][1] == 'Va a pasar:false' and s['votes'] == '11 votos', f'{t}: retirar el voto {s["choices"]} {s["votes"]}')
        page.evaluate("window.__fake.rpc.ae_vote_free_take = () => ({data: null, error: {message: 'Este Take ya está sellado'}})"); s = press(page, '[data-f=vote-1]', 500)
        check('Este Take ya está sellado' in s['all'], f'{t}: no avisa del error al votar')
        s = press(page, '.cam-tkv-book.is-hit'); check(not s['choices'] and s['meter'], f'{t}: un Take sellado no se vota {s["choices"]}')
        s = press(page, '.cam-tkv-book.is-debate'); check([c.split(':')[0] for c in s['choices']] == ['En contra', 'A favor'] and s['talk'] == 'Responder ›' and s['votes'] == 'Aún sin votos', f'{t}: debate {s["choices"]} {s["talk"]}')
        press(page, '.cam-tp-take button'); check(page.locator('#aeTakeDiscussion[open]').count() == 1, f'{t}: el título no abre la conversación')

    if width != 1366:
        with fp.full_page(fake_js=model('cero'), **kw) as page:
            s = open_tab(page); t = tag + ' sin Takes'; common(page, s, t); tall(page, tag + '-cero', width, height)
            check(s['write'] and s['slot'] == 'Tu primer Take' and not s['books'] and 'Tu estante está por estrenar' in s['all'], f'{t}: {s["all"]}')
    if width == 390:
        with fp.full_page(fake_js=model('cero', OTHER), **kw) as page:
            s = open_tab(page, False); check(s['all'] == 'Todavía no hay Takes públicos en este perfil.', f'{tag} ajeno sin Takes: {s["all"]}')
        with fp.full_page(fake_js=model('oculto'), **kw) as page:
            open_tab(page); s = press(page, '.cam-tkv-book.is-hidden'); t = tag + ' oculto'; common(page, s, t)
            check(s['band'][1] == 'Oculto' and 'Lo ocultó la moderación' in s['all'] and s['talk'] is None and s['tools'] == ['Cambiar comunidad'] and page.locator('#aeProfileTakes .cam-tp-take button').count() == 0, f'{t}: {s["band"]} {s["tools"]}')
        with fp.full_page(fake_js=model('muchos'), **kw) as page:
            s = open_tab(page); t = tag + ' 44 Takes'; common(page, s, t); check(len(s['books']) == 44 and s['gaps'] == 0 and s['calls'].count('ae_public_take_reply_counts') <= 3, f'{t}: {len(s["books"])} libros, {s["calls"].count("ae_public_take_reply_counts")} tandas')
            for _ in range(20): s = press(page, '[data-f=next]', 40)
            page.wait_for_timeout(700); check(page.evaluate(STATE)['onIn'], f'{t}: el libro elegido no queda a la vista')
        with fp.full_page(fake_js=model('caido'), **kw) as page:
            s = open_tab(page); t = tag + ' sin conexión'; check('No se pudieron cargar tus Takes.' in s['all'] and 'Reintentar' in s['all'] and not s['slot'], f'{t}: {s["all"]}')
            page.evaluate("window.__fake.rpc.ae_my_free_takes = () => ({data: [], error: null})"); s = press(page, '[data-f=retry]', 900); check('Tu estante está por estrenar' in s['all'], f'{t}: reintentar {s["all"]}'); check(not page.errors, f'{t}: errores {page.errors[:2]}')

for w in (320, 390, 1366):
    for d in (True, False):
        run(w, d)
print('FALLAS:' if failures else 'PASA: perfil › Takes.')
for f in failures: print(' -', f)
sys.exit(1 if failures else 0)
