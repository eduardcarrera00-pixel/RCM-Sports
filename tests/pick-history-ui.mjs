/* Picks › Historial (23 dic 2026): una línea por jornada que se abre, acertaron y fallaron
   por separado, la selección que rompió una combinada, filtros por deporte y momio, marcador
   oficial y respuestas concurrentes. Datos aislados, sin red. */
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
 for(const name of ['select','eq','in','or','order','limit','contains','lt','lte','gte','is'])q[name]=(...args)=>{request.calls.push([name,...args]);return q;};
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

const days=()=>[...area.querySelectorAll('.cam-hist-day')];
const isIndex=request=>request.calls[0][1]==='id,event_date,outcome';
// Una visita: primero la lista ligera de fechas y resultados, luego los Picks de la jornada abierta.
const load=async list=>{const index=next('ae_pick_feed');assert(isIndex(index));success(index,list);await tick();const day=next('ae_pick_feed');assert(!isIndex(day));success(day,list.filter(p=>has(day,'eq','event_date',p.event_date)));await tick();return day;};

// Auth and initial feed loading can request the same history concurrently.
start();start();await tick();const first=next('ae_pick_feed'),second=next('ae_pick_feed');
for(const request of [first,second]){
 assert(isIndex(request)&&has(request,'in','outcome',['won','lost']),'Only wins and losses, with the light columns');
 assert(has(request,'eq','moderation_status','approved')&&has(request,'limit',1000));
}
success(first,[fixture('same')]);success(second,[fixture('same')]);await tick();
success(next('ae_pick_feed'),[fixture('same')]);await tick();
assert.equal(pending.length,0,'A superseded load does not ask for its Picks');
assert.equal(rows().length,1,'Concurrent loads must display each Pick exactly once');
assert.deepEqual(pressed(),['Todos','Por día']);
assert.equal([...area.querySelectorAll('[data-field]')].some(b=>b.textContent==='Míos'),false,'«Míos» needs a session');
assert.match(area.textContent,/Gana Barcelona/);assert.match(area.textContent,/\+240/);assert.match(area.textContent,/@eduardcarrera00/);
assert.match(rows()[0].querySelector('a').getAttribute('href'),/[?&]pick=same/);
assert.equal(requests.some(r=>r.table==='ae_pick_settlement_checks'),false,'Public history must not request the editor-only verification table');

// Hits and misses apart, highest odds on top, and an honest count.
start();await tick();
await load([
 fixture('miss',{outcome:'lost',american_odds:900}),fixture('low',{american_odds:-150}),fixture('high',{american_odds:300}),
 fixture('high',{american_odds:300}),fixture('overdue',{outcome:'pending'}),fixture('void',{outcome:'void'})]);
assert.deepEqual(rows().map(r=>r.dataset.pickId),['high','low','miss'],'Unique IDs, hits before misses');
assert.deepEqual([...area.querySelectorAll('.cam-hist-group h5')].map(n=>n.textContent),['Acertaron2','Fallaron1']);
assert.equal(area.querySelector('.cam-hist-tally').textContent,'Acertaron 2 de 3');
assert.doesNotMatch(area.innerHTML,/En espera de resultado|Anulado/);

// A day without hits says so.
start();await tick();await load([fixture('only',{outcome:'lost'})]);
assert.match(area.textContent,/Acertaron 0 de 1/);assert.match(area.textContent,/Ese día no acertó nadie\./);

// The final score names home and away from the official game, even when the Pick wrote them reversed,
// and a failed parlay shows which selection broke it (winner, spread and total).
const legs=[['Ganador del partido: Detroit Lions','moneyline','won'],['Tampa Bay Buccaneers +7.5','spread','lost'],['Más de 51.5 puntos totales del partido','total','won'],['Mercado raro','','none']];
const combo=fixture('score',{outcome:'lost',legs:legs.map(([selection,market])=>({sport:'NFL',event:'Tampa Bay Buccaneers vs. Detroit Lions',selection,market,source_game_id:'g1'}))});
start();await tick();success(next('ae_pick_feed'),[combo]);await tick();success(next('ae_pick_feed'),[combo]);await tick();
success(next('cam_nfl_games'),[{id:'g1',home_score:31,away_score:21,home:{name:'Detroit Lions'},away:{name:'Tampa Bay Buccaneers'}}]);await tick();
assert.match(rows()[0].textContent,/Gana Detroit Lions/);assert.match(rows()[0].textContent,/Lions 31–21 Buccaneers/);assert.match(rows()[0].textContent,/combinada de 4/);
assert.equal(rows()[0].querySelector('.is-winner').textContent,'Lions');
assert.deepEqual([...rows()[0].querySelectorAll('.cam-hist-mark')].map(n=>n.dataset.outcome),legs.map(l=>l[2]));

