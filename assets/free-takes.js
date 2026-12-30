/* AE SPORTS · Takes libres creados por la comunidad, sin cuotas ni opciones preestablecidas. */
(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const sports = {all:'Todos',general:'Deporte en general',football:'Fútbol',laliga:'LaLiga',premier:'Premier League',ligamx:'Liga MX',champions:'Champions League',nfl:'NFL',colegial:'Fútbol colegial'};
 let items = [], filter = 'all', busy = false, request = 0, activeSection = '', viewerId = null;
 let replyCounts = null;
 // En el teléfono cada Take es un boleto y se pasan de lado, en carrusel (23 dic 2026); los
 // siguientes se añaden solos al acercarse al final. En el ordenador, lista con «Ver más».
 const onPhone=()=>document.body.dataset.camTabs==='sport';
 const PAGE=20;
 let footballVisibleCount=PAGE;
 // Teléfono (23 dic 2026, pedido de Eduard): la cuerda enseña los más votados; el carrusel, los que
 // te faltan. Primero los que nadie ha votado, luego los demás sin tu voto y al final lo ya votado.
 // El puesto se fija al cargar: votar no mueve la tarjeta.
 let turn=null;
 // Orden de «Últimos Takes» (22 dic 2026), como el de «Últimos Picks».
 // Amados: más votos a favor (▲); si empatan, el que tiene menos en contra.
 // Controversiales: más votos en contra (▼); si empatan, el que tiene más a favor (más dividido).
 // Si siguen igual, el más reciente va antes.
 let feedOrder='recent';
 const ORDER_HINTS={recent:'Más recientes primero',loved:'Más votos a favor primero',disputed:'Más votos en contra primero'};
 const LEAGUE={nfl:'NFL',football:'Fútbol',futbol:'Fútbol',champions:'Champions','champions league':'Champions',laliga:'LaLiga',premier:'Premier','premier league':'Premier',ligamx:'Liga MX'};
 const footballSports=new Set(['football','laliga','premier','ligamx','champions']);
 // Tarjeta rápida (3 nov 2026): votar y responder sin salir de «Últimos Takes».
 // openReply = id del Take con el cuadro de respuesta abierto; drafts guarda lo escrito
 // para que una recarga (p. ej. tras iniciar sesión) no lo borre.
 let openReply=null;
 const drafts=new Map(), notes=new Map(), pendingVotes=new Set(), posting=new Set();
 // Boleto (30 dic 2026): Takes que ya comentaste en esta visita, y si quedó un repintado por hacer mientras escribías.
 const said=new Set();
 let repaintLater=false;
 const SVG={
   send:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20V5M5 12l7-7 7 7"/></svg>',
   up:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5.5 5 13.5h4.4V19h5.2v-5.5H19z"/></svg>',
   down:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 18.5 19 10.5h-4.4V5H9.4v5.5H5z"/></svg>',
   reply:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11.5c0 4-3.6 7-8 7-1.2 0-2.3-.2-3.3-.6L4 19.5l1.3-3.6C4.5 14.7 4 13.2 4 11.5c0-4 3.6-7 8-7s8 3 8 7Z"/></svg>',
   share:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 11v8.5c0 .8.7 1.5 1.5 1.5h11c.8 0 1.5-.7 1.5-1.5V11"/></svg>'
 };
 function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;}
 function button(label,fn,cls='ae-take-button'){const n=el('button',label,cls);n.type='button';n.onclick=fn;return n;}
 // Los Takes de NFL guardan su contexto (división, equipo, tema) en la primera línea.
 function splitNflContext(t){
   const text=String(t.body||'').replace(/\r\n/g,'\n').trim();
   if(t.sport!=='nfl')return {context:'',text};
   const match=text.match(/^NFL((?: · [^\n]*)?)\n\n/);
   if(!match)return {context:'',text};
   return {context:match[1].replace(/^ · /,''),text:text.slice(match[0].length).trim()};
 }
 function kicker(t){
   if(t.sport==='nfl'){
     const {context}=splitNflContext(t);
     const competition=String(t.competition||'').trim();
     return ['NFL',competition&&competition.toUpperCase()!=='NFL'?competition:'',context].filter(Boolean).join(' · ');
   }
   return t.competition||sports[t.sport]||'Deportes';
 }
 const cssId=v=>window.CSS?.escape?window.CSS.escape(String(v)):String(v).replace(/["\\]/g,'\\$&');
 function isOwn(t){return Boolean(viewerId&&t.author_id&&String(viewerId)===String(t.author_id));}
 function status(msg){
   const n=$('freeTakesStatus');if(n)n.textContent=msg;
   const modal=$('aeTakeComposerStatus');if(modal)modal.textContent=msg;
 }
 // Votar sin cuenta: el voto se queda en el teléfono (cam-sin-cuenta.js). Publicar sí la pide.
 async function voter(){
  if(!window.camSinCuenta?.on)return requireLogin();
  const r=await db.auth.getSession();
  return r?.data?.session?.user||{id:null};
 }
 async function requireLogin(resumeComposer=false){
  if(!db)throw Error('No hay conexión.');
  const r=await db.auth.getUser();
  if(r.error&&r.error.name!=='AuthSessionMissingError'&&r.error.code!=='session_not_found')throw r.error;
  if(!r.data?.user){
    if(resumeComposer&&typeof aeRequestPublication==='function'){
      const dialog=$('aeTakeComposerDialog');
      if(dialog?.open)dialog.close();
      await aeRequestPublication('take',()=>{
        if(dialog&&!dialog.open)dialog.showModal();
        status('Sesión iniciada. Toca «Publicar mi Take» para publicarlo.');
      });
    }else if(typeof openUserAuthModal==='function')openUserAuthModal();
    return null;
  }
  return r.data.user;
}
 function sortedSectionTakes(){
   const rows=items.filter(t=>activeSection==='NFL'?(t.sport==='nfl'&&(!window.aeNflTakes||window.aeNflTakes.matches(t))):footballSports.has(t.sport))
     .sort((a,b)=>byVotes(a,b)||new Date(b.created_at)-new Date(a.created_at)||String(b.id||'').localeCompare(String(a.id||'')));
   if(!onPhone())return rows;
   if(!turn)turn=new Map(rows.map((t,i)=>[t,turnOf(t)*1e4+i]).sort((a,b)=>a[1]-b[1]).map(([t],i)=>[String(t.id),i]));
   const place=t=>turn.get(String(t.id))??-1;   // lo publicado después de cargar, delante
   return rows.sort((a,b)=>place(a)-place(b));
 }
 function turnOf(t){
   if(Number(t.my_vote)&&hasDraft(t))return 0;   // lo que dejaste a medio escribir (p. ej. para crear la cuenta), a la vista
   if(isOwn(t))return Date.now()-new Date(t.created_at).getTime()<36e5?0:4;   // el tuyo recién publicado, a la vista
   if(Number(t.my_vote))return 4;
   if(!canHappen(t))return 3;
   return votesOf(t.upvotes)+votesOf(t.downvotes)?2:1;
 }
 // La misma regla que la cuerda: cuenta también lo que se decide al acabar la temporada.
 function canHappen(t){return window.camCuerda?.inPlay?.(t)??window.camTakesOraculo?.isOpen?.(t)!==false;}
 function paintPhoneHeading(rows){
   const left=rows.filter(t=>canHappen(t)&&!isOwn(t)&&!Number(t.my_vote)),fresh=left.filter(t=>!votesOf(t.upvotes)&&!votesOf(t.downvotes)).length;
   $('aeTakesFeedHeading').textContent=left.length?'Te faltan por votar':'Últimos Takes';
   $('aeTakesPickOrder').hidden=true;
   $('aeTakesOrderHint').querySelector('span').textContent=!left.length?'Ya votaste todos los que siguen en juego.'
     :fresh>1?fresh+' todavía no tienen ningún voto.':fresh?'Uno todavía no tiene ningún voto.':'¿Lo firmas o es una burrada?';
 }
 function byVotes(a,b){
   if(feedOrder==='recent')return 0;
   const up=t=>Math.max(0,Number(t.upvotes)||0),down=t=>Math.max(0,Number(t.downvotes)||0);
   return feedOrder==='loved'?up(b)-up(a)||down(a)-down(b):down(b)-down(a)||up(b)-up(a);
 }
 function paintOrder(){
   $('aeTakesPickOrder')?.querySelectorAll('button[data-order]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.order===feedOrder)));
   const hint=$('aeTakesOrderHint')?.querySelector('span');
   if(hint&&hint.textContent!==ORDER_HINTS[feedOrder])hint.textContent=ORDER_HINTS[feedOrder];
 }
 function setOrder(order){
   if(!ORDER_HINTS[order]||order===feedOrder)return;
   feedOrder=order;
   footballVisibleCount=PAGE;
   paintOrder();
   if(!items.length)return;
   render();
   const area=$('freeTakesFeed');if(area)area.scrollTop=area.scrollLeft=0;
   paintCarousel();
   void loadReplyCounts(request);
 }
 function latestTakes(){
   return sortedSectionTakes().slice(0,footballVisibleCount);
 }
 function replyCount(t){return replyCounts?.get(String(t.id))??(replyCounts?0:null);}
 function showReplyCount(reply,t){
   if(!reply)return;
   const count=replyCount(t);
   const badge=reply.querySelector('.ae-take-reply-count');
   badge.textContent=count===null?'':String(count);
   badge.hidden=!count;
   reply.setAttribute('aria-label','Responder al Take: '+t.title+'. '+(count===null?'Número de respuestas no disponible':count+' '+(count===1?'respuesta':'respuestas')));
   const link=reply.closest('article')?.querySelector('.cam-tk-quick-open');
   if(link)link.textContent=count?'Ver conversación ('+count+') ›':'Ver conversación ›';
 }
 async function loadReplyCounts(seq){
   const takes=latestTakes();
   if(!takes.length)return;
   try{
     const result=await db.rpc('ae_public_take_reply_counts',{p_take_ids:takes.map(t=>t.id)});
     if(seq!==request)return;
     if(result.error)throw result.error;
     replyCounts=new Map((result.data||[]).map(r=>[String(r.take_id),Math.max(0,Number(r.reply_count)||0)]));
     const byId=new Map(takes.map(t=>[String(t.id),t]));
     $('freeTakesFeed')?.querySelectorAll('article[data-take-id]').forEach(card=>{
       const take=byId.get(card.dataset.takeId);
       if(take)showReplyCount(card.querySelector('.cam-tk-reply'),take);
       if(take)refreshRow(card,take);
     });
   }catch(_){
     // El fallo de los contadores no debe ocultar los Takes ni inventar ceros.
   }
 }
 function render(){
   const area=$('freeTakesFeed');if(!area)return;
   const phone=onPhone();
   // Con el cuadro de comentar en uso no se repinta: cerraría el teclado. Se hace al salir de él.
   if(phone&&typing()){repaintLater=true;return;}
   repaintLater=false;
   area.classList.remove('is-writing');
   // Al repintar (un Take nuevo, entrar en la cuenta…) se sigue en el mismo Take.
   const at=phone?carousel():null,kept=at&&at.index?at.cards[at.index].dataset.takeId:'';
   area.replaceChildren();
   area.classList.toggle('cam-boleto',phone);
   area.setAttribute('aria-live',phone?'off':'polite');
   const sorted=latestTakes();
   area.setAttribute('aria-label','Últimos Takes de '+(activeSection==='NFL'?'NFL':'Fútbol')+(phone?'. Desliza de lado para leer más.':'. Desplázate hacia abajo para leer más.'));
   const heading=$('aeTakesFeedHeading');
   if(heading)heading.textContent='Últimos Takes';
   // Sin Takes no hay nada que ordenar.
   const order=$('aeTakesOrder');if(order)order.hidden=!sorted.length;
   if(phone&&sorted.length)paintPhoneHeading(sortedSectionTakes());else{$('aeTakesPickOrder').hidden=false;paintOrder();}
   if(!sorted.length){
     const more=$('aeTakesMore');if(more)more.hidden=true;
     const text=activeSection==='NFL'
       ? 'Todavía no hay Takes publicados en NFL. Sé el primero en abrir el debate.'
       : 'Todavía no hay Takes publicados en Fútbol.';
     area.append(el('p',text,'ae-take-empty'));
     paintCarousel();
     return;
   }
   const more=$('aeTakesMore');
   if(more){
     const remaining=Math.max(0,sortedSectionTakes().length-sorted.length);
     more.hidden=phone||!remaining;
     if(!more.hidden){
       const next=Math.min(PAGE,remaining),one=next===1;
       $('aeTakesMoreButton').textContent='Ver '+next+' '+(one?'Take':'Takes')+' '+(feedOrder==='recent'?(one?'anterior':'anteriores'):'más')+' ›';
     }
   }
   // Fútbol y NFL comparten la misma tarjeta: Take, extracto, votos y respuesta rápida.
   for(const t of sorted)area.append(buildCard(t));
   if(phone){
     const again=kept?area.querySelector('article[data-take-id="'+cssId(kept)+'"]'):null;
     area.scrollLeft=again?again.offsetLeft-area.firstElementChild.offsetLeft:0;
   }
   paintCarousel();
 }
 /* ---------- Carrusel del teléfono (23 dic 2026, pedido de Eduard) ----------
    Se desliza con el dedo y encaja en cada Take; asoma el siguiente. Debajo, solo las flechas:
    «3 de 28» lo oyen los lectores de pantalla, no se ve (Eduard pidió quitarlo). */
 function carousel(){
   const area=$('freeTakesFeed'),cards=area?[...area.querySelectorAll(':scope > article')]:[];
   if(!cards.length)return null;
   const step=cards.length>1?cards[1].offsetLeft-cards[0].offsetLeft:area.clientWidth;
   // En el ordenador se ven dos o tres a la vez (cam-ordenador.css): las flechas pasan esos.
   const seen=Math.max(1,Math.round(area.clientWidth/(step||1)));
   return {area,cards,step,seen,index:Math.max(0,Math.min(cards.length-1,Math.round(area.scrollLeft/(step||1))))};
 }
 function paintCarousel(){
   const nav=$('aeTakesNav');if(!nav)return;
   const at=onPhone()?carousel():null,total=at?sortedSectionTakes().length:0;
   nav.hidden=total<2||total<=at.seen;
   if(nav.hidden)return;
   const text=(at.index+1)+(at.seen>1?' a '+Math.min(total,at.index+at.seen):'')+' de '+total,count=$('aeTakesCount');
   if(count.textContent!==text)count.textContent=text;
   $('aeTakesPrev').disabled=at.index===0;
   $('aeTakesNext').disabled=at.index>=total-at.seen;
 }
 function moveCarousel(direction){
   const at=carousel();if(!at)return;
   at.area.scrollTo({left:Math.max(0,Math.min(at.cards.length-1,at.index+direction*at.seen))*at.step,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 }
 function onCarouselScroll(){
   const at=onPhone()?carousel():null;if(!at)return;
   // Quedan tres por ver: se añaden los siguientes al final, sin mover lo que está a la vista.
   if(at.index+at.seen>=at.cards.length-3&&at.cards.length<sortedSectionTakes().length){
     footballVisibleCount=at.cards.length+PAGE;
     for(const t of latestTakes().slice(at.cards.length))at.area.append(buildCard(t));
     void loadReplyCounts(request);
   }
   paintCarousel();
 }
 /* ---------- El Take como boleto (22 dic 2026, pedido de Eduard). Teléfono ----------
    La misma pieza que en Inicio y en Hoy (cam-take-boleto.css). Los votos son los de siempre:
    «Lo firmo» apoya y «Burrada» cuestiona (23 dic 2026, palabras de Eduard), en toda la web. */
 // La barra de votos (23 dic 2026, pedido de Eduard): rojo a la izquierda y azul a la derecha,
 // cada color bajo su botón, con su porcentaje y sus votos encima.
 function boletoMeter(t){
   const up=votesOf(t.upvotes),down=votesOf(t.downvotes),total=up+down;
   const meter=el('div',null,'cam-tkb-meter');
   const track=el('div',null,'cam-tkb-track');
   // Sin votos, la invitación ocupa el sitio de los porcentajes: al votar, los botones no se mueven.
   if(!total){const first=el('div',null,'cam-tkb-legend');first.append(el('span',isOwn(t)?'Nadie ha votado todavía':'Sé el primero en votar','is-first'));meter.append(first,track);return meter;}
   // Con votos en los dos lados, ninguno llega a 0 % ni a 100 % por redondeo.
   const raw=Math.round(up/total*100),yes=up&&down?Math.min(99,Math.max(1,raw)):raw,no=100-yes;
   meter.setAttribute('role','img');
   meter.setAttribute('aria-label',no+' % burrada, '+down+(down===1?' voto. ':' votos. ')+yes+' % lo firma, '+up+(up===1?' voto.':' votos.'));
   const legend=el('div',null,'cam-tkb-legend');
   for(const [cls,pct,n,word] of [['is-no',no,down,down===1?'burrada':'burradas'],['is-yes',yes,up,up===1?'firma':'firmas']]){
     const side=el('span',null,cls);
     side.append(el('strong',pct+'\u00a0%'),el('span',n+' '+word));
     legend.append(side);
     if(n){const part=el('i',null,cls);part.style.setProperty('flex-grow',String(pct),'important');track.append(part);}
   }
   meter.append(legend,track);
   return meter;
 }
 function votesOf(value){return Math.max(0,Number(value)||0);}
 /* ---------- Comentar después de votar (30 dic 2026, pedido de Eduard) ----------
    Con tu voto, donde iba el total de votos sale el cuadro para decir por qué. En reposo ocupa lo mismo
    que esa línea: ni los botones ni las demás tarjetas cambian de sitio. Al tocarlo se abre a todo lo ancho.
    Publica un comentario normal del Take (ae_post_take_reply). Se puede escribir sin cuenta; se pide al publicar. */
 const hasDraft=t=>Boolean((drafts.get(String(t.id))||'').trim());
 const typing=()=>Boolean(document.activeElement?.closest?.('#freeTakesFeed .cam-tkb-why'));
 function boletoRow(t){
   const id=String(t.id),total=votesOf(t.upvotes)+votesOf(t.downvotes);
   const row=el('div',null,'cam-tkb-row');
   const mine=isOwn(t)?0:Number(t.my_vote)||0;
   row.classList.toggle('is-voted',Boolean(mine));
   if(mine&&said.has(id))row.append(el('span','Ya dijiste por qué ✓','cam-tkb-votes is-said'));
   else if(mine)row.append(whyForm(t));
   else row.append(el('span',total?total+(total===1?' voto':' votos'):'','cam-tkb-votes'));
   if(window.CamPickShare&&t.author_id){
     const share=button(null,()=>window.CamPickShare.open(t,{kind:'take',opener:share}),'cam-tkb-share');
     share.setAttribute('aria-label','Compartir Take: '+t.title);
     share.innerHTML=SVG.share;
     row.append(share);
   }
   const talk=boletoTalk(t);
   if(talk)row.append(talk);
   row.classList.toggle('is-guest',Boolean(talk?.matches('.is-guest')));
   row.classList.toggle('is-writing',Boolean(mine)&&!said.has(id)&&hasDraft(t));
   return row;
 }
 // A la derecha: las respuestas o, sin cuenta y ya votado, guardar el voto. El título abre la conversación.
 function boletoTalk(t){
   const count=replyCount(t),mine=!isOwn(t)&&Number(t.my_vote);
   if(mine&&window.camSinCuenta?.has(t.id)){
     const short=matchMedia('(max-width:374px)').matches;   // en los más estrechos no cabe junto al cuadro
     const keep=button(short?'Guárdalo ›':'Guárdalo con tu nombre ›',window.camSinCuenta.enter,'cam-tkb-talk is-guest');
     if(short)keep.setAttribute('aria-label','Guárdalo con tu nombre');
     return keep;
   }
   if(mine&&!count)return null;   // para responder ya está el cuadro
   const talk=button(count?count+(count===1?' respuesta ›':' respuestas ›'):'Responder ›',()=>window.aeTakeReplies?.open(t,{focusComposer:!count}),'cam-tkb-talk');
   talk.setAttribute('aria-label',(count?'Ver '+talk.textContent.replace(' ›','')+' del Take: ':'Responder al Take: ')+t.title);
   return talk;
 }
 const whyAsk=t=>Number(t.my_vote)===1?'¿Por qué sí?':'¿Por qué no?';
 const whyStart=t=>Number(t.my_vote)===1?'Lo firmo porque…':'Es una burrada porque…';
 function whyForm(t){
   const id=String(t.id),form=el('form',null,'cam-tkb-why'),field=el('textarea');
   form.noValidate=true;
   field.name='body';field.rows=1;field.maxLength=900;field.enterKeyHint='enter';
   field.placeholder=whyAsk(t);
   field.setAttribute('aria-label',whyAsk(t)+' Comenta el Take: '+t.title);
   field.value=drafts.get(id)||'';
   field.addEventListener('focus',()=>{
     field.placeholder=whyStart(t);
     openWhy(form);
   });
   field.addEventListener('input',()=>{drafts.set(id,field.value);growWhy(field);});
   field.addEventListener('keydown',event=>{
     if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();form.requestSubmit();}
     if(event.key==='Escape'){event.preventDefault();field.blur();}
   });
   // Se cierra solo si no hay nada escrito, y un momento después: el botón que se está tocando no se mueve bajo el dedo.
   form.addEventListener('focusout',()=>setTimeout(()=>closeWhy(form,t),250));
   const send=el('button',null,'cam-tkb-send');
   send.type='submit';send.innerHTML=SVG.send;
   send.setAttribute('aria-label','Publicar mi razón');
   send.disabled=posting.has(id);
   form.append(field,send);
   form.addEventListener('submit',event=>{event.preventDefault();void postWhy(t,form);});
   if(hasDraft(t))requestAnimationFrame(()=>growWhy(field));
   return form;
 }
 function growWhy(field){
   field.style.setProperty('height','auto','important');
   field.style.setProperty('height',Math.min(field.scrollHeight,132)+'px','important');
 }
 function openWhy(form){
   const row=form.closest('.cam-tkb-row'),area=$('freeTakesFeed');
   if(!row||row.classList.contains('is-writing'))return;
   // La tarjeta crece hacia abajo: los títulos conservan su alto y los botones no se mueven.
   if(!area.classList.contains('is-writing')){
     area.style.setProperty('--tkb-title',row.closest('article').querySelector('.cam-boleto-title').getBoundingClientRect().height+'px');
     area.classList.add('is-writing');
   }
   row.classList.add('is-writing');
   growWhy(form.elements.body);
 }
 function closeWhy(form,t){
   if(form.contains(document.activeElement))return;
   const area=$('freeTakesFeed'),field=form.elements.body;
   if(form.isConnected&&!field.value.trim()){
     drafts.delete(String(t.id));
     field.value='';field.placeholder=whyAsk(t);field.style.removeProperty('height');
     form.closest('.cam-tkb-row').classList.remove('is-writing');
     if(!area.querySelector('.cam-tkb-row.is-writing'))area.classList.remove('is-writing');
   }
   if(repaintLater&&!typing()){render();void loadReplyCounts(request);}
 }
 // Pone al día la fila sin quitar el cuadro si se está usando.
 function refreshRow(card,t){
   const row=card.querySelector('.cam-tkb-row');if(!row)return;
   if(!row.querySelector('.cam-tkb-why')?.contains(document.activeElement)){row.replaceWith(boletoRow(t));return;}
   row.querySelector('.cam-tkb-talk')?.remove();
   const talk=boletoTalk(t);if(talk)row.append(talk);
 }
 async function postWhy(t,form){
   const id=String(t.id),field=form.elements.body,text=field.value.trim();
   if(posting.has(id))return;
   if(text.length<2){field.focus();return;}
   drafts.set(id,field.value);
   const busyNow=on=>{form.querySelector('.cam-tkb-send').disabled=on;field.readOnly=on;};
   try{
     if(typeof db==='undefined'||!db)throw Error('No hay conexión.');
     posting.add(id);busyNow(true);note(t,'');
     const user=(await db.auth.getSession())?.data?.session?.user;
     if(!user){
       // Lo escrito se queda: al entrar, este Take sale el primero, con el cuadro abierto.
       posting.delete(id);busyNow(false);
       if(typeof aeRequestPublication==='function')void aeRequestPublication('reply',()=>{});
       else if(typeof openUserAuthModal==='function')openUserAuthModal();
       return;
     }
     const r=await db.rpc('ae_post_take_reply',{p_take_id:t.id,p_body:text,p_parent_id:null});
     if(r.error)throw r.error;
     const focused=form.contains(document.activeElement);
     drafts.delete(id);said.add(id);posting.delete(id);
     if(replyCounts)replyCounts.set(id,(replyCounts.get(id)||0)+1);
     if(focused)document.activeElement.blur();
     const card=replaceCard(items.find(x=>String(x.id)===id)||t);
     if(focused)card?.querySelector('.cam-tkb-talk,.cam-tkb-open')?.focus({preventScroll:true});
     if(repaintLater){render();void loadReplyCounts(request);}
     document.dispatchEvent(new CustomEvent('ae:takes-updated',{detail:{source:'feed',takeId:id}}));
   }catch(e){
     posting.delete(id);busyNow(false);
     note(t,'No se publicó tu razón. '+(e?.message||'Inténtalo otra vez.'));
   }
 }
 function buildBoleto(t){
   const id=String(t.id),own=isOwn(t);
   const card=el('article',null,'cam-boleto-card cam-tkb');
   card.dataset.takeId=id;
   const top=el('div',null,'cam-boleto-top'),who=el('span'),name=String(t.author||'Aficionado').replace(/^@+/,'');
   const author=button('@'+name,()=>{if(typeof openAePublicProfile==='function'&&t.author_id)openAePublicProfile(t.author_id);},'cam-tkb-author');
   author.setAttribute('aria-label','Ver perfil y Takes de '+name);
   author.dataset.camAuthorId=String(t.author_id||'');
   const when=new Date(t.created_at);
   who.append(author);
   if(!Number.isNaN(when.getTime())){
     const date=el('time',when.toLocaleDateString('es',{day:'numeric',month:'short'}));
     date.dateTime=t.created_at;who.append(' · ',date);
   }
   top.append(who,el('span',LEAGUE[String(t.competition||'').trim().toLowerCase()]||t.competition||LEAGUE[t.sport]||kicker(t)));
   const heading=el('h3',null,'cam-boleto-title');
   const open=button(t.title,()=>window.aeTakeReplies?.open(t),'cam-tk-open cam-tkb-open');
   open.setAttribute('aria-label','Leer Take y abrir conversación: '+t.title);
   heading.append(open);
   const cut=el('div',null,'cam-boleto-cut');cut.setAttribute('aria-hidden','true');
   const foot=el('div',null,'cam-boleto-foot');
   // Nadie vota su propio Take.
   if(!own){
     const mine=Number(t.my_vote)||0;
     const choices=el('div',null,'cam-boleto-choices');
     choices.setAttribute('role','group');
     choices.setAttribute('aria-label','¿Lo firmas o es una burrada?');
     for(const [value,cls,text] of [[-1,'is-no','Burrada'],[1,'is-yes','Lo firmo']]){
       const b=button(text,()=>vote(t,value),'cam-boleto-choice '+(mine&&mine!==value?'is-plain':cls));
       b.dataset.vote=value===1?'up':'down';
       b.disabled=busy||pendingVotes.has(id);
       b.setAttribute('aria-pressed',String(mine===value));
       choices.append(b);
     }
     foot.append(choices);
   }
   foot.append(boletoMeter(t),boletoRow(t));
   if(typeof currentAdmin!=='undefined'&&currentAdmin)foot.append(adminRow(t));
   const text=el('p',notes.get(id)||'','cam-tk-note');
   text.setAttribute('role','status');text.setAttribute('aria-live','polite');
   foot.append(text);
   card.append(top,heading,cut,foot);
   return card;
 }
 // Solo admins: elegir el Take histórico de su deporte (15 dic 2026) y ocultar.
 function adminRow(t){
   const admin=el('div',null,'cam-tk-admin');
   const historicSport=t.sport==='nfl'?'nfl':HISTORIC_FOOTBALL.has(t.sport)?'football':'';
   if(historicSport)admin.append(historicButton(t,historicSport));
   admin.append(button('Ocultar',async()=>{
     if(!confirm('¿Ocultar este Take?'))return;try{const r=await db.rpc('ae_hide_free_take',{p_take_id:t.id});if(r.error)throw r.error;await load();}catch(e){status(e.message||'No se pudo ocultar.');}
   },'ae-take-minor cam-tk-hide'));
   return admin;
 }
 // Take histórico (15 dic 2026): uno por deporte, lo eligen los admins desde la tarjeta.
 const HISTORIC_FOOTBALL=new Set(['football','laliga','premier','ligamx','champions']);
 function historicButton(t,sport){
   const id=String(t.id),label=sport==='nfl'?'NFL':'Fútbol';
   const isChosen=window.aeSportTakeHistoricIds?.[sport]===id;
   const b=button(null,async()=>{
     const ask=isChosen
       ?'¿Quitar este Take como Take histórico de '+label+'?'
       :'¿Hacer este Take el Take histórico de '+label+'? Sustituye al que haya.';
     if(!confirm(ask))return;
     b.disabled=true;
     try{
       const r=await db.rpc('ae_set_sport_take_historic',{p_sport:sport,p_take_id:isChosen?null:t.id});
       if(r.error)throw r.error;
       if(window.aeSportTakeHistoricIds)window.aeSportTakeHistoricIds[sport]=isChosen?'':id;
       status(isChosen?'Take histórico quitado.':'Take histórico de '+label+' actualizado.');
       await window.refreshAeSportTopTakes?.(true);
       render();
     }catch(e){status(e.message||'No se pudo cambiar el Take histórico.');b.disabled=false;}
   },'cam-tk-historic');
   b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+(window.aeTakeLaurel||'')+'"/></svg>';
   b.append(el('span',isChosen?'Take histórico':'Hacer Take histórico'));
   b.setAttribute('aria-pressed',String(isChosen));
   b.setAttribute('aria-label',isChosen?'Es el Take histórico de '+label+'. Tocar para quitarlo.':'Hacer este Take el Take histórico de '+label);
   return b;
 }
 // Al cargar o cambiar el Take histórico, los admins ven el botón marcado en su tarjeta.
 document.addEventListener('ae:take-historic-changed',()=>{
   if(typeof currentAdmin!=='undefined'&&currentAdmin&&$('freeTakesFeed')?.querySelector('.cam-tk-historic'))render();
 });
 function buildCard(t){
   if(onPhone())return buildBoleto(t);
   const own=isOwn(t);
   const id=String(t.id);
   const card=el('article',null,'ae-free-take-card cam-tk');
   card.dataset.takeId=id;
   // Acento basado exclusivamente en el deporte real; no altera contenido ni votos.
   card.dataset.sport=Object.prototype.hasOwnProperty.call(sports,t.sport)?t.sport:'general';

   // Autor y fecha arriba, como una publicación; compartir a la derecha.
   const top=el('div',null,'cam-tk-top');
   const name=String(t.author||'Aficionado').replace(/^@+/,'');
   const avatar=el('span',name.charAt(0).toUpperCase()||'A','cam-tk-avatar');
   avatar.setAttribute('aria-hidden','true');
   // Foto = escudo de su rango (cam-leagues.js; si aún no cargó, lo convierte al llegar).
   avatar.dataset.rankFace=String(t.author_id||'');window.CamLeagues?.avatar?.(avatar,t.author_id);
   const author=button('@'+name,()=>{
     if(typeof openAePublicProfile==='function'&&t.author_id)openAePublicProfile(t.author_id);
   },'ae-take-author-link cam-tk-author');
   author.setAttribute('aria-label','Ver perfil y Takes de '+name);
   author.dataset.camAuthorId=String(t.author_id||'');
   const when=new Date(t.created_at);
   const date=el('time',Number.isNaN(when.getTime())?'':when.toLocaleDateString('es',{day:'numeric',month:'short'}),'ae-take-date cam-tk-date');
   date.dateTime=t.created_at||'';
   top.append(avatar,author,date);
   // Botón pequeño para compartir el Take como ficha «La cita».
   if(window.CamPickShare&&t.author_id){
     const share=button(null,()=>window.CamPickShare.open(t,{kind:'take',opener:share}),'cam-take-share-mini cam-tk-share');
     share.setAttribute('aria-label','Compartir Take: '+t.title);
     share.title='Compartir';
     share.innerHTML=SVG.share;
     top.append(share);
   }

   const label=el('p',kicker(t),'cam-tk-kicker');
   const heading=el('h3',undefined,'cam-tk-title');
   const openTake=button(t.title,()=>window.aeTakeReplies?.open(t),'cam-tk-open');
   openTake.setAttribute('aria-label','Leer Take y abrir conversación: '+t.title);
   heading.append(openTake);
   const preview=splitNflContext(t).text;
   card.append(top,label,heading);
   if(preview)card.append(el('p',preview,'cam-tk-excerpt'));

   // Acciones: votar arriba/abajo y responder, siempre visibles en la tarjeta.
   const actions=el('div',null,'cam-tk-actions');
   const votes=el('div',null,'cam-tk-vote');
   votes.setAttribute('role','group');
   votes.setAttribute('aria-label','Votar este Take');
   const pending=pendingVotes.has(id);
   for(const [val,count] of [[1,t.upvotes],[-1,t.downvotes]]){
     const n=Math.max(0,Number(count)||0);
     const b=button(null,()=>vote(t,val),'cam-football-vote cam-tk-vote-btn');
     b.dataset.vote=val===1?'up':'down';
     b.innerHTML=val===1?SVG.up:SVG.down;
     b.append(el('span',String(n),'cam-football-vote-count'));
     b.disabled=busy||own||pending;
     b.setAttribute('aria-pressed',String(Number(t.my_vote)===val));
     b.setAttribute('aria-label',(val===1?'Lo firmo. Firmas: ':'Burrada. Votos: ')+n+(own?'. No puedes votar tu propio Take.':''));
     b.title=own?'No puedes votar tu propio Take':(val===1?'Lo firmo':'Burrada');
     votes.append(b);
   }
   const reply=button(null,()=>toggleQuick(t),'ae-take-reply-link cam-football-replies cam-tk-reply');
   reply.innerHTML=SVG.reply;
   reply.append(el('span','Responder','cam-tk-reply-label'),el('span',null,'ae-take-reply-count'));
   reply.setAttribute('aria-expanded',String(openReply===id));
   reply.setAttribute('aria-controls','camTkQuick-'+id);
   showReplyCount(reply,t);
   actions.append(votes,reply);
   card.append(actions);
   if(typeof currentAdmin!=='undefined'&&currentAdmin)card.append(adminRow(t));

   // Respuesta rápida dentro del cuadro.
   const form=el('form',null,'cam-tk-quick');
   form.id='camTkQuick-'+id;
   form.hidden=openReply!==id;
   form.noValidate=true;
   const field=el('textarea',null,'cam-tk-quick-text');
   field.name='body';
   field.rows=2;
   field.maxLength=900;
   field.placeholder='Responde a @'+name+'…';
   field.setAttribute('aria-label','Tu respuesta al Take: '+t.title);
   field.value=drafts.get(id)||'';
   field.addEventListener('input',()=>{drafts.set(id,field.value);grow(field);});
   field.addEventListener('keydown',event=>{
     if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();form.requestSubmit?.();}
     if(event.key==='Escape'){event.preventDefault();closeQuick(t);}
   });
   const row=el('div',null,'cam-tk-quick-row');
   const full=button(null,()=>window.aeTakeReplies?.open(t),'cam-tk-quick-open');
   const cancel=button('Cancelar',()=>closeQuick(t),'cam-tk-quick-cancel');
   const send=el('button',posting.has(id)?'Publicando…':'Publicar','cam-tk-quick-send');
   send.type='submit';
   send.disabled=posting.has(id);
   row.append(full,cancel,send);
   form.append(field,row);
   form.addEventListener('submit',event=>{event.preventDefault();postQuick(t,form);});
   card.append(form);
   if(Number(t.my_vote)&&window.camSinCuenta?.has(id))card.append(window.camSinCuenta.offer('voto'));
   const note=el('p',notes.get(id)||'','cam-tk-note');
   note.setAttribute('role','status');
   note.setAttribute('aria-live','polite');
   card.append(note);
   showReplyCount(reply,t);

   // Tocar el título, el texto o el fondo de la tarjeta abre la conversación completa.
   card.addEventListener('click',event=>{
     if(event.target.closest('button,a,textarea,input,form,.cam-tk-note'))return;
     if(String(window.getSelection?.()||'').trim())return;
     window.aeTakeReplies?.open(t);
   });
   return card;
 }
 function grow(field){
   if(!field)return;
   field.style.height='auto';
   field.style.height=Math.min(field.scrollHeight+2,140)+'px';
 }
 function replaceCard(t,focusSelector){
   const area=$('freeTakesFeed');
   const old=area?.querySelector('article[data-take-id="'+cssId(String(t.id))+'"]');
   if(!old)return null;
   const fresh=buildCard(t);
   // Votar y tocar el cuadro antes de que conteste el servidor, o cambiar el voto mientras se escribe (el iPhone no
   // quita el foco del texto al tocar un botón): cambia todo menos el cuadro.
   const why=old.querySelector('.cam-tkb-why');
   if(why?.contains(document.activeElement)&&fresh.querySelector('.cam-tkb-why')){
     for(const part of ['.cam-boleto-choices','.cam-tkb-meter','.cam-tk-note'])old.querySelector(part)?.replaceWith(fresh.querySelector(part));
     const field=why.elements.body;
     field.placeholder=whyStart(t);field.setAttribute('aria-label',fresh.querySelector('.cam-tkb-why textarea').getAttribute('aria-label'));
     paintPhoneHeading(sortedSectionTakes());
     return old;
   }
   old.replaceWith(fresh);
   if(!area.querySelector('.cam-tkb-row.is-writing'))area.classList.remove('is-writing');
   if(onPhone())paintPhoneHeading(sortedSectionTakes());
   if(focusSelector)fresh.querySelector(focusSelector)?.focus({preventScroll:true});
   return fresh;
 }
 function note(t,text){
   const id=String(t.id);
   if(text)notes.set(id,text);else notes.delete(id);
   const n=$('freeTakesFeed')?.querySelector('article[data-take-id="'+cssId(id)+'"] .cam-tk-note');
   if(n)n.textContent=text||'';
 }
 function openQuick(t){
   const id=String(t.id);
   openReply=id;
   note(t,'');
   // Cierra cualquier otro cuadro abierto y abre este.
   $('freeTakesFeed')?.querySelectorAll('.cam-tk-quick:not([hidden])').forEach(form=>{
     const other=form.closest('article');
     if(other&&other.dataset.takeId!==id){
       form.hidden=true;
       other.querySelector('.cam-tk-reply')?.setAttribute('aria-expanded','false');
     }
   });
   const card=$('freeTakesFeed')?.querySelector('article[data-take-id="'+cssId(id)+'"]');
   if(!card)return;
   card.querySelector('.cam-tk-quick').hidden=false;
   card.querySelector('.cam-tk-reply')?.setAttribute('aria-expanded','true');
   const field=card.querySelector('.cam-tk-quick-text');
   grow(field);
   field?.focus({preventScroll:true});
   // Que se vean el cuadro y su botón «Publicar», también si la tarjeta está al fondo de la lista.
   card.querySelector('.cam-tk-quick-row')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
 }
 function closeQuick(t){
   const id=String(t.id);
   if(openReply===id)openReply=null;
   const card=$('freeTakesFeed')?.querySelector('article[data-take-id="'+cssId(id)+'"]');
   if(!card)return;
   card.querySelector('.cam-tk-quick').hidden=true;
   const reply=card.querySelector('.cam-tk-reply');
   reply?.setAttribute('aria-expanded','false');
   reply?.focus({preventScroll:true});
 }
 function toggleQuick(t){
   if(openReply===String(t.id))return closeQuick(t);
   // Para responder hace falta una cuenta; después de entrar se vuelve a este cuadro.
   if(typeof aeRequestPublication==='function')return aeRequestPublication('reply',()=>openQuick(t));
   requireLogin().then(user=>{if(user)openQuick(t);}).catch(e=>note(t,e.message||'No se pudo comprobar tu sesión.'));
 }
 async function postQuick(t,form){
   const id=String(t.id);
   if(posting.has(id))return;
   const text=form.elements.body.value.trim();
   if(text.length<2){note(t,'Escribe al menos dos caracteres.');form.elements.body.focus();return;}
   if(text.length>900){note(t,'La respuesta debe tener menos de 900 caracteres.');return;}
   try{
     if(typeof db==='undefined'||!db)throw Error('No hay conexión.');
     const session=await db.auth.getUser();
     if(!session.data?.user){
       drafts.set(id,text);
       if(typeof aeRequestPublication==='function')await aeRequestPublication('reply',()=>openQuick(t));
       else if(typeof openUserAuthModal==='function')openUserAuthModal();
       return;
     }
     posting.add(id);
     replaceCard(t);
     const r=await db.rpc('ae_post_take_reply',{p_take_id:t.id,p_body:text,p_parent_id:null});
     if(r.error)throw r.error;
     drafts.delete(id);
     if(openReply===id)openReply=null;
     if(replyCounts)replyCounts.set(id,(replyCounts.get(id)||0)+1);
     notes.set(id,'Respuesta publicada ✓');
     posting.delete(id);
     replaceCard(t,'.cam-tk-reply');
     setTimeout(()=>{if(notes.get(id)==='Respuesta publicada ✓')note(t,'');},6000);
     document.dispatchEvent(new CustomEvent('ae:takes-updated',{detail:{source:'feed',takeId:id}}));
   }catch(e){
     posting.delete(id);
     notes.set(id,'No se pudo publicar la respuesta. '+(e.message||''));
     replaceCard(t,'.cam-tk-quick-text');
   }finally{
     posting.delete(id);
   }
 }
 async function load(options={}){
   const silent=options.silent===true;
   const seq=++request;
   replyCounts=null;
   if(!silent)turn=null;
   const area=$('freeTakesFeed');
   if(typeof db==='undefined'||!db){
     if(area)area.replaceChildren(el('p','No hay conexión con los Takes.','ae-take-empty'));
     return status('No hay conexión.');
   }
   if(area&&!silent)area.replaceChildren(el('p','Cargando Takes publicados…','ae-take-empty'));
   if(!silent)status('');
   const finishEntrance=silent?null:window.camPageLoader?.begin?.();
   try {
     const [r, viewer] = await Promise.all([
       db.rpc('ae_public_take_feed',{p_sport:filter}),
       db.auth.getUser().catch(()=>({data:{user:null}}))
     ]);
     if(seq!==request)return;
     if(r.error)throw r.error;
     viewerId=viewer.data?.user?.id||null;
     items=r.data||[];
     render();
     await loadReplyCounts(seq);
   } catch(e) {
     if(seq!==request)return;
     if(silent)return;
     items=[];
     if(area)area.replaceChildren(el('p','No se pudo cargar el historial. Intenta actualizar.','ae-take-empty'));
     status('No se pudieron cargar los Takes. '+(e.message||''));
   } finally { finishEntrance?.(); }
 }
 // Pasar de un voto a otro: quita el anterior y suma el nuevo (votar dos veces lo mismo lo retira).
 function applyVote(t,next){
   const prev=Number(t.my_vote)||0;
   if(prev===1)t.upvotes=Math.max(0,(Number(t.upvotes)||0)-1);
   if(prev===-1)t.downvotes=Math.max(0,(Number(t.downvotes)||0)-1);
   if(next===1)t.upvotes=(Number(t.upvotes)||0)+1;
   if(next===-1)t.downvotes=(Number(t.downvotes)||0)+1;
   t.my_vote=next||null;
 }
 async function vote(t,value){
   const id=String(t.id);
   if(busy||pendingVotes.has(id))return;
   const focus='[data-vote="'+(value===1?'up':'down')+'"]';
   try{
     const user=await voter();if(!user)return;
     if(String(user.id)===String(t.author_id)){note(t,'No puedes votar tu propio Take.');return;}
     const prev=Number(t.my_vote)||0;
     const expected=prev===value?0:value;
     pendingVotes.add(id);
     applyVote(t,expected);
     note(t,'');
     replaceCard(t,focus);
     try{
       const r=await db.rpc('ae_vote_free_take',{p_take_id:t.id,p_value:value});
       if(r.error)throw r.error;
       // El servidor devuelve el voto que queda (1, -1 o 0); si no lo dice, vale lo esperado.
       const saved=[1,-1,0].includes(Number(r.data))&&r.data!==null?Number(r.data):expected;
       if(saved!==expected)applyVote(t,saved);
     }catch(e){
       applyVote(t,prev);
       notes.set(id,'No se pudo guardar tu voto. '+(e.message||''));
     }
     pendingVotes.delete(id);
     replaceCard(t,focus);
     document.dispatchEvent(new CustomEvent('ae:takes-updated',{detail:{source:'feed',takeId:id}}));
   }catch(e){note(t,e.message||'No se pudo votar.');}
   finally{pendingVotes.delete(id);}
 }
 async function create(e){
   e.preventDefault();if(busy)return;
   const form=e.currentTarget,send=form.querySelector('button[type="submit"]');
   try{
     // 14 dic 2026: Fútbol, NFL u «Otros» (sport general/colegial con el deporte como
     // competición). La liga es opcional en Fútbol y NFL: vacía, el servidor pone «Fútbol»/«NFL».
     // Se revisa antes de pedir la cuenta, para no pedirla con el formulario a medias.
     const problem=window.camTakeComposer?.check?.();
     if(problem)throw Error(problem);
     if(!await requireLogin(true))return;
     const selected=form.elements.sport.value;
     const competition=form.elements.competition.value.trim();
     const title=form.elements.title.value.trim();
     const body=form.elements.body.value.trim();
     if(!['football','nfl','general','colegial'].includes(selected))throw Error('Elige el deporte: Fútbol, NFL u Otros.');
     if((selected==='general'||selected==='colegial')&&competition.length<2)throw Error('En «Otros», elige de qué deporte es tu Take.');
     if(competition.length===1||competition.length>80)throw Error('La liga o competición necesita de 2 a 80 caracteres.');
     if(title.length<5)throw Error('Ponle un título de al menos 5 letras.');
     if(body.length<15)throw Error('Escribe tu Take (al menos una frase).');
     // Sin máximo de caracteres (14 dic); solo el tope de seguridad de la base (50.000).
     if(body.length>50000)throw Error('Tu Take es demasiado largo para publicarlo de una vez.');
     busy=true;send.disabled=true;status('');
     const r=await db.rpc('ae_post_free_take',{
       p_sport:selected,
       p_competition:competition||null,
       p_title:title,
       p_body:body
     });
     if(r.error)throw r.error;
     window.aeDraftGuard?.clear('take');
     form.reset();
     window.camTakeComposer?.done?.(title);
     if(activeSection)await load();
     document.dispatchEvent(new Event('ae:takes-updated'));
     status('Take publicado con tu nombre y la fecha.');
   }catch(err){status(err.message||'No se pudo publicar.');}
   finally{busy=false;send.disabled=false;}
 }
 function visibility(){
   const root=$('freeTakes');if(!root)return;
   const section=typeof currentCategory==='undefined'?'':currentCategory;
   root.hidden=section!=='Fútbol' && section!=='NFL';
   root.dataset.sport=section==='NFL'?'nfl':section==='Fútbol'?'football':'';
   if(root.hidden){activeSection='';request++;window.aeTakeRankings?.setSport('');return;}
   const changed=activeSection!==section;
   activeSection=section;
   window.aeTakeRankings?.setSport(section);
   if(changed){
     filter=section==='NFL'?'nfl':'all';
     if($('freeTakesSort'))$('freeTakesSort').value='new';
     if($('aeNflFeedDivision'))$('aeNflFeedDivision').value='';
     if($('aeNflFeedFilterWrap'))$('aeNflFeedFilterWrap').hidden=true;
     if($('freeTakesFilterWrap'))$('freeTakesFilterWrap').hidden=true;
     if($('freeTakesSportFilter'))$('freeTakesSportFilter').value=filter;
     footballVisibleCount=PAGE;
     feedOrder='recent';
     paintOrder();
     openReply=null;
     $('freeTakesTitle').textContent='Demuestra tu conocimiento';
   }
   if(changed){items=[];load();}
   else if(!items.length && !busy)load();
 }
 window.renderFreeTakesVisibility=visibility;
 // preset (opcional, 12 nov 2026): {competition,title} para empezar un Take desde el duelo de NFL.
 // Solo rellena un formulario vacío: nunca pisa un borrador.
 // 18 nov 2026 (pedido de Eduard): se puede escribir el Take sin cuenta. La cuenta
 // se pide al tocar «Publicar» (create → requireLogin(true)), y después el formulario
 // vuelve abierto con el texto intacto.
 window.aeOpenTakeComposer=(requestedSport,preset)=>{
  return (async()=>{
   await window.aeDraftGuard?.restore('take');
   const dialog=$('aeTakeComposerDialog');
   const form=$('freeTakesForm');
   if(!dialog||!form)return;
   if(dialog.open)return;
   let signed=true;
   try{const r=await db?.auth?.getSession?.();signed=Boolean(r?.data?.session?.user);}catch{}
   status('');
   form.querySelector('button[type="submit"]').textContent='Publicar mi Take';
   const hasDraft=Boolean(form.elements.competition.value||form.elements.title.value||form.elements.body.value);
   const section=requestedSport==='NFL'||requestedSport==='Fútbol'
     ?requestedSport:(activeSection==='NFL'||activeSection==='Fútbol'?activeSection:'');
   const value=section==='NFL'?'nfl':section==='Fútbol'?'football':'';
   if(value&&!hasDraft){
     const radio=form.querySelector('input[name="sport"][value="'+value+'"]');
     if(radio)radio.checked=true;
   }
   const filled=!hasDraft&&preset&&typeof preset==='object';
   if(filled){
     if(typeof preset.competition==='string')form.elements.competition.value=preset.competition.slice(0,80);
     if(typeof preset.title==='string')form.elements.title.value=preset.title.slice(0,160);
   }
   if(!dialog.open)dialog.showModal();
   // 25 dic 2026: se empieza por la frase. Con una idea ya puesta, directo al porqué.
   const step=window.camTakeComposer?.start?.({filled,note:signed?'':'Al publicarlo te pediremos iniciar sesión.'});
   window.setTimeout(()=>{
     if(window.camTakeDictation?.listening)return;   // dictando, el teclado estorba
     (step!=='remate'?form.elements.title:filled?form.elements.body:null)?.focus();
   },40);
  })();
 };
 document.addEventListener('DOMContentLoaded',()=>{
   $('freeTakesForm')?.addEventListener('submit',create);
   $('freeTakesForm')?.addEventListener('input',()=>{
     if(!busy)$('freeTakesForm').querySelector('button[type="submit"]').textContent='Publicar mi Take';
   });
   $('aeSportTakePublish')?.addEventListener('click',()=>window.aeOpenTakeComposer());
   $('aeTakeComposerClose')?.addEventListener('click',()=>$('aeTakeComposerDialog')?.close());
   // Keep drafts open during backdrop taps, Escape and mobile back gestures.
   $('aeTakeComposerDialog')?.addEventListener('cancel',event=>event.preventDefault());
   $('freeTakesSportFilter')?.addEventListener('change',e=>{filter=e.target.value;footballVisibleCount=PAGE;load();});
   $('aeTakesPickOrder')?.addEventListener('click',event=>setOrder(event.target.closest('button[data-order]')?.dataset.order));
   let frame=0;
   $('freeTakesFeed')?.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;onCarouselScroll();});},{passive:true});
   $('aeTakesPrev')?.addEventListener('click',()=>moveCarousel(-1));
   $('aeTakesNext')?.addEventListener('click',()=>moveCarousel(1));
   $('aeTakesMoreButton')?.addEventListener('click',event=>{
     if(activeSection!=='Fútbol'&&activeSection!=='NFL')return;
     const area=$('freeTakesFeed');if(!area)return;
     const scroll=area.scrollTop,shown=area.querySelectorAll(':scope > article').length;
     footballVisibleCount+=PAGE;
     render();
     area.scrollTop=scroll;
     // La lista tiene su propio desplazamiento: se va al primero de los nuevos, que si no
     // quedarían al final sin que nada cambiara a la vista.
     const first=area.querySelectorAll(':scope > article')[shown];
     if(first){
       const top=area.scrollTop+first.getBoundingClientRect().top-area.getBoundingClientRect().top;
       const near=Math.abs(top-area.scrollTop)<=area.clientHeight*2&&!matchMedia('(prefers-reduced-motion:reduce)').matches;
       area.scrollTo({top,behavior:near?'smooth':'auto'});
       // Que el primero no quede tapado por la barra Hoy · Quiniela · Takes.
       const bar=document.querySelector('#camSectionTabs')?.getBoundingClientRect();
       const hiddenBy=(bar?.height?bar.bottom:70)+10-Math.max(first.getBoundingClientRect().top,area.getBoundingClientRect().top);
       if(hiddenBy>0)window.scrollBy({top:-hiddenBy,behavior:near?'smooth':'auto'});
       // Con el teclado, el foco sigue en la lista (el botón puede haber desaparecido).
       if(!event.detail)first.querySelector('.cam-tk-title button')?.focus({preventScroll:true});
     }
     void loadReplyCounts(request);
   });
   db?.auth.onAuthStateChange(()=>setTimeout(()=>{if(typeof currentCategory!=='undefined'&&(currentCategory==='Fútbol'||currentCategory==='NFL'))load();},150));
   document.addEventListener('ae:takes-updated',event=>{
     // Los votos y respuestas hechos en la propia tarjeta ya están pintados.
     if(event.detail?.source==='feed')return;
     // Quien ya dijo por qué dentro del Take (ae-take-replies.js) no lo vuelve a tener pendiente en la tarjeta.
     if(event.detail?.said){said.add(String(event.detail.takeId));drafts.delete(String(event.detail.takeId));}
     if(activeSection==='NFL'||activeSection==='Fútbol')load({silent:['live','cuerda'].includes(event.detail?.source)});
   });
   // «¿Va a pasar?» lo decide cam-takes-oraculo.js, que carga después: se repasa al terminar.
   window.addEventListener('load',()=>{if(onPhone()&&items.length){turn=null;render();void loadReplyCounts(request);}},{once:true});
   // La cuerda ya sabe qué Takes están sellados: cambian los botones de esos boletos, no su sitio.
   document.addEventListener('cam:takes-sellados',()=>{if(onPhone()&&items.length){render();void loadReplyCounts(request);}});
   document.addEventListener('cam:sport-layout',()=>{if(items.length){footballVisibleCount=PAGE;render();void loadReplyCounts(request);}});
   // Las flechas dependen de cuántos boletos caben: se repasan al abrir la pestaña y al cambiar el ancho.
   const recount=()=>requestAnimationFrame(()=>{if(onPhone()&&$('freeTakesFeed')?.getClientRects().length)paintCarousel();});
   document.addEventListener('cam:section-tab',recount);
   window.addEventListener('resize',recount,{passive:true});
   visibility();
 });
})();
