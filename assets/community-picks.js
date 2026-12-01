/* Community Picks: real persistence, server-enforced rules, no wagering/payments. */
(() => {
'use strict';
let loaded=false,request=0,limit=20,posting=false,archiveLimit=30;
let currentViewerId=null;
const $=id=>document.getElementById(id);
function todayToronto(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const v=key=>parts.find(p=>p.type===key).value;
 return v('year')+'-'+v('month')+'-'+v('day');
}
const isActive=p=>p.event_date&&p.event_date>=todayToronto()&&p.outcome==='pending';
const pickLeagueImpact=p=>{
 if(p.moderation_status!=='approved')return '';
 if(['won','lost','void'].includes(p.outcome)){
   const earned=Number(p.result_points||0);
   if(!Number.isFinite(earned))return '';
   return 'Liga '+(earned>0?'+':earned<0?'−':'')+Math.abs(earned).toFixed(2).replace('.',',')+' pts';
 }
 if(p.outcome!=='pending')return '';
 const odds=Number(p.american_odds);
 if(!Number.isFinite(odds)||Math.abs(odds)<100)return '';
 const score=(Math.abs(odds)/100).toFixed(2).replace('.',',');
 return 'Liga +'+score+' / −'+score+' pts';
};
const resultLabel=p=>p.outcome==='won'?'Acertado · +'+Math.abs(Number(p.result_points||0)).toFixed(2)+' pts':
 p.outcome==='lost'?'Fallado · −'+Math.abs(Number(p.result_points||0)).toFixed(2)+' pts':
 p.outcome==='void'?'Anulado · 0 pts':(isActive(p)?'Activo':'Pendiente de calificación');
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn){const b=el('button',text);b.type='button';b.onclick=fn;return b;}
function message(error){return error?.message||'No pudimos completar la operación. Inténtalo de nuevo.';}
async function account(resumePublishing=false){
 if(!db)throw Error('Sin conexión.');
 const r=await db.auth.getUser();
 if(r.error&&r.error.name!=='AuthSessionMissingError'&&r.error.code!=='session_not_found')throw r.error;
 if(!r.data?.user){
  closeDetail();closePickComposer(true);
  if(resumePublishing&&typeof aeRequestPublication==='function')await aeRequestPublication('pick',showPickComposer);
  else openUserAuthModal();
  return null;
 }
 return r.data.user;
}
function link(id){const u=new URL(location.href);u.searchParams.delete('article');u.searchParams.delete('comment');u.searchParams.set('pick',id);u.hash='';return u.href;}
function open(id,options={}){history.pushState({},'',link(id));showDetail(id,options);}
function requestPickReply(id,parentId=null,onAuthRequired=null,replyDraft=''){
 // Keep reading public, but entering a reply requires a real account first.
 if(typeof aeRequestPublication==='function'){
  return aeRequestPublication('reply',()=>open(id,{focusComposer:true,parentId,replyDraft}),onAuthRequired);
 }
 if(typeof openUserAuthModal==='function')openUserAuthModal();
}
window.openAeCommunityPick=open;

/* Feed-only readable market labels for captured multi-selection Picks. */
function splitPickSelections(input){
 const text=String(input||'').trim();
 if(!text)return [];
 return text.replace(/\\n/g,'\n').split(/(?:\n+|;\s*|\s+[|]\s+|\s+\+\s+|\s+\/\s+(?=\d+[.)]\s))/)
  .map(part=>part.trim().replace(/^\d+[.)]\s*/,'')).filter(Boolean);
}
function pickSelectionDisplay(input,sport=''){
 const raw=String(input||'').trim();
 const winner=value=>/^(?:empate|x)$/i.test(value.trim())?'Empate':'Gana '+value.trim();
 const regular=raw.match(/^(Resultado\s+final\s*\(\s*tiempo\s+regular\s*\))\s*:\s*(.+)$/i);
 const football=/^(?:f[uú]tbol|football|soccer|champions(?: league)?|premier(?: league)?|la\s?liga|liga\s?mx)$/i.test(String(sport).trim());
 if(regular)return {choice:winner(regular[2]),market:football?'90 min':'Tiempo regular',fullMarket:regular[1]};
 const result=raw.match(/^(1x2)\s*:\s*(.+)$/i);
 if(result)return {choice:winner(result[2]),market:'1X2',fullMarket:result[1]};
 const matchWinner=raw.match(/^(Ganador del partido(?:\s*\(([^)]+)\))?)\s*:\s*(.+)$/i);
 if(matchWinner)return {choice:winner(matchWinner[3]),market:matchWinner[2]||'',fullMarket:matchWinner[1]};
 const parts=String(input||'').split(/\s*[·•]\s*/);
 const prediction=(parts.shift()||'').trim();
 const market=parts.join(' · ').trim();
 if(/MONEYLINE\s*\(?(?:3[- ]WAY|3 VIAS)\)?/i.test(market))return {choice:prediction+' gana',market:'3 vías'};
 if(/^MONEYLINE$/i.test(market))return {choice:prediction+' gana',market:''};
 if(/OVER\/UNDER/i.test(market)&&/\bOVER\s+\d+(?:[.,]\d+)?\s+GOALS?\b/i.test(prediction))return {choice:prediction.replace(/\bOver\s+(\d+(?:[.,]\d+)?)\s+Goals?\b/i,'Más de $1 goles'),market:''};
 if(/OVER\/UNDER/i.test(market)&&/\bUNDER\s+\d+(?:[.,]\d+)?\s+GOALS?\b/i.test(prediction))return {choice:prediction.replace(/\bUnder\s+(\d+(?:[.,]\d+)?)\s+Goals?\b/i,'Menos de $1 goles'),market:''};
 if(/BOTH TEAMS TO SCORE/i.test(market)&&/^(YES|SI|SÍ)$/i.test(prediction))return {choice:'Ambos equipos marcan · Sí',market:''};
 if(/BOTH TEAMS TO SCORE/i.test(market)&&/^NO$/i.test(prediction))return {choice:'Ambos equipos marcan · No',market:''};
 return {choice:prediction||market,market:prediction?market:''};
}

/* Resumen del perfil: la primera selección en una línea legible, como la ficha
   (MONEYLINE → «gana · 3 vías»). Un mercado que sigue en bruto no se enseña. */
window.camPickChoiceText=(input,sport='')=>{
 const first=splitPickSelections(input)[0]||String(input||'').trim();
 const display=pickSelectionDisplay(first,sport);
 // Keep period, handicap and other market conditions in compact summaries.
 return [display.choice,display.market].filter(Boolean).join(' · ');
};

const ticketStates={won:['✓','Acertado'],lost:['✕','Fallado'],void:['—','Anulado'],pending:['◷','Pendiente']};
function ticketChoices(p){
 const choices=[];
 for(const leg of Array.isArray(p.legs)?p.legs:[]){
  const selections=splitPickSelections(leg.selection);
  for(const selection of selections.length?selections:[''])choices.push({leg,selection});
 }
 return choices;
}
function ticketOfficialResult(value){
 if(typeof value==='string'||typeof value==='number')return String(value).trim();
 return '';
}
function ticketRows(p,full=false,{groupEvents=false,compactLabels=!full}={}){
 const choices=ticketChoices(p),content=el('div',null,'cam-ticket-content');
 const events=new Set(choices.map(({leg})=>String(leg.event||'').trim().toLocaleLowerCase('es')).filter(Boolean));
 let previousEvent='';
 const list=el('ol',null,'cp-card-legs cam-ticket-legs');
 const extra=el('ol',null,'cp-card-legs cam-ticket-legs');
 choices.forEach(({leg,selection},i)=>{
  const row=el('li',null,'cp-pick-line');
  const body=el('div',null,'cp-pick-line-body');
  const eventKey=String(leg.event||'').trim().toLocaleLowerCase('es');
  if(leg.event&&(!groupEvents||events.size>1&&eventKey!==previousEvent))body.append(el('span',leg.event,'cp-pick-line-event'));
  previousEvent=eventKey;
  const display=pickSelectionDisplay(selection,leg.sport);
  body.append(el('strong',display.choice||'Consultar pronóstico','cp-pick-line-choice'));
  let market=display.market;
  if(full&&!compactLabels){
   market=display.fullMarket||market;
   if(/MONEYLINE/i.test(selection))market=/3[- ]WAY|3 VIAS/i.test(selection)?'Ganador · 3 vías':'Ganador del partido';
   else if(/OVER\/UNDER/i.test(selection))market='Total de goles';
   else if(/BOTH TEAMS TO SCORE/i.test(selection))market='Ambos equipos marcan';
  }
  if(market)body.append(el('small',market,'cp-pick-line-market'));
  const explicit=leg.outcome||leg.settlement_status;
  const outcome=ticketStates[explicit]?explicit:choices.length===1&&ticketStates[p.outcome]?p.outcome:null;
  row.dataset.outcome=outcome||'unknown';
  const state=outcome?ticketStates[outcome]:['·','Sin resultado individual'];
  if(outcome&&outcome!=='pending'&&(choices.length>1||full))body.append(el('small',state.join(' '),'cam-ticket-leg-state'));
  const result=ticketOfficialResult(leg.final_score||leg.event_result||leg.official_result);
  if(result)body.append(el('small','Resultado del encuentro: '+result,'cam-ticket-official-result'));
  const marker=el('span',null,'cam-ticket-leg-number');
  marker.setAttribute('aria-hidden','true');
  row.append(marker,body);
  (full||i<2?list:extra).append(row);
 });
 content.append(list);
 if(!full&&choices.length>2){
  const details=el('details',null,'cam-ticket-more');
  details.append(el('summary','Ver parlay completo · '+choices.length+' selecciones'),extra);
  details.addEventListener('click',e=>e.stopPropagation());
  content.append(details);
 }
 return content;
}

