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
 // Cada Pick vale 1: acertar suma lo que paga el momio y fallar resta 1.
 const gain=(odds>0?odds/100:100/Math.abs(odds)).toFixed(2).replace('.',',');
 return 'Liga +'+gain+' / −1 pts';
};
const resultLabel=p=>p.outcome==='won'?'Acertado · +'+Math.abs(Number(p.result_points||0)).toFixed(2)+' pts':
 p.outcome==='lost'?'Fallado · −'+Math.abs(Number(p.result_points||0)).toFixed(2)+' pts':
 p.outcome==='void'?'Anulado · 0 pts':(isActive(p)?'Activo':'Pendiente de calificación');
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn){const b=el('button',text);b.type='button';b.onclick=fn;return b;}
function message(error){return error?.message||'No pudimos completar la operación. Inténtalo de nuevo.';}
async function member(){
 if(!db)throw Error('Sin conexión.');
 const r=await db.auth.getUser();
 if(r.error&&r.error.name!=='AuthSessionMissingError'&&r.error.code!=='session_not_found')throw r.error;
 return r.data?.user||null;
}
async function account(resumePublishing=false){
 const user=await member();
 if(!user){
  closeDetail();closePickComposer(true);
  if(resumePublishing&&typeof aeRequestPublication==='function')await aeRequestPublication('pick',showPickComposer);
  else openUserAuthModal();
  return null;
 }
 return user;
}
// Votos que esperan en el teléfono de quien no tiene cuenta (cam-sin-cuenta.js).
const withGuestVotes=rows=>window.camSinCuenta?.mergePicks?.(rows)??rows;
// La oferta de guardar el voto con tu nombre, solo en el Pick que acabas de votar.
// Votado desde un plato, sale en ese plato y no se repite en «Últimos Picks».
let guestVoted=null,guestInPlate=false;
const guestOffer=p=>guestVoted===p.id&&window.camSinCuenta?.hasPick(p.id)?window.camSinCuenta.offer('voto'):null;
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
 const offer=guestOffer(p);if(offer)controls.append(offer);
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
// Como en las tablas: un nombre largo solo se parte tras un guion bajo.
function userName(author){
 const n=el('span','@','cam-pk-user');
 author.split('_').forEach((part,i)=>{if(i)n.append('_',document.createElement('wbr'));n.append(part);});
 return n;
}
// Las selecciones de un Pick, cada una con su partido y, en los parlays, su cuota.
function pickLegList(p,choices){
 const legList=el('ol',null,'cam-pk-legs'),combo=choices.length>1;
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
 return legList;
}
const votingOpen=p=>['pending','approved'].includes(p.moderation_status)&&isActive(p);
const isOwn=(p,viewerId)=>Boolean(viewerId&&p.user_id&&String(viewerId)===String(p.user_id));
function pickVoteButtons(p,author){
 const votes=el('span',null,'cam-pk-votes'),canVote=votingOpen(p);
 for(const [value,arrow,count] of [[1,'▲',p.upvotes],[-1,'▼',p.downvotes]]){
   const b=button(arrow+' '+Number(count||0),()=>vote(p,value,b));
   b.classList.add(value===1?'cp-upvote':'cp-downvote');
   b.setAttribute('aria-label',(value===1?'Voto positivo':'Voto negativo')+' para el Pick de '+author+' ('+Number(count||0)+')');
   b.setAttribute('aria-pressed',String(Number(p.my_vote)===value));
   b.disabled=!canVote;
   if(!canVote)b.title='La votación de este Pick está cerrada';
   votes.append(b);
 }
 return votes;
}
// El enlace a la ficha del Pick, con sus comentarios.
function pickPageLink(p,text,cls){
 const full=el('a',null,cls);
 full.href=link(p.id);
 full.append(el('span',text),el('span','→','cam-pk-arrow'));
 full.lastChild.setAttribute('aria-hidden','true');
 full.onclick=event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   event.preventDefault();open(p.id);
 };
 return full;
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
   profile.append(avatar,userName(author));
   profile.setAttribute('aria-label','Ver perfil de '+author);
   window.CamLeagues?.markAuthor(profile,p.user_id,'picks');
   head.append(profile);
 }else{
   const label=el('span',null,'cp-feed-author-label cam-pk-author');
   const avatar=el('span',author.charAt(0).toLocaleUpperCase('es'),'cam-pk-avatar');
   avatar.setAttribute('aria-hidden','true');
   // Sin cuenta detrás: escudo neutro.
   avatar.dataset.rankFace='';window.CamLeagues?.avatar?.(avatar,'');
   label.append(avatar,userName(author));
   head.append(label);
 }
 // La banda del boleto: quién a la izquierda; qué es y de qué deporte, a la derecha.
 const combo=choices.length>1;
 head.append(el('span',[combo?'Parlay de '+choices.length:'Directa',first?.sport].filter(Boolean).join(' · '),'cam-pk-sport'));
 if(['won','lost','void'].includes(p.outcome)){
   const state=ticketStates[p.outcome];
   head.append(el('strong',state.join(' '),'cam-pk-result'));
 }
 n.append(head);
 // Recogido: pronóstico (o resumen de la combinada) y momio.
 const body=el('div',null,'cam-pk-body');
 const main=el('div',null,'cam-pk-main');
 n.dataset.pickType=combo?'combinada':'simple';
 const title=String(p.title||'').trim();
 const redundant=!title||/^combinada\b/i.test(title)||legs.some(l=>{
   const t=normalizeText(title),e=normalizeText(l?.event);
   return e&&(t===e||t.includes(e));
 });
 const legList=pickLegList(p,choices);
 if(!choices.length)legList.append(el('li',title||'Pronóstico','cam-pk-leg cam-pk-choice'));
 // Un título escrito por el Chef se conserva; los automáticos repiten el partido.
 if(combo){
   if(!redundant)main.append(el('p',title,'cam-pk-summary'));
 }else{
   main.append(legList);
   if(!redundant)main.append(el('p',title,'cam-pk-title'));
 }
 const odds=el('strong',momioText(p.american_odds),'cp-odds cam-pk-odds');
 odds.setAttribute('aria-label','Momio '+momioText(p.american_odds));
 body.append(main,odds);
 n.append(body);
 if(combo){
   const preview=el('ol',null,'cpOrderPreview');
   for(const {leg,selection} of choices.slice(0,2)){
     const display=pickSelectionDisplay(selection,leg.sport);
     preview.append(el('li',[display.choice||leg.event,display.market].filter(Boolean).join(' · ')));
   }
   // Sin título del Chef, las selecciones hacen de titular.
   (redundant?main:n).append(preview);
 }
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
 inner.append(pickPageLink(p,'Ver Pick y comentarios','cam-pk-full'));
 panel.append(inner);
 n.append(panel);
 const actions=el('div',null,'cp-actions cam-pk-actions');
 if(!isOwn(p,viewerId))actions.append(pickVoteButtons(p,author));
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
 const closedText=choices.length>2?'Ver '+(choices.length-2)+' más':'Detalles';
 const openText='Ocultar';
 const toggleLabel=el('span',closedText,'cam-pk-toggle-label');
 const toggle=button('',()=>setOpen(n.dataset.open!=='true'));
 toggle.classList.add('cam-pk-toggle');
 toggle.setAttribute('aria-controls',panel.id);
 toggle.append(toggleLabel,chevronIcon());
 actions.append(toggle);
 const offer=guestInPlate?null:guestOffer(p);if(offer)actions.append(offer);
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
   @usuario · momio y saldo de votos con su barra). Al tocarla se abre ahí mismo
   (31 dic 2026, pedido de Eduard: como los Últimos Picks, pero más sutil): el
   partido o las selecciones, la razón del Chef, ▲ ▼ y «Ver Pick». Sin papel ni
   botón de más: la única señal es la flecha pequeña junto al momio.
   Mientras haya un plato abierto su lista no se recoloca: el que acabas de votar
   se queda donde estaba, aunque cambie de puesto o salga de la clasificación. */
