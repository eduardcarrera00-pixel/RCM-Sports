"""Jugar sin cuenta (23 dic 2026, pedido de Eduard: quien entra por primera vez vota y elige sin registrarse).

  · Takes: Inicio, el mazo, la cuerda, el carrusel y un Take abierto votan sin sesión. El voto se queda en
    el teléfono, no se manda al servidor, sigue ahí al recargar y se puede quitar;
  · Quinielas NFL y Fútbol: elegir se queda en el teléfono y dice «Guardado en este…», nunca «Guardado»;
  · la oferta de guardarlo abre «Crear cuenta» (o «Iniciar sesión» si ya entró alguna vez en ese teléfono);
  · al entrar se guarda todo con las funciones de siempre: lo que la cuenta ya tenía no se quita, el partido
    que ya empezó no se manda y se dice, y un fallo de red no borra nada;
  · sin localStorage se pide la cuenta, como antes. Publicar la razón también la pide y no se pierde.

Uso: python3 -B tests/sin-cuenta.py [--shots DIR]
"""
import importlib.util, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
def shot(page, name, full=False):
    if SHOTS: page.screenshot(path=str(SHOTS / f'{name}.png'), full_page=full)

BASE = re.search(r'BASE = r"""(.*?)"""', (ROOT / 'tests/home-jornada.py').read_text(encoding='utf-8'), re.S).group(1)
ANA = {'id': '99999999-0000-4000-8000-000000000001', 'email': 'ana@example.test', 'user_metadata': {'username': 'ana_prueba'}}
DATA = r"""
window.__camIntroTest = false;
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); localStorage.setItem('cam_intro_seen_v1', JSON.stringify({bienvenida: 1, nfl: 1, futbol: 1, picks: 1})); } catch (e) {}
(() => {
  const F = window.__fake, H = 36e5, iso = h => new Date(Date.now() + h * H).toISOString();
  F.tables = F.tables || {}; F.rpc = F.rpc || {};
  const tk = (n, sport, competition, title, up, down) => ({id: '70000000-0000-4000-8000-00000000000' + n, author_id: '88f58f66-b74f-4aa2-8b92-23845678cec' + n, author: 'aficion_' + n,
    sport, competition, title, body: 'Porque sí y porque se ve.', created_at: iso(-n), upvotes: up, downvotes: down, my_vote: null});
  F.list = [tk(1, 'nfl', 'NFL', 'Buffalo ganará la AFC esta temporada', 4, 2), tk(2, 'football', 'laliga', 'El Betis acabará cuarto en LaLiga', 5, 1),
    tk(3, 'football', 'champions', 'El Arsenal llegará a la final de la Champions', 0, 3), tk(4, 'nfl', 'NFL', 'Detroit ganará la NFC esta temporada', 3, 3),
    tk(5, 'football', 'premier', 'El Manchester City ganará la Premier', 2, 1)];
  F.mine = {};                      // lo que hay en el servidor para la cuenta
  F.rpc.ae_public_take_feed = a => ({data: F.list.filter(t => !a?.p_sport || a.p_sport === 'all' || t.sport === a.p_sport)
    .map(t => ({...t, my_vote: F.user ? F.mine[t.id] || null : null})), error: null});
  F.rpc.ae_public_take_verdicts = () => ({data: [], error: null});
  F.rpc.ae_take_participation_yesterday = () => ({data: [], error: null});
  F.rpc.ae_take_comment_sides = F.rpc.ae_take_reply_vote_totals = F.rpc.ae_take_comment_thread = () => ({data: [], error: null});
  F.rpc.ae_vote_free_take = a => {  // como en el servidor: lo mismo dos veces quita el voto
    if (!F.user) return {data: null, error: {code: 'P0001', message: 'Inicia sesión'}};
    if (F.offline) return {data: null, error: {message: 'TypeError: Failed to fetch'}};
    const now = F.mine[a.p_take_id] === a.p_value ? 0 : a.p_value; F.mine[a.p_take_id] = now; return {data: now, error: null};
  };
  const g = (id, away, home, h) => ({id, season: 2026, week: 9, home_id: home, away_id: away, kickoff: iso(h), status: 'scheduled', picks_open: true, odds_locked_at: iso(-200),
    points_home: 2, points_away: 2, probability_home: .5, probability_away: .5, home_score: null, away_score: null, winner_id: null});
  F.tables.cam_nfl_games = [g('n1', 'JAX', 'BAL', 30), g('n2', 'CIN', 'ATL', 30.2), g('n3', 'ARI', 'SEA', 30.4)];
  F.tables.cam_nfl_picks = [];
  const season = new Date().getUTCFullYear() - (new Date().getUTCMonth() < 6 ? 1 : 0);
  F.tables.cam_football_teams = [['86','Real Madrid','RMA'],['83','Barcelona','BAR'],['94','Valencia','VAL'],['1068','Atlético Madrid','ATM']].map(([id, name, abbreviation]) => ({id, name, short_name: name, abbreviation, logo: null}));
  const f = (id, home, away, h) => ({id, competition: 'laliga', season, matchday: 20, home_id: home, away_id: away, kickoff: iso(h), status: 'scheduled', home_score: null, away_score: null, outcome: null,
    probability_home: .4, probability_draw: .27, probability_away: .33, points_home: 2, points_draw: 2, points_away: 2, odds_locked_at: iso(-1), picks_open: true});
  F.tables.cam_football_games = [f('f1', '83', '86', 30), f('f2', '94', '1068', 30.2)];
  F.tables.cam_football_picks = [];
  F.rpc.cam_liguilla_state = () => ({data: null, error: null});
  const save = (table, key) => a => {
    const game = F.tables[table + '_games'].find(x => x.id === a.p_game_id);
    if (!game || Date.parse(game.kickoff) <= Date.now()) return {data: null, error: {code: 'P0001', message: 'El partido está bloqueado o no disponible'}};
    F.tables[table + '_picks'].push({game_id: a.p_game_id, user_id: F.user.id, [key]: a['p_' + key], awarded_points: 0, settled_at: null}); return {data: true, error: null};
  };
  F.rpc.cam_nfl_save_pick = save('cam_nfl', 'team_id'); F.rpc.cam_football_save_pick = save('cam_football', 'pick');
  for (const name of ['cam_nfl_expert_picks', 'cam_nfl_pick_split', 'cam_nfl_expert_duel']) F.rpc[name] = () => ({data: [], error: null});
})();
"""
SENT = "() => window.__fake.calls.filter(c => ['ae_vote_free_take', 'cam_nfl_save_pick', 'cam_football_save_pick', 'ae_post_take_reply'].includes(c.rpc)).map(c => [c.rpc, c.args])"
KEPT = "() => JSON.parse(localStorage.getItem('cam_sin_cuenta_v1') || 'null')"
MODAL = """() => { const m = document.getElementById('userAuthModal'), h = document.getElementById('aeAuthPublishHint');
  return m.classList.contains('hidden') ? null : {mode: document.getElementById('userAuthForm').dataset.camAuthMode, hint: h.hidden ? '' : h.textContent}; }"""
