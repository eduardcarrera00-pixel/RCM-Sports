"""Cambiar de liga en Hoy y Quiniela no deja un hueco para el Take.
Ejecutar con python3 -B tests/football-league-switch.py (Chromium, sin red).
"""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location('full_page', Path(__file__).with_name('full-page.py'))
fp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fp)

DATA = r"""
sessionStorage.setItem('cam_sports_home_welcome_seen_session_v1', '1');
window.__camIntroTest = true;
(() => {
  const F = window.__fake, leagues = ['premier','laliga','champions','ligamx'];
  const iso = days => new Date(Date.now() + days * 864e5).toISOString();
  const games = leagues.map((competition, i) => ({
    id: 'game' + i, competition, season: new Date().getUTCFullYear(), matchday: 1,
    home_id: 'club' + i, away_id: 'club4', status: 'scheduled', kickoff: iso(i+1),
    picks_open: true, odds_locked_at: iso(-1), points_home: 2, points_draw: 2, points_away: 2
  }));
  F.user = {id: 'u1', email: 'lector@example.test', user_metadata: {username:'lector'}};
  F.tables = {
    cam_football_games: games,
    cam_football_teams: Array.from({length:5}, (_, i) => ({id:'club'+i, name:'Club '+i})),
    cam_football_picks: [{game_id:'game1', user_id:'u1', pick:'draw'}, {game_id:'game0', user_id:'u2', pick:'away'}]
  };
  F.rpc = {
    ae_public_take_feed: () => ({data:[{id:'70000000-0000-4000-8000-000000000001', sport:'football',
      competition:'premier', title:'El Arsenal será campeón', author:'lector2', author_id:'u2',
      upvotes:5, downvotes:1, body:'Una buena temporada.', created_at:iso(-1)}]}),
    cam_football_save_pick: () => new Promise(done => { F.saved = () => done({data:true}); })
  };
})();
"""
# Si el selector volviera a pedir picks, la respuesta llegaría después de varios fotogramas.
WATCH = """() => {
  const F=window.__fake, from=db.from.bind(db);
  F.reads=0;
  db.from=table=>{
    const q=from(table);
    if(table==='cam_football_picks'){
      F.reads++;
      const then=q.then.bind(q);
      q.then=(ok,ko)=>setTimeout(()=>then(ok,ko),400);
    }
    return q;
  };
}"""
SWITCH = """async league => {
  const root=document.querySelector('#camFootballSemana');
  const hoy=document.body.dataset.camTab==='hoy';
  const duel=hoy?'.cam-dl:not(.is-wait) .cam-dl-sides':'.cam-tp-side';
  const errors=[];
  root.querySelector('[data-competition="'+league+'"]').click();
  for(let i=0; i<5; i++){
    await new Promise(requestAnimationFrame);
    if(!root.querySelector(duel)?.getClientRects().length || root.querySelector('.cam-ns-loading,.is-wait'))errors.push('sin partido');
    if(!hoy && document.querySelector('#camHoy').getClientRects().length)errors.push('Take en Quiniela');
    if(!root.querySelector('[aria-pressed="true"][data-competition="'+league+'"]'))errors.push('liga anterior');
    if(document.querySelector('#camFootballGames .cam-nfl-game:not([hidden])'))errors.push('partido duplicado');
  }
  return errors;
}"""

with fp.full_page(DATA, width=390, height=844, touch=True) as page:
    page.evaluate(WATCH)
    page.tap('body > nav.cam-mobile-bottom-nav > button[data-category="Fútbol"]')
    page.wait_for_selector('#camHoy .cam-boleto:not([hidden]) .cam-boleto-card')
    page.wait_for_selector('#camFootballSemana .cam-dl:not(.is-wait) .cam-dl-sides')
    assert page.evaluate('window.__fake.reads') == 1
    for tab in ('hoy', 'semana'):
        page.tap(f'#camSectionTabs [data-tab="{tab}"]')
        page.wait_for_selector('#camFootballSemana ' + ('.cam-dl:not(.is-wait) .cam-dl-sides' if tab == 'hoy' else '.cam-tp-side'))
        for i, league in enumerate(('laliga', 'champions', 'ligamx', 'premier')):
            errors = page.evaluate(SWITCH, league)
            assert not errors, (tab, league, errors)
            state = page.evaluate('''() => {
              const s=camFootballQuiniela.snapshot();
              return [s.competition, s.games[0].id, [...s.mine], window.__fake.reads];
            }''')
            assert state == [league, 'game'+str((i+1)%4), [['game1','draw']] if i == 0 else [], 1], state

    # Un guardado que termina en otra liga queda en el partido correcto.
    page.tap('#camFootballSemana .cam-tp-side[data-side="home"]')
    page.wait_for_function('!!window.__fake.saved')
    assert not page.evaluate(SWITCH, 'laliga')
    page.evaluate('window.__fake.saved()')
    assert page.evaluate('[...camFootballQuiniela.snapshot().mine]') == [['game1', 'draw']]
    assert not page.evaluate(SWITCH, 'premier')
    assert page.evaluate('[...camFootballQuiniela.snapshot().mine]') == [['game0', 'home']]
    assert page.evaluate('window.__fake.reads') == 1
    # En la misma página, el invitado no hereda picks ni necesita consultarlos.
    page.evaluate('() => { window.__fake.user=null; return camFootballQuiniela.refresh(); }')
    assert not page.evaluate(SWITCH, 'laliga')
    assert page.evaluate('[...camFootballQuiniela.snapshot().mine]') == []
    assert page.evaluate('window.__fake.reads') == 1
    assert not page.errors, page.errors
print('football-league-switch: OK')
