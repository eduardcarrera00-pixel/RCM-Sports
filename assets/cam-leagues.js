/* CAM SPORTS · Ligas mensuales. Rank/award data is read-only and comes from
 * server snapshots; visiting a profile can never award a sporting achievement. */
(() => {
'use strict';
const LEVELS=['Cobre','Bronce','Plata','Oro','Platino','Diamante','Leyenda CAM'];
const KEYS=['cobre','bronce','plata','oro','platino','diamante','leyenda'];
const COMPETITIONS={picks:'Picks',nfl:'Quiniela NFL',football:'Quiniela Fútbol'},SHORT={picks:'Picks',nfl:'NFL',football:'Fútbol'};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const level=n=>Math.max(0,Math.min(6,Number(n)||0));
const btn=(text,cls,click)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',click);return b;};
const month=value=>{const d=new Date(String(value).slice(0,10)+'T12:00:00Z');return Number.isNaN(d.getTime())?'':new Intl.DateTimeFormat('es',{month:'long',year:'numeric',timeZone:'America/Toronto'}).format(d);};
const points=n=>Number(n||0).toLocaleString('es',{maximumFractionDigits:2});
/* Escudo de rango (11 nov 2026): el escudo va relleno del metal de su rango
   (cobre, bronce, plata, oro, platino, diamante, leyenda), con una cara algo
   más clara a la izquierda para que se lea como metal, y el símbolo encima.
   Los colores salen de --rank-fill / --rank-deep / --rank-ink (cam-leagues.css).
   Con letter (la foto de una persona, desde el 11 nov 2026 a petición de Eduard),
   su inicial va en el centro del escudo en lugar del símbolo del rango. */
function emblem(rank,letter=''){
  const n=level(rank),box=el('span',null,'cam-rank-emblem');box.dataset.rank=KEYS[n];box.setAttribute('aria-hidden','true');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 48 56');
  const shape=document.createElementNS(svg.namespaceURI,'path');shape.setAttribute('d',n>=5?'M24 2 44 12 41 37 24 54 7 37 4 12Z':'M24 2 43 10 41 36 24 54 7 36 5 10Z');shape.setAttribute('class','cam-rank-shield');svg.append(shape);
  const facet=document.createElementNS(svg.namespaceURI,'path');facet.setAttribute('d',n>=5?'M24 3.2 24 52.6 7.9 36.6 5.1 12.6Z':'M24 3.2 24 52.6 7.9 35.6 6.1 10.7Z');facet.setAttribute('class','cam-rank-facet');svg.append(facet);
  if(letter){
    const t=document.createElementNS(svg.namespaceURI,'text');
    t.setAttribute('x','24');t.setAttribute('y','27.5');t.setAttribute('text-anchor','middle');t.setAttribute('dominant-baseline','central');
    t.setAttribute('class','cam-rank-letter');t.textContent=letter;svg.append(t);box.append(svg);return box;
  }
  const mark=document.createElementNS(svg.namespaceURI,'path');
  mark.setAttribute('d',n===6?'m13 30-3-13 9 7 5-12 5 12 9-7-3 13Zm1 7h20':n===5?'m24 12 12 14-12 17-12-17Z':n===4?'m12 20 12-8 12 8-12 22Zm0 0h24':n===3?'m24 12 4 9 10 1-8 7 2 11-8-5-8 5 2-11-8-7 10-1Z':n===2?'m13 30 11-12 11 12m-22 8 11-12 11 12':n===1?'m13 25 11-12 11 12m-22 10 11-12 11 12':'m13 30 11-12 11 12');
  mark.setAttribute('class','cam-rank-symbol');svg.append(mark);box.append(svg);return box;
}
// short: en «Meses anteriores» la liga y el mes ya están escritos al lado.
function award(item,provisional=false,short=false){
  const position=Number(item.position)||0;
  const b=el('span',null,'cam-top10-badge'+(provisional?' is-provisional':''));
  b.dataset.podium=String(position<=3?position:0);
  b.append(el('span',position<=3?['','1.º','2.º','3.º'][position]:'★','cam-top10-symbol'),
    el('span',provisional?'En zona Top 10':short?(position<=3?'Podio':'Top 10'):(position<=3?'':'Top 10 ')+(SHORT[item.competition]||'')+' · '+month(item.season_month).split(' ')[0]));
  const title=(COMPETITIONS[item.competition]||item.competition)+' · '+month(item.season_month);
  b.title=title+(provisional?' · Provisional':' · Puesto '+position);
  b.setAttribute('aria-label',(provisional?'En zona Top 10 provisional':'Top 10, puesto '+position)+'. '+title);
  return b;
}
function stateText(r){
  const c=r.current;
  if(!c)return r.last_month?'Sin resultados este mes':'Rango provisional · Por clasificar';
  if(!c.available)return 'Temporada en pausa';
  if(!c.eligible)return c.resolved+' / '+c.required+' resultados para clasificar';
  if(c.zone==='ascenso')return 'En zona de ascenso a '+LEVELS[level(c.rank_after)];
  if(c.zone==='descenso')return 'En zona de descenso a '+LEVELS[level(c.rank_after)];
  if(c.zone==='leyenda')return 'Primer mes en la carrera a Leyenda';
  return 'En zona de permanencia';
}

// El rango que se muestra de alguien es el más alto de sus ligas (empate: Picks, NFL, Fútbol).
function topRank(ranks){
  const order=Object.keys(COMPETITIONS);
  return [...(ranks||[])].sort((a,b)=>level(b.rank)-level(a.rank)||order.indexOf(a.competition)-order.indexOf(b.competition))[0]||null;
}
/* ===========================================================================
   Perfil (11 nov 2026). Dos sitios:
   · Pestaña «Perfil» (#camProfileLeagues): solo el escudo y «Rango: Cobre»,
     con el enlace «¿Quieres entender el sistema de rangos?» que abre «Rangos».
   · Pestaña «Rangos» (#camProfileRanks): «Tus ligas» y «Meses anteriores» los
     pinta cam-rangos-perfil.js (23 dic 2026) con cam_league_profile (una
     llamada, caché de 60 s) y cam_league_board; al final, «¿Cómo se sube de
     rango?» con la escalera y las reglas.
   Las reglas son las de supabase/migrations/20261108134701_cam_monthly_leagues.sql
   (cam_league_outcome y refresh_month) y los mínimos de cam_league_competitions.
   =========================================================================== */
// Picks: 5 desde el 22 dic 2026. Quinielas: la mitad de los partidos ya jugados,
// con un tope de 10 desde el 23 dic 2026 (antes, la mitad sin tope).
const MINIMUM={picks:5,quinielas:10};
let profileId=null,profileTab='perfil',profileOwn=false,profileData=null,profileTicket=0;
const cache=new Map(),pending=new Map();
async function profile(user,force=false){
  const hit=cache.get(user);
  if(!force&&hit&&Date.now()-hit.time<60000)return hit.data;
  if(pending.has(user))return pending.get(user);
  const promise=(async()=>{
    const r=await db.rpc('cam_league_profile',{p_user:user});if(r.error)throw r.error;
    if(!r.data||!Array.isArray(r.data.ranks))throw Error('Ligas no disponibles');
    cache.set(user,{time:Date.now(),data:r.data});return r.data;
  })();
  pending.set(user,promise);
  try{return await promise;}finally{pending.delete(user);}
}
function resetProfile(){
  const dialog=$('aeProfileDialog');if(dialog)delete dialog.dataset.leagueRank;
  $('camProfileRank')?.replaceChildren();$('camProfileAwards')?.replaceChildren();
  const panel=$('camProfileLeagues');if(panel){panel.replaceChildren();panel.hidden=true;}
  $('camProfileRanks')?.replaceChildren();
}
// Modalidad que se mira primero en «Rangos»: la del rango más alto; en
// empate, la que ya clasifica este mes o la que lleva más resultados.
function featured(ranks){
  const order=Object.keys(COMPETITIONS);
  return [...(ranks||[])].sort((a,b)=>level(b.rank)-level(a.rank)
    ||Number(Boolean(b.current?.eligible))-Number(Boolean(a.current?.eligible))
    ||(Number(b.current?.resolved)||0)-(Number(a.current?.resolved)||0)
    ||order.indexOf(a.competition)-order.indexOf(b.competition))[0]||null;
}
// Cabecera del perfil: el rango más alto tiñe el perfil; debajo del nombre, su
// escudo y las insignias Top 10 del mes pasado (como hasta ahora).
function paintIdentity(){
  const dialog=$('aeProfileDialog'),top=topRank(profileData?.ranks);
  if(!dialog||!top)return;
  dialog.dataset.leagueRank=KEYS[level(top.rank)];
  paintProfileFaces(level(top.rank));
  $('camProfileRank')?.replaceChildren(emblem(top.rank),el('span',LEVELS[level(top.rank)]+' · '+top.label));
  paintLadder(top);
  const earned=(profileData.awards||[]).filter(a=>a.active);
  $('camProfileAwards')?.replaceChildren(...earned.slice(0,3).map(a=>award(a)));
  document.dispatchEvent(new CustomEvent('cam:profile-awards',{detail:{userId:profileId,list:profileData.awards||[]}}));
}
function openRanksTab(){
  const tab=$('aeProfileTabRanks');if(!tab)return;
  tab.click();
  try{tab.focus({preventScroll:true});}catch{}
  try{$('aeProfileTabs')?.scrollIntoView({block:'nearest'});}catch{}
}
/* ---------- Ficha de jugador (21 dic 2026): el nombre del rango sobre el
   @usuario y los siete rangos en fila. La fila abre «Rangos». ---------- */
function paintLadder(top,loading=false){
  const name=$('camProfileRankName'),row=$('camProfileLadder');
  const lv=top?level(top.rank):0;
  if(name){name.textContent=top?LEVELS[lv]:'\u00a0';name.dataset.rank=top?KEYS[lv]:'';name.hidden=!top&&!loading;}
  if(!row)return;
  // Mientras llega el rango, la fila guarda su sitio (nada se mueve después).
  row.hidden=!top&&!loading;row.disabled=!top;row.replaceChildren();
  if(!top&&!loading)return;
  const text=!top?'Cargando rango…':lv===6?'Rango máximo':'Siguiente rango: '+LEVELS[lv+1];
  const head=el('span',null,'cam-fj-ladder-head');
  const inside=top&&profileTab==='rangos',more=inside?'Cómo subir ›':'Ver rangos ›';
  head.append(el('span',text),el('span',more,'cam-fj-ladder-more'));
  const steps=el('span',null,'cam-fj-ladder-steps');
  LEVELS.forEach((_,i)=>{const e=emblem(i);e.classList.add(!top?'is-locked':i<lv?'is-reached':i===lv?'is-current':'is-locked');steps.append(e);});
  row.append(head,steps);
  row.setAttribute('aria-label',top?'Rango: '+LEVELS[lv]+'. '+text+'. '+more.replace(' ›',''):text);
  if(!row.dataset.bound){row.dataset.bound='1';row.addEventListener('click',()=>profileTab==='rangos'?showHow():openRanksTab());}
}
/* ---------- Pestaña «Rangos» ---------- */
function ladderList(current=null,best=null){
  const list=el('ol',null,'cam-rk-ladder');
  LEVELS.forEach((name,i)=>{
    const state=current===null?'is-reached':i<current?'is-reached':i===current?'is-current':'is-locked';
    const li=el('li',null,'cam-rk-step '+state);li.dataset.rank=KEYS[i];
    if(i===current)li.setAttribute('aria-current','step');
    const copy=el('span',null,'cam-rk-step-copy');copy.append(el('span',name,'cam-rk-step-name'));
    if(i===current)copy.append(el('small',profileOwn?'Tu rango':'Su rango','cam-rk-step-tag'));
    else if(best!==null&&i===best&&best>current)copy.append(el('small','Mejor rango','cam-rk-step-tag is-best'));
    else if(state==='is-locked')copy.append(el('small','Aún no alcanzado','cam-rk-step-hidden'));
    li.append(emblem(i),copy);list.append(li);
  });
  return list;
}
/* «¿Cómo funcionan los rangos?»: textos sacados de cam_league_outcome,
   refresh_month, close_month, el cron cam-monthly-leagues (cada 15 min) y los
   mínimos de cam_league_competitions. */
const HOW=[
  ['¿Qué es un rango provisional?',[
    'Todos empiezan en Cobre. Cada modalidad (Picks, Quiniela NFL y Quiniela Fútbol) tiene su propio rango; en el perfil se muestra el más alto.',
    'El rango es provisional hasta el primer cierre de mes en el que tienes resultados en esa modalidad. Desde ahí queda confirmado y solo cambia en cada cierre.']],
  ['¿Cuántos resultados hacen falta para clasificar?',[
    'Picks: '+MINIMUM.picks+' Picks resueltos en el mes, acertados o fallados. Los anulados no cuentan.',
    'Quinielas: '+MINIMUM.quinielas+' partidos en el mes. Los primeros días, mientras se han jugado menos de '+MINIMUM.quinielas*2+', basta con la mitad.',
    'Solo quien clasifica entra en la lucha por subir. La clasificación del mes se actualiza cada 15 minutos.']],
  ['¿Cómo se sube y se baja?',[
    'Picks: cada Pick vale 1; acertar suma lo que paga el momio (+213 suma 2.13 y −150 suma 0.67) y fallar resta 1. Quinielas: cada acierto suma 2 y fallar vale 0; el partido bonus suma 2 más, acertar una sorpresa 1 más y los extras de la jornada, hasta 5. Anulados y empates NFL: 0.',
    'El mes cierra el día 1 a las 12:00 (hora de Toronto). Entre los clasificados, el 20 % mejor sube un rango y el 20 % de abajo baja uno; el resto se queda igual. Las plazas para subir se redondean hacia arriba y las de bajar, hacia abajo.',
    'En empate a puntos deciden los aciertos, el porcentaje de acierto y quién tuvo antes su primer resultado.',
    'Dos meses seguidos sin clasificar bajan un rango. Los meses con menos de 5 partidos quedan en pausa y no cuentan. Nadie baja de Cobre.',
    'Subiendo así se llega hasta Diamante. Leyenda CAM: desde Diamante, dos meses seguidos en el 5 % mejor. Para conservarla, termina cada mes en el 10 % mejor; si no, vuelves a Diamante. Los admins de CAM Sports no bajan de rango.']],
  ['¿Qué significa «mejor rango»?',[
    'Es el rango más alto que has tenido en algún cierre de mes. No baja nunca, aunque tu rango actual baje. En el perfil se muestra el mejor de las tres modalidades.']],
  ['¿Y las insignias Top 10?',[
    'Los 10 primeros clasificados del mes ganan una insignia con su puesto y el mes. Las insignias quedan en «Meses anteriores».']]
];
function howItWorks(){
  const ranks=profileData.ranks,lv=level(topRank(ranks).rank),best=Math.max(lv,...ranks.map(r=>level(r.best_rank)));
  const box=el('details',null,'cam-rg-how');box.id='camRangosHow';
  const list=el('div',null,'cam-rk-how-list');
  for(const [question,answers] of HOW){
    const d=el('details',null,'cam-rk-how-item');
    d.append(el('summary',question));
    const body=el('div',null,'cam-rk-how-body');
    for(const a of answers)body.append(el('p',a));
    d.append(body);list.append(d);
  }
  box.append(el('summary','¿Cómo funcionan los rangos?'),ladderList(lv,best),list);return box;
}
// «Cómo subir ›», en la fila de escudos: baja a «El camino» o, en un perfil ajeno, a las reglas.
function showHow(){
  const box=document.querySelector('#camProfileRanks .cam-rg-way')||$('camRangosHow');if(!box)return;
  if(box.id==='camRangosHow')box.open=true;
  const calm=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  try{box.scrollIntoView({block:'start',behavior:calm?'auto':'smooth'});box.querySelector('summary,[aria-pressed="true"]')?.focus({preventScroll:true});}catch{}
}
function renderRanks(panel){
  const top=topRank(profileData.ranks);
  if(!top||!window.CamRangos){panel.replaceChildren(el('p','Los rangos no están disponibles ahora.','cam-league-status'));return;}
  const open=Boolean($('camRangosHow')?.open),ranks=profileData.ranks;
  // Quien no ha jugado nada empieza por la quiniela de la NFL, lo más rápido de probar.
  const fresh=ranks.every(r=>!level(r.rank)&&!Number(r.current?.resolved))&&ranks.some(r=>r.competition==='nfl');
  let host=panel.querySelector(':scope > .cam-rg');
  if(!host){host=el('div',null,'cam-rg');panel.replaceChildren(host);}
  host.nextElementSibling?.remove();
  window.CamRangos.render(host,{data:profileData,own:profileOwn,user:profileId,name:ranks.find(r=>r.current?.username)?.current.username||'',
    league:fresh?'nfl':featured(ranks)?.competition||top.competition,emblem,avatar,award,board:getBoard,open:openBoard});
  const how=howItWorks();how.open=open;panel.append(how);
}
function render(){
  if(!profileData)return;
  paintIdentity();
  const simple=$('camProfileLeagues');
  // El rango vive en la cabecera; este hueco solo avisa mientras carga o si falla.
  if(simple){simple.replaceChildren();simple.hidden=true;}
  const full=$('camProfileRanks');
  if(full&&profileTab==='rangos')renderRanks(full);
}
function loadingState(){
  const simple=$('camProfileLeagues');
  if(simple){simple.replaceChildren();simple.hidden=true;}
  $('camProfileRanks')?.replaceChildren(el('p','Cargando rangos…','cam-league-status'));
}
async function onProfile(event){
  const detail=event.detail||{};
  if(!detail.userId){paintLadder(null);profileId=null;profileData=null;++profileTicket;resetProfile();paintProfileFaces('none');return;}
  profileTab=detail.tab||'perfil';profileOwn=Boolean(detail.own);
  if(profileId===detail.userId&&profileData){render();return;}
  // Mientras llega, la pestaña abierta no se repinta con «Cargando» otra vez.
  if(profileId===detail.userId&&pending.has(detail.userId)){loadingState();return;}
  const user=detail.userId,ticket=++profileTicket;paintLadder(null,true);profileId=user;profileData=null;resetProfile();
  // El escudo sale ya si esa persona se vio antes en una lista; si no, neutro hasta que llega.
  const seen=identityCache.get(user);paintProfileFaces(seen?levelOf(seen):null);
  if(!$('camProfileLeagues'))return;
  loadingState();
  try{
    const data=await profile(user);
    if(ticket!==profileTicket||profileId!==user||!$('aeProfileDialog')?.open)return;
    rememberProfile(user,data);
    profileData=data;render();
    if(user===headerUser)paintHeader(data);
  }catch{
    if(ticket!==profileTicket)return;
    paintLadder(null);
    const retry=()=>{profileId=null;onProfile({detail:{...detail,tab:profileTab}});};
    const simple=$('camProfileLeagues');
    if(simple){simple.hidden=profileTab!=='perfil';simple.replaceChildren(el('p','No se pudo cargar el rango.','cam-league-status'),btn('Reintentar','cam-league-link',retry));}
    $('camProfileRanks')?.replaceChildren(el('p','No se pudieron cargar los rangos.','cam-league-status'),btn('Reintentar','cam-league-link',retry));
  }
}

let boardTicket=0;
const boardCache=new Map();
async function getBoard(competition){
  const cached=boardCache.get(competition);
  if(cached&&Date.now()-cached.time<60000)return cached.data;
  const result=await db.rpc('cam_league_board',{p_competition:competition});
  if(result.error)throw result.error;
  const data=result.data||{};
  boardCache.set(competition,{time:Date.now(),data});return data;
}
function orderedEligible(rows){
  return rows.filter(r=>r.eligible).sort((a,b)=>Number(a.position)-Number(b.position));
}
function raceContext(target,me,rows){
  const ranked=orderedEligible(rows),index=ranked.findIndex(r=>r.user_id===me.user_id);
  if(!me.eligible){
    const missing=Math.max(0,Number(me.required||0)-Number(me.resolved||0));
    target.append(el('p','Faltan '+missing+' resultados para entrar en la lucha por el ascenso.','cam-rival-note'));
    return;
  }
  const ahead=ranked[index-1],behind=ranked[index+1];
  const intro=el('p','Puesto #'+me.position+' · '+points(me.points)+' pts · '+stateText({current:me}),'cam-rival-note');
  target.append(intro);
  const list=el('div',null,'cam-rival-list');
  for(const [r,kind] of [[ahead,'Por alcanzar'],[behind,'Te persigue']]){
    if(!r)continue;
    const delta=Math.max(0,Math.abs(Number(r.points||0)-Number(me.points||0)));
    const b=btn('','cam-rival',()=>window.openAePublicProfile?.(r.user_id));
    b.append(el('small',kind),el('strong','@'+(r.username||'Aficionado')),
      el('span','#'+r.position+' · '+points(r.points)+' pts'),
      el('small',delta?'Diferencia: '+points(delta)+' pts':'Empate a puntos · decide el desempate'));
    list.append(b);
  }
  if(list.children.length)target.append(list);
  else target.append(el('p','Eres el único participante clasificado de momento.','cam-rival-note'));
}
/* ---------- La clasificación entera (22 dic 2026, pedido de Eduard) ----------
   Mismo formato que el top 10 de Chefs (clases cam-cl-*, hoja cam-chefs-liga.css):
   puesto, escudo del rango en esa liga con la inicial, últimos 5, J · A · F · Pts,
   borde verde si sube y rojo en la zona de descenso. La zona de descenso son los
   puestos del 20 % de abajo, como en una liga; al tocar la fila se lee qué le
   pasaría a esa persona (en Cobre, por ejemplo, no se puede bajar más). */
const formCache=new Map();
// Últimos 5 resultados de cada uno (cam_league_form). Es un extra: si no llega,
// la tabla sale igual, sin los puntitos.
async function getForm(competition){
  const cached=formCache.get(competition);
  if(cached&&Date.now()-cached.time<60000)return cached.data;
  try{
    const result=await db.rpc('cam_league_form',{p_competition:competition});
    if(result.error||!result.data||Array.isArray(result.data))return {};
    formCache.set(competition,{time:Date.now(),data:result.data});return result.data;
  }catch{return {};}
}
function boardZone(row){
  if(row.zone==='ascenso')return 'ascenso';
  if(row.zone==='descenso'||row.zone==='inactividad')return 'descenso';
  const total=Number(row.participants)||0;
  return row.eligible&&Number(row.position)>total-Math.floor(total*.2)?'descenso':'';
}
// Picks, con signo y un decimal (como en Chefs); las quinielas, puntos enteros.
function boardPoints(competition,value){
  if(competition!=='picks')return points(value);
  const n=Number(value)||0,shown=(Math.round(Math.abs(n)*10+1e-6)/10).toFixed(1);
  return (shown==='0.0'?'':n>0?'+':'−')+shown;
}
function boardTone(competition,value){
  if(competition!=='picks'||Math.abs(Number(value)||0)<.05)return 'even';
  return Number(value)>0?'up':'down';
}
// El nombre solo puede partirse tras un guion bajo, como en Chefs.
function boardName(name){
  const n=el('span',null,'cam-cl-name');
  // Cuerpo según la palabra más larga (cam-chefs-liga.css).
  const long=Math.max(...String(name||'Aficionado').split('_').map(part=>part.length));
  n.style.setProperty('--cl-long',long);n.classList.toggle('is-long',long>13);
  String(name||'Aficionado').split('_').forEach((part,i)=>{
    if(i)n.append(el('span','_','cam-cl-us'),document.createElement('wbr'));
    if(part)n.append(el('span',part,'cam-cl-word'));
  });
  return n;
}
function boardChevron(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','cam-pk-chevron');
  const path=document.createElementNS(svg.namespaceURI,'path');
  for(const [k,v] of Object.entries({d:'m6 9 6 6 6-6',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(k,v);
  svg.append(path);return svg;
}
function boardOutcome(row,closed){
  const before=level(row.rank_before),after=level(row.rank_after),now=closed?'Al cierre del mes, ':'Si el mes cerrara hoy, ';
  if(!row.eligible){
    const left=Math.max(0,Number(row.required||0)-Number(row.resolved||0));
    return (closed?'No llegó al mínimo de resultados.':(left===1?'Le falta 1 resultado':'Le faltan '+left+' resultados')+' para clasificar.')
      +(after<before?' '+now+(closed?'baja a ':'bajaría a ')+LEVELS[after]+' (dos meses seguidos sin clasificar).':'');
  }
  if(after>before)return now+(closed?'sube a ':'subiría a ')+LEVELS[after]+'.';
  if(after<before)return now+(closed?'baja a ':'bajaría a ')+LEVELS[after]+'.';
  if(row.zone==='leyenda')return 'Va en el 5 % mejor: si repite el mes que viene, llega a Leyenda CAM.';
  if(boardZone(row)==='descenso'&&!before)return 'Está en zona de descenso, pero de Cobre no se puede bajar.';
  return now+(closed?'sigue en ':'seguiría en ')+LEVELS[after]+'.';
}
function boardRow(row,competition,form,closed,dialog){
  const li=el('li',null,'cam-cl-item'),zone=boardZone(row),mine=row.user_id===headerUser;
  if(zone)li.dataset.zone=zone;
  if(mine)li.dataset.mine='true';
  const name=row.username||'Aficionado',rank=level(closed?row.rank_after:row.rank_before);
  const lost=Math.max(0,Number(row.resolved||0)-Number(row.correct||0));
  const more=el('div',null,'cam-cl-more');more.id='camLeagueRow-'+row.user_id;more.hidden=true;
  const b=btn('','cam-cl-row',()=>{more.hidden=!more.hidden;b.setAttribute('aria-expanded',String(!more.hidden));});
  b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',more.id);
  const crest=el('span',null,'cam-cl-crest');crest.append(emblem(rank,firstLetter(name)));
  const who=el('span',null,'cam-cl-who'),under=el('span',null,'cam-cl-under');
  const recent=Array.isArray(form)?form.slice(-5):[];
  if(!row.eligible)under.append(el('span',row.resolved+' de '+row.required+(competition==='picks'?' Picks':' partidos'),'cam-cl-need'));
  else if(recent.length){const dots=el('span',null,'cam-cl-form');for(const x of recent)dots.append(el('i',null,x==='won'?'is-won':'is-lost'));under.append(dots);}
  under.append(boardChevron());who.append(boardName(name),under);
  b.append(el('span',row.eligible?row.position:'–','cam-cl-pos'),crest,who,
    el('span',row.resolved,'cam-cl-n'),el('span',row.correct,'cam-cl-n'),el('span',lost,'cam-cl-n'),
    el('span',boardPoints(competition,row.points),'cam-cl-pts is-'+boardTone(competition,row.points)));
  for(const child of b.children)child.setAttribute('aria-hidden','true');
  b.setAttribute('aria-label',(row.eligible?'Puesto '+row.position:'Sin clasificar')+': '+name+(mine?' (tú)':'')+'. '+row.resolved+' jugados, '+row.correct+' aciertos, '+lost+' fallos, '+boardPoints(competition,row.points)+' puntos'
    +(zone==='ascenso'?', sube de rango':zone==='descenso'?', en zona de descenso':'')+(row.eligible&&recent.length?'. Últimos: '+recent.map(x=>x==='won'?'acierto':'fallo').join(', '):''));
  const copy=el('p',null,'cam-cl-rank');copy.append(el('strong',LEVELS[rank]),' · '+boardOutcome(row,closed));
  const open=btn('Ver perfil','cam-cl-profile',()=>{dialog.close();window.openAePublicProfile?.(row.user_id);});
  open.setAttribute('aria-label','Ver perfil de '+name);
  const arrow=el('span','›');arrow.setAttribute('aria-hidden','true');open.append(arrow);
  more.append(copy,open);li.append(b,more);return li;
}
function boardTable(rows,competition,forms,closed,dialog){
  const box=el('section',null,'cam-cl-board');box.setAttribute('aria-label','Clasificación de '+COMPETITIONS[competition]);
  // Las quinielas llegan a dos y tres cifras de partidos al mes: columnas más anchas.
  if(competition!=='picks'){
    box.dataset.digits=rows.some(r=>Number(r.resolved)>99)?'3':'2';
    box.dataset.fails=rows.some(r=>Number(r.resolved)-Number(r.correct)>99)?'3':'2';
  }
  const cols=el('div',null,'cam-cl-cols');cols.setAttribute('aria-hidden','true');
  cols.append(el('span'),el('span',competition==='picks'?'Chef':'Usuario'));
  for(const [short,long] of [['J','Jugados'],['A','Aciertos'],['F','Fallos']]){const n=el('abbr',short);n.title=long;cols.append(n);}
  cols.append(el('span','Pts'));box.append(cols);
  const put=group=>{const list=el('ol',null,'cam-cl-list');list.append(...group.map(r=>boardRow(r,competition,forms[r.user_id],closed,dialog)));box.append(list);};
  const ranked=rows.filter(r=>r.eligible),waiting=rows.filter(r=>!r.eligible);
  if(ranked.length)put(ranked);
  if(waiting.length){box.append(el('h3','Por clasificar','cam-cl-group'));put(waiting);}
  const legend=el('p',null,'cam-cl-legend');
  const key=(cls,text)=>{const n=el('span');n.append(el('i',null,cls),text);legend.append(n);};
  key('is-up','Sube de rango');key('is-down','Zona de descenso');
  if(ranked.some(r=>forms[r.user_id]?.length))key('is-dot',competition==='picks'?'Últimos 5 Picks':'Últimos 5 partidos');
  box.append(legend);return box;
}
// Reglas dentro de la clasificación mensual: las mismas de la pestaña «Rangos».
function rulesDetails(){
  const d=el('details',null,'cam-league-rules');d.append(el('summary','¿Cómo funcionan los rangos?'));
  const body=el('div');
  for(const [question,answers] of HOW){body.append(el('h4',question,'cam-league-rules-q'));for(const a of answers)body.append(el('p',a));}
  body.append(ladderList());d.append(body);return d;
}
async function openBoard(competition='picks'){
  if(!COMPETITIONS[competition])competition='picks';
  const dialog=$('camLeagueDialog');if(!dialog)return;
  if(!dialog.open)dialog.showModal();
  $('camLeagueTitle').textContent='Liga CAM · '+COMPETITIONS[competition];
  const tabs=$('camLeagueTabs');tabs.replaceChildren();
  for(const [key,label] of Object.entries(COMPETITIONS)){
    const b=btn(label,'cam-league-tab',()=>openBoard(key));b.setAttribute('aria-pressed',String(key===competition));tabs.append(b);
  }
  const target=$('camLeagueBoard');target.replaceChildren(el('p','Cargando clasificación…','cam-league-status'));
  const ticket=++boardTicket;
  try{
    const [data,forms]=await Promise.all([getBoard(competition),getForm(competition)]);
    if(ticket!==boardTicket||!dialog.open)return;
    const rows=(Array.isArray(data.rows)?[...data.rows]:[]).sort((a,b)=>
      Number(b.eligible)-Number(a.eligible)||(a.eligible?a.position-b.position:Number(b.points)-Number(a.points)||b.correct-a.correct||b.resolved-a.resolved));
    target.replaceChildren(el('p',month(data.month)+' · '+(data.closed?'Clasificación definitiva':'Clasificación provisional'),'cam-league-status'));
    const eligible=rows.filter(x=>x.eligible);
    if(!eligible.length)target.append(el('p','Todavía no hay participantes que cumplan el mínimo de esta liga.','cam-league-status'));
    // Primero la tabla entera; «Tu carrera» va debajo (la fila propia ya sale marcada).
    if(rows.length)target.append(boardTable(rows,competition,forms,Boolean(data.closed),dialog));
    const myRow=headerUser&&rows.find(x=>x.user_id===headerUser);
    if(myRow){
      const race=el('section',null,'cam-league-my-race');
      race.append(el('h3','Tu carrera este mes'));
      raceContext(race,myRow,rows);target.append(race);
    }
    target.append(rulesDetails());
  }catch{
    if(ticket!==boardTicket)return;
    target.replaceChildren(el('p','No se pudo cargar la clasificación.','cam-league-status'),btn('Reintentar','cam-league-link',()=>openBoard(competition)));
  }
}

/* ===========================================================================
   El escudo como foto (11 nov 2026). Donde antes salía la inicial de alguien
   (perfil, Takes, conversación, Picks, quinielas, grupos) sale el escudo de su
   rango, con el dibujo y el color de ese rango. Es el mismo rango que su
   perfil llama «Rango actual»: el más alto de sus ligas; quien aún no ha
   pasado ningún cierre mensual es Cobre. Mientras llega el dato se ve un
   escudo neutro del mismo tamaño (nada se mueve) y, si no hay cuenta detrás,
   se queda neutro. Los rangos se piden en tandas de hasta 50 personas con
   cam_league_identities (la llamada que ya usaban las insignias), solo para
   los escudos que están a la vista y una sola vez por persona.
   Uso: CamLeagues.avatar(nodo, idDeUsuario). Si este archivo llega después
   que la lista, basta con dejar data-rank-face="<id>" en el nodo: init() lo
   convierte al cargar.
   =========================================================================== */
const identityCache=new Map(),asking=new Set();let decorateTimer=0;
// Rango de alguien: el más alto de sus ligas (filas de cam_league_identities
// con rank_level, o de cam_league_profile con rank). Sin filas, Cobre.
const levelOf=data=>(data?.ranks||[]).reduce((top,r)=>Math.max(top,level(r.rank_level??r.rank)),0);
const watcher=typeof IntersectionObserver==='function'
  ?new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))scheduleDecorate();},{rootMargin:'240px 0px'}):null;
const watched=new Set();
const watch=node=>{if(watcher){watcher.observe(node);watched.add(node);}else scheduleDecorate();};
const unwatch=node=>{if(watched.delete(node))watcher.unobserve(node);};
// Inicial de la foto: la que la lista ya había escrito en el nodo (o la que pone
// el perfil en data-rank-letter). Se guarda para repintar al llegar el rango.
const firstLetter=text=>(String(text||'').match(/[\p{L}\p{N}]/u)?.[0]||'').toLocaleUpperCase('es');
function paintAvatar(node,lv,named=false){
  if(!node)return node;
  if(node.dataset.rankLetter===undefined&&!node.classList.contains('cam-rank-avatar'))node.dataset.rankLetter=firstLetter(node.textContent);
  node.classList.add('cam-rank-avatar');
  const known=lv!=null&&lv!=='none',pic=emblem(known?lv:0,node.dataset.rankLetter||'');
  if(!known)pic.dataset.rank='pending';
  node.dataset.rank=known?KEYS[level(lv)]:(lv==='none'?'none':'pending');
  const kids=[pic];
  if(named)kids.push(el('span',known?LEVELS[level(lv)]:'\u00a0','cam-rank-avatar-name'));
  if(node.dataset.showCompetition==='true'){
    const data=identityCache.get(node.dataset.rankFace);
    const best=topRank((data?.ranks||[]).map(r=>({competition:r.competition,rank:r.rank_level??r.rank})));
    const label=COMPETITIONS[best?.competition];
    const caption=known?[LEVELS[level(lv)],label].filter(Boolean).join(' · '):'';
    kids.push(el('span',caption,'cam-ag-metal'));
  }
  node.replaceChildren(...kids);
  if(known)node.title='Rango '+LEVELS[level(lv)];else node.removeAttribute('title');
  return node;
}
function avatar(node,user){
  if(!node)return node;
  const id=UUID.test(String(user||''))?String(user):'';
  node.dataset.rankFace=id;
  if(!id){unwatch(node);return paintAvatar(node,'none');}
  const hit=identityCache.get(id);
  paintAvatar(node,hit?levelOf(hit):null);
  if(hit)unwatch(node);else watch(node);
  return node;
}
function markAuthor(node,user,competition='picks'){
  if(!node||!UUID.test(user||''))return;
  node.dataset.leagueUser=user;node.dataset.leagueCompetition=competition;
  scheduleDecorate();
}
function scheduleDecorate(){clearTimeout(decorateTimer);decorateTimer=setTimeout(decorate,80);}
async function decorate(){
  for(const n of watched)if(!n.isConnected)unwatch(n);
  const shown=n=>n.isConnected&&n.getClientRects().length>0;
  const marks=()=>[...document.querySelectorAll('[data-league-user]')].filter(n=>!n.dataset.leagueDone&&shown(n));
  const faces=()=>[...document.querySelectorAll('.cam-rank-avatar[data-rank="pending"]')].filter(n=>n.dataset.rankFace&&shown(n));
  const users=[...new Set([...marks().map(n=>n.dataset.leagueUser),...faces().map(n=>n.dataset.rankFace)])]
    .filter(id=>!identityCache.has(id)&&!asking.has(id));
  for(let i=0;i<users.length;i+=50){
    const batch=users.slice(i,i+50);batch.forEach(id=>asking.add(id));
    try{
      const r=await db.rpc('cam_league_identities',{p_users:batch});
      if(r.error)break;
      for(const id of batch)identityCache.set(id,r.data?.[id]||{ranks:[],awards:[]});
    }catch{break;}
    finally{batch.forEach(id=>asking.delete(id));}
  }
  for(const n of faces()){
    const data=identityCache.get(n.dataset.rankFace);if(!data)continue;
    paintAvatar(n,levelOf(data));unwatch(n);
  }
  for(const n of marks()){
    const data=identityCache.get(n.dataset.leagueUser);if(!data)continue;
    n.dataset.leagueDone='1';
    const comp=n.dataset.leagueCompetition,prize=data.awards.find(a=>a.competition===comp);
    // Con el escudo como foto, el rango ya está a la vista: solo se añade el Top 10.
    const face=n.querySelector('.cam-rank-avatar');
    if(face&&!prize)continue;
    const badge=el('span',null,'cam-author-rank');
    if(!face){const lv=levelOf(data);badge.append(emblem(lv));badge.title='Rango '+LEVELS[lv];badge.setAttribute('aria-label',badge.title);}
    if(prize)badge.append(award(prize));
    n.append(badge);
  }
}
/* Perfil: el escudo grande con el nombre del rango debajo (y lo mismo en
   «Editar perfil»). Se lee como «Rango: Oro». */
function paintProfileFaces(lv){
  for(const id of ['camProfileAvatar','camProfileEditAvatar']){
    const n=$(id);if(!n)continue;
    if(n.dataset.rankLetter===undefined)n.dataset.rankLetter='';
    paintAvatar(n,lv,true);
    n.classList.add('is-profile');
    n.removeAttribute('aria-hidden');n.setAttribute('role','img');
    n.setAttribute('aria-label',lv==null||lv==='none'?'Rango':'Rango: '+LEVELS[level(lv)]);
  }
}
// El perfil cambia la inicial cuando cambia el nombre (ae-profile.js).
function setLetter(node,name){
  if(!node)return;
  const letter=firstLetter(name);node.dataset.rankLetter=letter;
  const pic=node.querySelector(':scope > .cam-rank-emblem');if(!pic)return;
  const waiting=pic.dataset.rank==='pending',next=emblem(waiting?0:KEYS.indexOf(pic.dataset.rank),letter);
  if(waiting)next.dataset.rank='pending';
  pic.replaceWith(next);
}
const rememberProfile=(user,data)=>{
  if(!UUID.test(user||'')||!Array.isArray(data?.ranks))return;
  identityCache.set(user,{ranks:data.ranks.map(r=>({competition:r.competition,rank_level:level(r.rank)})),awards:(data.awards||[]).filter(a=>a.active)});
};
function mountEntry(host,comp){
  if(!host)return;
  // Chefs y quinielas (22 dic 2026): el enlace va en su sitio, junto al periodo.
  const slot=document.querySelector('[data-cam-league-slot="'+comp+'"]');
  if(slot){if(!slot.firstChild)slot.append(btn('Liga CAM ›','cam-league-entry',()=>openBoard(comp)));return;}
  if(host.querySelector(':scope > .cam-league-entry'))return;
  const link=btn('Liga CAM ›','cam-league-entry',()=>openBoard(comp));
  if(host.tagName==='OL'){if(!host.previousElementSibling?.classList.contains('cam-league-entry'))host.before(link);}else host.prepend(link);
}
/* Cabecera (9 nov 2026): solo el icono del rango actual, sin texto; el dibujo
   y el color dicen el rango y el nombre va en aria-label. Sin sesión no se
   muestra. Una llamada al iniciar sesión (la misma caché de 60 s que el perfil)
   y como mucho otra cada 10 min al volver a la pestaña. */
let headerUser=null,headerTicket=0,headerAt=0;
function paintHeader(data){
  const b=$('camHeaderRank');if(!b)return;
  const icon=b.querySelector('.cam-control-icon');
  const r=data&&topRank(data.ranks);
  if(!r){b.hidden=true;delete b.dataset.rank;icon?.replaceChildren();b.setAttribute('aria-label','Tu rango');b.title='Tu rango';return;}
  const name=LEVELS[level(r.rank)];
  b.dataset.rank=KEYS[level(r.rank)];
  icon?.replaceChildren(emblem(r.rank));
  b.setAttribute('aria-label','Tu rango: '+name);
  b.title='Rango '+name+' · '+r.label;
  b.hidden=false;
}
async function syncHeader(force=false){
  if(!$('camHeaderRank')||typeof db==='undefined'||!db)return;
  const ticket=++headerTicket;
  let id=null;
  try{const {data}=await db.auth.getUser();id=data?.user&&!data.user.is_anonymous?data.user.id:null;}catch{return;}
  if(ticket!==headerTicket)return;
  if(!id){headerUser=null;headerAt=0;paintHeader(null);return;}
  if(id!==headerUser){headerUser=id;headerAt=0;paintHeader(null);force=true;}
  if(!force&&Date.now()-headerAt<6e5)return;
  try{
    const data=await profile(id,force&&headerAt>0);
    if(ticket!==headerTicket||headerUser!==id)return;
    rememberProfile(id,data);
    headerAt=Date.now();paintHeader(data);
  }catch{/* Sin ligas: la cabecera sigue sin rango. */}
}
function bindHeader(){
  const b=$('camHeaderRank');if(!b)return;
  // Desde el icono del rango de la cabecera: el perfil abre en «Rangos».
  b.addEventListener('click',()=>window.openAeProfile?.('rangos'));
  if(typeof db!=='undefined'&&typeof db?.auth?.onAuthStateChange==='function')db.auth.onAuthStateChange(()=>setTimeout(()=>void syncHeader(),40));
  window.addEventListener('cam:admin-state-change',()=>void syncHeader());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void syncHeader();});
  void syncHeader();
}

