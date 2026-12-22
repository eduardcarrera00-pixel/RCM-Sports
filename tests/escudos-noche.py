#!/usr/bin/env python3
"""Escudos de equipos (22 dic 2026).

Comprueba con la página completa y datos de prueba que:
  · de noche sale la versión de ESPN para fondo oscuro (500-dark) y de día la de siempre, también
    al cambiar de tema sin recargar;
  · si a un equipo le falta la versión de noche se queda la de siempre, sin perder el escudo;
  · los discos claros de los Takes conservan el escudo de siempre;
  · ningún marco corta las esquinas: «¿Quién gana?», Power Rankings, quinielas y Takes, en
    teléfono y escritorio, de día y de noche.
"""
import base64
import importlib.util
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


fp = load('full_page_harness', ROOT / 'tests' / 'full-page.py')
grab = lambda file, name: re.search(name + r' = r"""(.*?)"""', (ROOT / 'tests' / file).read_text(encoding='utf-8'), re.S).group(1)
LOGOS = """(()=>{const T=window.__fake.tables;
for(const t of T.cam_football_teams||[])t.logo='https://a.espncdn.com/i/teamlogos/soccer/500/'+encodeURIComponent(t.id)+'.png';
for(const t of T.nfl_teams||[])t.logo='https://a.espncdn.com/i/teamlogos/nfl/500/'+String(t.id).toLowerCase()+'.png';})();"""
FAKE = grab('home-jornada.py', 'BASE') + LOGOS + grab('nfl-futbol-hoy.py', 'DATA') + LOGOS
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
VIEWS = [('Todos', None), ('NFL', 'hoy'), ('NFL', 'semana'), ('Fútbol', 'hoy'), ('Fútbol', 'semana'), ('Takes', None)]
CRESTS = """() => [...document.querySelectorAll('img[src*="/teamlogos/"]')].filter(i => i.getClientRects().length && !i.closest('#rankingStatic, #championsStatic')).map(i => {
  const r = i.getBoundingClientRect(); let cut = '';
  for (let n = i; n && n !== document.body; n = n.parentElement) {
    const s = getComputedStyle(n), q = n.getBoundingClientRect();
    if (n !== i && s.overflow === 'visible' || q.width > 600) continue;
    const raw = s.borderTopLeftRadius, rad = Math.min(/%/.test(raw) ? parseFloat(raw) / 100 * q.width : parseFloat(raw) || 0, q.width / 2);
    const dx = q.left + rad - r.left, dy = q.top + rad - r.top;
    if (dx > 0 && dy > 0 && Math.hypot(dx, dy) > rad + .5) cut = n.className || n.localName;
  }
  return { src: i.getAttribute('src'), night: /500-dark/.test(i.src), light: !!i.closest('.cam-tkv-crest'), cut, ok: i.naturalWidth > 0 };
})"""


def serve(route):
    url = route.request.url
    # Buffalo se queda sin versión de noche.
    route.fulfill(status=404, body='') if url.endswith('/500-dark/buf.png') else route.fulfill(body=PNG, content_type='image/png')


def go(page, category, tab):
    page.evaluate("([c, t]) => { filterByCategory(c); if (t) window.camSectionTabs?.select(t); }", [category, tab])
    page.wait_for_timeout(1100)
    page.evaluate("() => { for (const i of document.querySelectorAll('img')) i.loading = 'eager'; }")
    page.wait_for_timeout(350)


def main():
    for width in (390, 1366):
        with fp.full_page(FAKE, dark=True, width=width, height=900, scale=1) as page:
            page.context.route('https://a.espncdn.com/**', serve)
            page.reload(); page.wait_for_function('() => window.camSportHoy && window.camEscudos'); page.wait_for_timeout(900)
            total = discs = 0
            for category, tab in VIEWS:
                go(page, category, tab)
                for dark in (True, False):
                    page.evaluate("dark => document.documentElement.classList.toggle('dark', dark)", dark); page.wait_for_timeout(250)
                    for crest in page.evaluate(CRESTS):
                        where = f'{width} {category}/{tab} {"noche" if dark else "día"}: {json.dumps(crest, ensure_ascii=False)}'
                        assert not crest['cut'], f'esquinas cortadas · {where}'
                        assert crest['ok'], f'escudo sin cargar · {where}'
                        plain = crest['light'] or crest['src'].endswith('/buf.png')
                        assert crest['night'] == (dark and not plain), f'versión equivocada · {where}'
                        total += 1; discs += crest['light']
                page.evaluate("() => document.documentElement.classList.add('dark')")
            assert total > 20, f'{width}: solo {total} escudos'
            assert not page.errors, page.errors
            print(f'ok {width}: {total} escudos ({discs} en discos de Takes)')
    print('escudos-noche: OK')


if __name__ == '__main__':
    main()