const openPlates=new Map();    // Pick → lista donde está abierto
const shownPlates=new Map();   // lista → Picks, en el orden en que se ven
function keepPlates(list,rows){
 const before=shownPlates.get(list)||[],fresh=new Map(rows.map(p=>[p.id,p]));
 const isOpen=p=>openPlates.get(p.id)===list;
 let next=rows;
 if(before.some(isOpen)){
   const known=new Set(before.map(p=>p.id));
   // Solo se conserva lo que ya no llega si es por el voto recién dado (justVoted).
   next=[...before.map(p=>fresh.get(p.id)||(p.justVoted&&isOpen(p)?p:null)).filter(Boolean),...rows.filter(p=>!known.has(p.id))];
 }
 // El que se conserva abierto en una lista no se repite en la otra.
 next=next.filter(p=>isOpen(p)||!shownPlates.get(openPlates.get(p.id))?.some(r=>r.id===p.id&&r.justVoted));
 shownPlates.set(list,next);
 return next;
}
// El voto con cuenta, ya sumado, por si el servidor deja de incluir el Pick en su lista.
function rememberPlateVote(p,value){
 const rows=shownPlates.get(openPlates.get(p.id)),at=rows?rows.findIndex(r=>r.id===p.id):-1;
 if(at<0)return;
 const before=Number(p.my_vote)||0,now=before===value?0:value;
 rows[at]={...p,justVoted:true,my_vote:now,score:Number(p.score||0)+now-before,
  upvotes:Number(p.upvotes||0)+Number(now===1)-Number(before===1),downvotes:Number(p.downvotes||0)+Number(now===-1)-Number(before===-1)};
}
const PLATOS_VISIBLE=3;
function plateName(p,choices){
 if(choices.length>1){
   const fromTitle=String(p.title||'').replace(/^combinada\s*[·:-]?\s*/i,'').trim();
   if(fromTitle&&fromTitle!==String(p.title||'').trim())return fromTitle;
   return choices.map(({leg,selection})=>pickSelectionDisplay(selection,leg.sport).choice.replace(/^Gana\s+/,'')).join(' + ');
 }
 const only=choices[0];
 return only?pickSelectionDisplay(only.selection,only.leg.sport).choice||p.title||'Pronóstico':p.title||'Pronóstico';
}
function plateRow(p,index,list){
 const li=el('li',null,'cam-plato');
 const choices=ticketChoices(p);
 const author=String(p.author||'Aficionado').replace(/^@+/,'');
 const name=plateName(p,choices);
 const up=Math.max(0,Number(p.upvotes||0)),down=Math.max(0,Number(p.downvotes||0));
 const score=Number.isFinite(Number(p.score))?Number(p.score):up-down;
 const a=button('',()=>setOpen(li.dataset.open!=='true'));
 a.className='cam-plato-link';
 const state=['won','lost','void'].includes(p.outcome)?{won:'Acertó',lost:'Falló',void:'Anulado'}[p.outcome]:'';
 a.setAttribute('aria-label',(index+1)+'. '+name+', de '+author+', momio '+momioText(p.american_odds)+
   (state?', '+state:'')+'. '+up+' a favor y '+down+' en contra.');
 const text=el('span',null,'cam-plato-text');
 text.append(el('strong',name,'cam-plato-name'));
 const meta=el('span',null,'cam-plato-meta');
 // «Equipo A + Equipo B» ya dice que es combinada: el pie solo lleva @usuario y momio.
 meta.append(el('span','@'+author,'cam-plato-user'),document.createElement('wbr'),el('span',momioText(p.american_odds),'cam-plato-odds'));
 // El resultado va como símbolo (✓ ✕ —); el nombre completo está en el aria-label del enlace.
 if(state){const mark=el('span',ticketStates[p.outcome][0],'cam-plato-state is-'+p.outcome);mark.title=state;meta.append(mark);}
 // La flecha va pegada al último dato: nunca se queda sola en otra línea.
 meta.lastChild.append(chevronIcon());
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
 const panel=platePanel(p,choices,author,up,down);
 panel.id='camPlato-'+list+'-'+String(p.id).replace(/[^a-zA-Z0-9_-]/g,'');
 a.setAttribute('aria-controls',panel.id);
 li.append(a,panel);
 function setOpen(value){
   li.dataset.open=String(value);
   a.setAttribute('aria-expanded',String(value));
   panel.inert=!value;
   panel.setAttribute('aria-hidden',String(!value));
   if(value)openPlates.set(p.id,list);else if(openPlates.get(p.id)===list)openPlates.delete(p.id);
 }
 setOpen(openPlates.get(p.id)===list);
 return li;
}
function platePanel(p,choices,author,up,down){
 const panel=el('div',null,'cam-plato-panel'),inner=el('div',null,'cam-plato-panel-in');
 // El pronóstico ya está arriba: en un Pick directo basta con el partido.
 if(choices.length>1)inner.append(pickLegList(p,choices));
 else if(choices.length){
   const {leg,selection}=choices[0],{choice,market}=pickSelectionDisplay(selection,leg.sport);
   // «Jaguars y Commanders más de 43.5 puntos» ya nombra a los dos.
   const event=String(leg.event||'').trim(),named=normalizeText(choice);
   const teams=event.split(/\s+(?:vs\.?|@)\s+/i).map(normalizeText),known=teams.length>1&&teams.every(team=>team&&named.includes(team));
   const game=[known?'':event,market].filter(Boolean).join(' · ');
   if(game)inner.append(el('p',game,'cam-plato-game'));
 }
 if(p.explanation)inner.append(el('p',p.explanation,'cam-plato-why'));
 const foot=el('div',null,'cam-plato-foot');
 if(votingOpen(p)&&!isOwn(p,currentViewerId))foot.append(pickVoteButtons(p,author));
 else{
   // Ya decidido, o tuyo: los votos se leen, sin botones apagados.
   const tally=el('span',null,'cam-plato-tally');
   tally.append(el('span','▲ '+up,'is-up'),el('span','▼ '+down,'is-down'));
   if(!votingOpen(p))tally.append(el('span','Votación cerrada'));
   foot.append(tally);
 }
 const full=pickPageLink(p,'Ver Pick','cam-plato-full');
 full.setAttribute('aria-label','Ver Pick y comentarios');
 foot.append(full);
 inner.append(foot);
 const offer=guestInPlate?guestOffer(p):null;if(offer)inner.append(offer);
 panel.append(inner);
 return panel;
}
window.renderCamPickCard=(pick,options={})=>card(pick,Boolean(options.compact),false,
 options.viewerId===undefined?currentViewerId:options.viewerId,options.variant||'feed');
// Guarda el voto (repetirlo lo retira). También lo usa el perfil (cam-picks-perfil.js).
async function castVote(p,value,user){
 let q;if(Number(p.my_vote)===value)q=db.from('ae_pick_votes').delete().eq('pick_id',p.id).eq('user_id',user.id);
 else if(Number(p.my_vote))q=db.from('ae_pick_votes').update({value}).eq('pick_id',p.id).eq('user_id',user.id);
 else q=db.from('ae_pick_votes').insert({pick_id:p.id,value});
 const r=await q;if(r.error)throw r.error;
}
async function vote(p,value,b){if(!['pending','approved'].includes(p.moderation_status)||!isActive(p))return;b.disabled=true;const inPlate=Boolean(b.closest('.cam-plato'));try{const user=await member();
 // Sin cuenta el voto se queda en el teléfono (26 dic 2026), como en los Takes. Sin dónde guardarlo, se pide la cuenta.
 if(!user){if(!window.camSinCuenta?.votePick(p,value)){await account();return;}guestVoted=p.id;guestInPlate=inPlate;}
 else if(user.id===p.user_id)throw Error('No puedes votar tu propio Pick.');
 else{await castVote(p,value,user);if(inPlate)rememberPlateVote(p,value);}
 await load();if($('cpDialog')?.open)await showDetail(p.id);
 }catch(e){notifyCommunity(message(e),true);}finally{b.disabled=false;}}
// Picks moderno (9 nov 2026): el feed ya no tiene ventana con scroll propio.
// Se enseñan FEED_VISIBLE Picks en el flujo de la página y el resto vive en
// «Ver todos los Picks». La función queda para quien la llame y limpia el modo
// antiguo (clase, altura medida, aviso «Desliza…» y tabindex).
const FEED_VISIBLE=6;
let feedOrder='recent',latestPicks=[];
function orderedPicks(rows,order){
 // El servidor entrega los más nuevos primero. El orden estable conserva los empates.
 if(order==='recent')return rows;
 const direction=order==='risk'?-1:1;
 return rows.map(p=>({p,count:ticketChoices(p).length}))
  .sort((a,b)=>direction*(a.count-b.count)).map(entry=>entry.p);
}
function paintLatestPicks(){
 const feed=$('cpFeed');
 const rows=orderedPicks(latestPicks,feedOrder);
 feed.replaceChildren(...rows.slice(0,FEED_VISIBLE).map(p=>card(p,false,false,currentViewerId,'stream')));
 feed.dataset.camMore=String(Math.max(0,rows.length-FEED_VISIBLE));
 sizeFeedWindow();
}
function bindPickOrder(){
 const group=$('cpPickOrder');
 if(!group)return;
 const hints={recent:'Más recientes primero',risk:'Más selecciones primero',safe:'Menos selecciones primero · Sin garantía de acierto'};
 group.addEventListener('click',event=>{
   const order=event.target.closest('button[data-order]')?.dataset.order;
   if(!order||!hints[order]||feedOrder===order)return;
   feedOrder=order;
   for(const b of group.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.order===order));
   $('cpOrderHint').querySelector('span').textContent=hints[order];
   if(latestPicks.length)paintLatestPicks();
 });
}
function sizeFeedWindow(){
 const feed=$('cpFeed'),hint=$('cpFeedScrollHint');if(!feed)return;
 feed.classList.remove('ae-picks-feed-scrollable');
 feed.style.removeProperty('--ae-picks-feed-window-height');
 feed.removeAttribute('tabindex');
 if(hint)hint.hidden=true;
}
async function load(){
 if(!db)return;const seq=++request;
 const finishEntrance=window.camPageLoader?.begin?.();
 try{
   const [feed,session]=await Promise.all([
     db.from('ae_pick_feed').select('*').in('moderation_status',['pending','approved']).gte('event_date',todayToronto()).eq('outcome','pending').order('created_at',{ascending:false}).order('id',{ascending:false}).range(0,limit-1),
     db.auth.getUser().catch(()=>({data:{user:null}}))
   ]);
   if(seq!==request)return;if(feed.error)throw feed.error;
   currentViewerId=session.data?.user?.id||null;
   latestPicks=withGuestVotes(feed.data||[]);
   paintLatestPicks();
   $('cpStatus').textContent=feed.data?.length?'':'Aún sin Picks activos.';
   $('cpFeed').dataset.camContentState=feed.data?.length?'ready':'empty';
   const viewAll=$('cpViewAll');
   if(viewAll?.firstChild)viewAll.firstChild.textContent=feed.data?.length?'Ver todos los Picks ':'Ver historial ';
   loaded=true;
   await Promise.all([loadRanking(),loadModeration(),loadChefLists(),loadSettlement(),loadSettleHistory()]);
 }catch(e){if(seq!==request)return;latestPicks=[];$('cpFeed').dataset.camContentState='error';$('cpFeed').replaceChildren();sizeFeedWindow();$('cpStatus').textContent='No pudimos cargar los Picks. '+message(e);void loadSettleHistory();}
 finally{finishEntrance?.();}
}
function row(label,cls){const li=el('li',null,cls||'ae-cp-leader');li.append(el('span',label));return li;}
/* ---------- Chefs: tabla de liga y El Olimpo (22 dic 2026) ----------
   Una llamada por periodo (cam_chef_table): los diez primeros, los diez últimos,
   los tres del Olimpo con sus mejores Picks y la situación de quien mira.
   Mejores / Peores no pide nada nuevo; Mes / Histórico guarda lo ya leído. */