function init(){
  bindHeader();
  const names=document.querySelector('#aeProfileDialog .cam-profile-names');
  if(names&&!$('camProfileRank')){const rank=el('div',null,'cam-profile-rank');rank.id='camProfileRank';const awards=el('div',null,'cam-profile-awards');awards.id='camProfileAwards';names.append(rank,awards);}
  const overview=$('camProfileOverview');
  // Pestaña «Perfil»: el rango sencillo va encima de «Primeros pasos».
  if(overview&&!$('camProfileLeagues')){const panel=el('section',null,'cam-profile-leagues');panel.id='camProfileLeagues';panel.hidden=true;panel.setAttribute('aria-label','Rango');overview.before(panel);}
  // Pestaña «Rangos» (está en index.html; por si una página antigua no la trae).
  if(overview&&!$('camProfileRanks')){const ranks=el('section',null,'cam-profile-ranks');ranks.id='camProfileRanks';ranks.hidden=true;ranks.setAttribute('role','tabpanel');ranks.setAttribute('aria-label','Rangos');($('camProfileParties')||overview).before(ranks);}
  const dialog=el('dialog',null,'cam-league-dialog');dialog.id='camLeagueDialog';dialog.setAttribute('aria-labelledby','camLeagueTitle');
  const header=el('header');const title=el('h2','Ligas CAM');title.id='camLeagueTitle';
  const close=btn('×','cam-league-close',()=>dialog.close());close.setAttribute('aria-label','Cerrar clasificación');header.append(title,close);
  const tabs=el('nav');tabs.id='camLeagueTabs';tabs.setAttribute('aria-label','Ligas');
  const board=el('div');board.id='camLeagueBoard';board.setAttribute('aria-live','polite');dialog.append(header,tabs,board);document.body.append(dialog);
  dialog.addEventListener('close',()=>++boardTicket);
  // Existing sport layouts keep their content and controls.
  for(const [id,comp] of [['cpLeaderboard','picks'],['camNflQuinielaStandings','nfl'],['camFootballQuinielaStandings','football']]){
    const host=$(id);if(!host)continue;
    mountEntry(host,comp);
  }
  document.addEventListener('cam:profile-view',onProfile);
  document.addEventListener('ae:picks-updated',()=>{cache.clear();identityCache.clear();boardCache.clear();formCache.clear();});
  // Fotos que se pintaron antes de que llegara este archivo (con su inicial): pasan a escudo.
  for(const n of document.querySelectorAll('[data-rank-face]:not(.cam-rank-avatar)'))avatar(n,n.dataset.rankFace);
  if(!$('camProfileAvatar')?.classList.contains('cam-rank-avatar'))paintProfileFaces('none');
}
window.CamLeagues=Object.freeze({markAuthor,mountEntry,open:openBoard,emblem,avatar,setLetter,award,levels:LEVELS,stateText,topRank,syncHeader});
// This script follows the profile markup. Bind before the profile's own
// DOMContentLoaded listener: an already-resolved session can emit its view event
// in a microtask between DOMContentLoaded listeners on a direct profile URL.
if($('aeProfileDialog'))init();else document.addEventListener('DOMContentLoaded',init,{once:true});
})();
