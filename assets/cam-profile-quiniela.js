/* CAM SPORTS · Jornadas personales. Solo consulta al abrir la pestaña Grupo del
   perfil propio. Desde el 23 dic 2026 va entre los grupos y las clasificaciones, en
   un boleto: el resumen de la jornada a la vista y los partidos al pedirlos.
   Las tablas conservan RLS de propietario; nunca se leen picks de otro perfil.
   La consulta incluye el partido y sus equipos, y pagina todo el historial. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const root=$('camProfileQuiniela');
  if(!root)return;
  const LEAGUES={laliga:'LaLiga',premier:'Premier League',ligamx:'Liga MX',champions:'Champions League'};
  const LABELS={nfl:'NFL',football:'Fútbol'};
  const PAGE=500;
  const state={userId:null,tab:null,sport:'nfl',open:false,revision:0,data:{},pending:{},errors:{},filters:{}};
  const el=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!=null)n.textContent=String(text);
    if(cls)n.className=cls;
    return n;
  };
  function button(text,action,cls='cam-rg-link'){
    const n=el('button',text,cls);n.type='button';n.addEventListener('click',action);return n;
  }
  function client(){try{return typeof db!=='undefined'?db:window.db;}catch{return null;}}
  function projection(sport){
    const football=sport==='football',table=football?'cam_football_teams':'nfl_teams';
    return 'game_id,'+(football?'pick':'team_id')+',awarded_points,settled_at,game:cam_'+sport+'_games('+[
      'id','season',football?'competition,matchday,outcome':'week,winner_id','kickoff','status',
      'home_id','away_id','home_score','away_score',
      'home:'+table+'!home_id(name'+(football?',short_name':'')+')','away:'+table+'!away_id(name'+(football?',short_name':'')+')'
    ].join(',')+')';
  }
  async function load(sport){
    if(state.pending[sport])return state.pending[sport];
    const finishEntrance=window.camPageLoader?.begin?.();
    const revision=state.revision,userId=state.userId;
    const task=(async()=>{
      await Promise.resolve(); // Registrar la petición antes de cualquier error síncrono.
      const rows=[];
      try{
        const c=client();if(!c)throw Error('No se pudo iniciar la conexión.');
        for(let offset=0;;offset+=PAGE){
          const result=await c.from('cam_'+sport+'_picks').select(projection(sport))
            .eq('user_id',userId).order('game_id',{ascending:false}).range(offset,offset+PAGE-1);
          if(revision!==state.revision||userId!==state.userId)return;
          if(result.error)throw Error(result.error.message||'No se pudo cargar el historial.');
          const page=result.data||[];
          if(page.some(row=>!row.game))throw Error('No se pudieron cargar los partidos del historial.');
          rows.push(...page);
          if(page.length<PAGE)break;
        }
        state.data[sport]=rows;
        delete state.errors[sport];
      }catch(error){
        if(revision===state.revision)state.errors[sport]=error.message;
      }finally{
        if(revision===state.revision){delete state.pending[sport];paint();}
        finishEntrance?.();
      }
    })();
    state.pending[sport]=task;
    return task;
  }
  const roundOf=game=>Number(game.week??game.matchday);
  const TZ=window.camZona||'America/Toronto';   // la hora de quien mira (cam-telefono.js)
  const date=value=>new Date(value).toLocaleDateString('es',{timeZone:TZ,day:'numeric',month:'short'});
  const clock=value=>date(value)+(window.CamTemplo?.hour?', '+window.CamTemplo.hour(value):'');   // «27 dic, 6:33 p.m.», como en la quiniela
  function roundLabel(round,rows){
    if(state.sport==='nfl')return ({19:'Playoffs · Wild Card',20:'Playoffs · Divisional',21:'Playoffs · Conferencias',22:'Super Bowl'})[round]||'Jornada '+round;
    const dates=rows.filter(row=>roundOf(row.game)===round).map(row=>row.game.kickoff).sort();
    const first=date(dates[0]),last=date(dates[dates.length-1]);
    return 'Jornada · '+first+(first===last?'':'–'+last);
  }
  function filter(id,label,values,value,onChange){
    const field=el('label',null,'cam-qh-filter');
    const select=el('select');select.id=id;
    for(const [key,text] of values){const option=el('option',text);option.value=String(key);select.append(option);}
    select.value=String(value);
    select.addEventListener('change',()=>{onChange(select.value);paint();$(id)?.focus({preventScroll:true});});
    field.append(el('span',label),select);return field;
  }
  function outcome(row){
    const g=row.game;
    if(g.status==='cancelled'||g.status==='tie')return {tone:'void',text:'anulado',points:0};
    if(g.status==='final'&&row.settled_at&&(state.sport==='nfl'?g.winner_id:g.outcome)){
      const hit=state.sport==='nfl'?row.team_id===g.winner_id:row.pick===g.outcome;
      return {tone:hit?'won':'lost',text:hit?'acertaste':'fallaste',points:Number(row.awarded_points||0)};
    }
    return {tone:'pending',text:g.status==='live'?'en vivo':g.status==='postponed'?'pospuesto':g.status==='final'?'falta sumar los puntos':Date.parse(g.kickoff)<=Date.now()?'falta el resultado':clock(g.kickoff)};
  }
  // NFL por su apodo («Bills»); fútbol por su nombre corto.
  const teamName=(g,side)=>{
    const team=g[side]||{},name=String(team.short_name||team.name||g[side+'_id']||'');
    return state.sport==='nfl'?name.trim().split(/\s+/).pop():name;
  };
  const plural=(n,one,many)=>n+' '+(n===1?one:many);
  const pointsText=n=>(n>0?'+':n<0?'−':'')+Math.abs(n);
  const MARK={won:'✓',lost:'✕',void:'–',pending:'•'};
  // Una fila: marca, partido con el ganador en negrita, lo elegido y los puntos.
  function card(row){
    const g=row.game,result=outcome(row),n=el('li',null,'cam-gr-game is-'+result.tone);
    const sides=state.sport==='nfl'?['away','home']:['home','away'],scored=g.home_score!=null&&g.away_score!=null;
    const match=el('span',null,'cam-rg-name');
    const winner=scored&&Number(g.home_score)!==Number(g.away_score)?(Number(g.home_score)>Number(g.away_score)?'home':'away'):'';
    sides.forEach((side,i)=>{
      if(i)match.append(el('span',scored?'–':' vs ','cam-gr-dash'));
      const score=scored?(i?g[side+'_score']+' ':' '+g[side+'_score']):'';
      match.append(el(side===winner?'b':'span',i?score+teamName(g,side):teamName(g,side)+score));
    });
    const selected=state.sport==='nfl'?(row.team_id===g.home_id?'home':'away'):row.pick;
    const who=el('span',null,'cam-rg-who');
    who.append(match,el('span','Elegiste '+(selected==='draw'?'empate':teamName(g,selected))+' · '+result.text,'cam-rg-note'));
    const mark=el('span',MARK[result.tone],'cam-gr-mark');mark.setAttribute('aria-hidden','true');
    n.append(mark,who,el('strong',result.points===undefined?'':pointsText(result.points),'cam-rg-pts'));
    return n;
  }
  function paint(){
    root.hidden=state.tab!=='party'||!state.userId;
    if(root.hidden)return;
    const focus=root.contains(document.activeElement)?document.activeElement.dataset.sport:'';
    const box=el('section',null,'cam-gr-block'),title=el('div',null,'cam-gr-title'),name=el('h3','Tus jornadas','cam-rg-title');
    name.id='camQhTitle';title.append(name);box.setAttribute('aria-labelledby','camQhTitle');
    const ticket=el('article',null,'cam-rg-ticket'),band=el('div',null,'cam-rg-band'),body=el('div',null,'cam-rg-body');
    const sports=el('span',null,'cam-rg-period');sports.setAttribute('role','group');sports.setAttribute('aria-label','Deporte de la quiniela');
    for(const sport of ['nfl','football']){
      const b=button(LABELS[sport],()=>{state.sport=sport;paint();ensure();},'');
      b.setAttribute('aria-pressed',String(state.sport===sport));b.dataset.sport=sport;sports.append(b);
    }
    band.append(el('span','Lo que elegiste','cam-rg-band-name'),sports);
    ticket.append(band,body);box.append(title,ticket);root.replaceChildren(box);
    fill(body);
    if(focus)root.querySelector('[data-sport="'+focus+'"]')?.focus({preventScroll:true});
  }
  function fill(body){
    const rows=state.data[state.sport],links=el('div',null,'cam-gr-links');
    if(!rows){
      const error=state.errors[state.sport];
      const status=el('p',error?'No pudimos cargar tus jornadas: '+error:'Cargando tus jornadas…','cam-rg-sub cam-qh-message');status.setAttribute('role','status');body.append(status);
      if(error)body.append(button('Reintentar',()=>{delete state.errors[state.sport];paint();load(state.sport);}));
      return;
    }
    if(!rows.length){
      links.append(button('Jugar la quiniela ›',()=>window.camGoQuiniela?.(state.sport)));
      body.append(el('p','Aún no has guardado pronósticos de '+LABELS[state.sport]+'.','cam-rg-sub cam-qh-message'),links);return;
    }
    const f=state.filters[state.sport]||(state.filters[state.sport]={});
    const filters=el('div',null,'cam-gr-filters');
    const add=(id,label,values,value,onChange)=>{if(values.length>1)filters.append(filter(id,label,values,value,onChange));};
    let scoped=rows;
    if(state.sport==='football'){
      const leagues=Object.entries(LEAGUES).filter(([id])=>rows.some(row=>row.game.competition===id));
      // Primero, la liga del último partido elegido.
      const last=[...rows].sort((a,b)=>Date.parse(b.game.kickoff)-Date.parse(a.game.kickoff))[0].game.competition;
      if(!leagues.some(([id])=>id===f.league))f.league=leagues.some(([id])=>id===last)?last:leagues[0][0];
      add('camQhLeague','Competición',leagues,f.league,value=>{f.league=value;f.season=null;f.round=null;});
      scoped=rows.filter(row=>row.game.competition===f.league);
    }
    const seasons=[...new Set(scoped.map(row=>Number(row.game.season)))].sort((a,b)=>b-a);
    if(!seasons.includes(f.season))f.season=seasons[0];
    add('camQhSeason','Temporada',seasons.map(s=>[s,state.sport==='nfl'||f.league==='ligamx'?s:s+'–'+String(s+1).slice(-2)]),f.season,value=>{f.season=Number(value);f.round=null;});
    scoped=scoped.filter(row=>Number(row.game.season)===f.season);
    const rounds=[...new Set(scoped.map(row=>roundOf(row.game)))].sort((a,b)=>b-a);
    if(!rounds.includes(f.round))f.round=rounds[0];
    add('camQhRound','Jornada',rounds.map(r=>[r,roundLabel(r,scoped)]),f.round,value=>{f.round=Number(value);});
    const selected=scoped.filter(row=>roundOf(row.game)===f.round).sort((a,b)=>Date.parse(a.game.kickoff)-Date.parse(b.game.kickoff));
    const settled=selected.filter(row=>['won','lost'].includes(outcome(row).tone)),waiting=selected.filter(row=>outcome(row).tone==='pending').length;
    const hits=settled.filter(row=>outcome(row).tone==='won').length;
    const points=settled.reduce((total,row)=>total+Number(row.awarded_points||0),0);
    const where=state.sport==='nfl'?roundLabel(f.round,scoped):LEAGUES[f.league];
    const head=el('h4',settled.length?where+': '+hits+' de '+settled.length:where+': '+plural(selected.length,'partido elegido','partidos elegidos'),'cam-rg-head');
    const when=state.sport==='football'?roundLabel(f.round,scoped).replace('Jornada · ','')+' · ':'';
    const sub=el('p',when+(settled.length?plural(points,'punto','puntos')+(waiting?', '+(waiting===1?'falta 1 partido':'faltan '+waiting+' partidos'):''):'Todavía no se ha jugado ninguno')+'.','cam-rg-sub');sub.setAttribute('role','status');
    body.append(head,sub);
    if(state.open){
      if(filters.childElementCount)body.append(filters);
      const list=el('ol',null,'cam-rg-list cam-gr-games');list.setAttribute('aria-label','Pronósticos de '+roundLabel(f.round,scoped));
      for(const row of selected)list.append(card(row));
      body.append(list);
    }
    const toggle=button(state.open?'Ver menos':'Partido por partido ›',()=>{state.open=!state.open;paint();root.querySelector('.cam-gr-toggle')?.focus({preventScroll:true});},'cam-rg-link cam-gr-toggle');
    toggle.setAttribute('aria-expanded',String(state.open));
    links.append(toggle,button('Jugar la jornada ›',()=>window.camGoQuiniela?.(state.sport)));
    body.append(links);
  }
  function ensure(){if(state.userId&&state.tab==='party'&&!state.data[state.sport]&&!state.errors[state.sport])void load(state.sport);}
  document.addEventListener('cam:profile-view',event=>{
    const d=event.detail||{},userId=d.own?d.userId:null;
    if(userId!==state.userId){state.revision++;if(state.userId)state.open=false;state.data={};state.pending={};state.errors={};state.filters={};}
    state.userId=userId;state.tab=d.tab;
    if(!userId){root.replaceChildren();root.hidden=true;return;}
    paint();ensure();
  });
  // Escape y los cierres nativos también invalidan respuestas y cachés privadas.
  $('aeProfileDialog')?.addEventListener('close',()=>{
    state.revision++;state.userId=null;state.tab=null;
    state.data={};state.pending={};state.errors={};state.filters={};
    root.replaceChildren();root.hidden=true;
  });
  for(const sport of ['nfl','football'])document.addEventListener('cam:'+sport+'-picks-updated',()=>{
    state.revision++;state.pending={};delete state.data[sport];delete state.errors[sport];paint();ensure();
  });
  window.camOpenQuinielaHistory=sport=>{
    state.sport=sport==='football'?'football':'nfl';state.open=true;
    // Con el perfil propio abierto, la pestaña Grupo y abajo hasta las jornadas, ya desplegadas.
    if(state.userId&&window.camProfileShowJornadas?.()){paint();ensure();return;}
    return window.openAeProfile?.('quiniela');
  };
})();