let chefPeriod='month',chefView='best',chefGod=0,chefRequestId=0,chefChosen=false;
const chefTables=new Map(),openChefRows=new Set();
const chefPoints=value=>{
 const n=Number(value)||0,shown=(Math.round(Math.abs(n)*10+1e-6)/10).toFixed(1);
 return (shown==='0.0'?'':n>0?'+':'−')+shown;
};
const chefTone=value=>Math.abs(Number(value)||0)<.05?'even':Number(value)>0?'up':'down';
const chefMonth=value=>{
 const name=new Intl.DateTimeFormat('es',{month:'long',timeZone:'UTC'}).format(new Date(String(value||todayToronto()).slice(0,10)+'T12:00:00Z'));
 return name.charAt(0).toLocaleUpperCase('es')+name.slice(1);
};
const chefDay=value=>value?new Intl.DateTimeFormat('es',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(String(value).slice(0,10)+'T12:00:00Z')).replace('.',''):'';
// El nombre se lee por palabras: el guion bajo va atenuado y es el único sitio
// por donde puede partirse, así nunca queda «madridista_en_…» ni una letra suelta.
function chefName(name,cls='cam-cl-name'){
 const n=el('span',null,cls);
 // El cuerpo baja con la palabra más larga: «marcoramireztrejo12» cabe en una línea.
 const long=Math.max(...String(name||'Aficionado').split('_').map(part=>part.length));
 n.style.setProperty('--cl-long',long);n.classList.toggle('is-long',long>13);
 String(name||'Aficionado').split('_').forEach((part,i)=>{
   if(i){n.append(el('span','_','cam-cl-us'),document.createElement('wbr'));}
   if(part)n.append(el('span',part,'cam-cl-word'));
 });
 return n;
}
function chefCrest(record,cls){
 const n=el('span',String(record.username||'A').charAt(0).toLocaleUpperCase('es'),cls);
 n.setAttribute('aria-hidden','true');
 n.dataset.rankFace=String(record.user_id||'');window.CamLeagues?.avatar?.(n,record.user_id);
 return n;
}
function chefPickLink(pick,label){
 const a=el('a',null,'cam-cl-pick');
 a.href=link(pick.id);
 a.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
   event.preventDefault();open(pick.id);
 });
 const choices=ticketChoices(pick),combo=choices.length>1;
 const name=combo?choices.map(({leg,selection})=>pickSelectionDisplay(selection,leg.sport).choice.replace(/^Gana\s+/,'').replace(/\s+gana$/i,'')).filter(Boolean).join(' + '):plateName(pick,choices).replace(/^(.+?)\s+gana$/i,'Gana $1');
 const copy=el('span',null,'cam-cl-pick-copy');
 if(label)copy.append(el('small',label,'cam-cl-pick-label'));
 copy.append(el('strong',name||pick.title||'Pronóstico','cam-cl-pick-name'));
 const meta=el('small',null,'cam-cl-pick-meta');
 meta.append([combo?'Combinada':String(choices[0]?.leg?.event||'').trim(),chefDay(pick.event_date).replace(' ','\u00a0')].filter(Boolean).join(' · '));
 copy.append(meta);
 a.append(copy,el('span',momioText(pick.american_odds),'cam-cl-odds'));
 a.setAttribute('aria-label',(label?label+': ':'')+(name||pick.title)+', momio '+momioText(pick.american_odds)+', '+chefPoints(pick.points)+' puntos. Abrir Pick');
 return a;
}
function chefForm(results){
 const n=el('span',null,'cam-cl-form');
 for(const result of results||[])n.append(el('i',null,result==='won'?'is-won':'is-lost'));
 return n;
}
function chefRow(record){
 const li=el('li',null,'cam-cl-item');
 if(record.zone)li.dataset.zone=record.zone;
 if(record.mine)li.dataset.mine='true';
 const name=record.username||'Aficionado',key=chefView+record.user_id;
 const b=button('',null);b.className='cam-cl-row';
 const who=el('span',null,'cam-cl-who'),under=el('span',null,'cam-cl-under');
 under.append(chefForm(record.form),chevronIcon());
 who.append(chefName(name),under);
 b.append(el('span',record.position,'cam-cl-pos'),chefCrest(record,'cam-cl-crest'),who,
   el('span',record.played,'cam-cl-n'),el('span',record.won,'cam-cl-n'),el('span',record.lost,'cam-cl-n'),
   el('span',chefPoints(record.points),'cam-cl-pts is-'+chefTone(record.points)));
 for(const child of b.children)child.setAttribute('aria-hidden','true');
 b.setAttribute('aria-label','Puesto '+record.position+': '+name+(record.mine?' (tú)':'')+'. '+record.played+' jugados, '+record.won+' aciertos, '+record.lost+' fallos, '+chefPoints(record.points)+' puntos'+
   (record.zone==='ascenso'?', sube de rango':record.zone==='descenso'?', en zona de descenso':'')+'. Últimos: '+(record.form||[]).map(x=>x==='won'?'acierto':'fallo').join(', '));
 const more=el('div',null,'cam-cl-more');more.id='camChef-'+record.user_id;
 const pick=chefView==='worst'?record.burnt:record.best?.[0];
 if(pick)more.append(chefPickLink(pick,chefView==='worst'?'El que se le quemó':'Su mejor Pick'));
 const profile=button('Ver perfil',()=>window.openAePublicProfile?.(record.user_id));
 profile.className='cam-cl-profile';profile.setAttribute('aria-label','Ver perfil de '+name);
 const chevron=el('span','›');chevron.setAttribute('aria-hidden','true');profile.append(chevron);
 more.append(profile);
 const setOpen=value=>{b.setAttribute('aria-expanded',String(value));more.hidden=!value;value?openChefRows.add(key):openChefRows.delete(key);};
 b.setAttribute('aria-controls',more.id);
 b.onclick=()=>setOpen(more.hidden);
 setOpen(openChefRows.has(key));
 li.append(b,more);
 return li;
}
// La flecha dorada del papel: toda la franja se puede tocar (cam-chefs-liga.css).
function goButton(label,action){
 const b=button('',action);b.className='cam-cl-me-cta cam-bt-go';b.setAttribute('aria-label',label);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d','m9 5 7 7-7 7');
 svg.append(path);b.append(svg);
 return b;
}
function paintChefMe(data){
 const target=$('cpChefMe');if(!target)return;
 const listed=[...$('cpLeaderboard').children].some(li=>li.dataset.mine);
 const mine=(data.rows||[]).find(r=>r.mine);
 target.replaceChildren();target.hidden=listed;
 if(listed)return;
 if(mine){const list=el('ol',null,'cam-cl-list');list.append(chefRow(mine));target.append(list);return;}
 const left=Math.max(1,Number(data.required||5)-Number(data.me?.played||0));
 const copy=el('span',null,'cam-cl-me-copy');
 copy.append(el('strong',data.me?'Tú':'¿Y tú?'),
   el('small',data.me?(left===1?'Te falta 1 Pick resuelto':'Te faltan '+left+' Picks resueltos')+' para entrar':'Con '+left+' Picks resueltos entras en la tabla'));
 target.append(copy,goButton('Cocinar mi Pick',()=>window.aeOpenPickComposer?.()));
}
function paintOlimpo(data){
 const section=$('camOlimpo');if(!section)return;
 const gods=(data.rows||[]).filter(r=>r.position<=3);
 section.hidden=gods.length<3;
 if(section.hidden)return;
 $('camOlimpoSub').textContent=chefPeriod==='month'?'Los tres mejores Chefs de '+chefMonth(data.month).toLocaleLowerCase('es'):'Los tres mejores Chefs de siempre';
 const stage=$('camOlimpoStage');
 const label=(record,cls)=>{
   const b=button('',()=>window.openAePublicProfile?.(record.user_id));b.className='cam-ol-label '+cls;
   b.append(chefName(record.username,'cam-cl-name'),el('span',chefPoints(record.points)+' pts','cam-ol-pts'));
   b.setAttribute('aria-label',record.position+'.º '+(record.username||'Aficionado')+', '+chefPoints(record.points)+' puntos. Ver perfil');
   return b;
 };
 const columns=gods.map((record,i)=>{
   const b=button('',()=>{chefGod=i;paintGod(gods);});b.className='cam-ol-god is-'+(i+1);
   const head=el('span',null,'cam-ol-head');
   if(i===0)head.append(laurelMark());
   head.append(chefCrest(record,'cam-ol-crest'));
   const column=el('span',null,'cam-ol-column');
   column.append(el('span',['I','II','III'][i],'cam-ol-roman'),el('span',momioText(record.best?.[0]?.american_odds),'cam-ol-odds'));
   b.append(head,el('span',null,'cam-ol-capital'),column);
   for(const child of b.children)child.setAttribute('aria-hidden','true');
   b.setAttribute('aria-label','Mejores Picks de '+(record.username||'Aficionado')+', '+record.position+'.º');
   return b;
 });
 stage.replaceChildren(label(gods[0],'is-1'),...columns,el('span',null,'cam-ol-base'),label(gods[1],'is-2'),label(gods[2],'is-3'));
 paintGod(gods);
}
function paintGod(gods){
 const record=gods[chefGod]||gods[0];
 document.querySelectorAll('#camOlimpoStage .cam-ol-god').forEach((b,i)=>b.setAttribute('aria-pressed',String(gods[i]===record)));
 document.querySelectorAll('#camOlimpoStage .cam-ol-label').forEach(n=>n.classList.toggle('is-on',n.classList.contains('is-'+record.position)));
 const title=$('camOlimpoPicksTitle');title.replaceChildren('Los mejores Picks de ',chefName(record.username,'cam-cl-name is-inline'));
 $('camOlimpoPicks').replaceChildren(...(record.best||[]).map(p=>{const li=el('li');li.append(chefPickLink(p));return li;}));
}
function laurelMark(){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 120 112');svg.setAttribute('class','cam-ol-laurel');
 for(let i=0;i<11;i++){
   const t=(-155+i*13)*Math.PI/180,line=document.createElementNS(ns,'line');
   const at=r=>[60+r*Math.cos(t),62+r*Math.sin(t)].map(v=>v.toFixed(1));
   const [x1,y1]=at(50),[x2,y2]=at(60);
   for(const [k,v] of Object.entries({x1,y1,x2,y2,class:'cam-ol-ray'}))line.setAttribute(k,v);
   svg.append(line);
 }
 for(const side of [1,-1])for(let i=0;i<7;i++){
   const deg=116+i*18,t=deg*Math.PI/180,x=(60+side*40*Math.cos(t)).toFixed(1),y=(62+40*Math.sin(t)).toFixed(1);
   const leaf=document.createElementNS(ns,'ellipse');
   for(const [k,v] of Object.entries({cx:x,cy:y,rx:8,ry:3.2,transform:'rotate('+(side*(deg+118))+' '+x+' '+y+')',class:'cam-ol-leaf'}))leaf.setAttribute(k,v);
   svg.append(leaf);
 }
 return svg;
}
// Las mismas piezas para la clasificación de las quinielas (cam-quiniela-standings.js).
window.CamTablaLiga=Object.freeze({go:goButton,name:chefName,crest:chefCrest,form:chefForm,chevron:()=>chevronIcon(),laurel:laurelMark,month:chefMonth,day:chefDay,momio:value=>momioText(value)});
function paintChefTable(){
 const list=$('cpLeaderboard'),state=chefTables.get(chefPeriod);
 if(!list)return;
 for(const b of document.querySelectorAll('[data-chef-period]'))b.setAttribute('aria-pressed',String(b.dataset.chefPeriod===chefPeriod));
 for(const b of document.querySelectorAll('[data-chef-view]'))b.setAttribute('aria-pressed',String(b.dataset.chefView===chefView));
 $('cpRankMonth').textContent=chefMonth(state?.data?.month);
 const legend=$('cpChefLegend'),cols=$('cpChefCols'),me=$('cpChefMe'),olimpo=$('camOlimpo');
 if(!state)return;
 if(state.error){
   list.dataset.camContentState='error';
   const li=row('No pudimos cargar la clasificación.','cam-cl-empty');li.append(button('Reintentar',()=>void loadRanking(true)));
   list.replaceChildren(li);legend.hidden=cols.hidden=me.hidden=true;if(olimpo)olimpo.hidden=true;return;
 }
 const data=state.data,rows=data.rows||[],total=Number(data.total)||0;
 list.dataset.camContentState=rows.length?'ready':'empty';
 list.setAttribute('aria-label',(chefView==='best'?'Mejores':'Peores')+' Chefs, '+(chefPeriod==='month'?chefMonth(data.month).toLocaleLowerCase('es'):'histórico'));
 const shown=chefView==='best'?rows.filter(r=>r.position<=10):rows.filter(r=>r.position>total-10).sort((a,b)=>b.position-a.position);
 cols.hidden=!shown.length;legend.hidden=!shown.length;
 for(const n of legend.querySelectorAll('[data-legend]'))n.hidden=chefPeriod!=='month';
 if(shown.length)list.replaceChildren(...shown.map(chefRow));
 else{
   const li=row(chefPeriod==='month'?'En '+chefMonth(data.month).toLocaleLowerCase('es')+' todavía nadie llega a '+data.required+' Picks resueltos.':'Todavía nadie llega a '+data.required+' Picks resueltos.','cam-cl-empty');
   if(chefPeriod==='month')li.append(button('Ver el histórico',()=>setChefPeriod('all')));
   list.replaceChildren(li);
 }
 paintChefMe(data);paintOlimpo(data);
}
function setChefPeriod(period){
 chefPeriod=period;chefChosen=true;chefGod=0;
 if(chefTables.has(period))paintChefTable();
 void loadRanking();
}
async function loadRanking(force=false){
 if(!$('cpLeaderboard')||!db)return;
 const seq=++chefRequestId,period=chefPeriod,hit=chefTables.get(period);
 if(!force&&hit?.data&&Date.now()-hit.at<15000)return;
 const result=await db.rpc('cam_chef_table',{p_period:period});
 if(seq!==chefRequestId)return;
 const data=result.data&&Array.isArray(result.data.rows)?result.data:null;
 // Un corte al refrescar no borra una tabla que ya se estaba leyendo.
 if(!data&&hit?.data)return;
 chefTables.set(period,data?{at:Date.now(),data}:{at:0,error:result.error||Error('Tabla no disponible')});
 // A principios de mes casi nadie llega al mínimo: se abre el histórico.
 if(data&&!chefChosen&&period==='month'&&Number(data.total)<3){chefPeriod='all';return loadRanking();}
 paintChefTable();
}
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
function paintChefList(id,result,kind){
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
 const picks=keepPlates(id,Array.isArray(result?.data)?result.data:[]);
 target.dataset.camContentState=picks.length?'ready':'empty';
 if(!picks.length){
   target.append(row('Aún sin votos esta semana.','ae-chef-empty'));
   return;
 }
 // Picks moderno: ranking de una línea por Pick, sin scroll propio. Se ven
 // PLATOS_VISIBLE y «Ver los N» despliega el resto en el sitio. Al recargar
 // (un voto, volver a la página) la lista sigue como estaba.
 const expanded=target.classList.contains('is-expanded')&&picks.length>PLATOS_VISIBLE;
 target.classList.add('cam-platos-list');
 target.classList.toggle('is-expanded',expanded);
 target.setAttribute('aria-label',(good?'Mejores platos':'Peores platos')+' de la semana, '+picks.length+(picks.length===1?' Pick':' Picks'));
 // Keep the server's score order; only replace the visual renderer.
 picks.forEach((p,i)=>target.append(plateRow(p,i,id)));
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
   more.textContent=expanded?'Ver menos':more.dataset.label;
   more.setAttribute('aria-expanded',String(expanded));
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
   for(const list of [best,worst])if(list.data)list.data=withGuestVotes(list.data);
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
 if(waiting)area.append(el('p',waiting===1?'1 Pick en espera de resultado.':waiting+' Picks en espera de resultado.','ae-pick-settle-waiting'));
 for(const p of review){
  const entry=el('article',null,'ae-pick-settle-entry');
  const check=checks.get(p.id);
  entry.append(el('strong',p.title),el('small',p.author+' · '+(p.event_date?'Evento '+p.event_date:'Pick antiguo sin fecha · verifica que terminó')+' · '+p.american_odds));
  for(const leg of p.legs||[])entry.append(el('p',leg.event+' · '+leg.selection));
  const auto=el('p',check?.status==='needs_review'?'Necesita tu revisión: '+(check.reason||'resultado no concluyente.')+(check.suggested_outcome?' Sugerencia: '+labels[check.suggested_outcome]+'.':''):check?.status==='waiting'?'Resultado: '+(check.reason||'esperando el resultado oficial.'):'En espera de resultado.','ae-pick-settle-auto');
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
/* ---------- Picks › Resultados (31 dic 2026, pedido de Eduard) ----------
   La pestaña contesta a una pregunta, «¿Quién lo vio venir?», con cuatro bloques a la vista:
   · Contra todo pronóstico (acertaron con +200 o más) y Parecía seguro (favoritos que fallaron):
     lo mejor de los últimos siete días y el récord de siempre;
   · Los tuyos: lo que votaste y lo que publicaste;
   · Partido por partido: cada partido una vez, con quién lo vio y quién no.
   Se pide al abrir Picks, no en Inicio. La dirección sigue siendo ?s=picks&v=historial. */
const RESULT_HIGH_ODDS=200,RESULT_INDEX=1000,RESULT_DAYS=7,RESULT_GAMES=3,RESULT_TOP=2,RESULT_ROWS=20,RESULT_MINE=3,RESULT_REST=60000;
const HISTORY_COLUMNS='id,title,author,event_date,american_odds,decimal_odds,outcome,legs,created_at';
const historyLabels={won:'Acertado',lost:'Fallado'};
const historyMarks={won:'M5 12.5l4.5 4.5L19 7.5',lost:'M7 7l10 10M17 7L7 17',none:'M7 12h10'};
function historyMark(outcome){
 const mark=el('span',null,'cam-hist-mark'),key=historyMarks[outcome]?outcome:'none';mark.dataset.outcome=key;
 mark.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+historyMarks[key]+'"/></svg>';
 return mark;
}
// «Tampa Bay Buccaneers» → «Buccaneers»: el apodo basta en la NFL; en fútbol, el nombre entero.
const historyTeam=(name,sport)=>sport==='NFL'?String(name).trim().split(/\s+/).pop():String(name).trim();
function historyScore(leg,scores){
 const line=el('span',null,'cam-hist-score'),game=scores.get(String(leg.source_game_id||''));
 // Local y visitante salen del partido oficial: algunos Picks los escribieron al revés.
 if(game){
  const home=Number(game.home_score),away=Number(game.away_score);
  line.append(el('span',historyTeam(game.home.name,leg.sport),home>away?'is-winner':''),' ',el('span',home+'–'+away,'cam-hist-goals'),' ',el('span',historyTeam(game.away.name,leg.sport),away>home?'is-winner':''));
 }else line.textContent=String(leg.event||'').split(/\s+vs?\.?\s+/i).map(team=>historyTeam(team,leg.sport)).join(' vs. ');
 return line;
}
// «Gana Hull City» siempre igual (el lector también escribe «Hull City gana»).
function historyChoice(selection,sport){
 const {choice,market}=pickSelectionDisplay(selection,sport);
 const winner=/^Gana\s+(.+)$/i.exec(choice)||/^(.+?)\s+gana$/i.exec(choice);
 if(winner)return 'Gana '+winner[1];
 return [choice.replace(/\s+puntos totales del partido$/i,' puntos en total'),market].filter(Boolean).join(' · ');
}
// En una combinada fallada, qué selección la rompió: sale del marcador oficial. Si no
// se puede saber con seguridad, se queda sin marca de acierto ni de fallo.
function historyLegOutcome(selection,sport,game){
 if(!game)return null;
 const home=Number(game.home_score),away=Number(game.away_score),plain=value=>String(value).trim().toLocaleLowerCase('es');
 const side=name=>plain(name)===plain(game.home.name)?home-away:plain(name)===plain(game.away.name)?away-home:null;
 const verdict=margin=>margin==null||!Number.isFinite(margin)||margin===0?null:margin>0?'won':'lost';
 const total=/^(más|menos) de (\d+(?:[.,]\d+)?) (?:puntos|goles)/i.exec(selection);
 if(total){const rest=home+away-Number(total[2].replace(',','.'));return verdict(/^más/i.test(total[1])?rest:-rest);}
 const spread=/^(.+?)\s([+−-]\d+(?:[.,]\d+)?)$/.exec(selection);
 if(spread){const margin=side(spread[1]);return margin==null?null:verdict(margin+Number(spread[2].replace('−','-').replace(',','.')));}
 const {choice}=pickSelectionDisplay(selection,sport);
 if(/^empate$/i.test(choice))return home===away?'won':'lost';
 const winner=/^Gana\s+(.+)$/i.exec(choice)||/^(.+?)\s+gana$/i.exec(choice),margin=winner?side(winner[1]):null;
 return margin==null?null:margin>0?'won':'lost';
}
function historyLines(p){
 const lines=[];
 for(const leg of Array.isArray(p.legs)?p.legs:[]){
  const selections=splitPickSelections(leg.selection);
  (selections.length?selections:['']).forEach((selection,i,all)=>lines.push({leg,selection,score:i===all.length-1}));
 }
 for(const line of lines)line.outcome=p.outcome==='won'||lines.length===1?p.outcome:historyLegOutcome(line.selection,line.leg.sport,p.scores.get(String(line.leg.source_game_id||'')));
 // Una combinada fallada no puede tener todo acertado: si sale así, no se afirma nada.
 if(lines.length>1&&p.outcome==='lost'&&lines.every(line=>line.outcome==='won'))for(const line of lines)line.outcome=null;
 return lines;
}
async function historyScores(rows){
 const ids={nfl:new Set(),futbol:new Set()};
 for(const p of rows)for(const leg of Array.isArray(p.legs)?p.legs:[])if(leg?.source_game_id)ids[leg.sport==='NFL'?'nfl':'futbol'].add(String(leg.source_game_id));
 const read=(table,teams,set)=>set.size?db.from(table).select('id,home_score,away_score,home:'+teams+'!home_id(name),away:'+teams+'!away_id(name)').in('id',[...set]).then(r=>r.data||[],()=>[]):Promise.resolve([]);
 const games=(await Promise.all([read('cam_nfl_games','nfl_teams',ids.nfl),read('cam_football_games','cam_football_teams',ids.futbol)])).flat();
 return new Map(games.filter(g=>g.home_score!=null&&g.away_score!=null&&g.home?.name&&g.away?.name).map(g=>[String(g.id),g]));
}
// Cada selección con su resultado, para los Picks del perfil (cam-picks-perfil.js).
window.camPickPiezas=Object.freeze({lines:historyLines,scores:historyScores,choice:historyChoice,score:historyScore,mark:historyMark,team:historyTeam,momio:momioText,isActive,castVote,message});
const resultDate=day=>day?new Date(day+'T12:00:00Z').toLocaleDateString('es-MX',{day:'numeric',month:'short',timeZone:'UTC'}).replace('.',''):'Sin fecha';
const resultState={filter:'todos',index:null,full:false,days:RESULT_DAYS,open:null,touched:false,rows:new Map(),expanded:new Set(),more:false};
const resultTops={won:{open:false,size:RESULT_ROWS,best:[],record:null,rows:null,more:false},lost:{open:false,size:RESULT_ROWS,best:[],record:null,rows:null,more:false}};
const resultTurn={tops:0,mine:0,days:0,won:0,lost:0};
let resultFrame=null,resultsAt=0,resultLoad=0,resultMine={rows:[],waiting:0,open:false};
// Con sesión, «Míos»: los que publicaste, por días.
const resultsMine=()=>resultState.filter==='mios';
const resultsOpen=()=>typeof currentCategory==='undefined'||currentCategory==='Picks';

/* ---------- Lecturas ---------- */
function historyQuery(columns,options,filter='todos'){
 let query=db.from('ae_pick_feed').select(columns,options).eq('moderation_status','approved');
 if(filter==='mios')query=query.eq('user_id',currentViewerId);
 else if(filter!=='todos')query=query.contains('legs',JSON.stringify([{sport:filter}]));
 return query;
}
const resultSettled=rows=>{const known=new Set();return (rows||[]).filter(p=>(p.outcome==='won'||p.outcome==='lost')&&p.id&&!known.has(p.id)&&known.add(p.id));};
async function resultRead(query){const r=await query;if(r.error)throw r.error;return r;}
// Lista ligera: qué días hay y cuántos acertaron, sin traer los Picks.
async function resultIndex(filter,last=null){
 let query=historyQuery('id,event_date,outcome',undefined,filter).in('outcome',['won','lost']);
 if(last)query=query.lt('event_date',last);
 const r=await resultRead(query.order('event_date',{ascending:false,nullsFirst:false}).order('id',{ascending:false}).limit(RESULT_INDEX));
 let page=resultSettled(r.data);
 const full=(r.data||[]).length===RESULT_INDEX,cut=page[page.length-1]?.event_date;
 // Un día partido por el límite daría un recuento falso: se deja para la siguiente consulta.
 if(full&&page.some(p=>p.event_date!==cut))page=page.filter(p=>p.event_date!==cut);
 const days=new Map();
 for(const p of page){const day=p.event_date||'';if(!days.has(day))days.set(day,{day,won:0,lost:0});days.get(day)[p.outcome]++;}
 return {days:[...days.values()],full};
}
async function resultScored(rows){const scores=await historyScores(rows);for(const p of rows)p.scores=scores;return rows;}
// Los Picks de varios días seguidos, en una consulta. Si no caben, día por día.
async function resultRows(from,to,filter){
 const query=historyQuery(HISTORY_COLUMNS,undefined,filter).in('outcome',['won','lost']);
 const r=await resultRead((from?query.gte('event_date',from).lte('event_date',to).order('event_date',{ascending:false}):query.is('event_date',null)).order('id',{ascending:false}).limit(RESULT_INDEX));
 if((r.data||[]).length===RESULT_INDEX&&from!==to){
  const days=[];for(let day=to;day>=from;day=shiftDay(day,-1))days.push(day);
  return (await Promise.all(days.map(day=>resultRows(day,day,filter)))).flat();
 }
 return resultScored(resultSettled(r.data));
}

/* ---------- Un Pick en una línea ---------- */
function resultLink(p,cls,label){
 const a=el('a',null,cls);a.href=link(p.id);a.setAttribute('aria-label',label+'. Abrir Pick');
 a.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
  event.preventDefault();open(p.id);
 });
 return a;
}
const resultAuthor=p=>'@'+String(p.author||'Aficionado').replace(/^@+/,'');
const resultGameKey=leg=>String(leg.source_game_id||leg.event||'');
const resultLines=p=>{const lines=historyLines(p);return lines.length?lines:[{leg:{event:p.title||'Pick de la comunidad'},selection:'',outcome:p.outcome,score:true}];};
const resultChoice=line=>line.selection?historyChoice(line.selection,line.leg.sport):'';
// «Gana Buffalo Bills · 90 min» → el equipo y lo que lleve detrás.
function resultWinner(line){
 const [head,...market]=resultChoice(line).split(' · '),team=/^Gana (.+)$/.exec(head);
 return team?{team:historyTeam(team[1],line.leg.sport),market:market.length?' · '+market.join(' · '):'',nfl:line.leg.sport==='NFL'}:null;
}
// De qué va: el marcador si es un partido; en una combinada, lo que tenía que pasar.
function resultHeadline(lines){
 const n=el('span',null,'cam-res-game');
 if(new Set(lines.map(line=>resultGameKey(line.leg))).size===1){n.append(historyScore(lines[0].leg,lines.scores));return n;}
 const teams=lines.map(resultWinner);
 n.textContent=teams.length===2&&teams.every(team=>team&&!team.market)?'Ganan '+teams[0].team+(/^h?i(?![aeou])/i.test(teams[1].team)?' e ':' y ')+teams[1].team:lines.map(resultChoice).filter(Boolean).join(' + ');
 return n;
}
// Lo que dijo, como se cuenta: «vio el empate», «iba con los Bills».
function resultSaid(lines,hits){
 const line=lines[0],winner=lines.length===1&&resultWinner(line),choice=lines.map(resultChoice).filter(Boolean).join(' + ');
 if(winner)return (hits?'vio ganar a ':'iba con ')+(winner.nfl?'los ':'')+winner.team+winner.market;
 if(/^Empate$/.test(choice))return hits?'vio el empate':'iba con el empate';
 return choice?'dijo: '+choice:'';
}
const resultScoreText=lines=>[...new Map(lines.map(line=>[resultGameKey(line.leg),line])).values()].map(line=>historyScore(line.leg,lines.scores));
const resultParlayName=count=>'combinada de\u00a0'+count;
const resultParlay=lines=>new Set(lines.map(line=>resultGameKey(line.leg))).size>1;

