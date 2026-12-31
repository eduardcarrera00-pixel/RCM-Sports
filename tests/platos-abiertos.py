"""Platos de la semana que se abren y se votan ahí mismo (31 dic 2026, pedido de Eduard).
Uso: python3 -B tests/platos-abiertos.py [--shots DIR]
Comprueba en 320/390/1366 px, noche y día:
  · la fila empieza cerrada y tocarla la abre en el sitio (no abre la ficha); otra vez, la cierra;
  · dentro: el partido o las selecciones con su cuota, la razón del Chef, ▲ ▼ (≥ 44 px) y «Ver Pick»;
  · un partido que ya está en el pronóstico no se repite;
  · ya decidido: los votos se leen, sin botones, con «Votación cerrada»; tu propio Pick tampoco se vota;
  · votar sin cuenta: se marca, el plato sigue abierto y donde estaba, «Ver los N» sigue desplegado y
    la oferta de guardarlo sale solo ahí;
  · votar con cuenta un Pick que por eso deja la clasificación: se queda hasta que lo cierras;
  · «Ver Pick» abre la ficha; nada se sale de ancho y sin errores.
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
U = lambda n: '%08d-0000-4000-8000-000000000000' % n
L = lambda event, selection, sport, odds: dict(event=event, selection=selection, sport=sport, odds=odds)
WHY = 'Si los dos protegen la espalda de sus laterales habrá poco espacio para correr, pero la vuelta de Danjuma le da al Valencia una salida.'
RAW = [  # autor, legs, momio, estado, ▲, ▼
    ('buffalo_mafia', [L('Jacksonville Jaguars vs. Washington Commanders', 'Jacksonville Jaguars y Washington Commanders más de 43.5 puntos totales', 'NFL', -111)], -111, 'pending', 12, 1),
    ('colchonero_sur', [L('Levante vs. Valencia', 'Empate', 'Fútbol', 235)], 235, 'pending', 10, 1),
    ('madridista_en_serie', [L('Real Madrid vs. Getafe', 'Gana Real Madrid', 'Fútbol', -1100), L('Racing Santander vs. Athletic Club', 'Empate', 'Fútbol', 310)], 347, 'pending', 9, 1),
    ('gunner_norte', [L('Leeds United vs. Everton', 'Empate', 'Fútbol', 210)], 210, 'pending', 2, 1),
    ('reddevil_77', [L('Ipswich Town vs. Chelsea', 'Empate', 'Fútbol', 260)], 260, 'lost', 2, 10),
    ('fly_eagles', [L('Los Angeles Chargers vs. Kansas City Chiefs', 'Ganador del partido: Los Angeles Chargers', 'NFL', 344)], 344, 'pending', 3, 10),
]
FEED = [dict(id=U(100 + i), user_id=U(i + 1), author=a, title='Pick de prueba %d' % i, explanation=WHY, legs=legs, american_odds=odds,
             event_date='2099-01-02' if state == 'pending' else '2026-12-30', created_at='2026-12-31T12:%02d:00Z' % (59 - i), moderation_status='approved',
             outcome=state, settled_at=None, result_points=0, upvotes=up, downvotes=down, score=up - down, comments_count=i, my_vote=0, is_current_week=True)
        for i, (a, legs, odds, state, up, down) in enumerate(RAW)]
# El voto con cuenta cambia la fila, como en el servidor.
FAKE = ('const F=window.__fake;F.strict=true;F.tables=Object.assign(F.tables||{},' + json.dumps({'ae_pick_feed': FEED}) + ');'
        'F.calls=[];F.calls.push=function(c){Array.prototype.push.call(this,c);if(c.table==="ae_pick_votes"&&c.op==="insert"){'
        'const r=F.tables.ae_pick_feed.find(p=>p.id===c.payload.pick_id);r.my_vote=c.payload.value;r[c.payload.value===1?"upvotes":"downvotes"]++;r.score+=c.payload.value;}};')
ROW = """s => { const li = document.querySelector(s); if (!li) return null; const a = li.querySelector('.cam-plato-link'), p = li.querySelector('.cam-plato-panel');
  return { open: li.dataset.open, expanded: a.getAttribute('aria-expanded'), inert: p.inert, height: Math.round(p.getBoundingClientRect().height), controls: a.getAttribute('aria-controls') === p.id,
    game: p.querySelector('.cam-plato-game')?.textContent ?? null, why: p.querySelector('.cam-plato-why')?.textContent ?? null,
    legs: [...p.querySelectorAll('.cam-pk-leg')].map(l => [l.querySelector('.cam-pk-choice').textContent, l.querySelector('.cam-pk-meta').textContent, l.querySelector('.cam-pk-leg-odds').textContent]),
    votes: [...p.querySelectorAll('.cam-pk-votes > button')].map(b => [b.textContent, b.getAttribute('aria-pressed'), b.disabled, b.getBoundingClientRect().height >= 44]),
    tally: p.querySelector('.cam-plato-tally')?.textContent ?? null, offer: !!p.querySelector('.cam-sc'), net: li.querySelector('.cam-plato-net').textContent,
    aligned: [...p.querySelectorAll('.cam-pk-leg')].every(l => Math.abs(l.getBoundingClientRect().left - p.querySelector('.cam-plato-why').getBoundingClientRect().left) < 1.5),
    clear: [...li.querySelectorAll('.cam-plato-meta > span')].every(e => e.getBoundingClientRect().right <= li.querySelector('.cam-plato-score').getBoundingClientRect().left),
    rank: li.querySelector('.cam-plato-rank').textContent, fits: li.scrollWidth <= li.clientWidth + 1 }; }"""
best = lambda n: f'#picksPopular > .cam-plato:nth-child({n})'
worst = lambda n: f'#picksQuestioned > .cam-plato:nth-child({n})'
NAMES = "id => [...document.querySelectorAll('#' + id + ' .cam-plato-user')].map(e => e.textContent)"


def picks(page):
    page.goto(page.url.split('?')[0] + '?s=picks', wait_until='load')
    page.wait_for_selector(best(1), state='attached', timeout=15000)
    page.wait_for_timeout(600)


def tap(page, row):
    page.click(row + ' > .cam-plato-link'); page.wait_for_timeout(450)


def guest(width, dark):
    where = f'{width}-{"noche" if dark else "dia"}'
    with fp.full_page(fake_js=FAKE, dark=dark, width=width, height=844 if width < 700 else 900) as page:
        picks(page)
        row = page.evaluate(ROW, best(2))
        assert (row['open'], row['expanded'], row['inert'], row['height'], row['controls']) == ('false', 'false', True, 0, True), f'{where}: empieza cerrado {row}'
        tap(page, best(2)); row = page.evaluate(ROW, best(2))
        assert (row['open'], row['expanded'], row['inert']) == ('true', 'true', False) and row['height'] > 90, f'{where}: se abre {row}'
        assert not page.evaluate("document.getElementById('cpDialog')?.open || false") and 'pick=' not in page.url, f'{where}: abrir el plato no abre la ficha'
        assert row['game'] == 'Levante vs. Valencia' and row['why'] == WHY, f'{where}: partido y razón {row}'
        assert row['votes'] == [['▲ 10', 'false', False, True], ['▼ 1', 'false', False, True]], f'{where}: votos {row["votes"]}'
        tap(page, best(1)); row = page.evaluate(ROW, best(1))
        assert row['game'] is None and row['fits'], f'{where}: el pronóstico ya nombra a los dos equipos {row}'
        tap(page, best(3)); row = page.evaluate(ROW, best(3))
        assert row['legs'] == [['Gana Real Madrid', 'Real Madrid vs. Getafe', '−1100'], ['Empate', 'Racing Santander vs. Athletic Club', '+310']] and row['fits'] and row['aligned'], f'{where}: selecciones {row}'
        tap(page, worst(1)); row = page.evaluate(ROW, worst(1))
        assert row['votes'] == [] and row['tally'] == '▲ 2▼ 10Votación cerrada', f'{where}: ya decidido, se lee {row}'
        assert all(page.evaluate(ROW, r)['clear'] for r in (best(1), best(2), best(3), worst(1))), f'{where}: el momio y la flecha no pisan la barra de votos'
        tap(page, worst(1)); assert page.evaluate(ROW, worst(1))['height'] == 0, f'{where}: tocar otra vez lo cierra'
        # El cuarto, con la lista desplegada: al votar no se recoge ni se mueve.
        page.click('.ae-chef-best > .cam-platos-more'); tap(page, best(4))
        page.click(best(4) + ' .cp-upvote'); page.wait_for_timeout(500); row = page.evaluate(ROW, best(4))
        assert row['votes'][0][:2] == ['▲ 3', 'true'] and row['net'] == '+2' and row['open'] == 'true' and row['offer'], f'{where}: voto sin cuenta {row}'
        assert page.inner_text('.ae-chef-best > .cam-platos-more') == 'Ver menos' and page.is_visible(best(4)), f'{where}: «Ver los N» sigue desplegado'
        assert page.locator('.cam-sc').count() == 1, f'{where}: la oferta sale una sola vez, en el plato'
        assert page.evaluate("document.documentElement.scrollWidth") <= width, f'{where}: desplazamiento horizontal'
        if SHOTS: page.locator('#communityPicks > .ae-picks-rail').screenshot(path=f'{SHOTS}/platos-{where}.png')
        page.click(best(2) + ' .cam-plato-full'); page.wait_for_selector('#cpDialog .cp-recipe-card')
        assert not page.errors, page.errors


def member():
    # Con cuenta (la de @colchonero_sur): el suyo no se vota, y un ▼ que saca un Pick de Mejores no lo quita de delante.
    user = 'window.__fake.user=' + json.dumps({'id': U(2), 'email': 'a@b.c', 'user_metadata': {}}) + ';'
    with fp.full_page(fake_js=FAKE + user, dark=True) as page:
        picks(page)
        tap(page, best(2)); row = page.evaluate(ROW, best(2))
        assert row['votes'] == [] and row['tally'] == '▲ 10▼ 1', f'tu propio Pick {row}'
        page.click('.ae-chef-best > .cam-platos-more'); tap(page, best(4))
        page.click(best(4) + ' .cp-downvote'); page.wait_for_timeout(500); row = page.evaluate(ROW, best(4))
        assert row and row['votes'][1][:2] == ['▼ 2', 'true'] and row['net'] == '0' and row['open'] == 'true' and not row['offer'], f'se queda a la vista {row}'
        assert '@gunner_norte' not in page.evaluate(NAMES, 'picksQuestioned')
        page.evaluate("window.dispatchEvent(new Event('focus'))"); page.wait_for_timeout(400)
        assert '@gunner_norte' in page.evaluate(NAMES, 'picksPopular'), 'sigue ahí mientras esté abierto'
        tap(page, best(4)); tap(page, best(2)); page.evaluate("window.dispatchEvent(new Event('focus'))"); page.wait_for_timeout(400)
        assert '@gunner_norte' not in page.evaluate(NAMES, 'picksPopular'), 'cerrado, la lista vuelve a su orden'
        assert not page.errors, page.errors


for width, dark in ((320, True), (390, True), (390, False), (1366, True)):
    guest(width, dark)
member()
print('PASS: los platos se abren ahí mismo, se votan con y sin cuenta y no se mueven (320/390/1366).')
