"""Archivo de noticias («Ver todas»), 22 dic 2026, pedido de Eduard: que se vea mejor y más ordenado.

  · la más nueva en grande, con resumen; las demás en lista, por mes, de la más nueva a la más antigua;
  · la portada va entera (16:9) y llena su hueco, sin foto a medias;
  · dentro de un deporte no se repite el deporte; en «Todas», sí se dice;
  · teléfono: pantalla completa y sin desborde; al abrir, el foco va al título (ni aro en la × ni teclado);
  · buscar quita la nota principal y enseña el recuento; Picks solo sale si tiene notas;
  · tocar una nota la abre y cierra el archivo; «Ver más noticias» trae el resto;
  · al cerrar la nota (×, Escape o «atrás») se vuelve al mismo punto, con la búsqueda y las que ya se
    habían cargado; con otro «atrás» se cierra la lista. Una nota abierta fuera de la lista no la abre.

Uso: python3 -B tests/archivo-noticias.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
COVER = 'https://camsports.github.io/assets/notas/united-descenso-20261221/web.jpg'
ROWS = [('NFL', '2026-12-17', 'Power Rankings NFL · Semana 14'),
        ('Fútbol', '2026-12-21', 'El descenso sí es una posibilidad real para el United'),
        ('NFL', '2026-12-14', 'Soldier Field, enero y una ciudad encendida: por qué para Chicago significa más el #1 de la NFC')]
ROWS += [('NFL', f'2026-11-{28 - n:02d}', f'Power Rankings NFL Semana {n}') for n in range(1, 12)]
ROWS += [('Fútbol', f'2026-10-{28 - n:02d}', f'Nota de fútbol {n}') for n in range(1, 9)]
DATA = "window.__camIntroTest=true;window.__fake.tables={articles:" + json.dumps([
    {'id': f'a{i:07d}-0000-4000-8000-000000000000', 'title': t, 'category': c, 'author': 'Eduard Carrera', 'image': COVER,
     'summary': f'Resumen {i}', 'body': '<p>Texto de la nota.</p>', 'featured': False, 'created_at': d + 'T17:00:00+00:00', 'is_public': True,
     'image_focus_x': 50, 'image_focus_y': 50, 'image_zoom_pct': 100} for i, (c, d, t) in enumerate(ROWS)], ensure_ascii=False) + "};"
STATE = """() => {
  const d = document.getElementById('aeNewsArchiveDialog'), box = n => n.getBoundingClientRect(), r = box(d);
  const seen = [...d.querySelectorAll('button, input')].filter(n => n.getClientRects().length);
  return {
    open: d.open, title: document.getElementById('aeNewsArchiveTitle').textContent, focus: document.activeElement?.id,
    full: r.left === 0 && r.top === 0 && Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight,
    leads: [...d.querySelectorAll('.is-lead')].map(n => n.querySelector('h3').textContent), summaries: d.querySelectorAll('.ae-news-archive-card-summary').length,
    months: [...d.querySelectorAll('.ae-news-archive-month')].map(m => [m.querySelector('h3').textContent, m.querySelectorAll('li').length]),
    dates: [...d.querySelectorAll('.ae-news-archive-card-meta')].map(n => n.textContent),
    covers: [...d.querySelectorAll('.ae-news-archive-card-media')].every(m => { const b = box(m), i = box(m.querySelector('img')); return Math.abs(b.width / b.height - 16 / 9) < .03 && Math.abs(i.width - b.width) < 1 && Math.abs(i.height - b.height) < 1; }),
    chips: [...d.querySelectorAll('[data-ae-archive-filter]')].filter(b => b.getClientRects().length).map(b => b.textContent),
    small: seen.filter(n => box(n).height < 44).map(n => n.id || n.textContent), over: d.scrollWidth - d.clientWidth,
    count: document.getElementById('aeNewsArchiveStatus').getBoundingClientRect().height > 4, more: document.getElementById('aeNewsArchiveMore').getClientRects().length > 0
  };
}"""

def open_archive(page, category):
    page.evaluate("c => window.aeOpenNewsArchive(c)", category); page.wait_for_timeout(500)
    return page.evaluate(STATE)

for width, dark in ((320, False), (390, True), (1366, False)):
    phone = width < 760
    with fp.full_page(DATA, dark=dark, width=width, touch=phone) as page:
        page.route('https://camsports.github.io/**', lambda r: r.fulfill(status=200, content_type='image/jpeg', body=(ROOT / COVER.split('github.io/')[1]).read_bytes()))
        page.evaluate("() => filterByCategory('NFL')"); page.wait_for_timeout(600)
        st, where = open_archive(page, 'NFL'), f'{width} NFL'
        assert st['open'] and st['full'] == phone, f'{where}: {st}'
        assert st['title'] == ('Noticias de NFL' if phone else 'Todas las noticias'), f'{where}: {st["title"]}'
        assert st['focus'] == 'aeNewsArchiveTitle', f'{where}: foco {st["focus"]}'
        assert st['leads'] == ['Power Rankings NFL · Semana 14'] and st['summaries'] == 1, f'{where}: {st["leads"]}'
        assert st['months'] == [['Diciembre 2026', 1], ['Noviembre 2026', 11]], f'{where}: {st["months"]}'
        assert st['dates'][:3] == ['17 dic 2026', '14 dic', '27 nov'], f'{where}: {st["dates"][:3]}'
        assert st['covers'] and st['over'] <= 0 and not st['small'], f'{where}: {st}'
        assert not st['more'], f'{where}: «Ver más noticias» sin más notas'
        if SHOTS: page.screenshot(path=str(SHOTS / f'archivo-{width}.png'))
        page.click('#aeNewsArchiveClose')
        st, where = open_archive(page, 'Todas'), f'{width} Todas'
        assert st['chips'] == ['Todas', 'NFL', 'Fútbol'], f'{where}: {st["chips"]}'
        assert st['dates'][:2] == ['Fútbol · 21 dic 2026', 'NFL · 17 dic'], f'{where}: {st["dates"][:2]}'
        assert st['more'] and not st['count'] and len(st['dates']) == 18, f'{where}: {st}'
        assert st['covers'] and st['over'] <= 0 and not st['small'], f'{where}: {st}'
        page.click('#aeNewsArchiveMore'); page.wait_for_timeout(200)
        st = page.evaluate(STATE)
        assert len(st['dates']) == len(ROWS) and not st['more'], f'{where}: ver más {len(st["dates"])}'
        page.fill('#aeNewsArchiveSearch', 'futbol 3'); page.wait_for_timeout(200)
        st = page.evaluate(STATE)
        assert not st['leads'] and st['months'] == [['Octubre 2026', 1]] and st['count'], f'{where}: buscar {st}'
        page.locator('.ae-news-archive-card-link').first.click(); page.wait_for_timeout(500)
        assert page.evaluate("() => !document.getElementById('aeNewsArchiveDialog').open && document.getElementById('modalTitle').textContent") == 'Nota de fútbol 3', f'{where}: abrir'
        # Volver a la lista donde estaba.
        PLACE = "() => { const d = document.getElementById('aeNewsArchiveDialog'); return [d.open, Math.round(d.scrollTop), d.querySelectorAll('.ae-news-archive-card').length, document.getElementById('articleModal').classList.contains('hidden')]; }"
        page.evaluate("() => closeModal()"); page.wait_for_timeout(200)
        st = page.evaluate(STATE)
        assert st['open'] and st['months'] == [['Octubre 2026', 1]] and page.input_value('#aeNewsArchiveSearch') == 'futbol 3', f'{where}: volver a la búsqueda {st}'
        page.click('#aeNewsArchiveClose')
        open_archive(page, 'Todas'); page.click('#aeNewsArchiveMore'); page.wait_for_timeout(150)
        for close in ('boton', 'escape', 'atras'):
            card = page.locator('.ae-news-archive-card-link').nth(16); card.scroll_into_view_if_needed(); page.wait_for_timeout(120)
            before = page.evaluate(PLACE); assert before[0] and before[1] > 100 and before[2] == len(ROWS), f'{where}: {before}'
            card.click(); page.wait_for_timeout(350)
            assert page.evaluate(PLACE)[0::3] == [False, False], f'{where} {close}: abrir'
            if close == 'boton': page.locator('.ae-article-mobile-close:visible, .ae-article-floating-close:visible').first.click()
            elif close == 'escape': page.keyboard.press('Escape')
            else: page.go_back()
            page.wait_for_timeout(350)
            assert page.evaluate(PLACE) == [True, *before[1:3], True], f'{where} {close}: {before} → {page.evaluate(PLACE)}'
            assert page.evaluate("() => document.activeElement.id") == 'aeNewsArchiveTitle' and 'article=' not in page.url, f'{where} {close}: {page.url}'
        # Con teclado, el foco vuelve a la nota.
        page.locator('.ae-news-archive-card-link').nth(16).focus(); page.keyboard.press('Enter'); page.wait_for_timeout(350)
        page.keyboard.press('Escape'); page.wait_for_timeout(350)
        assert page.evaluate("() => [...document.querySelectorAll('.ae-news-archive-card-link')].indexOf(document.activeElement)") == 16, f'{where}: foco con teclado'
        # «Atrás» y «adelante» no dejan una nota tapada por la lista.
        page.go_back(); page.wait_for_timeout(350)
        assert page.evaluate(PLACE)[0::3] == [False, False], f'{where}: atrás hacia la nota'
        page.go_back(); page.wait_for_timeout(350); assert page.evaluate(PLACE)[0], f'{where}: vuelve'
        page.click('#aeNewsArchiveClose')
        # «Ver todas las noticias» dentro de una nota: la lista entera desde arriba.
        open_archive(page, 'NFL'); page.locator('.ae-news-archive-card-link').nth(3).click(); page.wait_for_timeout(300)
        page.evaluate("() => document.getElementById('aeArticleAllNewsCta').click()"); page.wait_for_timeout(300)
        st = page.evaluate(STATE); assert st['title'] == 'Todas las noticias' and page.evaluate(PLACE)[:2] == [True, 0] and len(st['dates']) == 18, f'{where}: ver todas desde la nota {st}'
        page.click('#aeNewsArchiveClose')
        # Primer «atrás», a la lista; el segundo la cierra.
        page.evaluate("() => history.pushState({}, '', '?s=nfl&prueba=1')"); open_archive(page, 'NFL')
        page.locator('.ae-news-archive-card-link').nth(3).click(); page.wait_for_timeout(300)
        page.go_back(); page.wait_for_timeout(300); assert page.evaluate(PLACE)[0::3] == [True, True], f'{where}: primer atrás'
        page.go_back(); page.wait_for_timeout(300); assert page.evaluate(PLACE)[0] is False, f'{where}: segundo atrás'
        # Una nota abierta desde fuera se cierra sin abrir la lista.
        page.evaluate("() => openArticleModal(articles[0].id)"); page.wait_for_timeout(250); page.evaluate("() => closeModal()"); page.wait_for_timeout(250)
        assert page.evaluate(PLACE)[0::3] == [False, True], f'{where}: nota de fuera'
        assert not page.errors, page.errors
print('PASS: archivo de noticias por mes, portada entera, teléfono a pantalla completa, búsqueda, apertura y vuelta al mismo punto.')