CHOICE = '#camHomeJornada .cam-boleto-choice'
TAKE = lambda n: '70000000-0000-4000-8000-00000000000%d' % n
def fits(page, where):
    r = page.evaluate("""() => ({over: document.documentElement.scrollWidth - innerWidth,
      bad: [...document.querySelectorAll('.cam-sc')].filter(n => n.getClientRects().length).flatMap(n => { const b = n.querySelector('button').getBoundingClientRect(), p = n.getBoundingClientRect();
        return b.height < 44 || b.right > innerWidth + 1 || p.left < -1 ? [n.textContent + ' ' + Math.round(b.height) + ' ' + Math.round(b.right)] : []; })})""")
    assert r['over'] <= 0 and not r['bad'], f'{where}: {r}'

# ---------- Takes, en cada sitio donde se votan ----------
for width, dark in ((390, True), (390, False), (320, True), (1366, True), (1366, False)):
    where, phone = f'{width} {"noche" if dark else "día"}', width < 761
    tag = f'{width}-{"noche" if dark else "dia"}'
    with fp.full_page(BASE + DATA, dark=dark, width=width, touch=phone) as page:
        page.wait_for_selector(CHOICE); title = page.inner_text('#camHomeJornada .cam-boleto-title')
        page.click(CHOICE + '.is-yes'); page.wait_for_timeout(500)
        text = page.inner_text('#camHomeJornada .cam-boleto')
        assert page.evaluate(MODAL) is None, f'{where}: pidió la cuenta al votar'
        assert 'Lo firmaste. Contigo, ' in text and 'Guárdalo con tu nombre' in text and '%' not in text, f'{where}: {text}'
        assert not page.evaluate(SENT) and len(page.evaluate(KEPT)['takes']) == 1, where
        fits(page, where + ' Inicio'); page.locator('#camHomeJornada .cam-boleto').scroll_into_view_if_needed(); shot(page, f'inicio-{tag}')
        # Recargar: el voto sigue ahí y Inicio pasa a otro Take. Las demás pantallas lo cuentan como propio.
        page.reload(wait_until='load'); page.wait_for_selector(CHOICE); page.wait_for_timeout(700)
        assert page.inner_text('#camHomeJornada .cam-boleto-title') != title, f'{where}: vuelve a preguntar lo ya votado'
        page.evaluate("filterByCategory('Takes')"); page.wait_for_selector('.cam-tk-card.is-top .cam-tk-choice.is-no'); page.wait_for_timeout(700)
        page.click('.cam-tk-card.is-top .cam-tk-choice.is-no'); page.wait_for_selector('.cam-tk-receipt .cam-sc'); page.wait_for_timeout(500)
        assert 'Votaste «Burrada»' in page.inner_text('.cam-tk-receipt'), where
        assert len(page.evaluate(KEPT)['takes']) == 2 and not page.evaluate(SENT), where
        fits(page, where + ' mazo'); page.locator('.cam-tk-receipt').scroll_into_view_if_needed(); shot(page, f'mazo-{tag}')
        # NFL › Takes: la cuerda y el carrusel (teléfono) o las tarjetas (ordenador).
        page.evaluate("filterByCategory('NFL')"); page.wait_for_timeout(900)
        if phone: page.evaluate("window.camSectionTabs.select('takes')")
        page.wait_for_selector('#camLaCuerda .cam-cu-body:not([hidden])'); page.wait_for_timeout(900)
        page.evaluate("""() => { localStorage.removeItem('cam_sin_cuenta_v1'); document.dispatchEvent(new CustomEvent('ae:takes-updated', {detail: {source: 'prueba'}})); }""")
        page.wait_for_timeout(900)
        yes = page.locator('#camLaCuerda button', has_text='Lo firmo').first
        yes.click(); page.wait_for_selector('#camLaCuerda .cam-sc'); page.wait_for_timeout(700)
        assert 'Contigo ya son' in page.inner_text('#camLaCuerda') and page.evaluate(MODAL) is None, where
        fits(page, where + ' cuerda'); page.locator('#camLaCuerda').scroll_into_view_if_needed(); shot(page, f'cuerda-{tag}')
        yes.click(); page.wait_for_timeout(500)       # tocar otra vez lo quita
        assert page.evaluate(KEPT) is None and not page.locator('#camLaCuerda .cam-sc').count(), f'{where}: el voto no se quita'
        card = page.locator('#freeTakesFeed article').first
        card.locator('[data-vote="up"]').click(); page.wait_for_timeout(600)
        card = page.locator(f'#freeTakesFeed article:has([data-vote="up"][aria-pressed="true"])').first
        assert 'Guárdalo con tu nombre' in card.inner_text() and not page.evaluate(SENT), f'{where}: {card.inner_text()}'
        card.scroll_into_view_if_needed(); fits(page, where + ' tarjetas'); shot(page, f'tarjetas-{tag}')
        # Dentro del Take abierto.
        card.locator('.cam-tk-open').click(); page.wait_for_timeout(700)
        page.click('#aeDiscussionDown'); page.wait_for_timeout(500)
        assert list(page.evaluate(KEPT)['takes'].values())[0]['v'] == -1, where
        assert page.locator('#aeTakeDiscussion .cam-sc').count() == 1; shot(page, f'abierto-{tag}')
        page.click('#aeTakeDiscussion .cam-sc-go'); page.wait_for_timeout(300)
        m = page.evaluate(MODAL)
        assert m['mode'] == 'register' and re.fullmatch(r'Tienes 1 voto en este (teléfono|navegador)\. Al entrar se guarda con tu nombre\.', m['hint']), f'{where}: {m}'
        shot(page, f'cuenta-{tag}')
        assert not page.errors, page.errors

