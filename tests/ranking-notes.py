"""Power Rankings · vista previa «por qué está aquí» (NFL y Champions) en la página completa.
Chromium + Supabase falso. El texto sale de la última publicación «Power Rankings» de cada deporte.
Uso: python3 tests/ranking-notes.py
"""
import importlib.util, json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
FIX = (ROOT / 'tests/fixtures/ranking-notes.js').read_text(encoding='utf8')
UCL = {'id': 'ucl-1', 'title': 'Power Rankings Champions Jornada 2', 'category': 'Fútbol', 'author': 'CAM', 'image': '',
       'summary': 'Así quedan los diez mejores', 'is_public': True, 'featured': False, 'created_at': '2026-10-21T20:00:00Z',
       'body': '<p>1. PSG</p><p>El campeón domina con autoridad.</p><h3>Bayern Munich (2-0)</h3><p>Kane no falla.</p>'
               '<p>Y la presión alta asfixia a todos.</p><p><strong>Real Madrid</strong></p><p>Mbappé sostiene al equipo.</p>'
               '<p>Conclusión</p><p>Texto general que no es de ningún equipo.</p>'}
# Un texto de los de verdad: un solo párrafo largo, con marcadores y una abreviatura con punto.
BETIS = ('Tiene gol desde muchos sitios: ganó 5-6 en el campo del Atlético. Ante el Como mereció más, porque dio tres veces en la madera, '
         'y en casa es muy sólido: solo ha perdido uno de sus últimos 12 partidos europeos como local. Le resta que empata demasiado en liga (1-1 con el Racing). ')
LARGA = ('Primera derrota en diciembre para el equipo de D.J. Moore, que no se vio mal y que llega a la última semana con una sola victoria pendiente para hacerse con el título divisional. '
         'Después viene lo demás. ')
UCL['body'] += f'<h3>Fenerbahçe</h3><p>{BETIS * 5}</p><h3>Liverpool</h3><p>{LARGA}</p>'
FAKE = FIX + ";window.__fake.tables.articles.push(%s);try{sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1','1')}catch(e){}" % json.dumps(UCL)

def reading(page, width, where):
    """Se lee bien: nada repetido, nada cortado, sin los marcos del radio global y con las letras de la casa."""
    d = page.evaluate("""() => { const n = document.getElementById('aeRankNote'), b = n.querySelector('.ae-rank-note-body'), r = n.getBoundingClientRect();
      const css = e => getComputedStyle(e), ps = [...b.querySelectorAll('p')];
      return {r: [r.left, r.top, r.right, r.bottom], vw: innerWidth, vh: innerHeight, sheet: n.classList.contains('is-sheet'), x: n.scrollWidth - n.clientWidth, bx: b.scrollWidth - b.clientWidth,
        more: b.classList.contains('has-more'), left: b.scrollHeight - b.clientHeight, view: b.clientHeight, ps: ps.map(p => p.textContent), size: ps.map(p => parseFloat(css(p).fontSize)),
        fonts: ps.map(p => css(p).fontFamily), name: css(n.querySelector('.ae-rank-note-name')).fontFamily, radius: [n.querySelector('.ae-rank-note-head'), b, ...ps].map(e => css(e).borderRadius),
        scores: [...b.querySelectorAll('.ae-rank-note-score')].map(s => s.getClientRects().length), lock: css(document.documentElement).overflowY, veil: !!document.querySelector('.ae-rank-note-veil:not([hidden])'),
        close: !!n.querySelector('.ae-rank-note-close')?.getClientRects().length}; }""")
    assert d['r'][0] >= 0 and d['r'][1] >= 0 and d['r'][2] <= d['vw'] + .5 and d['r'][3] <= d['vh'] + .5, (where, d['r'])
    assert d['x'] <= 0 and d['bx'] <= 0, (where, 'se sale de lado')
    assert set(d['radius']) == {'0px'}, (where, d['radius'])
    assert min(d['size']) >= 16 and 'Zilla Slab' in d['name'] and all('Zilla Slab' in f or f.startswith('Inter') for f in d['fonts']), (where, d['size'], d['fonts'])
    assert all(n == 1 for n in d['scores']), (where, 'un marcador partido en dos líneas')
    assert d['more'] == (d['left'] > 4), (where, 'si no cabe, se desvanece')
    phone = width < 600
    assert d['sheet'] == phone and d['veil'] == phone and d['close'] == phone and (d['lock'] == 'hidden') == phone, (where, d)
    if phone: assert d['r'][0] == 0 and abs(d['r'][3] - d['vh']) < 1, (where, 'hoja pegada abajo', d['r'])
    return d

