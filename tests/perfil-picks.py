"""Perfil › Picks (23 dic 2026): las comandas, un Pick a la vez y lo que falta para la tabla.

Página completa en Chromium con tests/full-page.py y el Supabase falso (sin red), a 320, 390 y
1366 px, de día y de noche:

  · propio: barra de papel, sitio del próximo Pick, una comanda por Pick, de la más nueva a la más vieja;
  · dorada = salió, roja = no, de papel = en juego; las etiquetas filtran;
  · el Pick que se lee: cada selección con su ✓ / ✕ y el marcador, lo que sumó o suma si sale;
    las flechas no se mueven; en un parlay fallado se ve qué selección lo rompió;
  · un Pick de varias selecciones las enseña todas (antes, solo la primera);
  · propio con menos de cinco resueltos este mes: cuánto falta para la tabla de Chefs;
  · ajeno: se vota ahí mismo lo que se juega, sin barra ni sitio libre;
  · en revisión, 60 Picks (marcadores de diez en diez), ninguno y sin conexión (Reintentar);
  · nada cortado, nada por debajo de 13 px, botones de 44 px, sin errores.

Uso: python3 -B tests/perfil-picks.py [--shots DIR] [--only 390-noche]
"""
import importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('full_page', ROOT / 'tests/full-page.py')
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
SHOTS = pathlib.Path(sys.argv[sys.argv.index('--shots') + 1]) if '--shots' in sys.argv else None
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
CLIPPED = (ROOT / 'tests/parties.py').read_text(encoding='utf8').split('CLIPPED = r"""', 1)[1].split('"""', 1)[0]
ME = 'a0000000-0000-4000-8000-000000000001'
OTHER = 'a0000000-0000-4000-8000-000000000002'

