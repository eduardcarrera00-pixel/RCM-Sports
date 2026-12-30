"""Un Take abierto: comentar ahí mismo después de votar (30 dic 2026, pedido de Eduard). assets/ae-take-replies.js.

  · Antes de votar no hay cuadro y la barra de abajo está puesta. Al votar, el papel pregunta «¿Por qué no?» / «¿Por qué sí?»
    y la barra se aparta: nunca dos sitios para escribir a la vez. El teclado no se abre solo. Quitar el voto lo deshace.
  · Al bajar a los comentarios vuelve la barra, con lo que ya estaba escrito; al subir, el cuadro.
  · Publica un comentario normal, sin respuesta a nadie. Si falla, lo escrito se queda. Después, «Ya dijiste por qué ✓»,
    también al volver a abrirlo y en la tarjeta de NFL y Fútbol.
  · Responder a alguien no toca lo escrito en el papel. El Take propio, el sellado y el ya comentado no preguntan.
  · Sin cuenta se escribe y se pide al publicar; al entrar, el Take se abre con lo escrito.
  · 320, 390 y 1366 px, noche y día, español e inglés.

Uso: python3 -B tests/take-dentro.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

ANA = {'id': 'b0000000-0000-4000-8000-000000000001', 'email': 'x@example.com', 'user_metadata': {'username': 'ana'}}
USER = f'window.__fake.user={json.dumps(ANA)};'
DATA = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
  const F = window.__fake; F.rpc = F.rpc || {}; F.posted = []; F.failPost = false;
  const ANA = 'b0000000-0000-4000-8000-000000000001', pad = (n, k) => String(n).padStart(8, '0') + '-' + k + '-4000-8000-000000000000', at = h => new Date(Date.now() - h * 36e5).toISOString();
  const take = (n, author, title, body, up, down) => ({id: pad(n, 1111), author_id: author === 'ana' ? ANA : pad(n, 2222), author, sport: 'nfl', competition: 'NFL', title, body, upvotes: up, downvotes: down, created_at: at(20 + n), my_vote: 0});
  const WHY = 'Voy con once victorias como mínimo para Cincinnati. El calendario oficial deja siete triunfos en sus nueve partidos jugados: necesito cuatro más en los ocho que quedan. Hay margen, pero una mala racha o perder continuidad en ataque puede cambiar bastante esa cuenta.';
  F.takes = [take(1, 'bengala_ohio', 'Cincinnati ganará al menos once partidos de temporada regular en 2026', WHY, 4, 1),
    take(2, 'gunner_norte', 'Chicago ganará la NFC North', 'Mi lectura.', 0, 0), take(3, 'ana', 'Josh Allen será MVP otra vez', 'Mi lectura.', 4, 2),
    take(4, 'tribuna_azteca', 'Los Lions llegarán al Super Bowl', 'Mi lectura.', 2, 5), take(5, 'sf_49ers', 'George Kittle recibirá un pase de touchdown', 'Mi lectura.', 9, 2)];
  F.takes[3].my_vote = 1; F.takes[4].my_vote = 1;
  const says = (id, n, author, body, h, parent = null) => ({id, parent_id: parent, author_id: author === 'ana' ? ANA : pad(n, 3333), author, body, created_at: at(h)});
  F.thread = {[pad(1, 1111)]: [says('c1', 1, 'bianconera_7', 'Con esa línea ofensiva no llegan ni a nueve.', 40), says('c2', 2, 'la_grada_sur', 'Si Burrow aguanta sano, once se quedan cortas.', 30), says('c3', 3, 'rust_belt', 'El calendario de enero es durísimo.', 20), says('c4', 4, 'norte_12', 'Firmo doce.', 10),
      says('c5', 5, 'fanatico_afc', 'Baltimore les gana los dos.', 9), says('c6', 6, 'tailgate_mx', 'Con diez ya entran.', 8)],
    [pad(4, 1111)]: [says('d1', 0, 'ana', 'La defensa ya está.', 5)]};
  F.rpc.ae_public_take_feed = () => ({data: F.takes.map(t => ({...t}))});
  F.rpc.ae_public_take_verdicts = () => ({data: [{take_id: pad(5, 1111), outcome: 'hit', score: '', decided_at: at(1), yes_votes: 0, no_votes: 0, my_verdict: null}]});
  F.rpc.ae_public_take_reply_counts = ({p_take_ids}) => ({data: p_take_ids.map(id => ({take_id: id, reply_count: (F.thread[id] || []).length}))});
  F.rpc.ae_take_comment_thread = ({p_take_id}) => ({data: (F.thread[p_take_id] || []).map(r => ({...r}))});
  F.rpc.ae_take_comment_sides = ({p_take_id}) => ({data: (F.thread[p_take_id] || []).map((r, i) => ({user_id: r.author_id, value: i % 2 ? 1 : -1}))});
  F.rpc.ae_take_reply_vote_totals = () => ({data: []});
  F.rpc.ae_vote_free_take = ({p_take_id, p_value}) => {
    const t = F.takes.find(x => x.id === p_take_id), now = t.my_vote === p_value ? 0 : p_value;
    if (t.my_vote === 1) t.upvotes--; if (t.my_vote === -1) t.downvotes--; if (now === 1) t.upvotes++; if (now === -1) t.downvotes++;
    t.my_vote = now; return {data: now};
  };
  F.rpc.ae_post_take_reply = args => { if (F.failPost) return {data: null, error: {message: 'Sin conexión.'}};
    F.posted.push([Number(args.p_take_id.slice(0, 8)), args.p_body, args.p_parent_id]); (F.thread[args.p_take_id] ||= []).push({...says('n' + F.posted.length, 0, 'ana', args.p_body, 0), parent_id: args.p_parent_id}); return {data: 'c0000000-0000-4000-8000-000000000009'}; };
})();
"""
STATE = r"""() => { const d = document.getElementById('aeTakeDiscussion'), q = s => d.querySelector(s), seen = n => Boolean(n && n.getClientRects().length), box = n => n.getBoundingClientRect(), a = document.activeElement;
  const why = q('#camTvWhy textarea'), bar = q('#aeDiscussionText'), area = box(q('.cam-tv-scroll')), form = q('#camTvWhy'), dot = q('.cam-tv-send');
  return { ask: seen(why) ? why.attributes.placeholder.value : null, text: seen(why) ? why.value : null, bar: seen(bar), barText: bar.value, quick: seen(q('#camTvQuick')), said: seen(q('#camTvSaid')), note: q('#camTvWhyNote').textContent,
    typing: a === why ? 'papel' : a === bar ? 'barra' : '', count: q('#aeDiscussionCount').textContent, size: seen(why) ? parseFloat(getComputedStyle(why).fontSize) : 16, tap: seen(why) ? Math.min(box(why).height, box(dot).height, box(dot).width) : 44,
    inside: !seen(why) || (box(form).left >= box(q('.cam-tv-verdict')).left + 15 && box(form).right <= box(q('.cam-tv-verdict')).right - 15 && box(dot).right <= box(form).right), view: seen(why) && box(form).top >= area.top && box(form).bottom <= area.bottom,
    votes: box(q('#aeDiscussionUp')).top, target: seen(q('#aeDiscussionTarget')), over: q('.cam-tv-scroll').scrollWidth - q('.cam-tv-scroll').clientWidth, offer: seen(q('.cam-sc')), after: box(q('.cam-tv-track')).bottom }; }"""