def hover(page, track, team_id, click=False):
    if track == '#camHoyRankList': page.mouse.move(2, 2)   # que el ratón de prueba no abra otra nota al desplazar
    # La lista del teléfono es más alta que la pantalla: se centra el equipo, no la lista.
    page.evaluate("s=>{document.querySelector(s).scrollIntoView({block:'center',behavior:'instant'});window.scrollBy({top:-120,behavior:'instant'})}", f'{track} li[data-team-id="{team_id}"]' if track == '#camHoyRankList' else track)
    # Con el equipo buscado en el centro de su franja, para apuntar sin carreras.
    # 22 dic 2026: la cinta ya no se mueve sola; en el teléfono se desliza y en el ordenador se ven los diez.
    page.evaluate("""([s,id])=>{const t=document.querySelector(s),view=t.parentElement;
      const li=t.querySelector('li[data-team-id="'+id+'"]'),v=view.getBoundingClientRect(),r=li.getBoundingClientRect();
      view.scrollLeft+=Math.round((r.left+r.width/2)-(v.left+v.width/2))}""", [track, team_id])
    page.wait_for_timeout(300)
    vw = page.viewport_size['width']
    boxes = [b for b in (l.bounding_box() for l in page.locator(f'{track} li[data-team-id="{team_id}"]').all()) if b]
    box = max(boxes, key=lambda b: min(b['x'] + b['width'], vw) - max(b['x'], 0))  # la copia más visible del carrusel
    x, y = min(max(box['x'] + box['width'] / 2, 30), vw - 30), box['y'] + box['height'] / 2
    hit = page.evaluate("([x,y])=>{const e=document.elementFromPoint(x,y);return e?(e.closest('li')?.dataset.teamId||e.className||e.tagName):null}", [x, y])
    assert hit == team_id, (team_id, hit, box)
    (page.mouse.click if click else page.mouse.move)(x, y); page.wait_for_timeout(500)
    return page.locator('#aeRankNote')

