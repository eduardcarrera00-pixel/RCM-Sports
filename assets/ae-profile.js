/* AE SPORTS · Unified private profile: Perfil · Takes · Picks · Mi grupo.
 * Public author profiles expose public Takes and Picks.
 * 3 nov 2026: el perfil abre en «Perfil» (resumen, cam_profile_overview: una
 * llamada). Takes y Picks se cargan al abrir su pestaña; «Mi grupo» la pinta
 * cam-parties.js. ?perfil=<id>&tab=takes|picks|party abre esa pestaña.
 * 4 nov 2026: cuatro pestañas. «Mis jornadas» (cam-profile-quiniela.js) va al
 * final de «Mi grupo»; la pestaña «quiniela» de antes abre Mi grupo y baja a
 * las jornadas. La cabecera enseña lo que destaca de cada uno y, en un perfil
 * ajeno, «Invitar a mi grupo».
 * 11 nov 2026: cinco pestañas, Perfil · Takes · Picks · Rangos · Mi grupo.
 * «Rangos» la pinta cam-leagues.js (?tab=rangos). En el teléfono la barra se
 * desliza de lado y la pestaña elegida siempre queda a la vista. «Primeros
 * pasos» vuelve a Take, quiniela, Pick y grupo.
 * 21 dic 2026: ficha de jugador (pedido de Eduard, «como un perfil de
 * videojuego»). Pestañas Resumen · Takes · Picks · Rangos · Grupo. Takes y Picks
 * son una sola lista con su resumen arriba y un orden a elegir: ningún Take ni
 * Pick sale repetido y ya no hay listas con su propio desplazamiento.
 * 23 dic 2026: Takes la pinta cam-takes-perfil.js (el estante y un Take a la vez);
 * aquí quedan los datos, votar, cambiar de comunidad y elegir el Unpopular Take.
 * El mismo día, Picks pasa a cam-picks-perfil.js (las comandas y un Pick a la vez).
 * 26 dic 2026 (audit del perfil): cada pestaña empieza por su principio (pinTab), un modo de
 * Resumen abre su tabla en Grupo, un perfil que no existe lo dice (paintMissing) y, sin sesión,
 * al entrar se llega al perfil.
 */