def tools(page, name):
    def shot(step):
        if SHOTS: page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / f'{name}-{step}.png'))
    def show(n, options=None):
        page.evaluate("() => { const d = document.getElementById('aeTakeDiscussion'); if (d?.open) d.close(); }")
        page.evaluate("([n, o]) => window.aeTakeReplies.open({...window.__fake.takes[n - 1]}, o)", [n, options or {}]); page.wait_for_selector('#aeTakeDiscussion[open]'); page.wait_for_timeout(700)
        return at()
    at = lambda: page.evaluate(STATE)
    scroll = lambda to: (page.evaluate("y => { document.querySelector('.cam-tv-scroll').scrollTop = y; }", to), page.wait_for_timeout(250))
    return shot, show, at, scroll


def member(width, dark):
    where = f'{width} {"noche" if dark else "día"}'
    with fp.full_page(USER + DATA, dark=dark, width=width, height=844, touch=width < 761, reduced_motion=True) as page:
        page.wait_for_timeout(500); shot, show, at, scroll = tools(page, f'{width}-{"noche" if dark else "dia"}')
        was = show(1); shot('0-abierto')
        assert was['ask'] is None and (was['bar'] or was['quick']) and not was['said'], f'{where}: antes de votar {was}'
        if was['quick']: page.click('#camTvQuick [data-vote=down]')
        else: page.click('#aeDiscussionDown')
        page.wait_for_timeout(500); rest = at(); shot('1-votado')
        assert rest['ask'] == '¿Por qué no?' and not rest['bar'] and not rest['quick'] and rest['view'] and not rest['typing'], f'{where}: al votar {rest}'
        assert rest['size'] >= 16 and rest['tap'] >= 43.5 and rest['inside'] and rest['over'] <= 0, f'{where}: el cuadro {rest}'
        page.click('#aeDiscussionUp'); page.wait_for_timeout(300); assert at()['ask'] == '¿Por qué sí?', f'{where}: cambiar el voto {at()}'
        page.click('#aeDiscussionUp'); page.wait_for_timeout(300); off = at(); assert off['ask'] is None and (off['bar'] or off['quick']), f'{where}: quitar el voto {off}'
        page.click('#aeDiscussionDown'); page.wait_for_timeout(300)
        # Escribir, bajar a los comentarios (vuelve la barra, con lo escrito) y subir otra vez.
        page.click('#camTvWhy textarea'); page.keyboard.type('Enero les pesa'); page.wait_for_timeout(150); live = at(); shot('2-escribiendo')
        assert live['typing'] == 'papel' and live['ask'] == 'Es una burrada porque…' and not live['bar'], f'{where}: al escribir {live}'
        page.evaluate("document.activeElement.blur()"); page.wait_for_timeout(400); scroll(1e5); low = at(); shot('3-comentarios')
        if width < 761: assert low['bar'] and low['barText'] == 'Enero les pesa', f'{where}: abajo no vuelve la barra {low}'
        assert not (low['bar'] and low['view']), f'{where}: dos sitios para escribir {low}'
        # Responder a alguien es otro texto.
        page.locator('.ae-discussion-reply').first.evaluate('b => b.click()'); page.wait_for_timeout(400); page.keyboard.type('¿Y la defensa?'); talk = at()
        assert talk['target'] and talk['typing'] == 'barra' and talk['barText'] == '¿Y la defensa?' and page.input_value('#camTvWhy textarea') == 'Enero les pesa', f'{where}: responder {talk}'
        page.click('#aeDiscussionSubmit'); page.wait_for_timeout(500); page.evaluate("document.activeElement.blur()"); page.wait_for_timeout(350)
        assert page.evaluate("window.__fake.posted") == [[1, '¿Y la defensa?', 'c1']] and page.input_value('#camTvWhy textarea') == 'Enero les pesa' and not at()['said'], f'{where}: {page.evaluate("window.__fake.posted")} {at()}'
        page.evaluate("document.querySelector('.cam-tv-verdict').scrollIntoView({block: 'center'})"); page.wait_for_timeout(250); up = at()
        assert up['text'] == 'Enero les pesa' and up['view'] and not up['bar'], f'{where}: al subir {up}'
        # Si falla, no se pierde.
        page.evaluate("window.__fake.failPost = true"); page.click('.cam-tv-send'); page.wait_for_timeout(400); bad = at(); shot('4-fallo')
        assert bad['note'].startswith('No se pudo publicar el comentario.') and bad['text'] == 'Enero les pesa' and not bad['said'], f'{where}: el fallo {bad}'
        page.evaluate("window.__fake.failPost = false"); page.click('.cam-tv-send'); page.wait_for_timeout(700); done = at(); shot('5-publicado')
        assert page.evaluate("window.__fake.posted[1]") == [1, 'Enero les pesa', None] and done['said'] and done['ask'] is None and done['bar'] and not done['barText'] and not done['note'] and done['count'] == '8 comentarios', f'{where}: publicado {done}'
        assert not show(1)['ask'] and at()['said'], f'{where}: al volver a abrirlo {at()}'
        # Vacío no publica nada.
        show(2); page.click('#aeDiscussionUp'); page.wait_for_timeout(300); page.click('.cam-tv-send'); page.wait_for_timeout(300)
        assert at()['typing'] == 'papel' and page.evaluate("window.__fake.posted.length") == 2, f'{where}: vacío {at()}'
        for n, what in ((3, 'propio'), (4, 'ya comentado'), (5, 'sellado')):
            s = show(n); assert s['ask'] is None and s['bar'] and s['said'] == (n == 4), f'{where}: {what} {s}'
        # Abierto para comentar: manda la barra de abajo, con el teclado; al votar, sale el cuadro.
        page.evaluate("window.__fake.takes[1].my_vote = 1"); s = show(2, {'focusComposer': True}); assert s['typing'] == 'barra' and s['bar'] and s['ask'] is None, f'{where}: abierto para comentar {s}'
        page.click('#aeDiscussionClose')
        # En la tarjeta de NFL tampoco se vuelve a preguntar.
        page.evaluate("filterByCategory('NFL')"); page.wait_for_timeout(500); page.evaluate("window.camSectionTabs?.select?.('takes')"); page.wait_for_timeout(900)
        card = page.locator('#freeTakesFeed article[data-take-id^="00000001"]')
        if width < 761: assert 'Ya dijiste por qué ✓' in card.text_content(), f'{where}: la tarjeta {card.text_content()}'
        assert not page.errors, page.errors
        print('ok', where, flush=True)


