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
   juntos bajo su título. Estilos en cam-avisos.css. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let userId = null;
  let alerts = [];
  let loadToken = 0;
  let realtime = null;
  let authCheck = 0;
  let unreadTotal = 0;
  // Avisos que estaban sin leer al abrir el panel: siguen resaltados hasta cerrarlo.
  const fresh = new Set();
  // Lo que escribió cada persona: id de la respuesta → texto (null si ya no está).
  const texts = new Map();
  const expanded = new Set();
  let painted = '';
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
    unreadTotal = 0;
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
  const KIND = { article:'Noticia', take:'Take', pick:'Pick' };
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
    action.setAttribute('aria-label','@' + (item.actor_name || 'Usuario') + ' respondió en «' + titleOf(item) + '»' +
      (text ? ': ' + excerpt(text) : '') + '. ' + ago(item.created_at) + (isNew(item) ? '. Nueva' : ''));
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
      REACTIONS.has(item.event_key) ? 0 : texts.get(item.source_id) === undefined ? 1 : 2]),[...expanded]]);
    if (signature === painted && panel.childElementCount) return;
    painted = signature;
    const tops = new Map([...panel.querySelectorAll('.cam-av-scroll')].map(node=>[node.dataset.side,node.scrollTop]));
    panel.replaceChildren(
      column('replies','Respuestas','reply',replies.map(replyGroup),'Cuando alguien te conteste, lo lees aquí.'),
      column('reactions','Reacciones','like',reactions.map(reactionRow),'Aquí verás a quién le gusta lo que publicas.')
    );
    dialog().toggleAttribute('data-empty',!alerts.length);
    for (const node of panel.querySelectorAll('.cam-av-scroll')) node.scrollTop = tops.get(node.dataset.side) || 0;
  }
  // Trae el texto de las respuestas que faltan. Si algo falla, el aviso sale sin él.
  async function loadTexts() {
    const uid = userId;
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
  function paint(unread) {
    // Display absolutely nothing around the bell if there are no unread alerts.
    const total = Math.max(0, Number(unread) || 0);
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

  async function refresh() {
    if (!userId || typeof db === 'undefined' || !db) return;
    const uid = userId;
    const seq = ++loadToken;
    try {
      const availableAt = new Date().toISOString();
      const [recent,count] = await Promise.all([
        db.from('ae_notifications').select('id,recipient_id,event_key,target_kind,target_id,source_id,actor_name,context_title,vote_value,created_at,read_at')
          .eq('recipient_id',uid).neq('event_key','welcome').lte('created_at',availableAt).order('created_at',{ascending:false}).limit(dialog()?.open ? LIMIT_OPEN : LIMIT),
        db.from('ae_notifications').select('id',{count:'exact',head:true})
          .eq('recipient_id',uid).neq('event_key','welcome').is('read_at',null).lte('created_at',availableAt)
      ]);
      if (seq !== loadToken || userId !== uid) return;
      if (recent.error || count.error) throw recent.error || count.error;
      alerts = recent.data || [];
      $('aeNotificationsStatus').textContent = '';
      paint(Number(count.count)||0);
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

  async function openTarget(item) {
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
      const result = await db.from('ae_free_takes')
        .select('id,user_id,sport,title,body,hidden').eq('id',item.target_id).maybeSingle();
      if (result.error || !result.data || result.data.hidden) {
        $('aeNotificationsStatus').textContent = 'Este Take ya no está disponible.';
        return;
      }
      const take = result.data;
      if (typeof filterByCategory === 'function') filterByCategory(take.sport === 'nfl' ? 'NFL' : 'Fútbol');
      window.aeTakeReplies?.open({
        id:take.id,author_id:take.user_id,author:'Aficionado',title:take.title,
        body:take.body,sport:take.sport
      });
    }
  }
  async function openItem(item) {
    try {
      if (!item.read_at) await markRead(item.id);
      const panel = dialog();
      if (panel?.open) panel.close();
      // El panel se abre desde el perfil: se cierra para ver la publicación.
      if ($('aeProfileDialog')?.open) window.closeAeProfile?.();
      await refresh();
      await openTarget(item);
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
  }
  async function openPanel() {
    const panel = dialog();
    if (!panel || !userId) return;
    if (panel.open) { panel.close(); return; }
    fresh.clear();
    for (const item of alerts) if (!item.read_at) fresh.add(item.id);
    painted = '';
    expanded.clear();
    panel.showModal();
    // El foco va al título: sin aro en la × al abrir.
    $('aeNotificationsTitle')?.focus({preventScroll:true});
    $('aeNotificationsButton').setAttribute('aria-expanded','true');
    paint(unreadTotal);
    await refresh();
    for (const item of alerts) if (!item.read_at) fresh.add(item.id);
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
      paint(unreadTotal);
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
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
