"""El Pick histórico cierra Picks › Historial (22 dic 2026) sobre la página completa.
Uso: python3 -B tests/pick-historico-historial.py
Comprueba en 320/390/900/1100/1366 px, día y noche: solo sale en Historial, debajo de todos
los días y con su mismo ancho; no aparece en Picks ni en Chefs; sin desplazamiento horizontal.
"""
import importlib.util, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
ROWS = [{'id': '%08d-0000-4000-8000-000000000000' % n, 'user_id': 'u%d' % n, 'author': 'aficionado_%d' % n, 'title': 'Pick %d' % n,
         'legs': [{'event': 'Tampa Bay Buccaneers vs. New Orleans Saints', 'sport': 'NFL', 'selection': 'Ganador del partido: New Orleans Saints'}],
         'american_odds': 700 - n * 20, 'decimal_odds': 8 - n * .2, 'moderation_status': 'approved', 'outcome': 'won' if n < 9 else 'lost',
         'result_points': 7 - n * .2 if n < 9 else -1, 'event_date': '2026-12-%02d' % (20 - n // 5), 'created_at': '2026-12-10T12:00:00Z',
         'settled_at': '2026-12-20T22:00:00Z'} for n in range(1, 16)]
FAKE = 'window.__fake.tables=Object.assign(window.__fake.tables||{},{ae_pick_feed:' + json.dumps(ROWS) + '});'
READ = """() => { const box = s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null;
    const r = e.getBoundingClientRect(); return {l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top + scrollY), b: Math.round(r.bottom + scrollY)}; };
  return {history: box('#cpSettleHistorySection'), days: document.querySelectorAll('#cpSettleHistory .cam-hist-day').length, historic: box('#aeHomePickHistoric'),
    card: box('#aeHomePickHistoricPick .cam-historic-record'), overflow: document.documentElement.scrollWidth - innerWidth}; }"""
failures = []
for width in (320, 390, 900, 1100, 1366):
    for dark in (False, True):
        where = f'{width}-{"noche" if dark else "dia"}'
        with fp.full_page(fake_js=FAKE, dark=dark, width=width, height=900, scale=1) as page:
            page.evaluate("filterByCategory('Picks')"); page.wait_for_timeout(600)
            for tab in ('picks', 'chefs', 'historial'):
                page.click(f'#camSectionTabs [data-tab="{tab}"]'); page.wait_for_timeout(500)
                d = page.evaluate(READ)
                ok = d['overflow'] <= 0
                if tab == 'historial':
                    ok = ok and d['history'] and d['days'] > 1 and d['card'] and d['historic']['t'] >= d['history']['b'] \
                        and abs(d['historic']['l'] - d['history']['l']) <= 1 and abs(d['historic']['r'] - d['history']['r']) <= 1
                else:
                    ok = ok and not d['historic'] and not d['history']
                if not ok:
                    failures.append(f'{where} {tab}: {d}')
            if page.errors:
                failures.append(f'{where}: {page.errors}')
print('\n'.join(failures) or 'OK: el Pick histórico cierra el Historial (320–1366 px, día y noche)')
raise SystemExit(bool(failures))