# ---------- Quinielas ----------
for width, dark in ((390, True), (390, False), (1366, True)):
    where, phone, tag = f'{width} {dark}', width < 761, f'{width}-{"noche" if dark else "dia"}'
    with fp.full_page(BASE + DATA, dark=dark, width=width, touch=phone) as page:
        for section, key, pick, root, week in (('NFL', 'nfl', '[data-team="BAL"]', '#camNflGames', '#camNflSemana'), ('Fútbol', 'football', '[data-pick="draw"]', '#camFootballGames', '#camFootballSemana')):
            page.evaluate(f"filterByCategory('{section}')"); page.wait_for_timeout(1800)
            if phone:        # Hoy: el boleto
                page.locator(f'{week} .cam-dl-pick').first.click(); page.wait_for_timeout(700)
                text = page.inner_text(week)
                assert 'Guardado en este' in text and 'Para sumar puntos,' in text and 'crea tu cuenta antes ›' in text, f'{where} {section}: {text}'
                fits(page, f'{where} {section} hoy'); page.locator(week).scroll_into_view_if_needed(); shot(page, f'hoy-{key}-{tag}')
                page.evaluate("window.camSectionTabs.select('quiniela')"); page.wait_for_timeout(700)
            else:
                page.locator(f'{week} button.cam-tp-side').first.click(); page.wait_for_timeout(700)
            assert 'Guardado en este' in page.inner_text(f'{week} .cam-templo') and page.locator(f'{week} .cam-templo .cam-sc').count() == 1, f'{where} {section}'
            page.locator(f'{root} .cam-nfl-game:not([hidden]) .cam-nfl-team').first.click(); page.wait_for_timeout(500)
            game = page.locator(f'{root} .cam-nfl-game:not([hidden])').first
            assert 'Guardado aquí' in game.locator('.cam-nfl-badge').inner_text() and not page.locator(f'{root} > .cam-sc').count(), f'{where} {section}: {game.inner_text()}'  # ya está bajo el templo
            assert len(page.evaluate(KEPT)[key]) == 2, where
            fits(page, f'{where} {section} quiniela'); page.locator(week).scroll_into_view_if_needed(); shot(page, f'quiniela-{key}-{tag}', full=False)
        assert not page.evaluate(SENT) and page.evaluate(MODAL) is None and not page.errors, (page.evaluate(SENT), page.errors)
        # Entrar: los cuatro partidos se guardan solos y siguen elegidos.
        page.evaluate(f"window.__fake.signIn({json.dumps(ANA)})"); page.wait_for_timeout(1500)
        sent = page.evaluate(SENT)
        assert sorted(r for r, _ in sent) == ['cam_football_save_pick'] * 2 + ['cam_nfl_save_pick'] * 2, sent
        assert page.evaluate(KEPT) is None and 'Guardados con tu nombre: 4 partidos.' in page.inner_text('#communityNotice'), page.inner_text('#communityNotice')
        assert not page.locator('.cam-sc:visible').count() and 'aquí' not in page.inner_text('#camFootballGames') and page.locator('#camFootballGames .cam-nfl-game[data-state="guardado"]').count() == 2, where
        assert not page.errors, page.errors

