"""Inicio: dos carruseles de platos, identificación breve y acceso a Chefs mensual."""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
# El cliente falso ignora gt/lt: los platos separan Mejores (>0) y Peores (<0).
fp.FAKE_CLIENT = fp.FAKE_CLIENT.replace("'gt', 'lt', ", "").replace(
    "q.neq = (col, val) =>",
    "q.gt = (col, val) => { state.filters.push(r => r[col] > val); return q; };\n"
    "    q.lt = (col, val) => { state.filters.push(r => r[col] < val); return q; };\n"
    "    q.neq = (col, val) =>")
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
U = lambda n: '%08d-0000-4000-8000-000000000000' % n

GAMES = [('Querétaro vs. Monterrey', 'Resultado final (tiempo regular): Monterrey', 'Fútbol'),
         ('Detroit Lions vs. New England Patriots', 'Ganador del partido: New England Patriots', 'NFL'),
         ('Atlanta Falcons vs. Kansas City Chiefs', 'Ganador del partido: Kansas City Chiefs', 'NFL'),
         ('Real Betis vs. Atlético Madrid', 'Resultado final (tiempo regular): Atlético Madrid', 'Fútbol')]
SCORES = [9, 6, 3, 2, 2, 1, 1, -5, -4, -4, -3, -2, -1]


def pick(i, score):
    event, selection, sport = GAMES[i % len(GAMES)]
    up, down = (score, 0) if score > 0 else (0, -score)
    return {'id': U(300 + i), 'user_id': U(i + 1), 'author': 'chef_%02d' % i, 'title': event, 'explanation': '',
            'legs': [{'event': event, 'selection': selection, 'sport': sport, 'odds': 110}], 'american_odds': 110 + i,
            'event_date': '2099-11-16', 'created_at': '2026-11-14T12:%02d:00Z' % i, 'moderation_status': 'approved',
            'outcome': 'pending', 'settled_at': None, 'result_points': 0, 'upvotes': up, 'downvotes': down, 'score': score,
            'comments_count': 0, 'my_vote': 0, 'is_current_week': True}


def fake(scores):
    feed = [pick(i, s) for i, s in enumerate(scores)]
    return ("try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}"
            "window.__fake.tables=Object.assign(window.__fake.tables||{}," + json.dumps({'ae_pick_feed': feed}) + ");"
            "window.__fake.rpc=Object.assign(window.__fake.rpc||{},{"
            "cam_automatic_activity:()=>({data:" + json.dumps([{'kind':'pick','target_id':p['id'],'upvotes':10,'downvotes':1} for p in feed]) + ",error:null}),"
            "ae_pick_result_ranking:()=>({error:null,data:[{user_id:'" + U(99) + "',username:'chef_resuelto',points:-1.95,total_resolved:1,correct_picks:0}]}),"
            "ae_pick_result_ranking_worst_eligible:()=>({error:null,data:[{user_id:'" + U(99) + "',username:'chef_resuelto',points:-1.95,total_resolved:1,correct_picks:0}]})});")



def open_page(scores, width, dark):
    return fp.full_page(fake_js=fake(scores), dark=dark, width=width, height=900, reduced_motion=True)


def ready(page):
    page.wait_for_selector('#camHomePickIntro .cam-home-parlay', state='attached')
    page.wait_for_function("document.getElementById('camHomeWorstPlates').dataset.camContentState")
    page.locator('#camHomePicks').scroll_into_view_if_needed()
    page.wait_for_timeout(250)


