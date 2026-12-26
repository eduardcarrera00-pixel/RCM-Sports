"""Moverse por el perfil (26 dic 2026, los cinco arreglos del audit del perfil que pidió Eduard).

  · Una fila de quiniela en Resumen abre su tabla, arriba, en el perfil propio y en el ajeno.
  · Con la página bajada, otra pestaña empieza por su principio; arriba del todo no se mueve nada.
  · La insignia dice liga y mes, y un podio de un mes cerrado cuenta como medalla.
  · Un perfil que no existe lo dice, sin rango, pestañas ni botones; de uno que sí, no queda rastro.
  · Sin sesión, «Mi perfil» explica para qué es la cuenta y, al entrar, se abre (y no la pide dos veces).
  · De paso: los votos de un Pick dicen «en contra / a favor», las jornadas van en a. m. / p. m. y el campo
    del nombre lleva un solo marco.

Uso: python3 -B tests/perfil-recorrido.py
"""
import importlib.util, json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
def source(name): return re.search(r'MODEL = r"""(.*?)"""', (ROOT / f'tests/{name}.py').read_text(encoding='utf-8'), re.S).group(1)
GROUP, PICKS = source('grupo-perfil'), source('perfil-picks')
ME, OTHER = 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002'
def model(mode='sin', viewer=ME, extra='', base=GROUP): return base % {'me': json.dumps(ME), 'other': json.dumps(OTHER), 'mode': json.dumps(mode), 'viewer': json.dumps(viewer)} + extra
STATE = """() => { const $ = id => document.getElementById(id), d = $('aeProfileDialog'), top = n => n && n.getClientRects().length ? Math.round(n.getBoundingClientRect().top - d.getBoundingClientRect().top) : null;
  return {open: [...document.querySelectorAll('dialog[open], #userAuthModal:not(.hidden)')].map(x => x.id), title: $('aeProfileTitle').textContent, tab: document.querySelector('#aeProfileTabs [aria-selected=true]')?.textContent.trim(),
    scroll: Math.round(d.scrollTop), bar: top($('aeProfileTabs')), tables: top($('camProfileStandings')), ranks: top($('camProfileRanks')), table: document.querySelector('#camProfileStandings [aria-expanded=true]')?.dataset.table || null}; }"""
def state(page): return page.evaluate(STATE)
def own(page, tab='perfil'): page.evaluate(f"openAeProfile('{tab}')"); page.wait_for_selector('#camProfileOverview .cam-fj-modes, #camProfileParties .cam-rg-title'); page.wait_for_timeout(900)
def public(page): page.evaluate(f"openAePublicProfile('{ME}', true)"); page.wait_for_selector('#camProfileOverview .cam-fj-modes'); page.wait_for_timeout(700)
def press(page, selector, wait=1300): page.locator(selector).first.click(); page.wait_for_timeout(wait)

for width, height, dark in ((390, 664, True), (320, 568, False), (1366, 768, True)):
    kw, where = dict(dark=dark, width=width, height=height, touch=width < 761), f'{width}'
    for mode, viewer in (('sin', ME), ('grupos', ME), ('sin', OTHER)):
        with fp.full_page(fake_js=model(mode, viewer), **kw) as page:
            tag = f'{where} {mode} {"propio" if viewer == ME else "ajeno"}'
            (own if viewer == ME else public)(page)
            for key in ('nfl', 'football'):
                if not page.locator(f'[data-mode={key}]').count() or 'espera' in page.inner_text(f'[data-mode={key}]') or 'Sin jugar' in page.inner_text(f'[data-mode={key}]'): continue
                press(page, f'[data-mode={key}]', 1800); s = state(page)
                assert s['tab'] == 'Grupo' and s['table'] == key and s['bar'] is not None and 0 <= s['tables'] <= height * .35, f'{tag}: tocar {key} no enseña su tabla {s}'
                press(page, '#aeProfileTabOverview', 500)
            # Bajar y cambiar: la pestaña nueva empieza bajo la barra.
            press(page, '#aeProfileTabParty', 900); page.evaluate("document.getElementById('aeProfileDialog').scrollTop = 1e5"); page.wait_for_timeout(200)
            down = state(page); press(page, '#aeProfileTabRanks', 1200); s = state(page)
            assert down['scroll'] > 40, f'{tag}: no bajó {down}'
            assert 0 <= s['ranks'] - s['bar'] <= 60 and s['bar'] <= 30, f'{tag}: Rangos no empieza por el principio {s}'
            # Las cinco, también la primera vez que se abren (llegan vacías y se llenan después).
            for tab in ('Party', 'Takes', 'Party', 'Picks', 'Party', 'Overview'):
                page.evaluate("document.getElementById('aeProfileDialog').scrollTop = 1e5"); page.wait_for_timeout(120); before = state(page)['scroll']; press(page, f'#aeProfileTab{tab}', 900)
                s = page.evaluate("() => { const d = document.getElementById('aeProfileDialog'), n = [...d.querySelectorAll(':scope > [role=tabpanel]')].find(x => x.getClientRects().length); return [d.scrollTop, Math.round(n.getBoundingClientRect().top - document.getElementById('aeProfileTabs').getBoundingClientRect().bottom)]; }")
                bar = state(page)['bar']; assert before <= 390 or abs(s[1]) <= 24 and bar <= 30, f'{tag}: {tab} se abre a mitad {before} {s} {bar}'
            # Arriba del todo, cambiar de pestaña no mueve la ficha.
            page.evaluate("document.getElementById('aeProfileDialog').scrollTop = 0"); press(page, '#aeProfileTabOverview', 500); assert state(page)['scroll'] == 0, f'{tag}: la ficha se movió'
            if viewer == OTHER: assert 'Arma tu grupo' not in page.evaluate("document.getElementById('camProfileParties').textContent"), f'{tag}: invita antes que sus tablas'
            assert not page.errors, (tag, page.errors)