# Los Power Rankings son la lista de Hoy: en el teléfono desde el 22 dic 2026 y en el ordenador desde el 24.
TOP10 = "() => { camSportHoy.openRanking(); }"
for width in (1366, 390):
    nfl = ucl = '#camHoyRankList'
    with fp.full_page(fake_js=FAKE, width=width) as page:
        page.evaluate("filterByCategory('NFL')"); page.wait_for_timeout(1200)
        page.evaluate(TOP10); page.wait_for_timeout(300)
        note = hover(page, nfl, 'KC', click=width < 600)
        assert note.count() == 1, 'Aparece la vista previa'
        text = note.inner_text()
        assert page.locator('.ae-rank-note-pos').inner_text() == '2' and 'Semana 6' not in text, text
        assert 'Kansas City Chiefs' in text and 'Mahomes' in text and 'La defensiva' in text, text
        assert 'Buffalo' not in text, 'Solo el apartado de ese equipo'
        page.mouse.move(2, 2); page.keyboard.press('Escape'); page.wait_for_timeout(400)
        assert page.locator('#aeRankNote').count() == 0, 'Se cierra'
        note = hover(page, nfl, 'SF', click=True)
        assert 'Kittle' in note.inner_text(), 'El encabezado «San Francisco» identifica a los 49ers'
        page.locator('.ae-rank-note-read').click(); page.wait_for_timeout(800)
        assert page.evaluate("document.getElementById('articleModal') && !document.getElementById('articleModal').classList.contains('hidden')") or page.evaluate("location.search.includes('6a922625')"), 'Abre la publicación'
        page.mouse.move(2, 2); page.keyboard.press('Escape'); page.wait_for_timeout(400)
        note = hover(page, nfl, 'CHI', click=True)
        assert 'aún no explica' in note.inner_text(), 'Sin texto inventado si la publicación no menciona al equipo'
        page.keyboard.press('Escape')
        sr = page.evaluate("[...document.querySelectorAll('#rankingList .ae-rank-note-sr')].map(p=>p.parentElement.dataset.teamId)")
        assert sr == ['SF', 'KC', 'BUF', 'MIN', 'JAX'], sr
        page.evaluate("filterByCategory('Fútbol')"); page.wait_for_timeout(1200)
        page.evaluate(TOP10); page.wait_for_timeout(300)
        note = hover(page, ucl, '50037', click=width < 600)
        t = note.inner_text()
        d = reading(page, width, f'{width} Bayern')
        assert d['ps'] == ['Kane no falla.', 'Y la presión alta asfixia a todos.'], ('La primera frase abre y no se repite', d['ps'])
        assert 'Bayern München' in t and 'Kane no falla.' in t and 'presión alta' in t and 'Mbappé' not in t, t
        page.mouse.move(2, 2); page.keyboard.press('Escape'); page.wait_for_timeout(300)
        assert 'Mbappé' in hover(page, ucl, '50051', click=True).inner_text(), 'Real Madrid (en negrita)'
        page.keyboard.press('Escape'); page.wait_for_timeout(300)
        assert 'Texto general' not in hover(page, ucl, '52265', click=True).inner_text(), 'Real Betis no hereda el texto de Real Madrid'
        page.keyboard.press('Escape'); page.wait_for_timeout(300)
        # El texto largo sale entero, en su orden y repartido; y al llegar noticias nuevas no se pierde la línea.
        hover(page, ucl, '52692', click=True); d = reading(page, width, f'{width} texto largo')
        assert ' '.join(d['ps']) == (BETIS * 5).strip() and d['more'] and len(d['ps']) > 6, d['ps']
        page.evaluate("document.querySelector('.ae-rank-note-body').scrollTop = 9999"); page.wait_for_timeout(150)
        assert not page.evaluate("document.querySelector('.ae-rank-note-body').classList.contains('has-more')"), 'Al final ya no se desvanece'
        at = page.evaluate("document.querySelector('.ae-rank-note-body').scrollTop")
        page.evaluate("() => { camSportHoy.refresh(); }"); page.wait_for_timeout(400); page.evaluate("() => aeRankingNotes.refresh()"); page.wait_for_timeout(200)
        assert page.evaluate("document.querySelector('.ae-rank-note-body')?.scrollTop") == at, 'Sigue abierta y en la misma línea'
        if width < 600:
            page.locator('.ae-rank-note-close').click(); page.wait_for_timeout(200)
            assert page.locator('#aeRankNote, .ae-rank-note-veil').count() == 0, 'La × cierra'
            hover(page, ucl, '52692', click=True); page.mouse.click(width / 2, 20); page.wait_for_timeout(200)
            assert page.locator('#aeRankNote, .ae-rank-note-veil').count() == 0, 'Tocar fuera cierra'
        page.keyboard.press('Escape'); page.wait_for_timeout(200)
        hover(page, ucl, '7889', click=True); d = reading(page, width, f'{width} primera frase larga')
        assert page.locator('.ae-rank-note-lead').count() == 0 and d['ps'] == [LARGA.strip()], ('Una primera frase larga no es titular; «D.J.» no la parte', d['ps'])
        page.keyboard.press('Escape'); page.wait_for_timeout(300)
        leader = page.locator('#camHoyRankList li').first
        leader.focus(); page.keyboard.press('Enter'); page.wait_for_timeout(400)
        assert 'El campeón domina' in page.locator('#aeRankNote').inner_text(), 'Teclado: el número uno abre su explicación'
        assert not page.errors, page.errors
print('PASS: vista previa de Power Rankings NFL y Champions (ratón, toque y teclado; texto solo de la publicación).')
