"""NFL y Fútbol › Takes: comentar un Take justo después de votarlo, en su propia tarjeta (30 dic 2026, pedido de Eduard).

  · Antes de votar no hay cuadro. Al votar sale «¿Por qué no?» / «¿Por qué sí?» en el sitio del total de votos: ni la
    tarjeta crece ni los botones se mueven, y el teclado no se abre solo. Quitar el voto lo quita.
  · Al tocarlo se abre a todo lo ancho; la tarjeta crece hacia abajo y los botones siguen en su sitio.
  · Publica un comentario normal (ae_post_take_reply). Si falla, lo escrito se queda.
  · Ni la respuesta del servidor al voto ni los datos nuevos cierran el teclado.
  · Sin cuenta se escribe y se pide al publicar; al entrar, ese Take sale el primero con lo escrito.
  · 320, 360, 390 y 1366 px, noche y día, español e inglés.

Uso: python3 -B tests/takes-comentar.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

ANA = {'id': 'b0000000-0000-4000-8000-000000000001', 'email': 'x@example.com', 'user_metadata': {'username': 'ana'}}
DATA = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake; F.rpc = F.rpc || {}; F.posted = []; F.voteWait = 0; F.failPost = false;
  const pad = (n, k) => String(n).padStart(8, '0') + '-' + k + '-4000-8000-000000000000';
  const take = (n, author, title, up, down) => ({id: pad(n, 1111), author_id: pad(n, 2222), author, sport: 'nfl', competition: 'NFL', title,
    body: 'Mi lectura, con lo que se ha visto esta temporada.', upvotes: up, downvotes: down, created_at: new Date(Date.now() - n * 36e5).toISOString(), my_vote: 0});
  F.takes = [take(1, 'flock_baltimore', 'Lamar Jackson lanzará 40 pases de touchdown en una temporada antes de 2030', 0, 0),
    take(2, 'gunner_norte', 'Chicago ganará la NFC North y llegará al juego de campeonato con Caleb Williams tomando el control', 0, 0),
    take(3, 'buffalo_mafia', 'Josh Allen será MVP otra vez', 4, 2), take(4, 'tribuna_azteca', 'Los Lions llegarán al Super Bowl', 2, 5)];
  F.replies = {1: 2, 3: 1};
  F.rpc.ae_public_take_feed = () => ({data: F.takes.map(t => ({...t}))});
  F.rpc.ae_public_take_reply_counts = ({p_take_ids}) => ({data: p_take_ids.map(id => ({take_id: id, reply_count: F.replies[Number(id.slice(0, 8))] || 0}))});
  F.rpc.ae_vote_free_take = async ({p_take_id, p_value}) => {
    if (F.voteWait) await new Promise(r => setTimeout(r, F.voteWait));
    const t = F.takes.find(x => x.id === p_take_id), now = t.my_vote === p_value ? 0 : p_value;
    if (t.my_vote === 1) t.upvotes--; if (t.my_vote === -1) t.downvotes--;
    if (now === 1) t.upvotes++; if (now === -1) t.downvotes++;
    t.my_vote = now; return {data: now};
  };
  F.rpc.ae_post_take_reply = args => { if (F.failPost) return {data: null, error: {message: 'Sin conexión.'}};
    F.posted.push(args); F.replies[Number(args.p_take_id.slice(0, 8))] = (F.replies[Number(args.p_take_id.slice(0, 8))] || 0) + 1; return {data: 'c0000000-0000-4000-8000-000000000009'}; };
})();
"""
USER = f'window.__fake.user={json.dumps(ANA)};'
STATE = """id => {
  const f = document.querySelector('#freeTakesFeed'), c = f.querySelector(`article[data-take-id^="${String(id).padStart(8, '0')}"]`), q = s => c.querySelector(s);
  const box = n => { const r = n?.getBoundingClientRect(); const y = f.getBoundingClientRect().top; return n && n.getClientRects().length ? [r.left, r.top - y, r.right, r.bottom - y].map(v => Math.round(v * 10) / 10) : null; };
  const row = q('.cam-tkb-row'), text = q('.cam-tkb-why textarea'), parts = [...row.children].map(box).filter(Boolean);
  // Lo que se lee en el cuadro en reposo cabe entero.
  const fits = n => { const s = getComputedStyle(n), x = document.createElement('canvas').getContext('2d'); x.font = s.font;
    return x.measureText(n.value || n.placeholder).width <= n.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + .5; };
  return {place: [...f.children].indexOf(c) + 1, row: row.innerText.replace(/\\s+/g, ' ').trim(), why: box(q('.cam-tkb-why')), ask: text?.placeholder || '', value: text?.value ?? null, fits: text ? fits(text) : true,
    font: text ? parseFloat(getComputedStyle(text).fontSize) : 0, send: box(q('.cam-tkb-send')), typing: Boolean(text) && document.activeElement === text, vote: box(q('[data-vote=up]')), track: box(q('.cam-tkb-track')),
    legend: q('.cam-tkb-legend').innerText.replace(/\\s+/g, ' '), note: q('.cam-tk-note').textContent, feed: f.offsetHeight, inside: parts.every(p => p[0] >= box(c)[0] + 15 && p[2] <= box(c)[2] - 15),
    apart: parts.every((p, i) => !i || p[0] >= parts[i - 1][2] - .5 || p[1] >= parts[i - 1][3] - .5), over: document.documentElement.scrollWidth - innerWidth};
}"""


