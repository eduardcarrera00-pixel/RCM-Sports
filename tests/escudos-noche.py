#!/usr/bin/env python3
"""Escudos de equipos (22 dic 2026).

Comprueba con la página completa y datos de prueba que:
  · de noche sale la versión de ESPN para fondo oscuro (500-dark) y de día la de siempre, también
    al cambiar de tema sin recargar;
  · si a un equipo le falta la versión de noche se queda la de siempre, sin perder el escudo;
  · los discos claros de los Takes conservan el escudo de siempre, y también el cuadro de «por qué
    está en este puesto» y el equipo elegido (dorado) en la quiniela de Fútbol y la liguilla;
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
grab = lambda file, name: re.search(name + r'(?: =)? r"""(.*?)"""', (ROOT / 'tests' / file).read_text(encoding='utf-8'), re.S).group(1)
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


PICK = grab('quiniela-guardar-al-tocar.py', 'COMMON') + grab('quiniela-guardar-al-tocar.py', r'FOOTBALL = COMMON \+') + LOGOS
# Los dos partidos, el mismo día a cualquier hora de la prueba (uno está en el templo y el otro en la lista).
PICK += 'window.__fake.tables.cam_football_games[1].kickoff = window.__fake.tables.cam_football_games[0].kickoff;'
# Claridad del fondo que queda detrás de cada escudo (0 negro, 1 blanco).
BEHIND = """root => [...document.querySelectorAll(root + ' img')].filter(i => i.getClientRects().length && /teamlogos/.test(i.src)).map(i => {
  let light = null;
  for (let n = i.parentElement; n && light === null; n = n.parentElement) {
    const s = getComputedStyle(n), all = [s.backgroundColor, ...(s.backgroundImage.match(/rgba?\\([^)]*\\)/g) || [])];
    for (const c of all) { const [r, g, b, a = 1] = c.match(/[\\d.]+/g).map(Number); if (a > .5) light = (.3 * r + .59 * g + .11 * b) / 255; }
  }
  return { src: i.getAttribute('src'), night: /500-dark/.test(i.src), light };
})"""


def backdrop(page, root, where, need):
    found = page.evaluate(BEHIND, root)
    assert len(found) >= need, f'{where}: {len(found)} escudos'
    dark = page.evaluate("document.documentElement.classList.contains('dark')")
    for crest in found:
        assert crest['night'] == (dark and crest['light'] < .45), f'{where}: escudo que no pega con su fondo {crest}'
    return found


def light_spots():
    for width in (390, 1366):
        with fp.full_page(FAKE, dark=True, width=width, height=900, scale=1) as page:
            page.context.route('https://a.espncdn.com/**', serve)
            page.reload(); page.wait_for_function('() => window.camSportHoy && window.camEscudos'); page.wait_for_timeout(900)
            go(page, 'NFL', 'hoy')
            page.evaluate("() => [...document.querySelectorAll('[data-rank-sport][data-team-id]')].find(li => li.getClientRects().length && li.querySelector('img')).click()")
            page.wait_for_selector('#aeRankNote img'); page.wait_for_timeout(250)
            for dark in (True, False, True):
                page.evaluate("dark => document.documentElement.classList.toggle('dark', dark)", dark); page.wait_for_timeout(200)
                crest = backdrop(page, '#aeRankNote', f'{width} ventana del puesto', 1)[0]
                # 1 ene 2027: sin cuadro claro; el escudo va sobre el color de la ventana, como en la lista.
                assert (crest['light'] < .45) == dark, crest
        with fp.full_page(PICK, dark=True, width=width, height=900, scale=1) as page:
            page.context.route('https://a.espncdn.com/**', serve)
            page.reload(); page.wait_for_function('() => window.camSportHoy && window.camEscudos'); page.wait_for_timeout(900)
            go(page, 'Fútbol', 'semana'); page.wait_for_selector('#camFootballGames .cam-nfl-team:visible')
            backdrop(page, '#camFootballGames', f'{width} quiniela sin elegir', 2)
            for side in ('home', 'away'):
                page.evaluate("side => document.querySelector(`#camFootballGames .cam-nfl-game:not([hidden]) .cam-nfl-team[data-side=\"${side}\"]`).click()", side)
                page.wait_for_timeout(700)
                found = backdrop(page, '#camFootballGames', f'{width} quiniela, elegido {side}', 2)
                assert sum(c['light'] > .45 for c in found) == 1, f'{width}: falta el elegido en dorado {found}'
            page.evaluate("() => document.documentElement.classList.remove('dark')"); page.wait_for_timeout(250)
            backdrop(page, '#camFootballGames', f'{width} quiniela de día', 2)
            assert not page.errors, page.errors
        print(f'ok {width}: ventana del puesto y equipo elegido')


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
    light_spots()
    print('escudos-noche: OK')


if __name__ == '__main__':
    main()
