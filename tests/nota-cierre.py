"""El final de una noticia (23 dic 2026): la pregunta se contesta en la misma nota.
Vale para todas: notas de un partido (jugador y nota), Power Rankings (equipo y puesto), la pregunta con
la que acaba la nota, o la idea del titular con dos respuestas;
la cuenta solo se pide al publicar y lo escrito no se pierde; una sola conversación y una sola
lectura siguiente. Página completa, Chromium + Supabase falso, sin red.
Uso: python3 -B tests/nota-cierre.py [--shots DIR]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
IMG = (ROOT / 'assets/cam-welcome-dia-oleo-960.webp').read_bytes()
USER = {'id': '90000000-0000-4000-8000-000000000001', 'user_metadata': {'username': 'marta_r'}}


def nota(n, title, body, category='Fútbol', author='Eduard Carrera'):
    return {'id': f'40000000-0000-4000-8000-00000000000{n}', 'legacy_id': None, 'title': title, 'category': category,
            'football_team': None, 'author': author, 'image': f'https://img.test/{n}.webp', 'image_focus_x': 50,
            'image_focus_y': 50, 'image_zoom_pct': 100, 'summary': 'Resumen.', 'body': body, 'featured': False,
            'created_at': f'2026-12-2{5 - n}T12:00:00Z', 'is_public': True}


PLAYERS = [('João Cancelo', '8.5'), ('Pedri', '8'), ('Xavi Espart', '8.15'), ('Gavi', '5.75'), ('Joan García', '8,75'),
           ('Gerard Martín', '4'), ('Anthony Gordon', '5.5'), ('Raphinha', '10')]
NOTAS = nota(1, 'Las notas del 3-0 a la Real Sociedad', '<p>El Barça ganó 3-0.</p>'
             + ''.join(f'<p><strong>{p}: {n}.</strong> Texto del jugador.</p>' for p, n in PLAYERS)
             + '<h2>El MVP: Hansi Flick, 10</h2><p>De 10 el técnico.</p><p>¿A quién le cambias la nota?</p>')
OPINION = nota(2, 'El descenso sí es una posibilidad real', '<p><strong>Forest (H) – EPL (27/12):</strong> Rival directo.</p><p>Estoy nervioso.</p>', author='Adrián Mendoza')
EQUIPOS = ['Real Madrid', 'Barcelona', 'Paris Saint-Germain', 'Borussia Dortmund', 'Real Betis', 'Arsenal', 'Como', 'Porto', 'Villarreal', 'Atlético de Madrid']
RANKING = nota(3, 'Power Rankings Champions · Jornada 6', ''.join(f'<h3 data-cam-rank-team="t{i}" data-cam-rank="{i}">{i}. {e}</h3><p>Ganó 2-0.</p>' for i, e in enumerate(EQUIPOS, 1)), author='eduardcarrera00')
PREGUNTA = nota(4, 'Lamar y los playoffs', '<p>Texto.</p><p>¿Es este el año de los Ravens?</p>', category='NFL')
ARTICULOS = [NOTAS, OPINION, RANKING, PREGUNTA]


def comentario(i, article, up=0, down=0, parent=None):
    return {'id': f'c{i:02d}', 'article_id': article['id'], 'parent_id': parent, 'author': f'lector_{i}', 'body': f'Comentario {i}',
            'created_at': f'2026-12-22T{10 + i // 6:02d}:{(i % 6) * 10:02d}:00Z', 'upvotes': up, 'downvotes': down, 'my_vote': 0}


COMENTARIOS = ([comentario(1, OPINION, 1, 6), comentario(2, OPINION, 5, 0), comentario(3, OPINION, 2, 0, 'c02')]
               + [comentario(10 + i, RANKING, i % 4, 0) for i in range(11)])


def fake(user=None):
    return ('window.__fake.tables=' + json.dumps({'articles': ARTICULOS, 'rcm_comment_totals': COMENTARIOS, 'comments': []})
            + ';window.__fake.user=' + json.dumps(user)
            + ";try{sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1','1')}catch(e){}")


def abrir(page, article):
    page.wait_for_function("typeof openArticleModal === 'function' && articles.length >= 4", timeout=15000)
    page.evaluate(f"openArticleModal({json.dumps(article['id'])})")
    page.wait_for_selector('#articleModal:not(.hidden)', timeout=10000)
    page.wait_for_function("!document.getElementById('modalCommentsList').textContent.includes('Cargando')", timeout=8000)
    page.wait_for_timeout(120)


def publicados(page):
    return page.evaluate("window.__fake.calls.filter(c => c.table === 'comments' && c.op === 'insert').map(c => c.payload)")


def aviso(page):
    return page.text_content('#commentAuthStatus').strip()


def visibles(page, selector):
    return page.eval_on_selector_all(selector, 'els => els.filter(e => e.getClientRects().length).map(e => e.textContent.trim())')


def orden(page):
    # Boleto → me gusta y compartir → conversación → sigue leyendo → todas las noticias.
    tops = page.evaluate("""() => ['#modalBody','#camNotaCierre','.ae-article-actions','.ae-conversation','#relatedStoriesSection','.ae-article-all-news-footer']
        .map(s => document.querySelector('#articleModal ' + s)).filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().top)""")
    assert len(tops) >= 5 and tops == sorted(tops), tops


def sin_desborde(page, where):
    assert page.eval_on_selector('#articleModal .ae-article-scroll', 'el => el.scrollWidth <= el.clientWidth + 1'), where
    malos = page.evaluate("""() => [...document.querySelectorAll('#camNotaCierre button, #articleModal .ae-article-action, #modalCommentsList button')]
        .filter(b => b.getClientRects().length).filter(b => { const r = b.getBoundingClientRect(); return r.height < 43.5 || b.scrollWidth > b.clientWidth + 1; }).map(b => b.textContent)""")
    assert not malos, (where, malos)


def notas(page, where):
    abrir(page, NOTAS)
    assert page.text_content('#modalTitle') == NOTAS['title'], where
    assert page.eval_on_selector('#modalTitle span', "el => el.textContent === '3-0' && el.getClientRects().length === 1"), where
    assert page.text_content('#camNcTitle') == '¿A quién le cambias la nota?', where
    # La pregunta pasa al boleto: no se lee dos veces.
    assert '¿A quién le cambias la nota?' not in visibles(page, '#modalBody p'), where
    # De entrada, los tres más altos y los tres más bajos; el resto, a un toque.
    assert [t.rstrip('0123456789.') for t in visibles(page, '.cam-nc-player')] == ['Raphinha', 'Hansi Flick', 'Joan García', 'Gavi', 'Anthony Gordon', 'Gerard Martín'], (where, visibles(page, '.cam-nc-player'))
    assert not page.locator('.cam-nc-stepper').is_visible(), where
    page.click('.cam-nc-more')
    assert len(visibles(page, '.cam-nc-player')) == 9 and not page.locator('.cam-nc-more').count(), where
    assert visibles(page, '#modalCommentsList > p') == ['Todavía nadie ha cambiado una nota. La primera puede ser la tuya.'], where
    orden(page); sin_desborde(page, where)


def run():
    for width, height, dark in ((390, 844, True), (390, 844, False), (320, 640, True), (1366, 900, False), (1366, 900, True)):
        where = f'{width}-{"noche" if dark else "dia"}'
        with fp.full_page(fake_js=fake(), width=width, height=height, dark=dark) as page:
            page.route('https://img.test/**', lambda r: r.fulfill(status=200, content_type='image/webp', body=IMG))
            notas(page, where)

            # Elegir y mover la nota, de medio en medio y en números redondos, entre 0 y 10.
            page.locator('.cam-nc-player', has_text='Xavi Espart').click()
            page.click('.cam-nc-send')
            assert aviso(page).startswith('Sube o baja la nota de Xavi Espart'), (where, aviso(page))
            page.click('.cam-nc-step >> nth=1')
            assert page.text_content('.cam-nc-note.is-mine strong') == '8.5', where
            page.click('.cam-nc-step >> nth=0'); page.click('.cam-nc-step >> nth=0')
            assert page.text_content('.cam-nc-note.is-mine strong') == '7.5', where
            page.locator('.cam-nc-player', has_text='Raphinha').click()
            page.click('.cam-nc-step >> nth=1')
            assert page.text_content('.cam-nc-note.is-mine strong') == '10', where
            page.locator('.cam-nc-player', has_text='Anthony Gordon').click()
            for _ in range(3): page.click('.cam-nc-step >> nth=1')
            assert page.text_content('.cam-nc-note.is-mine strong') == '7', where
            page.fill('#commentText', 'Trabajó mucho sin balón.')
            sin_desborde(page, where)
            if SHOTS:
                page.eval_on_selector('#camNotaCierre', 'el => el.scrollIntoView({block: "start"})'); page.wait_for_timeout(200)
                page.screenshot(path=f'{SHOTS}/nota-cierre-{where}.png')

            # Sin cuenta: se pide al publicar, no se manda nada y lo escrito sigue ahí.
            page.click('.cam-nc-send')
            page.wait_for_selector('#userAuthModal:not(.hidden)', timeout=5000)
            assert not publicados(page), where
            assert page.input_value('#commentText') == 'Trabajó mucho sin balón.', where
            page.evaluate("currentUser = {id: '" + USER['id'] + "', username: 'marta_r'}; document.getElementById('userAuthModal').classList.add('hidden'); updateCommentAuthUI()")
            assert aviso(page) == 'Comentas como marta_r. Ya puedes publicar.', (where, aviso(page))

            # Otra noticia y vuelta: cada una guarda su borrador.
            abrir(page, OPINION)
            assert page.text_content('#camNcTitle') == '¿Estás de acuerdo con Adrián?', where
            assert page.text_content('.cam-nc-thesis') == '«El descenso sí es una posibilidad real»', where
            assert visibles(page, '.cam-nc-side') == ['No lo veo así', 'De acuerdo'] and not page.locator('.cam-nc-player').count(), where
            assert page.input_value('#commentText') == '', where
            # Una sola lista, de lo nuevo a lo antiguo, con la respuesta dentro de su comentario.
            assert visibles(page, '.cam-nc-comments > .rcm-comment > .rcm-comment-body') == ['Comentario 2', 'Comentario 1'], where
            assert page.locator('#comment-c02 #comment-c03').count() == 1, where
            texto = page.text_content('#articleModal .ae-conversation')
            assert 'cuestionados' not in texto and 'apoyados' not in texto and page.text_content('#modalCommentCount') == '3', where
            orden(page); sin_desborde(page, where)
            page.click('.cam-nc-side >> nth=0'); page.click('.cam-nc-send')
            assert aviso(page) == 'Escribe por qué antes de publicar.' and not publicados(page), (where, aviso(page))
            abrir(page, NOTAS)
            assert page.input_value('#commentText') == 'Trabajó mucho sin balón.' and page.text_content('.cam-nc-note.is-mine strong') == '7', where

            # Publicar: un comentario normal, con la nota delante; el boleto queda limpio.
            page.click('.cam-nc-send')
            page.wait_for_function("document.getElementById('commentAuthStatus').textContent.includes('Publicado')", timeout=5000)
            assert publicados(page) == [{'article_id': NOTAS['id'], 'user_id': USER['id'], 'author': 'marta_r',
                                         'body': 'Anthony Gordon: 7 en vez de 5.5. Trabajó mucho sin balón.'}], (where, publicados(page))
            assert page.input_value('#commentText') == '' and not page.locator('.cam-nc-player[aria-pressed="true"]').count(), where

            abrir(page, OPINION)
            assert page.get_attribute('.cam-nc-side >> nth=0', 'aria-pressed') == 'true', where
            page.fill('#commentText', 'Quedan muchos puntos.'); page.click('.cam-nc-send')
            page.wait_for_function("document.getElementById('commentAuthStatus').textContent.includes('Publicado')", timeout=5000)
            assert publicados(page)[-1]['body'] == 'No lo veo así: Quedan muchos puntos.', where

            # Power Rankings: mover un equipo de puesto, del 1.º a fuera del top.
            abrir(page, RANKING)
            assert page.text_content('#camNcTitle') == '¿A quién moverías de puesto?', where
            assert visibles(page, '.cam-nc-player') == [f'{i}{e}' for i, e in enumerate(EQUIPOS[:5], 1)], (where, visibles(page, '.cam-nc-player'))
            page.locator('.cam-nc-player', has_text='Real Madrid').click(); page.click('.cam-nc-step >> nth=1'); page.click('.cam-nc-send')
            assert aviso(page) == 'Sube o baja a Real Madrid antes de publicar.', (where, aviso(page))   # del 1.º no se sube
            page.click('.cam-nc-more')
            assert len(visibles(page, '.cam-nc-player')) == 10, where
            page.locator('.cam-nc-player', has_text='Porto').click()
            for _ in range(5): page.click('.cam-nc-step >> nth=0')
            assert page.text_content('.cam-nc-note.is-mine strong') == 'Fuera', where
            page.click('.cam-nc-send')
            page.wait_for_function("document.getElementById('commentAuthStatus').textContent.includes('Publicado')", timeout=5000)
            assert publicados(page)[-1]['body'] == 'Porto: fuera del top 10 en vez de 8.º.', (where, publicados(page)[-1])
            page.locator('.cam-nc-player', has_text='Barcelona').click(); page.click('.cam-nc-step >> nth=1')
            page.fill('#commentText', 'Le saca ocho puntos al Madrid.')
            assert page.text_content('.cam-nc-send') == 'Publicar mi cambio', where
            if SHOTS:
                page.eval_on_selector('#camNotaCierre', 'el => el.scrollIntoView({block: "start"})'); page.wait_for_timeout(200)
                page.screenshot(path=f'{SHOTS}/nota-cierre-ranking-{where}.png')
            page.click('.cam-nc-send')
            page.wait_for_function("window.__fake.calls.filter(c => c.table === 'comments' && c.op === 'insert').length === 4", timeout=5000)
            assert publicados(page)[-1]['body'] == 'Barcelona: 1.º en vez de 2.º. Le saca ocho puntos al Madrid.', (where, publicados(page)[-1])
            # Con diez o más comentarios se elige el orden.
            assert visibles(page, '.cam-nc-order button') == ['Recientes', 'Más apoyados'], where
            primero = visibles(page, '.cam-nc-comments .rcm-comment-body')[0]
            page.click('[data-comment-order="supported"]')
            assert primero == 'Comentario 20' and visibles(page, '.cam-nc-comments .rcm-comment-body')[0] == 'Comentario 17', where
            sin_desborde(page, where)

            # La nota que acaba preguntando: su pregunta, sin botones.
            abrir(page, PREGUNTA)
            assert page.text_content('#camNcTitle') == '¿Es este el año de los Ravens?', where
            assert not page.locator('#camNcOptions').is_visible() and visibles(page, '#modalBody p') == ['Texto.'], where
            assert not page.locator('#relatedStoriesSection').is_visible(), where   # no hay otra de NFL

            # Ordenador: la ficha y «Copiar enlace» siguen; teléfono: no alargan el final.
            abrir(page, OPINION)
            assert page.locator('#relatedStoriesList .cam-related-item').count() == 1, where
            assert page.locator('.cam-chronicle-aside').is_visible() == (width > 760), where
            assert page.locator('.ae-article-copy').is_visible() == (width > 760), where

            # «Comentar» desde una tarjeta lleva al boleto.
            page.evaluate(f"closeModal(); openArticleComments('{NOTAS['id']}')")
            page.wait_for_function("document.activeElement?.id === 'commentText'", timeout=5000)
            assert not page.errors, (where, page.errors)

        # Los formatos de las publicaciones antiguas también se entienden.
        if width == 390 and dark:
            viejas = [
                ('Power Rankings Champions', '<p>POWER RANKINGS EUROPA<br>5 de noviembre de 2026</p>' + ''.join(f'<p>{i}. {e.upper()}<br>Texto largo del equipo, con su resultado de la semana y lo que viene.</p>' for i, e in enumerate(EQUIPOS, 1)), [f'{i}{e}' for i, e in enumerate(EQUIPOS, 1)]),
                ('Power Rankings NFL Semana 7', ''.join(f'<p>{e}</p><p>Texto largo del equipo, con lo que hizo esta semana y con lo que le espera en la próxima.</p>' for e in ('San Francisco', 'Buffalo Bills', 'Kansas City Chiefs', 'Jacksonville Jaguars')), ['1San Francisco', '2Buffalo Bills', '3Kansas City Chiefs', '4Jacksonville Jaguars']),
                ('Frenkie revive al Barça', '<p>Las notas del Barça</p><ul><li>Joan García — 8 Seguridad.</li><li>Fermín López, «Ferminator» — 9,95 Hambre.</li><li>João Cancelo — 2 Mal.</li><li>Karim Adeyemi — Sin calificar.</li></ul>', ['Fermín López9.95', 'Joan García8', 'João Cancelo2']),
                # El de los admins, contado del 10 al 1, con los puntos y la lista de cada uno después (30 dic).
                ('Nuestro Balón de Oro: el top 10 de los admins', '<p>Aquí van del 10 al 1.</p>' + ''.join(f'<h3>{i}. {e}</h3><p><em>Texto. {i}.º en el Balón de Oro 2026.</em></p>' for i, e in reversed(list(enumerate(EQUIPOS, 1))))
                    + '<h3>Los puntos</h3><p>' + '<br>'.join(f'{i}. {e}: <strong>{30 - i} puntos</strong> (Eduard 9 · Adrián 10)' for i, e in enumerate(EQUIPOS, 1)) + '</p><h3>El top 10 de Eduard</h3><p>' + '<br>'.join(f'{i}. {e}' for i, e in enumerate(reversed(EQUIPOS), 1)) + '</p>',
                    [f'{i}{e}' for i, e in enumerate(EQUIPOS, 1)]),
                ('El calendario del United', '<p>Forest — 11 puntos</p><p>Brighton — 3</p><p>Chelsea — 9</p><p>Newcastle — 7</p>', []),   # sin decir «notas» no son notas
            ]
            with fp.full_page(fake_js=fake(), width=390, height=844, dark=True) as page:
                page.wait_for_function("typeof openArticleModal === 'function' && articles.length >= 4", timeout=15000)
                for n, (titulo, cuerpo, esperado) in enumerate(viejas):
                    page.evaluate("([id, title, body]) => { articles.push({...articles[0], id, title, body}); openArticleModal(id); }", [f'vieja-{n}', titulo, cuerpo])
                    page.wait_for_function("t => document.getElementById('modalTitle').textContent === t", arg=titulo, timeout=5000)
                    if page.locator('.cam-nc-more').count(): page.click('.cam-nc-more')
                    assert visibles(page, '.cam-nc-player') == esperado, (titulo, visibles(page, '.cam-nc-player'))
                assert not page.errors, page.errors

        # Fallo de red: el aviso lo dice y lo escrito se queda.
        if width == 390 and dark:
            with fp.full_page(fake_js=fake(USER) + ";window.__fake.tableErrors={comments:'caída'}", width=390, height=844, dark=True) as page:
                abrir(page, PREGUNTA)
                page.evaluate("currentUser = currentUser || {id: 'u', username: 'marta_r'}")
                page.fill('#commentText', 'Sí, por la defensa.'); page.click('.cam-nc-send')
                page.wait_for_function("document.getElementById('commentAuthStatus').classList.contains('is-error')", timeout=5000)
                assert page.input_value('#commentText') == 'Sí, por la defensa.' and 'sigue aquí' in aviso(page), aviso(page)
                assert not page.errors, page.errors
    print('PASS: el final de todas las publicaciones (notas, Power Rankings, opiniones y pregunta propia; también los formatos antiguos), cuenta solo al publicar, borradores por noticia, '
          'fallo de red, una sola conversación con orden desde 10, una lectura siguiente; 320, 390 y 1366 px, noche y día.')


if __name__ == '__main__':
    try:
        run()
    except AssertionError:
        import traceback; traceback.print_exc(); sys.exit(1)