def open_takes(page):
    page.evaluate("filterByCategory('NFL')"); page.wait_for_timeout(500)
    page.evaluate("window.camSectionTabs?.select?.('takes')"); page.wait_for_timeout(900)


def tools(page, name):
    card = lambda n: page.locator(f'#freeTakesFeed > article[data-take-id^="{n:08d}"]')
    def shot(step):
        if not SHOTS: return
        page.evaluate("document.getElementById('aeTakesFeedHeading').scrollIntoView({block: 'start', behavior: 'instant'}); scrollBy(0, -120)"); page.wait_for_timeout(200)
        page.screenshot(path=str(SHOTS / f'{name}-{step}.png'))
    return card, lambda n: page.evaluate(STATE, n), shot


def member(width, dark):
    where = f'{width} {"noche" if dark else "día"}'
    with fp.full_page(USER + DATA, dark=dark, width=width, height=844, touch=width < 761, reduced_motion=True) as page:
        open_takes(page); card, at, shot = tools(page, f'{width}-{"noche" if dark else "dia"}')
        was = at(1)
        assert was['why'] is None and '2 respuestas ›' in was['row'], f'{where}: antes de votar {was}'
        card(1).locator('[data-vote=down]').click(); page.wait_for_timeout(500); rest = at(1); shot('1-votado')
        assert rest['ask'] == '¿Por qué no?' and rest['fits'] and rest['font'] >= 16 and '2 respuestas ›' in rest['row'] and not rest['typing'] and rest['send'] is None, f'{where}: al votar {rest}'
        assert rest['vote'] == was['vote'] and rest['feed'] == was['feed'] and rest['inside'] and rest['apart'] and rest['over'] <= 0, f'{where}: al votar algo se mueve {was} {rest}'
        assert rest['why'][3] - rest['why'][1] >= 43 and rest['why'][1] - rest['track'][3] >= 8, f'{where}: el cuadro es pequeño o toca la barra {rest}'
        # Al tocarlo se abre hacia abajo y a todo lo ancho; vacío, se cierra al salir.
        card(1).locator('textarea').click(); page.wait_for_timeout(300); live = at(1); shot('2-abierto')
        assert live['typing'] and live['ask'] == 'Es una burrada porque…' and live['why'][2] - live['why'][0] > rest['why'][2] - rest['why'][0] + 40 and live['send'], f'{where}: al tocar {live}'
        assert live['vote'] == was['vote'] and live['why'][:2] == rest['why'][:2] and live['feed'] > was['feed'] and live['inside'] and live['apart'], f'{where}: al abrir se mueve {rest} {live}'
        page.keyboard.press('Escape'); page.wait_for_timeout(450); shut = at(1)
        assert shut['ask'] == '¿Por qué no?' and shut['feed'] == was['feed'] and shut['why'] == rest['why'], f'{where}: vacío no se cierra {shut}'
        # Los datos nuevos esperan a que se termine de escribir.
        card(1).locator('textarea').click(); page.keyboard.type('Corre menos cada año')
        page.evaluate("() => { window.__fake.takes[0].upvotes = 3; document.dispatchEvent(new CustomEvent('ae:takes-updated', {detail: {source: 'live'}})); }"); page.wait_for_timeout(700)
        page.keyboard.type(' y ya tiene 29.'); now = at(1)
        assert now['typing'] and now['value'] == 'Corre menos cada año y ya tiene 29.' and now['vote'] == was['vote'], f'{where}: los datos nuevos cierran el teclado {now}'
        shot('3-escrito')
        # Si falla, no se pierde.
        page.evaluate("window.__fake.failPost = true"); card(1).locator('.cam-tkb-send').click(); page.wait_for_timeout(400); bad = at(1)
        assert bad['note'].startswith('No se publicó tu razón.') and bad['value'] == 'Corre menos cada año y ya tiene 29.' and bad['send'], f'{where}: el fallo borra el texto {bad}'
        page.evaluate("window.__fake.failPost = false"); card(1).locator('.cam-tkb-send').click(); page.wait_for_timeout(700); done = at(1); shot('4-publicado')
        assert page.evaluate("window.__fake.posted") == [{'p_take_id': '00000001-1111-4000-8000-000000000000', 'p_body': 'Corre menos cada año y ya tiene 29.', 'p_parent_id': None}], f'{where}: {page.evaluate("window.__fake.posted")}'
        assert 'Ya dijiste por qué ✓' in done['row'] and '3 respuestas ›' in done['row'] and done['why'] is None and not done['note'] and done['feed'] == was['feed'] and done['vote'] == was['vote'] and done['place'] == was['place'], f'{where}: publicado {done}'
        assert '25 % 1 burrada' in done['legend'], f'{where}: los datos que esperaban no llegan {done["legend"]}'
        # Sin respuestas, el cuadro ocupa casi toda la línea; cambiar el voto cambia la pregunta y quitarlo lo quita.
        page.locator('#aeTakesNext').click() if width < 761 else None; page.wait_for_timeout(400)
        page.evaluate("window.__fake.voteWait = 900"); card(2).locator('[data-vote=up]').click(); page.wait_for_timeout(200)
        card(2).locator('textarea').click(); page.keyboard.type('Sí'); page.wait_for_timeout(1100); slow = at(2)
        assert slow['typing'] and slow['value'] == 'Sí' and slow['ask'] == 'Lo firmo porque…' and '100 %' in slow['legend'] and 'Responder' not in slow['row'], f'{where}: al contestar el servidor se cierra {slow}'
        # En el iPhone, tocar un botón no quita el foco del texto: al cambiar el voto así, lo escrito se queda y cambia la pregunta.
        for way, start in (('down', 'Es una burrada porque…'), ('up', 'Lo firmo porque…')):
            card(2).locator(f'[data-vote={way}]').evaluate('b => b.click()'); page.wait_for_timeout(1100); swap = at(2)
            assert swap['typing'] and swap['value'] == 'Sí' and swap['ask'] == start, f'{where}: al cambiar el voto escribiendo {swap}'
        page.evaluate("window.__fake.voteWait = 0"); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.press('Escape'); page.wait_for_timeout(450)
        assert at(2)['ask'] == '¿Por qué sí?', f'{where}: {at(2)}'
        card(2).locator('[data-vote=down]').click(); page.wait_for_timeout(300); assert at(2)['ask'] == '¿Por qué no?', f'{where}: al cambiar {at(2)}'
        card(2).locator('[data-vote=down]').click(); page.wait_for_timeout(300); assert at(2)['why'] is None and 'Responder ›' in at(2)['row'], f'{where}: al quitar el voto {at(2)}'
        assert not page.errors, page.errors
        print('ok', where, flush=True)


