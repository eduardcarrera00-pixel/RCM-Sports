"""Notificaciones › «Tus aciertos» (23 dic 2026).

Página completa en Chromium con tests/full-page.py y el Supabase falso. A 320, 390
y 1366 px, de día y de noche:

  · un boleto por cada jornada de quiniela con aciertos, Take que se cumplió y Pick
    ganado, encima de las dos columnas, que siguen a la par y con sitio para leer;
  · se pasan de lado y asoma el siguiente; con uno solo, ocupa todo el ancho;
  · los nuevos suman al globito y llevan punto; abrir el panel los marca como vistos;
  · cada uno lleva a lo suyo: tus jornadas, el Take o el Pick;
  · sin aciertos, o si la consulta falla, el panel queda como antes.

Uso: python3 -B tests/avisos-aciertos.py [--shots DIR] [--only 390-noche]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
BASE = (ROOT / 'tests/avisos-columnas.py').read_text(encoding='utf8')
MODEL = BASE.split('MODEL = r"""', 1)[1].split('"""', 1)[0]
CLIPPED = (ROOT / 'tests/parties.py').read_text(encoding='utf8').split('CLIPPED = r"""', 1)[1].split('"""', 1)[0]
ME = 'a0000000-0000-4000-8000-000000000001'

HITS = r"""
(() => {
const F = window.__fake, MODE = %s, at = h => new Date(Date.now() - h * 36e5).toISOString();
const all = [
  {key: 'nfl|2026|16', kind: 'quiniela', sport: 'nfl', round: 16, hits: 9, resolved: 13, total: 16, points: 18, at: at(3), fresh: true},
  {key: 'take|t1', kind: 'take', target: 'suarez', title: 'Real Madrid ganará en casa del Arsenal el 9 de diciembre', score: 'Arsenal 2–4 Real Madrid', believers: 3, votes: 13, at: at(20), fresh: true},
  {key: 'pick|c1', kind: 'pick', target: 'c1000001', title: 'Paris St-G v Barcelona', odds: 240, points: 2.4, at: at(50), fresh: false},
  {key: 'football|premier|2026|26', kind: 'quiniela', sport: 'football', competition: 'premier', round: 26, first: '2026-11-29T20:00:00Z', last: '2026-12-02T20:00:00Z', hits: 3, resolved: 3, total: 3, points: 11, at: at(24 * 8), fresh: false},
  {key: 'take|t2', kind: 'take', target: 'suarez', title: 'Minnesota recibirá como máximo 23 puntos de Carolina y además ganará el partido por más de diez puntos de diferencia', score: null, believers: 1, votes: 1, at: at(24 * 9), fresh: false},
  {key: 'pick|c2', kind: 'pick', target: 'c1000002', title: 'Chiefs ganan', odds: -110, points: 0.91, at: at(24 * 12), fresh: false}
];
let list = MODE === 'nada' || MODE === 'falla' ? [] : MODE === 'uno' ? all.slice(0, 1) : all;
F.rpc.cam_my_hits = () => MODE === 'falla' ? {data: null, error: {message: 'no existe'}} : ({data: JSON.parse(JSON.stringify(list)), error: null});
window.__seen = [];
F.rpc.cam_mark_hits_seen = ({p_until}) => { window.__seen.push(p_until); list = list.map(h => h.at <= p_until ? {...h, fresh: false} : h); return {data: null, error: null}; };
})();
"""

STATE = r"""() => {
  const p = document.getElementById('aeNotificationsDialog'), text = n => n ? n.textContent.replace(/\s+/g, ' ').trim() : null;
  const box = n => { const r = n.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom}; };
  const wins = p.querySelector('.cam-av-wins'), strip = p.querySelector('.cam-av-tickets');
  return {open: p.open, vw: innerWidth, vh: innerHeight, wins: wins ? box(wins) : null, wide: strip ? strip.scrollWidth - strip.clientWidth : 0, tall: strip ? strip.scrollHeight - strip.clientHeight : 0,
    cols: [...p.querySelectorAll('.cam-av-col')].map(box),
    tickets: [...p.querySelectorAll('.cam-av-ticket')].map(t => ({figure: text(t.querySelector('.cam-av-figure')), of: text(t.querySelector('.cam-av-of')), kind: text(t.querySelector('.cam-av-won-kind')), title: text(t.querySelector('.cam-av-won-title')),
      note: text(t.querySelector('.cam-av-won-note')), time: text(t.querySelector('time')), unread: t.classList.contains('is-unread'), label: t.getAttribute('aria-label'), box: box(t), fig: box(t.querySelector('.cam-av-figure')), stub: box(t.querySelector('.cam-av-stub'))})),
    small: [...p.querySelectorAll('.cam-av-wins *')].filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && parseFloat(getComputedStyle(n).fontSize) < 13).length,
    badge: text(document.getElementById('aeNotificationsBadge')), focus: document.activeElement?.id};
}"""

failures = []
def check(ok, label):
    if not ok: failures.append(label); print('  FALLA:', label)

def model(hits='todo', alerts='normal'): return MODEL % {'me': json.dumps(ME), 'mode': json.dumps(alerts)} + HITS % json.dumps(hits)

def open_panel(page):
    page.wait_for_timeout(300)
    badge = page.evaluate("document.querySelector('.cam-profile-badge')?.textContent||''")
    page.click('#camNavProfile'); page.wait_for_timeout(900)
    page.click('#aeNotificationsButton'); page.wait_for_timeout(700)
    return badge, page.evaluate(STATE)

def shot(page, name):
    if SHOTS: page.screenshot(path=str(SHOTS / (name + '.png')))

def layout(s, t):
    w, (a, b) = s['wins'], s['cols']
    check(s['open'], f'{t}: el panel no abre')
    check(w and w['bottom'] <= a['y'] + .5 and w['x'] >= -.5 and w['right'] <= s['vw'] + .5, f'{t}: los aciertos no van encima de las columnas')
    check(abs(a['y'] - b['y']) < 1 and abs(a['h'] - b['h']) < 1 and b['bottom'] <= s['vh'] + .5, f'{t}: las columnas no van a la par')
    check(a['h'] >= 220, f'{t}: a las columnas les quedan {a["h"]:.0f} px')
    check(s['tall'] <= 0 and not s['small'], f'{t}: boletos cortados por abajo o letra menor de 13 px')
    check(all(k['fig']['x'] >= k['stub']['x'] and k['fig']['right'] <= k['stub']['right'] - 10 for k in s['tickets']), f'{t}: la cifra se sale del laurel')
    check(len({round(k['box']['h']) for k in s['tickets']}) == 1, f'{t}: boletos de distinto alto')
    check(s['focus'] == 'aeNotificationsTitle', f'{t}: al abrir, el foco va a {s["focus"]}')

def run(width, dark):
    tag = f'{width}-{"noche" if dark else "dia"}'
    if ONLY and ONLY != tag: return
    print(tag)
    size = dict(dark=dark, width=width, height=568 if width == 320 else 844 if width < 761 else 900)
    with fp.full_page(fake_js=model(), **size) as page:
        badge, s = open_panel(page); layout(s, tag); shot(page, tag)
        # 4 avisos sin leer del modelo + 2 aciertos nuevos.
        check(badge == '6', f'{tag}: el globito dice {badge}')
        t = s['tickets']
        got = [(x['figure'], x['of'], x['kind'], x['note']) for x in t]
        check(got == [('9', 'de 13', 'Quiniela NFL', '+18 puntos · faltan 3 partidos'), ('✓', None, 'Tu Take se cumplió', 'Solo 3 de 13 lo vieron venir'), ('+240', None, 'Pick ganado', '+2,4 puntos'),
                      ('3', 'de 3', 'Quiniela Premier', '+11 puntos'), ('✓', None, 'Tu Take se cumplió', None), ('−110', None, 'Pick ganado', '+0,91 puntos')], f'{tag}: boletos {got}')
        check([x['title'] for x in t][0] == 'Jornada 16' and t[3]['title'] == 'Jornada del 29 nov–2 dic, perfecta', f'{tag}: títulos {[x["title"] for x in t]}')
        check([x['unread'] for x in t] == [True, True] + [False] * 4, f'{tag}: nuevos mal señalados')
        check(t[0]['label'].startswith('Quiniela NFL: Jornada 16. 9 aciertos de 13. +18 puntos') and t[0]['label'].endswith('Nuevo'), f'{tag}: lector de pantalla {t[0]["label"]}')
        check(s['wide'] > 0 and t[1]['box']['x'] < s['vw'], f'{tag}: no asoma el siguiente')
        check(page.evaluate("window.__seen.length") == 1 and not s['badge'], f'{tag}: no quedan marcados como vistos ({s["badge"]})')
        # Lo que queda fuera por la derecha es el carrusel; el Take larguísimo, en dos líneas.
        bad = [x for x in page.evaluate(CLIPPED, '#aeNotificationsDialog') if not x.startswith(('cam-av-tickets corta', 'fuera de la pantalla')) and 'Minnesota recibirá' not in x]
        check(not bad, f'{tag}: textos cortados {bad}')
        # Se pasan de lado y refrescar no los devuelve al principio.
        page.evaluate("document.querySelector('.cam-av-tickets').scrollTo({left:9999,behavior:'instant'})"); page.wait_for_timeout(200)
        before = page.evaluate("document.querySelector('.cam-av-tickets').scrollLeft"); shot(page, tag + '-final')
        page.evaluate("window.dispatchEvent(new Event('focus'))"); page.wait_for_timeout(400)
        check(before > 0 and page.evaluate("document.querySelector('.cam-av-tickets').scrollLeft") == before, f'{tag}: refrescar mueve los boletos')
        # Pick → su detalle; con el perfil cerrado.
        page.evaluate("window.__opened=[];window.aeOpenPickDetail=id=>window.__opened.push(id);document.querySelectorAll('.cam-av-ticket')[2].click()"); page.wait_for_timeout(500)
        gone = page.evaluate("[document.getElementById('aeNotificationsDialog').open,document.getElementById('aeProfileDialog').open,window.__opened]")
        check(gone == [False, False, ['c1000001']], f'{tag}: el Pick no abre {gone}')
        # Al volver ya no son nuevos.
        page.click('#camNavProfile'); page.wait_for_timeout(700); page.click('#aeNotificationsButton'); page.wait_for_timeout(500)
        check(not any(x['unread'] for x in page.evaluate(STATE)['tickets']), f'{tag}: al volver siguen como nuevos')
        # Quiniela → tus jornadas, en el perfil.
        page.evaluate("document.querySelectorAll('.cam-av-ticket')[0].click()"); page.wait_for_timeout(600)
        where = page.evaluate("[document.getElementById('aeNotificationsDialog').open,document.getElementById('aeProfileDialog').open,document.getElementById('aeProfileDialog').dataset.tab]")
        check(where == [False, True, 'party'], f'{tag}: la quiniela no lleva a tus jornadas {where}')
        check(not page.errors, f'{tag}: errores {page.errors[:2]}')
    for hits, alerts in (('uno', 'normal'), ('uno', 'vacio'), ('nada', 'normal'), ('falla', 'normal')):
        if width != 390 and hits != 'uno': continue
        with fp.full_page(fake_js=model(hits, alerts), **size) as page:
            badge, s = open_panel(page); name = f'{tag}-{hits}-{alerts}'; shot(page, name)
            if hits == 'uno':
                layout(s, name)
                check(s['wide'] <= 0 and (width > 760 or s['tickets'][0]['box']['w'] > s['vw'] - 24), f'{name}: un solo boleto no llena el ancho')
            else: check(s['open'] and s['wins'] is None and len(s['cols']) == 2 and badge == '4', f'{name}: sin aciertos cambia algo ({badge})')
            check(not page.errors, f'{name}: errores {page.errors[:2]}')

for w in (320, 390, 1366):
    for d in (True, False): run(w, d)
print('PASA: aciertos en las notificaciones.' if not failures else f'{len(failures)} fallas'); sys.exit(bool(failures))