(() => {
'use strict';

const $ = id => document.getElementById(id);
const el = (tag,text,cls) => {
  const n=document.createElement(tag);
  if(text!==undefined&&text!==null)n.textContent=String(text);
  if(cls)n.className=cls;
  return n;
};
function setOverview(text=''){
  const overview=$('aeProfileOverviewText');
  if(!overview)return;
  overview.textContent=text;
  overview.hidden=!text;
}

const labels={
  football:'Fútbol',laliga:'LaLiga',premier:'Premier League',ligamx:'Liga MX',
  champions:'Champions League',nfl:'NFL',colegial:'Fútbol colegial',general:'Deportes'
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let request=0;
let activeAuthor=null;
let privateView=false;
let working=false;
const TABS=['perfil','takes','picks','rangos','party'];
const TAB_IDS={perfil:'aeProfileTabOverview',takes:'aeProfileTabTakes',picks:'aeProfileTabPicks',rangos:'aeProfileTabRanks',party:'aeProfileTabParty'};
// «quiniela» (Mis jornadas) vive dentro de «Mi grupo» desde el 4 nov.
const validTab=tab=>tab==='quiniela'?'party':TABS.includes(tab)?tab:'perfil';
let activeTab='perfil';
let ownTakes=[];
let ownPicks=[];
let publicAuthorLabel='Aficionado';
let profileName='';
let ownUnpopularTakeId=null;
let takesError='',picksError='';
let prestigeRequest=0;
const TAKES_WITHOUT_POINTS=true;
// Cada pestaña carga lo suyo la primera vez que se abre (cuota de Supabase).
let takesLoaded=false,takesLoading=null,picksLoaded=false,picksLoading=null;
// Session data is used only to paint the UI; every private query remains
// authorized by Supabase. Do not revalidate over the network on each tap/focus.
let sessionUser;
let sessionRead=null;
let sessionRevision=0;
let overview=null,overviewError='',overviewStale=false,overviewTimer=0;
// Lo que el resumen y la cabecera piden junto al resumen (una vez por perfil):
// campeones elegidos y perfil de prestigio. La pestaña Takes los reutiliza.
let extras=null;
// «Primeros pasos» del perfil propio: qué le falta probar (Take, quiniela, Pick, grupo).
let steps=null,stepsTicket=0;

/* Perfil de prestigio: aciertos medidos por dificultad (escala 1–20). */
const RISK_TEXT={
  'Conservador':'Suele ir con lo lógico.',
  'Equilibrado':'Mezcla apuestas seguras con alguna sorpresa.',
  'Atrevido':'Se la juega a menudo por sorpresas.',
  'Visionario':'Vive de las predicciones más locas.'
};
function percentText(p){const v=Number(p)*100;if(!Number.isFinite(v))return '';return (v<1?v.toFixed(1).replace('.',','):String(Math.round(v)))+'%';}
function prestigeStat(label,value,detail){
  const box=el('div',null,'ae-profile-prestige-stat');
  box.append(el('span',label),el('strong',value));
  if(detail)box.append(el('small',detail));
  return box;
}
function renderPrestige(summary,legendary,champions=[]){
  const target=$('aeProfilePrestige');
  if(!target)return;
  target.replaceChildren();
  const head=el('div',null,'ae-profile-prestige-head');
  head.append(el('span','PERFIL DE PRESTIGIO'),el('p','Cada acierto vale según lo difícil que era: lo obvio suma poco y las hazañas quedan grabadas.'));
  target.append(head);
  const resolved=numeric(summary?.resolved);
  if(!summary||!resolved){
    target.append(el('p',privateView?'Cuando se puntúen tus primeros Takes por dificultad, aquí verás tu perfil de riesgo y tus medallas.':'Este aficionado todavía no tiene Takes puntuados por dificultad.','ae-profile-empty'));
    target.hidden=activeTab!=='takes';
    return;
  }
  const stats=el('div',null,'ae-profile-prestige-stats');
  const risk=summary.risk_label||'—';
  stats.append(prestigeStat('Riesgo',risk,(summary.risk_score!=null?'Dificultad media '+String(summary.risk_score).replace('.',',')+' / 20. ':'')+(RISK_TEXT[risk]||'')));
  const attempts=numeric(summary.bold_attempts),hits=numeric(summary.bold_hits);
  const rate=summary.bold_rate!=null?String(Math.round(Number(summary.bold_rate)))+'%':'—';
  stats.append(prestigeStat('Hazañas',rate,attempts
    ?hits+' de '+attempts+' apuestas de 10+ pts'+(summary.bold_rate==null?' · se muestra desde 5 intentos':'')
    :'Aún sin apuestas de 10+ pts'));
  stats.append(prestigeStat('Legendarios',String(numeric(summary.legendary_count)),'Aciertos de 15 a 20 pts'));
  target.append(stats);
  if(legendary.length){
    const list=el('ol',null,'ae-profile-medals');
    for(const item of legendary){
      const li=el('li',null,'ae-profile-medal');
      const badge=el('span',null,'ae-profile-medal-badge');badge.setAttribute('aria-hidden','true');
      const copy=el('div',null,'ae-profile-medal-copy');
      copy.append(el('small','Epic Prediction '+(item.season_label||'')),el('strong',item.title||'Take'));
      const meta=[];
      if(item.points!=null)meta.push('+'+item.points+' pts');
      const pct=percentText(item.probability);if(pct)meta.push('probabilidad '+pct);
      if(item.competition)meta.push(item.competition);
      copy.append(el('span',meta.join(' · ')));
      li.append(badge,copy);
      list.append(li);
    }
    target.append(el('h3','Salón de la fama','ae-profile-list-heading'),list);
  }
  target.hidden=activeTab!=='takes';
}
/* Vitrina de campeones: las elecciones de «¿Quién será campeón?» (desde el 18 dic 2026 suman a la quiniela). */
const CHAMPION_LEAGUES={laliga:'LaLiga',premier:'Premier League',ligamx:'Liga MX',champions:'Champions',nfl:'NFL',colegial:'Colegial'};
let nflCrests=null;
function championInitials(label){return /^otro\b/i.test(label)?'Otro':String(label||'').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();}
function championNorm(v){return String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
function championDay(v){try{return new Intl.DateTimeFormat('es',{day:'numeric',month:'short'}).format(new Date(v)).replace('.','');}catch{return '';}}
async function loadNflCrests(){
  if(nflCrests)return nflCrests;
  try{const r=await db.from('nfl_teams').select('name,logo');nflCrests=new Map((r.error?[]:r.data||[]).map(t=>[championNorm(t.name),t.logo]));}
  catch{nflCrests=new Map();}
  return nflCrests;
}
function championCrest(c){
  if(c.competition==='nfl')return nflCrests?.get(championNorm(c.team))||'';
  return window.aeSeasonPredictions?.crest?.(c.competition,c.team)||'';
}
function appendChampionPicks(target,champions){
  if(!Array.isArray(champions)||!champions.length)return;
  const box=el('section',null,'ae-champ-cabinet');
  box.setAttribute('aria-label',privateView?'Mis campeones':'Campeones elegidos');
  const head=el('header',null,'ae-champ-head');
  const won=champions.filter(c=>c.state==='won'),live=champions.filter(c=>c.state==='open'||c.state==='pending');
  const earned=won.reduce((n,c)=>n+numeric(c.awarded_points),0);
  const tally=el('p',null,'ae-champ-tally');
  if(live.length)tally.append(el('span',live.length===1?'1 en juego':live.length+' en juego'));
  if(won.length)tally.append(el('span',(won.length===1?'1 acierto':won.length+' aciertos')+', +'+earned+' pts','is-won'));
  head.append(el('h3',privateView?'Mis campeones':'Campeones elegidos'),tally);
  box.append(head);
  const list=el('ul',null,'ae-champ-shelf');
  const crests=[];
  for(const c of champions){
    const state=c.state||'open';
    const li=el('li',null,'ae-champ is-'+state);
    const medal=el('div',null,'ae-champ-medal');
    medal.append(el('span',championInitials(c.team),'ae-champ-initials'));
    if(state==='won'){const seal=el('span','✓','ae-champ-seal');seal.setAttribute('aria-hidden','true');medal.append(seal);}
    crests.push([medal,c]);
    const league=el('p',(CHAMPION_LEAGUES[c.competition]||c.competition||'')+(c.season?' '+c.season:''),'ae-champ-league');
    const team=el('strong',c.team||'—','ae-champ-team');
    const pts=numeric(state==='won'?c.awarded_points:c.points);
    const score=el('p',null,'ae-champ-score');
    score.append(el('b','+'+pts),el('span',state==='won'?'pts ganados':state==='lost'?'pts en juego':'pts si acierta'));
    const foot=el('p',
      state==='won'?'Campeón confirmado':
      state==='lost'?(c.winner?'Campeón: '+c.winner:'No fue esta vez'):
      state==='pending'?'Esperando al campeón':
      'Se cierra el '+championDay(c.closes_at),'ae-champ-foot');
    li.append(medal,league,team,score,foot);
    li.setAttribute('aria-label',(CHAMPION_LEAGUES[c.competition]||'')+': '+(c.team||'')+'. '+foot.textContent+'.');
    list.append(li);
  }
  box.append(list);
  target.append(box);
  const paint=()=>{for(const [medal,c] of crests){
    if(medal.querySelector('img'))continue;
    const src=championCrest(c);if(!src)continue;
    const img=el('img');img.src=src;img.alt='';img.width=56;img.height=56;img.loading='lazy';img.decoding='async';
    img.addEventListener('load',()=>medal.classList.add('is-loaded'));
    img.addEventListener('error',()=>img.remove());
    medal.append(img);
  }};
  paint();
  if(champions.some(c=>c.competition==='nfl')&&!nflCrests)loadNflCrests().then(paint);
}
async function loadPrestige(userId,reuse=false){
  const target=$('aeProfilePrestige');
  if(!target||!userId)return;
  // 18 dic 2026 (pedido de Eduard): por ahora los Takes no tienen puntos; se compite en
  // las quinielas. El «Perfil de prestigio» y el «Salón de la fama» (puntos por
  // dificultad) dejan de mostrarse. Para volver, quitar estas tres líneas.
  target.replaceChildren();
  target.hidden=true;
  if(TAKES_WITHOUT_POINTS)return;
  const finishEntrance=window.camPageLoader?.begin?.();
  const ticket=++prestigeRequest;
  // Al abrir Takes se reutiliza lo que ya trajo el resumen (prestigio y campeones).
  const cached=reuse&&extras?.author===userId&&extras.prestigeOk&&extras.championsOk?extras:null;
  try{
    const [summary,legendary,champions]=await Promise.all([
      cached?{data:cached.prestige?[cached.prestige]:[]}:db.rpc('ae_take_prestige',{p_user_id:userId}),
      db.rpc('ae_take_legendary',{p_user_id:userId}),
      cached?{data:cached.champions}:Promise.resolve(db.rpc('ae_user_champion_picks',{p_user_id:userId})).catch(()=>({data:[],error:true}))
    ]);
    if(ticket!==prestigeRequest||activeAuthor!==userId)return;
    if(summary.error)throw summary.error;
    if(legendary.error)throw legendary.error;
    const row=Array.isArray(summary.data)?summary.data[0]:summary.data;
    renderPrestige(row||null,legendary.data||[],champions.error?[]:(champions.data||[]));
  }catch(e){
    if(ticket!==prestigeRequest)return;
    target.replaceChildren(el('p','El perfil de prestigio no está disponible ahora mismo.','ae-profile-empty'));
    target.hidden=activeTab!=='takes';
  }finally{finishEntrance?.();}
}

function publicProfileEntry(t,owner){
  const name=String(t.author||(privateView?profileName:publicAuthorLabel)||'Aficionado')
    .replace(/^@+/,'').split(' · ')[0].trim();
  return {...t,author_id:t.author_id||owner,author:name};
}

function openProfileTake(t,owner,reply=false){
  if(t.hidden)return;
  window.aeTakeReplies?.open(publicProfileEntry(t,owner),
    reply?{focusComposer:true}:{});
}

function openSharedProfileTake(owner){
  const params=new URL(location.href).searchParams;
  const id=params.get('take');
  if(params.get('perfil')!==String(owner)||!UUID.test(id||''))return;
  const take=ownTakes.find(t=>!t.hidden&&String(t.id).toLowerCase()===id.toLowerCase());
  if(take){window.CamTakesPerfil?.select(take.id);if(activeTab==='takes')paintTakes();openProfileTake(take,owner);}
  else $('aeProfileStatus').textContent='Este Take no está disponible públicamente.';
}

async function refreshProfileTakes(){
  const dialog=$('aeProfileDialog'),author=activeAuthor,isOwn=privateView,token=request;
  if(!dialog?.open||!author)return;
  markOverviewStale();
  if(!takesLoaded)return;
  try{
    const r=isOwn?await db.rpc('ae_my_free_takes'):await db.rpc('ae_public_take_profile',{p_author_id:author});
    if(r.error)throw r.error;
    if(token!==request||!dialog.open||activeAuthor!==author||privateView!==isOwn)return;
    await window.CamTakesPerfil?.verdicts();
    if(token!==request||activeAuthor!==author)return;
    ownTakes=r.data||[];takesError='';
    if(activeTab==='takes')paintTakes();
    loadPrestige(author);
  }catch(e){
    if(token===request&&dialog?.open)$('aeProfileStatus').textContent='No se pudieron actualizar los Takes. '+(e.message||'');
  }
}

// Devuelve el aviso si no se pudo; lo enseña el propio Take.
async function voteProfileTake(t,owner,value){
  if(working||t.hidden)return '';
  try{
    const viewer=await me();
    if(!viewer&&!window.camSinCuenta?.on){window.openUserAuthModal?.();return '';}
    if(viewer?.id===(t.author_id||owner))return '';
    working=true;
    const r=await db.rpc('ae_vote_free_take',{p_take_id:t.id,p_value:value});
    if(r.error)throw r.error;
    // El voto se ve al momento; la lectura de después lo confirma.
    const was=Number(t.my_vote)||0,now=Number(r.data)||0;
    for(const [v,key] of [[1,'upvotes'],[-1,'downvotes']])t[key]=Math.max(0,numeric(t[key])-(was===v?1:0)+(now===v?1:0));
    t.my_vote=now||null;
    if(activeTab==='takes')paintTakes();
    document.dispatchEvent(new Event('ae:takes-updated'));
    return '';
  }catch(e){
    return e.message||'No se pudo votar.';
  }finally{working=false;}
}
// El Unpopular Take: la opinión que cada uno decide destacar (null lo quita).
async function markUnpopular(t){
  if(working)return '';
  working=true;
  try{
    const r=await db.rpc('ae_set_my_profile_unpopular_take',{p_take_id:t?.id||null});
    if(r.error)throw r.error;
    ownUnpopularTakeId=t?.id||null;
    if(activeTab==='takes')paintTakes();
    return '';
  }catch(e){
    return e?.message||'No se pudo guardar tu elección.';
  }finally{working=false;}
}

async function me(){
  if(typeof db==='undefined'||!db)return null;
  if(sessionUser!==undefined)return sessionUser;
  if(sessionRead)return sessionRead;
  const revision=sessionRevision;
  sessionRead=Promise.resolve().then(()=>typeof db.auth.getSession==='function'
    ?db.auth.getSession():db.auth.getUser()).then(r=>{
      if(r.error)throw r.error;
      if(revision===sessionRevision)sessionUser=r.data?.session?.user||r.data?.user||null;
      return sessionUser;
    }).catch(()=>sessionUser).finally(()=>{sessionRead=null;});
  return sessionRead;
}

function updateButton(){
  const b=$('aeMyTakesButton');
  if(!b)return;
  if(sessionUser===undefined)return;
  const adminActive=typeof currentAdmin!=='undefined'&&Boolean(currentAdmin);
  b.hidden=!sessionUser||adminActive;
  window.camMobileDock?.update?.();
}

function close(){
  closeEdit(false);
  document.dispatchEvent(new CustomEvent('cam:profile-view',{detail:{userId:null}}));
  ++request;
  activeAuthor=null;
  privateView=false;
  activeTab='perfil';
  ownTakes=[];
  ownPicks=[];
  resetLoads();
  publicAuthorLabel='Aficionado';
  ownUnpopularTakeId=null;
  const dialog=$('aeProfileDialog');
  if(dialog?.open)dialog.close();
  if(new URL(location.href).searchParams.has('perfil')){
    const url=new URL(location.href);
    url.searchParams.delete('perfil');
    url.searchParams.delete('take');
    url.searchParams.delete('tab');
    history.replaceState(history.state,'',url);
  }
}

function dateText(value){
  const d=new Date(value);
  return Number.isNaN(d.getTime())?'':d.toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric'});
}

function numeric(value){const n=Number(value);return Number.isFinite(n)?n:0;}

/* La pestaña Takes (cam-takes-perfil.js): el estante y, debajo, el Take que se lee. */
function paintTakes(){
  const target=$('aeProfileTakes'),owner=activeAuthor;
  $('aeProfileCount').textContent=ownTakes.length+' '+(ownTakes.length===1?'Take':'Takes');
  setOverview('');
  if(!target||typeof window.CamTakesPerfil?.render!=='function')return;
  window.CamTakesPerfil.render(target,{
    user:owner,takes:ownTakes,own:privateView,unpopular:privateView?ownUnpopularTakeId:null,error:takesError,
    entry:t=>publicProfileEntry(t,owner),
    act:{
      open:(t,reply)=>openProfileTake(t,owner,reply===true),
      vote:(t,value)=>voteProfileTake(t,owner,value),
      mark:markUnpopular,
      move:t=>window.aeTakeCategoryEdit?.open({id:t.id,sport:t.sport,title:t.title,author_id:owner}),
      compose:()=>{if(typeof window.aeOpenTakeComposer!=='function')return;close();window.aeOpenTakeComposer();},
      retry:()=>{takesLoaded=false;setPrivateTab('takes');}
    }
  });
}

function openPick(id){
  if(typeof window.openAeCommunityPick==='function'){
    window.openAeCommunityPick(id);
    return;
  }
  const u=new URL(location.href);
  u.searchParams.delete('article');
  u.searchParams.delete('comment');
  u.searchParams.set('pick',id);
  history.pushState({},'',u);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

const showPick=id=>{if(typeof window.aeOpenPickDetail==='function')window.aeOpenPickDetail(id);else openPick(id);};

/* La pestaña Picks (cam-picks-perfil.js): las comandas y, debajo, el Pick que se lee. */
function paintPicks(){
  const target=$('aeProfilePicks'),owner=activeAuthor;
  $('aeProfileCount').textContent=ownPicks.length+' '+(ownPicks.length===1?'Pick':'Picks');
  setOverview('');
  if(!target||typeof window.CamPicksPerfil?.render!=='function')return;
  window.CamPicksPerfil.render(target,{
    user:owner,picks:ownPicks,own:privateView,error:picksError,
    act:{
      open:p=>showPick(p.id),
      vote:votePick,
      compose:()=>{if(typeof window.aeOpenPickComposer!=='function')return;close();window.aeOpenPickComposer();},
      table:()=>{setPrivateTab('rangos');$('aeProfileTabs')?.scrollIntoView?.({block:'nearest'});},
      retry:()=>{picksLoaded=false;setPrivateTab('picks');}
    }
  });
}
// Devuelve el aviso si no se pudo; lo enseña el propio Pick.
async function votePick(p,value){
  const piezas=window.camPickPiezas;
  if(working||!piezas?.isActive(p))return '';
  try{
    const viewer=await me();
    // Sin cuenta el voto se queda en el teléfono (cam-sin-cuenta.js), como en los Takes.
    if(!viewer&&!window.camSinCuenta?.on){window.openUserAuthModal?.();return '';}
    if(viewer?.id===p.user_id)return '';
    working=true;
    if(!viewer){if(!window.camSinCuenta.votePick(p,value))return 'No se pudo guardar tu voto en este aparato.';}
    else await piezas.castVote(p,value,viewer);
    // El voto se ve al momento; la lectura de después lo confirma.
    const was=Number(p.my_vote)||0,now=was===value?0:value;
    for(const [v,key] of [[1,'upvotes'],[-1,'downvotes']])p[key]=Math.max(0,numeric(p[key])-(was===v?1:0)+(now===v?1:0));
    p.my_vote=now;
    if(activeTab==='picks')paintPicks();
    return '';
  }catch(e){
    return piezas.message?.(e)||e.message||'No se pudo votar.';
  }finally{working=false;}
}

function setPrivateTab(tab,options={}){
  if(!activeAuthor)return;
  labelTabs();
  const toJornadas=tab==='quiniela'&&privateView,changed=activeTab!==validTab(tab),from=$('aeProfileDialog')?.scrollTop||0;
  activeTab=validTab(tab);
  for(const [value,id] of Object.entries(TAB_IDS)){
    const button=$(id);
    if(!button)continue;
    button.setAttribute('aria-selected',String(activeTab===value));
    button.classList.toggle('is-active',activeTab===value);
    button.tabIndex=activeTab===value?0:-1;
  }
  revealActiveTab();
  const dialog=$('aeProfileDialog');
  if(dialog){dialog.dataset.tab=activeTab;dialog.dataset.own=String(privateView);}

  const isTakes=activeTab==='takes',isPicks=activeTab==='picks';
  $('aeProfileTakes').hidden=!isTakes;
  $('aeProfilePicks').hidden=!isPicks;
  const prestige=$('aeProfilePrestige');
  if(prestige)prestige.hidden=!isTakes||!prestige.childElementCount;
  if($('camProfileOverview'))$('camProfileOverview').hidden=activeTab!=='perfil';
  if($('camProfileQuiniela'))$('camProfileQuiniela').hidden=activeTab!=='party'||!privateView;
  if($('camProfileParties'))$('camProfileParties').hidden=activeTab!=='party';
  // «Rangos» (cam-leagues.js la pinta al recibir la pestaña visible).
  if($('camProfileRanks'))$('camProfileRanks').hidden=activeTab!=='rangos';

  let loading=null;
  if(activeTab==='perfil'){
    if(overviewStale&&overview)loading=loadOverview();
    else renderOverview();
  }else if(isTakes){
    if(takesLoaded)paintTakes();
    else{
      // Mientras llegan, nunca parece un historial vacío.
      $('aeProfileTakes').replaceChildren(el('p',privateView?'Cargando tus Takes…':'Cargando Takes…','cam-rg-empty'));
      loading=loadTakes();
    }
  }else if(isPicks){
    if(picksLoaded)paintPicks();
    else{
      $('aeProfilePicks').replaceChildren(el('p',privateView?'Cargando tus Picks…':'Cargando Picks…','cam-rg-empty'));
      loading=loadPicks();
    }
  }
  if(options.url!==false)syncTabUrl();
  // Mi grupo (cam-parties.js) se pinta al recibir la pestaña visible.
  document.dispatchEvent(new CustomEvent('cam:profile-view',{detail:{userId:activeAuthor,own:privateView,tab:activeTab}}));
  if(changed)pinTab(from);
  // «Ver mis jornadas» desde la quiniela: Mi grupo, ya en las jornadas (otra
  // vez cuando Mi grupo termina de pintarse, porque empuja las jornadas).
  jornadasPending=toJornadas;
  if(toJornadas)requestAnimationFrame(scrollToJornadas);
  return loading;
}
/* Con la página bajada, la pestaña nueva se veía a mitad: ahora empieza justo debajo de la barra.
   Arriba del todo no se mueve nada (from: la altura de antes de cambiar); desde una fila de Resumen, sube siempre.
   is-pinned guarda el alto mientras carga, para que la pantalla no salte. */
function pinTab(from=Infinity){
  const dialog=$('aeProfileDialog'),bar=$('aeProfileTabs');
  if(!dialog?.open||!bar||bar.hidden)return;
  bar.style.setProperty('position','static','important');
  const start=bar.offsetTop;
  bar.style.removeProperty('position');
  if(from<=start)return;
  // is-settling: hasta que la persona toque, el navegador no recoloca la página al llegar el contenido.
  dialog.classList.add('is-pinned','is-settling');
  dialog.scrollTop=start;
}
for(const type of ['pointerdown','touchmove','wheel','keydown'])$('aeProfileDialog')?.addEventListener(type,()=>$('aeProfileDialog').classList.remove('is-settling'),{passive:true,capture:true});
/* Barra de pestañas en el teléfono: si no caben las cinco, se desliza de lado
   (sin recortar ningún texto). La elegida se trae a la vista y los bordes se
   desvanecen solo donde queda algo por ver. */
function tabEdges(){
  const bar=$('aeProfileTabs');
  if(!bar)return;
  const max=bar.scrollWidth-bar.clientWidth;
  bar.classList.toggle('has-more-start',max>1&&bar.scrollLeft>1);
  bar.classList.toggle('has-more-end',max>1&&bar.scrollLeft<max-1);
}
function revealActiveTab(){
  const bar=$('aeProfileTabs'),button=$(TAB_IDS[activeTab]);
  if(!bar||!button||bar.hidden)return;
  if(bar.scrollWidth>bar.clientWidth+1){
    const box=bar.getBoundingClientRect(),r=button.getBoundingClientRect(),pad=28;
    if(r.left<box.left+pad)bar.scrollLeft-=box.left+pad-r.left;
    else if(r.right>box.right-pad)bar.scrollLeft+=r.right-(box.right-pad);
  }
  tabEdges();
}
let jornadasPending=false;
function scrollToJornadas(){
  const n=$('camProfileQuiniela');
  if(!n||n.hidden||activeTab!=='party')return;
  try{n.scrollIntoView({block:'start'});}catch{}
}
document.addEventListener('cam:profile-party-rendered',()=>{
  if(!jornadasPending)return;
  jornadasPending=false;
  requestAnimationFrame(scrollToJornadas);
});
window.camProfileShowJornadas=()=>{if(activeAuthor&&privateView&&$('aeProfileDialog')?.open){setPrivateTab('quiniela');return true;}return false;};

/* La dirección del perfil público dice su pestaña (?perfil=<id>&tab=picks).
   Cambiar de pestaña no suma pasos al botón Atrás. */
function syncTabUrl(){
  let url;
  try{url=new URL(location.href);}catch{return;}
  if(url.searchParams.get('perfil')!==String(activeAuthor))return;
  const wanted=activeTab==='perfil'?null:activeTab;
  if((url.searchParams.get('tab')||null)===wanted)return;
  if(wanted)url.searchParams.set('tab',wanted);else url.searchParams.delete('tab');
  try{history.replaceState(history.state,'',url.href);}catch{}
}
function urlTab(){
  try{
    const params=new URL(location.href).searchParams;
    // Un Take compartido (?take=) se abre sobre su lista de Takes.
    if(UUID.test(params.get('take')||''))return 'takes';
    const tab=params.get('tab');
    return tab==='quiniela'?tab:validTab(tab);
  }catch{return 'perfil';}
}

function resetLoads(){
  takesLoaded=false;takesLoading=null;picksLoaded=false;picksLoading=null;
  overview=null;overviewError='';overviewStale=false;clearTimeout(overviewTimer);
  extras=null;steps=null;stepsTicket++;
  takesError='';picksError='';
}

/* ---------- Resumen («Perfil») ---------- */
function markOverviewStale(){
  if(!overview)return;
  overviewStale=true;
  if(activeTab!=='perfil'||!$('aeProfileDialog')?.open)return;
  clearTimeout(overviewTimer);
  overviewTimer=setTimeout(()=>{if(activeTab==='perfil'&&overviewStale)loadOverview();},800);
}
async function loadOverview(){
  const author=activeAuthor,own=privateView,ticket=request;
  if(!author)return;
  const finishEntrance=window.camPageLoader?.begin?.();
  overviewStale=false;overviewError='';
  if(!overview)renderOverview();
  try{
    // Junto al resumen: campeones elegidos y prestigio (para la cabecera y la
    // tarjeta de Takes). Si fallan, el resumen sale igual.
    const wantExtras=!extras||extras.author!==author;
    const [r,champions,prestige]=await Promise.all([
      db.rpc('cam_profile_overview',{p_user:author}),
      wantExtras?Promise.resolve(db.rpc('ae_user_champion_picks',{p_user_id:author})).catch(()=>({error:true})):null,
      wantExtras?Promise.resolve(db.rpc('ae_take_prestige',{p_user_id:author})).catch(()=>({error:true})):null
    ]);
    if(r.error)throw r.error;
    if(ticket!==request||activeAuthor!==author||privateView!==own)return;
    if(wantExtras){
      const championsOk=Boolean(champions&&!champions.error&&Array.isArray(champions.data));
      const prestigeOk=Boolean(prestige&&!prestige.error);
      extras={author,championsOk,prestigeOk,
        champions:championsOk?champions.data:[],
        prestige:prestigeOk?(Array.isArray(prestige.data)?prestige.data[0]:prestige.data)||null:null};
    }
    if(!r.data&&!own){paintMissing();return;}
    overview=r.data||{username:profileName};
    if(own)loadSteps(author,ticket);
    const name=String(overview.username||'').trim();
    if(name&&(own?name!=='Aficionado':true))setIdentity(name,overview.joined_month?'Miembro desde '+monthText(overview.joined_month+'-15T12:00:00'):undefined);
    if(!own)publicAuthorLabel=name||publicAuthorLabel;
  }catch(e){
    if(ticket!==request)return;
    overviewError='El resumen no está disponible ahora mismo.';
    // Sin resumen el perfil público conserva su nombre.
    if(!own&&!profileName){
      try{
        const card=await db.rpc('cam_public_profile_card',{p_user:author});
        if(ticket===request&&card?.data?.username){publicAuthorLabel=card.data.username;setIdentity(card.data.username,card.data.joined_month?'Miembro desde '+monthText(card.data.joined_month+'-15T12:00:00'):undefined);}
      }catch{}
    }
  }finally{finishEntrance?.();}
  renderHighlights();
  renderOverview();
}

/* Las tres cifras de la ficha (cam-profile-overview.js). Salen solo con datos. */
function renderHighlights(){
  const list=$('camProfileHighlights');
  if(!list)return;
  const items=overview&&typeof window.CamProfileOverview?.figures==='function'?window.CamProfileOverview.figures(overview):[];
  list.replaceChildren(...items.map(item=>{
    const li=el('li',null,'cam-fj-figure'+(item.strong?' is-strong':''));
    li.append(el('strong',item.value),el('span',item.label));
    return li;
  }));
  list.style.setProperty('--cam-figures',String(items.length||1));
  list.hidden=!items.length;
}

/* «Primeros pasos» del perfil propio: Take, quiniela, Pick y grupo (vuelven
   los cuatro el 11 nov 2026 por la tarde). Take y Pick salen del resumen;
   quiniela y grupo se cuentan sin traer filas (solo si el resumen no lo dice
   ya). Con todo hecho se recuerda en este navegador (clave v3: los pasos
   cambiaron otra vez) y no se vuelve a preguntar. */
const STEPS_KEY='cam_profile_steps_done_v3:';
function stepsDone(id){try{return localStorage.getItem(STEPS_KEY+id)==='1';}catch{return false;}}
async function loadSteps(author,ticket){
  const mine=++stepsTicket,done=stepsDone(author);
  const o=overview||{},q=o.quiniela||{};
  // La quiniela solo entra en el resumen con algún partido resuelto. Sin puesto, se cuentan los
  // elegidos para no decir «Sin jugar todavía» a quien ya jugó y espera el resultado.
  const needNfl=!q.nfl?.position,needFootball=!q.football?.position;
  if(done&&!needNfl&&!needFootball){steps={complete:true};return;}
  const next={
    take:Number(o.takes?.count)>0,
    pick:Number(o.picks?.count)>0,
    quiniela:Boolean(q.nfl?.position||q.football?.position),
    party:Array.isArray(q.parties)&&q.parties.length>0
  };
  steps=done?{complete:true}:{...next,checking:!(next.quiniela&&next.party)};
  const count=async(table)=>{
    try{
      const r=await db.from(table).select(table==='cam_party_members'?'party_id':'game_id',{count:'exact',head:true}).eq('user_id',author);
      if(r.error)return null;
      return Number(r.count)||0;
    }catch{return null;}
  };
  const [nfl,football,parties]=await Promise.all([
    needNfl?count('cam_nfl_picks'):0,
    needFootball?count('cam_football_picks'):0,
    done||next.party?0:count('cam_party_members')
  ]);
  if(mine!==stepsTicket||ticket!==request||activeAuthor!==author)return;
  const waiting={nfl:Number(nfl)||0,football:Number(football)||0};
  if(done){steps={complete:true,waiting};renderOverview();return;}
  // Si no se pudo contar, no se insiste con ese paso.
  if(!next.quiniela)next.quiniela=nfl===null||football===null||nfl+football>0;
  if(!next.party)next.party=parties===null||parties>0;
  steps={...next,checking:false,waiting};
  if(next.take&&next.pick&&next.quiniela&&next.party){
    try{localStorage.setItem(STEPS_KEY+author,'1');}catch{}
    steps={complete:true,waiting};
  }
  renderOverview();
}

/* Los meses cerrados en el Top 10 llegan con el rango (cam-leagues.js): un podio cuenta como medalla. */
let awards={author:null,list:[]};
document.addEventListener('cam:profile-awards',event=>{
  const {userId,list}=event.detail||{};
  if(!Array.isArray(list)||awards.author===userId&&awards.list.length===list.length)return;
  awards={author:userId,list};
  if(userId===activeAuthor&&overview)renderOverview();
});
/* El enlace de un perfil que no existe (o ya no): se dice, sin rango, pestañas ni botones. */
function paintMissing(){
  document.dispatchEvent(new CustomEvent('cam:profile-view',{detail:{userId:null}}));
  activeAuthor=null;
  setIdentity('','El enlace está mal o esa cuenta ya no existe.');
  $('aeProfileTitle').textContent='Perfil no encontrado';
  $('aeProfileTabs').hidden=true;
  $('camProfileInvite').hidden=true;
  $('aeProfileDialog').classList.add('is-missing');
  for(const id of ['aeProfileTakes','aeProfilePicks','aeProfilePrestige','camProfileRanks'])if($(id))$(id).hidden=true;
  const box=el('div','','cam-fj-missing'),go=(text,cls,act)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',act);return b;};
  box.append(go('Ver la clasificación','is-main',()=>window.camGoQuiniela?.('nfl')),go('Ir a los Takes','',()=>{close();window.filterByCategory?.('Takes');}));
  $('camProfileOverview').hidden=false;
  $('camProfileOverview').replaceChildren(box);
}

function renderOverview(){
  const target=$('camProfileOverview');
  if(!target||activeTab!=='perfil')return;
  const owner=activeAuthor;
  // CamProfileOverview (cam-profile-overview.js); sin él, el resumen no se pinta.
  if(typeof window.CamProfileOverview?.render!=='function')return;
  window.CamProfileOverview.render(target,overview,{
    own:privateView,name:profileName,error:overviewError,
    extras:{...(extras||{}),awards:awards.author===owner?awards.list:[]},steps:privateView?steps:null,
    crest:c=>championCrest(c),
    crestsReady:()=>loadNflCrests(),
    tab:(tab,table)=>{setPrivateTab(tab);pinTab();if(table)window.camProfileShowTable?.(table);},
    openTake:t=>openProfileTake({...t,author_id:owner,hidden:false},owner),
    openPick:showPick,
    newTake:()=>{if(typeof window.aeOpenTakeComposer!=='function')return;close();window.aeOpenTakeComposer();},
    newPick:()=>{if(typeof window.aeOpenPickComposer!=='function')return;close();window.aeOpenPickComposer();},
    play:sport=>window.camGoQuiniela?.(sport)
  });
}

/* ---------- Takes y Picks: se cargan al abrir su pestaña ---------- */
function loadTakes(){
  if(takesLoading)return takesLoading;
  const finishEntrance=window.camPageLoader?.begin?.();
  const author=activeAuthor,own=privateView,ticket=request;
  loadPrestige(author,true);
  takesLoading=(async()=>{
    const [takesResult,unpopularResult]=await Promise.allSettled([
      own?db.rpc('ae_my_free_takes'):db.rpc('ae_public_take_profile',{p_author_id:author}),
      own?db.rpc('ae_my_profile_unpopular_take'):Promise.resolve({data:null}),
      window.CamTakesPerfil?.verdicts()
    ]);
    if(ticket!==request||activeAuthor!==author)return;
    const takeError=takesResult.status==='rejected'?takesResult.reason:takesResult.value.error;
    const unpopularError=unpopularResult.status==='rejected'?unpopularResult.reason:unpopularResult.value.error;
    ownTakes=takeError?[]:(takesResult.value.data||[]);
    if(own)ownUnpopularTakeId=unpopularError?null:(unpopularResult.value.data||null);
    if(!own&&ownTakes[0]?.author&&publicAuthorLabel==='Aficionado')publicAuthorLabel=String(ownTakes[0].author);
    takesLoaded=true;
    takesError=takeError?(own?'No se pudieron cargar tus Takes.':'No se pudieron cargar sus Takes.'):'';
    $('aeProfileStatus').textContent='';
    if(activeTab==='takes')paintTakes();
    if(!takeError)openSharedProfileTake(author);
  })().finally(()=>{if(ticket===request)takesLoading=null;finishEntrance?.();});
  return takesLoading;
}
function loadPicks(){
  if(picksLoading)return picksLoading;
  const finishEntrance=window.camPageLoader?.begin?.();
  const author=activeAuthor,own=privateView,ticket=request;
  picksLoading=(async()=>{
    let error=null;
    try{ownPicks=await loadOwnPicks(author);}catch(e){error=e;ownPicks=[];}
    if(ticket!==request||activeAuthor!==author)return;
    picksLoaded=true;
    picksError=error?(own?'No se pudieron cargar tus Picks.':'No se pudieron cargar sus Picks.'):'';
    $('aeProfileStatus').textContent='';
    if(activeTab==='picks')paintPicks();
  })().finally(()=>{if(ticket===request)picksLoading=null;finishEntrance?.();});
  return picksLoading;
}

async function loadOwnPicks(userId){
  const result=await db.from('ae_pick_feed').select('*')
    .eq('user_id',userId).in('moderation_status',['pending','approved'])
    .order('created_at',{ascending:false})
    .order('id',{ascending:false})
    .limit(200);
  if(result.error)throw result.error;
  return window.camSinCuenta?.mergePicks?.(result.data||[])??(result.data||[]);
}

// Refresh only visible Pick data when a moderation decision arrives.
async function refreshProfilePicks(){
  const dialog=$('aeProfileDialog'),author=activeAuthor,token=request,isOwn=privateView;
  // Solo con la pestaña Picks abierta: el resumen y las demás pestañas no se consultan solas.
  if(!dialog?.open||!author||document.hidden||!picksLoaded||activeTab!=='picks')return;
  try{
    const fresh=await loadOwnPicks(author);
    if(token!==request||!dialog.open||activeAuthor!==author||privateView!==isOwn)return;
    // Se mira cada medio minuto: sin nada nuevo, no se repinta.
    if(!picksError&&JSON.stringify(fresh)===JSON.stringify(ownPicks))return;
    ownPicks=fresh;picksError='';
    if(activeTab==='picks')paintPicks();
  }catch(error){
    // Retain the previous view during transient network problems.
    console.warn('No fue posible actualizar los Picks del perfil',error);
  }
}

function clearSections(){
  for(const id of ['aeProfileTakes','aeProfilePicks','camProfileOverview','camProfileQuiniela']){
    const n=$(id);if(n)n.replaceChildren();
  }
  if($('camProfileQuiniela'))$('camProfileQuiniela').hidden=true;
  if($('aeProfilePrestige')){$('aeProfilePrestige').replaceChildren();$('aeProfilePrestige').hidden=true;}
}

async function showOwn(tab='perfil',entered=false){
  const finishEntrance=window.camPageLoader?.begin?.();
  try{
  document.dispatchEvent(new CustomEvent('cam:profile-view',{detail:{userId:null}}));
  // La ventana se abre al primer toque; la sesión (ya leída) llega después.
  const ticket=++request;
  const dialog=$('aeProfileDialog');
  closeEdit(false);
  privateView=true;
  activeAuthor=null;
  ownTakes=[];ownPicks=[];ownUnpopularTakeId=null;
  resetLoads();
  publicAuthorLabel='Aficionado';
  $('aeProfileTabs').hidden=false;
  dialog.classList.remove('is-missing','is-pinned','is-settling');
  setIdentity('Tu perfil','');
  clearSections();
  for(const id of ['aeProfileTakes','aeProfilePicks'])$(id).hidden=true;
  $('aeProfileStatus').textContent='Cargando tu perfil…';
  if(!dialog.open)dialog.showModal();

  const user=await me();
  if(ticket!==request||!dialog.open)return;
  if(user===undefined){$('aeProfileStatus').textContent='No pudimos comprobar tu sesión. Cierra el perfil y vuelve a intentarlo.';return;}
  if(!user){
    close();
    // Al entrar se vuelve aquí una sola vez, con la sesión leída de nuevo.
    if(entered!==true&&typeof window.camParties?.requireLogin==='function')window.camParties.requireLogin(()=>{
      sessionRevision++;sessionUser=undefined;sessionRead=null;
      return showOwn(tab,true);
    },'Para ver tu perfil, entra o crea tu cuenta. Después lo abrimos.');
    else if(typeof openUserAuthModal==='function')openUserAuthModal();
    return;
  }
  activeAuthor=user.id;
  setIdentity(user.user_metadata?.username||user.user_metadata?.display_name||'Usuario',
    user.created_at?'Miembro desde '+monthText(user.created_at):'Tu historial deportivo');
  $('aeProfileStatus').textContent='';
  // El resumen trae el nombre público (no siempre está en la sesión): una llamada.
  const summary=loadOverview();
  if(ticket!==request)return;
  // Se espera a la pestaña abierta (quien llama puede usarla al terminar).
  await Promise.all([summary,setPrivateTab(typeof tab==='string'?tab:'perfil')]);
  }finally{finishEntrance?.();}
}

async function showPublic(id,push=true,tab='perfil'){
  if(!UUID.test(id))return;
  const finishEntrance=window.camPageLoader?.begin?.();
  try{
  document.dispatchEvent(new CustomEvent('cam:profile-view',{detail:{userId:null}}));
  // «quiniela» se conserva para el perfil propio (baja a Mis jornadas).
  tab=typeof tab==='string'&&tab==='quiniela'?tab:validTab(typeof tab==='string'?tab:'perfil');
  const user=await me();
  if(user?.id===id){await showOwn(tab);return;}

  privateView=false;
  activeAuthor=id;
  ownTakes=[];ownPicks=[];
  resetLoads();
  publicAuthorLabel='Aficionado';
  const ticket=++request;
  const dialog=$('aeProfileDialog');
  if(!dialog.open)dialog.showModal();

  $('aeProfileTabs').hidden=false;
  dialog.classList.remove('is-missing','is-pinned','is-settling');
  setIdentity('','Aficionado de CAM SPORTS');
  $('aeProfileStatus').textContent='';
  clearSections();

  if(push){
    const u=new URL(location.href);
    u.searchParams.set('perfil',id);
    u.searchParams.delete('take');
    if(tab==='perfil')u.searchParams.delete('tab');else u.searchParams.set('tab',tab);
    history.pushState({},'',u);
  }
  const summary=loadOverview();
  if(ticket!==request)return;
  await Promise.all([summary,setPrivateTab(tab)]);
  }finally{finishEntrance?.();}
}


/* ---------- Cabecera de perfil (3 nov 2026): identidad, cifras, compartir ----------
   Como en otras apps: foto (desde el 11 nov 2026, la inicial en el centro del
   escudo del rango, con el nombre del rango debajo; la pinta cam-leagues.js), @usuario, «Miembro desde», botones
   Editar perfil / Compartir perfil y una fila de cifras que lleva a cada pestaña. */
function monthText(value){
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return '';
  try{return new Intl.DateTimeFormat('es',{month:'long',year:'numeric'}).format(d);}catch{return '';}
}
function dayText(value){
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return '';
  try{return new Intl.DateTimeFormat('es',{day:'numeric',month:'long'}).format(d);}catch{return dateText(value);}
}
function initialOf(name){const m=String(name||'').match(/[a-z0-9]/i);return m?m[0].toUpperCase():'·';}
function setIdentity(name,subtitle){
  const clean=String(name||'').replace(/^@+/,'').trim();
  profileName=clean;
  const title=$('aeProfileTitle');
  if(title)title.textContent=clean?'@'+clean:(privateView?'Mi perfil':'Perfil de aficionado');
  if(subtitle!==undefined&&$('aeProfileUsername'))$('aeProfileUsername').textContent=subtitle;
  // La foto es la inicial en el centro del escudo del rango (cam-leagues.js); sin ese archivo, la inicial sola.
  for(const id of ['camProfileAvatar','camProfileEditAvatar']){
    const n=$(id);if(!n)continue;
    if(window.CamLeagues?.setLetter)window.CamLeagues.setLetter(n,clean);else n.textContent=initialOf(clean);
  }
  if($('camProfileKicker'))$('camProfileKicker').textContent=privateView?'MI PERFIL · CAM SPORTS':'AFICIONADO · CAM SPORTS';
  if($('camProfileEditOpen'))$('camProfileEditOpen').hidden=!privateView;
  // Acciones al final del perfil, siempre con etiquetas legibles.
  if($('camProfileInvite'))$('camProfileInvite').hidden=privateView;
  const share=$('camProfileShare');
  if(share){
    share.classList.remove('is-icon');
    share.setAttribute('aria-label','Compartir perfil');
  }
  if(!clean&&$('camProfileHighlights')){$('camProfileHighlights').replaceChildren();$('camProfileHighlights').hidden=true;}
}
/* Invitar a alguien a tu grupo: abre «Mis grupos» de quiniela (elegir una
   para compartir su enlace, o crearla). Sin sesión, primero el acceso. */
async function inviteToParty(){
  if(typeof window.camParties?.openHub!=='function')return;
  const user=await me();
  if(!user)close();
  window.camParties.openHub('quiniela','all');
}
function labelTabs(){
  const own=privateView;
  for(const [id,mine,theirs] of [['aeProfileTabOverview','Resumen','Resumen'],['aeProfileTabTakes','Takes','Takes'],['aeProfileTabPicks','Picks','Picks'],['aeProfileTabRanks','Rangos','Rangos'],['aeProfileTabParty','Grupo','Grupo']]){
    const b=$(id);if(!b)continue;
    const label=b.querySelector('.cam-tab-label')||b;
    label.textContent=own?mine:theirs;
  }
}
let noticeTimer=0;
function notice(text){
  const n=$('camProfileNotice');if(!n)return;
  n.textContent=text;n.hidden=!text;
  clearTimeout(noticeTimer);
  if(text)noticeTimer=setTimeout(()=>{n.hidden=true;n.textContent='';},4500);
}
async function shareProfile(){
  if(!activeAuthor)return;
  const url=new URL(location.origin+location.pathname);
  url.searchParams.set('perfil',activeAuthor);
  const title=(profileName?'@'+profileName:'Perfil')+' en CAM SPORTS';
  if(navigator.share){
    try{await navigator.share({title,text:title,url:url.href});return;}
    catch(e){if(e?.name==='AbortError')return;}
  }
  try{await navigator.clipboard.writeText(url.href);notice('Enlace del perfil copiado. Pégalo donde quieras compartirlo.');}
  catch{notice('Copia este enlace: '+url.href);}
}

/* ---------- Editar perfil: nombre de usuario ----------
   La base de datos (cam_change_username) valida, evita nombres repetidos,
   aplica la espera de 30 días y actualiza Picks, comentarios y avisos. */
const USERNAME_RULE=/^[a-z0-9_]{3,30}$/;
let editStatus=null,checkTimer=0,checkTicket=0,savingName=false;
function setCheck(text,tone=''){const n=$('camUsernameCheck');if(!n)return;n.textContent=text;n.dataset.tone=tone;}
function missingFeature(e){return e?.code==='PGRST202'||/could not find the function|does not exist|schema cache/i.test(String(e?.message||''));}
function editing(){return Boolean($('aeProfileDialog')?.classList.contains('is-editing'));}
function openEdit(){
  if(!privateView||!activeAuthor)return;
  const dialog=$('aeProfileDialog');
  dialog.classList.add('is-editing');
  $('camProfileEdit').hidden=false;
  dialog.scrollTop=0;
  const input=$('camUsernameInput');
  input.value=profileName;
  $('camUsernameConfirm').hidden=true;
  $('camUsernameSave').hidden=false;
  $('camUsernameSave').disabled=true;
  $('camUsernameUndo').hidden=true;
  setCheck('');
  // Sin teclado automático en el teléfono: el foco va al título.
  $('camProfileEditTitle').focus({preventScroll:true});
  loadNameStatus();
}
function closeEdit(focus=true){
  const dialog=$('aeProfileDialog');
  if(!dialog)return;
  const was=dialog.classList.contains('is-editing');
  dialog.classList.remove('is-editing');
  if($('camProfileEdit'))$('camProfileEdit').hidden=true;
  clearTimeout(checkTimer);++checkTicket;
  if(was&&focus)$('camProfileEditOpen')?.focus({preventScroll:true});
}
function applyNameStatus(status){
  editStatus=status||{};
  const input=$('camUsernameInput'),undo=$('camUsernameUndo');
  if(editStatus.username&&!input.matches(':focus'))input.value=editStatus.username;
  undo.hidden=!editStatus.undo_username;
  if(editStatus.undo_username)undo.textContent='Volver a @'+editStatus.undo_username+(editStatus.undo_until?' (hasta el '+dayText(editStatus.undo_until)+')':'');
  input.disabled=!editStatus.can_change;
  $('camUsernameSave').hidden=!editStatus.can_change;
}
async function loadNameStatus(){
  const input=$('camUsernameInput');
  input.disabled=true;
  setCheck('Comprobando tu cuenta…');
  try{
    const r=await db.rpc('cam_username_status');
    if(r.error)throw r.error;
    if(!editing())return;
    applyNameStatus(r.data);
    if(editStatus.can_change)setCheck('');
    else setCheck(editStatus.next_change_at?'Ya cambiaste tu nombre hace poco. Podrás cambiarlo de nuevo el '+dayText(editStatus.next_change_at)+'.':'Ahora mismo no puedes cambiar tu nombre.','wait');
  }catch(e){
    if(!editing())return;
    editStatus=null;input.disabled=true;$('camUsernameSave').disabled=true;
    setCheck(missingFeature(e)?'El cambio de nombre se activará muy pronto.':'No se pudo comprobar tu cuenta. '+(e.message||'Inténtalo de nuevo.'),'error');
  }
}
function normalizedInput(){
  const input=$('camUsernameInput');
  const raw=input.value,clean=raw.replace(/^@+/,'').toLowerCase().replace(/\s+/g,'_');
  if(clean!==raw){
    const pos=Math.max(0,(input.selectionStart??clean.length)-(raw.length-clean.length));
    input.value=clean;
    try{input.setSelectionRange(pos,pos);}catch{}
  }
  return clean;
}
function onNameInput(){
  const name=normalizedInput(),save=$('camUsernameSave');
  $('camUsernameConfirm').hidden=true;save.hidden=false;save.disabled=true;
  clearTimeout(checkTimer);
  const ticket=++checkTicket;
  if(!name){setCheck('');return;}
  if(name===profileName){setCheck('Es tu nombre actual.');return;}
  if(!USERNAME_RULE.test(name)){
    setCheck(name.length<3?'Escribe al menos 3 caracteres.':'Usa solo letras sin acentos, números y guion bajo (_).','error');
    return;
  }
  setCheck('Comprobando si está libre…');
  checkTimer=setTimeout(async()=>{
    try{
      const r=await db.rpc('cam_username_available',{p_username:name});
      if(ticket!==checkTicket)return;
      if(r.error)throw r.error;
      if(r.data==='ok'){setCheck('@'+name+' está disponible.','ok');save.disabled=false;return;}
      setCheck({same:'Es tu nombre actual.',taken:'@'+name+' ya lo usa otra persona.',reserved:'Ese nombre está reservado. Elige otro.',invalid:'Usa de 3 a 30 letras, números o guion bajo (_).'}[r.data]||'Ese nombre no está disponible.','error');
    }catch(e){
      if(ticket!==checkTicket)return;
      setCheck(missingFeature(e)?'El cambio de nombre se activará muy pronto.':'No se pudo comprobar el nombre. '+(e.message||''),'error');
    }
  },350);
}
function askNameConfirm(name,undo=false){
  if(!name||savingName)return;
  $('camUsernameConfirmTitle').textContent=undo?'¿Volver a @'+name+'?':'¿Cambiar @'+profileName+' por @'+name+'?';
  $('camUsernameConfirmLogin').textContent='Desde ahora inicias sesión con @'+name+' (misma contraseña).';
  $('camUsernameConfirmKeep').textContent=undo
    ?'Después tendrás que esperar 30 días para volver a cambiarlo.'
    :'@'+profileName+' queda guardado para ti 30 días y puedes volver a él durante 7 días. Después tendrás que esperar 30 días para otro cambio.';
  const box=$('camUsernameConfirm');
  box.dataset.name=name;
  box.hidden=false;
  $('camUsernameSave').hidden=true;
  $('camUsernameConfirmYes').focus({preventScroll:true});
  box.scrollIntoView?.({block:'nearest'});
}
async function changeName(name){
  if(savingName||!name)return;
  savingName=true;
  const yes=$('camUsernameConfirmYes'),no=$('camUsernameConfirmNo');
  yes.disabled=true;no.disabled=true;
  setCheck('Guardando tu nombre nuevo…');
  try{
    const r=await db.rpc('cam_change_username',{p_username:name});
    if(r.error)throw r.error;
    const result=r.data||{},fresh=String(result.username||name);
    // La sesión guarda el nombre: se renueva para que todo use el nuevo.
    try{await db.auth.refreshSession();}catch{}
    if(typeof currentUser!=='undefined'&&currentUser)currentUser.username=fresh;
    if(typeof renderSessionHeader==='function')renderSessionHeader();
    setIdentity(fresh);
    $('camUsernameConfirm').hidden=true;
    $('camUsernameInput').value=fresh;
    applyNameStatus(result);
    setCheck(result.undo?'Has vuelto a @'+fresh+'. Usa este nombre para iniciar sesión.':'Listo: ahora eres @'+fresh+'. Usa este nombre para iniciar sesión.','ok');
    document.dispatchEvent(new CustomEvent('cam:username-changed',{detail:{username:fresh,previous:result.previous_username||null}}));
    document.dispatchEvent(new Event('ae:takes-updated'));
    document.dispatchEvent(new Event('ae:picks-updated'));
  }catch(e){
    $('camUsernameConfirm').hidden=true;
    $('camUsernameSave').hidden=false;
    setCheck(missingFeature(e)?'El cambio de nombre se activará muy pronto.':(e.message||'No se pudo cambiar el nombre. Inténtalo de nuevo.'),'error');
  }finally{
    savingName=false;yes.disabled=false;no.disabled=false;
  }
}
function openRecovery(mode){
  const name=profileName;
  close();
  if(typeof openUserAuthModal==='function')openUserAuthModal();
  if(typeof setAuthMode==='function')setAuthMode(mode);
  const field=$('userAuthUsername');
  if(field)field.value=name;
}
function logout(){
  const admin=typeof currentAdmin!=='undefined'&&Boolean(currentAdmin);
  close();
  if(admin&&typeof handleAdminLogout==='function')handleAdminLogout();
  else if(typeof handleUserLogout==='function')handleUserLogout();
}
function bindProfileApp(){
  $('camProfileEditOpen')?.addEventListener('click',openEdit);
  $('camProfileEditBack')?.addEventListener('click',()=>closeEdit());
  $('camProfileShare')?.addEventListener('click',shareProfile);
  $('camProfileInvite')?.addEventListener('click',inviteToParty);
  // Pestañas con flechas del teclado.
  $('aeProfileTabs')?.addEventListener('keydown',event=>{
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)||!activeAuthor)return;
    const index=TABS.indexOf(activeTab);
    const next=event.key==='Home'?0:event.key==='End'?TABS.length-1:(index+(event.key==='ArrowRight'?1:-1)+TABS.length)%TABS.length;
    event.preventDefault();
    setPrivateTab(TABS[next]);
    $(TAB_IDS[TABS[next]])?.focus();
  });
  $('aeProfileTabs')?.addEventListener('scroll',tabEdges,{passive:true});
  window.addEventListener('resize',()=>{if($('aeProfileDialog')?.open)revealActiveTab();},{passive:true});
  $('camUsernameInput')?.addEventListener('input',onNameInput);
  $('camUsernameForm')?.addEventListener('submit',event=>{
    event.preventDefault();
    const name=normalizedInput();
    if($('camUsernameSave').disabled||!USERNAME_RULE.test(name))return;
    askNameConfirm(name);
  });
  $('camUsernameConfirmNo')?.addEventListener('click',()=>{
    $('camUsernameConfirm').hidden=true;$('camUsernameSave').hidden=!editStatus?.can_change;$('camUsernameInput').focus();
  });
  $('camUsernameConfirmYes')?.addEventListener('click',()=>changeName($('camUsernameConfirm').dataset.name));
  $('camUsernameUndo')?.addEventListener('click',()=>{if(editStatus?.undo_username)askNameConfirm(editStatus.undo_username,true);});
  $('camProfileRecovery')?.addEventListener('click',()=>openRecovery('code'));
  $('camProfileQuestions')?.addEventListener('click',()=>openRecovery('questions'));
  $('camProfileLogout')?.addEventListener('click',logout);
  // Escape en Editar perfil vuelve al perfil en lugar de cerrarlo.
  $('aeProfileDialog')?.addEventListener('cancel',event=>{if(editing()){event.preventDefault();closeEdit();}});
}
window.aeProfileEdit=Object.freeze({open:openEdit,close:closeEdit});

window.openAeProfile=showOwn;
window.openAePublicProfile=showPublic;
window.closeAeProfile=close;

document.addEventListener('DOMContentLoaded',()=>{
  bindProfileApp();
  void me().then(updateButton);
  if(typeof db!=='undefined'&&db)db.auth.onAuthStateChange((event,session)=>{
    ++sessionRevision;
    sessionUser=session?.user||null;
    updateButton();
    if(privateView&&(event==='SIGNED_OUT'||(activeAuthor&&sessionUser?.id!==activeAuthor)))close();
  });
  window.addEventListener('cam:admin-state-change',updateButton);

  $('aeProfileTabOverview')?.addEventListener('click',()=>setPrivateTab('perfil'));
  $('aeProfileTabTakes')?.addEventListener('click',()=>setPrivateTab('takes'));
  $('aeProfileTabPicks')?.addEventListener('click',()=>setPrivateTab('picks'));
  $('aeProfileTabRanks')?.addEventListener('click',()=>setPrivateTab('rangos'));
  $('aeProfileTabParty')?.addEventListener('click',()=>setPrivateTab('party'));

  $('aeProfileDialog')?.addEventListener('click',e=>{if(e.target===$('aeProfileDialog'))close();});
  $('aeProfileDialog')?.addEventListener('close',()=>{++request;});

  document.addEventListener('ae:takes-updated',refreshProfileTakes);
  document.addEventListener('ae:picks-updated',()=>{markOverviewStale();refreshProfilePicks();});
  document.addEventListener('cam:parties-changed',markOverviewStale);
  window.addEventListener('focus',refreshProfilePicks);
  window.setInterval(refreshProfilePicks,30000);
  window.addEventListener('ae:take-category-changed',()=>{
    if($('aeProfileDialog')?.open&&privateView)showOwn(activeTab);
    else if($('aeProfileDialog')?.open&&activeAuthor)showPublic(activeAuthor,false,activeTab);
  });

  const id=new URL(location.href).searchParams.get('perfil');
  if(id&&UUID.test(id))showPublic(id,false,urlTab());

  window.addEventListener('popstate',()=>{
    const newId=new URL(location.href).searchParams.get('perfil');
    if(newId&&UUID.test(newId)){
      if(newId===activeAuthor&&$('aeProfileDialog')?.open)setPrivateTab(urlTab(),{url:false});
      else showPublic(newId,false,urlTab());
    }
    else if($('aeProfileDialog')?.open&&!privateView)close();
  });
});
})();
