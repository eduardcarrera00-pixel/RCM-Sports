// cam-nfl-sync en playoffs: la ronda siguiente sin equipos no rompe la sincronización y las cuotas de
// nflverse abren los partidos que trae ESPN. Sin red: ESPN, nflverse y la base son de mentira.
import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
const source=stripTypeScriptTypes(fs.readFileSync('supabase/functions/cam-nfl-sync/index.ts','utf8')
 .replace(/import \{ createClient \} from "npm:[^"]+";/,''));
const soon=days=>new Date(Date.now()+days*864e5).toISOString();
const HEAD='game_id,season,game_type,week,gameday,weekday,gametime,away_team,away_score,home_team,home_score,location,result,total,overtime,old_game_id,gsis,nfl_detail_id,pfr,pff,espn,ftn,away_rest,home_rest,away_moneyline,home_moneyline';
const year=new Date().getUTCFullYear();
const row=(type,week,away,home,awayLine,homeLine)=>[`${year}_${week}_${away}_${home}`,year,type,week,soon(4).slice(0,10),'Saturday','16:30',away,'',home,'','Home','','','','','','','','','1','','6','7',awayLine,homeLine].join(',');
const event=(id,away,home,days=4)=>({id,date:soon(days),status:{type:{name:'STATUS_SCHEDULED',state:'pre'}},competitions:[{competitors:[
 {homeAway:'home',score:'0',team:{abbreviation:home}},{homeAway:'away',score:'0',team:{abbreviation:away}}]}]});
const TEAMS=['LAR','CAR','WAS','BUF','JAX','SEA','NE'];
function setup({now,boards,rows}){
 const tables={cam_nfl_games:[],nfl_teams:TEAMS.map(id=>({id,name:id})),cam_nfl_audit:[]};let handler;
 const db={rpc:async()=>({data:true,error:null}),from(name){
  let filters=[],patch=null;const hit=()=>tables[name].filter(r=>filters.every(f=>f(r)));
  const q={select(){return q},eq(k,v){filters.push(r=>r[k]===v);return q},is(k,v){filters.push(r=>(r[k]??null)===v);return q},gt(k,v){filters.push(r=>r[k]>v);return q},limit(){return q},
   maybeSingle:async()=>({data:hit()[0]||null,error:null}),update(p){patch=p;return q},insert:async r=>{tables[name].push(r);return {error:null}},
   upsert:async r=>{const old=tables[name].find(x=>x.id===r.id);if(old)Object.assign(old,r);else tables[name].push({opening_mode:'auto',odds_locked_at:null,...r});return {error:null}},
   then(ok,bad){const data=hit();if(patch)for(const r of data)Object.assign(r,patch);return Promise.resolve({data,error:null}).then(ok,bad)}};
  return q;}};
 const context=vm.createContext({createClient:()=>db,Deno:{env:{get:()=>''},serve:h=>{handler=h}},Date,Intl,Map,Set,URL,URLSearchParams,AbortController,Response,setTimeout,clearTimeout,console:{warn(){},error(){}},
  fetch:async url=>{url=String(url);if(url.includes('games.csv'))return {ok:true,text:async()=>[HEAD,...rows].join('\n')};
   const week=Number(/week=(\d+)$/.exec(url)?.[1]||now);
   return {ok:true,json:async()=>({season:{year,type:3},week:{number:week},events:boards[week]||[]})}}});
 vm.runInContext(source,context);
 return {tables,run:async()=>{const r=await handler(new Request('https://x.test/',{method:'POST',headers:{'x-cam-cron':'secreto'},body:'{"action":"sync"}'}));return {status:r.status,body:await r.json()}}};
}
const rows=[row('WC',19,'LA','CAR',-550,410),row('WC',19,'WAS','BUF',130,-155),row('SB',22,'SEA','NE',-238,195)];
{ // Wild Card: la Divisional todavía es «TBD @ TBD».
 const t=setup({now:1,rows,boards:{1:[event('401000001','LAR','CAR'),event('401000002','WSH','BUF')],2:[event('401000009','TBD','TBD',11)]}});
 const r=await t.run();
 assert.equal(r.status,200,JSON.stringify(r.body));assert.deepEqual(t.tables.cam_nfl_games.map(g=>g.week),[19,19]);assert.equal(r.body.odds.frozen,2);
 const game=t.tables.cam_nfl_games.find(g=>g.home_id==='CAR');
 assert.ok(game.picks_open&&game.odds_locked_at&&game.odds_home===410&&game.odds_away===-550&&game.probability_away>.8&&Math.abs(game.probability_home+game.probability_away-1)<1e-9);
 const locked=game.odds_locked_at;await t.run();assert.equal(game.odds_locked_at,locked,'Una cuota congelada no se toca');
}
{ // Semana del Pro Bowl: el Super Bowl ya entra, aunque cada fuente ponga de local a uno.
 const t=setup({now:4,rows,boards:{3:[],5:[event('401000022','NE','SEA',10)]}});
 const r=await t.run();assert.equal(r.status,200,JSON.stringify(r.body));
 const [game]=t.tables.cam_nfl_games;assert.equal(game.week,22);assert.ok(game.home_id==='SEA'&&game.odds_home===-238&&game.odds_away===195&&game.picks_open);
}
{ // Sin cuotas publicadas, el partido espera cerrado.
 const t=setup({now:1,rows:[row('WC',19,'LA','CAR','','')],boards:{1:[event('401000001','LAR','CAR')]}});
 const r=await t.run();assert.equal(r.status,200);assert.ok(!t.tables.cam_nfl_games[0].odds_locked_at&&!t.tables.cam_nfl_games[0].picks_open);
}
console.log('nfl-playoffs-sync: todo OK');