function card(p,compact=false,detail=false,viewerId=currentViewerId,variant='feed'){
 if(variant==='stream'&&!detail)return streamCard(p,viewerId);
 // Shared public Pick markup; the Chef recipe remains a separate detail view.
 const editorial=!detail;
 const publication=editorial||detail;
 const plate=variant==='best'||variant==='worst';
 const classes=detail?'cp-card cp-card-detail cp-recipe-card':
  'cp-card cp-feed-editorial cam-pick-unified'+(compact?' cam-pick-compact':'')+
  (variant!=='feed'?' cam-pick--'+variant:'')+' cam-ticket-card';
 const n=el(plate?'li':'article',null,classes);
 const pickSports=Array.isArray(p.legs)?p.legs.map(l=>String(l?.sport||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')):[];
 const hasNfl=pickSports.some(t=>/nfl|americano|american football|gridiron/.test(t));
 const hasFootball=pickSports.some(t=>!/nfl|americano|american football|gridiron/.test(t)&&/futbol|football|soccer|champions|liga|premier|barca|madrid|uefa|bundesliga|serie a/.test(t));
 n.dataset.sport=hasNfl&&hasFootball?'mixed':hasNfl?'nfl':hasFootball?'football':'general';
 const first=Array.isArray(p.legs)&&p.legs.length?p.legs[0]:null;
 n.dataset.pickId=p.id;
 n.dataset.outcome=ticketStates[p.outcome]?p.outcome:'pending';
 if(!detail)n.dataset.pickType=ticketChoices(p).length>1?'combinada':'simple';
 const header=el('div',null,'cp-card-header');
 if(p.user_id){
   const profileButton=button('@'+(p.author||'Aficionado'),event=>{
     event?.stopPropagation?.();
     if(typeof window.openAePublicProfile==='function')window.openAePublicProfile(p.user_id);
   });
   profileButton.className=detail?'cp-detail-author':'cp-feed-author';
   if(publication){
     const avatar=el('span',String(p.author||'A').replace(/^@/,'').charAt(0).toLocaleUpperCase('es'),'cp-feed-initial');
     avatar.setAttribute('aria-hidden','true');
     avatar.dataset.rankFace=String(p.user_id||'');window.CamLeagues?.avatar?.(avatar,p.user_id);
     profileButton.replaceChildren(avatar,el('span','@'+(p.author||'Aficionado'),'cp-feed-username'));
   }
   profileButton.setAttribute('aria-label','Ver perfil de '+(p.author||'Aficionado'));
   profileButton.title='Ver perfil de '+(p.author||'Aficionado');
   window.CamLeagues?.markAuthor(profileButton,p.user_id,'picks');
   header.append(profileButton);
 }else{
   header.append(el('strong','@'+(p.author||'Aficionado'),'cp-feed-author-label'));
 }
 // No repetimos la fecha de publicación ni la del evento en la vista previa.
 let feedMeta=null;
 if(publication){
  feedMeta=el('div',null,'cp-feed-meta');
  if(first?.sport)feedMeta.append(el('span',String(first.sport),'cp-card-sport'));
  header.append(feedMeta);
 }else if(first?.sport){
  header.append(el('span',String(first.sport),'cp-card-sport'));
 }
 const state=ticketStates[p.outcome]||ticketStates.pending;
 if(['won','lost','void'].includes(p.outcome))header.append(el('strong',state.join(' '),'cp-result-badge'));
 n.append(header);
 const title=el('h3',null,'cp-card-title');
 const normalize=value=>String(value||'').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 const duplicateSelection=editorial&&p.legs?.length===1&&first?.event&&first?.selection&&normalize(p.title).includes(normalize(first.event))&&normalize(p.title).includes(normalize(pickSelectionDisplay(first.selection).choice));
 title.append(el('span',duplicateSelection?first.event:p.title));
 if(editorial&&(duplicateSelection||normalize(p.title)===normalize(first?.event)))title.classList.add('cam-ticket-redundant-title');
 n.append(title);
 if(!detail){
   const readLink=el('a',null,'cp-card-read-link');
   readLink.href=link(p.id);
   readLink.setAttribute('aria-label','Leer Pick completo: '+(p.title||'Pronóstico deportivo'));
   readLink.onclick=event=>{
     if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
     event.preventDefault();
     open(p.id);
   };
   n.append(readLink);
 }
 n.append(ticketRows(p,detail,detail?{groupEvents:true}:{}));
 const odds=el('div',null,'cp-card-odds');
 
 const quota=el('strong',null,'cp-odds cam-ticket-quota');
 const momio=(Number(p.american_odds)>0?'+':'')+p.american_odds;
 quota.setAttribute('aria-label','Momio '+momio);
 quota.append(el('span',momio,'cam-ticket-odds-value'));
 odds.append(quota);
 const effect=pickLeagueImpact(p);if(effect){const hint=el('small',effect,'cam-pick-impact');odds.append(hint);}
 if(publication)feedMeta.append(odds);else n.append(odds);
 if(p.explanation){
  if(detail)n.append(el('p',p.explanation,'cp-explanation'));
  else{const analysis=el('details',null,'cam-ticket-analysis');analysis.append(el('summary','Leer análisis'),el('p',p.explanation,'cp-explanation'));n.append(analysis);}
 }
 const controls=el('div',null,'cp-actions');
 const canVote=['pending','approved'].includes(p.moderation_status)&&isActive(p);
 const isOwnPick=Boolean(viewerId&&p.user_id&&String(viewerId)===String(p.user_id));
 if(!isOwnPick){
 for(const [value,label,count] of [[1,'▲',p.upvotes],[-1,'▼',p.downvotes]]){
   const b=button((editorial?(value===1?'↑':'↓'):label)+' '+Number(count||0),()=>vote(p,value,b));
   b.classList.add(value===1?'cp-upvote':'cp-downvote');
   b.setAttribute('aria-label',(value===1?'Voto positivo':'Voto negativo')+' para el Pick de '+(p.author||'la comunidad'));
   b.setAttribute('aria-pressed',String(Number(p.my_vote)===value));
   b.disabled=!canVote;
   if(!canVote)b.title='La votación de este Pick está cerrada';
   controls.append(b);
 }
 }
 if(window.CamPickShare)controls.append(window.CamPickShare.button(p));
 if(!detail){const replies=button(String(Number(p.comments_count||0)),()=>requestPickReply(p.id));replies.classList.add('cp-replies-button');if(editorial){const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M5 4h14v11H10l-5 5V4Z');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.6');icon.append(path);replies.prepend(icon);}replies.setAttribute('aria-label','Abrir respuestas del Pick: '+p.title+' ('+Number(p.comments_count||0)+')');controls.append(replies);}
 n.append(controls);
 if(detail)formatChefRecipe(n,p);
 return n;
}
// Reuse the real profile, voting and sharing controls inside the approved recipe.
// No feed cards or persisted Pick values are changed by this presentation step.
function formatChefRecipe(n,p){
 const choices=ticketChoices(p),combo=choices.length>1;
 n.classList.add('cam-chef-recipe-v2');
 n.dataset.pickType=combo?'combinada':'simple';
 const header=n.querySelector('.cp-card-header');
 const title=n.querySelector('.cp-card-title');
 const normalize=value=>String(value||'').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 const events=[...new Map(choices.map(({leg})=>[normalize(leg.event),String(leg.event||'').trim()]).filter(([key])=>key)).values()];
 if(!p.title||/^combinada\b/i.test(p.title)||events.some(event=>normalize(event)===normalize(p.title)))title?.remove();
 if(combo)header.querySelector('.cp-detail-author,.cp-feed-author-label')?.append(el('small',choices.length+' selecciones','cam-chef-selection-count'));
 const content=n.querySelector('.cam-ticket-content');
 if(events.length===1)content.prepend(el('p',events[0],'cam-chef-event'));
 const odds=n.querySelector('.cp-card-odds');
 const quota=odds.querySelector('.cp-odds');
 const rows=[...content.querySelectorAll('.cp-pick-line')];
 rows.forEach((row,i)=>{
  const marker=row.querySelector('.cam-ticket-leg-number');
  if(marker)marker.textContent=combo?String(i+1):'';
  const body=row.querySelector('.cp-pick-line-body');
  const market=body?.querySelector('.cp-pick-line-market');
  const choice=body?.querySelector('.cp-pick-line-choice');
  if(market&&choice)body.insertBefore(market,choice);
  const leg=choices[i].leg;
  const price=Number(leg.odds);
  if(combo&&splitPickSelections(leg.selection).length===1&&Number.isFinite(price)&&Math.abs(price)>=100){
   const chip=el('strong',momioText(price),'cp-odds cam-chef-leg-odds');
   chip.setAttribute('aria-label','Momio de esta selección '+momioText(price));row.append(chip);
  }
 });
 if(combo||!rows.length){
  const total=el('div',null,'cam-chef-total');
  total.append(el('span',combo?'Combinada':'Momio'),quota);content.append(total);
 }else rows[0].append(quota);
 odds.remove();
 const explanation=n.querySelector('.cp-explanation');
 if(explanation){
  const analysis=el('div',null,'cam-chef-analysis');
  explanation.before(analysis);analysis.append(el('p','Análisis del Chef','cam-chef-analysis-label'),explanation);
 }
 const slip=el('div',null,'cam-chef-slip');
 header.after(slip);
 for(const node of [...n.children])if(node!==header&&node!==slip)slip.append(node);
}
/* Picks moderno (9 nov 2026) · feed de Picks › Picks.
   La misma información con menos cajas: pronóstico grande, partido y mercado en
   una línea gris, momio a la derecha sin chip y acciones discretas. Sin fechas,
   «paga» ni «cierra en»: el momio y «Picks activos» ya lo dicen. Las demás
   vistas (Inicio, archivo, perfil, platos) siguen con card(). */
const normalizeText=value=>String(value||'').toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
function pickSportKind(p){
 const sports=Array.isArray(p.legs)?p.legs.map(l=>String(l?.sport||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')):[];
 const nfl=sports.some(t=>/nfl|americano|american football|gridiron/.test(t));
 const football=sports.some(t=>!/nfl|americano|american football|gridiron/.test(t)&&/futbol|football|soccer|champions|liga|premier|barca|madrid|uefa|bundesliga|serie a/.test(t));
 return nfl&&football?'mixed':nfl?'nfl':football?'football':'general';
}
// Signo menos tipográfico (−175): el guion se separa del número en Inter.
const momioText=odds=>odds==null||odds===''||!Number.isFinite(Number(odds))?'—':(Number(odds)>0?'+':Number(odds)<0?'−':'')+Math.abs(Number(odds));
function legOutcome(p,leg,count){
 const explicit=leg.outcome||leg.settlement_status;
 return ticketStates[explicit]?explicit:count===1&&ticketStates[p.outcome]?p.outcome:'';
}
/* Picks desplegables (11 nov 2026, pedido del dueño): cada Pick del feed se
   ve recogido (quién, pronóstico, partido y momio) y se despliega al tocarlo
   con cada selección y su cuota, lo que vale en la Liga de Chefs, el análisis y
   el enlace a la ficha con sus comentarios. Votos, responder y compartir
   siguen siempre a la vista. Lo abierto se conserva al recargar el feed. */
const openStreamPicks=new Set();
const chevronIcon=()=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','cam-pk-chevron');
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('d','m6 9 6 6 6-6');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');
 path.setAttribute('stroke-width','1.8');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
 svg.append(path);return svg;
};
function comboSummary(p,choices,legs){
 const title=String(p.title||'').trim();
 const stripped=title.replace(/^combinada\s*[·:-]?\s*/i,'').trim();
 const t=normalizeText(stripped);
 if(t&&!legs.some(l=>{const e=normalizeText(l?.event);return e&&t===e;}))return stripped;
 return choices.map(({leg,selection})=>pickSelectionDisplay(selection,leg.sport).choice.replace(/^Gana\s+/,'')).filter(Boolean).join(' + ');
}
function streamCard(p,viewerId){
 const n=el('article',null,'cp-card cam-pk cam-pk-fold');
 const choices=ticketChoices(p),legs=Array.isArray(p.legs)?p.legs:[],first=legs[0]||null;
 n.dataset.sport=pickSportKind(p);
 n.dataset.pickId=p.id;
 n.dataset.outcome=ticketStates[p.outcome]?p.outcome:'pending';
 const author=String(p.author||'Aficionado').replace(/^@+/,'');
 const head=el('div',null,'cam-pk-head');
 if(p.user_id){
   const profile=button('',event=>{
     event?.stopPropagation?.();
     if(typeof window.openAePublicProfile==='function')window.openAePublicProfile(p.user_id);
   });
   profile.className='cp-feed-author cam-pk-author';
   const avatar=el('span',author.charAt(0).toLocaleUpperCase('es'),'cam-pk-avatar');
   avatar.setAttribute('aria-hidden','true');
   // Foto = escudo de su rango (cam-leagues.js; si aún no cargó, lo convierte al llegar).
   avatar.dataset.rankFace=String(p.user_id||'');window.CamLeagues?.avatar?.(avatar,p.user_id);
   profile.append(avatar,el('span','@'+author,'cam-pk-user'));
   profile.setAttribute('aria-label','Ver perfil de '+author);
   window.CamLeagues?.markAuthor(profile,p.user_id,'picks');
   head.append(profile);
 }else{
   const label=el('span',null,'cp-feed-author-label cam-pk-author');
   const avatar=el('span',author.charAt(0).toLocaleUpperCase('es'),'cam-pk-avatar');
   avatar.setAttribute('aria-hidden','true');
   // Sin cuenta detrás: escudo neutro.
   avatar.dataset.rankFace='';window.CamLeagues?.avatar?.(avatar,'');
   label.append(avatar,el('span','@'+author,'cam-pk-user'));
   head.append(label);
 }
 if(first?.sport)head.append(el('span',String(first.sport),'cam-pk-sport'));
 if(['won','lost','void'].includes(p.outcome)){
   const state=ticketStates[p.outcome];
   head.append(el('strong',state.join(' '),'cam-pk-result'));
 }
 n.append(head);
 // Recogido: pronóstico (o resumen de la combinada) y momio.
 const body=el('div',null,'cam-pk-body');
 const main=el('div',null,'cam-pk-main');
 const combo=choices.length>1;
 n.dataset.pickType=combo?'combinada':'simple';
 const title=String(p.title||'').trim();
 const redundant=!title||/^combinada\b/i.test(title)||legs.some(l=>{
   const t=normalizeText(title),e=normalizeText(l?.event);
   return e&&(t===e||t.includes(e));
 });
 const legList=el('ol',null,'cam-pk-legs');
 let previous='';
 choices.forEach(({leg,selection})=>{
   const li=el('li',null,'cam-pk-leg');
   const display=pickSelectionDisplay(selection,leg.sport);
   const text=el('div',null,'cam-pk-leg-text');
   text.append(el('strong',display.choice||'Consultar pronóstico','cam-pk-choice'));
   const key=normalizeText(leg.event);
   const meta=[key&&key!==previous?String(leg.event).trim():'',display.market].filter(Boolean).join(' · ');
   previous=key;
   if(meta)text.append(el('span',meta,'cam-pk-meta'));
   const outcome=legOutcome(p,leg,choices.length);
   li.dataset.outcome=outcome||'pending';
   if(outcome&&outcome!=='pending'&&combo)text.append(el('span',ticketStates[outcome].join(' '),'cam-pk-leg-state'));
   li.append(text);
   // Cuota de la selección solo cuando el precio es de un único mercado.
   const legOdds=Number(leg.odds);
   if(combo&&splitPickSelections(leg.selection).length===1&&Number.isFinite(legOdds)&&Math.abs(legOdds)>=100){
     const price=el('span',momioText(leg.odds),'cam-pk-leg-odds');
     price.setAttribute('aria-label','Cuota de esta selección '+momioText(leg.odds));
     li.append(price);
   }
   legList.append(li);
 });
 if(!choices.length)legList.append(el('li',title||'Pronóstico','cam-pk-leg cam-pk-choice'));
 if(combo){
   const tag=el('p',null,'cam-pk-kind');
   tag.append(el('span','Combinada','cam-pk-combo'));
   main.append(tag,el('p',comboSummary(p,choices,legs),'cam-pk-summary'));
 }else{
   // Un título escrito por el Chef se conserva; los automáticos repiten el partido.
   if(!redundant)main.append(el('h3',title,'cam-pk-title'));
   main.append(legList);
 }
 const odds=el('strong',momioText(p.american_odds),'cp-odds cam-pk-odds');
 odds.setAttribute('aria-label','Momio '+momioText(p.american_odds));
 body.append(main,odds);
 n.append(body);
 // Desplegado: selecciones, Liga de Chefs, análisis y ficha completa.
 const panel=el('div',null,'cam-pk-panel');
 panel.id='camPkPanel-'+String(p.id||Math.random().toString(36).slice(2)).replace(/[^a-zA-Z0-9_-]/g,'');
 const inner=el('div',null,'cam-pk-panel-in');
 if(combo)inner.append(legList);
 if(p.explanation){
   const analysis=el('div',null,'cam-pk-analysis');
   analysis.append(el('span','Análisis del Chef','cam-pk-label'),el('p',p.explanation,'cp-explanation'));
   inner.append(analysis);
 }
 const full=el('a',null,'cam-pk-full');
 full.href=link(p.id);
 full.append(el('span','Ver Pick y comentarios'),el('span','→','cam-pk-arrow'));
 full.lastChild.setAttribute('aria-hidden','true');
 full.onclick=event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   event.preventDefault();open(p.id);
 };
 inner.append(full);
 panel.append(inner);
 n.append(panel);
 const actions=el('div',null,'cp-actions cam-pk-actions');
 const canVote=['pending','approved'].includes(p.moderation_status)&&isActive(p);
 const own=Boolean(viewerId&&p.user_id&&String(viewerId)===String(p.user_id));
 if(!own){
   const votes=el('span',null,'cam-pk-votes');
   for(const [value,arrow,count] of [[1,'▲',p.upvotes],[-1,'▼',p.downvotes]]){
     const b=button(arrow+' '+Number(count||0),()=>vote(p,value,b));
     b.classList.add(value===1?'cp-upvote':'cp-downvote');
     b.setAttribute('aria-label',(value===1?'Voto positivo':'Voto negativo')+' para el Pick de '+author+' ('+Number(count||0)+')');
     b.setAttribute('aria-pressed',String(Number(p.my_vote)===value));
     b.disabled=!canVote;
     if(!canVote)b.title='La votación de este Pick está cerrada';
     votes.append(b);
   }
   actions.append(votes);
 }
 const replies=button('',()=>requestPickReply(p.id));
 replies.classList.add('cp-replies-button','cam-pk-replies');
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('d','M5 4h14v11H10l-5 5V4Z');path.setAttribute('fill','none');
 path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.6');
 icon.append(path);replies.append(icon,el('span',String(Number(p.comments_count||0))));
 replies.setAttribute('aria-label','Abrir respuestas del Pick: '+(title||'Pronóstico')+' ('+Number(p.comments_count||0)+')');
 actions.append(replies);
 if(window.CamPickShare){
   const share=window.CamPickShare.button(p);
   share.classList.add('cam-pk-share');
   actions.append(share);
 }
 // Combinadas: «Ver las N selecciones» bajo el resumen abre hacia abajo.
 // Sencillos: «Detalles» al final de las acciones (análisis y ficha).
 const closedText=combo?'Ver las '+choices.length+' selecciones':'Detalles';
 const openText=combo?'Ocultar selecciones':'Ocultar';
 const toggleLabel=el('span',closedText,'cam-pk-toggle-label');
 const toggle=button('',()=>setOpen(n.dataset.open!=='true'));
 toggle.classList.add('cam-pk-toggle');
 if(combo)toggle.classList.add('cam-pk-toggle-combo');
 toggle.setAttribute('aria-controls',panel.id);
 toggle.append(toggleLabel,chevronIcon());
 if(combo)main.append(toggle);else actions.append(toggle);
 n.append(actions);
 function setOpen(value){
   n.dataset.open=String(value);
   toggle.setAttribute('aria-expanded',String(value));
   toggle.setAttribute('aria-label',(value?(combo?'Ocultar las selecciones':'Ocultar detalles'):(combo?'Ver las '+choices.length+' selecciones':'Ver detalles'))+' del Pick de '+author);
   toggleLabel.textContent=value?openText:closedText;
   panel.inert=!value;
   panel.setAttribute('aria-hidden',String(!value));
   if(p.id!=null){if(value)openStreamPicks.add(p.id);else openStreamPicks.delete(p.id);}
 }
 setOpen(p.id!=null&&openStreamPicks.has(p.id));
 // Tocar el pronóstico también despliega; lo interactivo conserva su acción.
 body.addEventListener('click',event=>{
   if(event.target.closest('a,button,summary,input,select,textarea'))return;
   if(String(window.getSelection?.()||'').trim())return;
   setOpen(n.dataset.open!=='true');
 });
 return n;
}
/* Platos de la semana: ranking de una línea por Pick (número, pronóstico,
   @usuario · momio y saldo de votos con su barra). Abre el Pick al tocarlo. */
const PLATOS_VISIBLE=5;
function plateName(p,choices){
 if(choices.length>1){
   const fromTitle=String(p.title||'').replace(/^combinada\s*[·:-]?\s*/i,'').trim();
   if(fromTitle&&fromTitle!==String(p.title||'').trim())return fromTitle;
   return choices.map(({leg,selection})=>pickSelectionDisplay(selection,leg.sport).choice.replace(/^Gana\s+/,'')).join(' + ');
 }
 const only=choices[0];
 return only?pickSelectionDisplay(only.selection,only.leg.sport).choice||p.title||'Pronóstico':p.title||'Pronóstico';
}
function plateRow(p,index){
 const li=el('li',null,'cam-plato');
 const choices=ticketChoices(p);
 const author=String(p.author||'Aficionado').replace(/^@+/,'');
 const name=plateName(p,choices);
 const up=Math.max(0,Number(p.upvotes||0)),down=Math.max(0,Number(p.downvotes||0));
 const score=Number.isFinite(Number(p.score))?Number(p.score):up-down;
 const a=el('a',null,'cam-plato-link');
 a.href=link(p.id);
 a.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
   event.preventDefault();open(p.id);
 });
 const state=['won','lost','void'].includes(p.outcome)?{won:'Acertó',lost:'Falló',void:'Anulado'}[p.outcome]:'';
 a.setAttribute('aria-label',(index+1)+'. '+name+', de '+author+', momio '+momioText(p.american_odds)+
   (state?', '+state:'')+'. '+up+' a favor y '+down+' en contra.');
 const text=el('span',null,'cam-plato-text');
 text.append(el('strong',name,'cam-plato-name'));
 const meta=el('span',null,'cam-plato-meta');
 // «Equipo A + Equipo B» ya dice que es combinada: el pie solo lleva @usuario y momio.
 meta.append(el('span','@'+author,'cam-plato-user'),el('span',momioText(p.american_odds),'cam-plato-odds'));
 // El resultado va como símbolo (✓ ✕ —); el nombre completo está en el aria-label del enlace.
 if(state){const mark=el('span',ticketStates[p.outcome][0],'cam-plato-state is-'+p.outcome);mark.title=state;meta.append(mark);}
 text.append(meta);
 const votes=el('span',null,'cam-plato-score');
 votes.append(el('strong',(score>0?'+':score<0?'−':'')+Math.abs(score),'cam-plato-net '+(score>0?'is-up':score<0?'is-down':'is-even')));
 const bar=el('span',null,'cam-plato-bar');
 const total=up+down,share=total?Math.round(100*up/total):50;
 const upBar=el('span',null,'is-up'),downBar=el('span',null,'is-down');
 upBar.style.width=share+'%';downBar.style.width=(100-share)+'%';
 bar.append(upBar,downBar);
 votes.append(bar);
 a.append(el('span',String(index+1),'cam-plato-rank'),text,votes);
 for(const node of [a.children[0],text,votes])node.setAttribute('aria-hidden','true');
 li.append(a);
 return li;
}
window.renderCamPickCard=(pick,options={})=>card(pick,Boolean(options.compact),false,
 options.viewerId===undefined?currentViewerId:options.viewerId,options.variant||'feed');
