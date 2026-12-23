/* Picks › Historial (22 dic 2026): días completos, filtros por deporte, resultado
   y momio, marcador oficial y respuestas concurrentes. Datos aislados, sin red. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';

const w=new Window({url:'https://example.test/'}),d=w.document;
d.body.innerHTML=fs.readFileSync('index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
w.currentAdmin=null;
const pending=[],requests=[];
w.db={from(table){
 const request={table,calls:[]};requests.push(request);
 const q={then(resolve,reject){return new Promise((yes,no)=>{request.resolve=yes;request.reject=no;pending.push(request);}).then(resolve,reject);}};
 for(const name of ['select','eq','in','or','order','limit','contains','lt','lte','gte'])q[name]=(...args)=>{request.calls.push([name,...args]);return q;};
 return q;
}};
// Only use the public refresh entry point; do not start unrelated feed/auth work.
await new Promise(r=>setTimeout(r,0));
w.eval(fs.readFileSync(process.env.CAM_HISTORY_MODULE||'assets/community-picks.js','utf8'));
// @history-test: el bloque siguiente solo usa w, d, assert, pending y requests.
const area=d.getElementById('cpSettleHistory');
const fixture=(id,extra={})=>({id,title:'Paris St-G v Barcelona',author:'eduardcarrera00',american_odds:240,decimal_odds:3.4,event_date:'2026-10-20',outcome:'won',created_at:'2026-10-19T01:42:56Z',legs:[{sport:'Fútbol',event:'Paris St-G v Barcelona',selection:'Barcelona gana · MONEYLINE'}],...extra});
const tick=async()=>{for(let i=0;i<4;i++)await new Promise(r=>setTimeout(r,0));};
const start=()=>{w.updateAePicksAdmin();};
const next=table=>{const i=pending.findIndex(p=>p.table===table);assert.notEqual(i,-1,'Expected a '+table+' request');return pending.splice(i,1)[0];};
const success=(request,data,count)=>request.resolve({data,error:null,count});
const rows=()=>[...area.querySelectorAll('.cam-hist-row')];
const has=(request,...call)=>request.calls.some(item=>JSON.stringify(item)===JSON.stringify(call));
const press=label=>[...area.querySelectorAll('[data-field]')].find(b=>b.textContent===label).click();
const pressed=()=>[...area.querySelectorAll('[aria-pressed="true"]')].map(b=>b.textContent);

// Auth and initial feed loading can request the same history concurrently.
start();start();await tick();const first=next('ae_pick_feed'),second=next('ae_pick_feed');
for(const request of [first,second]){
 assert(has(request,'in','outcome',['won','lost']),'Only wins and losses in Recientes');
 assert(has(request,'eq','moderation_status','approved')&&has(request,'limit',60));
}
success(first,[fixture('same')]);success(second,[fixture('same')]);await tick();
assert.equal(rows().length,1,'Concurrent loads must display each Pick exactly once');
assert.deepEqual(pressed(),['Todos','Recientes']);
assert.equal([...area.querySelectorAll('[data-field]')].some(b=>b.textContent==='Míos'),false,'«Míos» needs a session');
assert.match(area.textContent,/Gana Barcelona/);assert.match(area.textContent,/\+240/);assert.match(area.textContent,/@eduardcarrera00/);
assert.match(rows()[0].querySelector('a').getAttribute('href'),/[?&]pick=same/);
assert.equal(requests.some(r=>r.table==='ae_pick_settlement_checks'),false,'Public history must not request the editor-only verification table');

// One block per day: hits first (highest odds on top), then misses, and an honest tally.
start();await tick();
success(next('ae_pick_feed'),[
 fixture('miss',{outcome:'lost',american_odds:900}),fixture('low',{american_odds:-150}),fixture('high',{american_odds:300}),
 fixture('high',{american_odds:300}),fixture('overdue',{outcome:'pending',event_date:'2026-10-18'}),fixture('void',{outcome:'void'})]);await tick();
assert.deepEqual(rows().map(r=>r.dataset.pickId),['high','low','miss'],'Unique IDs, hits before misses');
assert.equal(area.querySelectorAll('.cam-hist-day').length,1);
assert.match(area.querySelector('.cam-hist-tally').textContent,/2 aciertos.*1 fallo/);
assert.doesNotMatch(area.innerHTML,/En espera de resultado|Anulado/);

// The final score names home and away from the official game, even when the Pick wrote them reversed.
start();await tick();
success(next('ae_pick_feed'),[fixture('score',{legs:[{sport:'NFL',event:'Tampa Bay Buccaneers vs. Detroit Lions',selection:'Ganador del partido: Detroit Lions',source_game_id:'g1'}]})]);await tick();
success(next('cam_nfl_games'),[{id:'g1',home_score:31,away_score:21,home:{name:'Detroit Lions'},away:{name:'Tampa Bay Buccaneers'}}]);await tick();
assert.match(rows()[0].textContent,/Gana Detroit Lions/);assert.match(rows()[0].textContent,/Lions 31–21 Buccaneers/);

// A day cut by the page limit waits for the next request, so its tally is never partial.
start();await tick();
const sixty=[...Array(58)].map((_,i)=>fixture('a'+i)).concat([fixture('b0',{event_date:'2026-10-12'}),fixture('b1',{event_date:'2026-10-12'})]);
success(next('ae_pick_feed'),sixty);await tick();
assert.equal(area.querySelectorAll('.cam-hist-day').length,1);
assert.equal(rows().length,6);area.querySelector('.cam-hist-more').click();assert.equal(rows().length,58);
area.querySelector('.cam-hist-older').click();await tick();
const older=next('ae_pick_feed');assert(has(older,'lt','event_date','2026-10-20'));
success(older,[fixture('b0',{event_date:'2026-10-12'}),fixture('b1',{event_date:'2026-10-12'})]);await tick();
assert.equal(area.querySelectorAll('.cam-hist-day').length,2);assert.equal(area.querySelector('.cam-hist-older'),null);

// Count and filter each ranking in the same query, preserving the selected sport.
press('Fútbol');await tick();
const sport=next('ae_pick_feed');assert(has(sport,'contains','legs','[{"sport":"Fútbol"}]'));success(sport,[fixture('futbol')]);await tick();
assert.deepEqual(pressed(),['Fútbol','Recientes']);
for(const [label,outcome,side,ascending,chance,total] of [
 ['Mejores acertados','won',['gte','american_odds',200],false,'25 %','21 aciertos'],
 ['Fallos menos probables','lost',['lt','decimal_odds',2],true,'80 %','21 fallos']
]){
 press(label);await tick();
 const list=next('ae_pick_feed');
 assert(has(list,...side)&&has(list,'contains','legs','[{"sport":"Fútbol"}]'));
 assert(has(list,'order','decimal_odds',{ascending})&&has(list,'eq','outcome',outcome));
 assert(has(list,'eq','moderation_status','approved')&&has(list,'limit',20));
 assert.equal(list.calls.find(c=>c[0]==='select')[2].count,'exact');
 const matches=Array.from({length:21},(_,i)=>fixture('odds'+i,{outcome,american_odds:ascending?-400:300,decimal_odds:ascending?1.25:4}));
 success(list,matches.slice(0,20),21);await tick();
 assert.deepEqual(pressed(),['Fútbol',label]);assert.equal(area.querySelector('.cam-hist-tally').textContent,total);
 assert.equal(area.querySelector('.cam-hist-chance').textContent,chance);
 assert.equal(rows().length,20);
 area.querySelector('.cam-hist-older').click();await tick();
 const more=next('ae_pick_feed');
 assert(has(more,'limit',40)&&has(more,'eq','outcome',outcome)&&has(more,...side));
 success(more,matches,21);await tick();
 assert.equal(rows().length,21);assert.equal(area.querySelector('.cam-hist-older'),null);
 start();await tick();success(next('ae_pick_feed'),[],0);await tick();
 assert.match(area.textContent,ascending?/no hay fallos/:/no hay aciertos/);
}
press('Recientes');press('Todos');await tick();
success(next('ae_pick_feed'),[fixture('stale')]);success(next('ae_pick_feed'),[fixture('current')]);await tick();
assert.deepEqual(rows().map(r=>r.dataset.pickId),['current'],'Only the last filter paints');

// A late error cannot overwrite the latest empty result.
start();start();await tick();const stale=next('ae_pick_feed'),empty=next('ae_pick_feed');
success(empty,[]);await tick();stale.resolve({data:null,error:{message:'Respuesta antigua'}});await tick();
assert.equal(rows().length,0);assert.match(area.textContent,/Todavía no hay Picks resueltos/);assert.doesNotMatch(area.textContent,/Respuesta antigua/);

// Network errors keep the filters in place, and a retry recovers.
start();await tick();next('ae_pick_feed').reject(new Error('Sin conexión'));await tick();
assert.match(area.textContent,/Sin conexión/);assert.equal(area.getAttribute('aria-busy'),'false');assert.equal(area.querySelectorAll('[data-field]').length,6);
start();await tick();success(next('ae_pick_feed'),[fixture('one'),fixture('two')]);await tick();
assert.equal(rows().length,2);assert.equal(area.getAttribute('aria-busy'),'false');

// The history keeps its own full-width row before the Chef standings.
const history=d.getElementById('cpSettleHistorySection'),community=d.getElementById('communityPicks');
assert.equal(history.parentElement,community);assert.ok(history.nextElementSibling.classList.contains('ae-chefs-dual-standings'));
assert.equal(d.querySelectorAll('#cpSettleHistorySection').length,1);
// @end-history-test
await w.happyDOM.close();
console.log('PASS: history by day, sport, outcome and odds filters, official scores, whole-day pages, concurrent loads and error/retry states.');