def guest(width, dark):
    where = f'{width} {"noche" if dark else "día"} sin cuenta'
    with fp.full_page(DATA, dark=dark, width=width, height=844, touch=True, reduced_motion=True) as page:
        page.wait_for_timeout(500); shot, show, at, scroll = tools(page, f'{width}-sin-cuenta')
        s = show(2); page.click('#aeDiscussionUp'); page.wait_for_timeout(500); rest = at(); shot('1-votado')
        assert rest['ask'] == '¿Por qué sí?' and rest['offer'] and not rest['bar'] and rest['inside'] and rest['view'], f'{where}: {rest}'
        page.click('#camTvWhy textarea'); page.keyboard.type('Caleb ya manda.'); page.click('.cam-tv-send'); page.wait_for_timeout(700)
        assert not page.evaluate("document.getElementById('userAuthModal').classList.contains('hidden')") and not page.evaluate("window.__fake.posted.length"), f'{where}: no pide la cuenta'
        page.evaluate(f"window.__fake.signIn({json.dumps(ANA)})"); page.wait_for_timeout(1200)
        page.evaluate("() => { const next = aePendingPublication; closeUserAuthModal(); aePendingPublication = next; aeResumePendingPublication(); }"); page.wait_for_timeout(800); back = at(); shot('2-al-entrar')
        assert back['bar'] and back['barText'] == 'Caleb ya manda.', f'{where}: al entrar {back}'
        page.click('#aeDiscussionSubmit'); page.wait_for_timeout(700); done = at(); shot('3-publicado')
        assert page.evaluate("window.__fake.posted") == [[2, 'Caleb ya manda.', None]] and done['said'] and done['count'] == '1 comentario', f'{where}: {done}'
        assert not page.errors, page.errors
        print('ok', where, flush=True)


def english():
    with fp.full_page(USER + DATA, width=390, height=844, touch=True, reduced_motion=True, admin_view=False, lang='en') as page:
        page.wait_for_timeout(500); shot, show, at, scroll = tools(page, '390-en')
        show(2); page.click('#aeDiscussionDown'); page.wait_for_timeout(400); assert at()['ask'] == 'Why not?', at()
        assert page.get_attribute('.cam-tv-send', 'aria-label') == 'Post my reason' and page.get_attribute('#camTvWhy textarea', 'aria-label').startswith('Why not? Comment on the Take:')
        page.click('#camTvWhy textarea'); page.wait_for_timeout(200); assert at()['ask'] == 'No shot, because…', at()
        page.keyboard.type('Too young'); page.click('.cam-tv-send'); page.wait_for_timeout(600); assert page.inner_text('#camTvSaid') == 'You said why ✓', page.inner_text('#camTvSaid')
        print('ok inglés', flush=True)


for w, d in ((390, True), (390, False), (320, True), (1366, True), (1366, False)): member(w, d)
for w, d in ((390, True), (320, False)): guest(w, d)
english()
print('take-dentro: todo bien')
