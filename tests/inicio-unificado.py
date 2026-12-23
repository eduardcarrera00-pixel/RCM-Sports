"""Inicio unificado (22 dic 2026, pedido de Eduard): el boleto es la única pieza.

  · los tres boletos (Take, quiniela y noticia) comparten banda, filete, línea de corte y ancho;
  · las muescas son del color de la página, que es lisa;
  · solo Playfair Display e Inter, sin sombras ni degradados en las tarjetas;
  · los botones de respuesta son iguales en el Take y en la noticia;
  · la escalera sube sin huecos y el escalón dorado es el propio (Cobre sin rango);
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
  const tickets = [R.querySelector('.cam-boleto-card'), R.querySelector('.cam-ag-ticket'), R.querySelector('.cam-hj-news.is-lead')];
  const bands = [R.querySelector('.cam-boleto-top'), R.querySelector('.cam-ag-band'), R.querySelector('.cam-hj-band')];
  const cuts = [R.querySelector('.cam-boleto-cut'), R.querySelector('.cam-ag-cut'), R.querySelector('.cam-hj-cut')];
  const texts = all('*').filter(n => shown(n) && [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && !n.closest('.cam-news-interactions') && css(n, 'clip') === 'auto');
  const steps = all('.cam-ag-step').map(s => s.getBoundingClientRect());
  return {
    size: tickets.map(t => [Math.round(t.getBoundingClientRect().left), Math.round(t.getBoundingClientRect().width), css(t, 'borderTopLeftRadius'), css(t, 'boxShadow'), css(t, 'backgroundImage')].join()),
    band: bands.map(b => [css(b, 'backgroundColor'), css(b, 'borderBottomColor'), css(b, 'borderBottomWidth'), css(b, 'fontSize'), css(b, 'color'), Math.round(b.getBoundingClientRect().height)].join()),
    bandText: [...bands[2].children].map(n => n.textContent),
    cut: cuts.map(c => [css(c, 'height'), css(c, 'backgroundColor'), css(c, 'backgroundImage', '::after')].join()),
    page: css(document.body, 'backgroundColor'), pageImage: css(document.body, 'backgroundImage'), dots: css(document.body, 'display', '::before') + css(document.body, 'display', '::after'),
    fonts: [...new Set(texts.map(n => css(n, 'fontFamily').split(',')[0].replace(/["']/g, '')))].sort(),
    heads: all('.cam-boleto-heading, .cam-ag-heading, [data-row="news"] .cam-hj-heading').map(n => n.textContent + '|' + css(n, 'fontSize') + '|' + css(n, 'fontWeight') + '|' + Math.round(n.getBoundingClientRect().left)),
    more: all('.cam-boleto-more, .cam-ag-info, .cam-hj-more').map(n => [css(n, 'fontSize'), css(n, 'color'), Math.round(n.getBoundingClientRect().right), n.getBoundingClientRect().height >= 44].join()),
    answers: [all('.cam-boleto-choice'), all('.cam-hj-ask-btn')].map(l => l.map(n => [css(n, 'backgroundColor'), css(n, 'color'), css(n, 'borderTopLeftRadius'), css(n, 'fontSize'), css(n, 'fontWeight'), Math.round(n.getBoundingClientRect().width)].join()).join(' / ')),
    low: texts.filter(n => ratio(n) < 4.5).map(n => n.textContent.trim().slice(0, 30) + ' ' + ratio(n).toFixed(1)),
    stairs: steps.every((r, i) => !i || (Math.abs(r.left - steps[i - 1].right) < 1 && Math.abs(r.bottom - steps[0].bottom) < 1 && Math.round(r.height - steps[i - 1].height) === 12)),
    air: [['.cam-ag-intro', '.cam-boleto-heading'], ['.cam-boleto-card', '.cam-ag-heading'], ['.cam-ag-ticket', '[data-row="news"] .cam-hj-heading']].map(([a, b]) => Math.round(R.querySelector(b).getBoundingClientRect().top - R.querySelector(a).getBoundingClientRect().bottom)),
    news: [all('.cam-hj-news').filter(shown).length, all('.cam-hj-news.is-lead .cam-news-interactions').length, all('.cam-hj-news .cam-news-interactions').length],
    here: all('.cam-ag-rank.is-here').map(n => n.title), glow: all('.cam-ag-rank svg').some(n => css(n, 'filter') !== 'none'),
    small: all('button, a').filter(n => shown(n) && !n.closest('.cam-news-interactions') && n.getBoundingClientRect().height < 43.5).map(n => n.textContent), over: document.documentElement.scrollWidth - innerWidth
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
        for key in ('size', 'band', 'cut', 'more', 'answers'):
            assert len(set(s[key])) == 1 and len(s[key]) == (2 if key == 'answers' else 3), f'{where}: {key} distinto entre boletos {s[key]}'
        assert ',22px,none,none' in s['size'][0], f'{where}: {s["size"][0]}'
        assert s['bandText'] == ['Eduard Carrera', 'Fútbol'], f'{where}: {s["bandText"]}'
        assert s['page'] == ('rgb(6, 20, 38)' if dark else 'rgb(243, 235, 221)') and s['pageImage'] == 'none' and s['dots'] == 'nonenone', f'{where}: fondo {s["page"]} {s["pageImage"]} {s["dots"]}'
        assert s['page'] in s['cut'][0], f'{where}: las muescas no son del color de la página'
        assert s['fonts'] == ['Inter', 'Playfair Display'], f'{where}: letras {s["fonts"]}'
        assert [h.split('|')[0] for h in s['heads']] == ['El Take del día', 'Ahora, demuéstralo', 'Actualidad'] and len({h.split('|', 1)[1] for h in s['heads']}) == 1, f'{where}: {s["heads"]}'
        assert min(s['air']) >= 56 and max(s['air']) - min(s['air']) <= 2, f'{where}: aire {s["air"]}'
        assert s['news'] == [5, 0, 4], f'{where}: noticias {s["news"]}'
        assert not s['low'], f'{where}: contraste {s["low"]}'
        assert s['stairs'] and s['here'] == ['Cobre'] and not s['glow'], f'{where}: escalera {s["here"]}'
        assert not s['small'] and s['over'] <= 0, f'{where}: {s["small"]} {s["over"]}'
        # La imagen grande va en 16:9 en todos los anchos: la cancha de las notas no se recorta.
        ratio = page.evaluate("() => { const r = document.querySelector('.cam-hj-news.is-lead .cam-hj-media').getBoundingClientRect(); return r.height ? r.width / r.height : 16 / 9; }")
        assert abs(ratio - 16 / 9) < .02, f'{where}: imagen grande {ratio:.3f}'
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
