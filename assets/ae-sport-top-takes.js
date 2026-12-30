/* AE SPORTS: destacados de Takes por deporte, sin sustituir los comentarios de portada. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const footballSports=new Set(['football','laliga','premier','ligamx','champions']);
 let request=0,current='',lastRun=0;
 // Take histórico elegido por los admins, por deporte (lo leen las tarjetas de free-takes.js).
 const chosen={nfl:'',football:''};
 window.aeSportTakeHistoricIds=chosen;
 const el=(tag,text,cls)=>{
   const n=document.createElement(tag);
   if(text!==undefined)n.textContent=String(text);
   if(cls)n.className=cls;
   return n;
 };

 let desktopHomeMarker=null;
 let nflAlignFrame=0;
 function alignNflOpinions(){
   if(nflAlignFrame)return;
   nflAlignFrame=requestAnimationFrame(()=>{
     nflAlignFrame=0;
     const root=$('aeSportTakeLeaders'),cards=$('articlesGrid');
     if(!root)return;
     if(!window.matchMedia('(min-width:961px)').matches||
       !document.body.classList.contains('ae-is-nfl')||root.hidden||
       !root.parentElement?.matches('#mainContent .editorial-layout > aside')||
       !cards||cards.hidden||cards.classList.contains('hidden')){
       root.style.removeProperty('--ae-nfl-opinions-height');
       return;
     }
     const height=Math.round(cards.getBoundingClientRect().bottom-root.getBoundingClientRect().top);
     if(height>=250&&height<=4000)root.style.setProperty('--ae-nfl-opinions-height',height+'px');
     else root.style.removeProperty('--ae-nfl-opinions-height');
   });
 }
 function watchNflNews(){
   const grid=$('articlesGrid');
   if('ResizeObserver' in window){
     const observer=new ResizeObserver(alignNflOpinions);
     if(grid)observer.observe(grid);
     const heading=$('aeNewsHeadingRow');if(heading)observer.observe(heading);
   }
   if(grid&&'MutationObserver' in window){
     new MutationObserver(alignNflOpinions).observe(grid,{childList:true});
   }
   window.addEventListener('resize',alignNflOpinions,{passive:true});
   alignNflOpinions();
 }
 function syncFootballDesktopPlacement(){
   const root=$('aeSportTakeLeaders');
   // Escritorio (8 nov 2026): mientras está en el carril derecho, cam-escritorio.js
   // lo devuelve a su sitio al cambiar de pestaña.
   if(root&&root.closest('#camDeskAside'))return;
   const layout=document.querySelector('#mainContent .editorial-layout');
   const sidebar=layout?.querySelector('aside');
   if(!root||!layout||!sidebar)return;
   if(!desktopHomeMarker){
     desktopHomeMarker=document.createComment('AE Sports: posición original de Takes deportivos');
     sidebar.insertBefore(desktopHomeMarker,root.parentElement===sidebar?root:null);
   }
   const section=typeof currentCategory==='undefined'?'':currentCategory;
   // Fútbol: ambas clasificaciones van dentro de la sección editorial,
   // justo debajo del encabezado y antes del historial, a cualquier ancho.
   if(section==='Fútbol'){
     const feed=$('freeTakes'),history=$('aeTakesFeedHeading');
     const before=$('camTakesTemporada')||history;   // el top 10 del mundo va entre la cuerda y el carrusel
     if(feed&&history?.parentElement===feed&&before&&
        (root.parentElement!==feed||root.nextElementSibling!==before)){
       feed.insertBefore(root,before);
     }
     return;
   }
   // NFL: las opiniones destacadas van justo antes de los Takes publicados
   // («Últimos Takes»). Desde el 12 nov 2026 «Demuestra tu conocimiento» cierra
   // la sección y «Tu Take» la abre. Mover el nodo existente conserva votos,
   // comentarios y escuchas.
   if(section==='NFL'){
     const feed=$('freeTakes'),anchor=$('camTakesTemporada')||$('aeTakesFeedHeading');
     if(feed&&anchor?.parentElement===feed&&
        (root.parentElement!==feed||root.nextElementSibling!==anchor)){
       feed.insertBefore(root,anchor);
     }
     root.style.removeProperty('--ae-nfl-opinions-height');
     return;
   }
   // Al volver a la portada, restaurar el nodo en su sitio original.
   if(root.parentElement!==sidebar||desktopHomeMarker.nextSibling!==root){
     desktopHomeMarker.after(root);
   }
 }
 async function refreshHistoric(sport,section,seq){
   const target=$('aeSportTakeHistoricTake');
   if(!target)return;
   const active=()=>seq===request&&current===sport&&currentCategory===section;
   target.setAttribute('aria-busy','true');
   target.replaceChildren(el('p','Cargando Take histórico…','ae-discovery-empty'));
   try{
     if(typeof db==='undefined'||!db)throw Error('Sin conexión');
     const result=await db.rpc('ae_sport_take_historic',{p_sport:sport});
     if(result.error)throw result.error;
     if(!active())return;
     // 15 dic 2026: lo eligen los admins (botón «Hacer Take histórico» en cada Take).
     const winner=(result.data||[]).find(t=>t.id&&
       (sport==='nfl'?t.sport==='nfl':footballSports.has(t.sport)));
     chosen[sport]=winner?String(winner.id):'';
     document.dispatchEvent(new CustomEvent('ae:take-historic-changed',{detail:{sport,id:chosen[sport]}}));
     const admin=typeof currentAdmin!=='undefined'&&Boolean(currentAdmin);
     // Sin elegir: el público no ve nada; los admins ven cómo elegirlo.
     target.closest('#aeSportTakeHistoric').dataset.camContentState=winner?'ready':admin?'admin-empty':'empty';
     if(winner)target.replaceChildren(window.aeTakeHistoricCard.create(winner,{chosen:true}));
     else target.replaceChildren(el('p','Elige el mejor Take de '+section+' con «Hacer Take histórico» en su tarjeta.','ae-discovery-empty'));
   }catch(error){
     if(!active())return;
     target.closest('#aeSportTakeHistoric').dataset.camContentState='error';
     const retry=el('button','Volver a intentar','cam-take-record-cta');
     retry.type='button';
     retry.addEventListener('click',()=>refresh(true));
     target.replaceChildren(el('p','No se pudo cargar el Take histórico de '+section+'.','ae-discovery-empty'),retry);
   }finally{
     if(active())target.removeAttribute('aria-busy');
   }
 }
 async function refresh(force=false) {
   const section=typeof currentCategory==='undefined'?'':currentCategory;
   const root=$('aeSportTakeLeaders'),voices=document.querySelector('.editorial-community');
   if(!root||!voices)return;
   const sport=section==='NFL'?'nfl':section==='Fútbol'?'football':'';
   root.hidden=!sport;voices.hidden=!!sport;
   const historic=$('aeSportTakeHistoric');
   if(historic){
     historic.hidden=!sport;
     historic.dataset.sport=sport;
     $('aeSportTakeHistoricKicker').textContent='Salón de la fama · '+section;
   }
   root.dataset.sport=sport;
   syncFootballDesktopPlacement();
   alignNflOpinions();
   if(!sport){current='';request++;return;}
   if(!force&&sport===current&&Date.now()-lastRun<15000)return;
   current=sport;
   const seq=++request;const status=$('aeSportTakeStatus');
   const historicRequest=refreshHistoric(sport,section,seq);
   status.textContent='Cargando opiniones de la comunidad…';
   window.camCuerda?.loading(sport);
   try{
     if(!db)throw Error('Sin conexión');
     const r=await db.rpc('ae_public_take_feed',{p_sport:sport==='nfl'?'nfl':'all'});
     if(r.error)throw r.error;
     if(seq!==request||current!==sport)return;
     const data=(r.data||[]).filter(t=>sport==='nfl'?t.sport==='nfl':footballSports.has(t.sport));
     // «Jala la cuerda» (cam-cuerda.js, 23 dic 2026): Populares, Impopulares y Debatidos, de uno en uno.
     await window.camCuerda?.show(sport,data);
     if(seq!==request||current!==sport)return;
     status.textContent='Takes de '+(sport==='nfl'?'NFL':'Fútbol')+' listos para votar.';
     lastRun=Date.now();
   }catch(e){
     if(seq===request){
       status.textContent='No se pudieron cargar los Takes destacados.';
       window.camCuerda?.fail();
     }
   }finally{
     await historicRequest;
   }
 }
 window.refreshAeSportTopTakes=refresh;
 document.addEventListener('DOMContentLoaded',()=>{watchNflNews();refresh(true);});
 window.matchMedia('(min-width:761px)').addEventListener('change',()=>{
   syncFootballDesktopPlacement();
   if(window.matchMedia('(min-width:761px)').matches)refresh(true);
   alignNflOpinions();
 });
 document.addEventListener('ae:takes-updated',()=>refresh(true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
})();