# ---------- Entrar con votos y partidos guardados ----------
def kept(takes, nfl):
    return "if(!sessionStorage.getItem('puesto')){sessionStorage.setItem('puesto','1');localStorage.setItem('cam_sin_cuenta_v1', JSON.stringify({takes: %s, nfl: Object.fromEntries(%s.map(([id, v, h]) => [id, {v, k: Date.now() + h * 36e5, at: Date.now()}])), football: {}}));}" % (
        json.dumps({TAKE(n): {'v': v, 'at': 1} for n, v in takes.items()}), json.dumps(nfl))
with fp.full_page(BASE + DATA + kept({1: 1, 2: -1, 3: 1}, [['n1', 'BAL', 30], ['n2', 'CIN', -1]]) + f"window.__fake.mine['{TAKE(1)}'] = 1; window.__fake.mine['{TAKE(2)}'] = 1;", width=390) as page:
    page.evaluate("openUserAuthModal()"); m = page.evaluate(MODAL)
    assert m['mode'] == 'register' and m['hint'].startswith('Tienes 3 votos y 1 partido en este'), m
    page.evaluate(f"window.__fake.signIn({json.dumps(ANA)})"); page.wait_for_timeout(900)
    assert page.evaluate(f"() => [window.__fake.mine['{TAKE(1)}'], window.__fake.mine['{TAKE(2)}'], window.__fake.mine['{TAKE(3)}']]") == [1, -1, 1], 'lo que la cuenta ya tenía igual se queda; lo último que tocó manda'
    assert [a['p_game_id'] for r, a in page.evaluate(SENT) if r == 'cam_nfl_save_pick'] == ['n1'], 'mandó un partido que ya empezó'
    assert page.evaluate(KEPT) is None and not page.locator('#communityNotice').count(), 'el aviso no espera a que se cierre la ventana'
    page.evaluate("closeUserAuthModal(true)"); page.wait_for_timeout(800)
    assert page.inner_text('#communityNotice') == 'Guardados con tu nombre: 2 votos y 1 partido. Un partido ya estaba cerrado y no cuenta.', page.inner_text('#communityNotice')
    # Después de salir, en este teléfono ya se conoce la cuenta: «Iniciar sesión».
    page.evaluate("window.__fake.user = null; currentUser = null; openUserAuthModal()")
    assert page.evaluate(MODAL) == {'mode': 'login', 'hint': ''}, page.evaluate(MODAL)
    assert not page.errors, page.errors

