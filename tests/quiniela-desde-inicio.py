"""De «Ahora, demuéstralo» (Inicio) a la quiniela, por arriba (25 dic 2026).

Antes se bajaba hasta el primer partido por cerrar y se quedaban fuera «¿Quién gana?» y las ligas.
  · NFL y Fútbol, 390 y 320 px, noche y día, y ordenador: el templo entero y sus ligas (o días) a la
    vista, por debajo de las pestañas, también cuando el que cierra antes no es el partido del templo;
  · se abre la liga y el día del que cierra antes, y ese partido está en la página;
  · un partido tocado en otro sitio (focus sin «top») sigue llevando a su fila.

Uso: python3 -B tests/quiniela-desde-inicio.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
FAKE = re.search(r'FAKE = r"""(.*?)"""', (ROOT / 'tests/templo.py').read_text(encoding='utf-8'), re.S).group(1)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
LATE = "2099-01-01T18:00:00Z"
STATE = """() => {
  const nfl = document.body.classList.contains('ae-is-nfl'), root = document.getElementById(nfl ? 'camNflSemana' : 'camFootballSemana');
  const seen = n => !!n && n.getClientRects().length > 0, box = n => seen(n) ? n.getBoundingClientRect() : {top: -1, bottom: -1};
  const t = root.querySelector('.cam-templo[data-block]'), list = document.getElementById(nfl ? 'camNflGames' : 'camFootballGames');
  return {sport: nfl ? 'nfl' : 'football', tabs: Math.round(box(document.getElementById('camSectionTabs')).bottom), title: Math.round(box(t?.querySelector('.cam-tp-title')).top),
    frieze: Math.round(box(t?.querySelector('.cam-tp-frieze')).top), end: Math.round(box(t).bottom), vh: innerHeight, on: t?.querySelector('.cam-tp-frieze .is-active')?.textContent.trim(),
    duel: t?.textContent.replace(/\\s+/g, ' '), rows: [...list.querySelectorAll('.cam-nfl-game')].filter(seen).map(n => n.dataset.gameId), over: document.documentElement.scrollWidth - innerWidth};
}"""

# En los datos, el que cierra antes no es el del templo: Valencia–Atlético va antes que Barça–Madrid; HOU–PHI está solo en su día.
CASES = {'football': {'nflAll': {'kickoff': LATE}}, 'nfl': {'ftAll': {'kickoff': LATE}}}
for sport, data in CASES.items():
    for width, height, dark in ((390, 844, True), (390, 844, False), (320, 640, True), (1366, 900, True)):
        where = f'{sport} {width} {"noche" if dark else "día"}'
        with fp.full_page(fake_js=FAKE % json.dumps(data), dark=dark, width=width, height=height, touch=width < 761) as page:
            page.wait_for_selector('.cam-ag-main'); page.wait_for_timeout(800)
            page.locator('.cam-ag-main').click()
            page.wait_for_function("s => { const q = window[s]?.snapshot?.(); return q?.loaded && !q.loading; }", arg='camNflQuiniela' if sport == 'nfl' else 'camFootballQuiniela', timeout=15000)
            page.wait_for_timeout(1500)
            s = page.evaluate(STATE)
            assert s['sport'] == sport and s['over'] <= 0, f'{where}: {s}'
            assert s['tabs'] <= s['title'] < s['frieze'] and s['end'] <= s['vh'], f'{where}: el templo no se ve entero {s}'
            if sport == 'football': assert s['on'] == 'LaLiga' and '9002' in s['rows'], f'{where}: liga y día {s}'
            if SHOTS: page.screenshot(path=str(SHOTS / f'entrada-{sport}-{width}-{"noche" if dark else "dia"}.png'))
            if sport == 'football' and width == 390 and dark:
                page.evaluate("() => window.camFootballQuiniela.focus('9002')"); page.wait_for_timeout(500)
                r = page.evaluate("() => { const n = document.querySelector('#camFootballGames [data-game-id=\"9002\"]'), b = n.getBoundingClientRect(); return [document.activeElement === n, b.top > 0 && b.bottom < innerHeight]; }")
                assert r == [True, True], f'{where}: tocar un partido lleva a su fila {r}'
            assert not page.errors, f'{where}: {page.errors}'
            print('ok', where)
print('PASS: de Inicio a la quiniela, con «¿Quién gana?» y las ligas a la vista.')