// Older days stay closed until someone opens them; only then are their Picks requested.
start();await tick();
const many=[...Array(10)].map((_,i)=>fixture('d'+i,{event_date:'2026-10-'+(20-i)})).concat([...Array(5)].map((_,i)=>fixture('extra'+i,{event_date:'2026-10-20'})));
await load(many);
assert.equal(days().length,7);assert.equal(days().filter(n=>n.dataset.open!=null).length,1);
assert.equal(rows().length,3);area.querySelector('.cam-hist-more').click();assert.equal(rows().length,6);
const toggle=i=>days()[i].querySelector('.cam-hist-toggle');
toggle(1).click();await tick();
const opened=next('ae_pick_feed');assert(has(opened,'eq','event_date','2026-10-19'));success(opened,[many[1]]);await tick();
assert.equal(toggle(1).getAttribute('aria-expanded'),'true');assert.equal(d.activeElement,toggle(1),'Focus stays on the day');assert.equal(rows().length,7);
toggle(1).click();toggle(1).click();await tick();assert.equal(pending.length,0,'Reopening a day uses what is already loaded');
area.querySelector('.cam-hist-older').click();await tick();
assert.equal(pending.length,0,'The counts for the older days are already here');
assert.equal(days().length,10);assert.equal(area.querySelector('.cam-hist-older'),null);assert.equal(rows().length,7,'Open days stay open');

// Count and filter each ranking in the same query, preserving the selected sport.
press('Fútbol');await tick();
const sport=await load([fixture('futbol')]);assert(has(sport,'contains','legs','[{"sport":"Fútbol"}]'));
assert.deepEqual(pressed(),['Fútbol','Por día']);
for(const [label,outcome,side,ascending,chance,total] of [
 ['Grandes aciertos','won',['gte','american_odds',200],false,'Tenía 25 % de probabilidad','21 aciertos'],
 ['Grandes fallos','lost',['lt','decimal_odds',2],true,'Tenía 80 % de probabilidad','21 fallos']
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
press('Por día');press('Todos');await tick();
success(next('ae_pick_feed'),[fixture('stale')]);success(next('ae_pick_feed'),[fixture('current')]);await tick();
success(next('ae_pick_feed'),[fixture('current')]);await tick();
assert.deepEqual(rows().map(r=>r.dataset.pickId),['current'],'Only the last filter paints');

// A late error cannot overwrite the latest empty result.
start();start();await tick();const stale=next('ae_pick_feed'),empty=next('ae_pick_feed');
success(empty,[]);await tick();stale.resolve({data:null,error:{message:'Respuesta antigua'}});await tick();
assert.equal(rows().length,0);assert.match(area.textContent,/Todavía no hay Picks resueltos/);assert.doesNotMatch(area.textContent,/Respuesta antigua/);

// Network errors keep the filters in place, and a retry recovers.
start();await tick();next('ae_pick_feed').reject(new Error('Sin conexión'));await tick();
assert.match(area.textContent,/Sin conexión/);assert.equal(area.getAttribute('aria-busy'),'false');assert.equal(area.querySelectorAll('[data-field]').length,6);
start();await tick();await load([fixture('one'),fixture('two')]);
assert.equal(rows().length,2);assert.equal(area.getAttribute('aria-busy'),'false');

// The history keeps its own full-width row before the Chef standings.
const history=d.getElementById('cpSettleHistorySection'),community=d.getElementById('communityPicks');
assert.equal(history.parentElement,community);assert.ok(history.nextElementSibling.classList.contains('ae-chefs-dual-standings'));
assert.equal(d.querySelectorAll('#cpSettleHistorySection').length,1);
// @end-history-test
await w.happyDOM.close();
console.log('PASS: history by day, sport, outcome and odds filters, official scores, whole-day pages, concurrent loads and error/retry states.');
