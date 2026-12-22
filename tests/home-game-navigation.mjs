import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Window} from 'happy-dom';

// The lazy script can be ready while its first calendar request is still pending.
for (const sport of ['football', 'nfl']) {
  const w = new Window({url:'https://camsports.github.io/', settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
  const d = w.document;
  d.body.innerHTML = fs.readFileSync('index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
  d.body.classList.add('ae-is-home');
  w.matchMedia = () => ({matches:true,addEventListener(){}});
  // This test drives navigation directly; do not run synthetic DOM repaint observers.
  w.MutationObserver = class { observe() {} };
  let loaded = false, loading = true;
  const calls = [], routes = [];
  const api = {snapshot:()=>({loaded,loading}),focus:async id=>calls.push(id)};
  w[sport === 'football' ? 'camFootballQuiniela' : 'camNflQuiniela'] = api;
  w.camSportQuinielaLoader = {ensure:()=>Promise.resolve(true)};
  w.camGoQuiniela = (kind, options) => {
    routes.push({kind,options});
    d.body.classList.remove('ae-is-home');
    d.body.classList.add(kind === 'football' ? 'ae-is-football' : 'ae-is-nfl');
  };
  w.eval(fs.readFileSync('assets/cam-home-jornada.js','utf8'));
  const state = w.camHomeJornada._state();
  const game = {id:'selected-game',competition:'premier',week:10,season:2026,matchday:12,
    home_id:'home',away_id:'away',status:'scheduled',picks_open:true,
    odds_locked_at:new Date().toISOString(),kickoff:new Date(Date.now()+864e5).toISOString()};
  state[sport] = [game];
  const other = sport === 'nfl' ? 'football' : 'nfl';
  state[other] = [{...game, id:'other-game', kickoff:new Date(Date.now()+3600000).toISOString()}];
  w.eval(fs.readFileSync('assets/cam-home-olimpo.js','utf8'));
  // 22 dic 2026: el botón grande va a la quiniela que cierra antes (aquí, la del otro deporte) y la otra es un enlace.
  const names = {nfl:'Quiniela NFL',football:'Quiniela de fútbol'};
  assert.match(d.querySelector('.cam-ag-main-note').textContent, new RegExp('^'+names[other]));
  const links = [...d.querySelectorAll('.cam-ag-link')];
  assert.deepEqual(links.map(link=>link.textContent), [names[sport]+' ›','Subir un Pick ›']);
  const button = links[0];
  button.click();
  await new Promise(r=>setTimeout(r,120));
  assert.deepEqual(calls,[],sport+': wait for the calendar, not only the script');
  assert.equal(routes.at(-1).kind,sport);
  assert.equal(routes.at(-1).options.gameId,game.id);
  loaded = true;
  await new Promise(r=>setTimeout(r,120));
  assert.deepEqual(calls,[],sport+': an in-flight refresh must not overwrite match focus');
  loading = false;
  await new Promise(r=>setTimeout(r,120));
  assert.deepEqual(calls,[game.id],sport+': focus the selected match once the calendar settles');

  // Leaving the sport cancels delayed navigation rather than pulling readers back.
  calls.length = 0; loaded = false; loading = true;
  button.click();
  d.body.classList.remove('ae-is-football','ae-is-nfl');
  d.body.classList.add('ae-is-home');
  loaded = true; loading = false;
  await new Promise(r=>setTimeout(r,120));
  assert.deepEqual(calls,[],sport+': do not focus after the reader has left');

  // No open matches: open the selected sport's quiniela, never switch sports.
  state[sport] = [{...game,kickoff:new Date(Date.now()-1).toISOString()}];
  button.click();
  assert.deepEqual(routes.at(-1),{kind:sport,options:undefined});
  await w.happyDOM.close();
}
console.log('PASS: the Home button and link open the chosen sport, wait for its calendar, focus the open match and stay in that sport when no matches are open.');