MODEL = r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); sessionStorage.setItem('cam_picks_welcome_seen', '1'); } catch (e) {}
(() => {
const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {}; F.applyUpdates = true;
const ME = %(me)s, OTHER = %(other)s, MODE = %(mode)s, VIEWER = %(viewer)s;
const ok = data => ({data: JSON.parse(JSON.stringify(data)), error: null}), at = d => new Date(Date.now() - d * 864e5).toISOString(), day = d => at(d).slice(0, 10);
const NAME = MODE === 'uno' || MODE === 'cero' ? 'eduardcarrera00' : 'madridista_en_serie';
F.user = {id: VIEWER, is_anonymous: false, email: 'e@ejemplo.com', created_at: '2026-10-12T15:00:00Z', user_metadata: {username: VIEWER === ME ? NAME : 'marco'}};
F.tables.editors = [];
const nfl = (home, away, side, odds, gid, kick) => ({odds, event: home + ' vs. ' + away, sport: 'NFL', market: 'moneyline', selection: 'Ganador del partido: ' + (side === 'home' ? home : away), source_pick: side, source_game_id: gid, source_kickoff: at(kick), source_competition: 'nfl'});
let n = 0;
const pk = (outcome, odds, dec, created, event, legs, title, extra) => Object.assign({id: 'e' + String(++n).padStart(7, '0') + '-0000-4000-8000-000000000000', user_id: ME, author: NAME, title, explanation: '', legs, decimal_odds: String(dec), american_odds: odds, created_at: at(created), publication_day: day(created), hidden: false, is_current_week: created < 7, upvotes: 10, downvotes: 2, score: 8, my_vote: 0, comments_count: 2, moderation_status: 'approved', event_date: day(event), outcome, settled_at: outcome === 'pending' ? null : at(event - .2), result_points: outcome === 'won' ? String((dec - 1).toFixed(2)) : outcome === 'lost' ? '-1.00' : '0.00', capture_check: null}, extra);
const PSG = pk('won', 240, 3.4, 64, 64, [{odds: 240, event: 'Paris St-G v Barcelona', sport: 'Fútbol', selection: 'Paris St-G · MONEYLINE (3-WAY) + Over 3.5 Goals · OVER/UNDER 3.5 GOALS + Yes · BOTH TEAMS TO SCORE'}], 'Paris St-G v Barcelona', {upvotes: 0, downvotes: 0, comments_count: 0});
const MANY = [
  pk('pending', -147, 1.68, 1, -4, [nfl('Las Vegas Raiders', 'Tennessee Titans', 'home', -147, 'g1', -4.3)], 'Raiders en casa ante Tennessee', {explanation: 'Me quedo con Las Vegas a −147. Prefiero la victoria simple para que un cierre por un solo punto también me sirva.'}),
  pk('pending', 135, 2.35, 3, -2, [nfl('Chicago Bears', 'Green Bay Packers', 'home', -241, 'g2', -2), nfl('Denver Broncos', 'Buffalo Bills', 'away', -152, 'g3', -2.1)], 'Chicago y Buffalo ganan el 25 de diciembre'),
  pk('pending', 582, 6.82, 4, -2, [nfl('Chicago Bears', 'Green Bay Packers', 'away', 199, 'g2', -2), nfl('Denver Broncos', 'Buffalo Bills', 'home', 128, 'g3', -2.1)], 'Green Bay y Denver ganan el 25 de diciembre'),
  pk('lost', 382, 4.82, 7, 3, [nfl('Tennessee Titans', 'Indianapolis Colts', 'away', 118, 'g4', 3), nfl('Pittsburgh Steelers', 'Baltimore Ravens', 'away', 121, 'g5', 3)], 'Indianapolis y Baltimore ganan fuera el 20 de diciembre', {explanation: 'El doble exige victorias visitantes de Indianapolis a +118 y Baltimore a +121. Por separado son sorpresas moderadas según los precios fijados, pero las dos deben ocurrir para acertar la combinación. Acepto esa dificultad adicional.', upvotes: 2, downvotes: 10}),
  pk('won', 692, 7.92, 8, 3, [nfl('Tampa Bay Buccaneers', 'New Orleans Saints', 'away', 213, 'g6', 3), nfl('Carolina Panthers', 'Cincinnati Bengals', 'home', 153, 'g7', 3)], 'New Orleans y Carolina ganan sus partidos del domingo 20'),
  pk('won', -123, 1.81, 10, 4, [nfl('Buffalo Bills', 'Chicago Bears', 'home', -123, 'g8', 4)], 'Buffalo derrota a Chicago el 19 de diciembre'),
  pk('lost', 395, 4.95, 11, 10, [nfl('Cleveland Browns', 'Atlanta Falcons', 'away', -102, 'g9', 10), nfl('San Francisco 49ers', 'Los Angeles Rams', 'away', 150, 'g10', 10)], 'Atlanta y Rams ganan como visitantes el 13 de diciembre'),
  pk('won', 158, 2.58, 16, 15, [nfl('Dallas Cowboys', 'Philadelphia Eagles', 'home', 158, 'g11', 15)], 'Dallas sorprende a Filadelfia'),
  pk('won', -110, 1.91, 20, 18, [nfl('Houston Texans', 'New York Jets', 'home', -110, 'g12', 18)], 'Houston gana en casa'),
  pk('lost', -180, 1.56, 26, 25, [nfl('Detroit Lions', 'Minnesota Vikings', 'home', -180, 'g13', 25)], 'Detroit gana en casa'),
  pk('won', 121, 2.21, 32, 31, [nfl('Seattle Seahawks', 'Arizona Cardinals', 'away', 121, 'g14', 31)], 'Arizona gana en Seattle'),
  pk('void', 105, 2.05, 38, 36, [nfl('Miami Dolphins', 'New England Patriots', 'home', 105, 'g15', 36)], 'Miami gana en casa')];
const SETS = {uno: [PSG], cero: [], varios: MANY, pocos: MANY.slice(0, 5), revision: [Object.assign({}, MANY[0], {moderation_status: 'pending'}), MANY[5]],
  muchos: Array.from({length: 60}, (_, i) => Object.assign({}, MANY[3 + i %% 8], {id: 'f' + String(i).padStart(7, '0') + '-0000-4000-8000-000000000000', created_at: at(8 + i)})), enjuego: MANY.slice(0, 3)};
const PICKS = SETS[MODE] || MANY;
F.tables.ae_pick_feed = PICKS;
const TEAMS = {}; for (const p of MANY) for (const l of p.legs) if (l.source_game_id) TEAMS[l.source_game_id] = l.event.split(' vs. ');
const sc = (id, h, a) => ({id, home_score: h, away_score: a, status: 'final', home: {name: TEAMS[id][0]}, away: {name: TEAMS[id][1]}});
F.tables.cam_nfl_games = [sc('g4', 27, 20), sc('g5', 17, 24), sc('g6', 20, 23), sc('g7', 31, 21), sc('g8', 28, 24), sc('g9', 13, 20), sc('g10', 30, 17), sc('g11', 26, 23), sc('g12', 24, 10), sc('g13', 17, 21), sc('g14', 14, 27)];
const decided = PICKS.filter(p => ['won', 'lost'].includes(p.outcome)), won = decided.filter(p => p.outcome === 'won').length;
const rank = decided.length >= 5;
const rows = Array.from({length: 13}, (_, i) => ({position: i + 1, user_id: 'b0000000-0000-4000-8000-' + String(i).padStart(12, '0'), username: 'chef_' + (i + 1), points: 9 - i, won: 5, played: 9}));
if (rank) { rows.splice(1, 0, {user_id: ME, username: NAME, points: 8.6, won, played: decided.length}); rows.forEach((r, i) => { r.position = i + 1; }); }
F.rpc.cam_chef_table = ({p_period}) => ok({period: p_period, required: 5, total: rows.length, rows, me: {played: decided.length, position: rank ? 2 : null}});
F.rpc.ae_my_free_takes = () => ok([]); F.rpc.ae_public_take_profile = () => ok([]); F.rpc.ae_public_take_verdicts = () => ok([]); F.rpc.ae_my_profile_unpopular_take = () => ok(null);
F.rpc.ae_user_champion_picks = () => ok([]); F.rpc.ae_take_prestige = () => ok([]);
F.rpc.cam_league_identities = ({p_users}) => ok(Object.fromEntries(p_users.map(id => [id, {ranks: [{competition: 'nfl', rank_level: 6}], awards: []}])));
F.rpc.cam_league_profile = () => ok({ranks: [{competition: 'nfl', rank: 6}, {competition: 'football', rank: 0}, {competition: 'picks', rank: 0}], awards: [], history: []});
F.rpc.cam_profile_overview = ({p_user}) => ok({user_id: p_user, username: NAME, joined_month: '2026-10', takes: {count: 2, up: 1, down: 0, top: null}, picks: {count: PICKS.length, won, lost: decided.length - won, top: null}, quiniela: {nfl: {position: 1, of: 20, points: 168, hits: 84, resolved: 122}, football: null, parties: []}});
F.rpc.cam_profile_party = () => ok({own: true, parties: [], quiniela: {}, recent: []});
F.rpc.cam_username_status = () => ok({username: NAME, can_change: true}); F.rpc.cam_party_mine = () => ok([]);
})();
"""
def model(mode, viewer=ME): return MODEL % {'me': json.dumps(ME), 'other': json.dumps(OTHER), 'mode': json.dumps(mode), 'viewer': json.dumps(viewer)}

STATE = r"""() => {
  const root = document.getElementById('aeProfilePicks'), text = n => n ? n.textContent.replace(/\s+/g, ' ').trim() : null;
  const vis = n => Boolean(n && n.getClientRects().length), all = s => [...root.querySelectorAll(s)].filter(vis), one = s => text(root.querySelector(s)), box = n => n.getBoundingClientRect();
  const nodes = all('*');
  return {title: one('.cam-rg-title'), sum: one('.cam-tp-sum'), write: one('.cam-tp-write'), slot: one('.cam-pc-slot'), gaps: all('.cam-pc-gap').length,
    tickets: all('.cam-pc-ticket').map(b => [...b.classList].find(c => /^is-/.test(c)).slice(3) + '|' + [...b.children].map(text).join('|')), on: root.querySelector('.cam-pc-ticket[aria-pressed="true"]')?.dataset.pick || null,
    onIn: (() => { const b = root.querySelector('.cam-pc-ticket[aria-pressed="true"]'), t = root.querySelector('.cam-pc-track'); return !b || (box(b).left >= box(t).left - 1 && box(b).right <= box(t).right + 1); })(),
    keys: all('.cam-tkv-key').map(text), band: [one('.cam-tp-ticket .cam-rg-band-name'), one('.cam-tp-ticket .cam-gr-band-note')], kind: one('.cam-pc-kind'), price: one('.cam-pc-price'),
    lines: all('.cam-pc-line').map(li => (li.querySelector('.cam-hist-mark')?.dataset.outcome || '') + '|' + [...li.querySelectorAll('.cam-pc-line-text > *')].map(text).join('|')), why: one('.cam-tp-why'), worth: one('.cam-pc-worth'),
    choices: all('.cam-tp-choice').map(b => text(b) + ':' + b.getAttribute('aria-pressed')), meter: root.querySelector('.cam-tp-meter')?.getAttribute('aria-label') || null, votes: one('.cam-tp-votes'), talk: one('.cam-tp-talk'), go: one('.cam-tp-ticket .cam-rg-go'),
    goal: one('.cam-pc-goal'), segs: all('.cam-pc-goal .cam-rg-segs > .is-done').length, arrows: all('.cam-tp-arrow').map(b => [Math.round(box(b).top), b.disabled]), focus: document.activeElement?.dataset?.f || null, all: text(root),
    small: nodes.filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && parseFloat(getComputedStyle(n).fontSize) < 13).map(text),
    touch: nodes.filter(n => n.matches('button,select') && box(n).height < 43.5).map(n => text(n) + ' ' + box(n).height),
    out: nodes.filter(n => !n.closest('.cam-pc-track') && (box(n).right > innerWidth + 1 || box(n).left < -1)).map(n => n.className), wide: document.getElementById('aeProfileDialog').scrollWidth - document.getElementById('aeProfileDialog').clientWidth,
    foot: getComputedStyle(document.querySelector('#camProfileShare .cam-profile-action-label')).fontFamily};
}"""

failures = []
def check(ok, label):
    if not ok:
        failures.append(label); print('  FALLA:', label)
def open_tab(page, own=True):
    page.wait_for_timeout(200)
    page.evaluate("openAeProfile('picks')" if own else f"openAePublicProfile('{ME}',false,'picks')")
    page.wait_for_selector('#aeProfilePicks :is(.cam-tp,.cam-rg-empty)', timeout=8000); page.wait_for_timeout(900)
    return page.evaluate(STATE)
def common(page, s, t):
    check(not s['small'], f'{t}: letra menor de 13 px {s["small"][:3]}')
    check(not s['touch'], f'{t}: botones de menos de 44 px {s["touch"][:4]}')
    check(not s['out'] and s['wide'] <= 0, f'{t}: algo se sale de la pantalla {s["out"][:4]} {s["wide"]}')
    bad = [x for x in page.evaluate(CLIPPED, '#aeProfilePicks') if not x.startswith('cam-pc-track ')]   # las comandas se deslizan
    check(not bad, f'{t}: textos cortados {bad}')
    check('Inter' in s['foot'], f'{t}: «Compartir perfil» cambió de letra {s["foot"]}')
    check(not page.errors, f'{t}: errores {page.errors[:2]}')
def tall(page, name, width, height):
    if not SHOTS: return
    h = page.evaluate("document.getElementById('aeProfileDialog').scrollHeight")
    page.set_viewport_size({'width': width, 'height': min(4200, h + 40)}); page.wait_for_timeout(400); page.screenshot(path=str(SHOTS / (name + '.png')))
    page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(200)
def press(page, selector, wait=350):
    page.evaluate("s => { const n = document.querySelector('#aeProfilePicks ' + s); n.focus({preventScroll: true}); n.click(); }", selector); page.wait_for_timeout(wait)
    return page.evaluate(STATE)
SCORE_CALLS = "window.__fake.calls.filter(c => JSON.stringify(c).includes('cam_nfl_games') && JSON.stringify(c).includes('home_score')).length"

def run(width, dark):
    tag = f'{width}-{"noche" if dark else "dia"}'
    if ONLY and ONLY != tag: return
    print(tag)
    height = 844 if width < 761 else 900
    kw = dict(dark=dark, width=width, height=height)

    with fp.full_page(fake_js=model('uno'), **kw) as page:
        s = open_tab(page); t = tag + ' un Pick'; common(page, s, t); tall(page, tag + '-uno', width, height)
        check(s['title'] == 'Tus Picks' and s['write'] == 'Cocina tu próximo Pick' and s['slot'] == 'Tu próximo Pick' and s['gaps'] == 2 and s['sum'] == '+2.4 puntos · 1 de 1 acertado', f'{t}: cabecera {s["title"]} {s["slot"]} {s["sum"]}')
        check(s['tickets'] == ['won|+240|Paris St-GMás de 3.5 golesAmbos marcan|✓'], f'{t}: comanda {s["tickets"]}')
        check(s['kind'] == 'Parlay de 3' and s['price'] == '+240' and [x.split('|')[0] for x in s['lines']] == ['won'] * 3 and s['band'][1] == '✓ Acertado' and s['worth'] == 'Te dio +2.4 puntos.' and s['go'] == 'Compartir mi acierto', f'{t}: Pick {s["kind"]} {s["lines"]} {s["worth"]} {s["go"]}')
        check(s['goal'] and 'Con 5 Picks entras en la tabla' in s['goal'] and '0 de 5 con resultado en' in s['goal'] and s['segs'] == 0, f'{t}: tabla de Chefs {s["goal"]}')
        press(page, '[data-f=table]'); check(page.locator('#aeProfileTabRanks').get_attribute('aria-selected') == 'true', f'{t}: «Ver la tabla» no abre Rangos')

    with fp.full_page(fake_js=model('varios'), **kw) as page:
        s = open_tab(page); t = tag + ' doce Picks'; common(page, s, t); tall(page, tag + '-propio', width, height)
        check([x.split('|')[0] for x in s['tickets']] == ['live'] * 3 + ['lost', 'won', 'won', 'lost', 'won', 'won', 'lost', 'won', 'void'] and s['tickets'][4] == 'won|+692|SaintsPanthers|✓', f'{t}: comandas {s["tickets"]}')
        check(s['keys'] == ['5 acertados', '3 fallados', '3 en juego', '1 anulado'] and s['sum'] == '+8.4 puntos · 5 de 8 acertados', f'{t}: {s["keys"]} {s["sum"]}')
        check(s['band'][1].startswith('Se juega el ') and s['worth'] == 'Si sale, +0.7 puntos. Si no, −1.' and not s['choices'] and s['why'].startswith('Me quedo con Las Vegas'), f'{t}: en juego {s["band"]} {s["worth"]}')
        top = s['arrows'][0][0]
        for _ in range(11):
            s = press(page, '[data-f=next]', 250); check(s['arrows'][0][0] == top, f'{t}: las flechas se mueven {top} {s["arrows"]}')
            if s['price'] == '+382':
                check(s['lines'] == ['lost|Gana Indianapolis Colts|Titans 27–20 Colts', 'won|Gana Baltimore Ravens|Steelers 17–24 Ravens'] and s['worth'] == 'Te restó 1 punto.' and s['band'][1] == '✕ Fallado', f'{t}: parlay fallado {s["lines"]} {s["worth"]}'); common(page, s, t + ' fallado')
        page.wait_for_timeout(500); s = page.evaluate(STATE)
        check(s['worth'] == 'Se anuló: ni suma ni resta.' and s['arrows'][1][1] and s['focus'] == 'back' and s['onIn'], f'{t}: el último {s["worth"]} {s["focus"]} {s["onIn"]}')
        s = press(page, '.cam-tkv-key.is-lost'); check(len(s['tickets']) == 3 and s['slot'] is None and s['focus'] == 'key-lost', f'{t}: filtrar {s["tickets"]}')
        s = press(page, '.cam-tkv-key.is-lost'); check(len(s['tickets']) == 12, f'{t}: quitar el filtro')
        page.evaluate("window.aeOpenPickDetail = x => { window.__opened = x; }"); press(page, '[data-f=open]'); check(page.evaluate("window.__opened") == s['on'], f'{t}: no abre la ficha')
        page.evaluate("window.aeOpenPickComposer = () => { window.__cooked = true; }"); press(page, '.cam-tp-write')
        check(page.evaluate("window.__cooked === true && !document.getElementById('aeProfileDialog').open"), f'{t}: la barra no abre la cocina')

    with fp.full_page(fake_js=model('varios', OTHER), **kw) as page:
        s = open_tab(page, False); t = tag + ' ajeno'; common(page, s, t); tall(page, tag + '-ajeno', width, height)
        check(s['title'] == 'Sus Picks' and s['write'] is None and s['slot'] is None and s['goal'] is None, f'{t}: cabecera {s["title"]} {s["goal"]}')
        check(s['choices'] == ['En contra:false', 'A favor:false'] and s['votes'] == '12 votos' and s['talk'] == '2 comentarios ›', f'{t}: votar {s["choices"]} {s["votes"]}')
        s = press(page, '[data-f=vote1]', 700); check(s['choices'] == ['En contra:false', 'A favor:true'] and s['votes'] == '13 votos' and s['focus'] == 'vote1', f'{t}: voto {s["choices"]} {s["votes"]} {s["focus"]}')
        page.evaluate("window.camPickPiezas = {...window.camPickPiezas, castVote: async () => { throw Error('La votación está cerrada'); }}"); s = press(page, '[data-f=vote-1]', 500); check('La votación está cerrada' in s['all'], f'{t}: no avisa del error')
        s = press(page, '.cam-pc-ticket.is-won'); check(not s['choices'] and s['worth'].startswith('Sumó +') and s['go'] is None, f'{t}: un Pick terminado no se vota {s["choices"]} {s["worth"]}')

    if width != 1366:
        with fp.full_page(fake_js=model('cero'), **kw) as page:
            s = open_tab(page); t = tag + ' sin Picks'; common(page, s, t); tall(page, tag + '-cero', width, height)
            check(s['write'] == 'Cocina tu primer Pick' and s['slot'] == 'Tu primer Pick' and 'Tu cocina está por estrenar' in s['all'] and s['goal'], f'{t}: {s["all"]}')
    if width == 390:
        with fp.full_page(fake_js=model('cero', OTHER), **kw) as page:
            s = open_tab(page, False); check(s['all'] == 'Este aficionado no tiene Picks públicos disponibles.', f'{tag} ajeno sin Picks: {s["all"]}')
        with fp.full_page(fake_js=model('revision'), **kw) as page:
            s = open_tab(page); t = tag + ' en revisión'; common(page, s, t); check(s['band'][1] == 'En revisión' and 'revisando' in s['worth'] and s['talk'] is None and s['go'] is None, f'{t}: {s["band"]} {s["worth"]}')
        with fp.full_page(fake_js=model('muchos'), **kw) as page:
            s = open_tab(page); t = tag + ' 60 Picks'; common(page, s, t); first = page.evaluate(SCORE_CALLS); check(len(s['tickets']) == 60 and first <= 1, f'{t}: {len(s["tickets"])} comandas, {first} consultas de marcadores')
            for _ in range(20): s = press(page, '[data-f=next]', 40)
            page.wait_for_timeout(700); n = page.evaluate(SCORE_CALLS); check(page.evaluate(STATE)['onIn'] and n <= 4, f'{t}: a la vista y {n} consultas')
        with fp.full_page(fake_js=model('varios'), **kw) as page:
            page.evaluate("window.__from = db.from.bind(db); db.from = name => { if (name === 'ae_pick_feed' && !window.__back) throw Error('caído'); return window.__from(name); }")
            s = open_tab(page); t = tag + ' sin conexión'; check('No se pudieron cargar tus Picks.' in s['all'] and 'Reintentar' in s['all'] and not s['slot'], f'{t}: {s["all"]}')
            page.evaluate("window.__back = true"); s = press(page, '[data-f=retry]', 900); check(len(s['tickets']) == 12, f'{t}: reintentar {s["all"][:80]}'); check(not page.errors, f'{t}: errores {page.errors[:2]}')

for w in (320, 390, 1366):
    for d in (True, False):
        run(w, d)
print('FALLAS:' if failures else 'PASA: perfil › Picks.')
for f in failures: print(' -', f)
sys.exit(1 if failures else 0)
