"""Inicio unificado (22 dic 2026) y más calmado (23 dic 2026), pedidos de Eduard.

  · un solo boleto en Inicio, el del Take que se vota; las muescas son del color de la página, que es lisa;
  · solo Playfair Display e Inter, sin sombras ni degradados en las tarjetas;
  · «Burrada» y «Lo firmo» van en contorno, con el mismo peso; en la noticia, No / Sí pequeños y sin rojo;
  · la escalera va de lado a lado (teléfono), sube sin huecos hasta el templo, con Leyenda CAM dentro, y no
    toca el título; el escalón dorado es el propio (Cobre sin rango); «Cómo subir» la baja sin pisarla;
  · las reglas van dibujadas (24 dic 2026): 5 y 10 marcas, 2 / 6 / 2 personas en tres escalones y dos hojas por mes,
    con las figuras en su sitio, nada cortado y contraste ≥ 4.5;
  · la noticia grande se lee sin tarjeta, con sección y autor; los Power Rankings y las notas llevan dibujo en la lista;
  · el mismo aire (≥ 56 px) antes de cada sección, y la noticia grande sin «me gusta» ni comentarios (23 dic 2026);
  · cinco noticias en Actualidad;
  · contraste ≥ 4.5 en los textos y botones de 44 px;
  · en Takes, el fondo y la barra de abajo siguen como estaban (Picks: picks-unificado.py).

Uso: python3 -B tests/inicio-unificado.py [--shots DIR]
"""
import importlib.util, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
TAKE = (ROOT / 'tests/inicio-take.py').read_text(encoding='utf-8')
DATA = re.search(r'DATA = r"""(.*?)"""', TAKE, re.S).group(1)
GAMES = re.search(r'GAMES = r"""(.*?)"""', TAKE, re.S).group(1) % (53, 90)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None