/* ---------- Contra todo pronóstico · Parecía seguro ---------- */
const resultChance=p=>Number(p.decimal_odds)>1?Math.round(100/Number(p.decimal_odds))+' %':'';
function resultTopRow(p,{record=false,dated=record}={}){
 const lines=Object.assign(resultLines(p),{scores:p.scores||new Map()}),hits=p.outcome==='won',parlay=resultParlay(lines);
 const said=parlay?resultParlayName(lines.length):resultSaid(lines,hits),odds=momioText(p.american_odds),chance=resultChance(p),headline=resultHeadline(lines);
 const li=el('li',null,'cam-res-row');li.dataset.pickId=p.id;if(record)li.dataset.record='';
 const entry=resultLink(p,'cam-res-link',headline.textContent+'. '+resultAuthor(p)+(said?(parlay?', ':' ')+said:'')+(chance?'. Tenía '+chance+' de probabilidad':'')+'. Momio '+odds);
 const main=el('span',null,'cam-res-main'),who=el('span',null,'cam-res-who'),value=el('span',null,'cam-res-chance');
 if(record)main.append(el('span','El récord','cam-res-tag'));
 main.append(headline);
 if(parlay){
  const scores=el('span',null,'cam-res-scores');
  resultScoreText(lines).forEach((score,i)=>{if(i)scores.append(' · ');scores.append(score);});
  main.append(scores);
 }
 who.append(el('b',resultAuthor(p)));
 if(said)who.append(parlay?' · ':' ',el('span',said));
 if(dated)who.append(' ',el('span','· '+resultDate(p.event_date),'cam-res-date'));
 main.append(who);
 if(chance)value.append(el('b',chance));
 value.append(el(chance?'small':'b',odds));
 entry.append(main,value);li.append(entry);return li;
}
function paintResultTop(kind){
 const top=resultTops[kind],hits=kind==='won',box=resultFrame?.[kind];if(!box)return;
 const list=el('ol',null,'cam-res-list'),head=el('header',null,'cam-hist-day-head');
 const short=[...top.best.map(p=>resultTopRow(p)),...(top.record?[resultTopRow(top.record,{record:true})]:[])];
 box.hidden=!short.length;box.dataset.open='';
 head.append(el('h4',hits?'Contra todo pronóstico':'Parecía seguro'),el('span','Probabilidad','cam-res-col'));
 list.append(...(top.open&&top.rows?top.rows.map(p=>resultTopRow(p,{dated:true})):short));
 const feet=[];
 if(top.open&&top.rows&&top.more){
  const more=button('Ver más',()=>{more.disabled=true;more.textContent='Cargando…';top.size+=RESULT_ROWS;void loadResultTop(kind);});
  more.className='cam-res-more';feet.push(more);
 }
 const toggle=button(top.open?'Ver menos':'Ver todos',()=>{
  if(!top.open){toggle.disabled=true;toggle.textContent='Cargando…';void loadResultTop(kind);return;}
  top.open=false;top.size=RESULT_ROWS;top.rows=null;resultTurn[kind]++;paintResultTop(kind);
  box.scrollIntoView({block:'nearest'});box.querySelector('.cam-res-more:last-child')?.focus({preventScroll:true});
 });
 toggle.className='cam-res-more';toggle.setAttribute('aria-expanded',String(top.open));toggle.setAttribute('aria-label',(top.open?'Ver menos: ':'Ver todos: ')+(hits?'Contra todo pronóstico':'Parecía seguro'));feet.push(toggle);
 box.replaceChildren(head,list,...feet);
}
// Favorito: la probabilidad que daba el momio (1 ÷ momio decimal) pasa del 50 %.
const resultTopQuery=(kind,options)=>{const query=historyQuery(HISTORY_COLUMNS,options).eq('outcome',kind);return kind==='won'?query.gte('american_odds',RESULT_HIGH_ODDS):query.lt('decimal_odds',2);};
const resultIsTop=(p,kind)=>p.outcome===kind&&(kind==='won'?Number(p.american_odds)>=RESULT_HIGH_ODDS:Number(p.decimal_odds)>1&&Number(p.decimal_odds)<2);
async function loadResultTop(kind){
 const turn=++resultTurn[kind],top=resultTops[kind];
 try{
  const r=await resultRead(resultTopQuery(kind,{count:'exact'}).order('decimal_odds',{ascending:kind==='lost'}).order('event_date',{ascending:false,nullsFirst:false}).order('id',{ascending:false}).limit(top.size));
  const rows=await resultScored(resultSettled(r.data));
  if(turn!==resultTurn[kind])return;
  top.rows=rows;top.open=true;top.more=r.count!=null?rows.length<r.count:rows.length===top.size;
 }catch(error){if(turn!==resultTurn[kind])return;notifyCommunity('No pudimos cargar los resultados. '+message(error),true);}
 paintResultTop(kind);
}
async function loadResultTops(){
 const turn=++resultTurn.tops,none=()=>[],index=await resultIndex('todos'),latest=index.days.find(entry=>entry.day)?.day;
 const [recent,won,lost]=await Promise.all([
  latest?resultRows(shiftDay(latest,1-RESULT_DAYS),latest,'todos'):[],
  // El mismo Pick que era el «Pick histórico»: esta consulta viene en la portada (docs/carga-rapida.md).
  resultRead(db.from('ae_pick_feed').select('*').eq('moderation_status','approved').eq('outcome','won').gt('result_points',0).order('result_points',{ascending:false}).order('settled_at',{ascending:true}).order('created_at',{ascending:true}).order('id',{ascending:true}).limit(1)).then(r=>r.data||[],none),
  resultRead(resultTopQuery('lost').order('decimal_odds',{ascending:true}).order('event_date',{ascending:false,nullsFirst:false}).order('id',{ascending:false}).limit(1)).then(r=>r.data||[],none)
 ]);
 const records={won:resultSettled(won)[0],lost:resultSettled(lost).find(p=>resultIsTop(p,'lost'))};
 await resultScored(Object.values(records).filter(Boolean));
 return ()=>{
  if(turn!==resultTurn.tops)return;
  for(const kind of ['won','lost']){
   const top=resultTops[kind],side=kind==='won'?-1:1,record=records[kind]||null,seen=new Set();
   top.record=record;
   // Dos personas con el mismo pronóstico ocupan una sola línea.
   top.best=recent.filter(p=>resultIsTop(p,kind)&&p.id!==record?.id).sort((a,b)=>side*(Number(a.decimal_odds)-Number(b.decimal_odds))||String(b.event_date).localeCompare(String(a.event_date)))
    .filter(p=>{const key=resultLines(p).map(line=>resultGameKey(line.leg)+'|'+line.selection).join('+');return !seen.has(key)&&seen.add(key);}).slice(0,RESULT_TOP);
   if(!top.open)paintResultTop(kind);
  }
  resultFrame.tops.hidden=resultFrame.won.hidden&&resultFrame.lost.hidden;
 };
}