async function vote(p,value,b){if(!['pending','approved'].includes(p.moderation_status)||!isActive(p))return;b.disabled=true;try{const user=await account();if(!user)return;if(user.id===p.user_id)throw Error('No puedes votar tu propio Pick.');
 let q;if(Number(p.my_vote)===value)q=db.from('ae_pick_votes').delete().eq('pick_id',p.id).eq('user_id',user.id);
 else if(Number(p.my_vote))q=db.from('ae_pick_votes').update({value}).eq('pick_id',p.id).eq('user_id',user.id);
 else q=db.from('ae_pick_votes').insert({pick_id:p.id,value});
 const r=await q;if(r.error)throw r.error;await load();if($('cpDialog')?.open)await showDetail(p.id);
 }catch(e){notifyCommunity(message(e),true);}finally{b.disabled=false;}}
// Picks moderno (9 nov 2026): el feed ya no tiene ventana con scroll propio.
// Se enseñan FEED_VISIBLE Picks en el flujo de la página y el resto vive en
// «Ver todos los Picks». La función queda para quien la llame y limpia el modo
// antiguo (clase, altura medida, aviso «Desliza…» y tabindex).
const FEED_VISIBLE=6;
function sizeFeedWindow(){
 const feed=$('cpFeed'),hint=$('cpFeedScrollHint');if(!feed)return;
 feed.classList.remove('ae-picks-feed-scrollable');
 feed.style.removeProperty('--ae-picks-feed-window-height');
 feed.removeAttribute('tabindex');
 if(hint)hint.hidden=true;
}
let historicRequest=0;
async function loadHistoricPick(){
 const target=$('aeHomePickHistoricPick');
 if(!target||!db)return;
 const seq=++historicRequest;
 const finishEntrance=window.camPageLoader?.begin?.();
 target.setAttribute('aria-busy','true');
 try{
  // Rank individual settled Picks across all time, independently of votes,
  // the active feed, monthly rankings and each author's accumulated score.
  const result=await db.from('ae_pick_feed').select('*')
   .eq('moderation_status','approved').eq('outcome','won').gt('result_points',0)
   .order('result_points',{ascending:false})
   .order('settled_at',{ascending:true}).order('created_at',{ascending:true})
   .order('id',{ascending:true}).limit(1);
  if(seq!==historicRequest)return;
  if(result.error)throw result.error;
  const pick=result.data?.[0];
  const section=$('aeHomePickHistoric');
  if(section)section.dataset.camContentState=pick?'ready':'empty';
  if(!pick){target.replaceChildren(el('p','Aún sin Picks puntuados.','ae-discovery-empty'));return;}
  // Presentation only: keep the same winning Pick and points from the query.
  // A stretched link opens the Pick; the author has an independent profile control.
  const winner=el('div',null,'ae-discovery-take cam-historic-record');
  winner.dataset.outcome=pick.outcome;
  const pickLink=el('a',null,'cam-historic-open');
  pickLink.href=link(pick.id);
  pickLink.setAttribute('aria-label','Leer el Pick histórico: '+(pick.title||'Publicación'));
  pickLink.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    open(pick.id);
  });
  winner.append(pickLink);

  const legs=Array.isArray(pick.legs)?pick.legs:[];
  const matches=[...new Set(legs.map(leg=>String(leg?.event||'').trim()).filter(Boolean))];
  const matchup=matches.length>1?'Combinada · '+ticketChoices(pick).length+' selecciones':matches[0]||pick.title||'Pick de la comunidad';
  // Orden: perfil arriba; el partido hace de título de las selecciones.
  const byline=el('div',null,'cam-historic-byline');
  const authorName='@'+String(pick.author||'Aficionado').replace(/^@+/,'');
  if(pick.user_id){
    const profile=button(authorName,()=>{
      if(typeof window.openAePublicProfile==='function')window.openAePublicProfile(pick.user_id);
    });
    profile.className='cam-historic-author cam-historic-profile';
    profile.setAttribute('aria-label','Ver perfil de '+authorName);
    profile.title='Ver perfil de '+authorName;
    byline.append(profile);
  }else{
    byline.append(el('span',authorName,'cam-historic-author'));
  }
  if(window.CamPickShare){
    const share=window.CamPickShare.button(pick);
    share.classList.add('cam-historic-share');
    // Icono de compartir del teléfono (flecha hacia arriba saliendo de la bandeja).
    share.querySelector('svg path')?.setAttribute('d','M12 3.5v11M7.5 8 12 3.5 16.5 8M6 12.5H5v7h14v-7h-1');
    byline.append(share);
  }
  winner.append(byline);
  const head=el('div',null,'cam-historic-head');
  head.append(el('strong',matchup,'ae-discovery-title cam-historic-match'));
  winner.append(head);
  winner.append(ticketRows(pick,true,{groupEvents:true,compactLabels:true}));

  // Datos compactos: momio, fecha y puntos. El resultado no se repite:
  // el Pick histórico siempre es un acierto.
  const facts=el('div',null,'cam-historic-facts');
  if(pick.american_odds!==null&&pick.american_odds!==undefined&&String(pick.american_odds).trim()!==''){
    const american=Number(pick.american_odds);
    const quota=el('span',null,'cam-historic-quota-chip');
    const value=Number.isFinite(american)?(american>0?'+':'')+american:String(pick.american_odds);
    quota.setAttribute('aria-label','Momio '+value);
    quota.append(el('strong',value,'cam-historic-quota-value'));
    facts.append(quota);
  }
  const details=el('span',null,'cam-historic-details');
  const eventDay=/^\d{4}-\d{2}-\d{2}$/.test(String(pick.event_date||''))
    ?new Date(pick.event_date+'T12:00:00Z').toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).replace(/\./g,'')
    :String(pick.event_date||'').trim();
  if(eventDay)details.append(el('time',eventDay,'cam-historic-date'));
  if(details.childNodes.length)facts.append(details);
  // Do not change the existing points element, value or score styling.
  const meta=el('span',null,'ae-discovery-meta');
  meta.append(el('span','+'+Number(pick.result_points).toLocaleString('es-ES',{maximumFractionDigits:2})+' puntos','ae-discovery-score'));
  facts.append(meta);
  winner.append(facts);
  target.replaceChildren(winner);
 }catch(error){
  if(seq!==historicRequest)return;
  const section=$('aeHomePickHistoric');if(section)section.dataset.camContentState='error';
  const retry=button('Reintentar',()=>void loadHistoricPick());
  target.replaceChildren(el('p','No se pudo cargar el Pick histórico.','ae-discovery-empty'),retry);
 }finally{if(seq===historicRequest)target.setAttribute('aria-busy','false');finishEntrance?.();}
}
async function load(){
 void loadHistoricPick();
 if(!db)return;const seq=++request;
 const finishEntrance=window.camPageLoader?.begin?.();
 try{
   const [feed,session]=await Promise.all([
     db.from('ae_pick_feed').select('*').in('moderation_status',['pending','approved']).gte('event_date',todayToronto()).eq('outcome','pending').order('created_at',{ascending:false}).order('id',{ascending:false}).range(0,limit-1),
     db.auth.getUser().catch(()=>({data:{user:null}}))
   ]);
   if(seq!==request)return;if(feed.error)throw feed.error;
   currentViewerId=session.data?.user?.id||null;
   const feedEl=$('cpFeed');
   // Picks moderno: los primeros Picks en el flujo de la página (sin scroll
   // propio); el resto en «Ver todos los Picks». El botón nunca se recrea.
   feedEl.replaceChildren(...(feed.data||[]).slice(0,FEED_VISIBLE).map(p=>card(p,false,false,currentViewerId,'stream')));
   feedEl.dataset.camMore=String(Math.max(0,(feed.data||[]).length-FEED_VISIBLE));
   sizeFeedWindow();
   $('cpStatus').textContent=feed.data?.length?'':'Aún sin Picks activos.';
   $('cpFeed').dataset.camContentState=feed.data?.length?'ready':'empty';
   const viewAll=$('cpViewAll');
   if(viewAll?.firstChild)viewAll.firstChild.textContent=feed.data?.length?'Ver todos los Picks ':'Ver historial ';
   loaded=true;
   await Promise.all([loadRanking(),loadModeration(),loadChefLists(),loadSettlement(),loadSettleHistory()]);
 }catch(e){if(seq!==request)return;$('cpFeed').dataset.camContentState='error';$('cpFeed').replaceChildren();sizeFeedWindow();$('cpStatus').textContent='No pudimos cargar los Picks. '+message(e);}
 finally{finishEntrance?.();}
}
let currentRank='month';
let currentWorstRank='month';
let worstRankingRequest=0;
function row(label,cls){const li=el('li',null,cls||'ae-cp-leader');li.append(el('span',label));return li;}
// Show exactly four ranking entries inside each scroll viewport, while retaining
// the full top ten. Actual row heights vary with screen width and font loading.
function sizeChefRankingWindows(){
 for(const id of ['cpLeaderboard','cpWorstLeaderboard']){
   const list=$(id);if(!list)return;
   const entries=Array.from(list.children).filter(e=>e.classList?.contains('ae-cp-leader')&&!e.classList?.contains('ae-cp-leader-empty'));
   const height=entries.slice(0,4).reduce((sum,item)=>sum+item.getBoundingClientRect().height,0);
   if(height>0)list.style.setProperty('--ae-four-chefs-height',Math.ceil(height)+'px');
   else list.style.removeProperty('--ae-four-chefs-height');
   list.tabIndex=entries.length>4?0:-1;
 }
}
const torontoMonth=date=>{
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit'}).formatToParts(new Date(date));
 const find=type=>parts.find(p=>p.type===type)?.value||'';
 return find('year')+'-'+find('month');
};
let voidResultCache=null;
// Ranking RPCs include voided Picks in total_resolved; a void must NOT count
// as a failed prediction when calculating win percentage. The public Picks
// feed exposes settled outcomes already, so no database permissions change.
async function voidCountsForPeriod(period){
 if(!voidResultCache||Date.now()-voidResultCache.at>30000){
   const pending=(async()=>{
     const results=[];
     for(let start=0;start<10000;start+=1000){
       const {data,error}=await db.from('ae_pick_feed').select('user_id,settled_at')
         .eq('moderation_status','approved').eq('outcome','void')
         .not('settled_at','is',null).order('settled_at',{ascending:false})
         .range(start,start+999);
       if(error)throw error;
       results.push(...(data||[]));
       if((data||[]).length<1000)break;
     }
     return results;
   })();
   voidResultCache={at:Date.now(),pending};
 }
 let voids;
 try{voids=await voidResultCache.pending;}
 catch(error){voidResultCache=null;throw error;}
 const counts=new Map(),thisMonth=torontoMonth(new Date());
 for(const pick of voids){
   if(period==='month'&&torontoMonth(pick.settled_at)!==thisMonth)continue;
   counts.set(pick.user_id,(counts.get(pick.user_id)||0)+1);
 }
 return counts;
}
function chefAccuracy(record,voids){
 if(!voids)return null;
 const decided=Math.max(0,Number(record.total_resolved||0)-(voids.get(record.user_id)||0));
 const correct=Math.max(0,Number(record.correct_picks||0));
 return decided>0?Math.round(100*correct/decided):null;
}
// Both Chef rankings show only the numeric accuracy percentage.
// Above 50% is a winning rate, below 50% is a losing rate; 50% and
// unavailable data remain neutral. The points figure is unchanged.
function chefRankingScore(record,voids){
 const label=el('strong',null,'ae-chef-score');
 const points=Number(record.points||0);
 label.append(el('span',(points>0?'+':'')+points.toFixed(2).replace('-','−'),'ae-chef-score-points '+(points>0?'is-positive':points<0?'is-negative':'is-neutral')));
 const accuracy=chefAccuracy(record,voids);
 const tone=accuracy===null?'is-unknown':accuracy>50?'is-positive':accuracy<50?'is-negative':'is-neutral';
 label.append(el('span',' · ','ae-chef-score-separator'));
 label.append(el('span',accuracy===null?'—':accuracy+'%','ae-chef-accuracy '+tone));
 return label;
}
// Link every Chef to a public profile and to an actual settled Pick
// from the selected period. Rankings aggregate Picks, so the Pick link
// selects a representative result without inventing a 1:1 relationship.
async function rankingRepresentativePicks(records,period,kind){
 const ids=[...new Set(records.map(x=>x.user_id).filter(Boolean))];
 const chosen=new Map();
 if(!ids.length)return chosen;
 const {data,error}=await db.from('ae_pick_feed')
   .select('id,user_id,title,outcome,result_points,settled_at,created_at')
   .in('user_id',ids).eq('moderation_status','approved').in('outcome',['won','lost'])
   .order('settled_at',{ascending:false}).limit(1000);
 if(error)return chosen;
 const month=torontoMonth(new Date());
 for(const p of data||[]){
   if(!p.id||!p.user_id||period==='month'&&(!p.settled_at||torontoMonth(p.settled_at)!==month))continue;
   const previous=chosen.get(p.user_id);
   const preferred=kind==='best'?'won':'lost';
   const relevance=q=>[
     q.outcome===preferred?1:0,
     kind==='best'?Number(q.result_points||0):-Number(q.result_points||0),
     new Date(q.settled_at||q.created_at).getTime()||0
   ];
   if(!previous){chosen.set(p.user_id,p);continue;}
   const now=relevance(p),old=relevance(previous);
   if(now[0]>old[0]||now[0]===old[0]&&
      (now[1]>old[1]||now[1]===old[1]&&now[2]>old[2]))chosen.set(p.user_id,p);
 }
 return chosen;
}
function chefRankingEntry(record,index,voids,kind,picks){
 const li=el('li',null,'ae-cp-leader'+(kind==='worst'?' ae-worst-chef-row':''));
 const name=record.username||'Aficionado';
 const person=el('div',null,'ae-chef-ranking-person');
 if(record.user_id){
   const profile=button(name,()=>{
     if(typeof window.openAePublicProfile==='function')window.openAePublicProfile(record.user_id);
   });
   profile.className='ae-take-name ae-chef-profile-link';
   profile.setAttribute('aria-label','Ver perfil y Picks de '+name);
   profile.title='Perfil de '+name;
   window.CamLeagues?.markAuthor(profile,record.user_id,'picks');
   person.append(profile);
 }else{
   person.append(el('span',name,'ae-take-name'));
 }
 const selected=picks.get(record.user_id);
 if(selected){
   const pick=el('a','Ver Pick','ae-chef-ranked-pick-link');
   const chevron=el('span','›','cam-chevron');
   chevron.setAttribute('aria-hidden','true');
   pick.append(chevron);
   pick.href=link(selected.id);
   pick.title=selected.title||'Abrir Pick del aficionado';
   pick.setAttribute('aria-label','Abrir Pick de '+name+': '+(selected.title||'Pronóstico'));
   pick.addEventListener('click',event=>{
     if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
     event.preventDefault();
     open(selected.id);
   });
   person.append(pick);
 }
 li.append(el('span',String(index+1),'ae-take-number'),
   person,chefRankingScore(record,voids));
 return li;
}
// Las dos tablas comparten la misma actualización para evitar resultados
 // mezclados cuando cambian los puntos o el periodo seleccionado.
 let chefRankingRequest=0;
 async function loadRanking(){
  const bestList=$('cpLeaderboard'),worstList=$('cpWorstLeaderboard');
  if(!bestList||!worstList||!db)return;
  const seq=++chefRankingRequest,bestPeriod=currentRank,worstPeriod=currentWorstRank;
  const [best, bestVoids, worstVoids]=await Promise.all([
    db.rpc('ae_pick_result_ranking',{p_period:bestPeriod}),
    voidCountsForPeriod(bestPeriod).catch(()=>null),
    voidCountsForPeriod(worstPeriod).catch(()=>null)
  ]);
  if(seq!==chefRankingRequest)return;
  if(best.error){
    bestList.replaceChildren(row('No fue posible cargar el ranking de resultados.','ae-cp-leader ae-cp-leader-empty'));
    worstList.replaceChildren(row('No fue posible cargar la clasificación de Peores Chefs.','ae-cp-leader ae-cp-leader-empty'));
    sizeChefRankingWindows();
    return;
  }
  // Primero seleccionamos el top 10 real. El ID (no el nombre) determina
  // quién debe quedar excluido de la clasificación de Peores Chefs.
  // A negative balance belongs in Peores Chefs, never in Mejores Chefs.
  const bestRecords=(best.data||[]).filter(record=>Number(record.points)>0).slice(0,10);
  const bestIds=new Set(bestRecords.map(record=>String(record.user_id||'')).filter(Boolean));
  // La exclusión se aplica EN SQL antes del LIMIT 10. Así entran los
  // siguientes usuarios elegibles, no sólo los primeros diez originales.
  const worst=await db.rpc('ae_pick_result_ranking_worst_eligible',{
    p_period:worstPeriod,
    p_excluded_user_ids:[...bestIds]
  });
  if(seq!==chefRankingRequest)return;
  const worstRecords=[];
  if(!worst.error){
    const used=new Set(bestIds);
    for(const record of worst.data||[]){
      const id=String(record.user_id||'');
      if(!id||used.has(id)||Number(record.points)>=0)continue;
      used.add(id);
      worstRecords.push(record);
      if(worstRecords.length>=10)break;
    }
  }
  const [bestPicks,worstPicks]=await Promise.all([
    rankingRepresentativePicks(bestRecords,bestPeriod,'best').catch(()=>new Map()),
    worst.error?Promise.resolve(new Map()):rankingRepresentativePicks(worstRecords,worstPeriod,'worst').catch(()=>new Map())
  ]);
  if(seq!==chefRankingRequest)return;
  // Reemplazar ambas tablas en una misma actualización sin duplicaciones
  // transitorias; no se cambia ningún punto ni elemento visual.
  bestList.replaceChildren();
  if(!bestRecords.length)bestList.append(row(bestPeriod==='month'?'Este mes todavía no hay resultados confirmados.':'Aún no hay pronósticos con resultados confirmados.','ae-cp-leader ae-cp-leader-empty'));
  bestRecords.forEach((record,index)=>bestList.append(chefRankingEntry(record,index,bestVoids,'best',bestPicks)));

  worstList.replaceChildren();
  if(worst.error){
    worstList.append(row('No fue posible cargar la clasificación de Peores Chefs.','ae-cp-leader ae-cp-leader-empty'));
  }else if(!worstRecords.length){
    worstList.append(row(worstPeriod==='month'?'Este mes todavía no hay usuarios elegibles para Peores Chefs.':'Aún no hay usuarios elegibles para Peores Chefs.','ae-cp-leader ae-cp-leader-empty'));
  }else{
    worstRecords.forEach((record,index)=>worstList.append(chefRankingEntry(record,index,worstVoids,'worst',worstPicks)));
  }
  sizeChefRankingWindows();
 }
 // Al recargar Peores Chefs también se actualiza primero Mejores Chefs.
 async function loadWorstRanking(){return loadRanking();}
 /* Clasificación editorial basada en votos netos reales, separada de los
   puntos de la liga semanal. Sólo pronósticos aprobados de esta semana. */
