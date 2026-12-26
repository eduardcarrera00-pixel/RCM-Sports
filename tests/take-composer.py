"""«Publicar mi Take» más simple: deporte (Fútbol · NFL · Otros), título y Take,
dictar, «Mejorar» y guía rápida (14 dic 2026).

25 dic 2026 · Primero la frase: al abrir solo se ve el cuadro de la frase y «Siguiente»; después, la
frase en su boleto, el deporte, el porqué y, junto a «Publicar», que no se edita ni se borra; al
publicar, «Ya está dicho». Con el porqué ya escrito (borrador, o al volver de entrar) se sigue ahí.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red).

Cubre (assets/cam-take-composer.js y .css, free-takes.js, cam-take-dictado.js):
  · 390 y 320 px de día y de noche: hoja desde abajo, tres botones de deporte en una
    fila, nada desborda y «Publicar mi Take» se ve sin bajar; ordenador centrado;
  · «Otros»: 11 deportes y «Otro…» en tres columnas; Ciclismo → sport general y
    competición «Ciclismo»; Colegial → sport colegial; «Otro…» con nombre escrito;
    volver a Fútbol quita el deporte; la liga escrita para Fútbol no cuenta en «Otros»;
  · liga o competición plegada y opcional (solo Fútbol/NFL); sin liga se publica null;
  · un borrador de «Colegial» se recupera con su deporte;
  · avisos propios (sin burbujas del navegador) y sin pedir cuenta con el formulario
    a medias;
  · guía rápida «Qué pasará · Cuándo · Por qué»;
  · «Mejorar»: sin cuenta, versión ordenada en el navegador; con cuenta, la función
    cam-take-mejorar (simulada) con «Otra versión»; si no responde, la ordenada;
    «Usar esta versión» y «Deshacer»;
  · el dictado va en la barra del Take («Dictar»).

Uso: python3 -B tests/take-composer.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
PRE = BASE + "window.__camIntroTest=true;window.__fake.rpc.ae_post_free_take=()=>({data:'nuevo',error:null});"

LAYOUT = """() => {
  const d = document.getElementById('aeTakeComposerDialog'), f = document.getElementById('freeTakesForm');
  const r = n => n.getBoundingClientRect();
  const chips = [...f.querySelectorAll('.ae-take-kind label')].map(l => Math.round(r(l).top));
  const shell = d.querySelector('.ae-take-composer-shell');
  return {open: d.open, chips, oneRow: new Set(chips).size === 1, over: shell.scrollWidth - shell.clientWidth,
    sendBottom: Math.round(r(f.querySelector('.ae-take-composer-submit')).bottom), vh: innerHeight,
    dialog: {left: Math.round(r(d).left), width: Math.round(r(d).width), bottom: Math.round(r(d).bottom)}, vw: innerWidth,
    checked: f.querySelector('input[name=sport]:checked')?.value || null, others: !document.getElementById('camTcOthers').hidden,
    league: !f.querySelector('.cam-tc-league').hidden, dictar: f.querySelector('.cam-tc-tools .cam-dictado-label')?.textContent,
    improve: !!f.querySelector('.cam-tc-tools .cam-tc-improve'), steps: f.querySelectorAll('.cam-tc-step').length};
}"""
STATE = """() => { const f = document.getElementById('freeTakesForm');
  return {sport: f.elements.sport.value, checked: !!f.querySelector('input[name=sport]:checked'), comp: f.elements.competition.value,
    name: f.querySelector('.cam-tc-more .cam-tc-name').textContent, others: !document.getElementById('camTcOthers').hidden,
    own: !f.querySelector('.cam-tc-other-name').hidden, league: !f.querySelector('.cam-tc-league').hidden,
    leagueOpen: !document.getElementById('camTcLeague').hidden,
    pressed: [...f.querySelectorAll('.cam-tc-other[aria-pressed=true]')].map(b => b.textContent),
    status: document.getElementById('aeTakeComposerStatus').textContent}; }"""


SEEN = """() => {
  const d = document.getElementById('aeTakeComposerDialog'), seen = n => !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
  const parts = {frase: '[name=title]', boleto: '.cam-tc-boleto', deporte: '.cam-tc-sports', porque: '#aeTakeBody', guia: '.cam-tc-guide', aviso: '.cam-tc-aviso', borrador: '.ae-draft-tools',
    siguiente: '.cam-tc-next', publicar: '.ae-take-composer-submit', listo: '.cam-tc-fin', otro: '.cam-tc-otro', mejorar: '.cam-tc-improve', dictar: '.cam-dictado-btn'};
  return {paso: d.dataset.paso, h2: document.getElementById('aeTakeComposerTitle').textContent, ve: Object.keys(parts).filter(k => seen(d.querySelector(parts[k]))), en: d.querySelector('.cam-dictado').closest('.ae-take-field').className.includes('title') ? 'frase' : 'porque',
    boleto: d.querySelector('.cam-tc-boleto-frase').textContent, foco: document.activeElement.name || document.activeElement.id, status: document.getElementById('aeTakeComposerStatus').textContent};
}"""
FIRST = ['frase', 'siguiente', 'dictar']
SECOND = ['boleto', 'deporte', 'porque', 'guia', 'aviso', 'borrador', 'publicar', 'mejorar', 'dictar']


def rest(page, title='Los Lions llegan al Super Bowl'):
    # Del primer paso al resto del formulario.
    page.fill('#aeTakeTitle', title); page.press('#aeTakeTitle', 'Enter'); page.wait_for_timeout(150)


def phone(width, dark):
    where = f'{width}px {"noche" if dark else "día"}'
    with fp.full_page(PRE, dark=dark, width=width, height=844) as page:
        page.evaluate("window.aeOpenTakeComposer()")
        page.wait_for_timeout(700)
        s = page.evaluate(SEEN)
        assert s['paso'] == 'frase' and s['ve'] == FIRST and s['h2'] == '¿Qué crees que va a pasar?' and s['foco'] == 'title' and s['status'] == '', f'{where}: primer paso {s}'
        r = page.evaluate("() => { const d = document.getElementById('aeTakeComposerDialog').getBoundingClientRect(), n = document.querySelector('.cam-tc-next').getBoundingClientRect(); return [Math.round(d.bottom), Math.round(n.bottom), innerHeight, d.height]; }")
        assert r[0] == r[2] and r[1] <= r[2] and r[3] < r[2] * .6, f'{where}: hoja del primer paso {r}'
        if SHOTS: page.screenshot(path=str(SHOTS / f'composer-frase-{width}-{"noche" if dark else "dia"}.png'))
        rest(page)
        s = page.evaluate(SEEN)
        assert s['paso'] == 'remate' and s['ve'] == SECOND and s['boleto'] == 'Los Lions llegan al Super Bowl' and s['en'] == 'porque' and 'iniciar sesión' in s['status'], f'{where}: segundo paso {s}'
        st = page.evaluate(LAYOUT)
        assert st['open'] and st['oneRow'] and st['over'] <= 0, f'{where}: maqueta {st}'
        assert st['sendBottom'] <= st['vh'] and st['dialog']['bottom'] == st['vh'] and st['dialog']['width'] == st['vw'], f'{where}: hoja {st}'
        assert st['checked'] is None and not st['others'] and not st['league'], f'{where}: inicio {st}'
        assert st['dictar'] == 'Dictar' and st['improve'] and st['steps'] == 3, f'{where}: barra {st}'
        if SHOTS: page.screenshot(path=str(SHOTS / f'composer-{width}-{"noche" if dark else "dia"}.png'))
        # «Otros» abre la lista en tres columnas.
        page.click('.cam-tc-more')
        page.wait_for_timeout(150)
        cols = page.evaluate("() => { const b = [...document.querySelectorAll('.cam-tc-other')]; return {n: b.length, xs: new Set(b.map(x => Math.round(x.getBoundingClientRect().left))).size, over: document.querySelector('.ae-take-composer-shell').scrollWidth - document.querySelector('.ae-take-composer-shell').clientWidth}; }")
        assert cols == {'n': 12, 'xs': 3, 'over': 0}, f'{where}: lista {cols}'
        if SHOTS: page.screenshot(path=str(SHOTS / f'composer-otros-{width}-{"noche" if dark else "dia"}.png'))
        assert not page.errors, f'{where}: errores {page.errors}'
        print('ok', where)


for width in (390, 320):
    for dark in (False, True):
        phone(width, dark)

# Deportes, liga y publicar.
with fp.full_page(PRE, dark=True, width=390, height=844) as page:
    page.evaluate("window.aeOpenTakeComposer()")
    page.wait_for_timeout(600)
    rest(page, 'Pogačar gana el Tour')
    page.click('.cam-tc-more'); page.wait_for_timeout(100)
    page.click('.cam-tc-other[data-other="Ciclismo"]'); page.wait_for_timeout(100)
    st = page.evaluate(STATE)
    assert st['sport'] == 'general' and st['comp'] == 'Ciclismo' and st['name'] == 'Ciclismo' and not st['others'] and not st['league'], f'ciclismo {st}'
    focused = page.evaluate("document.activeElement?.name")
    assert focused == 'body', f'foco tras elegir: {focused}'
    page.click('.cam-tc-more'); page.wait_for_timeout(100)
    assert page.evaluate(STATE)['others'] and page.evaluate(STATE)['pressed'] == ['Ciclismo'], 'reabrir la lista'
    page.click('.cam-tc-other[data-other="Colegial"]'); page.wait_for_timeout(100)
    st = page.evaluate(STATE)
    assert st['sport'] == 'colegial' and st['comp'] == 'Fútbol americano colegial' and st['name'] == 'Colegial', f'colegial {st}'
    page.click('.cam-tc-more'); page.wait_for_timeout(100)
    page.click('.cam-tc-other[data-other=""]'); page.wait_for_timeout(100)
    st = page.evaluate(STATE)
    assert st['sport'] == 'general' and st['comp'] == '' and st['own'] and st['others'], f'otro {st}'
    page.fill('.cam-tc-other-name input', 'Lucha libre'); page.wait_for_timeout(100)
    st = page.evaluate(STATE)
    assert st['comp'] == 'Lucha libre' and st['name'] == 'Lucha libre' and st['pressed'] == ['Otro…'], f'otro escrito {st}'
    # Volver a Fútbol quita el deporte; la liga es opcional y plegada.
    page.click('#freeTakesForm input[name=sport][value=football] + span'); page.wait_for_timeout(100)
    st = page.evaluate(STATE)
    assert st['sport'] == 'football' and st['comp'] == '' and st['name'] == 'Otros' and not st['others'] and st['league'] and not st['leagueOpen'], f'a fútbol {st}'
    page.click('.cam-tc-league-toggle'); page.wait_for_timeout(100)
    assert page.evaluate("document.activeElement?.name") == 'competition' and page.evaluate(STATE)['leagueOpen'], 'abrir liga'
    page.keyboard.type('LaLiga')
    # La liga de Fútbol no cuenta como deporte de «Otros».
    page.click('.cam-tc-more'); page.wait_for_timeout(100)
    st = page.evaluate(STATE)
    assert st['sport'] == 'general' and st['comp'] == '' and st['others'] and not st['league'], f'liga a otros {st}'
    # Sin elegir deporte en «Otros» no se publica (ni se pide cuenta).
    page.fill('#aeTakeBody', 'Pogačar gana el Tour de Francia 2027 porque nadie le aguanta en la montaña.')
    page.click('.ae-take-composer-submit'); page.wait_for_timeout(200)
    st = page.evaluate(STATE)
    calls = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_free_take').length")
    assert 'elige de qué deporte' in st['status'] and calls == 0 and page.evaluate("document.getElementById('aeTakeComposerDialog').open"), f'aviso otros {st}'
    page.click('.cam-tc-other[data-other="Ciclismo"]'); page.wait_for_timeout(100)
    page.evaluate("window.__fake.user = {id: '11111111-1111-4111-8111-111111111111', user_metadata: {username: 'probador'}}")
    page.click('.ae-take-composer-submit'); page.wait_for_timeout(400)
    sent = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_free_take').map(c => c.args)")
    assert sent == [{'p_sport': 'general', 'p_competition': 'Ciclismo', 'p_title': 'Pogačar gana el Tour',
                     'p_body': 'Pogačar gana el Tour de Francia 2027 porque nadie le aguanta en la montaña.'}], f'publicar otros {sent}'
    st = page.evaluate(STATE)
    assert not st['checked'] and st['name'] == 'Otros' and not st['others'] and page.evaluate("document.querySelector('input[data-cam-otros]').value") == 'general', f'tras publicar {st}'
    # Publicado: el Take en su boleto y dos salidas; «Escribir otro» vuelve a la frase, vacía.
    s = page.evaluate(SEEN)
    assert s['paso'] == 'listo' and s['ve'] == ['boleto', 'listo', 'otro'] and s['h2'] == 'Ya está dicho' and s['boleto'] == 'Pogačar gana el Tour' and 'publicado' in s['status'], f'publicado {s}'
    page.click('.cam-tc-otro'); page.wait_for_timeout(150)
    s = page.evaluate(SEEN)
    assert s['ve'] == FIRST and s['foco'] == 'title' and page.input_value('#aeTakeTitle') == '' and s['status'] == '', f'escribir otro {s}'
    rest(page, 'El América es campeón')
    # Fútbol sin liga: la competición va vacía (el servidor pone «Fútbol»).
    page.click('#freeTakesForm input[name=sport][value=football] + span')
    page.fill('#aeTakeBody', 'El América gana la Liguilla este diciembre con gol de Henry Martín.')
    page.click('.ae-take-composer-submit'); page.wait_for_timeout(400)
    sent = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_free_take').map(c => [c.args.p_sport, c.args.p_competition])")
    assert sent[-1] == ['football', None], f'fútbol sin liga {sent}'
    # Frase corta: aviso propio, y no se pasa de ahí. «Listo» cierra.
    page.click('.cam-tc-otro'); page.wait_for_timeout(150)
    page.fill('#aeTakeTitle', 'Sí'); page.click('.cam-tc-next'); page.wait_for_timeout(200)
    s = page.evaluate(SEEN)
    assert s['paso'] == 'frase' and 'una frase' in s['status'] and s['foco'] == 'title', f'aviso frase {s}'
    # «Cambiar» vuelve a la frase con lo escrito, y una frase pegada en varias líneas queda en una.
    page.fill('#aeTakeTitle', 'Los Lions\nllegan al Super Bowl'); page.click('.cam-tc-next'); page.wait_for_timeout(150)
    assert page.evaluate(SEEN)['boleto'] == 'Los Lions llegan al Super Bowl', page.evaluate(SEEN)
    page.click('.cam-tc-cambiar'); page.wait_for_timeout(150)
    s = page.evaluate(SEEN)
    assert s['paso'] == 'frase' and s['en'] == 'frase' and page.input_value('#aeTakeTitle') == 'Los Lions llegan al Super Bowl', f'cambiar {s}'
    # Sin el porqué no se publica.
    page.click('.cam-tc-next'); page.click('#freeTakesForm input[name=sport][value=nfl] + span')
    before = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_free_take').length")
    page.click('.ae-take-composer-submit'); page.wait_for_timeout(200)
    s = page.evaluate(SEEN)
    assert 'por qué lo crees' in s['status'] and s['foco'] == 'body' and page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_free_take').length") == before, f'aviso porqué {s}'
    assert not page.errors, page.errors
    print('ok deportes, liga, avisos y publicar')

# Un borrador de «Colegial» vuelve con su deporte; las ideas del duelo siguen poniendo Fútbol.
with fp.full_page(PRE, dark=False, width=390, height=844) as page:
    page.evaluate("""() => { const f = document.getElementById('freeTakesForm');
      f.elements.competition.value = 'Fútbol americano colegial'; f.elements.title.value = 'Ohio State campeón'; f.elements.body.value = 'Ohio State gana el campeonato nacional.'; }""")
    page.evaluate("window.aeOpenTakeComposer()")
    page.wait_for_timeout(500)
    st = page.evaluate(STATE)
    assert st['sport'] == 'colegial' and st['checked'] and st['name'] == 'Colegial' and not st['others'], f'borrador colegial {st}'
    assert page.evaluate(SEEN)['paso'] == 'remate', 'un borrador con su porqué sigue donde estaba'
    page.click('#aeTakeComposerClose'); page.wait_for_timeout(200)
    page.evaluate("() => { if (document.getElementById('aeTakeComposerDialog').open) document.getElementById('aeTakeComposerDialog').close(); document.getElementById('freeTakesForm').reset(); }")
    page.wait_for_timeout(100)
    page.evaluate("window.aeOpenTakeComposer('Fútbol', {competition: 'LaLiga', title: 'Barcelona gana por 2 goles o más'})")
    page.wait_for_timeout(500)
    st = page.evaluate(STATE)
    assert st['sport'] == 'football' and st['comp'] == 'LaLiga' and st['league'] and st['leagueOpen'] and st['name'] == 'Otros', f'idea del duelo {st}'
    assert page.evaluate("document.activeElement?.name") == 'body', 'foco en el Take tras la idea'
    assert not page.errors, page.errors
    print('ok borrador e ideas del duelo')

# Guía rápida y «Mejorar».
AI = {'ok': True, 'titulo': 'El Barça ganará la Champions 2026-27', 'texto': 'El Barça ganará la Champions 2026-27, y no solo por su ataque: Flick por fin le dio una defensa.', 'quedan': 5}
with fp.full_page(PRE, dark=True, width=390, height=844) as page:
    page.evaluate("window.aeOpenTakeComposer('Fútbol')")
    page.wait_for_timeout(500)
    page.evaluate("document.getElementById('aeTakeComposerDialog').dataset.paso = 'remate'")   # aquí, el porqué sin frase
    steps = lambda: page.evaluate("[...document.querySelectorAll('.cam-tc-step')].map(s => s.classList.contains('is-done'))")
    assert steps() == [False, False, False], 'guía vacía'
    page.fill('#aeTakeBody', 'bueno pues el barca ganara la champions')
    assert steps() == [True, False, True], f'guía 1 {steps()}'
    page.fill('#aeTakeBody', 'bueno pues el barca ganara la champions el 2026 2027 porque flick por fin le dio defensa defensa')
    assert steps() == [True, True, True], f'guía 2 {steps()}'
    # Sin cuenta: versión ordenada en el navegador, sin pedir entrar.
    page.click('.cam-tc-improve'); page.wait_for_timeout(300)
    box = page.evaluate("() => ({text: document.querySelector('.cam-tc-better').innerText, buttons: [...document.querySelectorAll('.cam-tc-better button')].map(b => b.textContent), auth: !!document.getElementById('aeAuthPublishHint') && !document.getElementById('aeAuthPublishHint').hidden, open: document.getElementById('aeTakeComposerDialog').open})")
    assert 'El Barça ganara la Champions el 2026 2027 porque Flick por fin le dio defensa.' in box['text'], f'ordenada {box}'
    assert box['buttons'] == ['Usar esta versión', 'Dejar el mío'] and box['open'], f'botones ordenada {box}'
    page.click('.cam-tc-better .is-primary'); page.wait_for_timeout(150)
    vals = page.evaluate("() => { const f = document.getElementById('freeTakesForm'); return [f.elements.title.value, f.elements.body.value]; }")
    assert vals[1] == 'El Barça ganara la Champions el 2026 2027 porque Flick por fin le dio defensa.' and vals[0].startswith('El Barça ganara la Champions'), f'usada {vals}'
    page.click('.cam-tc-better .is-quiet'); page.wait_for_timeout(150)
    vals = page.evaluate("() => { const f = document.getElementById('freeTakesForm'); return [f.elements.title.value, f.elements.body.value, document.querySelector('.cam-tc-better').hidden]; }")
    assert vals == ['', 'bueno pues el barca ganara la champions el 2026 2027 porque flick por fin le dio defensa defensa', True], f'deshacer {vals}'
    # Con cuenta: la función (simulada), con «Otra versión».
    sent = []
    def fn(route):
        sent.append(json.loads(route.request.post_data or '{}'))
        route.fulfill(status=200, content_type='application/json', body=json.dumps(AI))
    page.route('**/functions/v1/cam-take-mejorar', fn)
    page.evaluate("""() => { window.__fake.user = {id: '11111111-1111-4111-8111-111111111111'};
      db.auth.getSession = async () => ({data: {session: {user: window.__fake.user, access_token: 'token-de-prueba'}}, error: null}); }""")
    page.click('.cam-tc-improve'); page.wait_for_timeout(500)
    if SHOTS:
        page.evaluate("document.querySelector('.cam-tc-better').scrollIntoView({block:'center'})"); page.wait_for_timeout(100)
        page.screenshot(path=str(SHOTS / 'composer-mejorar-390-noche.png'))
    box = page.evaluate("[...document.querySelectorAll('.cam-tc-better button')].map(b => b.textContent)")
    assert box == ['Usar esta versión', 'Otra versión', 'Dejar el mío'], f'botones IA {box}'
    assert sent and sent[0]['deporte'] == 'Fútbol' and sent[0]['otra'] is False and sent[0]['texto'].startswith('bueno pues'), f'petición {sent}'
    page.click('.cam-tc-better button:has-text("Otra versión")'); page.wait_for_timeout(500)
    assert len(sent) == 2 and sent[1]['otra'] is True and sent[1]['anterior'] == AI['texto'], f'otra versión {sent[1:]}'
    page.click('.cam-tc-better .is-primary'); page.wait_for_timeout(150)
    vals = page.evaluate("() => { const f = document.getElementById('freeTakesForm'); return [f.elements.title.value, f.elements.body.value]; }")
    assert vals == [AI['titulo'], AI['texto']], f'usar IA {vals}'
    # Si la función no responde, la versión ordenada (sin «Otra versión»).
    page.unroute('**/functions/v1/cam-take-mejorar')
    page.route('**/functions/v1/cam-take-mejorar', lambda r: r.fulfill(status=404, content_type='application/json', body='{}'))
    page.fill('#aeTakeBody', 'los chiefs no llegan a playoffs porque mahomes esta lesionado')
    page.click('.cam-tc-improve'); page.wait_for_timeout(400)
    box = page.evaluate("() => ({text: document.querySelector('.cam-tc-better').innerText, buttons: [...document.querySelectorAll('.cam-tc-better button')].map(b => b.textContent), busy: document.querySelector('.cam-tc-improve').disabled})")
    assert 'Los Chiefs no llegan a playoffs porque Mahomes esta lesionado.' in box['text'] and box['buttons'] == ['Usar esta versión', 'Dejar el mío'] and not box['busy'], f'respaldo {box}'
    assert not page.errors, page.errors
    print('ok guía rápida y Mejorar')

# Sin máximo de caracteres (14 dic): ni maxlength ni contador; un Take largo se publica entero.
# «Mejorar» con IA llega hasta 6.000 caracteres; más largo, se ordena aquí sin llamar a la función.
# Solo queda el tope de seguridad de 50.000 (el mismo de la base de datos).
with fp.full_page(PRE, dark=True, width=390, height=844) as page:
    page.evaluate("window.aeOpenTakeComposer('NFL')")
    page.wait_for_timeout(500)
    attrs = page.evaluate("() => ({max: document.getElementById('aeTakeBody').getAttribute('maxlength'), count: !!document.querySelector('.cam-tc-count'), tools: [...document.querySelectorAll('.cam-tc-tools button')].map(b => b.className)})")
    assert attrs['max'] is None and not attrs['count'] and any('cam-tc-improve' in c for c in attrs['tools']), f'sin tope ni contador {attrs}'
    sent = []
    def fn2(route):
        sent.append(json.loads(route.request.post_data or '{}'))
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'titulo': 'Los Lions al Super Bowl', 'texto': 'Los Lions llegan al Super Bowl. ' * 90, 'quedan': 4}))
    page.route('**/functions/v1/cam-take-mejorar', fn2)
    page.evaluate("""() => { window.__fake.user = {id: '11111111-1111-4111-8111-111111111111', user_metadata: {username: 'probador'}};
      db.auth.getSession = async () => ({data: {session: {user: window.__fake.user, access_token: 'token-de-prueba'}}, error: null}); }""")
    mid = ('Los Lions llegan al Super Bowl porque su defensa por fin aguanta en enero. ' * 40).strip()  # ≈3.000
    rest(page)
    page.fill('#aeTakeBody', mid)
    assert len(page.evaluate("document.getElementById('aeTakeBody').value")) == len(mid) > 1800, 'texto de 3.000 entero'
    page.click('.cam-tc-improve'); page.wait_for_timeout(500)
    assert len(sent) == 1 and sent[0]['texto'] == mid, f'mejora de 3.000 {len(sent)}'
    page.click('.cam-tc-better .is-quiet'); page.wait_for_timeout(150)
    long_text = '\n\n'.join(['Los Lions llegan al Super Bowl porque Goff juega el mejor año de su carrera y la defensa aguanta. ' * 15] * 7).strip()  # ≈10.000
    page.fill('#aeTakeBody', long_text)
    page.click('.cam-tc-improve'); page.wait_for_timeout(400)
    box = page.evaluate("() => ({text: document.querySelector('.cam-tc-better').innerText, buttons: [...document.querySelectorAll('.cam-tc-better button')].map(b => b.textContent)})")
    assert len(sent) == 1 and 'muy largo' in box['text'] and box['buttons'] == ['Usar esta versión', 'Dejar el mío'], f'largo sin IA {box["buttons"]} {len(sent)}'
    page.click('.cam-tc-better .is-quiet'); page.wait_for_timeout(150)
    page.click('.ae-take-composer-submit'); page.wait_for_timeout(500)
    posted = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_free_take').map(c => c.args.p_body)")
    assert posted == [long_text] and len(long_text) > 9000, f'publicado entero {[len(p) for p in posted]}'
    # Más de 50.000: aviso claro y no se manda.
    page.click('.cam-tc-otro'); page.wait_for_timeout(150)
    rest(page, 'Un Take enorme')
    page.click('#freeTakesForm input[name=sport][value=nfl] + span')
    page.evaluate("document.getElementById('aeTakeBody').value = 'x '.repeat(26000); document.getElementById('aeTakeBody').dispatchEvent(new Event('input', {bubbles: true}))")
    page.click('.ae-take-composer-submit'); page.wait_for_timeout(300)
    calls = page.evaluate("window.__fake.calls.filter(c => c.rpc === 'ae_post_free_take').length")
    assert calls == 1 and 'demasiado largo' in page.evaluate(STATE)['status'], f'tope de seguridad {calls} {page.evaluate(STATE)}'
    assert not page.errors, page.errors
    print('ok sin máximo de caracteres')

with fp.full_page(PRE, dark=False, width=1366, height=900) as page:
    page.evaluate("window.aeOpenTakeComposer('NFL')")
    page.wait_for_timeout(600)
    assert page.evaluate(SEEN)['ve'] == FIRST, page.evaluate(SEEN)
    rest(page)
    st = page.evaluate(LAYOUT)
    d = st['dialog']
    assert st['checked'] == 'nfl' and st['league'] and d['width'] <= 560 and abs(d['left'] - (st['vw'] - d['width']) / 2) <= 2 and st['sendBottom'] <= st['vh'], f'ordenador {st}'
    if SHOTS: page.screenshot(path=str(SHOTS / 'composer-1366-dia.png'))
    assert not page.errors, page.errors
    print('ok 1366')

# Dictar la frase: una sola frase se queda de frase; si se dicen varias, la primera, y todo va al porqué.
SPEECH = """window.SpeechRecognition = window.webkitSpeechRecognition = class {
  start() { window.__rec = this; } stop() { this.onend?.(); }
  say(text) { const r = [{transcript: text}]; r.isFinal = true; this.onresult({results: [r]}); } };"""
with fp.full_page(PRE + SPEECH, dark=True, width=390, height=844, touch=True) as page:
    page.locator('.cam-ag-mic').first.click(); page.wait_for_timeout(500)
    s = page.evaluate(SEEN)
    assert s['paso'] == 'frase' and s['foco'] != 'title' and page.evaluate("camTakeDictation.listening"), f'dictar desde Inicio {s}'
    page.evaluate("__rec.say('los lions llegan al super bowl')"); page.click('.cam-dictado-btn'); page.wait_for_timeout(100)
    assert [page.input_value('#aeTakeTitle'), page.input_value('#aeTakeBody')] == ['Los lions llegan al super bowl', ''], 'una frase'
    page.fill('#aeTakeTitle', ''); page.click('.cam-dictado-btn')
    page.evaluate("__rec.say('Los Lions llegan al Super Bowl. Su defensa por fin aguanta en enero')")
    page.click('.cam-tc-next'); page.wait_for_timeout(150)   # sigue sin parar el dictado
    s = page.evaluate(SEEN)
    assert s['paso'] == 'remate' and s['boleto'] == 'Los Lions llegan al Super Bowl' and page.input_value('#aeTakeBody') == 'Los Lions llegan al Super Bowl. Su defensa por fin aguanta en enero.', f'varias frases {s}'
    page.click('.cam-dictado-btn'); page.evaluate("__rec.say('y goff está en su mejor año')"); page.click('.cam-dictado-btn'); page.wait_for_timeout(100)
    assert page.input_value('#aeTakeBody').endswith('en enero. y goff está en su mejor año.'), page.input_value('#aeTakeBody')
    assert not page.errors, page.errors
    print('ok dictado')

# Con el teclado del teléfono, la hoja se apoya en él y «Siguiente» sigue a la vista (visualViewport simulado).
with fp.full_page(PRE, dark=True, width=390, height=844, touch=True) as page:
    page.evaluate("window.aeOpenTakeComposer()"); page.wait_for_timeout(500)
    kb = """h => { const v = window.visualViewport; Object.defineProperty(v, 'height', {value: h, configurable: true}); v.dispatchEvent(new Event('resize'));
      return [Math.round(document.getElementById('aeTakeComposerDialog').getBoundingClientRect().bottom), Math.round(document.querySelector('.cam-tc-next').getBoundingClientRect().bottom), Math.round(document.getElementById('aeTakeTitle').getBoundingClientRect().top)]; }"""
    up, down = page.evaluate(kb, 500), page.evaluate(kb, 844)
    assert up[0] == 500 and up[1] <= 500 and up[2] > 0 and down[0] == 844, f'teclado {up} {down}'
    print('ok teclado')

print('PASS: «Publicar mi Take» con deporte, título y Take; Otros, Mejorar y guía rápida.')
