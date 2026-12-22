"""Actualidad de Inicio: la publicación más nueva en grande y con su pregunta (22 dic 2026).

  · solo la más nueva lleva la pregunta, y al llegar otra nota pasa a ser esa;
  · la pregunta sale del tipo de nota (notas del partido, Power Rankings, autor);
  · tocar una respuesta abre los comentarios con la frase empezada, sin pisar lo ya escrito;
  · sin sesión, la frase espera y se ve el aviso para entrar; nunca se publica nada solo.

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
        assert st['lead'] == [True, False, False], f'{width}: {st}'
        assert st['q'] == '¿Estás de acuerdo con Eduard?' and st['over'] <= 0 and not st['small'], f'{width}: {st}'
        # Llega una publicación nueva: ocupa la portada con la pregunta de su tipo.
        for title, author, q in (('Con diez, y el Barça ni lo notó: las notas del 3-0 a la Real Sociedad', 'Eduard Carrera', '¿Estás de acuerdo con las notas?'),
                                 ('Power Rankings NFL · Semana 14', 'Adrian Mendoza', '¿Cambiarías algo de este ranking?'),
                                 ('Otra nota', 'eduardcarrera00', '¿Estás de acuerdo?')):
            page.evaluate("async ([t, a]) => { window.__fake.tables.articles.unshift({...window.__fake.tables.articles[0], id: crypto.randomUUID(), title: t, author: a, created_at: new Date().toISOString()}); await loadArticlesFromStorage(); window.camHomeJornada?.refresh?.(); }", [title, author])
            page.wait_for_timeout(400)
            st = page.evaluate(ASK)
            assert st['title'] == title and st['q'] == q and st['lead'] == [True, False, False], f'{width}: {st}'
        assert not page.errors, page.errors

for user in (False, True):
    with fp.full_page(BASE + (USER if user else ''), dark=True) as page:
        page.click('.cam-hj-ask-btn >> nth=0'); page.wait_for_timeout(600)
        st = page.evaluate("() => ({open: !articleModal.classList.contains('hidden'), v: commentText.value, focus: document.activeElement.id, form: commentForm.getClientRects().length, caret: commentText.selectionStart})")
        assert st['open'] and st['v'] == 'No lo veo así: ', st
        assert (st['focus'], st['form']) == (('commentText', 1) if user else ('commentAuthStatus', 0)), st
        if user:
            assert st['caret'] == len(st['v']), st
            if SHOTS: page.screenshot(path=str(SHOTS / 'opinar.png'))
            page.fill('#commentText', 'No lo veo así: falta Pedri'); page.evaluate('closeModal()'); page.wait_for_timeout(300)
            page.click('.cam-hj-ask-btn >> nth=1'); page.wait_for_timeout(400)
            assert page.input_value('#commentText') == 'No lo veo así: falta Pedri', 'pisó lo escrito'
        inserts = [c for c in page.evaluate('window.__fake.calls') if 'comments' in json.dumps(c) and 'insert' in json.dumps(c)]
        assert not inserts, inserts
print('actualidad-opina: OK')
