"""«Publicar mi Take» con ejemplos que se creen (18 dic 2026).

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red).
A 390 px, de noche y de día:
  · arriba se pide una frase «que alguien pueda discutir»;
  · el título y el Take traen un ejemplo en voz de aficionado («Ej.: …») que cambia
    con el deporte (NFL → Bears, Dak…; Fútbol → Liverpool, Bayern…);
  · si lo escrito suena a apuesta («al menos 30 puntos», «más de 2.5 goles», «momio»)
    sale el aviso con «Subirlo como Pick», y se va al escribir una opinión;
  · «Subirlo como Pick» cierra el formulario del Take y abre el de Picks;
  · las ideas de la semana NFL ya no son líneas de apuesta;
  · sin errores ni desbordamiento horizontal.

Uso: python3 -B tests/take-composer-creible.py [--shots DIR]
"""
import importlib.util, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

FAKE = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
try { localStorage.setItem('cam_intro_seen_v1', JSON.stringify({bienvenida: '2026-12-18', nfl: '2026-12-18', futbol: '2026-12-18', picks: '2026-12-18'})); } catch (e) {}
(() => { const F = window.__fake; F.user = { id: 'u-me', email: 'yo@example.com', user_metadata: { username: 'yo' } }; })();
"""

FAILS = []
def check(cond, msg):
    print(('ok  ' if cond else 'FAIL') + ' ' + msg)
    if not cond: FAILS.append(msg)

STATE = """() => {
  const d = document.getElementById('aeTakeComposerDialog'), f = document.getElementById('freeTakesForm');
  const hint = f.querySelector('.cam-tc-pickhint'), ask = d.querySelector('.cam-tc-ask');
  return { open: d.open, ask: ask ? ask.innerText : '', askVisible: !!ask && ask.getClientRects().length > 0,
    title: f.title.placeholder, body: f.body.placeholder, hint: !hint.hidden && hint.getClientRects().length > 0,
    hintText: hint.innerText, pick: !!document.getElementById('cpComposePanel')?.open,
    wide: document.documentElement.scrollWidth > innerWidth + 1, shell: d.querySelector('.ae-take-composer-shell').scrollWidth > d.querySelector('.ae-take-composer-shell').clientWidth + 1 };
}"""

def type_in(page, sel, text):
    page.fill(sel, text)
    page.dispatch_event(sel, 'input')

def run(dark):
    tag = 'noche' if dark else 'dia'
    with fp.full_page(fake_js=FAKE, dark=dark, width=390, height=844) as page:
        page.evaluate("() => window.aeOpenTakeComposer('NFL')")
        page.wait_for_timeout(500)
        s = page.evaluate(STATE)
        check(s['open'], tag + ': se abre «Publicar mi Take»')
        check(s['askVisible'] and 'que alguien pueda discutir' in s['ask'], tag + ': se pide una frase discutible')
        nfl = ['Bears', 'Dak', 'campeón no está', 'MVP']
        check(s['title'].startswith('Ej.: ') and any(w in s['title'] for w in nfl), tag + ': ejemplo NFL en el título → ' + s['title'])
        check(s['body'].startswith('Ej.: ') and 'Lamine' not in s['body'], tag + ': ejemplo en el Take → ' + s['body'][:60])
        check(not s['hint'], tag + ': sin aviso al abrir')
        if SHOTS: page.screenshot(path=str(SHOTS / ('composer-' + tag + '.png')))
        page.evaluate("() => { const r = document.querySelector('#freeTakesForm input[name=sport][value=football]'); r.checked = true; r.dispatchEvent(new Event('change', {bubbles: true})); }")
        page.wait_for_timeout(100)
        s = page.evaluate(STATE)
        futbol = ['Arsenal', 'Bayern', 'Gilberto', 'Madrid', 'Cruz Azul']
        check(any(w in s['title'] for w in futbol), tag + ': al elegir Fútbol cambia el ejemplo → ' + s['title'])
        type_in(page, '#aeTakeTitle', 'Green Bay anotará al menos 30 puntos ante Miami')
        page.wait_for_timeout(100)
        s = page.evaluate(STATE)
        check(s['hint'] and 'suena a apuesta' in s['hintText'] and 'Subirlo como Pick' in s['hintText'], tag + ': línea de puntos → aviso de Pick')
        if SHOTS:
            page.evaluate("() => document.querySelector('.cam-tc-pickhint').scrollIntoView({block: 'center'})")
            page.screenshot(path=str(SHOTS / ('aviso-' + tag + '.png')))
        check(not s['wide'] and not s['shell'], tag + ': sin desbordamiento horizontal')
        type_in(page, '#aeTakeTitle', 'Los Bears llegan al Super Bowl')
        page.wait_for_timeout(100)
        check(not page.evaluate(STATE)['hint'], tag + ': opinión → sin aviso')
        for bet in ['Más de 2.5 goles en el Clásico', 'Momio +150 a Seattle']:
            type_in(page, '#aeTakeTitle', bet)
            page.wait_for_timeout(50)
            check(page.evaluate(STATE)['hint'], tag + ': aviso con «' + bet + '»')
        page.click('.cam-tc-pickhint-btn')
        page.wait_for_timeout(600)
        s = page.evaluate(STATE)
        check(not s['open'] and s['pick'], tag + ': «Subirlo como Pick» abre el formulario de Picks')
        errors = [e for e in page.errors]
        check(not errors, tag + ': sin errores de JavaScript ' + str(errors[:2]))

def nfl_ideas():
    src = (ROOT / 'assets/cam-nfl-semana.js').read_text(encoding='utf-8')
    check('ganan por 10 o más' not in src and 'remontan en el último cuarto' not in src, 'NFL: las ideas ya no son líneas de apuesta')
    for f in ('assets/cam-nfl-semana.js', 'assets/cam-football-semana.js'):
        check('más vale si aciertas' not in (ROOT / f).read_text(encoding='utf-8'), f + ': ya no habla de valer (los Takes no dan puntos)')

run(True); run(False); nfl_ideas()
print('\n' + ('OK' if not FAILS else str(len(FAILS)) + ' FALLOS'))
sys.exit(1 if FAILS else 0)