LOOK = """() => {
  const R = document.querySelector('#camHomeJornada'), all = s => [...R.querySelectorAll(s)], shown = n => n.getClientRects().length > 0;
  const css = (n, p, e) => getComputedStyle(n, e)[p];
  const rgb = c => (c.match(/[\\d.]+/g) || [0, 0, 0, 0]).map(Number);
  const lum = c => { const v = rgb(c).slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const behind = n => { for (; n; n = n.parentElement) { const c = css(n, 'backgroundColor'); if (c !== 'rgba(0, 0, 0, 0)') return c; } return 'rgb(255, 255, 255)'; };
  const ratio = n => { const a = lum(css(n, 'color')), b = lum(behind(n)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
  const card = R.querySelector('.cam-boleto-card'), cutLine = R.querySelector('.cam-boleto-cut'), box = n => n.getBoundingClientRect();
  const climb = box(R.querySelector('.cam-ag-climb')), temple = box(R.querySelector('.cam-ag-temple')), crown = box(R.querySelector('.cam-ag-temple .cam-rank-emblem')), title = R.querySelector('.cam-ag-heading');
  const range = document.createRange(); range.selectNodeContents(title); const words = range.getBoundingClientRect();
  const lead = R.querySelector('.cam-hj-news.is-lead');
  const steps = all('.cam-ag-step').map(s => s.getBoundingClientRect());
  const texts = all('*').filter(n => shown(n) && [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && !n.closest('.cam-news-interactions') && css(n, 'clip') === 'auto');
  return {
    card: [css(card, 'borderTopLeftRadius'), css(card, 'boxShadow'), css(card, 'backgroundImage')].join(), cut: css(cutLine, 'backgroundImage', '::after'),
    tickets: all('.cam-boleto-card, .cam-ag-ticket').length, bands: all('.cam-boleto-top, .cam-ag-band, .cam-hj-band').length,
    lead: [lead.querySelector('.cam-hj-news-kicker').textContent, css(lead, 'backgroundColor'), css(lead, 'boxShadow'), css(lead.querySelector('.cam-hj-media'), 'borderTopLeftRadius')],
    art: all('.cam-hj-news').map(n => !!n.querySelector('.cam-hj-art svg')),
    climb: [Math.round(climb.left), Math.round(climb.width)], temple: [temple.left - words.right, temple.right - innerWidth, crown.left > temple.left + temple.width * .3 && crown.right < temple.right - temple.width * .3 && crown.bottom < temple.bottom, Math.round(temple.bottom - steps[6].top)],
    clear: all('.cam-ag-rank .cam-rank-emblem').slice(0, 6).every(n => { const e = box(n), h = box(R.querySelector('.cam-ag-info')); return e.top >= h.bottom || e.left >= h.right; }),
    page: css(document.body, 'backgroundColor'), pageImage: css(document.body, 'backgroundImage'), dots: css(document.body, 'display', '::before') + css(document.body, 'display', '::after'),
    fonts: [...new Set(texts.map(n => css(n, 'fontFamily').split(',')[0].replace(/["']/g, '')))].sort(),
    heads: all('.cam-boleto-heading, .cam-ag-heading, [data-row="news"] .cam-hj-heading').map(n => n.textContent + '|' + css(n, 'fontSize') + '|' + css(n, 'fontWeight') + '|' + Math.round(n.getBoundingClientRect().left)),
    more: all('.cam-boleto-more, .cam-hj-more').map(n => [css(n, 'fontSize'), css(n, 'color'), Math.round(n.getBoundingClientRect().right), n.getBoundingClientRect().height >= 44].join()),
    answers: [all('.cam-boleto-choice'), all('.cam-hj-ask-btn')].map(l => l.map(n => [n.textContent, css(n, 'backgroundColor'), css(n, 'color') === css(n, 'borderTopColor'), css(n, 'color'), Math.round(n.getBoundingClientRect().width)])),
    low: texts.filter(n => ratio(n) < 4.5).map(n => n.textContent.trim().slice(0, 30) + ' ' + ratio(n).toFixed(1)),
    stairs: steps.every((r, i) => !i || (Math.abs(r.left - steps[i - 1].right) < 1 && Math.abs(r.bottom - steps[0].bottom) < 1 && Math.round(r.height - steps[i - 1].height) === 16)),
    air: [['.cam-ag-intro', '.cam-boleto-heading'], ['.cam-boleto-card', '.cam-ag-heading'], ['.cam-ag-climb', '[data-row="news"] .cam-hj-heading']].map(([a, b]) => Math.round(R.querySelector(b).getBoundingClientRect().top - R.querySelector(a).getBoundingClientRect().bottom)),
    news: [all('.cam-hj-news').filter(shown).length, all('.cam-hj-news.is-lead .cam-news-interactions').length, all('.cam-hj-news .cam-news-interactions').length],
    here: all('.cam-ag-rank.is-here').map(n => n.title), glow: all('.cam-ag-rank svg').some(n => css(n, 'filter') !== 'none'),
    small: all('button, a').filter(n => shown(n) && !n.closest('.cam-news-interactions') && n.getBoundingClientRect().height < 43.5).map(n => n.textContent), over: document.documentElement.scrollWidth - innerWidth
  };
}"""
RULES = """() => {
  const H = document.querySelector('.cam-ag-hint'), all = s => [...H.querySelectorAll(s)], box = n => n.getBoundingClientRect(), count = (n, s) => n.querySelectorAll(s).length;
  return {
    marks: all('.cam-ag-marks').map(n => [count(n, '.cam-ag-mark'), count(n, '.is-hit')]), people: all('.cam-ag-crowd').map(n => count(n, 'svg')),
    steps: all('.cam-ag-block').map(n => Math.round(box(n).height)), stand: all('.cam-ag-zone').every(z => { const d = box(z.querySelector('.cam-ag-block')).top - box(z.querySelector('.cam-ag-crowd')).bottom; return Math.abs(d) < 1; }),
    ranks: all('.cam-ag-end-name').map(n => n.textContent), sheets: all('.cam-ag-sheet').length,
    cut: all('.cam-ag-block, .cam-ag-sheet, .cam-ag-quota, .cam-ag-label, .cam-ag-note').filter(n => n.scrollWidth > n.clientWidth + 1 || (n.matches('.cam-ag-block, .cam-ag-sheet') && n.scrollHeight > n.clientHeight + 1)).map(n => n.className + ' ' + n.textContent)
  };
}"""
CHROME = """() => { const n = document.querySelector('body > nav.cam-mobile-bottom-nav'), b = n?.querySelector('.active') || n?.querySelector('[aria-current="page"]');
  return [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body, '::before').display, n && getComputedStyle(n).backgroundColor, b && getComputedStyle(b).color].join(' '); }"""
NEWS = """async () => { window.__fake.tables.articles.unshift({...window.__fake.tables.articles[0], id: crypto.randomUUID(), title: 'Con diez, y el Barça ni lo notó: las notas del 3-0 a la Real Sociedad', author: 'Eduard Carrera', category: 'Fútbol', created_at: new Date().toISOString()});
  await loadArticlesFromStorage(); window.camHomeJornada.refresh?.(); }"""

