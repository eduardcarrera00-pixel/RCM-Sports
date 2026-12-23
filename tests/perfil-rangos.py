"""Perfil con pestaña «Rangos» (11 nov 2026).

Página completa en Chromium con tests/full-page.py y el Supabase falso de
tests/fake-supabase.js (sin red). Cubre, a 320, 390 y 1366 px, de día y de noche:

  · pestañas Resumen · Takes · Picks · Rangos · Grupo, en ese orden; ningún
    texto cortado; caben las cinco desde 320 px; flechas del teclado;
  · la ficha (21 dic 2026): el nombre del rango, los siete escudos en fila (los
    que faltan, en gris) que abren «Rangos», «Tu siguiente misión», «Tus modos»,
    «Mi liguilla» y «Medallas»;
  · «Rangos» (23 dic 2026): «Tus ligas» con puesto y puntos o «Entra»; el boleto
    con el mes y el histórico, el trozo de tabla con la línea de ascenso y qué
    toca elegir; «Meses anteriores»; «¿Cómo se sube de rango?» con la escalera y
    las reglas del código (5 Picks, 10 partidos, 20 %, 5 %, 10 %…);
  · qué se dice con cada rango y puesto (ascenso, descenso, Diamante → Leyenda,
    Leyenda, admins que no bajan, pausa, meses sin tiempo de entrar);
  · perfil ajeno con ?tab=rangos y textos en tercera persona;
  · el escudo de la cabecera abre «Rangos»;
  · sin errores de consola, sin textos cortados y sin desborde lateral.

Uso: python3 -B tests/perfil-rangos.py [--shots DIR] [--only 390-dia]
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
OTHER = 'b0000000-0000-4000-8000-000000000002'
LEVELS = ['Cobre', 'Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Leyenda CAM']
FAILS = []


def check(cond, msg):
    if not cond:
        FAILS.append(msg)
        print('FALLA:', msg)


def model(kind='provisional'):
    """kind: «provisional» (todo Cobre, sin cierres) u «oro» (Oro confirmado en Picks, puesto 4 de 20)."""
    return r"""
try { sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1'); } catch (e) {}
(() => {
const F = window.__fake; F.rpc = F.rpc || {}; F.tables = F.tables || {};
const ME = %(me)s, OTHER = %(other)s, KIND = %(kind)s;
F.user = {id: ME, is_anonymous: false, email: 'ana@ejemplo.com', created_at: '2026-10-12T15:00:00Z',
  user_metadata: {username: 'ana_futbolera_con_nombre_largo'}};
F.tables.editors = [];
const cur = (user, comp, o) => Object.assign({competition: comp, season_month: '2026-11-01', user_id: user, username: 'ana_futbolera_con_nombre_largo',
  points: 0, correct: 0, resolved: 0, required: 14, available: 30, eligible: false, position: null, participants: 20,
  rank_before: 0, rank_after: 0, zone: 'pausa', next_inactive: 1, next_streak: 0}, o || {});
F.position = 4;
const ranks = user => KIND === 'oro' && user === ME ? [
  {competition: 'football', label: 'Quiniela Fútbol', starts_on: '2026-11-01', rank: 1, best_rank: 1, inactive_months: 1, last_month: '2026-10-01',
   current: cur(user, 'football', {resolved: 2, rank_before: 1, rank_after: 0, zone: 'inactividad'})},
  {competition: 'nfl', label: 'Quiniela NFL', starts_on: '2026-11-01', rank: 0, best_rank: 0, inactive_months: 0, last_month: '2026-10-01', current: null},
  {competition: 'picks', label: 'Picks', starts_on: '2026-11-01', rank: 3, best_rank: 4, inactive_months: 0, last_month: '2026-10-01',
   current: cur(user, 'picks', {eligible: true, resolved: 12, required: 10, points: 50 - F.position * 2.5, correct: 8, position: F.position, participants: 20,
     rank_before: 3, rank_after: F.position <= 4 ? 4 : 3, zone: F.position <= 4 ? 'ascenso' : 'permanencia', next_inactive: 0})}] : [
  {competition: 'football', label: 'Quiniela Fútbol', starts_on: '2026-11-01', rank: 0, best_rank: 0, inactive_months: 0, last_month: null, current: cur(user, 'football', {resolved: 5})},
  {competition: 'nfl', label: 'Quiniela NFL', starts_on: '2026-11-01', rank: 0, best_rank: 0, inactive_months: 0, last_month: null, current: cur(user, 'nfl', {resolved: 3})},
  {competition: 'picks', label: 'Picks', starts_on: '2026-11-01', rank: 0, best_rank: 0, inactive_months: 0, last_month: null, current: null}];
const closed = {eligible: true, position: 2, participants: 10, points: 12.5, correct: 8, resolved: 12, rank_before: 2, rank_after: 3, competition: 'picks', season_month: '2026-10-01'};
F.rpc.cam_league_profile = ({p_user}) => ({data: {month: '2026-11-01', ranks: ranks(p_user), awards: [], history: KIND === 'oro' && p_user === ME ? [closed] : []}, error: null});
const soon = h => new Date(Date.now() + h * 36e5).toISOString();
const game = (id, h, o) => Object.assign({id, kickoff: soon(h), status: 'scheduled', picks_open: true, odds_locked_at: soon(-1)}, o);
F.tables.nfl_teams = [{id: 'BAL', name: 'Baltimore Ravens'}, {id: 'CLE', name: 'Cleveland Browns'}, {id: 'DET', name: 'Detroit Lions'}, {id: 'NYG', name: 'New York Giants'}];
F.tables.cam_nfl_games = [game('n1', 30, {week: 12, home_id: 'BAL', away_id: 'CLE', is_bonus: true}), game('n2', 40, {week: 12, home_id: 'DET', away_id: 'NYG', is_bonus: false}), game('n3', 200, {week: 13, home_id: 'BAL', away_id: 'DET', is_bonus: false})];
F.tables.cam_football_games = [];
F.rpc.cam_quiniela_table = ({p_sport}) => ({data: {sport: p_sport, period: 'all', total: 8, rows: Array.from({length: 8}, (_, i) => ({position: i + 1, user_id: i === 6 ? ME : 'c0000000-0000-4000-8000-00000000009' + i,
  username: i === 6 ? 'ana_futbolera_con_nombre_largo' : 'historico_' + (i + 1), points: 80 - i * 5, won: 40 - i, played: 60, lost: 20 + i}))}, error: null});
F.rpc.cam_chef_table = () => ({data: {period: 'all', total: 0, required: 5, rows: [], me: {played: 2, position: null}}, error: null});
// Clasificación de Picks: 20 clasificados con 2,5 pts de diferencia entre puestos.
F.rpc.cam_league_board = ({p_competition}) => ({data: {competition: p_competition, month: '2026-11-01', closed: false,
  rows: p_competition !== 'picks' ? [] : Array.from({length: 20}, (_, i) => {
    const pos = i + 1, me = pos === F.position;
    const user = me ? (KIND === 'oro' ? ME : OTHER) : 'c0000000-0000-4000-8000-0000000000' + String(pos).padStart(2, '0');
    return cur(user, 'picks', {username: me ? 'ana_futbolera_con_nombre_largo' : 'rival_' + pos, eligible: true, position: pos,
      participants: 20, resolved: 12, required: 10, points: 50 - pos * 2.5, correct: 8, rank_before: 3, rank_after: 3, zone: 'permanencia'});
  })}, error: null});
F.rpc.cam_profile_overview = ({p_user}) => ({data: {user_id: p_user, username: p_user === ME ? 'ana_futbolera_con_nombre_largo' : 'beto_crack',
  joined_month: '2026-10', takes: {count: 0, up: 0, down: 0, top: null}, picks: {count: 0, won: 0, lost: 0, top: null},
  quiniela: {nfl: null, football: null, parties: []},
  liguilla: {name: 'Apertura 2026', season: 2026, own: p_user === ME, phase: 'qualifiers_open',
    closes_at: new Date(Date.now() + 5 * 864e5).toISOString(), qualifiers: null, bracket: null}}, error: null});
F.rpc.cam_profile_party = () => ({data: {own: true, parties: [], quiniela: {nfl: null, football: null}, recent: [], last_sport: null}, error: null});
F.tables.cam_nfl_picks = []; F.tables.cam_football_picks = []; F.tables.cam_party_members = [];
F.rpc.cam_username_status = () => ({data: {username: 'ana_futbolera_con_nombre_largo', can_change: true}, error: null});
F.rpc.cam_party_mine = () => ({data: [], error: null});
})();
""" % {'me': json.dumps(ME), 'other': json.dumps(OTHER), 'kind': json.dumps(kind)}


STATE = """() => {
  const vis = n => Boolean(n && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden');
  const txt = n => n ? n.textContent.replace(/\\s+/g, ' ').trim() : '';
  const words = n => n ? n.innerText.replace(/\\s+/g, ' ').trim() : '';
  const d = document.getElementById('aeProfileDialog');
  const bar = document.getElementById('aeProfileTabs');
  const barBox = bar.getBoundingClientRect();
  const tabs = [...bar.querySelectorAll('button')].filter(vis);
  const ranks = document.getElementById('camProfileRanks');
  const simple = document.getElementById('camProfileLeagues');
  return {
    open: d.open,
    tabs: tabs.map(b => b.textContent.trim()),
    selected: tabs.find(b => b.getAttribute('aria-selected') === 'true')?.id || null,
    tabsClipped: tabs.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent.trim()),
    tabsFit: bar.scrollWidth <= bar.clientWidth + 1,
    barClass: bar.className,
    activeInView: (() => { const b = tabs.find(x => x.getAttribute('aria-selected') === 'true'); if (!b) return false;
      const r = b.getBoundingClientRect(); return r.left >= barBox.left - 1 && r.right <= barBox.right + 1; })(),
    tabHeights: tabs.map(b => Math.round(b.getBoundingClientRect().height)),
    barH: Math.round(barBox.height),
    ladderNameTops: [...document.querySelectorAll('#camProfileRanks .cam-rk-step-name')].map(n => Math.round(n.getBoundingClientRect().top)),
    focus: document.activeElement?.id || null,
    simpleVisible: vis(simple), rankName: txt(document.getElementById('camProfileRankName')),
    ladderHead: [...document.querySelectorAll('#camProfileLadder .cam-fj-ladder-head > span')].map(txt), ladderVisible: vis(document.getElementById('camProfileLadder')),
    ladderSteps: [...document.querySelectorAll('#camProfileLadder .cam-rank-emblem')].map(n => n.classList.contains('is-current') ? 'c' : n.classList.contains('is-locked') ? '-' : 'r').join(''),
    perfilExtras: [...d.querySelectorAll('#camProfileLeagues .cam-league-card, #camProfileLeagues details, .cam-rank-disclosure')].length,
    overviewVisible: vis(document.getElementById('camProfileOverview')),
    kinds: [...document.querySelectorAll('#camProfileOverview [data-kind]')].filter(vis).map(n => n.dataset.kind),
    mission: txt(document.querySelector('#camProfileOverview .cam-fj-mission')),
    ranksVisible: vis(ranks),
    blocks: [...(ranks?.querySelectorAll('.cam-rg-title, .cam-rg-how > summary') || [])].filter(vis).map(txt),
    tiles: [...(ranks?.querySelectorAll('.cam-rg-tile') || [])].map(b => [...b.children].slice(1).map(txt).join('|') + (b.getAttribute('aria-pressed') === 'true' ? '|*' : '')),
    period: [...(ranks?.querySelectorAll('.cam-rg-period button') || [])].map(b => [b.textContent, b.getAttribute('aria-pressed')]),
    head: txt(ranks?.querySelector('.cam-rg-head')), sub: txt(ranks?.querySelector('.cam-rg-sub')),
    rows: [...(ranks?.querySelectorAll('.cam-rg-list > li') || [])].map(li => li.querySelector('.cam-rg-row')
      ? ['pos', 'name', 'note', 'pts'].map(k => txt(li.querySelector('.cam-rg-' + k))).join('|') : txt(li)),
    paper: ['kick', 'task', 'task-sub', 'count', 'go'].map(k => txt(ranks?.querySelector('.cam-rg-' + k))),
    segs: [ranks?.querySelectorAll('.cam-rg-segs > .is-done').length, ranks?.querySelectorAll('.cam-rg-segs > span').length],
    months: [...(ranks?.querySelectorAll('.cam-rg-month') || [])].map(words),
    small: [...(ranks?.querySelectorAll('button, summary') || [])].filter(vis).filter(b => b.getBoundingClientRect().height < 43.5).map(txt),
    ladder: [...(ranks?.querySelectorAll('.cam-rk-step') || [])].map(li => [li.querySelector('.cam-rk-step-name').textContent,
      li.className.replace('cam-rk-step ', ''), li.getAttribute('aria-current'), txt(li.querySelector('.cam-rk-step-tag'))]),
    howOpen: Boolean(ranks?.querySelector('.cam-rg-how')?.open),
    lockedGray: [...(ranks?.querySelectorAll('.cam-rk-step.is-locked .cam-rank-emblem') || [])].every(e => getComputedStyle(e).filter.includes('grayscale')),
    how: [...(ranks?.querySelectorAll('.cam-rk-how-item') || [])].map(x => [x.querySelector('summary').textContent, x.open]),
    overflow: d.scrollWidth - d.clientWidth,
    pageOverflow: document.documentElement.scrollWidth - innerWidth,
    url: location.search
  };
}"""


def shot(page, name):
    if SHOTS:
        page.screenshot(path=str(SHOTS / (name + '.png')))


def clean(page, t):
    # «Aún no alcanzado» y el aviso del boleto son solo para lectores de pantalla (recortados a propósito).
    bad = [b for b in page.evaluate(CLIPPED, '#aeProfileDialog') if 'cam-rk-step-hidden' not in b and 'cam-rg-live' not in b]
    check(not bad, f'{t}: textos cortados {bad[:4]}')
    s = page.evaluate(STATE)
    check(s['overflow'] <= 1 and s['pageOverflow'] <= 1, f'{t}: desborde lateral {s["overflow"]}/{s["pageOverflow"]}')
    check(not page.errors, f'{t}: errores {page.errors[:2]}')


def own_provisional(width, dark, tag):
    with fp.full_page(fake_js=model('provisional'), dark=dark, width=width, height=900) as page:
        page.evaluate("openAeProfile()"); page.wait_for_timeout(1200)
        s = page.evaluate(STATE)
        t = tag + ' perfil'
        # Pestañas.
        check(s['tabs'] == ['Resumen', 'Takes', 'Picks', 'Rangos', 'Grupo'], f'{t}: pestañas {s["tabs"]}')
        check(s['selected'] == 'aeProfileTabOverview', f'{t}: abre en {s["selected"]}')
        check(not s['tabsClipped'], f'{t}: pestañas con texto cortado {s["tabsClipped"]}')
        check(len(set(s['tabHeights'])) == 1 and s['tabHeights'][0] >= 40, f'{t}: pestañas de distinto alto {s["tabHeights"]}')
        check(s['tabsFit'], f'{t}: las cinco pestañas no caben a {width} px')
        # Ficha: rango, escudos en fila, misión, modos, liguilla y medallas.
        check(s['rankName'] == 'Cobre' and s['ladderHead'] == ['Siguiente rango: Bronce', 'Ver rangos ›'], f'{t}: ficha {s["rankName"]} {s["ladderHead"]}')
        check(s['ladderSteps'] == 'c------', f'{t}: escudos {s["ladderSteps"]}')
        check(not s['simpleVisible'] and s['perfilExtras'] == 0, f'{t}: queda la tarjeta antigua del rango')
        check(s['kinds'] == ['mission', 'modes', 'liguilla', 'medals'], f'{t}: tarjetas {s["kinds"]}')
        check(s['mission'].startswith('Tu siguiente misión0 de 4Publica tu primer Take'), f'{t}: misión «{s["mission"]}»')
        clean(page, t)
        shot(page, f'{tag}-perfil')
        # La fila de escudos abre «Rangos» (y el foco pasa a su pestaña).
        page.click('#camProfileLadder'); page.wait_for_timeout(900)
        s = page.evaluate(STATE)
        t = tag + ' rangos'
        check(s['selected'] == 'aeProfileTabRanks' and s['ranksVisible'] and not s['overviewVisible'],
              f'{t}: el enlace no abre Rangos {s["selected"]}')
        check(s['focus'] == 'aeProfileTabRanks', f'{t}: el foco va a {s["focus"]}')
        # La barra de pestañas no se aplasta bajo una pestaña larga (ordenador).
        check(s['barH'] >= max(s['tabHeights']), f'{t}: barra de pestañas de {s["barH"]} px')
        check(s['ladderHead'][1] == 'Cómo subir ›', f'{t}: el enlace de la fila de escudos dice {s["ladderHead"]}')
        check(s['activeInView'], f'{t}: la pestaña Rangos no queda a la vista')
        check(s['blocks'] == ['Tus ligas', 'El camino', 'Meses anteriores', '¿Cómo funcionan los rangos?'], f'{t}: bloques {s["blocks"]}')
        # Empieza por la liga con más resultados (Fútbol, 5 de 14).
        check(s['tiles'] == ['NFL|Entra|3 de 14', 'Fútbol|Entra|5 de 14|*', 'Picks|Entra|0 de 5'], f'{t}: ligas {s["tiles"]}')
        check(s['period'] == [['Noviembre', 'true'], ['Histórico', 'false']], f'{t}: periodos {s["period"]}')
        check(s['head'] == 'Te faltan 9 partidos para entrar en la tabla' or 'empieza de cero' in s['head'], f'{t}: «{s["head"]}»')
        check(s['rows'][-1].startswith('–|Tú|5 de 14 partidos'), f'{t}: filas {s["rows"]}')
        check(s['paper'][1] == 'No hay partidos abiertos ahora' and s['paper'][4] == 'Ver la quiniela', f'{t}: sin partidos {s["paper"]}')
        check(not s['small'], f'{t}: botones de menos de 44 px {s["small"]}')
        clean(page, t)
        shot(page, f'{tag}-rangos')
        # NFL: la semana que viene, el bonus y cuántos lleva elegidos.
        page.click('#camProfileRanks .cam-rg-tile[data-league="nfl"]'); page.wait_for_timeout(500)
        s = page.evaluate(STATE)
        check(s['tiles'][0].endswith('|*') and s['paper'][0].startswith('Semana 12 · '), f'{t} NFL: {s["tiles"]} {s["paper"]}')
        check(s['paper'][1] == '2 partidos te esperan esta semana' and 'En el bonus, Browns–Ravens, hasta 5 más.' in s['paper'][2], f'{t} NFL: {s["paper"]}')
        page.click('#camProfileRanks .cam-rg-period [data-period="all"]'); page.wait_for_timeout(500)
        s = page.evaluate(STATE)
        check(s['head'] == '7.º de 8 en el histórico' and [x.split('|')[0] for x in s['rows']] == ['4', '5', '6', '7', '8'], f'{t} histórico: {s["head"]} {s["rows"]}')
        check(s['rows'][2].endswith('te saca 5|55') and s['rows'][3].startswith('7|Tú|34 aciertos|50'), f'{t} histórico: {s["rows"]}')
        check(page.evaluate("document.activeElement?.dataset.period") == 'all', f'{t}: el foco se pierde al cambiar de periodo')
        page.click('#camProfileRanks .cam-rg-body .cam-rg-link'); page.wait_for_timeout(300)
        check(len(page.evaluate(STATE)['rows']) == 8, f'{t}: «Ver los 8» no abre la tabla entera')
        clean(page, t + ' histórico')
        # Picks: lleva 2 de 5 en el histórico.
        page.click('#camProfileRanks .cam-rg-tile[data-league="picks"]'); page.wait_for_timeout(500)
        s = page.evaluate(STATE)
        check(s['head'] == 'Te faltan 3 Picks para entrar en la tabla' and s['rows'] == ['–|Tú|2 de 5 Picks|'], f'{t} Picks: {s["head"]} {s["rows"]}')
        # «Cómo subir ›» baja a «El camino»: mes a mes, según las reglas.
        check(not s['howOpen'], f'{t}: las reglas deberían ir plegadas')
        page.click('#camProfileLadder'); page.wait_for_timeout(900)
        check(page.evaluate("document.activeElement?.dataset.goal") == '3', f'{t}: «Cómo subir» no lleva a El camino')
        way = lambda: page.evaluate("[document.querySelector('.cam-rg-road h4').textContent, [...document.querySelectorAll('.cam-rg-step .cam-rg-name')].map(n => n.textContent)]")
        check(way() == ['De Cobre a Oro: 3 buenos meses', ['Subes a Bronce', 'Subes a Plata', 'Subes a Oro']], f'{t}: camino {way()}')
        page.click('.cam-rg-goal[data-goal="6"]'); page.wait_for_timeout(200)
        check(way()[0] == 'De Cobre a Leyenda CAM: 7 buenos meses' and way()[1][-2:] == ['Primer mes de dos', 'Llegas a Leyenda CAM'], f'{t}: camino a Leyenda {way()}')
        clean(page, t + ' camino')
        page.click('#camProfileRanks .cam-rg-how > summary'); page.wait_for_timeout(300)
        s = page.evaluate(STATE)
        check(s['howOpen'], f'{t}: las reglas no se abren')
        if width > 760:
            check(max(s['ladderNameTops']) - min(s['ladderNameTops']) <= 1, f'{t}: nombres de la escalera desalineados {s["ladderNameTops"]}')
        check([x[0] for x in s['ladder']] == LEVELS, f'{t}: escalera {s["ladder"]}')
        check(s['ladder'][0][1:] == ['is-current', 'step', 'Tu rango'] and all(x[1] == 'is-locked' for x in s['ladder'][1:]), f'{t}: escalera {s["ladder"]}')
        check(s['lockedGray'], f'{t}: los niveles sin alcanzar no están en gris')
        check([x[0] for x in s['how']] == ['¿Qué es un rango provisional?', '¿Cuántos resultados hacen falta para clasificar?',
              '¿Cómo se sube y se baja?', '¿Qué significa «mejor rango»?', '¿Y las insignias Top 10?'] and not any(x[1] for x in s['how']), f'{t}: {s["how"]}')
        page.click('#camProfileRanks .cam-rk-how-item:nth-child(2) summary'); page.wait_for_timeout(200)
        body = page.inner_text('#camProfileRanks .cam-rk-how-item:nth-child(2)')
        check('Picks: 5 Picks resueltos' in body and 'Quinielas: 10 partidos en el mes' in body and 'cada 15 minutos' in body, f'{t}: clasificar «{body}»')
        page.click('#camProfileRanks .cam-rk-how-item:nth-child(3) summary'); page.wait_for_timeout(200)
        body = page.inner_text('#camProfileRanks .cam-rk-how-item:nth-child(3)')
        for part in ('20 % mejor sube un rango', '20 % de abajo baja uno', 'día 1 a las 12:00', 'Dos meses seguidos sin clasificar', '5 % mejor', '10 % mejor', 'Los admins de CAM Sports no bajan'):
            check(part in body, f'{t}: falta «{part}» en cómo se sube')
        clean(page, t + ' desplegado')
        if width <= 390: shot(page, f'{tag}-rangos-desplegado')
        # Teclado: de Picks a Rangos con la flecha.
        page.click('#aeProfileTabPicks'); page.wait_for_timeout(300)
        page.focus('#aeProfileTabPicks'); page.keyboard.press('ArrowRight'); page.wait_for_timeout(300)
        s = page.evaluate(STATE)
        check(s['selected'] == 'aeProfileTabRanks' and s['focus'] == 'aeProfileTabRanks', f'{t}: flecha → {s["selected"]}')
        page.keyboard.press('ArrowRight'); page.wait_for_timeout(300)
        s = page.evaluate(STATE)
        check(s['selected'] == 'aeProfileTabParty' and s['activeInView'], f'{t}: Mi grupo no queda a la vista {s}')
        page.click('#aeProfileTabOverview'); page.wait_for_timeout(300)
        s = page.evaluate(STATE)
        check(s['activeInView'] and s['overviewVisible'], f'{t}: volver a Perfil')
        check(not page.errors, f'{t}: errores {page.errors[:2]}')


def own_oro(width, dark, tag):
    with fp.full_page(fake_js=model('oro'), dark=dark, width=width, height=900) as page:
        page.evaluate("openAeProfile('rangos')"); page.wait_for_timeout(1400)
        s = page.evaluate(STATE)
        t = tag + ' oro'
        check(s['selected'] == 'aeProfileTabRanks', f'{t}: openAeProfile("rangos") abre {s["selected"]}')
        check(s['rankName'] == 'Oro' and s['tiles'] == ['NFL|Entra|0 de 10', 'Fútbol|Entra|2 de 14', 'Picks|4.º|+40.0 pts|*'], f'{t}: {s["rankName"]} {s["tiles"]}')
        check(s['head'] == 'Ahora mismo subes a Platino' and 'aguantar entre los 4 primeros' in s['sub'], f'{t}: «{s["head"]}» «{s["sub"]}»')
        check(s['rows'] == ['2|rival_2|te saca 5.0|+45.0', '3|rival_3|te saca 2.5|+42.5', '4|Tú|8 de 12|+40.0', '↑ Suben de rango', '5|rival_5|le sacas 2.5|+37.5', '6|rival_6|le sacas 5.0|+35.0'], f'{t}: filas {s["rows"]}')
        check(s['paper'][1] == 'Prepara el siguiente Pick' and s['paper'][4] == 'Preparar un Pick' and s['segs'] == [0, 0], f'{t}: {s["paper"]}')
        check(len(s['months']) == 1 and '2.º de 10 · subió a Oro' in s['months'][0] and '+12.5' in s['months'][0], f'{t}: meses {s["months"]}')
        lad = s['ladder']
        check([x[1] for x in lad] == ['is-reached'] * 3 + ['is-current'] + ['is-locked'] * 3 and lad[4][3] == 'Mejor rango', f'{t}: escalera {lad}')
        # Fútbol: dos meses sin clasificar bajan un rango.
        page.click('#camProfileRanks .cam-rg-tile[data-league="football"]'); page.wait_for_timeout(500)
        s = page.evaluate(STATE)
        check('bajas a Cobre' in s['sub'] or 'empieza de cero' in s['head'], f'{t} fútbol: {s["head"]} {s["sub"]}')
        clean(page, t)
        shot(page, f'{tag}-rangos-oro')
        # Puesto 9 de 20: el último que sube, cuántos hay en medio y sus vecinos.
        page.evaluate("window.__fake.position = 9; document.dispatchEvent(new Event('ae:picks-updated'))")
        page.evaluate("closeAeProfile()"); page.wait_for_timeout(200)
        page.evaluate("openAeProfile('rangos')"); page.wait_for_timeout(1400)
        s = page.evaluate(STATE)
        check(s['head'] == 'A 12.5 puntos de subir a Platino' and 'Suben los 4 primeros.' in s['sub'], f'{t} puesto 9: «{s["head"]}» «{s["sub"]}»')
        check([x.split('|')[0] for x in s['rows']] == ['4', '↑ Suben de rango', '3 puestos más', '8', '9', '10'], f'{t} puesto 9: {s["rows"]}')
        # Lo que se dice con cada rango (mismas reglas que la base, sin pantalla).
        cases = page.evaluate("""() => { const S = window.CamRangos.story;
          const rows = Array.from({length: 20}, (_, i) => ({eligible: true, position: i + 1, points: 100 - i * 4, participants: 20, available: 30, required: 10}));
          const say = (rank, position, o, own, left) => { const x = S({competition: 'nfl', rank, current: Object.assign({eligible: true, available: 30, participants: 20, position, points: 100 - (position - 1) * 4, required: 10, resolved: 20, next_streak: 0, rank_after: rank}, o)}, rows, own ?? true, left ?? null); return [x.head, x.sub.trim(), x.cut, x.drop]; };
          return {race: say(5, 1, {next_streak: 1}), legend: say(5, 1, {next_streak: 2, rank_after: 6}), keep: say(6, 2), lose: say(6, 5, {rank_after: 5}), admin: say(6, 18), drop: say(2, 19, {rank_after: 1}),
            copper: say(0, 19), his: say(2, 10, {}, false), paused: S({competition: 'nfl', rank: 2, current: {available: 0}}, [], true)
            , late: say(0, 0, {eligible: false, resolved: 1, position: null}, true, 4), time: say(0, 0, {eligible: false, resolved: 1, position: null}, true, 9)}; }""")
        check(cases['race'][0] == 'Un mes más así y llegas a Leyenda CAM' and cases['race'][2] == 1, f'{t} diamante: {cases["race"]}')
        check(cases['legend'][0] == 'Ahora mismo subes a Leyenda CAM', f'{t} diamante 2: {cases["legend"]}')
        check(cases['keep'][0] == 'Conservas Leyenda CAM' and cases['keep'][2] == 2, f'{t} leyenda: {cases["keep"]}')
        check(cases['lose'][0] == 'A 12 puntos de conservar Leyenda CAM' and 'vuelves a Diamante' in cases['lose'][1], f'{t} leyenda en riesgo: {cases["lose"]}')
        # Un admin no baja: ni «volverías a Diamante» ni línea de descenso (se contradecían).
        check(cases['admin'][0] == 'Sigues en Leyenda CAM' and 'Los admins no bajan de rango.' in cases['admin'][1] and 'Diamante' not in ' '.join(map(str, cases['admin'])), f'{t} admin: {cases["admin"]}')
        check(cases['drop'][0] == 'A 12 puntos de seguir en Plata' and 'Bajan los 4 últimos.' in cases['drop'][1] and cases['drop'][3] == 16, f'{t} descenso: {cases["drop"]}')
        check(cases['copper'][0] == 'A 60 puntos de subir a Bronce' and 'De Cobre no se baja.' in cases['copper'][1] and cases['copper'][3] == 0, f'{t} cobre: {cases["copper"]}')
        check(cases['his'][1].startswith('Va 10.º de 20'), f'{t} ajeno: {cases["his"]}')
        check(cases['paused']['head'] == 'Liga en pausa', f'{t} pausa: {cases["paused"]}')
        # Con 4 partidos por jugar no se le piden 9.
        check('empieza de cero' in cases['late'][0] and cases['time'][0] == 'Te faltan 9 partidos para entrar en la tabla', f'{t} sin tiempo: {cases["late"]} {cases["time"]}')
        check(not page.errors, f'{t}: errores {page.errors[:2]}')


def public(width, dark, tag):
    with fp.full_page(fake_js=model('provisional'), dark=dark, width=width, height=900) as page:
        page.goto(page.url.split('?')[0] + f'?perfil={OTHER}&tab=rangos', wait_until='load'); page.wait_for_timeout(1800)
        s = page.evaluate(STATE)
        t = tag + ' público'
        check(s['tabs'] == ['Resumen', 'Takes', 'Picks', 'Rangos', 'Grupo'], f'{t}: pestañas {s["tabs"]}')
        check(s['selected'] == 'aeProfileTabRanks' and s['ranksVisible'], f'{t}: ?tab=rangos abre {s["selected"]}')
        check('Su rango' in str(s['ladder'][0]) and 'Tu rango' not in str(s['ladder']), f'{t}: escalera {s["ladder"][0]}')
        page.click('#camProfileRanks .cam-rg-tile[data-league="picks"]'); page.wait_for_timeout(600)
        s = page.evaluate(STATE)
        check(s['blocks'][:2] == ['Sus ligas', 'Meses anteriores'] and 'Entra' not in str(s['tiles']) and s['paper'][4] == '', f'{t}: {s["blocks"]} {s["tiles"]} {s["paper"]}')
        check('Tú' not in str(s['rows']), f'{t}: filas {s["rows"]}')
        clean(page, t)
        page.click('#aeProfileTabOverview'); page.wait_for_timeout(400)
        s = page.evaluate(STATE)
        check('tab=' not in s['url'] and s['rankName'] == 'Cobre' and s['kinds'] == [], f'{t}: Perfil {s["url"]} {s["rankName"]} {s["kinds"]}')
        shot(page, f'{tag}-publico-perfil')
        page.click('#aeProfileTabRanks'); page.wait_for_timeout(300)
        check('tab=rangos' in page.evaluate("location.search"), f'{t}: la dirección no dice tab=rangos')
        # El escudo de la cabecera abre mis «Rangos».
        page.evaluate("closeAeProfile()"); page.wait_for_timeout(300)
        if page.locator('#camHeaderRank').is_visible():
            page.click('#camHeaderRank'); page.wait_for_timeout(1200)
            s = page.evaluate(STATE)
            check(s['open'] and s['selected'] == 'aeProfileTabRanks' and s['blocks'][0] == 'Tus ligas', f'{t}: el escudo de la cabecera abre {s["selected"]}')
        check(not page.errors, f'{t}: errores {page.errors[:2]}')


for width in (320, 390, 1366):
    for dark in (False, True):
        tag = f'{width}-{"noche" if dark else "dia"}'
        if ONLY and ONLY != tag:
            continue
        own_provisional(width, dark, tag)
        if width != 320:
            own_oro(width, dark, tag)
        if width != 320 and not dark:
            public(width, dark, tag)
        print('·', tag)

if FAILS:
    print(f'\n{len(FAILS)} fallos')
    sys.exit(1)
print('OK · perfil con pestaña Rangos: pestañas, ficha, Rangos, progreso real, público y cabecera; 320/390/1366, día y noche')
