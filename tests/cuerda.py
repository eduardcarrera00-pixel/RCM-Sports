"""«Jala la cuerda» en NFL y Fútbol › Takes (23 dic 2026, pedido de Eduard).

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red):
  · Entran solo Takes que aún se pueden cumplir: fuera los sellados, los de fecha pasada y los que recuerdan.
  · Populares, Impopulares y Debatidos en su orden; al último le sigue el primero.
  · Delante, los Takes que más se movieron el día anterior; si ese dato no llega, el orden de siempre.
  · «No opino, ver el siguiente» pasa de Take sin votar ni escribir.
  · Lo que explica quien lo escribió sale en corto, con su escudo, y al tocarlo se abre el Take entero.
  · Votar mueve la cuerda y te pone de dorado al frente; repetir lo retira; si falla, todo vuelve atrás.
  · El Take que acabas de votar no se va de la pestaña aunque deje de ser popular.
  · Decir por qué: se publica con ae_post_take_reply, no se pierde lo escrito y luego sale tu razón.
  · Sin cuenta: pide entrar y el voto se guarda al volver, sin retirarlo si ya estaba.
  · Teléfono a 320, 360 y 390 px, noche y día; escritorio en la columna derecha.

Uso: python3 -B tests/cuerda.py
"""
import importlib.util, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)

DATA = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1');
  sessionStorage.setItem('cam_swipe_hint_session_v1', JSON.stringify({n: 9, at: Date.now()})); localStorage.setItem('cam_swipe_hint_v1', JSON.stringify({count: 9, day: 'x'})); } catch (e) {}
