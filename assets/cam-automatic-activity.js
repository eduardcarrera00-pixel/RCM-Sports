/* CAM SPORTS: compact disclosure on Home; detailed counts remain in other sections. */
(() => {
 'use strict';
 const counts=new Map();let timer=0,lastLoad=0;
 function note(parent,text,key){
  if(!parent)return;
  let p=parent.querySelector('[data-cam-auto-note="'+key+'"]');
  if(!p){p=document.createElement('p');p.dataset.camAutoNote=key;p.setAttribute('role','note');parent.append(p);}
  if(p.textContent!==text)p.textContent=text;
 }
 function apply(){
  note(document.getElementById('cpFeedHeading'),'Incluye publicaciones y reacciones de cuentas automáticas identificadas.','section');
  note(document.querySelector('#freeTakes .ae-takes-head'),'Incluye publicaciones y reacciones de cuentas automáticas identificadas.','section');
  for(const node of document.querySelectorAll('[data-pick-id],article[data-take-id]')){
   const kind=node.dataset.takeId?'take':'pick',id=node.dataset.takeId||node.dataset.pickId,c=counts.get(kind+':'+id);
   if(c)note(node,node.closest('#camHomePicks')?'Reacciones automáticas':'Actividad automática: '+c.upvotes+' apoyos · '+c.downvotes+' rechazos de demostración.','counts');
  }
  for(const group of document.querySelectorAll('.cam-news-interactions')){
   const button=group.querySelector('[data-cam-news-like]'),c=counts.get('article:'+button?.dataset.camNewsLike);
   if(c)note(group,'Incluye actividad automática: '+c.upvotes+' likes y '+c.comments_count+' comentarios identificados.','counts');
  }
 }
 async function refresh(){
  if(document.hidden||Date.now()-lastLoad<60000)return;
  lastLoad=Date.now();
  try{
   const client=typeof publicArticlesDb!=='undefined'&&publicArticlesDb?publicArticlesDb:typeof db!=='undefined'?db:null;
   if(!client)return;
   const r=await client.rpc('cam_automatic_activity');if(r.error)return;
   counts.clear();for(const c of r.data||[])counts.set(c.kind+':'+c.target_id,c);
   apply();
  }catch{}
 }
 function schedule(){if(timer)return;timer=setTimeout(()=>{timer=0;apply();},100);}
 function start(){apply();new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});void refresh();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 document.addEventListener('cam:live-picks',refresh);
 document.addEventListener('cam:live-community',refresh);
 document.addEventListener('ae:takes-updated',refresh);
 window.addEventListener('focus',refresh);
 document.addEventListener('visibilitychange',refresh);
})();
