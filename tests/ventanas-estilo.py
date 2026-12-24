"""Las ventanas con el estilo de la casa (24 dic 2026), sobre la página completa.
Uso: python3 -B tests/ventanas-estilo.py [--shots DIR]
Abre cada ventana a 390 y 1366 px, de noche y de día, y comprueba que:
  · solo hay Playfair Display e Inter, sin sombras ni degradados;
  · el fondo es el de la casa (#061426 de noche, #f3ebdd de día);
  · cerrar es una × de 44 px sin círculo y nada se sale por los lados.
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
FAIL = []
# nombre: (cómo se abre, qué es la ventana, su botón de cerrar)
WINDOWS = {
    'liga-cam': ("window.CamLeagues.open('nfl')", '#camLeagueDialog', '.cam-league-close'),
    'cuenta': ("document.querySelector('header [aria-label^=\"Perfil\"], .cam-header-profile')?.click()", '#userAuthModal .cam-access-shell', '.cam-access-close'),
    'bienvenida': ("window.camIntro.open('bienvenida')", '#camIntro .cam-intro-sheet', '.cam-intro-close'),
    'que-hay-nfl': ("window.camIntro.open('nfl')", '#camIntro .cam-intro-sheet', '.cam-intro-close'),
    'pie': ("[...document.querySelectorAll('#camFooter button')].find(b => /Preguntas frecuentes/.test(b.textContent)).click()", '#camFooterDialog', '[data-foot-close]'),
    'noticias': ("document.querySelector('#aeNewsArchiveDialog').showModal()", '#aeNewsArchiveDialog', '.ae-news-archive-close'),
    'prepara-tu-pick': ("document.querySelector('#cpComposePanel').showModal()", '#cpComposePanel', '#cpComposeClose'),
    'todos-los-picks': ("document.querySelector('#cpArchiveDialog').showModal()", '#cpArchiveDialog', '#cpArchiveClose'),
    'perfil': ("document.querySelector('#aeProfileDialog').showModal()", '#aeProfileDialog', None),
}
READ = """([sel, close]) => { const box = document.querySelector(sel); if (!box || !box.getClientRects().length) return null;
  const vis = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length, cls = e => (e.id ? '#' + e.id : '') + '.' + (e.className.baseVal ?? e.className);
  const all = [box, ...box.querySelectorAll('*')].filter(vis).filter(e => e.getBoundingClientRect().width > 2), cs = getComputedStyle(box), x = close && box.querySelector(close), xs = x && getComputedStyle(x), r = x && x.getBoundingClientRect();
  return {
    fonts: [...new Set(all.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName))
      .filter(e => !/^"?(Playfair Display|Inter|Font Awesome)/.test(getComputedStyle(e).fontFamily)).map(e => cls(e) + ' ' + getComputedStyle(e).fontFamily.split(',')[0]))].slice(0, 6),
    shadows: [...new Set(all.filter(e => { const s = getComputedStyle(e).boxShadow; return s !== 'none' && !/inset/.test(s) && !/ 0px 0px 0px 2px/.test(s); }).map(cls))].slice(0, 6),
    gradients: [...new Set(all.filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).map(cls))].slice(0, 6),
    bg: cs.backgroundColor, overflow: Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - innerWidth),
    close: x ? { w: Math.round(r.width), h: Math.round(r.height), border: parseFloat(xs.borderTopWidth), bg: xs.backgroundColor } : null }; }"""


def check(ok, msg):
    if not ok: FAIL.append(msg); print('  ✗', msg)


for width, height in ((390, 844), (1366, 900)):
    for dark in (True, False):
        tag = f"{width} {'noche' if dark else 'día'}"
        with fp.full_page(dark=dark, width=width, height=height) as page:
            for name, (how, sel, close) in WINDOWS.items():
                page.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.camIntro?.close(); document.querySelector('#userAuthModal')?.classList.add('hidden')")
                page.wait_for_timeout(250); page.evaluate(how); page.wait_for_timeout(500)
                r = page.evaluate(READ, [sel, close])
                if r is None: check(False, f'{tag} · {name}: no se abre'); continue
                check(not r['fonts'], f"{tag} · {name}: otras letras {r['fonts']}")
                check(not r['shadows'], f"{tag} · {name}: sombras {r['shadows']}")
                check(not r['gradients'], f"{tag} · {name}: degradados {r['gradients']}")
                check(r['bg'] == ('rgb(6, 20, 38)' if dark else 'rgb(243, 235, 221)'), f"{tag} · {name}: fondo {r['bg']}")
                check(r['overflow'] <= 1, f"{tag} · {name}: se sale {r['overflow']} px")
                if close:
                    c = r['close']; check(c and c['w'] >= 44 and c['h'] >= 44 and c['border'] == 0 and c['bg'] == 'rgba(0, 0, 0, 0)', f'{tag} · {name}: cerrar {c}')
                if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True); page.screenshot(path=str(SHOTS / f"{name}-{tag.replace(' ', '-')}.png"))
        print('ok' if not FAIL else 'con fallos', tag)
print(f'{len(FAIL)} fallos' if FAIL else 'ventanas-estilo: todo OK'); sys.exit(bool(FAIL))