let chefRequest=0;
// The old Platos viewport was 255px tall with 85px rows. It cropped longer
// predictions and their votes. Fit precisely two COMPLETE variable-height rows.
const plateWindowObservers=new Map();
function sizePlateWindow(target){
 if(!target)return;
 plateWindowObservers.get(target)?.disconnect();
 plateWindowObservers.delete(target);
 const cards=Array.from(target.children).filter(card=>card.classList?.contains('cam-pick-unified'));
 target.style.removeProperty('--ae-plates-window-height');
 if(cards.length<=2)return;
 const measure=()=>{
   const visible=cards.slice(0,2);
   const height=visible[visible.length-1].getBoundingClientRect().bottom-visible[0].getBoundingClientRect().top;
   if(height>0)target.style.setProperty('--ae-plates-window-height',Math.ceil(height)+'px');
 };
 measure();
 if(typeof ResizeObserver!=='undefined'){
   const observer=new ResizeObserver(()=>requestAnimationFrame(measure));
   cards.slice(0,2).forEach(card=>observer.observe(card));
   plateWindowObservers.set(target,observer);
 }
}
// 14 nov 2026 (noche): en Inicio, «Picks de la comunidad» es UN carrusel. Primero el
// boleto, que explica qué es un Pick (la foto del parlay, votada por la comunidad); al
// lado, los rombos con dos accesos («Mejores platos →» y «Peores platos →») para que los
// dos se vean desde el principio; después hasta 5 mejores, el rótulo «Peores platos» y
// hasta 5 peores; al final, «Ver todos los Picks →». Los votos llevan ▲ verde o ▼ teja.
const HOME_PLATES=5;
const homePlates={best:null,worst:null};
// 18 nov 2026 · opción C «La comanda del Chef» (la gente no entendía el boleto): el parlay es
// el plato. Gorro de Chef (el mismo dibujo de «¿Eres Chef?») y «Cocina tu Pick»; el ejemplo es
// una comanda de cocina (papel crema con borde dentado, momio de cada selección en gris y el
// total combinado) y una línea invita a competir por el primer lugar. «Cocinar mi Pick ›» abre
// el mismo compositor que antes.
function homeChefHat(){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 160 112');
 svg.setAttribute('class','cam-home-parlay-hat');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 [['M47.6 72.2H112.4V99.2H47.6Z','is-fill'],
  ['M47.6 72.2C26 72.2 15.2 53.3 24.7 37.1C32.8 23.6 50.3 20.9 61.1 29C66.5 12.8 93.5 12.8 98.9 29C109.7 20.9 127.3 23.6 135.4 37.1C144.8 53.3 134 72.2 112.4 72.2',''],
  ['M47.6 72.2V99.2H112.4V72.2M47.6 83H112.4M66.5 72.2V53.3M93.5 72.2V53.3','']].forEach(([d,cls])=>{
  const path=document.createElementNS(ns,'path');
  path.setAttribute('d',d);
  if(cls)path.setAttribute('class',cls);
  svg.append(path);
 });
 return svg;
}
function homeParlayIntro(){
 const item=el('li',null,'cam-home-plate-intro');
 const card=el('section',null,'cam-home-parlay');
 card.setAttribute('aria-labelledby','camHomeParlayTitle');
 const head=el('div',null,'cam-home-parlay-head');
 const title=el('h4','Cocina tu Pick','cam-home-parlay-title');
 title.id='camHomeParlayTitle';
 head.append(homeChefHat(),title);
 // 18 nov 2026 (tarde): cada selección lleva su momio en gris y el total sale de combinarlos
 // (−150 y +125 → 1,667 × 2,25 = 3,75 → +275), como lo calcula una casa de apuestas.
 const legsData=[['Más de 49.5 · NE–DET',-150],['Más de 47.5 · KC–ATL',125]];
 const decimal=legsData.reduce((product,[,odds])=>product*(odds>0?1+odds/100:1+100/-odds),1);
 const combined=Math.round(decimal>=2?(decimal-1)*100:-100/(decimal-1));
 const odds=n=>(n>0?'+':'−')+Math.abs(n);
 const ticket=el('div',null,'cam-home-parlay-ticket');
 ticket.setAttribute('role','img');
 ticket.setAttribute('aria-label','Ejemplo de comanda: parlay de NFL con más de 49.5 puntos en Patriots contra Lions, momio '+odds(legsData[0][1])+', y más de 47.5 en Chiefs contra Falcons, momio '+odds(legsData[1][1])+'; momio total '+odds(combined));
 const paper=el('div',null,'cam-home-parlay-paper');
 const top=el('span',null,'cam-home-parlay-top');
 top.append(el('span','Comanda','cam-home-parlay-tag'),el('span','NFL · Parlay','cam-home-parlay-kind'));
 const legs=el('span',null,'cam-home-parlay-legs');
 legsData.forEach(([selection,price])=>{
  const row=el('span',null,'cam-home-parlay-leg');
  row.append(el('span',selection,'cam-home-parlay-selection'),el('span',odds(price),'cam-home-parlay-leg-odds'));
  legs.append(row);
 });
 const total=el('span',null,'cam-home-parlay-total');
 total.append(el('span','Momio total','cam-home-parlay-total-label'),el('span',odds(combined),'cam-home-parlay-odds'));
 paper.append(top,legs,total);
 ticket.append(paper);
 // Texto (18 nov, tarde, idea de Eduard): compartir la apuesta para pelear por el primer lugar.
 const lead=el('p','Comparte tu apuesta y pelea por el ','cam-home-parlay-lead');
 lead.append(el('strong','primer lugar','cam-home-parlay-best'),document.createTextNode(' de CAM Sports. Compite y demuestra que eres el mejor.'));
 const cta=el('button','Cocinar mi Pick ›','cam-home-parlay-cta');
 cta.type='button';
 card.append(head,ticket,lead,cta);
 // Toda la tarjeta abre el compositor (el botón es el control accesible).
 card.addEventListener('click',()=>{void openPickComposer();});
 item.append(card);
 return item;
}
function homeDiamond(){const d=el('span',null,'cam-home-plate-sep-diamond');d.setAttribute('aria-hidden','true');return d;}
function homeScrollTo(target,node){
 if(!node)return;
 const left=Math.max(0,target.scrollLeft+node.getBoundingClientRect().left-target.getBoundingClientRect().left-1);
 const calm=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 try{target.scrollTo({left,behavior:calm?'auto':'smooth'});}catch{target.scrollLeft=left;}
}
// Junto al boleto: un acceso por cada lista que tenga Picks (o una nota si aún no hay votos).
function homePlatesAccess(target,hasBest,hasWorst){
 const item=el('li',null,'cam-home-plate-sep cam-home-plate-access');
 const box=el('div',null,'cam-home-plate-sep-link');
 box.append(homeDiamond());
 const go=(text,kind,selector)=>{
  const b=el('button',null,'cam-home-plate-jump is-'+kind);
  b.type='button';
  const arrow=el('span','→','cam-home-plate-sep-arrow');arrow.setAttribute('aria-hidden','true');
  b.append(el('span',text,'cam-home-plate-sep-text'),arrow);
  b.addEventListener('click',()=>homeScrollTo(target,target.querySelector(selector)));
  box.append(b);
 };
 if(hasBest)go('Mejores platos','best','.cam-home-plate-row.is-best');
 if(hasWorst)go('Peores platos','worst',hasBest?'.cam-home-plate-label':'.cam-home-plate-row.is-worst');
 if(!hasBest&&!hasWorst)box.append(el('span','Aún sin votos esta semana','cam-home-plate-sep-text'));
 box.append(homeDiamond());
 item.append(box);
 return item;
}
// Rótulo entre los mejores y los peores (no es un botón).
function homePlatesLabel(){
 const item=el('li',null,'cam-home-plate-sep cam-home-plate-label');
 const box=el('div',null,'cam-home-plate-sep-link');
 box.append(homeDiamond(),el('span','Peores platos','cam-home-plate-sep-text'),homeDiamond());
 item.append(box);
 return item;
}
function homePlatesMore(){
 const item=el('li',null,'cam-home-plate-sep cam-home-plate-more');
 const b=el('button',null,'cam-home-plate-sep-link');
 b.type='button';
 const arrow=el('span','→','cam-home-plate-sep-arrow');arrow.setAttribute('aria-hidden','true');
 b.append(homeDiamond(),el('span','Ver todos los Picks','cam-home-plate-sep-text'),arrow,homeDiamond());
 b.addEventListener('click',()=>{if(typeof window.filterByCategory==='function')window.filterByCategory('Picks');});
 item.append(b);
 return item;
}
function homePlateRow(p,kind){
 // Reuse the history card's structure, without a result badge or outcome data.
 const item=el('li',null,'cam-home-plate-row ae-pick-history-entry is-'+kind);
 item.dataset.pickId=p.id;
 const first=p.legs?.[0];
 const match=first?.event||p.title;
 const prediction=window.camPickChoiceText(first?.selection||p.title,first?.sport);
 const read=el('a',null,'cam-home-plate-open ae-pick-history-card');
 read.href=link(p.id);read.setAttribute('aria-label',(kind==='best'?'Mejor plato':'Peor plato')+'. Abrir Pick de '+(p.author||'Aficionado')+': '+match+'. '+prediction);
 read.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
  event.preventDefault();open(p.id);
 });
 const top=el('div',null,'ae-pick-history-card-top');
 top.append(el('span','@'+String(p.author||'Aficionado').replace(/^@+/,''),'ae-pick-history-user'));
 const content=el('div',null,'ae-pick-history-card-content');
 content.append(el('strong',match,'ae-pick-history-match'),el('span',prediction,'ae-pick-history-prediction'));
 const count=ticketChoices(p).length;
 if(count>1)content.append(el('small','Combinada · '+count+' selecciones','ae-pick-history-multiple'));
 const figures=el('div',null,'cam-home-plate-figures ae-pick-history-card-bottom');
 const odds=el('span',p.american_odds==null?'—':(Number(p.american_odds)>0?'+':'')+p.american_odds,'ae-pick-history-odds');
 odds.setAttribute('aria-label','Momio '+odds.textContent);
 const score=Number(p.score||0),size=Math.abs(score),word=size===1?' voto':' votos';
 const votes=el('small',null,'cam-home-plate-votes '+(score<0?'is-down':'is-up'));
 const mark=el('span',score<0?'▼':'▲','cam-home-plate-vote-mark');mark.setAttribute('aria-hidden','true');
 votes.append(mark,document.createTextNode(' '+size+word));
 votes.setAttribute('aria-label',(score>0?'+':score<0?'−':'')+size+word);
 figures.append(odds,votes);
 read.append(top,content,figures);item.append(read);
 return item;
}
// Home uses the same weekly vote ranking and refresh, without another query.
// Each list arrives on its own; the carousel is painted with whatever is known.
function paintHomePlateList(result,kind){
 homePlates[kind]=result||null;
 const target=$('camHomeBestPlates');
 if(!target)return;
 const best=Array.isArray(homePlates.best?.data)?homePlates.best.data.slice(0,HOME_PLATES):[];
 const worst=Array.isArray(homePlates.worst?.data)?homePlates.worst.data.slice(0,HOME_PLATES):[];
 const failed=Boolean(homePlates.best?.error||homePlates.worst?.error);
 const items=[homeParlayIntro(),homePlatesAccess(target,best.length>0,worst.length>0)];
 best.forEach(p=>items.push(homePlateRow(p,'best')));
 if(worst.length&&best.length)items.push(homePlatesLabel());
 worst.forEach(p=>items.push(homePlateRow(p,'worst')));
 if(failed){
  const retry=button('Reintentar',()=>loadChefLists());
  const empty=el('li','No se pudo cargar la clasificación. ','cam-home-plate-empty');
  empty.append(retry);items.push(empty);
 }
 if(best.length||worst.length)items.push(homePlatesMore());
 target.replaceChildren(...items);
 target.dataset.camContentState=failed?'error':(best.length||worst.length)?'ready':'empty';
}
function paintChefList(id,result,kind){
 paintHomePlateList(result,kind);
 const target=$(id);
 if(!target)return;
 plateWindowObservers.get(target)?.disconnect();
 plateWindowObservers.delete(target);
 target.style.removeProperty('--ae-plates-window-height');
 target.replaceChildren();
 // Reset de carrusel si la lista queda vacía o falla la carga.
 target.classList.remove('ae-chef-scroll');
 target.removeAttribute('tabindex');
 target.onscroll=null;
 const oldHint=target.closest('.ae-chef-board')?.querySelector('.ae-chef-scroll-note');
 if(oldHint)oldHint.hidden=true;
 const oldMore=target.closest('.ae-chef-board')?.querySelector(':scope > .cam-platos-more');
 if(oldMore)oldMore.hidden=true;
 const good=kind==='best';
 if(result?.error){
   target.dataset.camContentState='error';
   target.append(row('No se pudo cargar esta clasificación.','ae-chef-empty'));
   return;
 }
 const picks=Array.isArray(result?.data)?result.data:[];
 target.dataset.camContentState=picks.length?'ready':'empty';
 if(!picks.length){
   target.append(row('Aún sin votos esta semana.','ae-chef-empty'));
   return;
 }
 // Picks moderno: ranking de una línea por Pick, sin scroll propio. Se ven
 // PLATOS_VISIBLE y «Ver los N» despliega el resto en el sitio.
 target.classList.add('cam-platos-list');
 target.classList.remove('is-expanded');
 target.setAttribute('aria-label',(good?'Mejores platos':'Peores platos')+' de la semana, '+picks.length+(picks.length===1?' Pick':' Picks'));
 // Keep the server's score order; only replace the visual renderer.
 picks.forEach((p,i)=>target.append(plateRow(p,i)));
 const board=target.closest('.ae-chef-board');
 let more=board?.querySelector(':scope > .cam-platos-more');
 if(board&&!more){
   more=button('',()=>{
     const open=!target.classList.contains('is-expanded');
     target.classList.toggle('is-expanded',open);
     more.setAttribute('aria-expanded',String(open));
     more.textContent=open?'Ver menos':more.dataset.label;
   });
   more.className='cam-platos-more';
   more.setAttribute('aria-controls',id);
   board.append(more);
 }
 if(more){
   more.dataset.label='Ver los '+picks.length;
   more.textContent=more.dataset.label;
   more.setAttribute('aria-expanded','false');
   more.hidden=picks.length<=PLATOS_VISIBLE;
 }
}
async function loadChefLists(){
 const seq=++chefRequest;
 // Platos rank community votes from the current publication week. Keep the vote
 // ranking after an event closes: resolving the Pick must not erase its votes.
 const query=()=>db.from('ae_pick_feed').select('*')
   .in('moderation_status',['pending','approved']).eq('is_current_week',true);
 try{
   const [best,worst]=await Promise.all([
     query().gt('score',0).order('score',{ascending:false})
       .order('upvotes',{ascending:false}).order('created_at',{ascending:true}).order('id',{ascending:true}).limit(15),
     query().lt('score',0).order('score',{ascending:true})
       .order('downvotes',{ascending:false}).order('created_at',{ascending:true}).order('id',{ascending:true}).limit(15)
   ]);
   if(seq!==chefRequest)return;
   paintChefList('picksPopular',best,'best');
   paintChefList('picksQuestioned',worst,'worst');
 }catch(e){
   if(seq!==chefRequest)return;
   const failure={error:e};
   paintChefList('picksPopular',failure,'best');
   paintChefList('picksQuestioned',failure,'worst');
 }
}
async function loadModeration(){
 const area=$('cpModeration');if(!area)return;
 const admin=typeof currentAdmin!=='undefined'&&Boolean(currentAdmin);
 area.hidden=!admin;if(!admin)return;
 const q=await db.from('ae_pick_feed').select('*').eq('moderation_status','pending').order('created_at',{ascending:true}).limit(100);
 const target=$('cpPending');target.replaceChildren();
 if(q.error){target.append(el('p','Error al cargar cuotas pendientes.'));return;}
 if(!q.data?.length){target.append(el('p','No hay cuotas pendientes.'));return;}
 for(const p of q.data){
   const n=el('article',null,'ae-cp-moderate');
   n.append(el('strong',p.title),el('p',p.author+' · '+(Number(p.american_odds)>0?'+':'')+p.american_odds));
   for(const leg of p.legs||[])n.append(el('p',leg.event+' · '+leg.selection+' · '+leg.odds));
   for(const [approve,text] of [[true,'Aceptar cuota'],[false,'Rechazar cuota']]){
     const b=button(text,async()=>{
       if(!confirm('¿'+text+' de este Pick?'))return;
       b.disabled=true;
       const result=await db.rpc('ae_moderate_community_pick',{p_pick_id:p.id,p_approve:approve});
       $('cpAdminStatus').textContent=result.error?message(result.error):approve?'Pick aprobado. Los votos y comentarios siguen abiertos.':'Cuota rechazada: el Pick deja de ser público.';
     if(!result.error)document.dispatchEvent(new Event('ae:picks-updated'));
       await load();
     });n.append(b);
   }
   target.append(n);
 }
}
async function loadSettlement(){
 const area=$('cpSettleList');if(!area)return;
 const admin=typeof currentAdmin!=='undefined'&&Boolean(currentAdmin);
 area.replaceChildren();
 if(!admin)return;
 const r=await db.from('ae_pick_feed').select('*').eq('moderation_status','approved')
   .eq('outcome','pending').or('event_date.lte.'+todayToronto()+',event_date.is.null')
   .order('created_at',{ascending:true}).limit(100);
 if(r.error){area.append(el('p','No pudimos cargar los resultados pendientes. '+message(r.error)));return;}
 if(!r.data?.length){area.append(el('p','No hay resultados que necesiten tu revisión.'));return;}
 const checks=new Map();
 try{
  const c=await db.from('ae_pick_settlement_checks').select('pick_id,status,suggested_outcome,reason,last_checked_at').in('pick_id',r.data.map(p=>p.id));
  for(const row of c.data||[])checks.set(row.pick_id,row);
 }catch{}
 const labels={won:'Acertó',lost:'Falló',void:'Anulado'};
 // Lo que la verificación automática todavía puede confirmar no se muestra al admin.
 // Solo quedan: los que necesitan revisión, los antiguos sin fecha y, como red de
 // seguridad si la verificación se detiene, los que llevan más de 3 días esperando.
 const stale=shiftDay(todayToronto(),-3);
 const needsAdmin=p=>!p.event_date||checks.get(p.id)?.status==='needs_review'||p.event_date<=stale;
 const review=r.data.filter(needsAdmin),waiting=r.data.length-review.length;
 if(!review.length)area.append(el('p','No hay resultados que necesiten tu revisión.'));
 if(waiting)area.append(el('p',waiting===1?'1 Pick en espera: la verificación automática lo confirmará cuando termine el partido.':waiting+' Picks en espera: la verificación automática los confirmará cuando terminen los partidos.','ae-pick-settle-waiting'));
 for(const p of review){
  const entry=el('article',null,'ae-pick-settle-entry');
  const check=checks.get(p.id);
  entry.append(el('strong',p.title),el('small',p.author+' · '+(p.event_date?'Evento '+p.event_date:'Pick antiguo sin fecha · verifica que terminó')+' · '+p.american_odds));
  for(const leg of p.legs||[])entry.append(el('p',leg.event+' · '+leg.selection));
  const auto=el('p',check?.status==='needs_review'?'Necesita tu revisión: '+(check.reason||'resultado no concluyente.')+(check.suggested_outcome?' Sugerencia: '+labels[check.suggested_outcome]+'.':''):check?.status==='waiting'?'Verificación automática: '+(check.reason||'esperando el resultado oficial.'):'Verificación automática pendiente: se revisará en las próximas horas.','ae-pick-settle-auto');
  auto.dataset.state=check?.status||'queued';entry.append(auto);
  for(const [outcome,label] of [['won','Acertó'],['lost','Falló'],['void','Anulado']]){
   const b=button(label,async()=>{
    if(!confirm('¿Verificaste el resultado oficial '+(p.event_date?'del evento '+p.event_date:'de este Pick antiguo sin fecha')+'? Confirmar '+label+' para '+p.title+'. Los puntos afectarán el ranking del mes actual. Esta acción es definitiva.'))return;
    b.disabled=true;
    try{
     const r=await db.rpc('ae_pick_settle_result',{p_pick_id:p.id,p_outcome:outcome});
     if(r.error)throw r.error;
     $('cpAdminStatus').textContent='Resultado verificado: '+label+' · '+Number(r.data||0).toFixed(2)+' pts.';
     await load();
    }catch(e){$('cpAdminStatus').textContent=message(e);}
    finally{b.disabled=false;}
   });entry.append(b);
  }
  area.append(entry);
 }
}
function shiftDay(day,days){return new Date(Date.parse(day+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);}
let settleHistoryRequest=0;
async function loadSettleHistory(){
 const area=$('cpSettleHistory');if(!area)return;
 const seq=++settleHistoryRequest;
 const current=()=>seq===settleHistoryRequest&&area.isConnected&&$('cpSettleHistory')===area;
 const failure=error=>{if(current())area.replaceChildren(el('p','No pudimos cargar el historial. '+message(error),'ae-pick-history-empty'));};
 area.setAttribute('aria-busy','true');
 try{
 // Apply the 40-card limit AFTER filtering on the server: future active Picks
 // must not displace approved, resolved Picks from the public history.
 // Overdue Picks awaiting an official result remain in the same history.
 const r=await db.from('ae_pick_feed').select('id,title,author,event_date,american_odds,outcome,settled_at,result_points,legs')
    .eq('moderation_status','approved')
    .or('outcome.in.(won,lost,void),and(outcome.eq.pending,event_date.lte.'+todayToronto()+')')
    .order('event_date',{ascending:false,nullsFirst:false})
    .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(40);
 if(!current())return;
 if(r.error){failure(r.error);return;}
 const seen=new Set();
 const rows=(r.data||[]).filter(p=>{if(!p.id||seen.has(p.id)||p.outcome==='pending'&&(!p.event_date||p.event_date>todayToronto()))return false;seen.add(p.id);return true;}).slice(0,40);
 if(!rows.length){area.replaceChildren(el('p','Todavía no hay Picks finalizados.','ae-pick-history-empty'));return;}
 const auto=new Set();
 // Verification details are private to editors; public history uses the
 // confirmed outcome already returned by the public feed.
 if(typeof currentAdmin!=='undefined'&&Boolean(currentAdmin))try{
  const c=await db.from('ae_pick_settlement_checks').select('pick_id').eq('status','settled').in('pick_id',rows.map(p=>p.id));
  for(const row of c.data||[])auto.add(row.pick_id);
 }catch{}
 if(!current())return;
 const labels={won:'Acertado',lost:'Fallado',void:'Anulado',pending:'Pendiente de calificación'};
 const list=el('ol',null,'ae-pick-history-list ae-pick-history-grid');
 list.tabIndex=0;
 list.setAttribute('aria-label','Historial de Picks finalizados, ordenado por fecha del evento de más reciente a más antiguo');
 const when=t=>t?new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'short',timeZone:'America/Toronto'}).replace('.',''):'';
 const odds=v=>v==null?'—':(Number(v)>0?'+':'')+v;
 for(const p of rows){
  const li=el('li',null,'ae-pick-history-entry');
  li.dataset.outcome=p.outcome;
  li.dataset.pickId=p.id;
  const legs=Array.isArray(p.legs)?p.legs:[];
  const first=legs[0]||{};
  const match=String(first.event||p.title||'Partido sin especificar').trim();
  const prediction=window.camPickChoiceText(first.selection||'',first.sport)||(legs.length?'Consultar pronóstico':'Ver pronóstico completo');
  const selections=legs.reduce((total,leg)=>total+Math.max(1,splitPickSelections(leg.selection).length),0);
  const entry=el('a',null,'ae-pick-history-card');
  entry.href=link(p.id);
  entry.setAttribute('aria-label','Abrir Pick de '+(p.author||'Aficionado')+': '+match+'. '+prediction+'. '+labels[p.outcome]);
  entry.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
   event.preventDefault();
   open(p.id);
  });
  const top=el('div',null,'ae-pick-history-card-top');
  top.append(
   el('span','@'+String(p.author||'Aficionado').replace(/^@+/,''),'ae-pick-history-user'),
   el('span',labels[p.outcome],'ae-pick-history-badge')
  );
  const content=el('div',null,'ae-pick-history-card-content');
  content.append(el('strong',match,'ae-pick-history-match'));
  content.append(el('span',prediction,'ae-pick-history-prediction'));
  // Pie de una sola línea: cuota · combinada · fecha (la del resultado o, si
  // aún no lo hay, la del partido con el mismo formato «8 nov»).
  const bottom=el('div',null,'ae-pick-history-card-bottom');
  const quota=el('span',odds(p.american_odds),'ae-pick-history-odds');
  quota.setAttribute('aria-label','Momio '+odds(p.american_odds));
  bottom.append(quota);
  if(selections>1)bottom.append(el('span',selections+' selecciones','ae-pick-history-multiple'));
  bottom.append(el('span',when(p.settled_at)||(p.event_date?when(p.event_date+'T12:00:00Z'):''),'ae-pick-history-date'));
  if(p.outcome==='won'&&p.result_points!=null)
   bottom.append(el('span','+'+Number(p.result_points).toFixed(2)+' pts','ae-pick-history-points'));
  const source=el('small',p.outcome==='pending'?'A la espera de verificación':auto.has(p.id)?'Verificado automáticamente':'Resultado confirmado','ae-pick-history-source');
  entry.append(top,content,bottom,source);
  li.append(entry);
  list.append(li);
 }
 const frame=el('div',null,'ae-pick-history-frame');
 frame.append(list);
 const sync=()=>frame.classList.toggle('is-end',list.scrollTop+list.clientHeight>=list.scrollHeight-4);
 list.addEventListener('scroll',sync,{passive:true});
 // Reemplazar de una vez evita duplicados al concurrir las actualizaciones.
 area.replaceChildren(frame);
 requestAnimationFrame(sync);
 }catch(error){failure(error);}
 finally{if(current())area.setAttribute('aria-busy','false');}
}
window.updateAePicksAdmin=()=>Promise.all([loadModeration(),loadSettlement(),loadSettleHistory()]);