# Sin red al entrar: no se pierde nada.
with fp.full_page(BASE + DATA + kept({3: 1}, []) + "window.__fake.offline = true;", width=390) as page:
    page.evaluate(f"window.__fake.signIn({json.dumps(ANA)})"); page.wait_for_timeout(700)
    assert len(page.evaluate(KEPT)['takes']) == 1 and not page.locator('#communityNotice').count()
    page.evaluate("window.__fake.offline = false; window.camSinCuenta.synced()"); page.wait_for_timeout(500)
    assert page.evaluate(KEPT) is None

# Publicar la razón sí pide la cuenta: el voto queda y lo escrito también.
with fp.full_page(BASE + DATA, width=390, touch=True) as page:
    page.evaluate("filterByCategory('Takes')"); page.wait_for_selector('.cam-tk-card.is-top .cam-tk-opinion-open'); page.wait_for_timeout(600)
    page.click('.cam-tk-card.is-top .cam-tk-opinion-open'); page.fill('#camTkOpinion', 'Lo vengo diciendo desde agosto.')
    page.click('.cam-tk-card.is-top .cam-tk-choice.is-yes'); page.wait_for_selector('.cam-tk-receipt'); page.wait_for_timeout(600)
    assert 'Para publicar tu razón necesitas una cuenta' in page.inner_text('.cam-tk-receipt') and not page.evaluate(SENT)
    page.click('.cam-tk-receipt-btn'); page.wait_for_timeout(400)
    m = page.evaluate(MODAL); assert m and m['mode'] == 'register' and m['hint'].startswith('Para responder, crea tu cuenta'), m
    assert not page.errors, page.errors

