/* AE SPORTS · Popular/Unpopular Takes (10) + récord histórico por puntos. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const make=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!==undefined&&text!==null)n.textContent=String(text);
    if(cls)n.className=cls;
    return n;
  };
  let loading=false,pending=false,lastFetch=0,sequence=0;

  const count=(t,key)=>Math.max(0,Number(t[key])||0);
  const open=t=>window.aeTakeReplies?.open(t);
  const date=value=>{
    const d=new Date(value);
    return Number.isFinite(d.getTime())
      ?new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',year:'numeric'}).format(d).replace(/\./g,'')
      :'';
  };

  // 15 dic 2026 (diseño C3): las flechas se colorean cuando ya votaste. Populares e
  // Impopulares no traen tu voto: se toma del feed reciente o del voto que acabas de dar.
  const localVotes=new Map();
  const myVote=t=>t.my_vote!==undefined&&t.my_vote!==null
    ?Number(t.my_vote)||0
    :localVotes.get(String(t.id))||0;
  // ae_public_take_reply_counts responde como mucho 30 Takes por llamada: con más, los
  // que se quedaban fuera salían con 0 comentarios. Se piden por tandas de 30.
  async function fetchReplyCounts(client,ids){
    const unique=[...new Set((ids||[]).map(String))];
    const chunks=[];
    for(let i=0;i<unique.length;i+=30)chunks.push(unique.slice(i,i+30));
    const results=await Promise.all(chunks.map(chunk=>client.rpc('ae_public_take_reply_counts',{p_take_ids:chunk})));
    const failed=results.find(r=>r?.error);
    if(failed)return {error:failed.error};
    const counts=new Map();
    for(const result of results)
      for(const row of result.data||[])counts.set(String(row.take_id),Math.max(0,Number(row.reply_count)||0));
    return {data:counts};
  }
  window.camTakeReplyCounts=fetchReplyCounts;
  const SVG_NS='http://www.w3.org/2000/svg';
  function arrow(direction){
    const svg=document.createElementNS(SVG_NS,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','cam-home-take-arrow');
    const path=document.createElementNS(SVG_NS,'path');
    path.setAttribute('d',direction===1?'M12 5l7.5 11h-15z':'M12 19L4.5 8h15z');
    svg.append(path);
    return svg;
  }

  async function vote(t,direction,button){
    if(typeof db==='undefined'||!db)return;
    try{
      const auth=await db.auth.getUser();
      if(!auth.data?.user&&!window.camSinCuenta?.on){
        if(typeof openUserAuthModal==='function')openUserAuthModal();
        return;
      }
      if(auth.data?.user?.id===t.author_id)return;
      button.disabled=true;
      const response=await db.rpc('ae_vote_free_take',{p_take_id:t.id,p_value:direction});
      if(response.error)throw response.error;
      // Votar dos veces lo mismo lo retira, igual que en el servidor.
      localVotes.set(String(t.id),myVote(t)===direction?0:direction);
      document.dispatchEvent(new Event('ae:takes-updated'));
    }catch(e){
      window.alert(e.message||'No se pudo guardar tu voto.');
    }finally{button.disabled=false;}
  }
  // La portada usa la misma anatomía de tarjeta en Recientes, Populares e Impopulares.
  // Conserva las votaciones, perfiles y respuestas sin una segunda fila de acciones.
  const competitionNames = new Map([
    ['nfl','NFL'],['premier','Premier'],['ligamx','Liga MX'],
    ['champions','Champions'],['laliga','LaLiga'],['futbol','Fútbol']
  ]);
  function competitionName(t) {
    const name=String(t.competition||'').trim();
    return competitionNames.get(name.toLowerCase())||name||(t.sport==='nfl'?'NFL':t.sport?'Fútbol':'Deportes');
  }
  function updateTime(day){
    const d=new Date(day.dateTime);
    const mins=Math.max(0,Math.floor((Date.now()-d.getTime())/60000));
    const label=mins<1?'Ahora':mins<60?mins+' min':mins<1440?Math.floor(mins/60)+' h':d.toLocaleDateString('es',{day:'numeric',month:'short'}).replace('.','');
    if(day.textContent!==label)day.textContent=label;
  }
  setInterval(()=>{
    if(!document.hidden && document.body.classList.contains('cam-agora'))
      document.querySelectorAll('#camHomeJornada time.cam-hj-when').forEach(updateTime);
  },60000);
  function communityCard(t,kind,replyCounts,viewerId){
    const item=make(kind==='recent'?'article':'li',null,'ae-top-take ae-community-popular-take cam-hj-take cam-home-take-unified');
    item.dataset.kind=kind;

    const top=make('span',null,'cam-hj-kicker');
    const league=competitionName(t);
    const sportIcon=make('i',null,'fa-solid '+(t.sport==='nfl'?'fa-football':t.sport==='football'?'fa-futbol':'fa-medal'));
    sportIcon.setAttribute('aria-hidden','true');
    top.append(sportIcon,make('span',league,'cam-hj-league'));
    // 15 dic 2026 (diseño C3): la tarjeta ya no dice hace cuánto se publicó.
    item.append(top);

    const title=make('button',t.title||'Ver Take','cam-hj-card-title cam-home-take-open');
    title.type='button';
    title.setAttribute('aria-label','Leer Take y abrir conversación: '+(t.title||'Publicación'));
    title.addEventListener('click',()=>open(t));
    item.append(title);

    // 15 dic 2026: barra de apoyo (cuántos lo creen) bajo el titular, como en el diseño D.
    const up=count(t,'upvotes'),down=count(t,'downvotes'),votes=up+down;
    const support=make('span',null,'cam-hj-support');
    const bar=make('span',null,'cam-hj-support-bar');
    bar.setAttribute('aria-hidden','true');
    const fill=make('span',null,'cam-hj-support-fill');
    const pct=votes?Math.round(100*up/votes):0;
    fill.style.width=pct+'%';
    if(!votes)bar.classList.add('is-empty');
    bar.append(fill);
    support.append(bar,make('span',votes?pct+' % lo firma':'Sin votos aún','cam-hj-support-label'));
    item.append(support);

    const excerpt=String(t.body||'').replace(/^NFL[^\n]*\n\n/,'').replace(/\s+/g,' ').trim();
    if(excerpt)item.append(make('span',excerpt,'cam-hj-excerpt'));

    const footer=make('div',null,'cam-hj-take-foot');
    const author=make('button','@'+String(t.author||'aficionado').replace(/^@+/,''),'cam-hj-author cam-home-take-author');
    author.type='button';
    author.dataset.camAuthorId=String(t.author_id||'');
    author.setAttribute('aria-label','Ver perfil de '+(t.author||'la comunidad'));
    author.addEventListener('click',()=>{if(t.author_id)window.openAePublicProfile?.(t.author_id);});
    const rank=make('span',null,'cam-home-take-rank');
    rank.dataset.showCompetition='true';
    rank.dataset.rankFace=String(t.author_id||'');
    window.CamLeagues?.avatar?.(rank,t.author_id);
    const name=make('span',author.textContent,'cam-home-take-name');
    author.replaceChildren(rank,name);
    item.append(author);
    const stats=make('span',null,'cam-hj-votes cam-home-take-stats');
    const own=Boolean(viewerId&&t.author_id&&String(viewerId)===String(t.author_id));
    // Diseño C3: ▲ n | ▼ n juntos en una cápsula, grises hasta que votas.
    const mine=myVote(t);
    const box=make('span',null,'cam-home-take-votebox');
    box.setAttribute('role','group');
    box.setAttribute('aria-label','Votar este Take');
    for(const [direction,key,css] of [
      [1,'upvotes','is-up'],
      [-1,'downvotes','is-down']
    ]){
      const value=count(t,key);
      const on=mine===direction;
      const button=make('button',null,css+' cam-home-take-vote'+(on?' is-on':''));
      button.append(arrow(direction),make('span',String(value),'cam-home-take-vote-count'));
      button.type='button';
      button.disabled=own;
      button.setAttribute('aria-pressed',String(on));
      button.setAttribute('aria-label',(direction===1?'Me gusta':'No me gusta')+'. Votos actuales: '+value+(own?'. No puedes votar tu propio Take.':''));
      button.addEventListener('click',()=>vote(t,direction,button));
      if(direction===-1)box.append(make('span',null,'cam-home-take-vote-sep'));
      box.append(button);
    }
    stats.append(box);
    const comments=make('button',null,'cam-home-take-comments');
    comments.type='button';
    comments.setAttribute('aria-label','Comentar este Take');
    const bubble=make('i',null,'fa-regular fa-comment');
    bubble.setAttribute('aria-hidden','true');
    comments.append(bubble,make('span','Comentar','cam-home-take-comment-label'));
    // Una consulta fallida no se presenta como cero comentarios.
    const replies=replyCounts?.get(String(t.id));
    if(replyCounts){
      const replyTotal=Math.max(0,Number(replies)||0);
      comments.append(make('span',String(replyTotal),'cam-home-take-count'));
      comments.setAttribute('aria-label','Comentar este Take. '+replyTotal+' '+(replyTotal===1?'respuesta':'respuestas'));
    }
    comments.addEventListener('click',()=>window.aeTakeReplies?.open(t,{focusComposer:true}));
    stats.append(comments);
    footer.append(stats);
    item.append(footer);

    item.addEventListener('click',event=>{
      if(!event.target.closest('button'))open(t);
    });
    return item;
  }
  window.camHomeTakeCard=communityCard;
  // Laurel (el mismo dibujo que el botón «Hacer Take histórico» de los admins).
  const LAUREL='M12 21v-6M12 15c-3.5 0-6-2.6-6-6.5M12 15c3.5 0 6-2.6 6-6.5M6 8.5c-1.4-.3-2.3-1.4-2.5-2.8 1.4-.1 2.6.6 3.1 1.8M6.6 12c-1.4.1-2.6-.6-3.1-1.9 1.3-.4 2.6 0 3.4 1M9.2 14.6c-1.2.6-2.6.4-3.4-.6 1.1-.8 2.5-.8 3.5 0M18 8.5c1.4-.3 2.3-1.4 2.5-2.8-1.4-.1-2.6.6-3.1 1.8M17.4 12c1.4.1 2.6-.6 3.1-1.9-1.3-.4-2.6 0-3.4 1M14.8 14.6c1.2.6 2.6.4 3.4-.6-1.1-.8-2.5-.8-3.5 0M12 3.5l.9 1.8 2 .3-1.5 1.4.4 2L12 8l-1.8 1 .4-2-1.5-1.4 2-.3z';
  window.aeTakeLaurel=LAUREL;
  // Placa del Salón de la fama: medalla con los puntos + el Take.
  function historicalCard(t,options={}){
    const btn=make('button',null,'ae-discovery-take cam-take-record');
    btn.type='button';
    const points=Number(t.points||0);
    const pointsLabel=points===1?'punto':'puntos';
    const medal=make('span',null,'cam-take-record-medal');
    medal.setAttribute('aria-hidden','true');
    if(options.chosen){
      // 15 dic 2026: en NFL y Fútbol lo eligen los admins; la medalla es un laurel, sin puntos.
      btn.classList.add('is-chosen');
      btn.setAttribute('aria-label','Leer el Take histórico, elegido por los admins de CAM SPORTS: '+(t.title||'Publicación')+'.');
      medal.classList.add('is-chosen');
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');
      const leaf=document.createElementNS('http://www.w3.org/2000/svg','path');
      leaf.setAttribute('d',LAUREL);
      for(const [k,v] of [['fill','none'],['stroke','currentColor'],['stroke-width','1.6'],['stroke-linecap','round'],['stroke-linejoin','round']])leaf.setAttribute(k,v);
      svg.append(leaf);medal.append(svg);
    }else{
      btn.setAttribute('aria-label','Leer el Take histórico: '+(t.title||'Publicación')+'. '+points+' '+pointsLabel+'.');
      medal.append(make('strong',points),make('small',points===1?'pt':'pts'));
    }
    btn.addEventListener('click',()=>open(t));
    const body=make('span',null,'cam-take-record-body');
    body.append(make('span',competitionName(t),'ae-discovery-sport cam-take-record-chip'));
    body.append(make('strong',t.title||'Take de la comunidad','ae-discovery-title'));
    const excerpt=String(t.body||'').replace(/\r\n/g,'\n').replace(/^NFL(?: · [^\n]*)?\n\n/,'').trim();
    if(excerpt)body.append(make('span',excerpt.length>170?excerpt.slice(0,167).trimEnd()+'…':excerpt,'ae-discovery-excerpt'));
    const foot=make('span',null,'ae-discovery-meta cam-take-record-byline');
    const historicAuthor=make('span','@'+String(t.author||'Aficionado').replace(/^@+/,''),'cam-take-record-author');
    historicAuthor.dataset.camAuthorId=String(t.author_id||'');
    foot.append(historicAuthor);
    const when=date(t.created_at);
    if(when)foot.append(make('span',when,'cam-take-record-date'));
    body.append(foot);
    btn.append(medal,body);
    return btn;
  }
  // Sin récord todavía: placa vacía con invitación a publicar.
  function emptyHistoric(target,message,sport){
    if(!target)return;
    const box=make('div',null,'cam-take-record-empty');
    const medal=make('span',null,'cam-take-record-medal is-empty');
    medal.setAttribute('aria-hidden','true');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    const cup=document.createElementNS('http://www.w3.org/2000/svg','path');
    cup.setAttribute('d','M8 21h8M12 16.5V21M7 3.5h10V9a5 5 0 0 1-10 0V3.5ZM7 5.5H4v1.2A3.3 3.3 0 0 0 7.3 10M17 5.5h3v1.2a3.3 3.3 0 0 1-3.3 3.3');
    cup.setAttribute('fill','none');cup.setAttribute('stroke','currentColor');
    cup.setAttribute('stroke-width','1.6');cup.setAttribute('stroke-linecap','round');cup.setAttribute('stroke-linejoin','round');
    svg.append(cup);medal.append(svg);
    const copy=make('div',null,'cam-take-record-empty-copy');
    copy.append(make('strong','El récord está libre','cam-take-record-empty-title'),make('p',message,'ae-discovery-empty'));
    const cta=make('button',null,'cam-take-record-cta');
    cta.type='button';
    cta.append(document.createTextNode('Publicar mi Take'));
    const chevron=make('span','›','cam-chevron');chevron.setAttribute('aria-hidden','true');cta.append(chevron);
    cta.addEventListener('click',()=>{
      if(typeof window.aeOpenTakeComposer==='function')window.aeOpenTakeComposer(sport);
      else $('aeHomeTakePublish')?.click();
    });
    copy.append(cta);
    box.append(medal,copy);
    target.replaceChildren(box);
  }
  // Portada y deportes comparten la misma placa y la conversación original.
  window.aeTakeHistoricCard={create:historicalCard,empty:emptyHistoric};
  function empty(target,message,isList=false){
    if(target)target.replaceChildren(make(isList?'li':'p',message,'ae-discovery-empty'));
  }
  function render(data,replyCounts,viewerId,recentRows){
    const positive=$('aeHomeTakesPositiveList'),negative=$('aeHomeTakesNegativeList'),historic=$('aeHomeTakeHistoricTake');
    if(!positive||!negative||!historic)return;
    const feedVotes=new Map((Array.isArray(recentRows)?recentRows:[])
      .filter(t=>t?.id&&t.my_vote!==undefined&&t.my_vote!==null).map(t=>[String(t.id),Number(t.my_vote)||0]));
    const rows=(Array.isArray(data)?data:[]).map(r=>r?.id&&(r.my_vote===undefined||r.my_vote===null)&&feedVotes.has(String(r.id))
      ?{...r,my_vote:feedVotes.get(String(r.id))}:r);
    function ranked(kind,target,message){
      const list=rows.filter(r=>r?.kind===kind&&r.id)
        .sort((a,b)=>Number(a.rank_number)-Number(b.rank_number)).slice(0,10);
      if(!list.length){empty(target,message,true);return;}
      target.replaceChildren(...list.map(t=>communityCard(t,kind,replyCounts,viewerId)));
    }
    ranked('positive',positive,'Todavía no hay Takes con votos positivos.');
    ranked('negative',negative,'Todavía no hay Takes con votos negativos.');
    const recent=$('aeHomeTakesRecentList');
    if(recent){
      const unique=[...new Map((Array.isArray(recentRows)?recentRows:[]).filter(t=>t?.id).map(t=>[String(t.id),t])).values()].slice(0,12);
      if(unique.length)recent.replaceChildren(...unique.map((t,i)=>communityCard({...t,rank_number:i+1},'recent',replyCounts,viewerId)));
      else empty(recent,'Todavía no hay Takes recientes.',true);
    }
    const winner=rows.find(r=>r?.kind==='historical'&&Number(r.points)>0);
    $('aeHomeTakeHistoric').dataset.camContentState=winner?'ready':'empty';
    if(winner){
      const card=historicalCard(winner);
      const badge=make('span',null,'cam-ag-winner');
      badge.dataset.rankFace=String(winner.author_id||'');
      if(winner.author_id)window.CamLeagues?.avatar?.(badge,winner.author_id);
      card.querySelector('.cam-take-record-byline').prepend(badge);
      const trophy=make('i',null,'fa-solid fa-trophy');
      trophy.setAttribute('aria-hidden','true');
      card.append(trophy);
      historic.replaceChildren(card);
    }
    else emptyHistoric(historic,'Aún sin Takes puntuados.');
  }
  async function refresh(force=false){
    if(!$('aeHomeTakeHighlights')||typeof db==='undefined'||!db||$('editorialBottom')?.hidden)return;
    if(typeof currentCategory!=='undefined'&&currentCategory!=='Todos')return;
    if(loading){pending=true;return;}
    if(!force&&Date.now()-lastFetch<30000)return;
    const request=++sequence;
    loading=true;
    const finishEntrance=window.camPageLoader?.begin?.();
    try{
      const [result,newest,session]=await Promise.all([
        db.rpc('ae_home_take_showcase'),
        db.rpc('ae_public_take_feed',{p_sport:'all'}),
        db.auth.getUser().catch(()=>({data:{user:null}}))
      ]);
      if(result.error)throw result.error;
      if(newest.error)throw newest.error;
      if(request!==sequence)return;
      const rows=Array.isArray(result.data)?result.data:[];
      const recentRows=Array.isArray(newest.data)?newest.data:[];
      const takeIds=[...new Set([...rows.filter(t=>t?.id && (t.kind==='positive'||t.kind==='negative')),...recentRows.slice(0,12)].map(t=>String(t.id)))];
      let counts=new Map();
      if(takeIds.length){
        const countsResult=await fetchReplyCounts(db,takeIds);
        if(countsResult.error){
          // Rankings still work if the count endpoint is temporarily unavailable.
          console.warn('No se pudo consultar el número de respuestas de los Takes.',countsResult.error);
          counts=null;
        }else{
          counts=countsResult.data;
        }
      }
      if(request!==sequence)return;
      render(rows,counts,session.data?.user?.id||null,recentRows);
      lastFetch=Date.now();
    }catch(error){
      empty($('aeHomeTakesRecentList'),'No se pudieron cargar los Takes recientes.',true);
      empty($('aeHomeTakesPositiveList'),'No se pudieron cargar los Takes populares.',true);
      empty($('aeHomeTakesNegativeList'),'No se pudieron cargar los Takes impopulares.',true);
      $('aeHomeTakeHistoric').dataset.camContentState='error';
      empty($('aeHomeTakeHistoricTake'),'No se pudo cargar el Take histórico.');
    }finally{
      loading=false;
      if(pending){pending=false;void refresh(true);}
      finishEntrance?.();
    }
  }
  window.refreshAeHomeTakeDiscoveries=refresh;
  document.addEventListener('DOMContentLoaded',()=>void refresh(true));
  document.addEventListener('ae:takes-updated',()=>void refresh(true));
  if(typeof db!=='undefined'&&db)db.auth.onAuthStateChange(event=>{
    if(event==='SIGNED_OUT'||event==='SIGNED_IN')localVotes.clear();
    setTimeout(()=>void refresh(true),0);
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
})();