/* ---------- Los tuyos: sobre papel, porque es lo único que va contigo ---------- */
async function loadResultMine(){
 const turn=++resultTurn.mine,viewer=currentViewerId,columns=HISTORY_COLUMNS+',user_id,my_vote';
 // Lo de la cuenta y lo de este teléfono: los votos sin cuenta y, con ella, los de antes de crearla (cam-sin-cuenta.js).
 const ids=(window.camSinCuenta?.pickVotes?.()||[]).slice(0,100),reads=[];
 if(viewer)reads.push(db.from('ae_pick_feed').select(columns).eq('moderation_status','approved').or('my_vote.neq.0,user_id.eq.'+viewer).order('event_date',{ascending:false}).order('id',{ascending:false}).limit(200));
 if(ids.length)reads.push(db.from('ae_pick_feed').select(columns).in('id',ids));
 const found=(await Promise.all(reads.map(resultRead))).flatMap(r=>r.data||[]);
 const rows=withGuestVotes([...new Map(found.map(p=>[p.id,p])).values()]).sort((a,b)=>String(b.event_date||'').localeCompare(String(a.event_date||''))||(a.id<b.id?1:-1)).filter(p=>Number(p.my_vote)||viewer&&p.user_id===viewer);
 const settled=await resultScored(resultSettled(rows));
 return ()=>{if(turn!==resultTurn.mine)return;resultMine={rows:settled,waiting:rows.filter(isActive).length,open:resultMine.open};paintResultMine();};
}
function resultMineRow(p){
 const lines=Object.assign(resultLines(p),{scores:p.scores||new Map()}),own=currentViewerId&&p.user_id===currentViewerId,up=Number(p.my_vote)===1,hit=own?p.outcome==='won':up===(p.outcome==='won');
 const choice=resultParlay(lines)?resultParlayName(lines.length):lines.map(resultChoice).filter(Boolean).join(' + ')||p.title,lead=own?'Tu Pick':(up?'Votaste a favor de ':'Votaste en contra de ')+resultAuthor(p);
 const li=el('li',null,'cam-res-mine-row'),headline=resultHeadline(lines),entry=resultLink(p,'cam-res-mine-link',(hit?'Acertaste':'Fallaste')+'. '+headline.textContent+'. '+lead+'. '+choice),text=el('span',null,'cam-res-main'),who=el('span',null,'cam-res-who');
 who.append(el('span',lead),' · ',el('span',choice));text.append(headline,who);
 entry.append(historyMark(hit?'won':'lost'),text);li.dataset.outcome=hit?'won':'lost';li.append(entry);return {li,hit};
}
function paintResultMine(){
 const box=resultFrame?.mine;if(!box)return;
 const {rows,waiting,open}=resultMine,made=rows.map(resultMineRow),hits=made.filter(row=>row.hit).length,parts=[];
 const head=el('div',null,'cam-res-mine-head'),copy=el('div',null,'cam-res-mine-copy');
 copy.append(el('h4','Los tuyos'),el('p',rows.length?'Acertaste '+hits+' de '+rows.length:waiting?'Aquí verás si acertaste.':'Vota un Pick y mira aquí si acertaste'));
 head.append(copy);
 if(waiting)head.append(el('span',waiting+' en juego','cam-res-mine-wait'));
 else if(!rows.length&&latestPicks.some(isActive)){
  const go=button('Votar hoy',()=>{window.camSectionTabs?.select('picks',{scroll:false});($('cpFeedHeading')||$('cpFeed'))?.scrollIntoView({block:'start'});});
  go.className='cam-res-mine-go';head.append(go);
 }
 parts.push(head);
 if(rows.length){
  const list=el('ol',null,'cam-res-mine-list'),long=rows.length>RESULT_MINE+1;
  list.append(...(long&&!open?made.slice(0,RESULT_MINE):made).map(row=>row.li));parts.push(list);
  if(long){
   const more=button(open?'Ver menos':'Ver los '+rows.length,()=>{resultMine.open=!open;paintResultMine();box.querySelector('.cam-res-more').focus({preventScroll:true});});
   more.className='cam-res-more';more.setAttribute('aria-expanded',String(open));parts.push(more);
  }
 }
 box.replaceChildren(...parts);
}

