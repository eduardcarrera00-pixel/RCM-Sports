/* CAM SPORTS · El Ágora. Inicio comparte los botones y los datos del resto del sitio. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('camHomeJornada');
  if (!root || root.querySelector('.cam-ag-intro')) return;
  const takes = root.querySelector('[data-row="takes"]');
  const games = root.querySelector('[data-row="jornada"]');
  if (!takes || !games) return;

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = 'cam-ag-' + cls;
    if (text) el.textContent = text;
    return el;
  }
  function button(cls, text, fn, path) {
    const b = node('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    if (path) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const icon = document.createElementNS(svg.namespaceURI, 'path');
      icon.setAttribute('d', path);
      svg.append(icon);
      b.prepend(svg);
    }
    return b;
  }
  const openTake = () => window.aeOpenTakeComposer?.();
  const intro = node('section', 'intro');
  const title = node('h2', 'title', 'Dilo antes');
  title.append(node('em', 'em', 'de que pase.'));
  title.id = 'camAgoraTitle';
  intro.setAttribute('aria-labelledby', title.id);
  const card = node('div', 'composer');
  const head = node('div', 'head');
  const crest = node('span', 'crest');
  const signature = button('identity', '', () => {
    if (typeof currentUser !== 'undefined' && currentUser) window.openAeProfile?.('rangos');
    else window.openUserAuthModal?.();
  });
  const user = node('strong', 'user');
  const rank = node('span', 'rank');
  signature.append(crest, user, rank);
  const hint = node('p', 'hint', 'Tu mejor rango en quinielas o picks aparece en cada take. El historial solo cuenta los takes evaluados. Los votos muestran el apoyo de la comunidad.');
  hint.id = 'camAgoraInfo';
  hint.hidden = true;
  const info = button('info', '', () => {
    hint.hidden = !hint.hidden;
    info.setAttribute('aria-expanded', String(!hint.hidden));
  }, 'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 11v5m0-9v.5');
  info.setAttribute('aria-label', 'Cómo se gana el rango y cómo cuentan los aciertos');
  info.setAttribute('aria-controls', hint.id);
  info.setAttribute('aria-expanded', 'false');
  head.append(signature, info);
  const prompt = button('question', '¿Qué crees que va a pasar?', openTake);
  const publish = button('publish', 'Publicar mi take', openTake,
    'M4 16 17 3a2.5 2.5 0 0 1 3.5 0l.5.5a2.5 2.5 0 0 1 0 3.5L8 20l-5 1 1-5ZM15 5l4 4m-8 12h10');
  for (const b of [prompt, publish]) b.setAttribute('aria-haspopup', 'dialog');
  card.append(head, hint, prompt, publish);
  intro.append(title, card);
  const compete = node('section', 'compete');
  const copy = node('div', 'copy');
  const badge = node('span', 'badge');
  if (window.CamLeagues) badge.append(window.CamLeagues.emblem(4));
  copy.append(badge, node('h3', 'lead', 'Tu rango se gana compitiendo'),
    node('p', 'note', 'Aparece junto a tu nombre en cada take.'));
  const actions = node('div', 'actions');
  const play = button('play', 'Jugar quiniela', () => {
    if (!games.hidden) {
      games.scrollIntoView({block:'center', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      games.querySelector('.cam-hj-more')?.focus({preventScroll:true});
    } else window.camGoQuiniela?.(games.dataset.nextSport || 'nfl');
  }, 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7l5 3.6-2 5.4H9l-2-5.4L12 7Zm0 0V2M7 10.6l-4-1.2M17 10.6l4-1.2M9 16l-2.5 4.2M15 16l2.5 4.2');
  actions.append(play, button('pick', 'Subir un pick', () => {
    if (window.aeOpenPickComposer) window.aeOpenPickComposer();
    else window.filterByCategory?.('Picks');
  }, 'M20 10a9 9 0 1 1-6-6M16 12a5 5 0 1 1-5-5m0 6L21 3m-5 5V4l3-3v4h4l-3 3Z'));
  compete.append(copy, actions);
  // Orden real de lectura y de teclado, sin copias del carrusel ni de los partidos.
  root.append(intro, takes, compete, games, root.querySelector('[data-row="news"]'));
  root.setAttribute('aria-labelledby', title.id);

  // El mismo récord y la misma tabla de Inicio. Sus controles mantienen los filtros y la sesión.
  const record = $('aeHomeTakeHistoric');
  const table = $('aeHomeTopTakes');
  if (record) root.append(record);
  if (table) {
    const label = node('h3', 'ranking-title', 'Clasificación de takes');
    table.prepend(label);
    root.append(table);
  }
  const header = $('camHeaderRank');
  function identity() {
    const account = typeof currentUser !== 'undefined' && currentUser;
    const signed = Boolean(account?.id);
    const username = String(account?.username || '').trim().replace(/^@+/, '');
    const known = signed && header && !header.hidden && header.dataset.rank;
    const key = known || (signed ? 'pending' : 'cobre');
    const levels = window.CamLeagues?.levels || [];
    const index = levels.findIndex(n => n.toLowerCase().split(' ')[0] === key);
    const name = signed ? (username ? '@' + username : 'Mi perfil') : 'Tu primer take';
    const text = known ? (header.title || '').replace(/^Rango /,'') : signed ? 'Ver mi rango' : 'Empiezas en Cobre';
    if (user.textContent !== name) user.textContent = name;
    if (rank.textContent !== text) rank.textContent = text;
    if (crest.dataset.rank !== key) {
      crest.dataset.rank = key;
      signature.dataset.rank = key;
      const shield = window.CamLeagues?.emblem(Math.max(0, index));
      if (shield && key === 'pending') shield.dataset.rank = 'pending';
      crest.replaceChildren(...(shield ? [shield] : []));
    }
  }
  const active = () => document.body.classList.contains('cam-home-jornada');
  function sync() {
    document.body.classList.toggle('cam-agora', active());
    if (active()) identity();
  }
  const observer = new MutationObserver(sync);
  observer.observe(document.body, {attributes:true, attributeFilter:['class']});
  if (header) observer.observe(header, {attributes:true, attributeFilter:['data-rank','hidden','title']});
  const caption = $('aeMyTakesButton')?.querySelector('.ae-auth-caption');
  if (caption) observer.observe(caption, {childList:true, subtree:true, characterData:true});
  window.addEventListener('cam:admin-state-change', sync);
  document.addEventListener('cam:username-changed', sync);
  window.addEventListener('pageshow', sync);
  sync();
  window.camHomeOlimpo = Object.freeze({sync, active});
})();
