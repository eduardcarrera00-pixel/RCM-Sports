/* CAM SPORTS · Private in-app alerts for community activity.
   9 nov 2026: los avisos ya no tienen botón en la cabecera. El número sin leer
   es un globito sobre el icono de Perfil (cabecera del teléfono y navegación
   del ordenador) y la campana vive en la cabecera del perfil propio,
   justo debajo del botón de cerrar. El panel es una hoja desde abajo en el
   teléfono y un panel lateral en el ordenador; al abrirlo se marcan como
   leídos (los nuevos siguen resaltados mientras está abierto). Tocar el
   globito abre el perfil directamente con el panel.
   23 dic 2026: dos columnas, también en el teléfono, cada una con su propio
   desplazamiento: Respuestas a la izquierda, con lo que escribió cada persona,
   y Reacciones a la derecha, sumadas. Los avisos de una misma publicación van
   juntos bajo su título. Estilos en cam-avisos.css.
   Mismo día, encima de las dos columnas: «Tus aciertos», un boleto ganador por
   cada jornada de quiniela con aciertos, Take que se cumplió y Pick ganado
   (cam_my_hits). Suman al globito hasta que se abren. Sin aciertos no sale nada. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let userId = null;
  let alerts = [];
  let loadToken = 0;
  let realtime = null;
  let authCheck = 0;
  let unreadTotal = 0;
  let loaded = false;
  // Avisos que estaban sin leer al abrir el panel: siguen resaltados hasta cerrarlo.
  const fresh = new Set();
  // Lo que escribió cada persona: id de la respuesta → texto (null si ya no está).
  const texts = new Map();
  const expanded = new Set();
  let painted = '';
  // Aciertos: se leen al entrar, al abrir el panel y como mucho cada cinco minutos.
  let hits = [];
  let hitsAt = 0;
  let hitsSeen = 0;
  let alertsUnread = 0;
  const freshHits = new Set();
  const HITS_EVERY = 5 * 6e4;
  const REACTIONS = new Set(['take_vote','pick_vote','comment_vote','article_like']);
  // En segundo plano bastan los últimos; con el panel abierto se piden más para
  // que la suma de cada publicación salga entera.
  const LIMIT = 70, LIMIT_OPEN = 160;
  const short = total => total > 9 ? '9+' : String(total);
  const profileButton = () => $('camNavProfile');
  function profileBadge() {
    const button = profileButton();
    if (!button) return null;
    let badge = button.querySelector('.cam-profile-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'cam-profile-badge';
      badge.hidden = true;
      badge.setAttribute('aria-hidden', 'true');
      (button.querySelector('.ae-nav-icon') || button).append(badge);
    }
    return badge;
  }
  // Globito sobre Perfil: nada con 0, «9+» con más de 9.
  function paintProfileBadge() {
    const total = userId ? unreadTotal : 0;
    const badge = profileBadge();
    if (badge) {
      badge.hidden = total === 0;
      badge.textContent = total === 0 ? '' : short(total);
    }
    const button = profileButton();
    if (button) {
      if (total) button.dataset.unread = String(total);
      else delete button.dataset.unread;
    }
    window.camMobileDock?.update?.();
  }
  const create = (tag, value, className) => {
    const element = document.createElement(tag);
    if (value != null) element.textContent = String(value);
    if (className) element.className = className;
    return element;
  };
  const dialog = () => $('aeNotificationsDialog');

  function reset() {
    alerts = [];
    hits = [];
    hitsAt = 0;
    hitsSeen = 0;
    alertsUnread = 0;
    loaded = false;
    unreadTotal = 0;
    freshHits.clear();
    fresh.clear();
    texts.clear();
    expanded.clear();
    painted = '';
    paintProfileBadge();
    $('aeNotificationsButton').hidden = true;
    $('aeNotificationsBadge').hidden = true;
    $('aeNotificationsBadge').textContent = '';
    $('aeNotificationsButton').setAttribute('aria-expanded', 'false');
    $('aeNotificationsButton').setAttribute('aria-label', 'Notificaciones');
    if (dialog()?.open) dialog().close();
    $('aeNotificationsList').replaceChildren();
  }

  // «hace 5 min», «hace 3 h», «ayer», «hace 3 días» y, desde la semana, la fecha.
  function ago(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const minutes = Math.floor((Date.now() - date.getTime()) / 6e4);
    if (minutes < 1) return 'ahora';
    if (minutes < 60) return 'hace ' + minutes + ' min';
    if (minutes < 24 * 60) return 'hace ' + Math.floor(minutes / 60) + ' h';
    const midnight = value => { const day = new Date(value); day.setHours(0,0,0,0); return day.getTime(); };
    const days = Math.round((midnight(Date.now()) - midnight(date)) / 864e5);
    if (days <= 1) return 'ayer';
    if (days < 7) return 'hace ' + days + ' días';
    return new Intl.DateTimeFormat('es',{day:'numeric',month:'short'}).format(date);
  }
  function timeTag(iso) {
    const time = create('time',ago(iso),'cam-av-time');
    time.dateTime = iso;
    return time;
  }
  // Un usuario largo parte después de «_», no en mitad de una palabra.
  function person(name, className) {
    const element = create('span',null,className);
    (('@' + (name || 'Usuario')).match(/[^_]*_+|[^_]+$/g) || []).forEach((part,index) => {
      if (index) element.append(document.createElement('wbr'));
      element.append(part);
    });
    return element;
  }
  const ICONS = {
    reply:'<path d="M20 11.4c0 4-3.6 7.2-8 7.2-1 0-2-.2-2.9-.5L4.5 20l1.3-3.6A6.8 6.8 0 0 1 4 11.4c0-4 3.6-7.2 8-7.2s8 3.2 8 7.2Z"/>',
    like:'<path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/>',
    vote:'<path d="M7.5 11v9H4.3v-9h3.2Zm0 0 4-7.5a2.5 2.5 0 0 1 2.1 3.1L12.9 10h5a1.9 1.9 0 0 1 1.9 2.3l-1.3 6.1a2 2 0 0 1-2 1.6h-9"/>'
  };
  function icon(kind, className) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    svg.setAttribute('class','cam-av-icon' + (className ? ' ' + className : ''));
    svg.innerHTML = ICONS[kind];
    return svg;
  }
  const KIND = { article:'Noticia', take:'Take', pick:'Pick', group_take:'Take de grupo' };
  const titleOf = item => (item.context_title || '').trim() || 'Publicación de CAM Sports';
  const isNew = item => !item.read_at || fresh.has(item.id);
  // Junta los avisos por publicación, en el orden del más reciente de cada una.
  function groupBy(items, keyOf) {
    const groups = new Map();
    for (const item of items) {
      const key = keyOf(item);
      if (!groups.has(key)) groups.set(key,{ key, first:item, items:[] });
      groups.get(key).items.push(item);
    }
    return [...groups.values()];
  }
  function excerpt(value) {
    const clean = String(value || '').replace(/\s+/g,' ').trim();
    if (clean.length <= 120) return clean;
    const cut = clean.slice(0,112);
    return cut.slice(0,Math.max(cut.lastIndexOf(' '),80)).replace(/[\s,;:.¿¡(]+$/,'') + '…';
  }

  function replyRow(item) {
    const text = texts.get(item.source_id);
    const row = create('li',null,'cam-av-row');
    const action = create('button',null,'cam-av-entry cam-av-reply' + (isNew(item) ? ' is-unread' : ''));
    action.type = 'button';
    action.append(person(item.actor_name,'cam-av-name'));
    if (text === undefined) action.append(create('span',null,'cam-av-wait'));
    else action.append(create('span',text ? excerpt(text) : 'Te respondió.','cam-av-text'));
    action.append(timeTag(item.created_at));
    action.setAttribute('aria-label','@' + (item.actor_name || 'Usuario') + (item.event_key === 'group_take' ? ' publicó en tu grupo «' : ' respondió en «') + titleOf(item) + '»' +
      (text && item.event_key !== 'group_take' ? ': ' + excerpt(text) : '') + '. ' + ago(item.created_at) + (isNew(item) ? '. Nueva' : ''));
    action.addEventListener('click',()=>void openItem(item));
    row.append(action);
    return row;
  }
  function replyGroup(group) {
    const block = create('li',null,'cam-av-group');
    const head = create('div',null,'cam-av-head');
    head.append(create('span',KIND[group.first.target_kind] || 'Publicación','cam-av-kind'),create('h4',titleOf(group.first),'cam-av-title'));
    const list = create('ul',null,'cam-av-items');
    // Tres a la vista; con cuatro salen todas, para no pedir un toque por una sola.
    const all = expanded.has(group.key) || group.items.length <= 4;
    for (const item of all ? group.items : group.items.slice(0,3)) list.append(replyRow(item));
    block.append(head,list);
    if (!all) {
      const more = create('button','Ver ' + (group.items.length - 3) + ' más ›','cam-av-more');
      more.type = 'button';
      more.addEventListener('click',()=>{
        expanded.add(group.key);
        renderPanel();
        [...$('aeNotificationsList').querySelectorAll('[data-group]')].find(node=>node.dataset.group === group.key)
          ?.querySelectorAll('.cam-av-entry')[3]?.focus({preventScroll:true});
      });
      block.append(more);
    }
    block.dataset.group = group.key;
    return block;
  }
  function reactionRow(group) {
    const { first, items } = group;
    const total = items.length;
    const against = first.vote_value === -1;
    const like = first.event_key === 'article_like';
    const what = like ? 'me gusta' : first.event_key === 'take_vote' ? (against ? 'burrada' : 'firma') + (total === 1 ? '' : 's') : against ? 'en contra' : 'a favor';
    const unread = items.some(isNew);
    const row = create('li',null,'cam-av-row');
    const action = create('button',null,'cam-av-entry cam-av-reaction' + (unread ? ' is-unread' : '') + (against ? ' is-against' : ''));
    action.type = 'button';
    const count = create('span',null,'cam-av-count');
    count.append(icon(like ? 'like' : 'vote',against ? 'is-down' : ''),create('b',total),create('span',what,'cam-av-what'));
    const names = create('span',null,'cam-av-people');
    const shown = items.slice(0,total === 3 ? 3 : 2);
    shown.forEach((item,index) => {
      if (index) names.append(index === total - 1 ? ' y ' : ', ');
      names.append(person(item.actor_name,'cam-av-person'));
    });
    if (total > shown.length) names.append(' y ' + (total - shown.length) + ' más');
    const title = titleOf(first);
    action.append(count,create('span',(first.event_key === 'comment_vote' ? 'Tu comentario en ' : '') + title,'cam-av-on'),names,timeTag(first.created_at));
    action.setAttribute('aria-label',total + ' ' + what + (first.event_key === 'comment_vote' ? ' en tu comentario de «' : ' en «') + title + '»: ' +
      names.textContent + '. ' + ago(first.created_at) + (unread ? '. Nueva' : ''));
    action.addEventListener('click',()=>void openItem(first));
    row.append(action);
    return row;
  }
  // ---------- «Tus aciertos»: un boleto por acierto ----------
  const LEAGUES = { laliga:'LaLiga', premier:'Premier', ligamx:'Liga MX', champions:'Champions' };
  const NFL_ROUNDS = { 19:'Wild Card', 20:'Ronda divisional', 21:'Finales de conferencia', 22:'Super Bowl' };
  const LAUREL = 'M34.4 69.5Q27.4 65.9 22.2 72.3Q29.7 75.8 34.4 69.5ZM34.4 69.5Q34.3 62.9 27.6 61.5Q27.9 68.5 34.4 69.5ZM23.7 63.5Q19 57.8 12.1 61.5Q17.4 67.2 23.7 63.5ZM23.7 63.5Q26.1 57.8 20.7 54.1Q18.5 60.2 23.7 63.5ZM16.2 53.8Q14.1 47.1 6.9 47.8Q9.3 54.7 16.2 53.8ZM16.2 53.8Q20.3 49.7 17 44.7Q12.9 49.1 16.2 53.8ZM13.1 41.9Q13.7 35.4 7.1 33.4Q6.8 40.2 13.1 41.9ZM13.1 41.9Q17.9 39.9 16.9 34.5Q11.9 36.8 13.1 41.9ZM14.7 29.8Q17.6 24.4 12.7 20.3Q9.9 26.1 14.7 29.8ZM14.7 29.8Q19.6 29.8 20.7 24.9Q15.6 25 14.7 29.8ZM21 19.3Q25.4 15.7 22.7 10.4Q18.2 14.3 21 19.3ZM21 19.3Q25 21 27.7 17.2Q23.4 15.6 21 19.3ZM21.7 18.5Q26.9 18 28 12Q22 13.2 21.7 18.5Z';
  const number = value => Number(value || 0).toLocaleString('es',{maximumFractionDigits:2});
  const points = value => '+' + number(value) + (Number(value) === 1 ? ' punto' : ' puntos');
  function laurel() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 88 80');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    svg.setAttribute('class','cam-av-laurel');
    svg.innerHTML = '<path d="' + LAUREL + '"/><path transform="matrix(-1 0 0 1 88 0)" d="' + LAUREL + '"/>';
    return svg;
  }
  // «21–29 dic»; con meses distintos, «29 nov–2 dic».
  function span(first, last) {
    const parts = value => {
      const list = new Intl.DateTimeFormat('es',{timeZone:'America/Toronto',day:'numeric',month:'short'}).formatToParts(new Date(value));
      const get = type => list.find(part=>part.type === type)?.value || '';
      return { day:get('day'), month:get('month').replace('.','') };
    };
    const a = parts(first), b = parts(last);
    if (a.day === b.day && a.month === b.month) return a.day + ' ' + a.month;
    return a.day + (a.month === b.month ? '' : ' ' + a.month) + '–' + b.day + ' ' + b.month;
  }
  // Qué dice cada boleto: la cifra dentro del laurel, de qué es, el título y el detalle.
  function hitText(hit) {
    if (hit.kind === 'quiniela') {
      const nfl = hit.sport === 'nfl';
      const left = Number(hit.total) - Number(hit.resolved);
      const all = !left && Number(hit.hits) === Number(hit.total) && Number(hit.total) > 2;
      const round = nfl ? NFL_ROUNDS[hit.round] || 'Jornada ' + hit.round : 'Jornada del ' + span(hit.first,hit.last);
      return { big:String(hit.hits), small:'de ' + hit.resolved, kind:'Quiniela ' + (nfl ? 'NFL' : LEAGUES[hit.competition] || 'Fútbol'),
        title:round + (all ? ', perfecta' : ''),
        note:points(hit.points) + (left > 0 ? left === 1 ? ' · falta 1 partido' : ' · faltan ' + left + ' partidos' : ''),
        said:hit.hits + (Number(hit.hits) === 1 ? ' acierto' : ' aciertos') + ' de ' + hit.resolved };
    }
    if (hit.kind === 'take') {
      const votes = Number(hit.votes), believers = Number(hit.believers);
      let title = String(hit.title || '');
      try { title = window.camTakesVitrina?.shortTitle?.({title}) || title; } catch (_) {}
      return { big:'✓', kind:'Tu Take se cumplió', title,
        note:votes > 2 ? (believers * 2 < votes ? 'Solo ' : '') + believers + ' de ' + votes + ' lo vieron venir' : hit.score || '', said:'Se cumplió' };
    }
    const odds = Number(hit.odds);
    return { big:odds ? (odds > 0 ? '+' : '−') + Math.abs(odds) : '✓', kind:'Pick ganado', title:String(hit.title || ''), note:points(hit.points), said:'Ganado' };
  }
  function hitTicket(hit) {
    const words = hitText(hit);
    const unread = hit.fresh || freshHits.has(hit.key);
    const row = create('li',null,'cam-av-win');
    const action = create('button',null,'cam-av-ticket' + (unread ? ' is-unread' : ''));
    action.type = 'button';
    action.dataset.kind = hit.kind;
    const stub = create('span',null,'cam-av-stub');
    const figure = create('b',words.big,'cam-av-figure' + (words.big.length > 3 ? ' is-long' : ''));
    stub.append(laurel(),figure);
    if (words.small) stub.append(create('span',words.small,'cam-av-of'));
    const text = create('span',null,'cam-av-won');
    text.append(create('span',words.kind,'cam-av-won-kind'),create('span',words.title,'cam-av-won-title'));
    if (words.note) text.append(create('span',words.note,'cam-av-won-note'));
    text.append(timeTag(hit.at));
    action.append(stub,text);
    action.setAttribute('aria-label',words.kind + ': ' + words.title + '. ' + (hit.kind === 'quiniela' ? words.said + '. ' : '') +
      (words.note ? words.note + '. ' : '') + ago(hit.at) + (unread ? '. Nuevo' : ''));
    action.addEventListener('click',()=>void openHit(hit));
    row.append(action);
    return row;
  }
  function winsBlock() {
    const section = create('section',null,'cam-av-wins');
    section.setAttribute('aria-labelledby','camAvisos-wins');
    const name = create('h3','Tus aciertos');
    name.id = 'camAvisos-wins';
    const list = create('ul',null,'cam-av-tickets');
    list.append(...hits.map(hitTicket));
    list.classList.toggle('is-single',hits.length === 1);
    section.append(name,list);
    return section;
  }
  function column(side, title, iconKind, nodes, empty) {
    const section = create('section',null,'cam-av-col is-' + side);
    section.setAttribute('aria-labelledby','camAvisos-' + side);
    const band = create('header',null,'cam-av-band');
    const name = create('h3',title);
    name.id = 'camAvisos-' + side;
    band.append(icon(iconKind),name);
    const scroll = create('div',null,'cam-av-scroll');
    scroll.dataset.side = side;
    scroll.tabIndex = 0;
    scroll.setAttribute('role','region');
    scroll.setAttribute('aria-labelledby','camAvisos-' + side);
    if (nodes.length) {
      const list = create('ul',null,'cam-av-list');
      list.append(...nodes);
      scroll.append(list);
    } else {
      const blank = create('p',empty,'cam-av-empty');
      scroll.append(blank);
    }
    section.append(band,scroll);
    return section;
  }
  function renderPanel() {
    const panel = $('aeNotificationsList');
    if (!panel || !dialog()?.open) return;
    const replies = groupBy(alerts.filter(item=>!REACTIONS.has(item.event_key)),item=>item.target_kind + '|' + item.target_id);
    let reactions = groupBy(alerts.filter(item=>REACTIONS.has(item.event_key)),
      item=>item.event_key + '|' + (item.source_id || item.target_id) + '|' + (item.vote_value === -1 ? '-' : '+'));
    // Si la lista llegó cortada, la publicación más vieja podría sumar de menos: no sale.
    if (alerts.length >= LIMIT_OPEN && reactions.length > 1) reactions = reactions.slice(0,-1);
    // Se repinta solo si algo cambió: ni parpadeos ni saltos cada 30 segundos.
    const signature = JSON.stringify([alerts.map(item=>[item.id,isNew(item),item.vote_value,item.actor_name,ago(item.created_at),
      REACTIONS.has(item.event_key) ? 0 : texts.get(item.source_id) === undefined ? 1 : 2]),[...expanded],
      hits.map(hit=>[hit.key,hit.hits,hit.resolved,hit.total,hit.points,hit.votes,hit.believers,hit.fresh || freshHits.has(hit.key),ago(hit.at)])]);
    if (signature === painted && panel.childElementCount) return;
    painted = signature;
    const tops = new Map([...panel.querySelectorAll('.cam-av-scroll')].map(node=>[node.dataset.side,node.scrollTop]));
    const along = panel.querySelector('.cam-av-tickets')?.scrollLeft || 0;
    panel.replaceChildren(
      ...(hits.length ? [winsBlock()] : []),
      column('replies','Respuestas','reply',replies.map(replyGroup),'Cuando alguien te conteste, lo lees aquí.'),
      column('reactions','Reacciones','like',reactions.map(reactionRow),'Aquí verás a quién le gusta lo que publicas.')
    );
    dialog().toggleAttribute('data-empty',!alerts.length && !hits.length);
    dialog().toggleAttribute('data-wins',hits.length > 0);
    if (along) panel.querySelector('.cam-av-tickets')?.scrollTo({left:along,behavior:'instant'});
    for (const node of panel.querySelectorAll('.cam-av-scroll')) node.scrollTop = tops.get(node.dataset.side) || 0;
  }
  // Trae el texto de las respuestas que faltan. Si algo falla, el aviso sale sin él.
  async function loadTexts() {
    const uid = userId;
    // Un Take nuevo en tu grupo no es una respuesta: su texto ya es el título.
    for (const item of alerts) if (item.event_key === 'group_take') texts.set(item.source_id,'Publicó este Take en tu grupo.');
    const missing = alerts.filter(item=>!REACTIONS.has(item.event_key) && !texts.has(item.source_id));
    if (!missing.length || !uid) return;
    const idsOf = key => [...new Set(missing.filter(item=>item.event_key === key).map(item=>item.source_id).filter(Boolean))];
    const read = async (table, ids) => {
      if (!ids.length) return [];
      const result = await db.from(table).select('id,body').in('id',ids);
      if (result.error) throw result.error;
      return result.data || [];
    };
    const takes = [...new Set(missing.filter(item=>item.event_key === 'take_reply').map(item=>item.target_id))].slice(0,12);
    const found = await Promise.allSettled([
      read('comments',idsOf('article_reply')),
      read('ae_pick_comments',idsOf('pick_reply')),
      read('cam_party_take_replies',idsOf('group_reply')),
      ...takes.map(async id=>{
        const result = await db.rpc('ae_take_comment_thread',{p_take_id:id});
        if (result.error) throw result.error;
        return result.data || [];
      })
    ]);
    if (userId !== uid) return;
    for (const result of found) if (result.status === 'fulfilled') for (const row of result.value) texts.set(row.id,row.body || null);
    for (const item of missing) if (!texts.has(item.source_id)) texts.set(item.source_id,null);
    renderPanel();
  }
  function paint() {
    // Display absolutely nothing around the bell if there are no unread alerts.
    const total = Math.max(0,alertsUnread) + hits.filter(hit=>hit.fresh).length;
    unreadTotal = total;
    paintProfileBadge();
    const badge = $('aeNotificationsBadge');
    badge.hidden = total === 0;
    badge.textContent = total === 0 ? '' : short(total);
    $('aeNotificationsButton').setAttribute('aria-label',
      total === 0 ? 'Notificaciones, ninguna sin leer'
        : total === 1 ? 'Notificaciones, 1 sin leer'
          : 'Notificaciones, ' + total + ' sin leer');
    if (!dialog()?.open) return;
    renderPanel();
    const all = $('aeNotificationsReadAll');
    all.disabled = total === 0;
    all.hidden = total === 0;
  }

  // Los aciertos van aparte: si no llegan, el resto de avisos sale igual.
  async function loadHits(force) {
    if (!userId || !force && Date.now() - hitsAt < HITS_EVERY) return;
    const uid = userId;
    hitsAt = Date.now();
    try {
      const result = await db.rpc('cam_my_hits');
      if (result.error || userId !== uid) return;
      hits = (Array.isArray(result.data) ? result.data : []).filter(hit=>hit && hit.key && hit.at);
      // Una lectura que salió antes de marcarlos no los devuelve a nuevos.
      for (const hit of hits) if (Date.parse(hit.at) <= hitsSeen) hit.fresh = false;
    } catch (_) {}
  }
  async function refresh(force) {
    if (!userId || typeof db === 'undefined' || !db) return;
    const uid = userId;
    const seq = ++loadToken;
    try {
      const availableAt = new Date().toISOString();
      const [recent,count] = await Promise.all([
        db.from('ae_notifications').select('id,recipient_id,event_key,target_kind,target_id,source_id,actor_name,context_title,vote_value,created_at,read_at')
          .eq('recipient_id',uid).neq('event_key','welcome').lte('created_at',availableAt).order('created_at',{ascending:false}).limit(dialog()?.open ? LIMIT_OPEN : LIMIT),
        db.from('ae_notifications').select('id',{count:'exact',head:true})
          .eq('recipient_id',uid).neq('event_key','welcome').is('read_at',null).lte('created_at',availableAt),
        loadHits(force === true)
      ]);
      if (seq !== loadToken || userId !== uid) return;
      if (recent.error || count.error) throw recent.error || count.error;
      const known = new Set(alerts.map(item=>item.id)), first = !loaded;
      alerts = recent.data || [];
      loaded = true;
      // Lo nuevo de un Take de grupo pone al día su conversación si está abierta (cam-grupo-takes.js).
      const moved = first ? [] : alerts.filter(item=>item.target_kind === 'group_take' && !known.has(item.id));
      if (moved.length) document.dispatchEvent(new CustomEvent('cam:grupo-avisos',{detail:{takes:[...new Set(moved.map(item=>item.target_id))]}}));
      $('aeNotificationsStatus').textContent = '';
      alertsUnread = Number(count.count)||0;
      paint();
      if (dialog()?.open) void loadTexts();
    } catch (error) {
      if (seq !== loadToken || userId !== uid) return;
      $('aeNotificationsStatus').textContent = 'No se pudieron cargar las notificaciones. Inténtalo de nuevo.';
    }
  }

  async function markRead(id) {
    if (!userId) return;
    const result = await db.from('ae_notifications')
      .update({read_at:new Date().toISOString()})
      .eq('recipient_id',userId).eq('id',id).is('read_at',null);
    if (result.error) throw result.error;
  }

  // Quien ya lo leyó en su sitio no lo encuentra otra vez como nuevo.
  async function readTarget(kind, id) {
    if (!userId || !alerts.some(item=>item.target_kind === kind && item.target_id === id && !item.read_at)) return;
    const result = await db.from('ae_notifications')
      .update({read_at:new Date().toISOString()})
      .eq('recipient_id',userId).eq('target_kind',kind).eq('target_id',id).is('read_at',null);
    if (!result.error) await refresh();
  }

  async function openTarget(item) {
    if (item.target_kind === 'group_take') {
      await window.camGrupoTakes?.openTake(item.target_id);
      return;
    }
    if (item.target_kind === 'article') {
      const url = new URL(location.href);
      url.searchParams.set('article',item.target_id);
      // Replies and comment votes lead directly to the comment in the article.
      if ((item.event_key === 'article_reply' || item.event_key === 'comment_vote') && item.source_id) {
        url.searchParams.set('comment',item.source_id);
      } else {
        url.searchParams.delete('comment');
      }
      history.pushState({article:item.target_id},'',url);
      if (typeof openArticleFromShareLink === 'function') await openArticleFromShareLink();
      return;
    }
    if (item.target_kind === 'pick') {
      if (typeof filterByCategory === 'function') filterByCategory('Picks');
      if (typeof window.aeOpenPickDetail === 'function') {
        window.aeOpenPickDetail(item.target_id);
      } else {
        const url = new URL(location.href);
        url.searchParams.set('pick',item.target_id);
        location.href = url.toString();
      }
      return;
    }
    if (item.target_kind === 'take') {
      const take = await publicTake(item.target_id);
      if (!take) return 'Este Take ya no está disponible.';
      const section = take.sport === 'nfl' ? 'NFL' : take.sport === 'general' || take.sport === 'colegial' ? 'Takes' : 'Fútbol';
      if (typeof filterByCategory === 'function') filterByCategory(section);
      window.aeTakeReplies?.open(take);
    }
  }
  // La tabla de Takes no se lee desde la página (sus permisos están cerrados): el Take sale de la
  // lista pública y, si ya no está entre los últimos, de los del propio perfil.
  async function publicTake(id) {
    const wanted = rows => (rows || []).find(row => String(row.id) === String(id));
    const feed = await db.rpc('ae_public_take_feed',{p_sport:'all'});
    if (feed.error) throw feed.error;
    const recent = wanted(feed.data);
    if (recent || !userId) return recent || null;
    const own = await db.rpc('ae_public_take_profile',{p_author_id:userId});
    if (own.error) throw own.error;
    return wanted(own.data) || null;
  }
  // Quiniela: tus jornadas, en el perfil que ya está abierto debajo. Take y Pick: su publicación.
  async function openHit(hit) {
    if (hit.kind !== 'quiniela') return openItem({read_at:hit.at,target_kind:hit.kind,target_id:hit.target});
    dialog()?.close();
    if (typeof window.camOpenQuinielaHistory === 'function') await window.camOpenQuinielaHistory(hit.sport);
  }
  async function openItem(item) {
    try {
      if (!item.read_at) await markRead(item.id);
      const panel = dialog();
      if (panel?.open) panel.close();
      // El panel se abre desde el perfil: se cierra para ver la publicación.
      if ($('aeProfileDialog')?.open) window.closeAeProfile?.();
      await refresh();
      const problem = await openTarget(item);
      // El motivo se dice en el panel, que se acaba de cerrar: se vuelve a abrir.
      if (problem) {
        if (!dialog().open) dialog().showModal();
        $('aeNotificationsStatus').textContent = problem;
      }
    } catch (error) {
      $('aeNotificationsStatus').textContent = 'No pudimos abrir la notificación. Vuelve a intentarlo.';
      if (!dialog().open) dialog().showModal();
    }
  }

  async function watch(id) {
    if (realtime) {
      const old = realtime; realtime = null;
      try { await db.removeChannel(old); } catch (_) {}
    }
    if (!id || userId !== id) return;
    try {
      realtime = db.channel('ae-alerts-'+id)
        .on('postgres_changes',{
          event:'*',schema:'public',table:'ae_notifications',
          filter:'recipient_id=eq.'+id
        },()=>void refresh()).subscribe();
    } catch (_) { /* Polling remains available when Realtime is offline. */ }
  }
  async function syncAccount() {
    if (typeof db === 'undefined' || !db) return;
    const seq = ++authCheck;
    try {
      const {data} = await db.auth.getUser();
      if (seq !== authCheck) return;
      // Anonymous Supabase sessions are not registered AE SPORTS accounts.
      const id = data?.user && !data.user.is_anonymous ? data.user.id : null;
      if (id === userId) return;
      userId = id;
      loadToken++;
      reset();
      if (id) {
        $('aeNotificationsButton').hidden = false;
        void refresh();
      }
      void watch(id);
    } catch (_) {}
  }
  // Marca como leídos todos los avisos hasta ahora (los de bienvenida no se cuentan).
  async function markAllRead() {
    if (!userId) return;
    const readAt = new Date().toISOString();
    const response = await db.from('ae_notifications')
      .update({read_at:readAt})
      .eq('recipient_id',userId).neq('event_key','welcome').is('read_at',null).lte('created_at',readAt);
    if (response.error) throw response.error;
    const news = hits.filter(hit=>hit.fresh);
    if (!news.length) return;
    const until = news.reduce((last,hit)=>Date.parse(hit.at) > Date.parse(last) ? hit.at : last,news[0].at);
    const seen = await db.rpc('cam_mark_hits_seen',{p_until:until});
    if (seen.error) throw seen.error;
    hitsSeen = Date.parse(until);
    for (const hit of hits) if (Date.parse(hit.at) <= hitsSeen) hit.fresh = false;
  }
  async function openPanel() {
    const panel = dialog();
    if (!panel || !userId) return;
    if (panel.open) { panel.close(); return; }
    fresh.clear();
    freshHits.clear();
    const remember = () => {
      for (const item of alerts) if (!item.read_at) fresh.add(item.id);
      for (const hit of hits) if (hit.fresh) freshHits.add(hit.key);
    };
    remember();
    painted = '';
    expanded.clear();
    panel.showModal();
    // El foco va al título: sin aro en la × al abrir.
    $('aeNotificationsTitle')?.focus({preventScroll:true});
    $('aeNotificationsButton').setAttribute('aria-expanded','true');
    paint();
    await refresh(true);
    remember();
    if (!unreadTotal || !panel.open) return;
    try {
      await markAllRead();
      await refresh();
    } catch (_) {
      // «Marcar todas como leídas» queda visible para reintentar.
    }
  }
  // Tocar el globito de Perfil abre el perfil propio ya con el panel.
  function badgeHit(event) {
    const badge = profileBadge();
    if (!badge || badge.hidden || !event.clientX && !event.clientY) return false;
    // Margen hacia fuera del botón (arriba y a la derecha), casi nada hacia el
    // icono: tocar la silueta de Perfil sigue abriendo el perfil sin el panel.
    const r = badge.getBoundingClientRect();
    return event.clientX >= r.left - 2 && event.clientX <= r.right + 8 &&
      event.clientY >= r.top - 8 && event.clientY <= r.bottom + 2;
  }
  async function openFromProfileBadge() {
    if (typeof window.openAeProfile !== 'function') return;
    await window.openAeProfile();
    const own = $('aeProfileDialog')?.open && !$('camProfileEditOpen')?.hidden;
    if (own && !dialog()?.open) await openPanel();
  }
  function init() {
    $('aeNotificationsButton')?.addEventListener('click',()=>void openPanel());
    document.addEventListener('click',event=>{
      if (!userId || !unreadTotal || !event.target?.closest?.('#camNavProfile') || !badgeHit(event)) return;
      event.preventDefault();
      event.stopPropagation();
      void openFromProfileBadge();
    },true);
    $('aeNotificationsClose')?.addEventListener('click',()=>dialog()?.close());
    dialog()?.addEventListener('close',()=>{
      fresh.clear();
      freshHits.clear();
      paint();
      $('aeNotificationsButton').setAttribute('aria-expanded','false');
      const bell = $('aeNotificationsButton');
      if (bell?.getClientRects().length) bell.focus({preventScroll:true});
    });
    dialog()?.addEventListener('click',event=>{if (event.target === dialog()) dialog().close();});
    $('aeNotificationsReadAll')?.addEventListener('click',async()=>{
      if (!userId) return;
      const button=$('aeNotificationsReadAll');
      button.disabled=true;
      try {
        await markAllRead();
        await refresh();
      } catch (_) {
        $('aeNotificationsStatus').textContent = 'No pudimos marcar las notificaciones. Inténtalo de nuevo.';
      } finally { button.disabled=false; }
    });
    if (typeof db !== 'undefined' && db) {
      db.auth.onAuthStateChange(()=>setTimeout(()=>void syncAccount(),40));
      void syncAccount();
    }
    // Reconnects and old tabs still receive alerts if Realtime is interrupted.
    setInterval(()=>{if (!document.hidden) void syncAccount().then(()=>refresh());},30000);
    document.addEventListener('visibilitychange',()=>{if (!document.hidden)void syncAccount().then(()=>refresh());});
    window.addEventListener('focus',()=>{void syncAccount().then(()=>refresh());});
  }
  window.aeAlerts = Object.freeze({readTarget:(kind,id)=>void readTarget(kind,id).catch(()=>{})});
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