function field(label,type='text'){const wrap=el('label',label);const input=el(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;input.required=true;wrap.append(input);return {wrap,input};}
function buildComposer(){
 const form=$('cpForm'),rows=[];
 let capture=null;
 const eventDay=field('Fecha del evento','text'),explanation=field('Descripción','textarea');
 eventDay.input.name='event_date';eventDay.input.defaultValue='';eventDay.input.readOnly=true;eventDay.input.setAttribute('aria-readonly','true');eventDay.input.placeholder='Se detectará al leer el boleto';
 eventDay.wrap.className='cp-compose-date';
 const dateHint=el('small','La fecha se asigna automáticamente al leer el evento. No es editable.','cp-compose-hint');dateHint.id='cpEventDateHint';eventDay.input.setAttribute('aria-describedby',dateHint.id);eventDay.wrap.append(dateHint);
 eventDay.input.max=new Date(Date.parse(todayToronto()+'T12:00:00Z')+180*86400000).toISOString().slice(0,10);
 explanation.input.name='explanation';explanation.input.required=false;explanation.input.maxLength=300;
 explanation.input.placeholder='¿Por qué te gusta este pick? (opcional)';
 explanation.wrap.className='cp-compose-description';
 explanation.wrap.firstChild.textContent='Añade un comentario (opcional)';
 const descriptionCount=el('small','0/300','cp-compose-description-count');explanation.wrap.append(descriptionCount);
 explanation.input.addEventListener('input',()=>{descriptionCount.textContent=explanation.input.value.length+'/300';});
 const legs=el('div',null,'cp-legs'),output=el('output','','cp-compose-summary');legs.hidden=true;
 const preview=el('section',null,'cp-compose-preview');preview.hidden=true;preview.setAttribute('aria-labelledby','cpPreviewTitle');
 const previewTitle=el('h3','Tu apuesta, lista para revisar');previewTitle.id='cpPreviewTitle';
 previewTitle.tabIndex=-1;
 const changeCapture=button('Cambiar captura',()=>capture?.clear());changeCapture.className='cp-compose-change-capture';
 const previewNote=el('p','Revisa estos datos antes de publicar.','cp-compose-hint');
 const previewLegs=el('div',null,'cp-compose-preview-legs'),previewTotal=el('p','','cp-compose-preview-total');
 // Apuestas sencillas: cada una se revisa en una línea y se publica como un Pick propio.
 const singlesList=el('ol',null,'cp-singles');
 preview.append(previewTitle,changeCapture,previewNote,singlesList,previewLegs,previewTotal);singlesList.hidden=true;
 let previewKey='',originalBeforeBoost=false,captureReadings=[],singles=null;
 const validDay=value=>{const stamp=Date.parse(value+'T12:00:00Z');return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value&&value>=todayToronto()&&value<=eventDay.input.max;};
 const signed=n=>(n>0?'+':'')+n;
 function renderSingles(){
  singlesList.replaceChildren(...singles.map(item=>{
   const r=item.reading,li=el('li',null,'cp-single');li.dataset.state=item.done?'done':item.include?'on':'off';
   const pick=el('input');pick.type='checkbox';pick.checked=item.include;pick.disabled=item.done||r.odds<100;
   pick.setAttribute('aria-label','Publicar '+r.event+' · '+r.selection);
   pick.addEventListener('change',()=>{item.include=pick.checked;li.dataset.state=item.include?'on':'off';day.required=item.include;day.disabled=!item.include;calculate();});
   const copy=el('div',null,'cp-single-copy');
   copy.append(el('strong',r.event,'cp-single-match'),el('small',r.selection,'cp-single-choice'));
   if(item.done)copy.append(el('small','Publicado','cp-single-note'));
   else if(r.odds<100)copy.append(el('small','Momio menor a +100: no puntúa como Pick.','cp-single-note'));
   const day=el('input');day.type='date';day.className='cp-single-date';day.min=todayToronto();day.max=eventDay.input.max;day.value=item.date;day.required=item.include&&!item.done;day.disabled=item.done||r.odds<100||!item.include;
   day.setAttribute('aria-label','Fecha del partido '+r.event);
   day.addEventListener('input',()=>{item.date=day.value;calculate();});
   const when=el('label',null,'cp-single-when');when.append(el('span',r.sport||'Otros'),day);
   const label=el('label',null,'cp-single-row');label.append(pick,copy);
   li.append(label,el('span',signed(r.odds),'cp-single-odds'),when);return li;
  }));
 }
 output.setAttribute('aria-live','polite');
 const status=el('p','','cp-status');status.setAttribute('role','status');
 function values(){return rows.map(r=>({sport:r.sport.input.value.trim(),event:r.event.input.value.trim(),selection:r.selection.input.value.trim(),odds:Number(r.odds.input.value)}));}
 function validEventDate(){
  const value=eventDay.input.value,stamp=Date.parse(value+'T12:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value&&value>=todayToronto()&&value<=eventDay.input.max;
 }
 function calculate(){
  if(singles){
   preview.hidden=form.dataset.imported!=='true';previewTotal.hidden=true;
   const chosen=singles.filter(s=>s.include&&!s.done);
   const ready=chosen.length>0&&chosen.every(s=>s.reading.odds>=100&&validDay(s.date))&&!!capture?.hasImport();
   output.textContent=chosen.length===1?'1 Pick seleccionado':chosen.length+' Picks seleccionados';
   if(!posting)submit.textContent=chosen.length>1?'Publicar '+chosen.length+' Picks':'Publicar Pick';
   submit.disabled=!ready||posting;submit.dataset.ready=String(ready&&!posting);
   footerHint.textContent=ready?'Se publicará un Pick por cada apuesta marcada. Al publicar confirmas que hiciste estas apuestas.':chosen.length?'Elige la fecha del partido de cada apuesta marcada.':'Marca al menos una apuesta para publicar.';
   return ready;
  }
  const picks=values(),valid=picks.every(l=>Number.isInteger(l.odds)&&Math.abs(l.odds)>=100&&Math.abs(l.odds)<=100000);
  const decimal=picks.reduce((v,l)=>v*(l.odds>0?1+l.odds/100:1+100/Math.abs(l.odds)),1);
  const total=capture?.getTotal();
  const american=total?.american??(decimal>=2?Math.round((decimal-1)*100):-Math.round(100/(decimal-1)));
  output.textContent=valid?'Momio total · '+(american>0?'+':'')+american:'Importa una captura para leer el momio';
  preview.hidden=form.dataset.imported!=='true';
  const key=JSON.stringify({picks,american,originalBeforeBoost,captureReadings});
  if(!preview.hidden&&key!==previewKey){
   previewKey=key;
   previewNote.textContent=originalBeforeBoost?'Partido, pronóstico y momio original, sin profit boost, leídos de tu captura.':'Partido, pronóstico y momio leídos de tu captura.';
   previewLegs.replaceChildren(...picks.map((pick,index)=>{
    const entry=el('div',null,'cp-compose-preview-leg');
    if(picks.length>1)entry.append(el('h4','Selección '+(index+1)));
    const receipt=captureReadings[index];
    const glance=el('div',null,'cp-compose-ticket-head');
    glance.append(el('span',pick.sport+(receipt?.selectionCount?' · '+receipt.selectionCount+' pronósticos':''),'cp-compose-ticket-sport'),el('strong',pick.event,'cp-compose-ticket-match'));
    entry.append(glance);
    if(receipt?.selectionCount>1){
     const choices=el('ul',null,'cp-compose-ticket-choices');
     const selections=/^\d+\./.test(pick.selection)?pick.selection.split(/\s+\/\s+(?=\d+\.\s)/):pick.selection.split(' + ');
     choices.append(...selections.map(text=>el('li',text)));
     entry.append(choices);
    }
    const details=el('dl');
    for(const [label,value] of [['Deporte',pick.sport],['Partido',pick.event],['Pronóstico',pick.selection],['Momio',(pick.odds>0?'+':'')+pick.odds]]){
     const item=el('div');item.append(el('dt',label),el('dd',value));details.append(item);
    }
    if(Number.isFinite(receipt?.wager)||Number.isFinite(receipt?.payout)){
     for(const [label,value] of [['Apuesta',receipt?.wager],['Pago potencial',receipt?.payout]]){
      if(!Number.isFinite(value))continue;
      const item=el('div',null,'cp-compose-ticket-amount');item.append(el('dt',label),el('dd','$'+Number(value).toFixed(2)));details.append(item);
     }
    }
    entry.append(details);return entry;
   }));
   previewTotal.hidden=picks.length<2;
   previewTotal.textContent='Momio total de la combinada · '+(american>0?'+':'')+american;
  }
  const ready=valid&&decimal>=2&&!!capture?.hasImport()&&validEventDate();
  submit.disabled=!ready||posting;
  submit.dataset.ready=String(ready&&!posting);
  footerHint.textContent=ready?'Al publicar confirmas que hiciste esta apuesta y revisaste la fecha y el pronóstico.':form.dataset.imported==='true'?'Elige la fecha del partido para poder publicar.':'Disponible cuando termine de leerse una captura válida.';
  return valid&&decimal>=2;
 }
 function addRow(){
  if(rows.length>=2)return;
  const box=el('fieldset',null,'cp-compose-selection');box.append(el('legend','Selección '+(rows.length+1)));
  const row={box};
  for(const [key,label,placeholder] of [['sport','Deporte','Ej. NFL, fútbol, NBA…'],['event','Partido','Ej. Bengals vs Browns'],['selection','Tu pronóstico','Ej. Bengals gana'],['odds','Cuota americana','Ej. +150']]){
   row[key]=field(label);const input=row[key].input;
   input.name=key+'_'+rows.length;input.type='hidden';input.autocomplete='off';
   input.maxLength=key==='odds'?7:key==='selection'?2000:key==='sport'?40:640;
   row[key].wrap.className='cp-compose-'+key;
   input.readOnly=true;input.setAttribute('aria-readonly','true');
   box.append(row[key].wrap);
  }
  rows.push(row);legs.append(box);calculate();
 }
 const analysis=el('div',null,'cp-compose-analysis');analysis.append(explanation.wrap);
 const footer=el('footer',null,'cp-compose-footer');
 const submit=el('button','Publicar Pick');submit.type='submit';submit.disabled=true;
 const footerHint=el('small','Disponible cuando termine de leerse una captura válida.','cp-compose-hint');footerHint.id='cpPublishHint';submit.setAttribute('aria-describedby','cpPublishHint');
 footer.append(output,submit,footerHint,status);
 preview.append(eventDay.wrap,analysis);
 form.append(legs,preview,footer);addRow();
 function applyImport(imported){
  const all=imported?.readings||[];
  singles=imported?.singles?all.map((reading,index)=>({reading,index,include:reading.odds>=100,done:false,date:reading.eventDate||imported.eventDate||''})):null;
  // En modo sencillos las filas ocultas guardan solo la primera apuesta (huella de la captura).
  const data=singles?all.slice(0,1):all;
  originalBeforeBoost=data.some(reading=>reading.originalBeforeBoost);captureReadings=data;
  form.dataset.singles=String(!!singles);eventDay.wrap.hidden=!!singles;eventDay.input.required=!singles;
  previewLegs.hidden=!!singles;singlesList.hidden=!singles;if(singles)renderSingles();else singlesList.replaceChildren();
  while(rows.length>Math.max(1,data.length))rows.pop().box.remove();
  while(rows.length<data.length)addRow();
  rows.forEach((row,i)=>{for(const key of ['sport','event','selection','odds'])row[key].input.value=data[i]?(key==='sport'?(data[i][key]||'Otros'):key==='odds'?(data[i].odds>0?'+':'')+data[i].odds:data[i][key]):'';});
  // Si la captura no muestra la fecha, la persona la elige; si se detectó, queda bloqueada.
  const manualDate=!!imported&&!imported.eventDate;
  eventDay.input.readOnly=!manualDate;eventDay.input.type=manualDate?'date':'text';
  eventDay.input.min=manualDate?todayToronto():'';
  if(manualDate)eventDay.input.removeAttribute('aria-readonly');else eventDay.input.setAttribute('aria-readonly','true');
  eventDay.input.placeholder=manualDate?'Elige la fecha del partido':'Se detectará al leer el boleto';
  eventDay.wrap.dataset.manual=String(manualDate);
  eventDay.input.value=imported?.eventDate||'';
  const dateMessages={exact:'Fecha del evento detectada automáticamente en la captura.',weekday_placed:'Fecha calculada a partir del día del evento y de la apuesta. Si no coincide, sube una captura con la fecha completa.',weekday_estimated:'Fecha estimada a partir del día de la semana. Si no coincide, sube una captura que muestre el día exacto.',last_event:'Combinada: fecha del último partido detectado automáticamente.'};
  dateHint.textContent=imported?.eventDate?(dateMessages[imported.dateSource]||'Fecha del evento detectada automáticamente.'):'No pudimos leer la fecha en la captura. Elige la fecha del partido (hoy o hasta 180 días).';
  form.dataset.imported=String(!!imported);
  form.dataset.captureStep=imported?'review':'capture';
  $('cpComposeTitle').textContent=singles?'Revisa tus Picks':imported?'Revisa tu Pick':'Prepara tu Pick';
  previewTitle.textContent=singles?singles.length+' apuestas sencillas':'Tu apuesta, lista para revisar';
  if(singles)previewNote.textContent='Cada apuesta se publica como un Pick propio. Desmarca las que no quieras publicar y revisa la fecha de cada partido.';
  $('cpComposeIntro').hidden=!!imported;
  preview.hidden=!imported;
  if(!imported){previewKey='';previewLegs.replaceChildren();}
  calculate();
 }
 async function publishSingles(){
  if(!capture?.hasImport()){status.textContent='Primero sube una captura y espera a que termine la lectura.';return;}
  const chosen=singles.filter(s=>s.include&&!s.done);
  if(!chosen.length){status.textContent='Marca al menos una apuesta para publicar.';return;}
  if(chosen.some(s=>!validDay(s.date))){status.textContent='Elige la fecha de cada partido: entre hoy y los próximos 180 días.';return;}
  posting=true;submit.disabled=true;
  const closer=$('cpComposeClose');if(closer)closer.disabled=true;
  status.textContent='';let published=0;
  try{
   const user=await account(true);if(!user)return;
   for(const item of chosen){
    submit.textContent='Publicando '+(published+1)+' de '+chosen.length+'…';
    const r=item.reading,leg={sport:r.sport||'Otros',event:r.event,selection:r.selection,odds:r.odds};
    const result=await db.from('ae_community_picks').insert({title:r.event.slice(0,160),explanation:explanation.input.value.trim(),legs:[leg],event_date:item.date,capture_check:capture.proofFor(item.index)}).select('id').single();
    if(result.error)throw Object.assign(result.error,{failedOn:r.event});
    item.done=true;published++;
   }
   window.aeDraftGuard?.clear('pick');
   form.reset();explanation.input.value='';descriptionCount.textContent='0/300';
   closePickComposer(true);void load();
   notifyCommunity(published===1?'Pick publicado con el momio cotejado.':published+' Picks publicados, uno por cada apuesta sencilla.');
  }catch(e){
   renderSingles();
   status.textContent=(published?published+' publicado'+(published>1?'s':'')+'. ':'')+'No se pudo publicar '+(e.failedOn||'una apuesta')+': '+message(e);
  }finally{posting=false;if(closer)closer.disabled=false;calculate();}
 }
 capture=window.aePickCapture?.mount({form,getPicks:values,applyImport,onChange:calculate});
 form.addEventListener('input',calculate);
 form.onsubmit=async e=>{
  e.preventDefault();if(posting)return;
  if(!form.reportValidity())return;
  if(singles)return publishSingles();
  if(!validEventDate()){status.textContent='Elige una fecha de partido válida: entre hoy y los próximos 180 días.';return;}
  if(!capture?.hasImport()){status.textContent='Primero sube una captura y espera a que termine la lectura.';return;}
  if(!calculate()){status.textContent='Revisa las cuotas: la cuota total debe ser al menos +100.';return;}
  posting=true;submit.disabled=true;
  const closer=$('cpComposeClose');if(closer)closer.disabled=true;
  status.textContent='';
  try{
   const user=await account(true);if(!user)return;
   if(!capture)throw Error('No se pudo iniciar el lector de capturas. Actualiza la página e inténtalo otra vez.');
   const captureCheck=capture.proof();
   submit.textContent='Publicando…';
   const picks=values(),title=picks.map(p=>p.event).join(' / ').slice(0,160);
   const r=await db.from('ae_community_picks').insert({title,explanation:explanation.input.value.trim(),legs:picks,event_date:eventDay.input.value,capture_check:captureCheck}).select('id').single();
   if(r.error)throw r.error;
   window.aeDraftGuard?.clear('pick');
   form.reset();while(rows.length>1)rows.pop().box.remove();
   explanation.input.value='';descriptionCount.textContent='0/300';eventDay.input.defaultValue='';eventDay.input.value='';calculate();
   closePickComposer(true);void load();
   notifyCommunity('Pick publicado con el momio cotejado. Ya puedes recibir votos, comentarios y compartirlo desde su tarjeta.');
  }catch(e){status.textContent=message(e);}
  finally{posting=false;calculate();submit.textContent='Publicar Pick';if(closer)closer.disabled=false;}
 };
}

async function loadArchive(){
 const target=$('cpArchiveFeed'),status=$('cpArchiveStatus'),more=$('cpArchiveMore');
 if(!target||!db)return;
 const finishEntrance=window.camPageLoader?.begin?.();
 try{
 target.replaceChildren(el('p','Cargando historial…'));status.textContent='';
 const r=await db.from('ae_pick_feed').select('*').in('moderation_status',['pending','approved']).order('created_at',{ascending:false}).order('id',{ascending:false}).range(0,archiveLimit-1);
 if(r.error){target.replaceChildren(el('p','No se pudo cargar el historial. '+message(r.error)));more.hidden=true;return;}
 const records=r.data||[];
 target.replaceChildren(...records.map(p=>card(p,true)));
 status.textContent=records.length?'Picks publicados, incluso vencidos y con resultado verificado.':'Todavía no hay Picks disponibles.';
 more.hidden=records.length<archiveLimit;
 }finally{finishEntrance?.();}
}
function closeArchive(){const dialog=$('cpArchiveDialog');if(dialog?.open)dialog.close();}
function closeDetail(){const d=$('cpDialog');if(d?.open)d.close();}
function pickDetailClose(){
 const close=button('×',closeDetail);
 close.className='ae-cp-detail-close';
 close.setAttribute('aria-label','Cerrar Pick');
 close.setAttribute('title','Cerrar publicación');
 return close;
}
function pickDetailHero(p){
 const hero=el('header',null,'ae-cp-detail-hero');
 hero.dataset.pickSport=(p.legs||[]).some(l=>/nfl|americano/i.test(l.sport||''))?'nfl':'football';
 const copy=el('div',null,'ae-cp-detail-hero-copy');
 copy.append(
   el('h2','La receta del Chef','ae-cp-detail-hero-title')
 );
 hero.append(copy);
 return hero;
}
async function showDetail(id,options={}){
 if(!/^[0-9a-f-]{36}$/i.test(id))return;
 let dialog=$('cpDialog');
 if(!dialog){
  dialog=el('dialog',null,'rcm-dialog cp-dialog ae-cp-detail-dialog');
  dialog.id='cpDialog';
  dialog.setAttribute('aria-label','Pick y respuestas');
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{
   dialog.remove();
   const u=new URL(location.href);
   u.searchParams.delete('pick');
   history.replaceState({},'',u);
  });
 }
 dialog.classList.add('ae-cp-detail-dialog','cam-chef-detail-v2');
 const finishEntrance=window.camPageLoader?.begin?.();
 dialog.replaceChildren(pickDetailClose(),el('p','Cargando Pick…','ae-cp-detail-loading'));
 if(!dialog.open)dialog.showModal();
 try{
  const [pick,comments,session,votes]=await Promise.all([
   db.from('ae_pick_feed').select('*').in('moderation_status',['pending','approved']).eq('id',id).maybeSingle(),
   db.from('ae_pick_comments').select('*').eq('pick_id',id).eq('hidden',false).order('created_at').limit(200),
   db.auth.getUser().catch(()=>({data:{user:null}})),
   db.rpc('ae_pick_comment_vote_totals',{p_pick_id:id})
  ]);
  if(!dialog.isConnected||new URL(location.href).searchParams.get('pick')!==id)return;
  if(pick.error||comments.error||votes.error)throw pick.error||comments.error||votes.error;
  dialog.replaceChildren(pickDetailClose());
  if(!pick.data){
   dialog.append(el('p','Este Pick no está disponible.','ae-cp-detail-loading'));
   return;
  }
  const hero=pickDetailHero(pick.data);
  const content=el('div',null,'ae-cp-detail-content');
  const forecast=el('section',null,'ae-cp-detail-forecast');
  forecast.setAttribute('aria-label','Pronóstico del chef');
  forecast.append(card(pick.data,false,true,session.data?.user?.id||null));
  content.append(forecast);
  const conversation=el('section',null,'ae-cp-detail-conversation');
  conversation.setAttribute('aria-label','Conversación del Pick');
  const heading=el('h3','La conversación','cp-detail-replies-heading');
  heading.append(el('span',String(Number(pick.data.comments_count||comments.data.length)),'cam-chef-comment-count'));
  conversation.append(heading);
  content.append(conversation);
  dialog.append(hero,content);
  const names=new Map(comments.data.map(c=>[c.id,c.author]));
  const voteStats=new Map((votes.data||[]).map(v=>[v.comment_id,v]));
  const voteControls=new Map();
  const viewer=session.data?.user||null;
  const replyStatus=el('span','', 'ae-cp-reply-status');
  const form=el('form',null,'ae-cp-comment-composer');
  form.id='aeCpCommentComposer';
  const body=field('Tu comentario','textarea');
  body.input.maxLength=2000;
  body.input.placeholder='¿Cómo ves este pick?';
  body.input.setAttribute('aria-label','Tu comentario');
  body.wrap.firstChild.remove();
  let parent=null;
  const resetReply=button('×',()=>{
   parent=null;
   replyStatus.textContent='';
   resetReply.hidden=true;
  });
  resetReply.className='ae-cp-reply-reset';
  resetReply.setAttribute('aria-label','Dejar de responder a este comentario');
  resetReply.title='Escribir comentario general';
  resetReply.hidden=true;
  const replyContext=el('div',null,'ae-cp-reply-context');
  replyContext.append(replyStatus,resetReply);
  const send=el('button','Comentar');
  send.type='submit';
  form.append(replyContext,body.wrap,send);
  // El compositor va ARRIBA de la conversación; no hay botón grande
  // «Cancelar respuesta» al final de todos los comentarios.
  if(viewer)conversation.append(form);
  function replyTo(comment){
   if(!viewer){
    void requestPickReply(id,comment.id,closeDetail);
    return;
   }
   parent=comment.id;
   replyStatus.textContent='Respondiendo a @'+(comment.author||'usuario');
   resetReply.hidden=false;
   body.input.focus({preventScroll:true});
   form.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  function updateVotes(commentId){
   const controls=voteControls.get(commentId);
   if(!controls)return;
   const data=voteStats.get(commentId)||{};
   const up=Number(data.upvotes||0),down=Number(data.downvotes||0);
   const mine=Number(data.my_vote||0);
   controls.up.textContent='▲ '+up;
   controls.down.textContent='▼ '+down;
   controls.up.setAttribute('aria-pressed',String(mine===1));
   controls.down.setAttribute('aria-pressed',String(mine===-1));
   const people=Number(data.reply_people||0),replies=Number(data.reply_count||0);
   controls.replies.textContent=people===1?'1 persona respondió':people>1?people+' personas respondieron':'0 respuestas';
   controls.replies.title=replies+' '+(replies===1?'respuesta':'respuestas');
  }
  let voteBusy=false;
  async function voteComment(comment,value){
   if(voteBusy)return;
   if(!viewer){
    if(typeof openUserAuthModal==='function')openUserAuthModal();
    else notifyCommunity('Inicia sesión para votar comentarios.',true);
    return;
   }
   if(viewer.id===comment.user_id){
    notifyCommunity('No puedes votar tu propio comentario.',true);
    return;
   }
   const prev=Number(voteStats.get(comment.id)?.my_vote||0);
   const next=prev===value?0:value;
   voteBusy=true;
   const controls=voteControls.get(comment.id);
   if(controls){controls.up.disabled=true;controls.down.disabled=true;}
   try{
    const result=await db.rpc('ae_set_pick_comment_vote',{p_comment_id:comment.id,p_vote:next});
    if(result.error)throw result.error;
    const fresh=await db.rpc('ae_pick_comment_vote_totals',{p_pick_id:id});
    if(fresh.error)throw fresh.error;
    if(!dialog.isConnected)return;
    voteStats.clear();
    for(const v of fresh.data||[])voteStats.set(v.comment_id,v);
    for(const key of voteControls.keys())updateVotes(key);
   }catch(error){
    notifyCommunity(message(error),true);
   }finally{
    voteBusy=false;
    if(controls){controls.up.disabled=false;controls.down.disabled=false;}
   }
  }
  for(const c of comments.data){
   const item=el('article',null,'cp-comment');
   item.append(el('strong',c.author));
   if(c.parent_id)item.append(el('small','En respuesta a '+(names.get(c.parent_id)||'un comentario anterior')));
   item.append(el('p',c.body));
   const actions=el('div',null,'ae-cp-comment-actions');
   const up=button('▲ 0',()=>void voteComment(c,1));
   const down=button('▼ 0',()=>void voteComment(c,-1));
   up.className='ae-cp-comment-vote ae-cp-comment-upvote';
   down.className='ae-cp-comment-vote ae-cp-comment-downvote';
   up.setAttribute('aria-label','Apoyar comentario de '+c.author);
   down.setAttribute('aria-label','Cuestionar comentario de '+c.author);
   const replyAction=button('Responder',()=>replyTo(c));
   replyAction.className='ae-cp-comment-reply';
   const replies=el('span','', 'ae-cp-comment-replies-count');
   replies.setAttribute('aria-label','Cantidad de personas que respondieron a este comentario');
   actions.append(up,down,replyAction,replies);
   item.append(actions);
   conversation.append(item);
   voteControls.set(c.id,{up,down,replies});
   updateVotes(c.id);
  }
  if(comments.data.length===200)conversation.append(el('p','Se muestran los primeros 200 comentarios.'));
  form.onsubmit=async e=>{
   e.preventDefault();
   if(send.disabled)return;
   const text=body.input.value.trim();
   if(!text)return;
   send.disabled=true;
   try{
    const response=await db.auth.getUser();
    if(response.error&&response.error.name!=='AuthSessionMissingError'&&response.error.code!=='session_not_found')throw response.error;
    if(!response.data?.user){
     await requestPickReply(id,parent,closeDetail,text);
     return;
    }
    const result=await db.from('ae_pick_comments').insert({pick_id:id,parent_id:parent,body:text});
    if(result.error)throw result.error;
    await load();
    await showDetail(id);
   }catch(error){
    notifyCommunity(message(error),true);
   }finally{send.disabled=false;}
  };
  if(viewer){
   if(options.focusComposer){
    if(options.parentId&&names.has(options.parentId)){
     parent=options.parentId;
     replyStatus.textContent='Respondiendo a @'+names.get(parent);
     resetReply.hidden=false;
    }
    if(options.replyDraft)body.input.value=options.replyDraft;
    body.input.focus({preventScroll:true});
   }
  }else{
   const reply=button('Comparte tu análisis',()=>{void requestPickReply(id,null,closeDetail);});
   reply.className='cp-login-to-reply';
   reply.setAttribute('aria-label','Iniciar sesión para comentar este Pick');
   conversation.insertBefore(reply,conversation.children[1]||null);
  }
 }catch(e){dialog.replaceChildren(pickDetailClose(),el('p',message(e),'ae-cp-detail-loading'));}
 finally{finishEntrance?.();}
}
// Route an alert directly into its Pick without reloading or creating another dialog.
window.aeOpenPickDetail=(id)=>{
  if(!/^[0-9a-f-]{36}$/i.test(String(id)))return;
  const url=new URL(location.href);
  url.searchParams.delete('article');
  url.searchParams.set('pick',String(id));
  history.pushState({pick:id},'',url.toString());
  void showDetail(String(id));
};
window.renderCommunityPicksVisibility=()=>{const root=$('communityPicks');if(!root)return;root.hidden=currentCategory!=='Picks';if(!root.hidden){if(!loaded)load();else requestAnimationFrame(()=>{sizeFeedWindow();sizeChefRankingWindows();sizePlateWindow($('picksPopular'));sizePlateWindow($('picksQuestioned'));});}};
function syncPickComposer(){
 const open=Boolean($('cpComposePanel')?.open);
 $('cpPublishCta')?.setAttribute('aria-expanded',String(open));
 document.body.classList.toggle('ae-pick-composing',open);
 document.documentElement.classList.toggle('ae-pick-composing',open);
}
function closePickComposer(force=false){
 if(posting&&!force)return;
 const dialog=$('cpComposePanel');
 if(dialog?.open)dialog.close();
 syncPickComposer();
}
// «Cómo funcionan los Picks» se ve abierto la primera vez; después queda plegado
// para que «Subir captura» quede arriba. El título lo abre y lo cierra.
const PICK_HOW_SEEN='cam_pick_how_seen_v1';
function setPickHowOpen(open){
 const how=document.querySelector('#cpComposeIntro .cam-pick-how');if(!how)return;
 how.dataset.collapsed=String(!open);
 how.querySelector('.cam-pick-how__title')?.setAttribute('aria-expanded',String(open));
}
function preparePickHow(){
 let seen=false;
 try{seen=localStorage.getItem(PICK_HOW_SEEN)==='1';}catch{}
 setPickHowOpen(!seen);
 if(!seen){try{localStorage.setItem(PICK_HOW_SEEN,'1');}catch{}}
}
async function showPickComposer(){
 const dialog=$('cpComposePanel');if(!dialog)return;
 if(!dialog.open)preparePickHow();
 await window.aeDraftGuard?.restore('pick');
 // A publication CTA can originate outside Picks; return to the correct
 // section only AFTER authentication has been completed.
 if(typeof currentCategory!=='undefined'&&currentCategory!=='Picks'&&typeof filterByCategory==='function')filterByCategory('Picks');
 if(!dialog.open)dialog.showModal();
 syncPickComposer();
 // Start on the heading: opening the composer must not summon the mobile keyboard.
 $('cpComposeTitle')?.focus({preventScroll:true});
}
function openPickComposer(){
 if(typeof aeRequestPublication==='function')return aeRequestPublication('pick',showPickComposer);
}
// Public entry point for "¿Eres Chef? Publicar Pick" from any section.
window.aeOpenPickComposer=openPickComposer;
document.addEventListener('DOMContentLoaded',()=>{
 buildComposer();
 $('cpPublishCta')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();void openPickComposer();});
 $('cpComposeClose')?.addEventListener('click',()=>closePickComposer());
 document.querySelector('#cpComposeIntro .cam-pick-how__title')?.addEventListener('click',event=>{
  setPickHowOpen(event.currentTarget.closest('.cam-pick-how')?.dataset.collapsed==='true');
 });
 $('cpComposePanel')?.addEventListener('close',syncPickComposer);
 $('cpComposePanel')?.addEventListener('cancel',e=>{if(posting)e.preventDefault();});
 renderCommunityPicksVisibility();load();
 const resize=()=>{sizeFeedWindow();sizeChefRankingWindows();sizePlateWindow($('picksPopular'));sizePlateWindow($('picksQuestioned'));};
 window.addEventListener('resize',resize,{passive:true});
 if(document.fonts?.ready)document.fonts.ready.then(resize);
 $('cpReload')?.addEventListener('click',load);
 $('cpWorstReload')?.addEventListener('click',loadWorstRanking);
 $('cpViewAll')?.addEventListener('click',()=>{const dlg=$('cpArchiveDialog');if(dlg&&!dlg.open)dlg.showModal();archiveLimit=30;loadArchive();});
 $('cpArchiveClose')?.addEventListener('click',closeArchive);
 $('cpArchiveMore')?.addEventListener('click',()=>{archiveLimit+=30;loadArchive();});
 for(const button of document.querySelectorAll('[data-chef-period]')){
   const mode=button.dataset.chefPeriod;
   button.addEventListener('click',()=>{
     currentRank=currentWorstRank=mode;
     for(const periodButton of document.querySelectorAll('[data-chef-period]')){
       periodButton.setAttribute('aria-pressed',String(mode===periodButton.dataset.chefPeriod));
     }
     void loadRanking();
   });
 }
const id=new URL(location.href).searchParams.get('pick');if(id)showDetail(id);if(db)db.auth.onAuthStateChange(()=>setTimeout(()=>{load();const id=new URL(location.href).searchParams.get('pick');if(id)showDetail(id);},0));});
// An already open Pick or profile must not remain visible after a rejection.
// Initial exclusion is server/query-side; focus and a low-frequency foreground
// refresh reconcile tabs that were already open at the time of moderation.
async function refreshOpenPickVisibility(){
 const dialog=$('cpDialog'),id=new URL(location.href).searchParams.get('pick');
 if(!dialog?.open||!id||!db)return;
 try{
  const r=await db.from('ae_pick_feed').select('id')
    .in('moderation_status',['pending','approved']).eq('id',id).maybeSingle();
  if(!r.error&&!r.data&&dialog.open&&new URL(location.href).searchParams.get('pick')===id)closeDetail();
 }catch{}
}
function refreshVisiblePicks(){
 if(document.hidden||!db)return;
 if(typeof currentCategory!=='undefined'&&currentCategory==='Picks')void load();
 void refreshOpenPickVisibility();
}
window.addEventListener('focus',refreshVisiblePicks);
// The shared revision check replaces unconditional full-feed reads every 30s.
document.addEventListener('cam:live-picks',()=>{
 if(document.hidden)return;
 if(typeof currentCategory!=='undefined'&&currentCategory==='Picks')refreshVisiblePicks();
 else if(typeof currentCategory!=='undefined'&&currentCategory==='Todos'){
   void loadRanking();void loadChefLists();
 }
 void refreshOpenPickVisibility();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){load();void refreshOpenPickVisibility();}});
window.addEventListener('popstate',()=>{const id=new URL(location.href).searchParams.get('pick');if(id)showDetail(id);else closeDetail();});
})();