(() => {
  const F = window.__fake; F.tables = F.tables || {}; F.rpc = F.rpc || {};
  const me = 'b0000000-0000-4000-8000-000000000001', user = {id: me, email: 'x@example.com', user_metadata: {username: 'lector'}};
  if (!F.guest) F.user = user;
  F.signIn = () => { F.user = user; };
  const uuid = (n, k) => String(n).padStart(8, '0') + '-' + k + '-4000-8000-000000000000', days = n => new Date(Date.now() - n * 864e5).toISOString();
  const SIGN = '\n\nEditorial CAM SPORTS.';
  const rows = [
    // n, título, a favor, en contra, respuestas, días, extra
    [1, 'Un equipo que nadie espera ganará su división', 11, 1, 3, 2],
    [2, 'Buffalo ganará la AFC esta temporada', 11, 2, 5, 42],
    [3, 'El suplente ganará el partido decisivo', 1, 0, 0, 1],
    [4, 'Nadie pasará de treinta puntos en enero', 2, 9, 2, 3],
    [5, 'El novato será titular desde la primera jornada', 3, 7, 0, 4],
    [6, 'Un ala cerrada liderará la liga en recepciones', 0, 0, 1, 1],
    [7, 'El Take que escribí yo se cumplirá', 6, 1, 0, 1, {author_id: me}],
    [8, 'Detroit superará los cuarenta puntos dos veces', 30, 8, 0, 1],
    // No entran:
    [20, 'El último elegido del draft llevaría a San Francisco al Super Bowl', 40, 1, 9, 2, {body: 'Hoy conocemos el desenlace.' + SIGN}],
    [21, 'Chicago ganará el partido del domingo', 40, 1, 9, 2, {sealed: 1}],
    [22, 'Los 49ers remontan en el último cuarto', 40, 1, 9, 40],
    [23, 'Pittsburgh ganará a Houston', 40, 1, 9, 6, {body: 'Se juega el ' + new Date(Date.now() - 4 * 864e5).toLocaleDateString('es', {day: 'numeric', month: 'long'}) + '.'}]
  ];
  const takes = [];
  for (const [sport, competition, base] of [['nfl', 'nfl', 0], ['football', 'premier', 100]]) for (const [n, title, up, down, replies, age, extra] of rows)
    takes.push({id: uuid(base + n, 1111), author_id: uuid(base + n, 2222), author: 'aficionado_' + n, sport, competition, title, body: n % 2 ? 'Lo veo así de claro porque llegan sanos. Mi duda es si aguantan hasta enero con tan poco descanso entre partidos. Se decide al final.'
        : ['Tesis larga del Take.', 'El dato con su fuente.', 'Una frase de paso. Si el rival adelanta la línea, queda libre el espacio de atrás para correr. Y nada más.', 'Es verdad que es pronto. Una lesión puede cambiar por completo el plan de la temporada.', 'Se mira al final.'].join('\n\n') + SIGN,
      upvotes: up, downvotes: down, created_at: days(age), my_vote: null, replies, ...extra});
  F.takes = takes;
  const find = id => takes.find(t => t.id === id), said = {};
  F.rpc.ae_public_take_feed = ({p_sport}) => F.failFeed ? {data: null, error: {message: 'sin red'}} : {data: takes.filter(t => p_sport === 'all' || t.sport === p_sport).map(({replies, sealed, ...t}) => ({...t, my_vote: F.user ? t.my_vote : null}))};
  F.rpc.ae_public_take_verdicts = () => ({data: takes.filter(t => t.sealed).map(t => ({take_id: t.id, outcome: 'hit'}))});
  F.rpc.ae_public_take_reply_counts = ({p_take_ids}) => ({data: p_take_ids.map(x => ({take_id: x, reply_count: find(x).replies + (said[x]?.length || 0)}))});
  F.rpc.ae_take_comment_thread = ({p_take_id}) => ({data: [
    {id: 'c1', parent_id: null, author_id: uuid(900, 2222), author: 'rival', body: 'A mí no me convence: les falta defensa.', created_at: days(1)},
    {id: 'c2', parent_id: null, author_id: uuid(901, 2222), author: 'amigo', body: 'Yo también lo veo.', created_at: days(0.5)}, ...(said[p_take_id] || [])]});
  F.rpc.ae_take_comment_sides = () => ({data: [{user_id: uuid(900, 2222), value: -1}, {user_id: uuid(901, 2222), value: 1}]});
  F.rpc.ae_vote_free_take = ({p_take_id, p_value}) => { if (F.failVote) return {data: null, error: {message: 'sin red'}};
    const t = find(p_take_id), next = t.my_vote === p_value ? 0 : p_value; if (t.my_vote === 1) t.upvotes--; if (t.my_vote === -1) t.downvotes--; t.my_vote = next || null; if (next > 0) t.upvotes++; if (next < 0) t.downvotes++; return {data: next}; };
  F.rpc.ae_post_take_reply = ({p_take_id, p_body}) => { if (F.failPost) return {data: null, error: {message: 'sin red'}}; (said[p_take_id] ||= []).push({id: 'm', parent_id: null, author_id: me, author: 'lector', body: p_body, created_at: new Date().toISOString()}); return {data: 'm'}; };
  F.rpc.ae_sport_take_historic = () => ({data: []});
})();
"""

BOX = '#camLaCuerda '
READ = """() => {
  const vis = n => !!n && n.getClientRects().length > 0, q = s => document.querySelector('#camLaCuerda ' + s), text = n => vis(n) ? n.textContent.replace(/\\s+/g, ' ').trim() : '';
  const s = camCuerda._state, at = m => new DOMMatrix(getComputedStyle(m).transform).m41, W = 390;
  const men = side => [...document.querySelectorAll('#camLaCuerda .cam-cu-man.is-' + side)].map(at).filter(x => x > -54 && x < W).length;
  return {tab: text(q('[aria-pressed=true].cam-cu-tab')), title: text(q('.cam-cu-open')), by: text(q('.cam-cu-by')), pct: [text(q('.cam-cu-pct.is-no')), text(q('.cam-cu-pct.is-yes'))],
    men: [men('no'), men('yes')], you: [...document.querySelectorAll('#camLaCuerda .cam-cu-man.is-you')].map(m => m.classList.contains('is-yes') ? 'yes' : 'no'), knot: Math.round(at(q('.cam-cu-knot')) + 14),
    votes: [...document.querySelectorAll('#camLaCuerda .cam-cu-choice')].map(b => text(b.lastChild) + (b.getAttribute('aria-pressed') === 'true' ? '*' : '') + (b.disabled ? '!' : '')),
    voice: text(q('.cam-cu-words')), who: text(q('.cam-cu-who strong')), why: text(q('.cam-cu-why p')), next: text(q('.cam-cu-next')), place: text(q('.cam-cu-place')), ask: text(q('.cam-cu-compose label')), links: [...document.querySelectorAll('#camLaCuerda .cam-cu-foot button')].map(text), note: text(q('.cam-cu-note')), notice: text(q('.cam-cu-notice')),
    lists: s.lists && Object.fromEntries(Object.entries(s.lists).map(([k, v]) => [k, v.map(id => Number(id.slice(0, 8)) % 100)]))}; }"""
LOOK = """() => { const out = new Set(), root = document.getElementById('camLaCuerda'), W = innerWidth;
  for (const n of root.querySelectorAll('*')) { const r = n.getBoundingClientRect(), c = getComputedStyle(n), id = n.getAttribute('class') || n.tagName; if (r.width < 2 || n.closest('svg, .cam-rank-avatar')) continue;
    if ((r.right > W + 1 || r.left < -1)) out.add('fuera ' + id); if (n.scrollWidth > n.clientWidth + 1 && n.matches('button:not(.cam-cu-author), p, h2, h3, label') && !n.querySelector('.cam-cu-author')) out.add('cortado ' + id);
    if ([...n.childNodes].some(t => t.nodeType === 3 && t.data.trim()) && !/^"?(Playfair Display|Inter)/.test(c.fontFamily)) out.add('letra en ' + id);
    if (/gradient/.test(c.backgroundImage) || c.boxShadow !== 'none') out.add('no es plano ' + id);
    if (n.matches('button:not(.cam-cu-author)') && r.height < 43.5) out.add('chico ' + id); }
  if (document.documentElement.scrollWidth > W) out.add('la página desborda'); return [...out]; }"""
CONTRAST = """() => { const lum = c => { const v = c.match(/[\\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const back = n => { for (; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (!/, 0\\)$|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
  return [...document.querySelectorAll('#camLaCuerda :is(h2,button,p,strong,label,.cam-cu-place,.cam-cu-words span,.cam-cu-choice span)')].filter(n => n.getClientRects().length && n.textContent.trim()).map(n => { const c = getComputedStyle(n), a = lum(c.color), b = lum(back(n)); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), parseFloat(c.fontSize) >= 24 ? 3 : 4.5, n.className || n.tagName]; }).filter(([r, min]) => r < min).map(([r, , id]) => id + ' ' + r.toFixed(2)); }"""


def visit(page, sport):
    page.goto(page.url.split('?')[0] + f'?s={sport}&v=takes', wait_until='load'); page.wait_for_timeout(2000)


def tap(page, selector, wait=350):
    page.locator(BOX + selector).first.click(); page.wait_for_timeout(wait)


def calls(page, rpc):
    return page.evaluate("r => window.__fake.calls.filter(c => c.rpc === r).map(c => c.args)", rpc)


def check(page, sport, where):
    visit(page, sport); read = lambda: page.evaluate(READ)
    def clean(when):
        bad = page.evaluate(LOOK) + page.evaluate(CONTRAST)
        assert not bad, f'{where} · {when}: {bad}'
    s = read()
    assert s['lists'] == {'pop': [8, 1, 2, 7, 3], 'imp': [4, 5], 'deb': [2, 1, 4, 6]}, f'{where}: listas {s["lists"]}'
    # Con más de doce votos se dibuja la proporción y el botón dice el número exacto.
    assert s['tab'] == 'Populares' and s['men'] == [3, 12] and s['votes'] == ['8 votos · 21 %', '30 votos · 79 %'] and s['knot'] > 205, f'{where}: proporción {s}'
    # El resumen: de los cinco párrafos de la redacción, la frase con argumento del tercero y la del cuarto.
    assert s['who'] == 'Por qué lo dice @aficionado_8' and s['why'] == 'Si el rival adelanta la línea, queda libre el espacio de atrás para correr. Una lesión puede cambiar por completo el plan de la temporada.', f'{where}: resumen {s["who"]} {s["why"]}'
    assert s['links'] == ['Leer completo ›', 'Responder ›'] and s['next'] == 'No opino, ver el siguiente ›' and s['place'] == '1 de 5' and not s['voice'] and not s['ask'], f'{where}: enlaces {s}'
    tap(page, '.cam-cu-why p', 500); assert page.locator('#aeTakeDiscussion').is_visible(), f'{where}: el resumen no abre el Take'
    page.keyboard.press('Escape'); page.wait_for_timeout(400); assert not page.locator('#aeTakeDiscussion').is_visible(), f'{where}: no se cierra'
    clean('al entrar'); tap(page, '.cam-cu-next', 500); s = read()
    assert s['title'].startswith('Un equipo que nadie') and s['by'] == '@aficionado_1 · ' + ('NFL' if sport == 'nfl' else 'Premier') and s['pct'] == ['8 %', '92 %'] and s['men'] == [1, 11], f'{where}: segundo {s}'
    assert s['who'].endswith('@aficionado_1') and s['why'].startswith('Lo veo así de claro porque llegan sanos. Mi duda es si aguantan') and s['why'].endswith('Se decide al final.'), f'{where}: un texto corto va entero {s["why"]}'
    assert s['links'] == ['Leer completo ›', '3 respuestas ›'] and s['place'] == '2 de 5' and not calls(page, 'ae_vote_free_take') and not calls(page, 'ae_post_take_reply'), f'{where}: pasar sin opinar {s["links"]}'
    # Votar: entras de dorado, la cuerda se mueve y se pregunta por qué.
    before = s['knot']; tap(page, '.cam-cu-choice.is-no', 500); s = read()
    assert s['votes'] == ['2 votos · 15 %*', '11 votos · 85 %'] and s['you'] == ['no'] and s['men'] == [2, 11] and s['knot'] < before and s['ask'] == 'Contigo ya son 2. ¿Por qué no?' and not s['voice'], f'{where}: voto {s}'
    assert calls(page, 'ae_vote_free_take')[-1]['p_value'] == -1 and s['next'] == 'Siguiente Take ›' and s['why']
    clean('con voto')
    # Lo escrito no se pierde al pasar de Take ni al cambiar de lado.
    page.locator(BOX + 'textarea').fill('Porque no.'); tap(page, '.cam-cu-choice.is-yes', 500); s = read()
    assert s['votes'] == ['1 voto · 8 %', '12 votos · 92 %*'] and s['you'] == ['yes'] and s['ask'] == 'Contigo ya son 12. ¿Por qué sí?' and page.locator(BOX + 'textarea').input_value() == 'Porque no.', f'{where}: cambiar de lado {s}'
    page.evaluate("window.__fake.failPost = true"); tap(page, '.cam-cu-send', 400); s = read()
    assert s['note'].startswith('No se publicó tu razón.') and page.locator(BOX + 'textarea').input_value() == 'Porque no.', f'{where}: fallo al publicar {s["note"]}'
    page.evaluate("window.__fake.failPost = false"); page.locator(BOX + 'textarea').fill('Porque\n' * 8); clean('escribiendo largo')
    page.locator(BOX + 'textarea').fill('Porque nadie los ha visto en diciembre.'); tap(page, '.cam-cu-send', 600); s = read()
    assert calls(page, 'ae_post_take_reply')[-1]['p_body'] == 'Porque nadie los ha visto en diciembre.' and s['voice'] == 'Porque nadie los ha visto en diciembre.Tú · Va a pasar' and s['links'][1] == 'Retar a un amigo ›' and not s['note'], f'{where}: publicada {s}'
    clean('publicada')
    # Repetir tu lado retira el voto; si falla, vuelve atrás y lo dice.
    tap(page, '.cam-cu-choice.is-yes', 500); s = read(); assert s['votes'] == ['1 voto · 8 %', '11 votos · 92 %'] and not s['you'], f'{where}: retirar {s}'
    page.evaluate("window.__fake.failVote = true"); tap(page, '.cam-cu-choice.is-no', 500); s = read()
    assert s['votes'] == ['1 voto · 8 %', '11 votos · 92 %'] and not s['you'] and s['note'].startswith('No se guardó tu voto.'), f'{where}: fallo al votar {s}'
    page.evaluate("window.__fake.failVote = false")
    # Tu propio Take no se vota.
    tap(page, '.cam-cu-next'); tap(page, '.cam-cu-next'); s = read()
    assert s['title'].startswith('El Take que escribí yo') and s['votes'] == ['1 voto · 14 %!', '6 votos · 86 %!'] and s['note'] == 'Es tu Take: aquí jalan los demás.' and s['who'] == 'Por qué lo dices', f'{where}: propio {s}'
    # 1-0 pasa a 1-1: deja de ser popular, pero no se te va de delante; ni al llegar datos nuevos.
    tap(page, '.cam-cu-next'); tap(page, '.cam-cu-choice.is-no', 600); s = read()
    assert s['title'].startswith('El suplente') and s['pct'] == ['50 %', '50 %'] and s['knot'] == 195, f'{where}: empate {s}'
    page.evaluate("document.dispatchEvent(new CustomEvent('ae:takes-updated', {detail: {source: 'live'}}))"); page.wait_for_timeout(500)
    assert read()['title'].startswith('El suplente'), f'{where}: se fue al actualizar'
    tap(page, '.cam-cu-next'); assert read()['title'].startswith('Detroit'), f'{where}: no da la vuelta'
    # Impopulares y Debatidos.
    tap(page, '[data-cu=imp]', 500); s = read(); assert s['tab'] == 'Impopulares' and s['pct'] == ['82 %', '18 %'] and s['men'] == [9, 2] and s['knot'] < 185, f'{where}: impopulares {s}'
    clean('impopulares'); tap(page, '[data-cu=deb]', 500)
    for _ in range(3): tap(page, '.cam-cu-next')
    s = read(); assert s['title'].startswith('Un ala cerrada') and s['pct'] == ['', ''] and s['men'] == [0, 0] and s['votes'] == ['Aún sin votos', 'Aún sin votos'], f'{where}: sin votos {s}'
    clean('sin votos'); tap(page, '.cam-cu-choice.is-yes', 500); s = read(); assert s['ask'] == 'Eres el primero en creerlo. ¿Por qué sí?' and s['pct'] == ['0 %', '100 %'], f'{where}: primer voto {s}'
    # El Take se abre entero al tocarlo.
    tap(page, '.cam-cu-open', 500); assert page.locator('#aeTakeDiscussion').is_visible(), f'{where}: no abre la conversación'


for width in (320, 360, 390):
    for dark in (True, False):
        with fp.full_page(DATA, dark=dark, width=width, touch=True, reduced_motion=True) as page:
            for sport in ('nfl', 'futbol') if width == 390 else ('nfl',):
                where = f'{width} {"noche" if dark else "dia"} {sport}'
                check(page, sport, where); print('ok', where, flush=True)
            assert not page.errors, page.errors

# Sin cuenta: se pide entrar y, al volver, el voto se guarda. Si ya habías votado lo mismo, no se retira.
with fp.full_page('window.__fake.guest = true;' + DATA, dark=True, width=390, touch=True, reduced_motion=True) as page:
    visit(page, 'nfl'); tap(page, '.cam-cu-choice.is-yes', 400)
    assert not calls(page, 'ae_vote_free_take') and page.evaluate(READ)['votes'] == ['8 votos · 21 %', '30 votos · 79 %'] and 'Para votar' in page.locator('#aeAuthPublishHint').inner_text(), 'sin cuenta'
    page.evaluate("window.__fake.signIn(); closeUserAuthModal?.(); " if page.evaluate("typeof closeUserAuthModal === 'function'") else "window.__fake.signIn()")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
    if not page.evaluate("typeof aePendingPublication === 'function'"): tap(page, '.cam-cu-choice.is-yes', 600)
    else: page.evaluate("aeResumePendingPublication()"); page.wait_for_timeout(900)
    s = page.evaluate(READ); assert len(calls(page, 'ae_vote_free_take')) == 1 and s['votes'][1] == '31 votos · 79 %*', f'al volver {s["votes"]}'
    page.evaluate("window.__fake.user = null"); page.evaluate("refreshAeSportTopTakes(true)"); page.wait_for_timeout(500); tap(page, '.cam-cu-choice.is-yes', 400)
    page.evaluate("window.__fake.signIn()"); page.evaluate("aeResumePendingPublication()"); page.wait_for_timeout(900)
    s = page.evaluate(READ); assert len(calls(page, 'ae_vote_free_take')) == 1 and s['votes'][1] == '31 votos · 79 %*', f'ya votado {s["votes"]}'
    assert not page.errors, page.errors; print('ok sin cuenta', flush=True)

# Lo que más se movió ayer va delante en las tres pestañas; lo de hoy, aunque tenga más votos, espera.
# Un Take que no puede entrar (sellado) no se cuela, y votar no cambia el orden.
YESTERDAY = r"""
window.__fake.rpc.ae_take_participation_yesterday = () => window.__fake.failYesterday ? {data: null, error: {message: 'sin red'}}
  : {data: [[21, 1], [3, 2], [5, 3], [2, 4], [6, 5], [1, 5]].flatMap(([n, place]) => [0, 100].map(base => ({take_id: String(base + n).padStart(8, '0') + '-1111-4000-8000-000000000000', place})))};
"""
with fp.full_page(DATA + YESTERDAY, dark=True, width=390, touch=True, reduced_motion=True) as page:
    for sport in ('nfl', 'futbol'):
        visit(page, sport); s = page.evaluate(READ)
        assert s['lists'] == {'pop': [3, 2, 1, 8, 7], 'imp': [5, 4], 'deb': [2, 1, 6, 4]} and s['title'].startswith('El suplente') and s['place'] == '1 de 5', f'ayer {sport}: {s["lists"]} {s["title"]}'
    tap(page, '.cam-cu-choice.is-yes', 600); assert page.evaluate(READ)['lists']['pop'] == [3, 2, 1, 8, 7], 'votar cambia el orden'
    visit(page, 'nfl'); page.evaluate("window.__fake.failYesterday = true; camCuerda._state.yesterday.clear()"); page.evaluate("refreshAeSportTopTakes(true)"); page.wait_for_timeout(600)
    assert page.evaluate(READ)['lists']['pop'] == [8, 1, 2, 7, 3], 'sin el dato de ayer no vuelve al orden de siempre'
    assert not page.errors, page.errors; print('ok ayer', flush=True)

# Sin red, sin Takes.
with fp.full_page(DATA + 'window.__fake.failFeed = true;', dark=True, width=390, touch=True) as page:
    visit(page, 'nfl'); s = page.evaluate(READ); assert s['notice'].startswith('No se pudieron cargar los Takes.') and not s['title'], f'sin red {s["notice"]}'
    page.evaluate("window.__fake.failFeed = false"); tap(page, '.cam-cu-notice button', 800); assert page.evaluate(READ)['title'], 'no reintenta'
    page.evaluate("window.__fake.takes.length = 0"); page.evaluate("refreshAeSportTopTakes(true)"); page.wait_for_timeout(600); s = page.evaluate(READ)
    assert s['notice'].startswith('Ningún Take va ganando todavía.') and not page.evaluate(LOOK), f'sin Takes {s["notice"]}'
    assert not page.errors, page.errors; print('ok sin red y sin Takes', flush=True)

# Escritorio: en la columna derecha, en lugar de las dos listas.
for dark in (True, False):
    with fp.full_page(DATA, dark=dark, width=1366, scale=1, reduced_motion=True) as page:
        for sport in ('nfl', 'futbol'):
            page.goto(page.url.split('?')[0] + f'?s={sport}', wait_until='load'); page.wait_for_timeout(2200)
            assert page.evaluate("() => !!document.querySelector('#camDeskAside #camLaCuerda')?.getClientRects().length && !document.querySelector('.cam-op-row')"), f'escritorio {sport}: no está en su sitio'
            s = page.evaluate(READ); assert s['votes'] == ['8 votos · 21 %', '30 votos · 79 %'] and not page.evaluate(LOOK) and not page.evaluate(CONTRAST), f'escritorio {sport}: {s["votes"]} {page.evaluate(LOOK)} {page.evaluate(CONTRAST)}'
        assert not page.errors, page.errors
print('ok escritorio', flush=True)
print('cuerda: OK')