for width, dark in ((390, True), (390, False), (320, True), (320, False), (1366, True), (1366, False)):
    where = f'{width} {"noche" if dark else "día"}'
    with fp.full_page(BASE + DATA + GAMES, dark=dark, width=width, touch=width < 761) as page:
        page.wait_for_selector('#camHomeJornada .cam-boleto-card'); page.evaluate(NEWS); page.wait_for_timeout(700)
        s = page.evaluate(LOOK)
        assert s['tickets'] == s['bands'] == 1 and s['card'] == '22px,none,none', f'{where}: boletos {s["tickets"]} {s["bands"]} {s["card"]}'
        assert len(set(s['more'])) == 1 and len(s['more']) == 2, f'{where}: enlaces {s["more"]}'
        clear, (no, yes), (small_no, small_yes) = 'rgba(0, 0, 0, 0)', *s['answers']
        assert [no[0], yes[0], small_no[0], small_yes[0]] == ['Burrada', 'Lo firmo', 'No', 'Sí'] and {n[1] for n in (no, yes, small_no, small_yes)} == {clear}, f'{where}: {s["answers"]}'
        assert no[2] and yes[2] and no[4] == yes[4] and no[3] == 'rgb(158, 42, 28)' and small_no[3] == small_yes[3] != no[3], f'{where}: {s["answers"]}'
        assert s['lead'] == ['Fútbol · Eduard Carrera', clear, 'none', '16px'], f'{where}: {s["lead"]}'
        assert s['art'] == [False, False, True, False, False], f'{where}: dibujos {s["art"]}'
        if width < 761: assert s['climb'] == [0, width], f'{where}: escalera {s["climb"]}'
        assert s['temple'][0] >= 4 and s['temple'][1] <= 0 and s['temple'][2] and abs(s['temple'][3]) <= 1 and s['clear'], f'{where}: templo {s["temple"]} {s["clear"]}'
        assert s['page'] == ('rgb(6, 20, 38)' if dark else 'rgb(243, 235, 221)') and s['pageImage'] == 'none' and s['dots'] == 'nonenone', f'{where}: fondo {s["page"]} {s["pageImage"]} {s["dots"]}'
        assert s['page'] in s['cut'], f'{where}: las muescas no son del color de la página'
        assert s['fonts'] == ['Inter', 'Playfair Display'], f'{where}: letras {s["fonts"]}'
        assert [h.split('|')[0] for h in s['heads']] == ['Ejemplo de Take', 'Ahora, demuéstralo', 'Actualidad'] and len({h.split('|', 1)[1] for h in s['heads']}) == 1, f'{where}: {s["heads"]}'
        assert min(s['air']) >= 56 and max(s['air']) - min(s['air']) <= 2, f'{where}: aire {s["air"]}'
        assert s['news'] == [5, 0, 4], f'{where}: noticias {s["news"]}'
        assert not s['low'], f'{where}: contraste {s["low"]}'
        assert s['stairs'] and s['here'] == ['Cobre'] and not s['glow'], f'{where}: escalera {s["here"]}'
        assert not s['small'] and s['over'] <= 0, f'{where}: {s["small"]} {s["over"]}'
        # La imagen grande va en 16:9 en todos los anchos: la cancha de las notas no se recorta.
        ratio = page.evaluate("() => { const r = document.querySelector('.cam-hj-news.is-lead .cam-hj-media').getBoundingClientRect(); return r.height ? r.width / r.height : 16 / 9; }")
        assert abs(ratio - 16 / 9) < .02, f'{where}: imagen grande {ratio:.3f}'
        # «Cómo subir» abre las reglas entre el título y la escalera, sin pisarla.
        page.click('.cam-ag-info'); page.wait_for_timeout(150)
        gap = page.evaluate("() => { const b = s => document.querySelector(s).getBoundingClientRect(); return [b('.cam-ag-hint').top - b('.cam-ag-info').bottom, b('.cam-ag-temple').top - b('.cam-ag-hint').bottom, innerWidth - b('.cam-ag-hint').right]; }")
        assert min(gap) >= 0, f'{where}: reglas {gap}'
        page.wait_for_timeout(1100)
        r = page.evaluate(RULES)
        assert r['marks'] == [[5, 3], [10, 6]] and r['people'] == [2, 6, 2] and r['sheets'] == 4, f'{where}: {r}'
        assert r['steps'] == sorted(set(r['steps'])) and r['stand'] and not r['cut'], f'{where}: {r}'
        assert r['ranks'] == ['Oro', 'Plata', 'Diamante', 'Leyenda CAM'], f'{where}: {r}'
        opened = page.evaluate(LOOK)
        assert not opened['low'] and opened['over'] <= 0 and opened['fonts'] == ['Inter', 'Playfair Display'], f'{where}: reglas {opened["low"]} {opened["over"]} {opened["fonts"]}'
        page.click('.cam-ag-info'); page.wait_for_timeout(100)
        # Con rango, el escalón dorado es el propio.
        page.evaluate("() => { const h = document.getElementById('camHeaderRank'); h.hidden = false; h.dataset.rank = 'oro'; }"); page.wait_for_timeout(100)
        assert page.evaluate(LOOK)['here'] == ['Oro'], where
        if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True); page.screenshot(path=str(SHOTS / f'unificado-{width}-{"noche" if dark else "dia"}.png'), full_page=True)
        # En Takes, los mismos colores desde el 23 dic 2026 (tests/takes-vitrina.py); al volver, todo igual.
        home = page.evaluate(CHROME)
        page.evaluate("filterByCategory('Takes')"); page.wait_for_timeout(500)
        away = page.evaluate(CHROME)
        assert s['page'] in away, f'{where}: {away}'
        if width < 761: assert ('rgb(2, 27, 67)' if dark else 'rgb(255, 251, 244)') in away, f'{where}: barra {away}'
        page.evaluate("filterByCategory('Todos')"); page.wait_for_timeout(500)
        assert page.evaluate(CHROME) == home, where
        assert not page.errors, page.errors
print('inicio-unificado: OK')