def full(width, dark):
    where = f'{width}-{"noche" if dark else "dia"}'
    with open_page(SCORES, width, dark) as page:
        ready(page)
        state = page.evaluate("""() => {
          const best=document.querySelector('#camHomeBestPlates'),worst=document.querySelector('#camHomeWorstPlates');
          const b=best.closest('section'),w=worst.closest('section');
          return {overflow:document.documentElement.scrollWidth>innerWidth,
            best:[...best.querySelectorAll('[data-pick-id]')].map(n=>n.dataset.pickId),
            worst:[...worst.querySelectorAll('[data-pick-id]')].map(n=>n.dataset.pickId),
            order:b.getBoundingClientRect().bottom<=w.getBoundingClientRect().top,
            titles:[b.querySelector('h3').textContent,w.querySelector('h3').textContent],
            subtitles:[b.querySelector('header span').textContent,w.querySelector('header span').textContent],
            notes:[...document.querySelectorAll('#camHomePicks [data-cam-auto-note="counts"]')].map(n=>n.textContent),
            text:document.querySelector('#camHomePicks').textContent,
            votes:[best.querySelector('.cam-home-plate-votes').textContent,worst.querySelector('.cam-home-plate-votes').textContent],
            colors:[getComputedStyle(b.querySelector('h3')).color,getComputedStyle(w.querySelector('h3')).color],
            cards:[...document.querySelectorAll('#camHomePicks .cam-home-plate-open')].every(n=>n.getBoundingClientRect().height===164),
            caption:document.querySelector('#camHomePickIntro .cam-home-parlay-title').textContent};
        }""")
        assert not state['overflow'] and state['order'], f'{where}: disposición {state}'
        assert len(state['best']) == len(state['worst']) == 5, f'{where}: cinco por fila'
        assert not set(state['best']) & set(state['worst']), f'{where}: sin duplicados entre filas'
        assert state['titles'] == ['Mejores platos', 'Peores platos']
        assert state['subtitles'] == ['Más apoyados', 'Más rechazados']
        assert state['colors'][0] != state['colors'][1] and state['cards']
        assert state['caption'] == 'Cocina tu Pick'
        assert state['votes'][0].startswith('▲ 9 votos') and state['votes'][1].startswith('▼ 5 votos')
        assert state['notes'] == ['Reacciones automáticas'] * 10, f'{where}: identificación breve {state["notes"]}'
        assert 'Actividad automática:' not in state['text'] and 'demostración' not in state['text']
        page.evaluate("document.getElementById('camHomeBestPlates').scrollLeft=180")
        assert page.evaluate("document.getElementById('camHomeWorstPlates').scrollLeft") == 0
        if SHOTS: page.locator('#camHomePicks').screenshot(path=str(SHOTS / f'platos-{where}.png'))
        page.click('a[href="?s=picks&v=chefs"]')
        page.wait_for_function("document.getElementById('cpWorstLeaderboard').textContent.includes('chef_resuelto')")
        page.locator('#cpWorstLeaderboard').wait_for(state='visible', timeout=20000)
        assert page.locator('#cpLeaderboard').is_visible(), f'{where}: Mejores Chefs visible'
        assert 'saldo positivo este mes' in page.locator('#cpLeaderboard').inner_text()
        assert '−1.95' in page.locator('#cpWorstLeaderboard').inner_text()
        assert page.get_attribute('#cpRankMonth', 'aria-pressed') == 'true'
        assert 'Clasificación mensual' in page.locator('.cam-chef-period-label').first.inner_text()
        page.click('#cpRankHistory')
        assert 'Clasificación histórica' in page.locator('.cam-chef-period-label').first.inner_text()
        if SHOTS: page.locator('.ae-chefs-dual-standings').screenshot(path=str(SHOTS / f'chefs-{where}.png'))
        assert not page.errors, f'{where}: {page.errors}'
    print('ok', where)


def partial():
    for scores in ([-3, -1], []):
        with open_page(scores, 390, False) as page:
            ready(page)
            assert page.locator('#camHomeBestPlates').get_attribute('data-cam-content-state') == 'empty'
            assert 'Aún no hay Picks con apoyo neto' in page.locator('#camHomeBestPlates').inner_text()
            assert page.locator('#camHomeWorstPlates [data-pick-id]').count() == len(scores)
            if not scores:
                assert page.locator('#camHomeWorstPlates').get_attribute('data-cam-content-state') == 'empty'
                assert 'Aún no hay Picks con rechazo neto' in page.locator('#camHomeWorstPlates').inner_text()
            assert page.locator('#camHomeBestPlatesTitle').is_visible()
            assert page.locator('#camHomeWorstPlatesTitle').is_visible()
            assert not page.errors, page.errors
    print('ok solo peores / sin votos')


for width, dark in [(320, False), (390, True), (390, False), (1366, True)]:
    full(width, dark)
partial()
print('PASS: Mejores arriba, Peores debajo, rótulos claros, identificación breve y Chefs mensual con resultados reales.')