def guest(width, dark):
    where = f'{width} {"noche" if dark else "día"} sin cuenta'
    with fp.full_page(DATA, dark=dark, width=width, height=844, touch=True, reduced_motion=True) as page:
        open_takes(page); card, at, shot = tools(page, f'{width}-sin-cuenta')
        page.locator('#aeTakesNext').click(); page.wait_for_timeout(400); was = at(2)
        card(2).locator('[data-vote=up]').click(); page.wait_for_timeout(500); rest = at(2); shot('1-votado')
        assert rest['ask'] == '¿Por qué sí?' and rest['fits'] and 'Guárdalo' in rest['row'] and rest['inside'] and rest['apart'] and rest['vote'] == was['vote'] and rest['feed'] == was['feed'], f'{where}: {rest}'
        card(2).locator('textarea').click(); page.keyboard.type('Caleb ya manda.'); card(2).locator('.cam-tkb-send').click(); page.wait_for_timeout(700)
        assert not page.evaluate("document.getElementById('userAuthModal').classList.contains('hidden')") and not page.evaluate("window.__fake.posted.length"), f'{where}: no pide la cuenta'
        page.evaluate(f"window.__fake.signIn({json.dumps(ANA)})"); page.wait_for_timeout(1500)
        page.evaluate("closeUserAuthModal?.()"); page.wait_for_timeout(300); back = at(2); shot('2-al-entrar')
        assert back['place'] == 1 and back['value'] == 'Caleb ya manda.' and back['send'], f'{where}: al entrar {back}'
        card(2).locator('.cam-tkb-send').click(); page.wait_for_timeout(600)
        assert page.evaluate("window.__fake.posted[0].p_body") == 'Caleb ya manda.' and 'Ya dijiste por qué ✓' in at(2)['row'] and '1 respuesta ›' in at(2)['row'], f'{where}: {at(2)}'
        assert not page.errors, page.errors
        print('ok', where, flush=True)


def english():
    with fp.full_page(USER + DATA, width=390, height=844, touch=True, reduced_motion=True, admin_view=False, lang='en') as page:
        open_takes(page); card, at, shot = tools(page, '390-en')
        look = "() => { const n = document.querySelector('#freeTakesFeed .cam-tkb-why textarea'); return [n.attributes.placeholder.value, n.attributes['aria-label'].value]; }"
        card(1).locator('[data-vote=down]').click(); page.wait_for_timeout(500)
        assert page.evaluate(look)[0] == 'Why not?' and page.evaluate(look)[1].startswith('Why not? Comment on the Take:'), page.evaluate(look)
        card(1).locator('textarea').click(); page.wait_for_timeout(300); assert page.evaluate(look)[0] == 'No shot, because…', page.evaluate(look)
        page.keyboard.type('He runs less'); card(1).locator('.cam-tkb-send').click(); page.wait_for_timeout(600)
        assert 'You said why ✓' in card(1).inner_text(), card(1).inner_text()
        print('ok inglés', flush=True)


for w, d in ((320, False), (360, True), (390, True), (390, False), (1366, False)): member(w, d)
for w, d in ((320, True), (390, False)): guest(w, d)
english()
print('takes-comentar: todo bien')