# De principio a fin: votar, tocar la oferta, crear la cuenta, guardar el código y ver el voto con su nombre.
with fp.full_page(BASE + DATA, width=390, touch=True) as page:
    page.evaluate("""user => {
      const F = window.__fake, fetch0 = window.fetch;
      db.auth.setSession = async () => { F.signIn(user); return {data: {user}, error: null}; };
      db.supabaseUrl = 'https://prueba.invalid'; db.supabaseKey = 'clave';
      window.fetch = (url, o) => /username-auth/.test(String(url)) ? (F.sentForm = JSON.parse(o.body), Promise.resolve(new Response(JSON.stringify({username: 'ana_prueba', created: true, recovery_code: 'AAAA-BBBB',
        session: {access_token: 'a', refresh_token: 'b'}}), {status: 200}))) : fetch0(url, o);
    }""", ANA)
    page.wait_for_selector(CHOICE); page.click(CHOICE + '.is-yes'); page.wait_for_selector('#camHomeJornada .cam-sc-go')
    page.click('#camHomeJornada .cam-sc-go'); page.wait_for_timeout(300)
    page.fill('#userAuthUsername', 'ana_prueba'); page.fill('#userAuthPassword', 'clave-larga-1'); page.fill('#authPasswordConfirm', 'clave-larga-1')
    page.click('#authSubmit'); page.wait_for_selector('#authRecoveryResult:not([hidden])'); page.wait_for_timeout(900)
    assert page.evaluate("() => window.__fake.sentForm.action") == 'register' and [r for r, _ in page.evaluate(SENT)] == ['ae_vote_free_take'] and page.evaluate(KEPT) is None
    page.click('text=Ya lo guardé'); page.wait_for_timeout(300); page.click('#authSkipQuestions'); page.wait_for_timeout(1000)
    assert page.evaluate(MODAL) is None and page.inner_text('#communityNotice') == 'Guardado con tu nombre: 1 voto.', page.inner_text('#communityNotice')
    assert not page.locator('.cam-sc:visible').count() and page.evaluate("() => Object.values(window.__fake.mine)") == [1]
    assert not page.errors, page.errors

# Con sesión nada cambia, y sin localStorage se pide la cuenta.
with fp.full_page(BASE + DATA + f"window.__fake.user = {json.dumps(ANA)};", width=390) as page:
    page.wait_for_selector(CHOICE); page.click(CHOICE + '.is-yes'); page.wait_for_timeout(500)
    assert [r for r, _ in page.evaluate(SENT)] == ['ae_vote_free_take'] and page.evaluate(KEPT) is None
    text = page.inner_text('#camHomeJornada .cam-boleto'); assert 'Lo firmaste. ¿Por qué?' in text and 'Guárdalo' not in text, text
with fp.full_page(BASE + DATA + "const put = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && /sin_cuenta/.test(k)) throw new Error('lleno'); return put.call(this, k, v); };", width=390) as page:
    page.wait_for_selector(CHOICE); page.click(CHOICE + '.is-yes'); page.wait_for_timeout(500)
    assert page.evaluate(MODAL)['mode'] in ('login', 'register') and not page.evaluate(SENT)
print('sin-cuenta: bien')
