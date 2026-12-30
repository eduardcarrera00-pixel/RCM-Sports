/* AE SPORTS · Conversaciones persistentes para Takes, sin comentarios simulados.
   21 dic 2026: si el Take está sellado, arriba va su marcador (cam-takes-vitrina.js) y cada
   comentario dice con quién iba quien lo escribe (ae_take_comment_sides).
   23 dic 2026: el mismo boleto que en el resto de la web (cam-take-conversacion.css).
   25 dic 2026: si el texto es largo y los botones de votar quedan más abajo, la barra fija los trae;
   al llegar a ellos, o después de votar, vuelve a ser la de escribir. Un enlace compartido
   (?s=takes&take=…&autor=…, cam-pick-share.js) abre el Take solo.
   30 dic 2026: con tu voto, el papel pregunta «¿Por qué no?» / «¿Por qué sí?» y se comenta ahí mismo, como en
   las tarjetas de NFL y Fútbol (free-takes.js). Mientras ese cuadro se ve, la barra fija se aparta. */
(() => {
  'use strict';
  let dialog, current = null, parentId = null, sequence = 0, sending = false, voting = false, writing = false, replyVoting = false, viewerId = null, viewerReady = false;
  // told: Takes en los que ya dijiste por qué. asked: se abrió para comentar, así que manda la barra de abajo.
  // loading: aún no se sabe si ya comentaste; con tu voto, la barra espera para no salir y quitarse.
  let asked = false, loading = false;
  const told = new Set();
  // Con quién iba cada comentarista (user_id → 1 «Va a pasar» / -1 «No va a pasar»).
  let sides = new Map();
  const ASK = '¿Lo firmas o es una burrada?';
  const SEND = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
  // Las competiciones se guardan con su clave: aquí se leen como en el resto de la web.
  const LEAGUES = {nfl:'NFL',football:'Fútbol',futbol:'Fútbol',champions:'Champions','champions league':'Champions',laliga:'LaLiga',premier:'Premier','premier league':'Premier',ligamx:'Liga MX','liga mx':'Liga MX'};
  const leagueName = value => { const text=String(value||'').trim(); return LEAGUES[text.toLowerCase()]||text; };
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  };
  function init() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.id = 'aeTakeDiscussion';
    dialog.className = 'ae-take-discussion';
    dialog.setAttribute('aria-labelledby','aeTakeDiscussionTitle');
    // Un solo boleto (23 dic 2026; sustituye a «La cita» del 3 nov): en la banda, quién y
    // cuándo; el Take para leer; línea de corte y, en el papel, votar. Debajo, la
    // conversación y, siempre a mano, la barra de papel para escribir.
    dialog.innerHTML = `
      <div class="ae-take-discussion-inner">
        <header class="ae-discussion-header">
          <p class="ae-discussion-kicker"><span id="aeDiscussionSport" class="ae-discussion-sport"></span><span id="aeDiscussionContext" class="ae-discussion-context"></span></p>
          <div class="ae-discussion-tools">
            <button type="button" id="aeDiscussionShare" class="ae-discussion-share" aria-label="Compartir este Take" title="Compartir" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 11v8.5c0 .8.7 1.5 1.5 1.5h11c.8 0 1.5-.7 1.5-1.5V11"/></svg></button>
            <button type="button" id="aeDiscussionClose" aria-label="Cerrar"><span aria-hidden="true"></span></button>
          </div>
        </header>
        <div class="cam-tv-scroll">
          <article class="cam-tv-ticket">
            <section class="ae-discussion-subject cam-tv-hero">
              <div class="ae-discussion-byline cam-tv-band">
                <span id="aeDiscussionAvatar" class="ae-discussion-byline-avatar" aria-hidden="true"></span>
                <button type="button" id="aeDiscussionAuthor">Aficionado</button>
                <time id="aeDiscussionDate" class="cam-tv-date"></time>
              </div>
              <div class="cam-tv-body">
                <h2 id="aeTakeDiscussionTitle" tabindex="-1" autofocus><span id="aeDiscussionSubject"></span></h2>
                <p id="aeDiscussionBody"></p>
                <button type="button" id="aeDiscussionEditSport" hidden>Cambiar comunidad</button>
              </div>
            </section>
            <section class="cam-tv-verdict" aria-labelledby="camTvVerdictTitle">
              <span class="cam-tv-cut" aria-hidden="true"></span>
              <h3 id="camTvVerdictTitle" class="cam-tv-verdict-title">${ASK}</h3>
              <div id="aeDiscussionVotes" class="ae-discussion-votes" role="group" aria-labelledby="camTvVerdictTitle">
                <button type="button" id="aeDiscussionDown" data-vote="down" aria-pressed="false">Burrada</button>
                <button type="button" id="aeDiscussionUp" data-vote="up" aria-pressed="false">Lo firmo</button>
              </div>
              <div id="camTvMeter" class="cam-tv-meter">
                <p class="cam-tv-legend"><span class="is-no"><strong></strong><span></span></span><span class="is-first"></span><span class="is-yes"><strong></strong><span></span></span></p>
                <div class="cam-tv-track" aria-hidden="true"><i class="is-no"></i><i class="is-yes"></i></div>
              </div>
              <form id="camTvWhy" class="cam-tv-why" novalidate hidden><textarea name="body" rows="1" maxlength="900"></textarea><button type="submit" class="cam-tv-send" aria-label="Publicar mi razón">${SEND}</button></form>
              <p id="camTvSaid" class="cam-tv-said" tabindex="-1" hidden>Ya dijiste por qué ✓</p>
              <p id="camTvWhyNote" class="cam-tv-why-note" role="alert"></p>
            </section>
          </article>
          <section class="ae-discussion-thread" aria-labelledby="aeDiscussionCount">
            <h3 class="ae-discussion-counter" id="aeDiscussionCount">Conversación</h3>
            <p id="aeDiscussionStatus" role="status" aria-live="polite"></p>
            <div id="aeDiscussionList" class="ae-discussion-list" aria-live="polite"></div>
          </section>
        </div>
        <div id="camTvComposer" class="cam-tv-composer">
          <div id="camTvQuick" class="ae-discussion-votes cam-tv-quick" role="group" aria-label="${ASK}" hidden>
            <button type="button" data-vote="down">Burrada</button>
            <button type="button" data-vote="up">Lo firmo</button>
          </div>
          <div class="ae-discussion-reply-target" id="aeDiscussionTarget" hidden><span id="aeDiscussionTargetName"></span><button id="aeDiscussionCancel" type="button" aria-label="Cancelar respuesta"><span aria-hidden="true">×</span></button></div>
          <form id="aeDiscussionForm"><label for="aeDiscussionText" class="cam-tv-sr">Tu opinión</label><textarea id="aeDiscussionText" name="body" required minlength="2" maxlength="900" rows="1" placeholder="Escribe tu opinión…"></textarea><button type="submit" id="aeDiscussionSubmit" aria-label="Publicar comentario" title="Publicar">${SEND}</button></form>
        </div>
      </div>`;
    document.body.append(dialog);
    $('aeDiscussionClose').addEventListener('click',()=>dialog.close());
    // Compartir abre la ficha «La cita» del Take (Historia, TikTok, Publicación o X).
    $('aeDiscussionShare').addEventListener('click',event=>{
      if(current&&window.CamPickShare)window.CamPickShare.open(current,{kind:'take',opener:event.currentTarget});
    });
    $('aeDiscussionAuthor').addEventListener('click',()=>{
      if(current?.author_id)openAuthorProfile(current.author_id);
    });
    $('aeDiscussionEditSport').addEventListener('click',()=>{
      if (current && window.aeTakeCategoryEdit) {
        window.aeTakeCategoryEdit.open(current, sport=>{
          current.sport=sport;
          displaySport(current);
          // Si el Take pasa a Fútbol, no mostrar la acción de cambiar comunidad.
          showEditIfOwner(current);
        });
      }
    });
    $('aeDiscussionCancel').addEventListener('click',()=>setParent(null));
    $('aeDiscussionUp').addEventListener('click',()=>vote(1));
    $('aeDiscussionDown').addEventListener('click',()=>vote(-1));
    for(const button of $('camTvQuick').children)button.addEventListener('click',()=>quickVote(button.dataset.vote==='up'?1:-1));
    dialog.querySelector('.cam-tv-scroll').addEventListener('scroll',bar,{passive:true});
    // El marcador de un Take sellado llega después (cam-takes-vitrina.js): entonces ya no se vota.
    new MutationObserver(()=>{paper();bar();}).observe(dialog,{attributes:true,attributeFilter:['data-sealed']});
    dialog.addEventListener('click',(event)=>{if(event.target===dialog)dialog.close();});
    // El aviso de cierre llega un instante después: si ya se abrió otro Take, no lo borra.
    dialog.addEventListener('close',()=>{if(dialog.open)return;current=null;sequence++;setParent(null);delete dialog.dataset.takeId;forgetLink();});
    $('aeDiscussionForm').addEventListener('submit',post);
    const text=$('aeDiscussionText');
    const why=$('camTvWhy'),reason=why.elements.body;
    why.addEventListener('submit',post);
    // Lo escrito es uno solo: pasa del papel a la barra y al revés. Responder a alguien es otro texto.
    text.addEventListener('input',()=>{grow(text);if(!parentId)reason.value=text.value;});
    reason.addEventListener('input',()=>{grow(reason);if(!parentId)text.value=reason.value;});
    for(const [field,form] of [[text,$('aeDiscussionForm')],[reason,why]])field.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();form.requestSubmit?.();}
    });
    reason.addEventListener('focus',()=>{paper();bar();});
    // Un momento después: el botón que se está tocando no se mueve bajo el dedo.
    why.addEventListener('focusout',()=>setTimeout(()=>{paper();bar();},250));
    $('aeDiscussionForm').addEventListener('focusout',()=>setTimeout(bar,250));
  }
  // El cuadro del papel: con tu voto, hasta que digas por qué. En el Take propio o sellado no sale.
  function paper(){
    const form=$('camTvWhy'),field=form.elements.body,vote=Number(current?.my_vote)||0;
    const live=form.contains(document.activeElement);
    const mine=Boolean(vote)&&viewerReady&&!asked&&!dialog.dataset.sealed&&$('aeDiscussionVotes').dataset.own!=='true';
    const done=mine&&told.has(String(current.id))&&!live;
    form.hidden=!mine||done;
    $('camTvSaid').hidden=!done;
    if(form.hidden){$('camTvWhyNote').textContent='';return;}
    const question=vote===1?'¿Por qué sí?':'¿Por qué no?';
    field.placeholder=live?(vote===1?'Lo firmo porque…':'Es una burrada porque…'):question;
    field.setAttribute('aria-label',question+' Comenta el Take: '+(current.title||''));
    grow(field);
  }
  // ¿Se ve entero, contando el sitio que deja libre la barra? No depende de si la barra está puesta.
  function paperInView(){
    const form=$('camTvWhy');
    if(form.hidden)return false;
    const box=form.getBoundingClientRect(),area=dialog.querySelector('.cam-tv-scroll').getBoundingClientRect(),end=dialog.querySelector('.ae-take-discussion-inner').getBoundingClientRect().bottom;
    return box.top+box.height/2>=area.top&&box.bottom<=end-8;
  }
  const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
  // El cuadro de respuesta crece con el texto (hasta unas cinco líneas).
  function grow(field){
    if(!field)return;
    field.style.height='auto';
    field.style.height=Math.min(field.scrollHeight+2,132)+'px';
  }
  function setParent(reply) {
    // La respuesta a alguien se escribe aparte de tu razón, que espera en el papel.
    const why=$('camTvWhy');
    if(why&&!why.hidden){
      const text=$('aeDiscussionText'),reason=why.elements.body;
      if(reply&&!parentId)text.value='';
      else if(!reply&&parentId){if(reason.value.trim())text.value=reason.value;else{reason.value=text.value;grow(reason);}}
    }
    parentId=reply?.id||null;
    if(reply)writing=true;
    bar();
    const hint=$('aeDiscussionTarget');
    if(!hint)return;
    hint.hidden=!reply;
    $('aeDiscussionTargetName').textContent=reply?'Respondiendo a @'+String(reply.author||'Aficionado').replace(/^@+/,''):'';
    $('aeDiscussionText').placeholder=reply?'Escribe tu respuesta…':'Escribe tu opinión…';
    if(reply)$('aeDiscussionText').focus();
  }
  // La barra fija: los dos botones mientras los del boleto quedan más abajo; si no, el campo para escribir.
  function bar(){
    const quick=$('camTvQuick'),form=$('aeDiscussionForm');
    if(!quick||!form)return;
    const votes=$('aeDiscussionVotes'),area=dialog.querySelector('.cam-tv-scroll');
    const can=Boolean(current)&&dialog.open&&!dialog.dataset.sealed&&votes.dataset.own!=='true'&&!Number(current.my_vote);
    const below=can&&votes.getBoundingClientRect().bottom>area.getBoundingClientRect().bottom+1;
    const show=below&&!writing&&!parentId&&!$('aeDiscussionText').value.trim();
    quick.hidden=!show;form.hidden=show;
    // Nunca dos sitios para escribir a la vez: con el cuadro del papel a la vista, la barra se aparta.
    const composer=$('camTvComposer'),why=$('camTvWhy');
    const away=!show&&!parentId&&!form.contains(document.activeElement)&&(why.contains(document.activeElement)||paperInView()||loading&&!asked&&Boolean(Number(current?.my_vote)));
    if(composer.hidden!==away){composer.hidden=away;if(!away)grow($('aeDiscussionText'));}
    for(const button of quick.children)button.disabled=voting||!viewerReady;
  }
  // Al votar desde la barra se baja al papel: ahí se ve cómo queda la votación.
  async function quickVote(value){
    const take=current;
    await vote(value);
    if(!take||current?.id!==take.id||Number(take.my_vote)!==value)return;
    const papel=dialog.querySelector('.cam-tv-verdict');
    papel.scrollIntoView({block:'center',behavior:calm()});
    $(value===1?'aeDiscussionUp':'aeDiscussionDown').focus({preventScroll:true});
  }
  // Los Takes de NFL guardan su contexto (división, equipo, tema) en la primera línea.
  function splitBody(take){
    const text=String(take?.body||'').replace(/\r\n/g,'\n').trim();
    if(String(take?.sport||'').toLowerCase()!=='nfl')return {context:'',text};
    const match=text.match(/^NFL((?: · [^\n]*)?)\n\n/);
    if(!match)return {context:'',text};
    return {context:match[1].replace(/^ · /,''),text:text.slice(match[0].length).trim()};
  }
  function openAuthorProfile(authorId){
    if(!authorId || typeof window.openAePublicProfile!=='function')return;
    // Navegar sin dejar dos ventanas superpuestas.
    dialog?.close();
    window.openAePublicProfile(authorId);
  }
  function render(comments, totals) {
    const list=$('aeDiscussionList');
    list.replaceChildren();
    $('aeDiscussionCount').textContent=comments.length===1?'1 comentario':comments.length?comments.length+' comentarios':'Conversación';
    if(!comments.length) {
      const empty=el('div',undefined,'ae-discussion-empty');
      empty.append(el('strong','Todavía nadie ha comentado'),el('span','Abre la conversación: di lo que piensas.'));
      list.append(empty);
      return;
    }
    const scores=new Map((totals||[]).map(t=>[String(t.reply_id),t]));
    const nodes=new Map();
    for(const r of comments) {
      const score=scores.get(String(r.id))||{upvotes:0,downvotes:0,my_vote:0,reply_count:0};
      const card=el('article',undefined,'ae-discussion-comment');
      const avatar=el('span',String(r.author||'Aficionado').trim().charAt(0).toUpperCase()||'A','ae-discussion-avatar');
      avatar.setAttribute('aria-hidden','true');
      // Foto = escudo de su rango (cam-leagues.js).
      const faceId=r.author_id||r.user_id||'';avatar.dataset.rankFace=String(faceId);window.CamLeagues?.avatar?.(avatar,faceId);
      const content=el('div',undefined,'ae-discussion-comment-content');
      const meta=el('div',undefined,'ae-discussion-meta');
      const authorId=r.author_id||r.user_id||null;
      const author=el(authorId?'button':'strong','@'+(r.author||'Aficionado'),authorId?'ae-discussion-author-link':undefined);
      if(authorId){
        author.type='button';
        author.title='Ver perfil de '+(r.author||'Aficionado');
        author.setAttribute('aria-label','Ver perfil y Takes de '+(r.author||'Aficionado'));
        author.addEventListener('click',()=>openAuthorProfile(authorId));
      }
      author.dataset.camAuthorId=String(authorId||'');
      // El año solo si no es este: así la fecha cabe junto al nombre.
      const said=new Date(r.created_at);
      const time=el('time',said.toLocaleDateString('es',{day:'numeric',month:'short',...(said.getFullYear()===new Date().getFullYear()?{}:{year:'numeric'})}));
      try{time.dateTime=new Date(r.created_at).toISOString();}catch(_){}
      meta.append(author);
      const side=Number(sides.get(String(authorId||'')))||0;
      // Los Takes que recuerdan algo ya visto no se votan (cam-takes-oraculo.js): tampoco llevan «iba con…».
      if(side&&String(authorId)!==String(current?.author_id||'')&&!window.camTakesOraculo?.isMemory?.(current)){
        const pill=el('span',side===1?'lo firmó':'votó «Burrada»','cam-tv-side '+(side===1?'is-yes':'is-no'));
        meta.append(pill);
      }
      meta.append(time);
      content.append(meta,el('p',r.body,'ae-discussion-text'));
      const actions=el('div',undefined,'ae-discussion-actions ae-discussion-comment-controls');
      for(const [value,label,count] of [[1,'▲',score.upvotes],[-1,'▼',score.downvotes]]){
        const selected=Number(score.my_vote)===value;
        const button=el('button',undefined,'ae-discussion-comment-vote');
        button.dataset.vote=value===1?'up':'down';
        button.innerHTML=value===1
          ?'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5.5 5 13.5h4.4V19h5.2v-5.5H19z"/></svg>'
          :'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 18.5 19 10.5h-4.4V5H9.4v5.5H5z"/></svg>';
        button.append(el('span',String(Number(count)||0)));
        button.dataset.label=label;
        button.type='button';
        button.setAttribute('aria-pressed',String(selected));
        button.setAttribute('aria-label',(value===1?'Apoyar':'Cuestionar')+' comentario de '+(r.author||'Aficionado')+': '+(Number(count)||0)+' votos');
        button.title=value===1?'Votar a favor':'Votar en contra';
        button.disabled=replyVoting||Boolean(viewerId&&authorId===viewerId);
        button.addEventListener('click',()=>voteComment(r,selected?0:value));
        actions.append(button);
      }
      const reply=el('button','Responder','ae-discussion-reply');
      reply.type='button';
      reply.addEventListener('click',()=>{
        const take=current,replyTo=r.parent_id&&nodes.has(r.parent_id)?nodes.get(r.parent_id).data:r;
        if(typeof aeRequestPublication==='function'){
          void aeRequestPublication('reply',()=>{
            if(!dialog?.open||current?.id!==take?.id)show(take,{focusComposer:true});
            setParent(replyTo);
          },()=>{if(dialog?.open)dialog.close();});
        }else if(typeof openUserAuthModal==='function')openUserAuthModal();
      });
      actions.append(reply);
      content.append(actions);
      if(!r.parent_id&&Number(score.reply_count)>0){
        const n=Number(score.reply_count)||0;
        const toggle=el('button','Ocultar '+n+' '+(n===1?'respuesta':'respuestas'),'cam-discussion-thread-toggle');
        toggle.type='button';toggle.setAttribute('aria-expanded','true');
        toggle.onclick=()=>{
          const children=[...card.children].filter(child=>child.classList.contains('ae-discussion-nested'));
          const open=toggle.getAttribute('aria-expanded')!=='true';
          children.forEach(child=>{child.hidden=!open;});
          toggle.setAttribute('aria-expanded',String(open));
          toggle.textContent=(open?'Ocultar ':'Ver ')+n+' '+(n===1?'respuesta':'respuestas');
        };
        content.append(toggle);
      }
      card.append(avatar,content);
      nodes.set(r.id,{card,data:r});
    }
    for(const r of comments) {
      const entry=nodes.get(r.id);
      if(!entry)continue;
      const target=r.parent_id&&nodes.get(r.parent_id);
      if(target){
        entry.card.classList.add('ae-discussion-nested');
        target.card.append(entry.card);
      } else list.append(entry.card);
    }
  }
  async function voteComment(reply, value){
    if(replyVoting||!current?.id)return;
    const takeId=current.id;
    try{
      const result=await db.auth.getUser();
      if(!result.data?.user){
        if(typeof openUserAuthModal==='function')openUserAuthModal();
        return;
      }
      if(result.data.user.id===(reply.author_id||reply.user_id)){
        $('aeDiscussionStatus').textContent='No puedes votar tu propio comentario.';
        return;
      }
      replyVoting=true;
      const status=$('aeDiscussionStatus');
      status.textContent='Guardando voto…';
      const saved=await db.rpc('ae_set_take_reply_vote',{p_reply_id:reply.id,p_vote:value});
      if(saved.error)throw saved.error;
      replyVoting=false;
      if(dialog?.open&&current?.id===takeId)await load();
    }catch(err){
      $('aeDiscussionStatus').textContent='No se pudo guardar el voto. '+(err.message||'');
    }finally{
      replyVoting=false;
    }
  }
  async function load() {
    if(!current || !dialog?.open)return;
    const token=++sequence, takeId=current.id;
    $('aeDiscussionStatus').textContent='Cargando conversación…';
    try {
      if(typeof db==='undefined'||!db)throw Error('Sin conexión a la comunidad.');
      const [result, counts, session, sideRows]=await Promise.all([
        db.rpc('ae_take_comment_thread',{p_take_id:takeId}),
        db.rpc('ae_take_reply_vote_totals',{p_take_id:takeId}),
        db.auth.getUser().catch(()=>({data:{user:null}})),
        Promise.resolve(db.rpc('ae_take_comment_sides',{p_take_id:takeId})).catch(()=>null)
      ]);
      if(result.error)throw result.error;
      if(counts.error)throw counts.error;
      if(token!==sequence||current?.id!==takeId)return;
      // Sin la función (o si falla) los comentarios salen como antes, sin «iba con…».
      sides=new Map((sideRows&&!sideRows.error&&Array.isArray(sideRows.data)?sideRows.data:[]).map(x=>[String(x.user_id),Number(x.value)]));
      viewerId=session.data?.user?.id||null;
      viewerReady=true;
      if(viewerId&&(result.data||[]).some(r=>!r.parent_id&&String(r.author_id||r.user_id)===String(viewerId)))told.add(String(takeId));
      showVotes(current);
      render(result.data||[],counts.data||[]);
      $('aeDiscussionStatus').textContent='';
    } catch(err) {
      if(token===sequence)$('aeDiscussionStatus').textContent='No se pudieron cargar los comentarios. '+(err.message||'');
    } finally {
      if(token===sequence){loading=false;bar();}
    }
  }
  async function post(event) {
    event.preventDefault();
    if(!current||sending)return;
    const why=$('camTvWhy'),fromPaper=event.currentTarget===why,field=fromPaper?why.elements.body:$('aeDiscussionText');
    const takeId=current.id, text=field.value.trim(), replyTo=fromPaper?null:parentId;
    if(text.length<2||text.length>900){field.focus();return;}
    const busy=on=>{sending=on;$('aeDiscussionSubmit').disabled=on;why.querySelector('.cam-tv-send').disabled=on;field.readOnly=on;};
    busy(true);$('camTvWhyNote').textContent='';
    try {
      const session=await db.auth.getUser();
      if(!session.data?.user) {
        const take=current,draft=text;
        if(typeof aeRequestPublication==='function'){
          await aeRequestPublication('reply',()=>{
            show(take,{focusComposer:true});
            $('aeDiscussionText').value=draft;
            grow($('aeDiscussionText'));
            if(replyTo){parentId=replyTo;$('aeDiscussionTarget').hidden=false;}
          },()=>{if(dialog?.open)dialog.close();});
        }else{
          dialog.close();
          if(typeof openUserAuthModal==='function')openUserAuthModal();
        }
        return;
      }
      const result=await db.rpc('ae_post_take_reply',{p_take_id:takeId,p_body:text,p_parent_id:replyTo});
      if(result.error)throw result.error;
      if(!replyTo){told.add(String(takeId));why.elements.body.value='';}
      document.dispatchEvent(new CustomEvent('ae:takes-updated',{detail:{source:'thread',takeId:String(takeId),said:!replyTo}}));
      if(current?.id!==takeId)return;
      if(fromPaper){
        if(!parentId)$('aeDiscussionText').value='';
        // Se recoge el teclado y el foco se queda donde estaba el cuadro.
        const here=why.contains(document.activeElement);
        if(here)document.activeElement.blur();
        paper();
        if(here&&!$('camTvSaid').hidden)$('camTvSaid').focus({preventScroll:true});
      }else{
        $('aeDiscussionText').value='';
        grow($('aeDiscussionText'));
        setParent(null);
        asked=false;
        paper();
      }
      bar();
      await load();
    } catch(err) {
      const problem='No se pudo publicar el comentario. '+(err.message||'');
      if(current?.id===takeId)$(fromPaper?'camTvWhyNote':'aeDiscussionStatus').textContent=problem;
    } finally {
      busy(false);
    }
  }
  function showVotes(take){
    // El autor ve cómo va su Take pero no puede votarse. Antes de comprobar la sesión
    // los botones quedan inactivos (nunca se vota sin saber quién vota).
    let me=viewerId;
    if(!viewerReady)try{me=currentUser?.id||null;}catch(_){}
    const own=Boolean(me&&take.author_id&&String(me)===String(take.author_id));
    const up=Math.max(0,Number(take.upvotes)||0),down=Math.max(0,Number(take.downvotes)||0),total=up+down;
    $('aeDiscussionVotes').dataset.own=String(own);
    // En un Take sellado, el título y la frase los pone su marcador (cam-takes-vitrina.js).
    if(!dialog.dataset.sealed)$('camTvVerdictTitle').textContent=own?'Así va tu Take':ASK;
    for(const [value,id,name,count] of [[1,'aeDiscussionUp','Lo firmo',up],[-1,'aeDiscussionDown','Burrada',down]]){
      const button=$(id);
      button.setAttribute('aria-pressed',String(Number(take.my_vote)===value));
      button.setAttribute('aria-label',name+': '+count+' '+(count===1?'voto':'votos'));
      button.disabled=voting||!viewerReady||own;
    }
    // La misma barra que en NFL, Fútbol y el perfil. Con votos en los dos lados, ninguno
    // llega a 0 % ni a 100 % por redondeo.
    const raw=total?Math.round(up/total*100):0,yes=up&&down?Math.min(99,Math.max(1,raw)):raw,no=total?100-yes:0;
    const meter=$('camTvMeter');
    meter.dataset.empty=String(!total);
    meter.parentElement.querySelector('.cam-sc')?.remove();
    if(Number(take.my_vote)&&window.camSinCuenta?.has(take.id))$('camTvWhyNote').after(window.camSinCuenta.offer('voto'));
    meter.querySelector('.is-first').textContent=total?'':own?'Nadie ha votado todavía':'Sé el primero en votar';
    for(const [side,share,count,word] of [['is-no',no,down,down===1?'burrada':'burradas'],['is-yes',yes,up,up===1?'firma':'firmas']]){
      const label=meter.querySelector('.cam-tv-legend .'+side);
      label.hidden=!total;
      label.querySelector('strong').textContent=share+'\u00a0%';
      label.querySelector('span').textContent=count+' '+word;
      const part=meter.querySelector('.cam-tv-track .'+side);
      part.hidden=!count;
      part.style.setProperty('flex-grow',String(share),'important');
    }
    paper();
    bar();
  }
  async function vote(value){
    if(!current||voting)return;
    const take=current;
    try{
      if(typeof db==='undefined'||!db)throw Error('No hay conexión.');
      const session=await db.auth.getUser();
      const user=session.data?.user;
      if(!user&&!window.camSinCuenta?.on){
        if(typeof openUserAuthModal==='function')openUserAuthModal();
        return;
      }
      if(user&&user.id===take.author_id){
        $('aeDiscussionStatus').textContent='No puedes votar tu propio Take.';
        return;
      }
      voting=true;
      asked=false;
      // Se pinta al momento; votar dos veces lo mismo retira el voto (como en el servidor).
      const prev=Number(take.my_vote)||0;
      const expected=prev===value?0:value;
      const apply=next=>{
        const was=Number(take.my_vote)||0;
        if(was===1)take.upvotes=Math.max(0,(Number(take.upvotes)||0)-1);
        if(was===-1)take.downvotes=Math.max(0,(Number(take.downvotes)||0)-1);
        if(next===1)take.upvotes=(Number(take.upvotes)||0)+1;
        if(next===-1)take.downvotes=(Number(take.downvotes)||0)+1;
        take.my_vote=next||null;
      };
      apply(expected);
      showVotes(take);
      // Si el cuadro sale por debajo de lo que se ve, se acerca; el teclado no se abre solo.
      if(!$('camTvWhy').hidden&&!paperInView())$('camTvWhy').scrollIntoView({block:'nearest',behavior:calm()});
      try{
        const result=await db.rpc('ae_vote_free_take',{p_take_id:take.id,p_value:value});
        if(result.error)throw result.error;
        const saved=result.data!==null&&[1,-1,0].includes(Number(result.data))?Number(result.data):expected;
        if(saved!==expected)apply(saved);
      }catch(err){
        apply(prev);
        throw err;
      }
      if(current?.id===take.id){
        $('aeDiscussionStatus').textContent='';
        document.dispatchEvent(new Event('ae:takes-updated'));
      }
    }catch(e){
      if(current?.id===take.id)$('aeDiscussionStatus').textContent='No se pudo registrar el voto. '+(e.message||'');
    }finally{
      voting=false;
      if(current?.id===take.id)showVotes(current);
    }
  }
  function displaySport(take) {
    const footballSports=new Set(['laliga','premier','ligamx','champions','football','futbol','fútbol']);
    const sport=String(take.sport||'').toLowerCase();
    const isNfl=sport==='nfl';
    const isFootball=!isNfl&&footballSports.has(sport);
    dialog.dataset.sport=isNfl?'nfl':isFootball?'football':'general';
    $('aeDiscussionSport').textContent=isNfl?'NFL':isFootball?'Fútbol':leagueName(take.competition)||'Take';
  }
  async function showEditIfOwner(take) {
    const edit=$('aeDiscussionEditSport');
    edit.hidden=true;
    // En Fútbol no se ofrece cambiar de comunidad al abrir un Take.
    if(dialog?.dataset.sport==='football')return;
    if(!take?.author_id || typeof db==='undefined'||!db)return;
    try {
      const response=await db.auth.getUser();
      if(current?.id===take.id && dialog.open && dialog.dataset.sport!=='football' && response.data?.user?.id===take.author_id){
        edit.hidden=false;
      }
    } catch(_) {}
  }
  function open(take, options={}) {
    if(!take?.id)return;
    if(options.focusComposer&&typeof aeRequestPublication==='function'){
      return aeRequestPublication('reply',()=>show(take,options),()=>{if(dialog?.open)dialog.close();});
    }
    show(take,options);
  }
  function show(take, options={}) {
    if(!take?.id)return;
    init();
    current=take;
    sides=new Map();
    dialog.dataset.takeId=String(take.id);
    setParent(null);
    writing=asked=Boolean(options.focusComposer);
    $('camTvWhy').elements.body.value='';
    $('camTvWhyNote').textContent='';
    displaySport(take);
    // El título de cada conversación pertenece al autor del Take abierto.
    // La etiqueta "Mis Takes" queda reservada al perfil personal.
    const authorName=String(take.author||'').trim().replace(/^@+/, '').trim() || 'Aficionado';
    $('aeDiscussionAuthor').textContent='@'+authorName;
    $('aeDiscussionAuthor').dataset.camAuthorId=String(take.author_id||'');
    $('aeDiscussionAuthor').disabled=!take.author_id;
    $('aeDiscussionAuthor').title=take.author_id?'Ver perfil de @'+authorName:'Perfil no disponible';
    $('aeDiscussionAuthor').setAttribute('aria-label','Ver perfil de '+authorName);
    // La ventana se reutiliza: sin esto, el escudo se quedaba con la inicial del Take anterior.
    $('aeDiscussionAvatar').dataset.rankLetter=authorName.charAt(0).toUpperCase()||'A';
    $('aeDiscussionAvatar').textContent=$('aeDiscussionAvatar').dataset.rankLetter;
    $('aeDiscussionAvatar').dataset.rankFace=String(take.author_id||'');
    window.CamLeagues?.avatar?.($('aeDiscussionAvatar'),take.author_id);
    $('aeDiscussionSubject').textContent=take.title||'Take de la comunidad';
    const published=take.created_at?new Date(take.created_at):null;
    const day=published&&!Number.isNaN(published.getTime())?published.toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric'}):'';
    const sportLabel=$('aeDiscussionSport').textContent.toLowerCase();
    const competition=leagueName(take.competition);
    const {context,text}=splitBody(take);
    // Arriba, el deporte y la competición (y en NFL, división/equipo); la fecha, en la banda con el autor.
    $('aeDiscussionContext').textContent=[competition&&competition.toLowerCase()!==sportLabel?competition:'',context].filter(Boolean).join(' · ');
    $('aeDiscussionDate').textContent=day;
    try{$('aeDiscussionDate').dateTime=published?published.toISOString():'';}catch(_){$('aeDiscussionDate').removeAttribute('datetime');}
    // Solo Takes públicos con autor y número válidos se pueden convertir en ficha.
    const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    $('aeDiscussionShare').hidden=!(window.CamPickShare&&!take.hidden&&uuid.test(String(take.id))&&uuid.test(String(take.author_id||'')));
    $('aeDiscussionBody').textContent=text;
    viewerReady=false;
    viewerId=null;
    loading=true;
    delete dialog.dataset.sealed;
    showVotes(take);
    $('aeDiscussionText').value='';
    grow($('aeDiscussionText'));
    $('aeDiscussionCount').textContent='Conversación';
    dialog.querySelector('.cam-tv-scroll').scrollTop=0;
    $('aeDiscussionList').replaceChildren();
    $('aeDiscussionStatus').textContent='';
    // El foco va al Take: ni aro en «Compartir» ni teclado al abrir.
    if(!dialog.open){dialog.showModal();$('aeTakeDiscussionTitle').focus({preventScroll:true});}
    bar();
    window.camTakesVitrina?.decorate?.(dialog,take);
    showEditIfOwner(take);
    load();
    if(options.focusComposer)$('aeDiscussionText')?.focus();
  }
  // Un Take que llega por un enlace: se lee de la lista pública y, si ya no está entre los últimos, de los de su autor.
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function forgetLink(){
    const url=new URL(location.href);
    if(!url.searchParams.has('take'))return;
    url.searchParams.delete('take');url.searchParams.delete('autor');
    history.replaceState(history.state,'',url);
  }
  async function openLink(){
    const params=new URL(location.href).searchParams,id=params.get('take')||'',owner=params.get('autor')||'';
    if(!UUID.test(id)||!UUID.test(owner))return;
    const finish=window.camPageLoader?.begin?.();
    const from=async(name,args)=>{
      const result=await db.rpc(name,args);
      if(result.error)throw result.error;
      return (result.data||[]).find(t=>String(t.id).toLowerCase()===id.toLowerCase()&&!t.hidden)||null;
    };
    try{
      if(typeof db==='undefined'||!db)throw Error('Sin conexión.');
      const take=await from('ae_public_take_feed',{p_sport:'all'})||await from('ae_public_take_profile',{p_author_id:owner});
      if(new URL(location.href).searchParams.get('take')!==id)return;
      if(take)show({...take,author_id:take.author_id||owner});
      else{forgetLink();window.notifyCommunity?.('Este Take ya no está disponible.',true);}
    }catch(_){forgetLink();window.notifyCommunity?.('No se pudo abrir el Take. Comprueba la conexión y vuelve a tocar el enlace.',true);}
    finally{finish?.();}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',openLink,{once:true});else openLink();
  window.aeTakeReplies={open,leagueName};
})();
