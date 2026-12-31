"""La calma de Inicio en NFL, Fútbol, Picks y Takes (26 dic 2026).
  · «Burrada» y «Lo firmo» van en contorno hasta que se vota, y el elegido se queda lleno;
  · entre una sección y el título de la siguiente hay el mismo aire (48 px en el teléfono);
  · las noticias no enseñan ceros, y Power Rankings y notas de partido llevan dibujo en la miniatura.
Página completa, Chromium + Supabase falso, sin red.
Uso: python3 -B tests/calma.py
"""
import importlib.util, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
# Los mismos datos de ejemplo que tests/escritorio-secciones.py.
FAKE = re.search(r'FAKE = r"""(.*?)"""', (ROOT / 'tests/escritorio-secciones.py').read_text(encoding='utf8'), re.S).group(1)
FAKE += "window.__fake.tables.rcm_article_totals = window.__fake.tables.articles.map((a, i) => ({article_id: a.id, likes: i === 1 ? 0 : 3, comments: 0}));"
FAIL = []
NO, YES, PAPER = 'rgb(158, 42, 28)', 'rgb(15, 53, 102)', 'rgba(0, 0, 0, 0)'
PAINT = """s => [...document.querySelectorAll(s)].filter(e => e.checkVisibility()).slice(0, 2).map(e => { const c = getComputedStyle(e); return [c.backgroundColor, c.borderTopColor, c.color]; })"""
# De lo último que se ve de una sección a la letra del título siguiente (las cajas de título miden 44 px).
AIR = """([title, before]) => { const seen = s => [...document.querySelectorAll(s)].filter(e => e.checkVisibility() && e.getClientRects().length);
  const h = seen(title)[0], b = seen(before).at(-1); if (!h || !b) return null; const r = document.createRange(); r.selectNodeContents(h);
  return Math.round(r.getBoundingClientRect().top - b.getBoundingClientRect().bottom); }"""


def check(ok, msg):
    if not ok: FAIL.append(msg); print('  ✗', msg)


def visit(page, query):
    page.goto(page.url.split('?')[0] + query, wait_until='load', timeout=60000); page.wait_for_timeout(1500)


for dark in (True, False):
    tag = 'noche' if dark else 'día'
    with fp.full_page(fake_js=FAKE, dark=dark, width=390, height=844, scale=1) as page:
        for query, box in (('', '#camHomeJornada .cam-boleto-choice'), ('?s=nfl', '#camHoy .cam-boleto-choice'), ('?s=futbol', '#camHoy .cam-boleto-choice'),
                           ('?s=nfl&v=takes', '#freeTakesFeed .cam-boleto-choice'), ('?s=takes', '#camTakesPage .cam-tk-choice')):
            visit(page, query)
            for side, color in (('.is-no', NO), ('.is-yes', YES)):
                got = page.evaluate(PAINT, box + side)
                check(got and all(g == [PAPER, color, color] for g in got), f'{tag} {query or "inicio"} {side}: {got}')
        visit(page, '?s=nfl&v=takes')
        rope = page.evaluate(PAINT, '#camLaCuerda .cam-cu-choice')
        check(len(rope) == 2 and all(r[0] == PAPER and r[1] == r[2] for r in rope), f'{tag} cuerda sin votar: {rope}')
        page.locator('#freeTakesFeed .cam-boleto-choice.is-no').first.click(); page.wait_for_timeout(700); page.mouse.move(0, 0); page.wait_for_timeout(300)
        voted = page.evaluate(PAINT, '#freeTakesFeed .cam-boleto-choice[aria-pressed="true"]')
        check(voted and voted[0][0] == NO, f'{tag} el elegido se queda lleno: {voted}')
        other = page.evaluate(PAINT, '#freeTakesFeed .cam-boleto-choice.is-plain')
        check(other and other[0][0] == PAPER and other[0][2] != 'rgb(243, 235, 221)', f'{tag} el otro se lee sobre papel: {other}')

        for query, title, before in (('?s=nfl', '#camHoy .cam-boleto-head h2', '#camNflSemanaBody'), ('?s=nfl', '#camHoyRank h2', '#camHoy .cam-boleto-card'),
                                     ('?s=nfl', '#camSportNewsTitle', '#camHoyRank article'), ('?s=nfl&v=takes', '#camLaCuerda .cam-cu-heading', '#camNflTakePrompt'),
                                     ('?s=nfl&v=takes', '#aeTakesFeedHeading', '#camLaCuerda'), ('?s=picks&v=historial', '#cpSettleHistory .cam-res-title', '.cam-res-mine')):
            if f'?s={page.url.split("?s=")[-1]}' != query: visit(page, query)
            air = page.evaluate(AIR, [title, before])
            check(air is not None and 44 <= air <= 52, f'{tag} {query} {title}: {air} px')

        visit(page, '?s=nfl')
        news = page.evaluate("[...document.querySelectorAll('#camSportNews .cam-sn-item')].map(i => [i.querySelector('.cam-sn-open').textContent, Boolean(i.querySelector('.cam-hj-art svg')), [...i.querySelectorAll('.cam-news-interaction')].map(b => b.innerText.trim())])")
        check(news and not any(t == '0' for _, _, counts in news for t in counts), f'{tag} noticias sin ceros: {news}')
        check(all(art == bool(re.search('power rankings', title, re.I)) for title, art, _ in news), f'{tag} Power Rankings con dibujo: {news}')
        check(not page.errors, f'{tag} errores {page.errors}')
print(f'{len(FAIL)} fallos' if FAIL else 'calma: todo OK'); sys.exit(bool(FAIL))
