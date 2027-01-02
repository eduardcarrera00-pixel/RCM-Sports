/* CAM SPORTS · Clasificación de las quinielas NFL y Fútbol (22 dic 2026).
 * La misma tabla y El Olimpo de Picks › Chefs: mismas clases (cam-chefs-liga.css) y
 * mismas piezas (window.CamTablaLiga, de community-picks.js). Aquí solo está lo que
 * cambia en una quiniela: las ligas de Fútbol, los aciertos y el botón Compartir.
 * Una llamada por periodo y liga (cam_quiniela_table); el orden y los puntos los da
 * el servidor. */
(() => {
  'use strict';
  const el=(tag,text,cls)=>{
    const node=document.createElement(tag);
    if(text!=null)node.textContent=String(text);
    if(cls)node.className=cls;
    return node;
  };
  const button=(text,cls,action)=>{
    const b=el('button',text,cls);b.type='button';b.addEventListener('click',action);return b;
  };
  const number=value=>Number.isFinite(Number(value))?Number(value):0;
  const format=value=>number(value).toLocaleString('es');
  const client=()=>{try{return typeof db!=='undefined'?db:window.db;}catch{return null;}};
  const LEAGUES={'':'Fútbol',ligamx:'Liga MX',champions:'Champions League',laliga:'LaLiga',premier:'Premier League'};
  const LEAGUE_SHORT={ligamx:'Liga MX',champions:'Champions',laliga:'LaLiga',premier:'Premier'};
  const FRESH=15000;
  // Las pestañas de NFL y Fútbol solo existen en el teléfono (cam-mobile-sections.js).
  const onPhone=()=>document.body.dataset.camTabs==='sport';

  // Compartir (3 dic 2026): la ficha se dibuja en cam-standings-share.js, que
  // solo se descarga al tocar el botón.
  const shareSrc=new URL('cam-standings-share.js?v=20261222-escudos-1',document.currentScript?.src||new URL('assets/',location.href)).href;
  let shareLoading=null;
  function loadShare(){
    if(window.CamStandingsShare)return Promise.resolve(window.CamStandingsShare);
    if(!shareLoading)shareLoading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=shareSrc;script.async=true;
      script.onload=()=>window.CamStandingsShare?resolve(window.CamStandingsShare):reject(Error('share'));
      script.onerror=()=>{script.remove();reject(Error('share'));};
      document.head.append(script);
    }).catch(error=>{shareLoading=null;throw error;});
    return shareLoading;
  }
  window.camLoadStandingsShare=loadShare;
  // La Temporada (cam-liga-temporada.js) llega después, sin hacer esperar a los partidos ni a la tabla.
  const seasonBase=new URL('.',document.currentScript?.src||new URL('assets/',location.href));
  let seasonLoading=null;
  function loadSeason(){
    if(!seasonLoading)seasonLoading=new Promise((resolve,reject)=>{
      const css=document.createElement('link'),script=document.createElement('script');
      css.rel='stylesheet';css.href=new URL('cam-liga-temporada.css?v=20261231-temporada-1',seasonBase).href;
      script.src=new URL('cam-liga-temporada.js?v=20261231-temporada-1',seasonBase).href;
      // Con su estilo ya puesto: así no se ve un instante sin colocar.
      css.onload=css.onerror=()=>document.head.append(script);
      script.onload=()=>window.CamLigaTemporada?resolve(window.CamLigaTemporada):reject(Error('temporada'));
      script.onerror=()=>{script.remove();css.remove();reject(Error('temporada'));};
      document.head.append(css);
    }).catch(error=>{seasonLoading=null;throw error;});
    return seasonLoading;
  }
  const SHARE_ICON='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6.5c0 .8.7 1.5 1.5 1.5h11c.8 0 1.5-.7 1.5-1.5V12"/></svg>';

  /* ---------- Un acierto o un fallo, en una línea ---------- */
  const nickname=name=>String(name||'').trim().split(/\s+/).pop();
  // El momio de siempre (+415, −150); si el partido no lo tiene, su probabilidad.
  const price=line=>line?.odds!=null?window.CamTablaLiga.momio(line.odds):line?.chance!=null?format(line.chance)+' %':'';
  function pickLine(line,label){
    const kit=window.CamTablaLiga,nfl=line.competition==='nfl',short=name=>nfl?nickname(name):String(name||'');
    const name=line.pick==='draw'?'Empate':'Gana '+(line[line.pick]||'');
    const box=el('div',null,'cam-cl-pick'),copy=el('span',null,'cam-cl-pick-copy');
    if(label)copy.append(el('small',label,'cam-cl-pick-label'));
    copy.append(el('strong',name,'cam-cl-pick-name'),
      el('small',[short(line.home)+' '+line.home_score+'–'+line.away_score+' '+short(line.away),kit.day(line.day).replace(' ','\u00a0')].filter(Boolean).join(' · '),'cam-cl-pick-meta'));
    box.append(copy);
    if(price(line)){
      const odds=el('span',price(line),'cam-cl-odds');
      odds.title=line.odds!=null?'Momio':'Probabilidad';box.append(odds);
    }
    return box;
  }
  // Extras de la jornada (cam_temporada): cuántas veces y cuánto suman.
  const EXTRA={jornada:'Mejor de la jornada',admins:'Les ganó a los admins'};
  const extras=list=>Object.keys(EXTRA).map(kind=>{
    const own=list.filter(x=>x.kind===kind);
    return own.length?EXTRA[kind]+(own.length>1?' ('+own.length+' veces)':'')+': +'+own.reduce((sum,x)=>sum+number(x.points),0):'';
  }).filter(Boolean).join(' · ');
  const chance=(line,lead='')=>line?.chance!=null?' · '+lead+format(line.chance)+'\u00a0%':'';

  function create(root){
    const sport=root.dataset.sport,$=name=>root.querySelector('[data-ql="'+name+'"]');
    const list=$('list'),cols=$('cols'),me=$('me'),legend=$('legend'),actions=$('actions'),olimpo=$('olimpo'),board=list.closest('.cam-cl-board');
    const tables=new Map(),open=new Set();
    const heading=root.querySelector('.cam-cl-head h3'),fullTitle=heading.textContent,rules=root.querySelector('.cam-cl-rules');
    let period='all',view='best',league=null,followed=null,god=0,everyone=false,ticket=0,userId=null;
    const key=()=>period+'|'+(league||'');
    const month=data=>window.CamTablaLiga.month(data?.month).toLocaleLowerCase('es');

    function row(record){
      const kit=window.CamTablaLiga,name=record.username||'Aficionado',id=view+record.user_id;
      const li=el('li',null,'cam-cl-item');
      if(record.zone)li.dataset.zone=record.zone;
      if(record.mine)li.dataset.mine='true';
      const more=el('div',null,'cam-cl-more');more.id=root.id+'-'+record.user_id;
      const b=button('','cam-cl-row',()=>setOpen(more.hidden));
      const who=el('span',null,'cam-cl-who'),under=el('span',null,'cam-cl-under');
      if(record.form?.length)under.append(kit.form(record.form));
      under.append(kit.chevron());who.append(kit.name(name),under);
      b.append(el('span',record.position,'cam-cl-pos'),kit.crest(record,'cam-cl-crest'),who,
        el('span',record.played,'cam-cl-n'),el('span',record.won,'cam-cl-n'),el('span',record.lost,'cam-cl-n'),
        el('span',format(record.points),'cam-cl-pts is-even'));
      for(const child of b.children)child.setAttribute('aria-hidden','true');
      b.setAttribute('aria-label','Puesto '+record.position+': '+name+(record.mine?' (tú)':'')+'. '+record.played+' jugados, '+record.won+' aciertos, '+record.lost+' fallos, '+format(record.points)+' puntos'
        +(record.zone==='ascenso'?', sube de rango':record.zone==='descenso'?', en zona de descenso':'')
        +(record.form?.length?'. Últimos: '+record.form.map(x=>x==='won'?'acierto':'fallo').join(', '):''));
      const line=view==='worst'?record.burnt:record.best;
      if(line)more.append(pickLine(line,view==='worst'?'El favorito que le falló':'Su acierto más improbable'+chance(line)));
      const gap=number(tables.get(key())?.data?.rows[0]?.points)-number(record.points);
      more.append(el('p',Math.round(number(record.accuracy))+' % de acierto'+(number(record.position)===1?'':gap>0?' · a '+format(gap)+(gap===1?' punto':' puntos')+' del 1.º':' · empatado a puntos con el 1.º'),'cam-ql-stat'));
      if(view==='best'&&record.extras?.length)more.append(el('p',extras(record.extras),'cam-ql-stat'));
      const profile=button('Ver perfil','cam-cl-profile',()=>window.openAePublicProfile?.(record.user_id));
      profile.setAttribute('aria-label','Ver perfil de '+name);
      const arrow=el('span','›');arrow.setAttribute('aria-hidden','true');profile.append(arrow);
      more.append(profile);
      function setOpen(value){b.setAttribute('aria-expanded',String(value));more.hidden=!value;value?open.add(id):open.delete(id);}
      b.setAttribute('aria-controls',more.id);setOpen(open.has(id));
      li.append(b,more);return li;
    }

    // En el teléfono las ligas de Fútbol ya son el friso del templo: aquí no se repiten. La tabla dice de cuál es
    // y un enlace la cambia por la de las cuatro.
    function arrange(){
      const phone=onPhone();
      heading.textContent=!phone?fullTitle:sport==='nfl'?'Clasificación':league?'Clasificación '+LEAGUE_SHORT[league]:'Las cuatro ligas';
      root.querySelector('.cam-ql-all')?.remove();
      if(phone&&sport==='football'&&followed)rules.before(button(league?'Todas las ligas ›':'Solo '+LEAGUE_SHORT[followed]+' ›','cam-ql-all',()=>{league=league?null:followed;god=0;everyone=false;void load();}));
    }
    function paintControls(){
      arrange();
      for(const b of root.querySelectorAll('[data-ql-view]'))b.setAttribute('aria-pressed',String(b.dataset.qlView===view));
      for(const b of root.querySelectorAll('[data-ql-period]'))b.setAttribute('aria-pressed',String(b.dataset.qlPeriod===period));
      for(const b of root.querySelectorAll('[data-ql-league]'))b.setAttribute('aria-pressed',String(b.dataset.qlLeague===(league||'')));
      root.querySelector('[data-ql-period="month"]').textContent=window.CamTablaLiga.month(tables.get(key())?.data?.month);
    }
    function message(text,label,action){
      const li=el('li',text,'cam-cl-empty');if(label)li.append(button(label,'',action));
      list.replaceChildren(li);
      cols.hidden=legend.hidden=me.hidden=actions.hidden=olimpo.hidden=true;
    }
    function paint(){
      paintControls();
      const state=tables.get(key());if(!state)return;
      if(state.error){list.dataset.camContentState='error';message('No pudimos cargar la clasificación.','Reintentar',()=>void load(true));return;}
      const data=state.data,rows=data.rows;
      list.dataset.camContentState=rows.length?'ready':'empty';
      if(!rows.length){
        if(period==='month')message('En '+month(data)+' todavía no hay partidos resueltos.','Ver el histórico',()=>setPeriod('all'));
        else message('Aún no hay clasificación. Aparecerá cuando terminen los primeros partidos.');
        return;
      }
      const best=view==='best',shown=best?rows.slice(0,everyone?rows.length:onPhone()?5:10)
        // Los tres del Olimpo no salen en Peores aunque haya poca gente.
        :rows.filter(r=>r.regular&&r.position>3).sort((a,b)=>b.position-a.position).slice(0,10);
      // Las quinielas llegan a dos y tres cifras de partidos: columnas más anchas.
      board.dataset.digits=rows.some(r=>r.played>99)?'3':'2';
      board.dataset.fails=rows.some(r=>r.lost>99)?'3':'2';
      list.setAttribute('aria-label',(best?'Mejores':'Peores')+' de la quiniela '+(sport==='nfl'?'NFL':'de '+LEAGUES[league||''])+', '+(period==='month'?month(data):'histórico'));
      if(shown.length)list.replaceChildren(...shown.map(row));
      else list.replaceChildren(el('li','Todavía no hay suficientes partidos para esta tabla.','cam-cl-empty'));
      cols.hidden=!shown.length;legend.hidden=!shown.length;
      const zones=rows.some(r=>r.zone);
      for(const n of legend.querySelectorAll('[data-legend]'))n.hidden=!zones;
      paintActions(data,best);paintMe(data);paintOlimpo(data);
    }
    function paintActions(data,best){
      actions.replaceChildren();actions.hidden=false;
      const first=onPhone()?5:10;
      if(best&&data.rows.length>first){
        const more=button(everyone?'Ver solo los '+first+' primeros':'Ver los '+format(data.rows.length),'cam-ql-more',()=>{everyone=!everyone;paint();});
        more.setAttribute('aria-expanded',String(everyone));more.setAttribute('aria-controls',list.id);actions.append(more);
      }
      const share=button(null,'cam-ql-share',async()=>{
        if(share.getAttribute('aria-busy')==='true')return;
        share.setAttribute('aria-busy','true');
        try{
          (await loadShare()).openStandings({
            sport,competition:sport==='nfl'?'':LEAGUES[league||''],competitionId:league||'',scope:period,month:String(data.month).slice(0,7),userId,opener:share,
            rows:data.rows.map(r=>({rank_position:r.position,user_id:r.user_id,username:r.username,points:r.points,hits:r.won,resolved:r.played,accuracy:r.accuracy}))
          });
        }catch{share.title='No se pudo abrir Compartir. Revisa la conexión y vuelve a intentarlo.';}
        finally{share.removeAttribute('aria-busy');}
      });
      share.innerHTML=SHARE_ICON;share.append(el('span','Compartir'));
      share.setAttribute('aria-label','Compartir la clasificación como imagen');
      actions.append(share);
    }
    function paintMe(data){
      const mine=data.rows.find(r=>r.mine);
      me.replaceChildren();me.hidden=[...list.children].some(li=>li.dataset.mine);
      if(me.hidden)return;
      if(mine){const own=el('ol',null,'cam-cl-list');own.append(row(mine));me.append(own);return;}
      const copy=el('span',null,'cam-cl-me-copy');
      copy.append(el('strong',data.signed?'Tú':'¿Y tú?'),el('small',data.signed?'Entras cuando termine tu primer partido':'Elige quién gana y entra en la tabla'));
      me.append(copy,window.CamTablaLiga.go('Jugar',()=>{
        // En el teléfono, al templo de «¿Quién gana?», donde empieza la quiniela.
        const phone=onPhone(),games=document.getElementById((sport==='nfl'?'camNfl':'camFootball')+(phone?'Semana':'MatchPanel'));
        games?.scrollIntoView({block:phone?'start':'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
      }));
    }

    /* ---------- El Olimpo: los tres primeros, su acierto improbable y los últimos ---------- */
    function paintOlimpo(data){
      const kit=window.CamTablaLiga,gods=data.rows.filter(r=>r.position<=3&&r.won>0);
      olimpo.hidden=gods.length<3;
      if(olimpo.hidden)return;
      const where=sport==='nfl'?'la quiniela NFL':{ligamx:'la Liga MX',champions:'la Champions',laliga:'LaLiga',premier:'la Premier'}[league]||'las cuatro ligas';
      $('olimpo-sub').textContent='Los tres mejores de '+where+(period==='month'?' en '+month(data):'');
      const label=(record,cls)=>{
        const b=button('','cam-ol-label '+cls,()=>window.openAePublicProfile?.(record.user_id));
        b.append(kit.name(record.username,'cam-cl-name'),el('span',format(record.points)+' pts','cam-ol-pts'));
        b.setAttribute('aria-label',record.position+'.º '+(record.username||'Aficionado')+', '+format(record.points)+' puntos. Ver perfil');
        return b;
      };
      const columns=gods.map((record,i)=>{
        const b=button('','cam-ol-god is-'+(i+1),()=>{god=i;paintGod(gods);});
        const head=el('span',null,'cam-ol-head');
        if(i===0)head.append(kit.laurel());
        head.append(kit.crest(record,'cam-ol-crest'));
        const column=el('span',null,'cam-ol-column');
        column.append(el('span',['I','II','III'][i],'cam-ol-roman'));
        if(price(record.best))column.append(el('span',price(record.best),'cam-ol-odds'));
        b.append(head,el('span',null,'cam-ol-capital'),column);
        for(const child of b.children)child.setAttribute('aria-hidden','true');
        b.setAttribute('aria-label','Aciertos de '+(record.username||'Aficionado')+', '+record.position+'.º');
        return b;
      });
      $('stage').replaceChildren(label(gods[0],'is-1'),...columns,el('span',null,'cam-ol-base'),label(gods[1],'is-2'),label(gods[2],'is-3'));
      paintGod(gods);
    }
    function paintGod(gods){
      const kit=window.CamTablaLiga,record=gods[god]||gods[0],panel=$('god');
      root.querySelectorAll('.cam-ol-god').forEach((b,i)=>b.setAttribute('aria-pressed',String(gods[i]===record)));
      root.querySelectorAll('.cam-ol-label').forEach(n=>n.classList.toggle('is-on',n.classList.contains('is-'+record.position)));
      const group=(title,lines)=>{
        const ol=el('ol');ol.setAttribute('aria-label',title);
        for(const line of lines){const li=el('li');li.append(line);ol.append(li);}
        return [el('p',title,'cam-ql-sub'),ol];
      };
      const title=el('h4');title.append('Los aciertos de ',kit.name(record.username,'cam-cl-name is-inline'));
      panel.replaceChildren(title);
      if(record.best)panel.append(...group('El más improbable'+chance(record.best,'le daban '),[pickLine(record.best)]));
      if(record.recent?.length)panel.append(...group('Los últimos',record.recent.map(line=>pickLine(line))));
      panel.hidden=!record.best&&!record.recent?.length;
    }

    function setPeriod(next){if(period===next)return;period=next;god=0;everyone=false;void load();}
    async function load(force=false){
      const now=key(),hit=tables.get(now),turn=++ticket;
      paintControls();
      if(hit)paint();
      if(!force&&hit?.data&&Date.now()-hit.at<FRESH)return;
      const finish=hit?null:window.camPageLoader?.begin?.();
      list.setAttribute('aria-busy','true');
      try{
        const result=await client().rpc('cam_quiniela_table',{p_sport:sport,p_period:period,p_competition:league||null});
        const data=result.data&&Array.isArray(result.data.rows)?result.data:null;
        // Un corte al refrescar no borra una tabla que ya se estaba leyendo.
        if(data||!hit?.data)tables.set(now,data?{at:Date.now(),data}:{at:0,error:true});
      }catch{if(!hit?.data)tables.set(now,{at:0,error:true});}
      finally{finish?.();}
      if(turn!==ticket)return;
      list.removeAttribute('aria-busy');paint();
    }
    root.addEventListener('click',event=>{
      const b=event.target.closest('[data-ql-view],[data-ql-period],[data-ql-league]');if(!b)return;
      if(b.dataset.qlView){view=b.dataset.qlView;paint();}
      else if(b.dataset.qlPeriod)setPeriod(b.dataset.qlPeriod);
      else if((league||'')!==b.dataset.qlLeague){league=b.dataset.qlLeague||null;god=0;everyone=false;void load();}
    });
    // Al girar o ensanchar la pantalla cambian las filas y el título.
    document.addEventListener('cam:sport-layout',()=>{everyone=false;paintControls();if(tables.get(key()))paint();});
    return {refresh(options={}){
      if((options.userId||null)!==userId){userId=options.userId||null;tables.clear();}
      // La tabla sigue a la liga que se está jugando; quien toca otra aquí, se queda en ella.
      if(options.competition&&options.competition!==followed){followed=league=options.competition;god=0;everyone=false;}
      return load(Boolean(options.force));
    }};
  }

  const boards=new Map();
  function refresh(sport,options){
    const root=document.getElementById(sport==='nfl'?'camNflLiga':'camFootballLiga');
    if(!root||!window.CamTablaLiga)return Promise.resolve();
    if(!boards.has(sport))boards.set(sport,create(root));
    // Encima va la Temporada, la misma en los dos deportes. Si no llega, la tabla sale igual.
    loadSeason().then(season=>season.refresh(sport,options)).catch(()=>{});
    return boards.get(sport).refresh(options);
  }
  window.CamQuinielaStandings=Object.freeze({refresh});
})();
