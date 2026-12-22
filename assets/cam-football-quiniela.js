/* CAM SPORTS · La Quiniela de Fútbol: LaLiga, Premier, Liga MX y Champions.
   Misma maqueta y mismas reglas que la quiniela NFL, pero a tres resultados (1X2).
   Los escudos y los nombres salen de cam_football_teams, que llena la sincronización. */
(() => {
  'use strict';
  const root=document.getElementById('camFootballQuiniela');
  if(!root)return;
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{
    const x=document.createElement(tag);if(text!==undefined&&text!==null)x.textContent=String(text);
    if(cls)x.className=cls;return x;
  };
  const client=()=>{try{return typeof db!=='undefined'?db:window.db;}catch{return null;}};
  const editor=()=>typeof currentAdmin!=='undefined'&&!!currentAdmin;
  const clock=value=>new Date(value).toLocaleString('es',{timeZone:'America/Toronto',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

  const COMPETITIONS=[
    {id:'laliga',label:'LaLiga',full:'LaLiga'},
    {id:'premier',label:'Premier',full:'Premier League'},
    {id:'ligamx',label:'Liga MX',full:'Liga MX'},
    {id:'champions',label:'Champions',full:'Champions League'}
  ];
  const competitionName=id=>COMPETITIONS.find(c=>c.id===id)?.full||id;
  const PICKS=['home','draw','away'];

  // Calendario por el día civil de Toronto, igual que la NFL, incluso en cambios de horario.
  const dateParts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'});
  const torontoDate=value=>{
    const date=new Date(value);
    if(Number.isNaN(date.getTime()))return 'sin-fecha';
    const parts=dateParts.formatToParts(date);
    const get=key=>parts.find(part=>part.type===key)?.value||'';
    return get('year')+'-'+get('month')+'-'+get('day');
  };
  const gameDay=game=>torontoDate(game.kickoff);
  const monthOf=g=>{
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Toronto',year:'numeric',month:'2-digit'}).formatToParts(new Date(g.kickoff));
    const value=k=>parts.find(p=>p.type===k)?.value||'';
    return value('year')+'-'+value('month');
  };
  const now=()=>Date.now();
  // La temporada europea empieza en julio; la de Liga MX se nombra por su año de inicio.
  const seasonGuess=()=>{const d=new Date();return d.getUTCFullYear()-(d.getUTCMonth()<6?1:0);};
  const inScope=()=>games.filter(g=>g.competition===competition&&Number(g.season)===season);
  const roundGames=()=>inScope().filter(g=>Number(g.matchday)===matchday)
    .sort((a,b)=>Date.parse(a.kickoff)-Date.parse(b.kickoff));
  const liveGames=()=>inScope().filter(g=>g.status==='live'||
    (g.status==='scheduled'&&Date.parse(g.kickoff)<=now()&&Date.parse(g.kickoff)+4*36e5>now()));

  function groupedDays(fixtures){
    const groups=new Map();
    for(const game of fixtures){
      const key=gameDay(game);
      if(!groups.has(key))groups.set(key,{key,games:[]});
      groups.get(key).games.push(game);
    }
    return [...groups.values()].sort((a,b)=>a.key.localeCompare(b.key));
  }
  const dayLabel=key=>{
    if(key==='sin-fecha')return {name:'Fecha pendiente',date:'Por confirmar'};
    const date=new Date(key+'T12:00:00Z');
    return {
      name:new Intl.DateTimeFormat('es-CA',{timeZone:'America/Toronto',weekday:'long'}).format(date),
      date:new Intl.DateTimeFormat('es-CA',{timeZone:'America/Toronto',day:'numeric',month:'short'}).format(date)
    };
  };
  function chooseDay(fixtures){
    const days=groupedDays(fixtures);
    if(!days.length)return null;
    const current=now(),today=torontoDate(current);
    // Start on a day that accepts picks, even when today's remaining games are live.
    const openToday=days.find(day=>day.key===today&&day.games.some(isOpen));
    if(openToday)return openToday.key;
    const nextOpen=days.find(day=>day.games.some(isOpen));
    if(nextOpen)return nextOpen.key;
    const live=days.find(day=>day.games.some(g=>g.status==='live'));
    return live?.key||days[days.length-1].key;
  }
  const seasons=()=>[...new Set(games.filter(g=>g.competition===competition).map(g=>Number(g.season)))].sort((a,b)=>b-a);
  const st=(id,message,tone)=>{
    const e=$(id);if(!e)return;
    e.textContent=message||'';
    // El tono solo pinta el aviso; el texto sigue diciendo lo mismo.
    if(tone)e.dataset.tone=tone;else delete e.dataset.tone;
  };

  let games=[],teams=new Map(),user=null,mine=new Map(),draft=new Map();
  // 22 dic 2026: Fútbol abre en la liga del próximo partido abierto (una liga ya terminada no da nada que jugar).
  // Si la persona elige una liga, se respeta. Sin partidos abiertos: Liga MX o la primera que tenga calendario.
  let leagueChosen=false;
  let competition='ligamx',season=seasonGuess(),matchday=1,dayKey=null;
  let scope='all',showAll=false,loading=false,loaded=false,saving=false,request=0,rankingRequest=0;
  let loadError='',changingCompetition=false,competitionRequest=0,mineRequest=0;

  function announce(){document.dispatchEvent(new CustomEvent('cam:football-quiniela-data'));}

  function draftKey(id){return 'cam:football-quiniela:'+user?.id+':'+id;}
  function saveDraft(){
    if(!user)return;
    for(const [id,pick] of draft){try{localStorage.setItem(draftKey(id),pick);}catch{}}
  }
  function recover(){
    draft.clear();
    if(!user)return;
    for(const g of games){try{
      const pick=localStorage.getItem(draftKey(g.id));
      if(pick&&PICKS.includes(pick)&&!mine.has(g.id))draft.set(g.id,pick);
    }catch{}}
  }
  function isOpen(g){return g.status==='scheduled'&&g.picks_open&&new Date(g.kickoff).getTime()>now()&&g.odds_locked_at!=null;}
  const active=g=>draft.get(g.id)||mine.get(g.id)?.pick||null;
  // Un borrador igual a lo ya guardado no cuenta como pendiente.
  const unsaved=g=>draft.has(g.id)&&draft.get(g.id)!==mine.get(g.id)?.pick;

  function chooseRound(){
    // La jornada vigente se decide por sus partidos, no por el calendario.
    // Un partido en curso conserva su jornada hasta terminar (margen de 4 h).
    const list=inScope();
    const rounds=[...new Set(list.map(g=>Number(g.matchday)))].sort((a,b)=>a-b);
    if(!rounds.length)return 1;
    const currentTime=now(),gameWindow=4*60*60*1000;
    return rounds.find(r=>list.some(g=>Number(g.matchday)===r&&isOpen(g)))
      ||rounds.find(r=>list.some(g=>Number(g.matchday)===r&&Date.parse(g.kickoff)+gameWindow>=currentTime))
      ||rounds[rounds.length-1];
  }
  const button=(text,action,cls='cam-nfl-action')=>{
    const b=el('button',text,cls);b.type='button';b.addEventListener('click',action);return b;
  };
  async function run(promise){
    const result=await promise;
    if(result.error)throw Error(result.error.message||'No se pudo completar la operación');
    return result.data;
  }
  async function loadSession(){
    const c=client();if(!c)return;
    const a=await c.auth.getUser();
    user=a.error?null:a.data?.user||null;
  }
  async function hydrate(){
    if(loading)return;
    loading=true;loadError='';const ticket=++request;
    const finishEntrance=window.camPageLoader?.begin?.();
    announce();
    st('camFootballStatus','Cargando calendario oficial…','loading');
    try{
      const c=client();if(!c)throw Error('No se pudo iniciar Supabase');
      const [fixtures,squads]=await Promise.all([
        run(c.from('cam_football_games').select('*').order('kickoff',{ascending:true}).limit(1000)),
        run(c.from('cam_football_teams').select('*').limit(500))
      ]);
      if(ticket!==request)return;
      games=fixtures||[];
      teams=new Map((squads||[]).map(team=>[team.id,team]));
      if(!leagueChosen){
        const next=games.filter(g=>isOpen(g)&&COMPETITIONS.some(c2=>c2.id===g.competition))
          .sort((a,b)=>Date.parse(a.kickoff)-Date.parse(b.kickoff))[0];
        if(next)competition=next.competition;
      }
      if(!games.some(g=>g.competition===competition))
        competition=COMPETITIONS.find(c2=>games.some(g=>g.competition===c2.id))?.id||competition;
      if(games.length&&!seasons().includes(season))season=seasons()[0]||season;
      matchday=chooseRound();dayKey=null;
      await loadSession();
      await loadMine();
      recover();
      loaded=true;
      paint();
      st('camFootballStatus',games.length?'':'Todavía no hay partidos sincronizados. No se muestran datos ficticios.');
    }catch(error){
      loadError='No se pudo cargar la semana. Inténtalo de nuevo.';
      st('camFootballStatus','No se pudieron obtener partidos reales: '+error.message,'error');
      // Sin calendario no se puede pronosticar: se dice y se bloquea el guardado.
      $('camFootballDayNav')?.replaceChildren();
      $('camFootballGames')?.replaceChildren(el('p',
        'No podemos mostrar la jornada ahora mismo. Inténtalo de nuevo en unos minutos; '+
        'los pronósticos que ya guardaste siguen a salvo.','cam-nfl-empty'));
      $('camFootballRanking')?.replaceChildren(el('p','Clasificación no disponible mientras falle la conexión.'));
      for(const id of ['camFootballSave','camFootballSaveDay']){const b=$(id);if(b)b.disabled=true;}
      renderAdmin();
    }finally{loading=false;announce();finishEntrance?.();}
  }
  // Leer marcadores sin recargar equipos, sesión, elecciones o borradores.
  let refreshingLive=false;
  async function refreshLive(){
    const ids=liveGames().map(g=>g.id),c=client(),ticket=request;
    if(!loaded||loading||changingCompetition||refreshingLive||!ids.length||!c)return;
    refreshingLive=true;
    try{
      const rows=await run(c.from('cam_football_games')
        .select('id,status,home_score,away_score,outcome,picks_open').in('id',ids));
      if(ticket!==request)return;
      const updates=new Map((rows||[]).map(g=>[g.id,g]));
      let changed=false;
      games=games.map(g=>{
        const next=updates.get(g.id);
        if(!next||Object.keys(next).every(key=>g[key]===next[key]))return g;
        changed=true;return {...g,...next};
      });
      if(changed){paintGames();announce();}
    }catch{/* Mantener el último resultado conocido si el proveedor no responde. */}
    finally{refreshingLive=false;}
  }
  async function loadMine(){
    const ticket=++mineRequest,owner=user?.id,league=competition,year=season;
    mine.clear();
    if(!user)return;
    const ids=inScope().map(g=>g.id);
    if(!ids.length)return;
    const rows=await run(client().from('cam_football_picks')
      .select('game_id,pick,awarded_points,settled_at').eq('user_id',user.id).in('game_id',ids).limit(1000));
    if(ticket!==mineRequest||owner!==user?.id||league!==competition||year!==season)return;
    for(const row of rows||[])mine.set(row.game_id,row);
  }
  // ESPN no publica el número oficial de jornada en fútbol, así que la jornada se
  // nombra por sus fechas reales en vez de enseñar un número que podría no ser el suyo.
  const shortDate=value=>new Intl.DateTimeFormat('es-CA',{timeZone:'America/Toronto',day:'numeric',month:'short'})
    .format(new Date(value)).replace('.','');
  function roundName(value){
    const list=inScope().filter(g=>Number(g.matchday)===Number(value))
      .sort((a,b)=>Date.parse(a.kickoff)-Date.parse(b.kickoff));
    if(!list.length)return 'Jornada '+value;
    const first=shortDate(list[0].kickoff),last=shortDate(list[list.length-1].kickoff);
    return 'Jornada · '+(first===last?first:first+'–'+last);
  }
  const teamName=id=>teams.get(id)?.short_name||teams.get(id)?.name||id;
  const teamAbbr=id=>teams.get(id)?.abbreviation||id;

  function pickResultFor(game,pick){
    if(!pick)return null;
    if(game.status==='cancelled')return 'void';
    if(game.status!=='final'||!game.outcome)return null;
    return pick.pick===game.outcome?'correct':'incorrect';
  }
  // Ilustraciones CAM propias en un atlas transparente: cuatro columnas y dos
  // filas (día/noche). El tema cambia la fila sin filtros ni fondos añadidos.
  const LEAGUE_LOGOS={laliga:'0%',champions:'33.333333%',ligamx:'66.666667%',premier:'100%'};
  const LEAGUE_ORDER=['ligamx','champions','laliga','premier'];
  function leagueLogo(id){
    const wrap=el('span',null,'cam-football-league-logo');
    wrap.setAttribute('aria-hidden','true');
    for(const [variant,row] of [['day','0%'],['night','100%']]){
      const image=el('span',null,'cam-football-league-logo--'+variant);
      image.style.backgroundPosition=LEAGUE_LOGOS[id]+' '+row;
      wrap.append(image);
    }
    return wrap;
  }
  async function selectCompetition(id){
    if(!COMPETITIONS.some(c=>c.id===id))return false;
    leagueChosen=true;
    if(competition===id&&!changingCompetition)return true;
    const finishEntrance=window.camPageLoader?.begin?.();
    const ticket=++competitionRequest;
    competition=id;
    if(!seasons().includes(season))season=seasons()[0]||season;
    matchday=chooseRound();dayKey=null;showAll=false;
    changingCompetition=true;loadError='';mine.clear();paintNav();paintGames();announce();
    try{
      await loadMine();
      if(ticket!==competitionRequest)return false;
      changingCompetition=false;recover();paint();
      return true;
    }catch(error){
      if(ticket===competitionRequest){
        loadError='No se pudieron cargar tus pronósticos. Inténtalo de nuevo.';
        st('camFootballStatus',loadError,'error');
      }
      return false;
    }finally{if(ticket===competitionRequest){changingCompetition=false;paintGames();announce();}finishEntrance?.();}
  }
  // El selector repetido al final de La semana también devuelve al inicio de
  // la liga elegida, dejando visible el título bajo las pestañas fijas en móvil.
  function scrollToWeekStart(){
    const week=$('camFootballSemana');if(!week)return;
    const tabs=$('camSectionTabs');
    const tabStyle=tabs?getComputedStyle(tabs):null;
    const tabsVisible=!!tabs&&!tabs.hidden&&tabStyle.display!=='none'&&tabStyle.visibility!=='hidden';
    const clearance=tabsVisible
      ?tabs.getBoundingClientRect().height+Math.max(0,parseFloat(tabStyle.top)||0)+12
      :12;
    const top=Math.max(0,window.scrollY+week.getBoundingClientRect().top-clearance);
    const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top,behavior:reduceMotion?'auto':'smooth'});
  }
  // La semana y la quiniela usan los mismos botones, logos y cambio de competición.
  function competitionNav(){
    const leagues=el('div',null,'cam-football-leagues');
    leagues.setAttribute('role','group');leagues.setAttribute('aria-label','Competición');
    for(const id of LEAGUE_ORDER){
      const option=COMPETITIONS.find(c=>c.id===id);if(!option)continue;
      const chosen=id===competition;
      const button=el('button',null,'cam-football-league'+(chosen?' is-active':''));
      button.type='button';button.dataset.competition=id;button.title=option.full;
      button.setAttribute('aria-pressed',String(chosen));
      button.setAttribute('aria-label',option.full);
      button.append(leagueLogo(id),el('span',({ligamx:'Liga MX',champions:'Champions',laliga:'LaLiga',premier:'Premier'})[id]||option.full,'cam-football-league-label'));
      button.addEventListener('click',async()=>{
        const fromWeekFooter=!!leagues.closest('#camFootballWeekLeagues');
        // Volver arriba también si se toca la liga que ya estaba seleccionada.
        if(competition===id){
          if(fromWeekFooter)requestAnimationFrame(scrollToWeekStart);
          return;
        }
        const origin=leagues.closest('[id]')?.id;
        const selection=selectCompetition(id);
        // No esperar a la red: la pantalla cambia de liga y sube en el mismo toque.
        if(fromWeekFooter)requestAnimationFrame(scrollToWeekStart);
        await selection;
        if(!fromWeekFooter)
          requestAnimationFrame(()=>$(origin)?.querySelector('[data-competition="'+competition+'"]')?.focus({preventScroll:true}));
      });
      leagues.append(button);
    }
    return leagues;
  }
  function paintNav(){
    // Pausa manual durante la Liguilla de Liga MX. Reactivar solo cuando lo pida el club.
    root.classList.toggle('cam-ligamx-regular-paused',competition==='ligamx');
    // El botón de acceso ahora está al pie de La semana, tras «Mis grupos».
    // Mantenerlo oculto cuando la quiniela regular de Liga MX está en pausa.
    const weekSaveRow=$('camFootballSaveDay')?.closest('.cam-nfl-save-row');
    if(weekSaveRow){
      weekSaveRow.hidden=competition==='ligamx';
      weekSaveRow.style.display=competition==='ligamx'?'none':'';
    }
    // 13 nov 2026: sin el banner «La quiniela de fútbol» en Champions, LaLiga y Premier;
    // los días de partido quedan pegados al partido destacado de La semana (cam-liguilla.css).
    root.classList.toggle('cam-football-sin-banner',['champions','laliga','premier'].includes(competition));
    const nav=$('camFootballNav');if(!nav)return;
    const history=button('Ver mis jornadas ›',()=>window.camOpenQuinielaHistory?.('football'),'cam-nfl-action cam-nfl-action-secondary');
    // 13 nov 2026: «Ver mis jornadas» cierra La semana, debajo del marcador (#camFootballWeekActions).
    // Con la quiniela regular de Liga MX en pausa no hay jornadas que ver: se oculta, como antes.
    const below=$('camFootballHistory');
    if(below){nav.replaceChildren(competitionNav());below.replaceChildren(history);below.hidden=competition==='ligamx';}
    else nav.replaceChildren(competitionNav(),history);
  }
  function logo(id){
    const team=teams.get(id);
    const image=el('img');image.alt='Escudo de '+(team?.name||id);image.loading='lazy';image.decoding='async';
    image.width=52;image.height=52;
    // Un escudo que no carga se esconde pero conserva su hueco: la fila no se descoloca.
    if(team?.logo)image.src=team.logo;
    else image.style.visibility='hidden';
    image.addEventListener('error',()=>{image.style.visibility='hidden';image.dataset.logoError='true';});
    return image;
  }
  // 10 nov 2026: como en el Duelo de la semana, la elección se guarda al tocarla. Los toques
  // seguidos van en fila; si uno falla, queda como borrador y vuelve «Guardar picks del día».
  // 18 nov 2026: mientras va al servidor la tarjeta dice «Guardando…» (antes «Sin guardar»).
  let tapQueue=Promise.resolve(),justSaved=null,justSavedTimer=0,bulk=false;
  const queued=new Map();            // id del partido → toques esperando su turno
  const busy=id=>queued.has(id);
  function choose(g,pick){
    if(!isOpen(g)||changingCompetition||loadError)return;
    if(!user){window.openUserAuthModal?.();return;}
    // Tocar lo que ya está guardado no hace nada.
    if(!draft.has(g.id)&&mine.get(g.id)?.pick===pick)return;
    draft.set(g.id,pick);saveDraft();
    queued.set(g.id,(queued.get(g.id)||0)+1);
    paintGames();announce();
    tapQueue=tapQueue.then(async()=>{
      try{const latest=draft.get(g.id);if(latest&&user)await saveOne(g.id,latest);}
      finally{
        const left=(queued.get(g.id)||1)-1;
        if(left>0)queued.set(g.id,left);else queued.delete(g.id);
        paintGames();
      }
    }).catch(()=>{});
  }
  // Un bloqueo temporal de carga no significa que el partido esté cerrado.
  const unavailableReason=()=>changingCompetition?'Actualizando competición…'
    :loadError?'Pronósticos no disponibles':'Este partido está cerrado';
  function side(g,pick){
    const id=pick==='home'?g.home_id:g.away_id;
    const chosen=active(g)===pick,disabled=!isOpen(g)||changingCompetition||!!loadError;
    const b=el('button',null,'cam-nfl-team'+(chosen?' is-selected':''));
    b.type='button';b.disabled=disabled;b.setAttribute('aria-pressed',String(chosen));
    b.dataset.side=pick==='home'?'home':'away';
    if(g.status==='final'&&g.outcome)b.classList.add(g.outcome===pick?'is-winner':'is-loser');
    const summary=el('span',null,'cam-nfl-team-name');
    summary.append(el('strong',teamName(id)),el('span',teamAbbr(id)+' · '+(pick==='home'?'Local':'Visitante')));
    b.append(logo(id),summary);
    // 12 nov 2026: un círculo de color en lugar de los puntos (hueco; relleno al elegir).
    const dot=el('span',null,'cam-q-dot');dot.setAttribute('aria-hidden','true');b.append(dot);
    // 12 nov 2026: sin puntos a la vista en las opciones (todos los aciertos valen igual).
    b.addEventListener('click',()=>choose(g,pick));
    if(disabled)b.title=unavailableReason();
    return b;
  }
  // El empate ocupa el lugar de la «@» de la NFL: misma tarjeta, un resultado más.
  function drawOption(g){
    const chosen=active(g)==='draw',disabled=!isOpen(g)||changingCompetition||!!loadError;
    const b=el('button',null,'cam-nfl-draw'+(chosen?' is-selected':''));
    b.type='button';b.disabled=disabled;b.setAttribute('aria-pressed',String(chosen));
    if(g.status==='final'&&g.outcome)b.classList.add(g.outcome==='draw'?'is-winner':'is-loser');
    b.append(el('span','Empate','cam-nfl-draw-label'));
    // 12 nov 2026: un círculo de color en lugar de los puntos (hueco; relleno al elegir).
    const dot=el('span',null,'cam-q-dot');dot.setAttribute('aria-hidden','true');b.append(dot);
    b.addEventListener('click',()=>choose(g,'draw'));
    if(disabled)b.title=unavailableReason();
    return b;
  }
  // Mismo criterio que gameStatus(): el color nunca contradice al texto.
  function gameState(g){
    const pick=mine.get(g.id);
    if(g.status==='cancelled')return 'anulado';
    if(g.status==='final')return !g.outcome?'pendiente':pick?(pick.pick===g.outcome?'acierto':'fallo'):'sin-pronostico';
    if(g.status==='live')return 'vivo';
    if(g.status==='postponed')return 'pospuesto';
    if(changingCompetition)return 'cargando';
    if(loadError)return 'no-disponible';
    if(new Date(g.kickoff).getTime()<=now())return 'cerrado';
    if(!g.odds_locked_at)return 'pendiente';
    if(!g.picks_open)return 'cerrado';
    if(busy(g.id))return 'guardando';
    return unsaved(g)?'borrador':mine.has(g.id)?'guardado':'abierto';
  }
  function gameStatus(g){
    const pick=mine.get(g.id);
    if(g.status==='cancelled')return 'Anulado · 0 pts';
    if(g.status==='final'){
      if(!pick)return 'Finalizado · sin pick';
      if(!g.outcome||!pick.settled_at)return 'Puntuación pendiente';
      const value=Number(pick.awarded_points||0);
      return (pick.pick===g.outcome?'Acertado · ':'Fallado · ')+(value>0?'+':value<0?'−':'')+Math.abs(value)+' pts'+(g.is_bonus&&value>=7?' · bonus':'');
    }
    if(g.status==='live')return 'En vivo';
    if(g.status==='postponed')return 'Pospuesto';
    if(changingCompetition)return 'Actualizando…';
    if(loadError)return 'No disponible';
    if(new Date(g.kickoff).getTime()<=now())return 'Bloqueado';
    if(!g.odds_locked_at)return 'Preparando puntos';
    if(!g.picks_open)return 'Cerrada';
    if(busy(g.id))return 'Guardando…';
    return unsaved(g)?'Sin guardar':mine.has(g.id)?'Pronóstico guardado':'Abierto';
  }
  function paintDayNav(fixtures){
    const target=$('camFootballDayNav');if(!target)return;
    target.replaceChildren();
    const days=groupedDays(fixtures);
    if(!days.length)return;
    const nav=el('nav',null,'cam-nfl-days');
    nav.setAttribute('aria-label','Días de partido · hora de Toronto');
    for(const day of days){
      const title=dayLabel(day.key);
      const activeDay=day.key===dayKey;
      const tab=el('button',null,'cam-nfl-day'+(activeDay?' is-active':''));
      tab.type='button';tab.dataset.day=day.key;tab.setAttribute('aria-pressed',String(activeDay));
      tab.setAttribute('aria-controls','camFootballGames');
      tab.setAttribute('aria-label',title.name+' '+title.date+' · '+day.games.length+' partidos');
      tab.append(el('strong',title.name),el('span',title.date),el('small',
        day.games.length+' '+(day.games.length===1?'partido':'partidos')));
      tab.addEventListener('click',()=>{
        if(dayKey===day.key)return;
        dayKey=day.key;
        paintGames();
        // Restaurar el foco del teclado después de actualizar las pestañas.
        const current=$('camFootballDayNav')?.querySelectorAll('button[data-day]')||[];
        for(const button of current)if(button.dataset.day===dayKey){button.focus({preventScroll:true});break;}
      });
      nav.append(tab);
    }
    target.append(nav);
  }
  let gameViewportObserver;
  function sizeGameViewport(){
    const list=$('camFootballGames');
    if(!list)return;
    const cards=[...list.querySelectorAll(':scope > .cam-nfl-game')].slice(0,2);
    const measure=()=>{
      if(cards.length<2){list.style.removeProperty('--q-two-height');return;}
      const height=cards[1].getBoundingClientRect().bottom-cards[0].getBoundingClientRect().top;
      if(height>0)list.style.setProperty('--q-two-height',Math.ceil(height)+'px');
    };
    gameViewportObserver?.disconnect();
    if(typeof ResizeObserver!=='undefined'){
      gameViewportObserver=new ResizeObserver(measure);
      cards.forEach(card=>gameViewportObserver.observe(card));
    }
    measure();
  }
  function paintGames(){
    const roundSave=$('camFootballSave');
    if(roundSave){
      roundSave.hidden=!user;
      // Inline priority prevents component button styles from revealing the guest duplicate.
      if(user)roundSave.style.removeProperty('display');
      else roundSave.style.setProperty('display','none','important');
    }
    const target=$('camFootballGames');if(!target)return;
    target.replaceChildren();
    const chosen=roundGames();
    if(!chosen.length){
      dayKey=null;
      $('camFootballDayNav')?.replaceChildren();
      target.append(el('p','No hay partidos oficiales cargados para esta jornada.','cam-nfl-empty'));
      st('camFootballRoundInfo',competitionName(competition)+' · '+roundName(matchday));
      if($('camFootballSave'))$('camFootballSave').disabled=true;
      if($('camFootballSaveDay'))$('camFootballSaveDay').disabled=true;
      return;
    }
    if(!groupedDays(chosen).some(day=>day.key===dayKey))dayKey=chooseDay(chosen);
    paintDayNav(chosen);
    const visible=chosen.filter(g=>gameDay(g)===dayKey);
    const next=chosen.filter(g=>Date.parse(g.kickoff)>now()).sort((a,b)=>Date.parse(a.kickoff)-Date.parse(b.kickoff))[0];
    const opened=chosen.filter(g=>g.odds_locked_at).sort((a,b)=>Date.parse(a.odds_locked_at)-Date.parse(b.odds_locked_at))[0];
    st('camFootballRoundInfo',competitionName(competition)+' · '+roundName(matchday)+
      (opened?' · Apertura: '+clock(opened.odds_locked_at):' · Preparando puntos automáticamente')+
      (next?' · Próximo: '+clock(next.kickoff):' · No quedan partidos por disputar'));
    for(const g of visible){
      const box=el('article',null,'cam-nfl-game');
      box.dataset.gameId=g.id;
      box.dataset.state=gameState(g);
      if(justSaved===g.id&&box.dataset.state==='guardado')box.classList.add('is-just-saved');
      const top=el('div',null,'cam-nfl-game-meta');
      // 12 nov 2026: la línea solo lleva el estado («Abierto»…); sin hora ni «Bonus +5».
      top.append(el('span',gameStatus(g),'cam-nfl-badge'));box.append(top);
      if(g.is_bonus)box.classList.add('is-bonus');
      const sides=el('div',null,'cam-nfl-sides');
      sides.append(side(g,'home'),drawOption(g),side(g,'away'));
      box.append(sides);
      // Puntos fijos desde el 12 nov 2026: ya no hay ajuste manual por partido.
      if(g.status==='final')box.append(el('p',g.home_score+' — '+g.away_score,'cam-nfl-result'));

      target.append(box);
    }
    sizeGameViewport();
    const save=$('camFootballSave'),saveDay=$('camFootballSaveDay');
    if(save){
      const pendingRound=chosen.some(g=>unsaved(g)&&isOpen(g)&&!busy(g.id));
      // Cada toque ya se guarda: «Guardar toda la jornada» solo aparece si algo quedó sin guardar.
      if(user&&!pendingRound&&!bulk){save.hidden=true;save.style.setProperty('display','none','important');}
      else if(user){save.hidden=false;save.style.removeProperty('display');}
      save.disabled=saving||changingCompetition||!!loadError||(user?!pendingRound:false);
      save.textContent=user?'Guardar toda la jornada':'Inicia sesión para participar';
    }
    if(saveDay){
      const pendingDay=visible.some(g=>unsaved(g)&&isOpen(g)&&!busy(g.id));
      // Con sesión, cada toque ya se guarda: el botón solo vuelve si algo quedó sin guardar.
      // (Un guardado de un solo toque no lo hace aparecer: solo el guardado en bloque.)
      saveDay.hidden=!!user&&!pendingDay&&!bulk;
      saveDay.disabled=saving||changingCompetition||!!loadError||(user?!pendingDay:false);
      saveDay.textContent=user?'Guardar picks del día':'Inicia sesión para participar';
    }
  }
  async function persist(mode='round'){
    if(saving||changingCompetition||loadError)return;
    if(!user){window.openUserAuthModal?.();return;}
    const pending=roundGames().filter(g=>unsaved(g)&&isOpen(g)&&!busy(g.id)&&(mode!=='day'||gameDay(g)===dayKey));
    if(!pending.length)return;
    saving=true;bulk=true;paintGames();
    let successes=0;const errors=[];
    try{
      for(const g of pending){
        try{
          await run(client().rpc('cam_football_save_pick',{p_game_id:g.id,p_pick:draft.get(g.id)}));
          mine.set(g.id,{game_id:g.id,pick:draft.get(g.id),awarded_points:0});
          draft.delete(g.id);
          try{localStorage.removeItem(draftKey(g.id));}catch{}
          successes++;
        }catch(error){errors.push(teamName(g.home_id)+': '+error.message);}
      }
    }finally{saving=false;bulk=false;paintGames();announce();}
    st('camFootballStatus',successes+' pronóstico(s) guardado(s)'+(mode==='day'?' en este día':' en la jornada')+'.'+
      (errors.length?' '+errors.join(' · '):''),errors.length?'error':successes?'ok':undefined);
    if(successes)document.dispatchEvent(new CustomEvent('cam:football-picks-updated'));
  }
  function paint(){
    paintNav();paintGames();renderAdmin();paintRanking();
    announce();
  }
  async function saveOne(gameId,pick){
    const g=games.find(x=>x.id===gameId);
    if(!g||!PICKS.includes(pick)||saving||changingCompetition||loadError)return false;
    if(!user){window.openUserAuthModal?.();return false;}
    if(!isOpen(g)){st('camFootballStatus','Este partido ya está cerrado.','error');return false;}
    const owner=user.id;
    saving=true;
    try{
      await run(client().rpc('cam_football_save_pick',{p_game_id:g.id,p_pick:pick}));
      if(owner!==user?.id)return false;
      if(g.competition===competition&&Number(g.season)===season)mine.set(g.id,{game_id:g.id,pick,awarded_points:0});
      // Si mientras tanto tocó otra opción, ese toque sigue en la fila: no se borra.
      if(!draft.has(g.id)||draft.get(g.id)===pick){
        draft.delete(g.id);
        try{localStorage.removeItem(draftKey(g.id));}catch{}
      }
      justSaved=g.id;clearTimeout(justSavedTimer);
      justSavedTimer=setTimeout(()=>{if(justSaved===g.id)justSaved=null;},1600);
      st('camFootballStatus','Pronóstico guardado: '+pickLabel(g,pick)+'.','ok');
      document.dispatchEvent(new CustomEvent('cam:football-picks-updated'));
      return true;
    }catch(error){st('camFootballStatus',error.message,'error');return false;}
    finally{saving=false;paintGames();announce();}
  }
  async function focusGame(gameId){
    if(!loaded)await hydrate();
    const g=games.find(x=>x.id===gameId);
    if(g&&g.competition!==competition&&!await selectCompetition(g.competition))return;
    if(g&&Number(g.season)!==season){season=Number(g.season);await loadMine();recover();}
    window.camSectionTabs?.select?.('quiniela',{scroll:false});
    if(g){matchday=Number(g.matchday);dayKey=gameDay(g);setQuinielaView('jornada');paintGames();}
    requestAnimationFrame(()=>{
      const card=g&&$('camFootballGames')?.querySelector('[data-game-id="'+CSS.escape(g.id)+'"]');
      if(card){card.tabIndex=-1;card.focus({preventScroll:true});}
      (card||root).scrollIntoView({block:card?'center':'start'});
    });
  }
  function pickLabel(g,pick){
    if(pick==='draw')return 'Empate';
    return teamName(pick==='home'?g.home_id:g.away_id);
  }
  function setQuinielaView(view){
    if(!['jornada','month','all'].includes(view))return;
    const ranking=$('camFootballQuinielaStandings');
    if(ranking)ranking.hidden=false;
    for(const tab of $('camFootballViewTabs')?.querySelectorAll('[data-view]')||[]){
      const selected=tab.dataset.view===view;
      tab.setAttribute('aria-pressed',String(selected));
      tab.setAttribute('aria-expanded',String(selected));
    }
    if(view!=='jornada'){scope=view;showAll=false;paintRanking();}
    else sizeGameViewport();
  }
  $('camFootballViewTabs')?.addEventListener('click',event=>{
    const tab=event.target.closest('button[data-view]');
    if(tab)setQuinielaView(tab.dataset.view);
  });
  async function paintRanking(){
    const target=$('camFootballRanking');if(!target)return;
    const finishEntrance=window.camPageLoader?.begin?.();
    const ticket=++rankingRequest;
    const rankingScope=scope,rankingSeason=season,rankingCompetition=competition;
    target.replaceChildren(el('p','Cargando clasificación…'));
    const selected=roundGames()[0]||inScope()[0];
    const month=selected?monthOf(selected):new Date().toISOString().slice(0,7);
    const caption=$('camFootballRankingCaption');
    if(caption)caption.textContent=scope==='all'?'Histórico · Todas las temporadas con resultados confirmados.':'Clasificación mensual · '+month;
    try{
      const rows=await run(client().rpc('cam_football_leaderboard',{
        p_scope:rankingScope,p_season:rankingSeason,p_competition:rankingCompetition,
        p_matchday:rankingScope==='matchday'?matchday:null,p_month:rankingScope==='month'?month:null,
      }));
      if(ticket!==rankingRequest)return;
      target.replaceChildren();
      if(!rows?.length){
        if(window.CamQuinielaStandings)window.CamQuinielaStandings.empty(target,()=>setQuinielaView('jornada'));
        else target.append(el('p','Todavía no hay resultados definitivos en este periodo.','cam-nfl-empty'));
        return;
      }
      const table=el('table',null,'cam-nfl-table');
      const head=el('thead');const tr=el('tr');
      for(const cell of ['#','Usuario','Aciertos','% acierto','Pts'])tr.append(el('th',cell));
      head.append(tr);table.append(head);
      const body=el('tbody');
      const visibleRows=rows.slice(0,showAll?500:10);
      const own=rows.find(line=>line.user_id===user?.id);
      if(own&&!visibleRows.includes(own))visibleRows.push(own);
      for(const line of visibleRows){
        const r=el('tr');
        r.append(el('td',line.rank_position));
        const c=el('td');const a=el('button','@'+line.username,'cam-nfl-link');a.type='button';
        a.addEventListener('click',()=>window.openAePublicProfile?.(line.user_id));
        c.append(a);
        const details=el('details',null,'cam-nfl-ranking-details');
        details.append(el('summary','Ver pronósticos finalizados'));
        const content=el('div',null,'cam-nfl-ranking-picks');
        details.append(content);
        let breakdownTask=null;
        const loadBreakdown=()=>{
          if(breakdownTask)return breakdownTask;
          if(content.dataset.loaded==='yes')return Promise.resolve();
          breakdownTask=(async()=>{
          content.dataset.loaded='loading';
          content.replaceChildren(el('p','Consultando resultados…'));
          try{
            const picks=await run(client().rpc('cam_football_public_pick_breakdown',{
              p_user_id:line.user_id,p_season:rankingScope==='all'?null:rankingSeason,p_competition:rankingCompetition,
              p_matchday:rankingScope==='matchday'?matchday:null
            }));
            if(!details.isConnected)return;
            content.replaceChildren();
            const lookup=new Map(games.map(g=>[g.id,g]));
            const missing=[...new Set((picks||[]).map(p=>p.game_id).filter(id=>!lookup.has(id)))];
            if(missing.length){
              const older=await run(client().from('cam_football_games').select('*').in('id',missing));
              for(const game of older||[])lookup.set(game.id,game);
            }
            if(!details.isConnected)return;
            if(missing.some(id=>!lookup.has(id)))throw Error('Faltan resultados para calcular la racha.');
            const relevant=(picks||[]).filter(p=>{
              const game=lookup.get(p.game_id);
              return game&&(rankingScope!=='month'||monthOf(game)===month);
            });
            // En la clasificación solo se usan para la racha y los últimos resultados.
            const compact=!!details.closest('.cam-q-detail-row');
            if(!relevant.length&&!compact)content.append(el('p','Aún no hay pronósticos resueltos.'));
            for(const pick of compact?[]:relevant.slice(0,60)){
              const game=lookup.get(pick.game_id);
              const row=el('div',null,'cam-nfl-ranking-pick');
              row.dataset.result=pickResultFor(game,pick)||'';
              row.append(el('p',roundName(game.matchday)+' · '+pick.awarded_points+' pts'));
              row.append(el('p',teamName(game.home_id)+' vs '+teamName(game.away_id)+
                ' · eligió '+pickLabel(game,pick.pick),'cam-nfl-ranking-pick-detail'));
              content.append(row);
            }
            details.dispatchEvent(new CustomEvent('cam:quiniela-results',{detail:{results:relevant.map(pick=>({
              id:pick.game_id,kickoff:lookup.get(pick.game_id).kickoff,result:pickResultFor(lookup.get(pick.game_id),pick)
            }))}}));
            content.dataset.loaded='yes';
          }catch(err){
            content.replaceChildren(el('p','No se pudo cargar el desglose: '+err.message));
            delete content.dataset.loaded;
            details.dispatchEvent(new CustomEvent('cam:quiniela-results',{detail:{error:true}}));
          }
          })().finally(()=>{breakdownTask=null;});
          return breakdownTask;
        };
        details.loadQuinielaResults=loadBreakdown;
        details.addEventListener('toggle',()=>{if(details.open)void loadBreakdown();});
        c.append(details);
        r.append(c,el('td',line.hits+'/'+line.resolved),el('td',line.accuracy+' %'),el('td',line.points));
        body.append(r);
      }
      table.append(body);target.append(table);
      window.CamQuinielaStandings?.enhance(target,{rows,visibleRows,userId:user?.id,
        share:{sport:'football',competition:competitionName(rankingCompetition),competitionId:rankingCompetition,
          scope:rankingScope,month:rankingScope==='month'?month:'',season:rankingSeason}});
      if(rows.length>10)target.append(button(showAll?'Ver Top 10':'Ver clasificación completa',
        ()=>{showAll=!showAll;paintRanking();},'cam-nfl-more'));
    }catch(error){if(ticket===rankingRequest){target.replaceChildren(el('p','Ranking no disponible: '+error.message));}}
    finally{finishEntrance?.();}
  }
  function renderAdmin(){
    // Football is automatic. No per-game or per-round administration is required.
    const target=$('camFootballAdmin');
    if(target){target.hidden=true;target.replaceChildren();}
  }
  function setup(){
    // Refresh a previously closed snapshot when returning to this tab.
    const refreshWhenIdle=()=>{
      // iOS keyboard/focus events must never replace a form being edited.
      if(!root.hidden&&!root.querySelector('.cam-nfl-admin-game[open]'))hydrate();
    };
    window.addEventListener('focus',refreshWhenIdle);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshWhenIdle();});
    let lastAdmin=editor();
    window.addEventListener('cam:admin-state-change',()=>{
      const next=editor();if(next===lastAdmin)return;lastAdmin=next;
      if(loaded)paintGames();
    });
    $('camFootballSave')?.addEventListener('click',()=>persist('round'));
    $('camFootballSaveDay')?.addEventListener('click',()=>persist('day'));
    const tabs=$('camFootballRankingTabs');
    tabs?.addEventListener('click',event=>{
      const tab=event.target.closest('button[data-scope]');if(!tab)return;
      scope=tab.dataset.scope;showAll=false;
      for(const btn of tabs.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn===tab));
      paintRanking();
    });
    $('camFootballLogin')?.addEventListener('click',()=>window.openUserAuthModal?.());
    client()?.auth?.onAuthStateChange?.(()=>setTimeout(async()=>{
      const was=user?.id;await loadSession();
      if(was!==user?.id){if(loaded)await hydrate();else{await loadMine();recover();}}
    },150));
    let wasVisible=document.body.classList.contains('ae-is-football');
    const observer=new MutationObserver(()=>{
      const visible=document.body.classList.contains('ae-is-football');
      root.hidden=!visible;
      // La vista pública siempre abre la jornada vigente; el historial vive en el perfil.
      if(visible&&!wasVisible&&loaded)hydrate();
      wasVisible=visible;
      if(visible&&!loaded&&!loading)hydrate();
    });
    observer.observe(document.body,{attributes:true,attributeFilter:['class']});
    root.hidden=!document.body.classList.contains('ae-is-football');
    if(!root.hidden)hydrate();
  }
  // Loaded on demand: initialize immediately when DOMContentLoaded has already fired.
  window.camFootballQuiniela=Object.freeze({
    snapshot:()=>({loaded,loading:loading||changingCompetition,error:loadError,competition,season,matchday,
      games:roundGames().map(g=>({...g})),
      liveGames:liveGames().map(g=>({...g})),
      results:inScope().filter(g=>g.status==='final').map(g=>({...g})),
      teams:new Map([...teams].map(([id,t])=>[id,{...t}])),
      mine:new Map([...mine].map(([id,row])=>[id,row.pick])),draft:new Map(draft),
      user:user?{id:user.id}:null,competitionName:competitionName(competition)}),
    isOpen,save:saveOne,focus:focusGame,selectCompetition,competitionNav,refresh:hydrate,refreshLive,
    refreshStandings:paintRanking
  });
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});
  else setup();
})();