# ---------- la insignia y la medalla ----------
AWARD = r""";(() => { const F = window.__fake, P = {competition: 'nfl', season_month: '2026-11-01', position: 1, participants: 6, points: 60, correct: 30, resolved: 48, eligible: true, active: true, rank_before: 0, rank_after: 1};
  F.rpc.cam_league_profile = () => ({data: {month: '2026-12-01', ranks: [{competition: 'nfl', rank: 1}], awards: [P], history: [P]}, error: null});
  const o = F.rpc.cam_profile_overview; F.rpc.cam_profile_overview = a => { const r = o(a); r.data.quiniela = {nfl: {position: 4, of: 20, points: 126, hits: 58, resolved: 92}, football: null, parties: []}; return r; }; })();"""
with fp.full_page(fake_js=model('sin', OTHER, AWARD), dark=True, width=390, height=844, touch=True) as page:
    public(page); badge = page.inner_text('#camProfileAwards').split(); medal = page.locator('.cam-fj-medal').first.get_attribute('aria-label')
    assert badge == ['1.º', 'NFL', '·', 'noviembre'], badge
    assert medal == 'Podio NFL: conseguida', medal
    assert not page.errors, page.errors

# ---------- un perfil que no existe ----------
GONE = f";(() => {{ const o = __fake.rpc.cam_profile_overview; __fake.rpc.cam_profile_overview = a => a.p_user === '{ME}' ? o(a) : ({{data: null, error: null}}); }})();"
with fp.full_page(fake_js=model('sin', OTHER, GONE), dark=True, width=390, height=844, touch=True) as page:
    for tab in ('', '&tab=takes', '&tab=rangos'):
        page.goto(page.url.split('?')[0] + '?perfil=d0000000-0000-4000-8000-00000000dead' + tab, wait_until='load'); page.wait_for_selector('.cam-fj-missing'); page.wait_for_timeout(700)
        text = page.inner_text('#aeProfileDialog'); assert 'Perfil no encontrado' in text and 'Ver la clasificación' in text, text
        for word in ('Cobre', 'rango', 'todavía no', 'Compartir perfil', 'Invitar', 'Resumen', 'Cargando'): assert word not in text, (tab, word, text)
    public(page); text = page.inner_text('#aeProfileDialog'); assert 'Compartir perfil' in text and 'Resumen' in text and 'no encontrado' not in text, text
    assert not page.errors, page.errors

# ---------- sin sesión: para qué es la cuenta y, al entrar, el perfil ----------
with fp.full_page(fake_js=model(extra=';__fake.later = __fake.user; __fake.user = null;'), dark=False, width=390, height=844, touch=True) as page:
    page.evaluate('openAeProfile()'); page.wait_for_timeout(1000); assert state(page)['open'] == ['userAuthModal'] and 'Para ver tu perfil' in page.inner_text('#userAuthModal')
    page.evaluate('aeResumePendingPublication()'); page.wait_for_timeout(1000); assert 'userAuthModal' in state(page)['open'], 'sin sesión no se abre el perfil'
    page.evaluate('closeUserAuthModal()'); page.wait_for_timeout(200); page.evaluate('openAeProfile()'); page.wait_for_timeout(1000)
    page.evaluate("(() => { __fake.user = __fake.later; const go = aePendingPublication; closeUserAuthModal(); go(); })()"); page.wait_for_timeout(1500)
    s = state(page); assert s['open'] == ['aeProfileDialog'] and s['title'] == '@eduardcarrera00', s
    # El campo del nombre, con un solo marco; las jornadas, en a. m. / p. m.
    press(page, '#camProfileEditOpen', 700); page.locator('#camUsernameInput').click(); assert page.evaluate("getComputedStyle(document.getElementById('camUsernameInput')).outlineStyle") == 'none', 'marco doble'
    press(page, '#camProfileEditBack', 400); press(page, '#aeProfileTabParty'); page.locator('#camProfileQuiniela button:has-text("Partido por partido")').click(); page.wait_for_timeout(500)
    assert re.search(r'\d{1,2}:\d\d [ap]\.m\.', page.inner_text('#camProfileQuiniela')), page.inner_text('#camProfileQuiniela')
    assert not page.errors, page.errors
with fp.full_page(fake_js=model('varios', OTHER, base=PICKS), dark=True, width=390, height=844, touch=True) as page:
    page.evaluate(f"openAePublicProfile('{ME}', false, 'picks')"); page.wait_for_selector('#aeProfilePicks .cam-tp-legend'); text = page.inner_text('#aeProfilePicks')
    assert 'en contra' in text and 'a favor' in text and 'burrada' not in text and 'firma' not in text, text
print('PASA: moverse por el perfil.')