/* ---------- Partido por partido ---------- */
// Cada partido una vez, con todos los que dijeron algo. Primero, donde unos acertaron y otros no.
function resultGames(rows){
 const games=new Map(),sport=resultState.filter;
 for(const p of rows)for(const line of resultLines(p)){
  if((sport==='NFL'||sport==='Fútbol')&&line.leg.sport&&line.leg.sport!==sport)continue;
  const key=resultGameKey(line.leg)||p.id;
  if(!games.has(key))games.set(key,{leg:line.leg,scores:p.scores||new Map(),picks:new Map()});
  const {picks}=games.get(key);if(!picks.has(p.id))picks.set(p.id,{p,lines:[]});picks.get(p.id).lines.push(line);
 }
 const order={won:0,none:1,lost:2};
 return [...games.values()].map(game=>{
  const picks=[...game.picks.values()].map(({p,lines})=>{
   const all=lines.map(line=>line.outcome),outcome=all.includes('lost')?'lost':all.every(value=>value==='won')?'won':'none';
   return {p,lines,outcome,total:resultLines(p).length};
  }).sort((a,b)=>order[a.outcome]-order[b.outcome]||Number(b.p.american_odds)-Number(a.p.american_odds));
  return {...game,picks,split:picks.some(row=>row.outcome==='won')&&picks.some(row=>row.outcome==='lost')};
 }).sort((a,b)=>b.split-a.split||b.picks.length-a.picks.length);
}
function resultGame({leg,scores,picks}){
 const box=el('section',null,'cam-res-match'),title=el('h5'),list=el('ul',null,'cam-res-picks');title.append(historyScore(leg,scores));
 for(const {p,lines,outcome,total} of picks){
  const choice=lines.map(resultChoice).filter(Boolean).join(' + ')||'',li=el('li');
  // Acertar un partido no basta si la combinada se rompió en otro.
  const note=total>lines.length?outcome==='won'&&p.outcome==='lost'?'falló la combinada':resultParlayName(total):'';
  const entry=resultLink(p,'cam-res-pick',[historyLabels[outcome],(choice?choice+', de ':'')+resultAuthor(p),note].filter(Boolean).join('. ')),text=el('span',null,'cam-res-pick-text');
  text.append(el('b',resultAuthor(p)));if(choice)text.append(' · ',el('span',choice,'cam-res-pick-choice'));if(note)text.append(' · ',el('span',note));
  entry.append(historyMark(outcome),text);li.dataset.pickId=p.id;li.dataset.outcome=outcome;li.append(entry);list.append(li);
 }
 box.append(title,list);return box;
}
function resultDayName(day){
 if(!day)return 'Sin fecha';
 const today=todayToronto(),near=day===today?'Hoy, ':day===shiftDay(today,-1)?'Ayer, ':'',date=new Date(day+'T12:00:00Z');
 if(near)return near+date.toLocaleDateString('es-MX',{weekday:'long',timeZone:'UTC'})+' '+date.getUTCDate();
 const text=date.toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).replace(',','');
 return text.charAt(0).toUpperCase()+text.slice(1);
}
function resultDayBox({day,won,lost}){
 const state=resultState,isOpen=state.open.has(day),games=resultGames(state.rows.get(day)||[]);
 const box=el('section',null,'cam-hist-day');box.dataset.day=day;if(isOpen)box.dataset.open='';
 const head=el('h4',null,'cam-hist-day-head'),toggle=button('',()=>{
  state.touched=true;state.open[isOpen?'delete':'add'](day);
  const next=resultDayBox({day,won,lost});box.replaceWith(next);next.querySelector('.cam-hist-toggle').focus({preventScroll:true});
 });
 toggle.className='cam-hist-toggle';toggle.setAttribute('aria-expanded',String(isOpen));
 const arrow=el('span',null,'cam-hist-arrow');arrow.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>';
 toggle.append(el('span',resultDayName(day),'cam-hist-day-name'),el('span',resultsMine()?'Acertaste '+won+' de '+(won+lost):games.length+(games.length===1?' partido':' partidos'),'cam-hist-tally'),arrow);
 head.append(toggle);box.append(head);
 if(!isOpen)return box;
 const body=el('div',null,'cam-res-matches'),few=RESULT_GAMES+(window.matchMedia?.('(min-width:900px)').matches?1:0),long=games.length>few+1,all=()=>!long||state.expanded.has(day);
 const paint=()=>body.replaceChildren(...(all()?games:games.slice(0,few)).map(resultGame));
 paint();box.append(body);
 if(long){
  const more=button('',()=>{state.expanded[all()?'delete':'add'](day);paint();label();}),label=()=>{more.textContent=all()?'Ver menos':'Ver los '+games.length+' partidos';more.setAttribute('aria-expanded',String(all()));};
  more.className='cam-res-more';label();box.append(more);
 }
 return box;
}
async function loadResultDays(older=false){
 const turn=++resultTurn.days,state=resultState,filter=state.filter,visibleDays=state.days+(older?RESULT_DAYS*2:0);
 try{
  let {index,full}=state,rows=older?new Map(state.rows):new Map();
  if(!older||!index||full&&visibleDays>index.length){
   const last=older&&index?.length?index[index.length-1].day:null,next=await resultIndex(filter,last);
   index=[...(last?index:[]),...next.days];full=next.full;
  }
  const missing=index.slice(0,visibleDays).map(entry=>entry.day).filter(day=>!rows.has(day)),dated=missing.filter(Boolean);
  const loaded=(await Promise.all([dated.length?resultRows(dated[dated.length-1],dated[0],filter):[],missing.includes('')?resultRows(null,null,filter):[]])).flat();
  for(const day of missing)rows.set(day,[]);
  for(const p of loaded)rows.get(p.event_date||'')?.push(p);
  return ()=>{
   if(turn!==resultTurn.days)return;
   Object.assign(state,{index,full,rows,days:visibleDays,more:index.length>visibleDays||full});
   // La última jornada sale abierta; una actualización en vivo respeta las que ya se abrieron.
   if(!state.open||!state.touched)state.open=new Set(index.slice(0,1).map(entry=>entry.day));
   const parts=index.slice(0,visibleDays).map(resultDayBox);
   if(!parts.length)parts.push(el('p',resultsMine()?'Tus Picks aparecerán aquí cuando se resuelvan.':'Todavía no hay Picks resueltos.','cam-hist-empty'));
   if(state.more){
    const more=button('Ver días anteriores',async()=>{more.disabled=true;more.textContent='Cargando…';(await loadResultDays(true))();});
    more.className='cam-hist-older';parts.push(more);
   }
   paintResultDays(parts);
  };
 }catch(error){
  const text='No pudimos cargar los resultados. '+message(error);
  return ()=>{
   if(turn!==resultTurn.days)return;
   // Si fallan los días anteriores, lo que ya se lee se queda.
   const more=older&&resultFrame?.list.querySelector('.cam-hist-older');
   if(more){more.disabled=false;more.textContent='Ver días anteriores';notifyCommunity(text,true);return;}
   resultsAt=0;paintResultDays([el('p',text,'cam-hist-empty')]);
  };
 }
}
function paintResultDays(parts){
 const {days,list}=resultFrame;list.replaceChildren(...parts);days.classList.remove('is-switching');
 for(const chip of days.querySelectorAll('.cam-hist-chip'))chip.setAttribute('aria-pressed',String(chip.dataset.key===resultState.filter));
}
// Los bloques se quedan en su sitio; al cambiar de deporte solo cambian los partidos.
function buildResults(area,viewer){
 const box=(tag,cls)=>el(tag,null,cls),frame={viewer,area,tops:box('div','cam-res-tops'),won:box('section','cam-hist-day cam-res-top'),lost:box('section','cam-hist-day cam-res-top'),mine:box('section','cam-res-mine'),days:box('div','cam-res-days'),list:box('div','cam-hist-results')};
 frame.won.dataset.outcome='won';frame.lost.dataset.outcome='lost';frame.tops.hidden=frame.won.hidden=frame.lost.hidden=true;frame.tops.append(frame.won,frame.lost);
 const filters=box('div','cam-hist-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Filtrar por deporte');
 for(const [key,text] of [['todos','Todos'],['NFL','NFL'],['Fútbol','Fútbol'],...(viewer?[['mios','Míos']]:[])]){
  const chip=button(text,async()=>{
   if(resultState.filter===key)return;
   Object.assign(resultState,{filter:key,days:RESULT_DAYS,open:null,touched:false,expanded:new Set()});
   for(const other of filters.children)other.setAttribute('aria-pressed',String(other===chip));
   frame.days.classList.add('is-switching');(await loadResultDays())();
  });
  chip.className='cam-hist-chip';chip.dataset.key=key;filters.append(chip);
 }
 frame.days.append(el('h4','Partido por partido','cam-res-title'),filters,frame.list);
 resultFrame=frame;paintResultMine();
 area.replaceChildren(frame.tops,frame.mine,frame.days);
}
async function loadSettleHistory(){
 const area=$('cpSettleHistory');if(!area||!db||!resultsOpen())return;
 const viewer=currentViewerId||'',same=resultFrame?.area===area&&resultFrame.viewer===viewer&&area.contains(resultFrame.days);
 const mine=loadResultMine().catch(()=>null);
 // Votar o volver a la ventana recarga Picks entero: aquí basta con lo tuyo si lo demás es de hace un momento.
 if(same&&Date.now()-resultsAt<RESULT_REST){(await mine)?.();return;}
 if(!same&&resultsMine()&&!viewer)resultState.filter='todos';
 const turn=++resultLoad;area.setAttribute('aria-busy','true');resultsAt=Date.now();
 const paints=await Promise.all([loadResultTops().catch(()=>null),mine,loadResultDays()]);
 if(turn!==resultLoad)return;
 if(resultFrame?.viewer!==viewer||!area.contains(resultFrame.days))buildResults(area,viewer);
 for(const paint of paints)paint?.();
 area.setAttribute('aria-busy','false');
}
window.updateAePicksAdmin=()=>{resultsAt=0;return Promise.all([loadModeration(),loadSettlement(),loadSettleHistory()]);};

