"""Inicio «Camino al Olimpo» en el teléfono y dictado del Take (14 dic 2026).

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red),
con los mismos datos de tests/home-jornada.py.

Cubre:
  · 320 y 390 px, de día y de noche: fecha en romanos, «Eso que solo tú ves venir.»,
    el orden Α Tu Take → Β Compite (Quinielas) → Γ Sube al Olimpo → meandro →
    El Ágora (Takes) → Picks → noticias; siete escudos; sin desbordamiento ni errores;
  · el rango de la cabecera marca su escalón (sin sesión: «Empiezas en Cobre»);
  · el micrófono abre el formulario y lo dictado llena «Tu Take» y el título vacío;
    sin reconocimiento de voz, el aviso del micrófono del teclado;
  · escritorio (1366 px): no se monta nada.

Uso: python3 -B tests/home-olimpo.py [--shots DIR]
"""
import importlib.util, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

FAKE_SR = r"""
window.SpeechRecognition = window.webkitSpeechRecognition = class {
  start() { setTimeout(() => {
    const res = (t, f) => { const a = [{transcript: t}]; a.isFinal = f; return a; };
    this.onresult?.({results: [res('los lions le ganan a los eagles por más de 10. goff tira tres touchdowns', true)]});
    setTimeout(() => this.onend?.(), 150);
  }, 150); }
  stop() { this.onend?.(); }
};
"""
NO_SR = "Object.defineProperty(window,'SpeechRecognition',{value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined});"

STATE = """() => {
  const q = s => document.querySelector(s), r = q('#camHomeJornada');
  const top = n => n ? Math.round(n.getBoundingClientRect().top + scrollY) : null;
  const shown = n => n && getComputedStyle(n).display !== 'none' && n.getBoundingClientRect().height > 0;
  return {
    on: document.body.classList.contains('cam-olimpo'),
    date: q('.cam-ol-date')?.textContent || '', title: q('.cam-ol-title')?.textContent || '',
    tops: ['.cam-ol-hero', '.cam-ol-take', '[data-row="jornada"]', '.cam-ol-rank', '.cam-ol-meander', '[data-row="takes"]', '#camHomePicks', '[data-row="news"]']
      .map(s => shown(r.querySelector(s)) ? top(r.querySelector(s)) : null),
    labels: [...document.querySelectorAll('.cam-ol-label-text')].map(n => n.textContent),
    medals: [...document.querySelectorAll('.cam-ol-medal')].map(n => n.textContent),
    quinielas: q('[data-row="jornada"] .cam-hj-heading')?.textContent,
    agora: q('[data-row="takes"] .cam-ol-agora')?.textContent,
    rungs: document.querySelectorAll('.cam-ol-rung .cam-rank-emblem').length,
    mine: q('.cam-ol-mine')?.textContent, mineRung: q('.cam-ol-rung.is-mine')?.dataset.rank,
    introHidden: [...document.querySelectorAll('[data-row="takes"] .cam-hj-item.is-take-intro')].every(n => !shown(n)),
    over: document.documentElement.scrollWidth - innerWidth
  };
}"""

def phone(width, dark):
    where = f'{width}px {"noche" if dark else "día"}'
    with fp.full_page(BASE + FAKE_SR, dark=dark, width=width, height=900) as page:
        page.wait_for_timeout(1200)
        st = page.evaluate(STATE)
        assert st['on'], f'{where}: sin cam-olimpo'
        assert re.match(r'^\S+ [IVXLC]+ · \S+$', st['date']), f'{where}: fecha {st["date"]}'
        assert st['title'] == 'Eso que solo tú ves venir.', f'{where}: titular {st["title"]}'
        tops = [t for t in st['tops'] if t is not None]
        assert len(tops) == 8 and tops == sorted(tops), f'{where}: orden {st["tops"]}'
        assert st['labels'] == ['Tu Take', 'Compite', 'Sube al Olimpo'] and st['medals'] == ['Α', 'Β', 'Γ'], f'{where}: pasos {st["labels"]} {st["medals"]}'
        assert st['quinielas'] == 'Quinielas' and st['agora'] == 'El Ágora', f'{where}: cabeceras {st["quinielas"]} / {st["agora"]}'
        assert st['rungs'] == 7 and st['mine'] == 'Empiezas en Cobre' and st['mineRung'] == 'cobre', f'{where}: escalera {st}'
        assert st['introHidden'], f'{where}: la invitación del Take sigue en el Ágora'
        assert st['over'] <= 0, f'{where}: desborda {st["over"]} px'
        # El rango de la cabecera marca su escalón.
        page.evaluate("() => { const b = document.getElementById('camHeaderRank'); b.hidden = false; b.dataset.rank = 'diamante'; }")
        page.wait_for_timeout(100)
        mine = page.evaluate("() => [document.querySelector('.cam-ol-mine').textContent, document.querySelector('.cam-ol-rung.is-mine').dataset.rank]")
        assert mine == ['Diamante · Tú', 'diamante'], f'{where}: rango {mine}'
        if SHOTS: page.screenshot(path=str(SHOTS / f'olimpo-{width}-{"noche" if dark else "dia"}.png'), full_page=True)
        # Micrófono → formulario abierto y texto dictado.
        page.click('.cam-ol-mic')
        page.wait_for_timeout(900)
        form = page.evaluate("""() => { const f = document.getElementById('freeTakesForm');
          return {open: document.getElementById('aeTakeComposerDialog').open, title: f.elements.title.value, body: f.elements.body.value,
                  pressed: f.querySelector('.cam-dictado-btn').getAttribute('aria-pressed')}; }""")
        assert form['open'] and form['pressed'] == 'false', f'{where}: formulario {form}'
        assert form['body'] == 'Los lions le ganan a los eagles por más de 10. goff tira tres touchdowns.', f'{where}: texto {form["body"]}'
        assert form['title'] == 'Los lions le ganan a los eagles por más de 10', f'{where}: título {form["title"]}'
        assert not page.errors, f'{where}: errores {page.errors}'
        print('ok', where)

for width in (390, 320):
    for dark in (False, True):
        phone(width, dark)

with fp.full_page(BASE + NO_SR, dark=False, width=390, height=900) as page:
    page.wait_for_timeout(1000)
    page.click('.cam-ol-mic')
    page.wait_for_timeout(500)
    hint = page.evaluate("document.querySelector('#freeTakesForm .cam-dictado-hint').textContent")
    assert 'micrófono del teclado' in hint, f'sin dictado: {hint}'
    assert not page.errors, page.errors
    print('ok sin reconocimiento de voz')

with fp.full_page(BASE, dark=True, width=1366, height=900) as page:
    st = page.evaluate("() => ({on: document.body.classList.contains('cam-olimpo'), built: !!document.querySelector('.cam-ol-hero'), dictado: !!document.querySelector('#freeTakesForm .cam-dictado-btn')})")
    assert st == {'on': False, 'built': False, 'dictado': True}, f'escritorio: {st}'
    assert not page.errors, page.errors
    print('ok 1366 (sin cambios en Inicio; el dictado está en el formulario)')

print('PASS: Inicio «Camino al Olimpo» en el teléfono y dictado del Take.')
