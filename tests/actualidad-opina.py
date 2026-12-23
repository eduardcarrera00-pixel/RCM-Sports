"""Actualidad de Inicio: la publicación más nueva en grande y con su pregunta (22 dic 2026).

  · solo la más nueva lleva la pregunta, y al llegar otra nota pasa a ser esa;
  · la pregunta sale del tipo de nota (notas del partido, Power Rankings, autor);
  · tocar una respuesta la marca y abre «Comenta por qué» en la misma tarjeta, con el cursor puesto;
  · lo escrito sobrevive a cambiar de respuesta, a los repintados y a tener que entrar en la cuenta;
  · el comentario empieza por la respuesta elegida y solo se publica al tocar «Publicar»;
  · al publicarlo, el cuadro se va y sale «¿Quieres leer la noticia entera?», que abre la noticia.

Uso: python3 -B tests/actualidad-opina.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
USER = "window.__fake.user=" + json.dumps({'id': '99999999-0000-4000-8000-000000000001', 'email': 'ana@example.test', 'user_metadata': {'username': 'ana_prueba'}}) + ";"

ASK = "() => ({lead: [...document.querySelectorAll('#camHomeJornada .cam-hj-news')].map(n => !!n.querySelector('.cam-hj-ask')), q: document.querySelector('.cam-hj-ask-q')?.textContent, title: document.querySelector('.is-lead .cam-hj-card-title')?.textContent, over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.cam-hj-ask-btn')].filter(b => b.getBoundingClientRect().height < 44).length})"

for width, dark in ((320, False), (390, True), (1366, True)):
    with fp.full_page(BASE, dark=dark, width=width) as page:
        st = page.evaluate(ASK)
        assert st['lead'] == [True, False, False, False], f'{width}: {st}'
        assert st['q'] == '¿Estás de acuerdo con Eduard?' and st['over'] <= 0 and not st['small'], f'{width}: {st}'
        # Llega una publicación nueva: ocupa la portada con la pregunta de su tipo.
        for title, author, q in (('Con diez, y el Barça ni lo notó: las notas del 3-0 a la Real Sociedad', 'Eduard Carrera', '¿Estás de acuerdo con las notas?'),
                                 ('Power Rankings NFL · Semana 14', 'Adrian Mendoza', '¿Cambiarías algo de este ranking?'),
                                 ('Otra nota', 'eduardcarrera00', '¿Estás de acuerdo?')):
            page.evaluate("async ([t, a]) => { window.__fake.tables.articles.unshift({...window.__fake.tables.articles[0], id: crypto.randomUUID(), title: t, author: a, created_at: new Date().toISOString()}); await loadArticlesFromStorage(); window.camHomeJornada?.refresh?.(); }", [title, author])
            page.wait_for_timeout(400)
            st = page.evaluate(ASK)
            assert st['title'] == title and st['q'] == q and st['lead'] == [True, False, False, False, False], f'{width}: {st}'
        assert not page.errors, page.errors

WHY = """() => { const f = document.querySelector('.cam-hj-why-field'), s = document.querySelector('.cam-hj-why-send'), nav = document.querySelector('body > nav.cam-mobile-bottom-nav');
  return {title: document.querySelector('.cam-hj-why-title')?.textContent, v: f?.value, ph: f?.placeholder, size: f && getComputedStyle(f).fontSize,
    pressed: [...document.querySelectorAll('.cam-hj-ask-btn')].map(b => b.getAttribute('aria-pressed')), modal: !articleModal.classList.contains('hidden'),
    login: !userAuthModal.classList.contains('hidden'), note: document.querySelector('.cam-hj-why-foot .cam-hj-ask-hint')?.textContent,
    clear: !s || !nav?.getBoundingClientRect().height || s.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top,
    over: document.documentElement.scrollWidth - innerWidth, h: s?.getBoundingClientRect().height, focus: document.activeElement?.className}; }"""
INSERTS = "() => window.__fake.calls.filter(c => c.table === 'comments' && c.op === 'insert').map(c => c.payload)"
REPAINT = "async () => { await loadArticlesFromStorage(); await window.camHomeJornada.refresh(); window.camHomeJornada.repaint(); }"

for width, dark, user in ((320, False, True), (390, True, False), (390, True, True), (1366, False, True)):
    who = f'{width} {"noche" if dark else "día"} {"con" if user else "sin"} sesión'
    with fp.full_page(BASE + (USER if user else ''), dark=dark, width=width) as page:
        def shot(name):
            if SHOTS: page.screenshot(path=str(SHOTS / f'{name}-{width}-{"noche" if dark else "dia"}.png'))
        assert page.evaluate(WHY)['title'] is None, who
        page.click('.cam-hj-ask-btn >> nth=0'); page.wait_for_timeout(700)
        st = page.evaluate(WHY)
        assert st['title'] == 'Comenta por qué' and st['pressed'] == ['true', 'false'] and not st['modal'], f'{who}: {st}'
        assert st['ph'] == 'No lo veo así porque…' and st['v'] == '' and st['size'] == '16px' and st['h'] >= 44, f'{who}: {st}'
        assert st['clear'] and st['over'] <= 0, f'{who}: {st}'
        # Elegir deja el cursor en el cuadro: se escribe sin tocar nada más.
        assert 'cam-hj-why-field' in st['focus'], f'{who}: {st}'
        shot('votar')
        if width == 390:
            # Al abrirse el teclado queda menos pantalla: «Publicar» sigue a la vista.
            size = page.viewport_size
            page.set_viewport_size({'width': width, 'height': 430}); page.wait_for_timeout(700)
            assert page.evaluate(WHY)['clear'] and page.evaluate("document.querySelector('.cam-hj-why-title').getBoundingClientRect().top") >= 0, f'{who}: {page.evaluate(WHY)}'
            shot('teclado')
            page.set_viewport_size(size); page.wait_for_timeout(300)
        # Vacío no se publica.
        page.click('.cam-hj-why-send'); page.wait_for_timeout(100)
        assert page.evaluate(WHY)['note'] == 'Escribe por qué antes de publicar.' and not page.evaluate(INSERTS), who
        # Un repintado mientras se escribe no quita el foco; después tampoco se pierde lo escrito.
        page.fill('.cam-hj-why-field', 'falta Pedri'); page.evaluate(REPAINT); page.wait_for_timeout(200)
        st = page.evaluate(WHY)
        assert st['v'] == 'falta Pedri' and 'cam-hj-why-field' in st['focus'], f'{who}: {st}'
        page.evaluate('document.activeElement.blur()'); page.wait_for_timeout(600); page.evaluate(REPAINT)
        page.click('.cam-hj-ask-btn >> nth=1'); page.wait_for_timeout(500)
        st = page.evaluate(WHY)
        assert st['v'] == 'falta Pedri' and st['pressed'] == ['false', 'true'] and st['ph'] == 'Estoy de acuerdo porque…', f'{who}: {st}'
        shot('escrito')
        page.click('.cam-hj-why-send'); page.wait_for_timeout(500)
        st, sent = page.evaluate(WHY), page.evaluate(INSERTS)
        if not user:
            assert st['login'] and st['v'] == 'falta Pedri' and not sent, f'{who}: {st} {sent}'
        else:
            assert len(sent) == 1 and sent[0]['body'] == 'De acuerdo: falta Pedri' and sent[0]['user_id'] and sent[0]['author'], f'{who}: {sent}'
            # El cuadro se va y la tarjeta invita a leer la noticia, que se abre desde el principio.
            assert st['title'] == '¿Quieres leer la noticia entera?' and st['v'] is None and st['clear'] and not st['modal'], f'{who}: {st}'
            shot('publicado')
            page.click('.cam-hj-why-send'); page.wait_for_timeout(500)
            assert page.evaluate(WHY)['modal'] and page.evaluate("document.activeElement.id !== 'commentText'"), who
            assert page.evaluate("document.querySelector('.is-lead .cam-hj-card-title').textContent === document.getElementById('modalTitle').textContent.trim()"), who
            shot('noticia')
        assert not page.errors, page.errors

# Si falla la red, lo escrito sigue ahí y se puede reintentar.
with fp.full_page(BASE + USER, dark=True) as page:
    page.click('.cam-hj-ask-btn >> nth=0'); page.keyboard.type('falta Pedri')
    page.evaluate("window.__fake.tableErrors = {comments: 'sin red'}"); page.click('.cam-hj-why-send'); page.wait_for_timeout(300)
    st = page.evaluate(WHY)
    assert st['note'] == 'No se pudo publicar. Inténtalo otra vez.' and st['v'] == 'falta Pedri', st
    page.evaluate("window.__fake.tableErrors = null"); page.click('.cam-hj-why-send'); page.wait_for_timeout(300)
    assert page.evaluate(WHY)['title'] == '¿Quieres leer la noticia entera?'
print('actualidad-opina: OK')