function field(label,type='text'){const wrap=el('label',label);const input=el(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;input.required=true;wrap.append(input);return {wrap,input};}
function buildComposer(){
 const form=$('cpForm'),rows=[];
 // La validación la hace onsubmit: el globo del navegador tapaba el botón y salía en su idioma.
 form.noValidate=true;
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
 const longDay=value=>new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
 // El botón apagado siempre dice qué falta de verdad: el momio, la fecha o la captura.
 function publishBlock({valid,decimal,american}){
  if(form.dataset.imported!=='true')return 'Disponible cuando termine de leerse una captura válida.';
  if(!valid)return 'No se lee bien el momio. Prueba con otra captura.';
  if(decimal<2)return 'Momio '+signed(american)+': para publicar, el momio total debe ser +100 o más. Usa «Cambiar captura».';
  const day=eventDay.input.value;
  if(day&&day<todayToronto())return 'El partido de tu captura es del '+longDay(day)+' y ya pasó. Sube una apuesta que aún no se juega.';
  if(day&&day>eventDay.input.max)return 'El partido de tu captura es del '+longDay(day)+'. Solo se publican Picks de los próximos 180 días.';
  return 'Elige la fecha del partido para poder publicar.';
 }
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
  const readable=valid&&decimal>=2&&!!capture?.hasImport(),ready=readable&&validEventDate();
  // Si solo falta la fecha, el botón lleva a elegirla: el campo queda más abajo en el teléfono.
  const askDate=readable&&!ready&&!eventDay.input.readOnly;
  if(!posting)submit.textContent=askDate?'Elegir la fecha':'Publicar Pick';
  submit.disabled=!(ready||askDate)||posting;
  submit.dataset.ready=String(ready&&!posting);
  footerHint.textContent=ready?'Al publicar confirmas que hiciste esta apuesta y revisaste la fecha y el pronóstico.':publishBlock({valid,decimal,american});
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
  $('cpCaptureMore').hidden=!!imported;
  if(!imported)$('cpComposePanel').scrollTop=0;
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
  if(!singles&&capture?.hasImport()&&!eventDay.input.readOnly&&!validEventDate()){
   status.textContent=eventDay.input.value?'Elige una fecha de partido válida: entre hoy y los próximos 180 días.':'';
   eventDay.wrap.scrollIntoView({block:'center'});eventDay.input.focus({preventScroll:true});
   try{eventDay.input.showPicker?.();}catch{}
   return;
  }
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
  finally{posting=false;submit.textContent='Publicar Pick';calculate();if(closer)closer.disabled=false;}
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
 const records=withGuestVotes(r.data||[]);
 target.replaceChildren(...records.map(p=>card(p,true)));
 status.textContent=records.length?'':'Todavía no hay Picks.';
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
  if(pick.data)pick.data=withGuestVotes([pick.data])[0];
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
window.renderCommunityPicksVisibility=()=>{const root=$('communityPicks');if(!root)return;root.hidden=currentCategory!=='Picks';if(!root.hidden){if(!loaded)load();else{if(!resultsAt)void loadSettleHistory();requestAnimationFrame(()=>{sizeFeedWindow();sizePlateWindow($('picksPopular'));sizePlateWindow($('picksQuestioned'));});}}};
function syncPickComposer(){
 const open=Boolean($('cpComposePanel')?.open);
 document.body.classList.toggle('ae-pick-composing',open);
 document.documentElement.classList.toggle('ae-pick-composing',open);
}
function closePickComposer(force=false){
 if(posting&&!force)return;
 const dialog=$('cpComposePanel');
 if(dialog?.open)dialog.close();
 syncPickComposer();
}
async function showPickComposer(){
 const dialog=$('cpComposePanel');if(!dialog)return;
 if(!dialog.open){
  for(const detail of dialog.querySelectorAll('#cpCaptureMore details'))detail.open=false;
  dialog.scrollTop=0;
 }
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
// El Pick con captura: combinadas, goles, jugadores… Desde el 26 dic 2026, aeOpenPickComposer (la entrada
// de toda la web) abre antes la elección de partido (cam-pick-partido.js), que ofrece también esta.
window.aeOpenPickCapture=openPickComposer;
window.aeOpenPickComposer=openPickComposer;
document.addEventListener('cam:pick-publicado',()=>void load());
document.addEventListener('DOMContentLoaded',()=>{
 bindPickOrder();
 buildComposer();
 $('cpPublishCta')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();void window.aeOpenPickComposer();});
 $('cpComposeClose')?.addEventListener('click',()=>closePickComposer());
 $('cpComposePanel')?.addEventListener('close',syncPickComposer);
 $('cpComposePanel')?.addEventListener('cancel',e=>{if(posting)e.preventDefault();});
 renderCommunityPicksVisibility();load();
 const resize=()=>{sizeFeedWindow();sizePlateWindow($('picksPopular'));sizePlateWindow($('picksQuestioned'));};
 window.addEventListener('resize',resize,{passive:true});
 if(document.fonts?.ready)document.fonts.ready.then(resize);
 $('cpReload')?.addEventListener('click',load);
 $('cpViewAll')?.addEventListener('click',()=>{const dlg=$('cpArchiveDialog');if(dlg&&!dlg.open)dlg.showModal();archiveLimit=30;loadArchive();});
 $('cpArchiveClose')?.addEventListener('click',closeArchive);
 $('cpArchiveMore')?.addEventListener('click',()=>{archiveLimit+=30;loadArchive();});
 for(const b of document.querySelectorAll('[data-chef-period]'))b.addEventListener('click',()=>setChefPeriod(b.dataset.chefPeriod));
 for(const b of document.querySelectorAll('[data-chef-view]'))b.addEventListener('click',()=>{chefView=b.dataset.chefView;paintChefTable();});
const id=new URL(location.href).searchParams.get('pick');if(id)showDetail(id);if(db)db.auth.onAuthStateChange(()=>setTimeout(()=>{chefTables.clear();load();const id=new URL(location.href).searchParams.get('pick');if(id)showDetail(id);},0));});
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
 resultsAt=0;   // hay resultados nuevos: la próxima lectura es entera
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


