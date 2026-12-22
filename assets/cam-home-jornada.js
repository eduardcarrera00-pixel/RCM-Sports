/* CAM SPORTS · Inicio. Takes y noticias con los listados originales.
   Los próximos partidos alimentan los atajos de NFL y Fútbol. */
(() => {
  'use strict';

  const main = document.getElementById('mainContent');
  if (!main || !window.matchMedia) return;

  const mobile = window.matchMedia('(max-width: 760px), (orientation: landscape) and (max-height: 500px) and (hover: none) and (pointer: coarse)');
  const REFRESH_MS = 5 * 60 * 1000;
  const MAX_GAMES = 80;
  // La bienvenida sigue reconociendo la Liguilla hasta cuatro días después de la final.
  const EVENT_AFTER_MS = 4 * 864e5;
  const seasonGuess = () => { const d = new Date(); return d.getUTCFullYear() - (d.getUTCMonth() < 6 ? 1 : 0); };

  const state = {
    loadedAt: 0, loading: false,
    nfl: [], football: [], gamesOk: false,
    takes: [], takesOk: false, takesError: false, takeReplyCounts: null, takeViewerId: null,
    ev: null, evLoadedAt: 0, evLoading: false, evDirty: false
  };

  /* ---------- utilidades ---------- */
  function el(tag, text, className, attrs) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
    return node;
  }
  const client = () => (typeof db !== 'undefined' && db) ? db : null;
  const isHome = () => document.body.classList.contains('ae-is-home');
  const searching = () => typeof currentSearchQuery === 'string' && currentSearchQuery.trim() !== '';
  // 8 nov 2026: también en escritorio (cam-escritorio.css le da rejillas y flechas).
  const active = () => isHome() && !searching();
  const now = () => Date.now();
  const isOpen = g => g && g.status === 'scheduled' && g.picks_open && g.odds_locked_at != null && new Date(g.kickoff).getTime() > now();

  // Iconos de la barra de navegación (los mismos dibujos de NFL, Fútbol y Picks).
  function navIcon(category) {
    const svg = document.querySelector('button.category-btn[data-category="' + category + '"] svg');
    const box = el('span', null, 'cam-hj-icon', { 'aria-hidden': 'true' });
    if (svg) {
      const copy = svg.cloneNode(true);
      copy.removeAttribute('class');
      copy.setAttribute('aria-hidden', 'true');
      copy.setAttribute('focusable', 'false');
      box.append(copy);
    }
    return box;
  }
  const PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 20h4.2L19.4 8.8a2.3 2.3 0 0 0 0-3.2l-1-1a2.3 2.3 0 0 0-3.2 0L4 15.8Z" fill="currentColor" fill-opacity=".16"/><path d="m13.6 6.2 4.2 4.2"/><path d="M13 20h7"/></svg>';
  function penIcon() {
    const box = el('span', null, 'cam-hj-icon', { 'aria-hidden': 'true' });
    box.innerHTML = PEN;
    return box;
  }

  /* ---------- acciones ---------- */
  function goQuiniela(sport, options) {
    if (typeof window.camGoQuiniela === 'function') return window.camGoQuiniela(sport, options);
    if (typeof window.filterByCategory === 'function') window.filterByCategory(sport === 'football' ? 'Fútbol' : 'NFL');
    window.camSectionTabs?.select?.('quiniela');
  }
  // La quiniela se carga bajo demanda: se espera a que esté lista y se enfoca el partido.
  let gameNavigation = 0;
  function goGame(g, sport) {
    const navigation = ++gameNavigation;
    const football = sport === 'football';
    goQuiniela(sport, { gameId: g.id });
    const api = () => (football ? window.camFootballQuiniela : window.camNflQuiniela) || null;
    const ready = () => {
      const q = api(), snapshot = q?.snapshot?.();
      return !!q?.focus && !!snapshot?.loaded && !snapshot.loading;
    };
    let tries = 0;
    const step = () => {
      if (navigation !== gameNavigation || !document.body.classList.contains(football ? 'ae-is-football' : 'ae-is-nfl')) return;
      if (ready()) { try { Promise.resolve(api().focus(g.id)).catch(() => {}); } catch {} return; }
      if (++tries < 200) setTimeout(step, 100);
    };
    Promise.resolve(window.camSportQuinielaLoader?.ensure?.(football ? 'football' : 'nfl')).catch(() => {}).then(step);
  }
  function goPicks(tab) {
    if (typeof window.filterByCategory === 'function') window.filterByCategory('Picks');
    if (tab) window.camSectionTabs?.select?.(tab);
  }
  function openTakeComposer() {
    if (typeof window.aeOpenTakeComposer === 'function') window.aeOpenTakeComposer();
  }
  function openPickComposer() {
    if (typeof window.aeOpenPickComposer === 'function') return void window.aeOpenPickComposer();
    goPicks('picks');
  }

  /* ---------- estructura ---------- */
  const root = el('section', null, 'cam-hj', { id: 'camHomeJornada', 'aria-labelledby': 'camHomeJornadaTitle' });
  root.hidden = true;
  const head = el('header', null, 'cam-hj-top');
  const title = el('h2', 'Tu jornada', 'cam-hj-title', { id: 'camHomeJornadaTitle' });
  const today = el('p', '', 'cam-hj-date');
  head.append(title, today);

  const shortcuts = el('nav', null, 'cam-hj-shortcuts', { 'aria-label': 'Demuestra tu conocimiento' });
  function shortcut(label, icon, action, extra) {
    const b = el('button', null, 'cam-hj-shortcut', { type: 'button' });
    b.append(icon);
    const text = el('span', null, 'cam-hj-shortcut-label');
    label.split('\n').forEach((line, i) => { if (i) text.append(el('br')); text.append(document.createTextNode(line)); });
    b.append(text);
    if (extra) b.dataset.shortcut = extra;
    b.setAttribute('aria-label', label.replace('\n', ' '));
    b.addEventListener('click', action);
    return b;
  }
  const nflShortcut = shortcut('Quiniela\nNFL', navIcon('NFL'), () => goQuiniela('nfl'), 'nfl');
  const footballShortcut = shortcut('Quiniela\nFútbol', navIcon('Fútbol'), () => goQuiniela('football'), 'football');
  shortcuts.append(
    nflShortcut, footballShortcut,
    shortcut('Publicar\nTake', penIcon(), openTakeComposer, 'take'),
    shortcut('Publicar\nPick', navIcon('Picks'), openPickComposer, 'pick')
  );
  function badge(button, count, label) {
    button.querySelector('.cam-hj-badge')?.remove();
    const base = button.getAttribute('aria-label').replace(/ · .*$/, '');
    if (!count) { button.setAttribute('aria-label', base); return; }
    const text = count >= MAX_GAMES ? MAX_GAMES + '+' : String(count);
    button.append(el('span', text, 'cam-hj-badge', { 'aria-hidden': 'true' }));
    button.setAttribute('aria-label', base + ' · ' + text + ' ' + label);
  }

  // Una fila deslizable: encabezado (título + «Ver todo ›») y tarjetas.
  function row(key, label, more) {
    const section = el('section', null, 'cam-hj-section', { 'data-row': key, 'aria-labelledby': 'camHj-' + key });
    const top = el('div', null, 'cam-hj-head');
    top.append(el('h3', label, 'cam-hj-heading', { id: 'camHj-' + key }));
    if (more) {
      const b = el(more.href ? 'a' : 'button', more.text, 'cam-hj-more', { 'aria-label': more.aria || more.text });
      if (more.archive) b.dataset.aeNewsCategory = more.archive;   // «Todas las noticias», como el enlace del pie
      if (more.href) b.href = more.href;
      else { b.type = 'button'; b.addEventListener('click', more.action); }
      top.append(b);
    }
    const list = el('div', null, 'cam-hj-row', { role: 'list', 'aria-label': label });
    section.append(top, list);
    section.hidden = true;
    return { section, list };
  }
  const rows = {
    news: row('news', 'Últimas noticias', { text: 'Ver todas ›', aria: 'Ver todas las noticias', href: '#todas-las-noticias', archive: 'Todas' }),
    takes: row('takes', 'Takes de la comunidad')
  };
  // El Ágora añade la firma y los accesos a la competición en Inicio.
  const shortcutDisclosure = el('details', null, 'cam-hj-shortcuts-disclosure');
  shortcutDisclosure.append(el('summary', 'Demuestra tu conocimiento', 'cam-desk-rail-toggle'), shortcuts);
  root.append(head, shortcutDisclosure, rows.news.section, rows.takes.section);

  // Una sola comunidad: reutiliza los listados reales y sus votos/respuestas.
  // Cada filtro conserva su lista y usa el mismo carrusel horizontal nativo.
  let takeView = 'recent';
  const takeViews = new Map();
  const takeFilters = el('div', null, 'cam-take-filters', { role: 'group', 'aria-label': 'Orden de los Takes' });
  rows.takes.list.id = 'camHomeTakesRecent';
  function takeTrack(list, label) {
    list.classList.add('cam-home-takes-track');
    list.setAttribute('tabindex', '0');
    list.setAttribute('aria-label', label);
    list.setAttribute('aria-roledescription', 'carrusel');
  }
  takeTrack(rows.takes.list, 'Takes recientes');
  const takeButtons = new Map();
  for (const [key, label, id] of [
    ['recent', 'Recientes', 'camHomeTakesRecent'],
    ['positive', 'Populares', 'aeHomeTakesPopular'],
    ['negative', 'Impopulares', 'aeHomeTakesUnpopular']
  ]) {
    const button = el('button', label, 'cam-take-filter', { type: 'button', 'aria-controls': id, 'aria-pressed': String(key === takeView) });
    button.addEventListener('click', () => selectTakeView(key));
    takeButtons.set(key, button);
    takeFilters.append(button);
  }
  rows.takes.section.querySelector('.cam-hj-head').after(takeFilters);
  function selectTakeView(key) {
    takeView = key;
    rows.takes.section.dataset.takeView = key;
    rows.takes.list.hidden = key !== 'recent';
    for (const [view, button] of takeButtons) button.setAttribute('aria-pressed', String(view === key));
    for (const [view, entry] of takeViews) entry.node.hidden = view !== key;
  }
  function mountTakeViews() {
    for (const [key, id] of [['positive', 'aeHomeTakesPopular'], ['negative', 'aeHomeTakesUnpopular']]) {
      const node = document.getElementById(id);
      if (!node || takeViews.has(key)) continue;
      const mark = document.createComment(' cam-home: ' + id + ' ');
      node.before(mark);
      takeViews.set(key, { node, mark });
      rows.takes.section.append(node);
      const list = node.querySelector('ol');
      takeTrack(list, key === 'positive' ? 'Takes populares' : 'Takes impopulares');
    }
    selectTakeView(takeView);
  }
  function returnTakeViews() {
    for (const { node, mark } of takeViews.values()) {
      node.hidden = false;
      const list = node.querySelector('ol');
      list.classList.remove('cam-home-takes-track');
      for (const attribute of ['tabindex', 'aria-label', 'aria-roledescription']) list.removeAttribute(attribute);
      if (mark.parentNode) mark.replaceWith(node);
    }
    takeViews.clear();
  }

  function place() {
    if (root.closest('#camDeskLayout')) return;
    const tabs = document.getElementById('camSectionTabs');
    if (tabs && tabs.parentNode === main) { if (tabs.nextSibling !== root) tabs.after(root); }
    else if (main.firstChild !== root) main.prepend(root);
  }
  function item(card) {
    const wrap = el('div', null, 'cam-hj-item', { role: 'listitem' });
    wrap.append(card);
    return wrap;
  }
  function fill(r, cards) {
    r.list.replaceChildren(...cards.map(item));
    r.section.hidden = cards.length === 0;
    r.list.scrollLeft = 0;
  }

  // La bienvenida usa la fase activa de la Liguilla, incluso sin tarjeta en Inicio.
  function qualifiersActive(win, at) {
    const closes = Date.parse(win.closes_at);
    return !win.opened && ((win.open && closes > at) || at - closes < EVENT_AFTER_MS);
  }
  function liguillaActive(st, at) {
    if (st.liguilla.open && Date.parse(st.liguilla.closes_at) > at) return true;
    const series = Array.isArray(st.series) ? st.series : [];
    const rounds = ['qf', 'sf', 'final'];
    const round = rounds.find(r => series.some(s => s.round === r && s.status !== 'decided'))
      || [...rounds].reverse().find(r => series.some(s => s.round === r));
    if (!round) return false;
    const final = round === 'final' && series.find(s => s.round === 'final' && s.winner_id);
    if (!final) return true;
    const kicks = (final.legs || []).map(g => Date.parse(g.kickoff)).filter(Number.isFinite);
    return kicks.length > 0 && at - Math.max(...kicks) <= EVENT_AFTER_MS;
  }
  async function loadEvent(c) {
    const season = seasonGuess();
    let ev = null;
    try {
      const st = await c.rpc('cam_liguilla_state', { p_season: season });
      if (!st.error && st.data?.liguilla && liguillaActive(st.data, now())) ev = { state: st.data };
      else {
        const cd = await c.rpc('cam_liguilla_candidates', { p_season: season });
        if (!cd.error && cd.data?.window && qualifiersActive(cd.data.window, now())) ev = { cand: cd.data };
      }
    } catch (error) {
      console.warn('Inicio: no se pudo cargar la Liguilla.', error);
      return state.ev;
    }
    state.ev = ev;
    state.evLoadedAt = now();
    return ev;
  }
  async function refreshEvent() {
    const c = client();
    if (!c || state.evLoading) return;
    state.evLoading = true;
    try { await loadEvent(c); } finally { state.evLoading = false; }
  }
  // Los partidos ya vienen ordenados por hora. Se vuelve a comprobar el cierre al tocar.
  function playQuiniela(sport) {
    if (sport === 'nfl' || sport === 'football') {
      const game = state[sport].find(isOpen);
      return game ? goGame(game, sport) : goQuiniela(sport);
    }
    const nfl = state.nfl.find(isOpen);
    const football = state.football.find(isOpen);
    if (football && (!nfl || Date.parse(football.kickoff) < Date.parse(nfl.kickoff))) {
      return goGame(football, 'football');
    }
    if (nfl) return goGame(nfl, 'nfl');
    if (state.ev && typeof window.camGoLiguilla === 'function') {
      state.evDirty = true;
      return window.camGoLiguilla();
    }
    return goQuiniela('nfl');
  }

  function paintShortcutCounts() {
    const nfl = state.nfl.filter(isOpen);
    const football = state.football.filter(isOpen);
    badge(nflShortcut, nfl.length, nfl.length === 1 ? 'partido abierto' : 'partidos abiertos');
    badge(footballShortcut, football.length, football.length === 1 ? 'partido abierto' : 'partidos abiertos');
  }

  /* ---------- Últimas noticias (las que la portada ya cargó) ---------- */
  /* 22 dic 2026: la publicación más nueva va en grande y pide opinión. La pregunta sale
     del tipo de nota (sin campos nuevos): cualquier nota publicada la trae desde el primer
     minuto. Tocar una respuesta la deja marcada y debajo aparece «Comenta por qué» con su
     cuadro, sin salir de Inicio. El comentario empieza por la respuesta («De acuerdo: …»). */
  function newsAsk(a) {
    const title = String(a.title || '');
    if (/power\s+rankings?/i.test(title)) return { q: '¿Cambiarías algo de este ranking?', yes: ['Así está bien', 'Está bien porque…'], no: ['Cambiaría algo', '¿Qué cambiarías y por qué?'] };
    if (/(^|[\s:])notas\s+del?\s/i.test(title)) return { q: '¿Estás de acuerdo con las notas?', yes: ['De acuerdo', 'Estoy de acuerdo porque…'], no: ['No con todas', '¿Qué nota cambiarías y por qué?'] };
    // Solo un nombre y apellido se tutea; los usuarios y «CAM SPORTS» no.
    const first = /^(\p{Lu}\p{Ll}+)\s+\p{Lu}\p{Ll}/u.exec(String(a.author || '').trim())?.[1];
    return { q: first ? '¿Estás de acuerdo con ' + first + '?' : '¿Estás de acuerdo?', yes: ['De acuerdo', 'Estoy de acuerdo porque…'], no: ['No lo veo así', 'No lo veo así porque…'] };
  }
  const signedUser = () => (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null;
  // La barra de abajo y el teclado tapan el final de la pantalla: el cuadro debe quedar por encima.
  function clearOfNav(box) {
    requestAnimationFrame(() => {
      const nav = document.querySelector('body > nav.cam-mobile-bottom-nav')?.getBoundingClientRect();
      const view = window.visualViewport;
      const bottom = Math.min(nav?.height ? nav.top : innerHeight, view ? view.offsetTop + view.height : innerHeight);
      const r = box.getBoundingClientRect();
      const over = Math.min(r.bottom - bottom + 12, r.top - (view?.offsetTop || 0) - 12);
      if (over > 0) window.scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }
  // Cada publicación conserva su cuadro: Inicio se repinta y lo escrito no se pierde.
  const asks = new Map();
  function askBlock(a) {
    const ask = newsAsk(a), key = String(a.id), saved = asks.get(key);
    if (saved?.q === ask.q) return saved.box;
    const box = el('div', null, 'cam-hj-ask', { role: 'group', 'aria-label': ask.q });
    const row = el('div', null, 'cam-hj-ask-row');
    const hint = el('p', 'Elige y cuéntanos por qué', 'cam-hj-ask-hint');
    let side = null, reply = null, posting = false;

    function openReply() {
      const id = 'camHjWhy-' + key;
      reply = el('form', null, 'cam-hj-why', { novalidate: '' });
      const label = el('label', 'Comenta por qué', 'cam-hj-why-title', { for: id });
      const field = el('textarea', null, 'cam-hj-why-field', { id, rows: 2, maxlength: 1900 });
      const foot = el('div', null, 'cam-hj-why-foot');
      const note = el('p', signedUser() ? '' : 'Al publicar te pediremos entrar en tu cuenta.', 'cam-hj-ask-hint', { role: 'status' });
      const send = el('button', 'Publicar', 'cam-hj-why-send', { type: 'submit' });
      const say = (text, error) => { note.textContent = text; note.classList.toggle('is-error', Boolean(error)); };
      field.addEventListener('input', () => {
        if (note.classList.contains('is-error')) say('');
        field.style.setProperty('height', 'auto', 'important');
        field.style.setProperty('height', Math.min(field.scrollHeight + 2, 220) + 'px', 'important');
      });
      // Al abrirse el teclado la pantalla se acorta: «Publicar» sigue a la vista.
      const form = reply, fit = () => clearOfNav(form);
      field.addEventListener('focus', () => window.visualViewport?.addEventListener('resize', fit));
      field.addEventListener('blur', () => {
        window.visualViewport?.removeEventListener('resize', fit);
        setTimeout(repaintIfWaiting, 400);
      });
      reply.addEventListener('submit', async event => {
        event.preventDefault();
        if (posting) return;
        const text = field.value.trim();
        if (text.length < 2) { say('Escribe por qué antes de publicar.', true); field.focus(); return; }
        const user = signedUser();
        if (!user) { say('Entra y vuelve a tocar Publicar: lo escrito sigue aquí.'); window.openUserAuthModal?.(); return; }
        if (!client()) { say('No hay conexión. Inténtalo otra vez.', true); return; }
        posting = true; send.disabled = true; field.readOnly = true; send.textContent = 'Publicando…'; say('');
        try {
          const { error } = await client().from('comments').insert({
            article_id: key, user_id: user.id, author: user.username, body: side[0] + ': ' + text
          });
          if (error) throw error;
          posted();
        } catch (error) {
          console.warn('Actualidad: no se pudo publicar el comentario.', error);
          send.disabled = false; field.readOnly = false; send.textContent = 'Publicar';
          say('No se pudo publicar. Inténtalo otra vez.', true);
        } finally { posting = false; }
      });
      foot.append(note, send);
      reply.append(label, field, foot);
      return reply;
    }
    function posted() {
      // El cuadro se va y la tarjeta invita a leer la noticia (se abre desde el principio).
      const done = el('div', null, 'cam-hj-why', { tabindex: '-1' });
      const text = el('div', null, null, { role: 'status' });
      text.append(el('p', 'Comentario publicado', 'cam-hj-ask-hint'), el('p', '¿Quieres leer la noticia entera?', 'cam-hj-why-title'));
      const read = el('button', 'Leer la noticia', 'cam-hj-why-send is-wide', { type: 'button' });
      read.addEventListener('click', () => window.openArticleModal?.(a.id));
      done.append(text, read);
      reply.after(done);
      done.focus({ preventScroll: true });
      reply.remove();
      clearOfNav(done);
      for (const b of row.children) b.disabled = true;
      if (typeof refreshArticleStats === 'function') void refreshArticleStats();
      if (typeof refreshCommunity === 'function') void refreshCommunity();
    }
    for (const option of [ask.no, ask.yes]) {
      const b = el('button', option[0], 'cam-hj-ask-btn', { type: 'button', 'aria-pressed': 'false' });
      b.addEventListener('click', () => {
        if (posting) return;
        side = option;
        for (const other of row.children) other.setAttribute('aria-pressed', String(other === b));
        if (!reply) hint.replaceWith(openReply());
        const field = reply.querySelector('textarea');
        field.placeholder = option[1];
        // Elegir abre el comentario listo para escribir. El foco va en el mismo toque: si se
        // retrasa, el iPhone no abre el teclado.
        field.focus({ preventScroll: true });
        clearOfNav(reply);
      });
      row.append(b);
    }
    box.append(el('p', ask.q, 'cam-hj-ask-q'), row, hint);
    asks.set(key, { q: ask.q, box });
    return box;
  }
  function newsCard(a, index) {
    const lead = index === 0;
    const card = el('article', null, 'cam-hj-card cam-hj-news' + (lead ? ' is-lead' : ''));
    const read = el('button', null, 'cam-hj-news-open', { type: 'button' });
    const media = el('span', null, 'cam-hj-media');
    if (/^https?:\/\//i.test(String(a.image || ''))) {
      const img = el('img', null, null, { alt: '', decoding: 'async', loading: 'lazy' });
      if (typeof window.setImageFocus === 'function') window.setImageFocus(img, a);
      else img.style.setProperty('--ae-image-focus', (a.image_focus_x ?? 50) + '% ' + (a.image_focus_y ?? 50) + '%');
      img.addEventListener('error', () => { img.remove(); media.classList.add('is-empty'); });
      img.src = a.image;
      media.append(img);
    } else media.classList.add('is-empty');
    if (a.category) media.append(el('span', a.category, 'cam-hj-chip'));
    read.append(media);
    const body = el('span', null, 'cam-hj-news-body');
    // El Ágora (15 dic 2026) pone la sección encima del titular en lugar de sobre la foto.
    if (a.category) body.append(el('span', a.category, 'cam-hj-news-kicker'));
    body.append(el('span', a.title || '', 'cam-hj-card-title'));
    if (a.summary) body.append(el('span', a.summary, 'cam-hj-news-summary'));
    read.append(body);
    read.setAttribute('aria-label', (a.category ? a.category + ': ' : '') + (a.title || 'Noticia'));
    read.addEventListener('click', () => { if (typeof window.openArticleModal === 'function') window.openArticleModal(a.id); });
    card.append(read);
    const actions = el('div');
    actions.innerHTML = window.renderArticleInteractions(a);
    card.append(actions.firstElementChild);
    if (lead) card.append(askBlock(a));
    return card;
  }
  // Repintar quitaría el foco (y el teclado) a quien está escribiendo: se espera a que termine.
  const writing = () => document.activeElement?.classList.contains('cam-hj-why-field') && rows.news.list.contains(document.activeElement);
  let newsWaiting = false;
  function repaintIfWaiting() {
    if (newsWaiting && !writing()) paintNews();
  }
  function paintNews() {
    newsWaiting = writing();
    if (newsWaiting) return;
    const list = typeof articles !== 'undefined' && Array.isArray(articles) ? articles : [];
    const shown = list.filter(a => a && a.remote && a.id && a.title).slice(0, 3);
    fill(rows.news, shown.map(newsCard));
  }

  /* ---------- Takes de la comunidad ---------- */
  function takeCard(t) {
    return window.camHomeTakeCard(t,'recent',state.takeReplyCounts,state.takeViewerId);
  }
  function paintTakes() {
    const cards = state.takes.map(takeCard);
    if (!cards.length) cards.push(el('p', state.takesOk ? 'Aún no hay Takes.' : state.takesError ? 'No se pudieron cargar los Takes.' : 'Cargando Takes…', 'cam-hj-empty'));
    fill(rows.takes, cards);
    rows.takes.list.dataset.camContentState = state.takesOk ? (state.takes.length ? 'ready' : 'empty') : state.takesError ? 'error' : 'loading';
  }

  /* ---------- datos ---------- */
  async function load(force) {
    const c = client();
    if (!c || state.loading) return;
    if (!force && state.loadedAt && now() - state.loadedAt < REFRESH_MS) return;
    state.loading = true;
    const finishEntrance = window.camPageLoader?.begin?.();
    try {
      const since = new Date().toISOString();
      const open = table => c.from(table).select('id,kickoff,status,picks_open,odds_locked_at')
        .eq('status', 'scheduled').eq('picks_open', true).not('odds_locked_at', 'is', null)
        .gt('kickoff', since).order('kickoff', { ascending: true }).limit(MAX_GAMES);
      const [nfl, football, takes] = await Promise.all([
        open('cam_nfl_games'),
        open('cam_football_games'),
        c.rpc('ae_public_take_feed', { p_sport: 'all' }),
        // Evento especial: una o dos llamadas públicas (el estado y, si aún no hay cuadro, «Tus 8»).
        loadEvent(c)
      ]);
      state.gamesOk = !nfl.error && !football.error;
      if (!nfl.error) state.nfl = (nfl.data || []).filter(isOpen).sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
      if (!football.error) state.football = (football.data || []).filter(isOpen).sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
      state.takesOk = !takes.error;
      state.takesError = Boolean(takes.error);
      if (!takes.error) state.takes = Array.isArray(takes.data) ? takes.data : [];
      if (!takes.error) {
        const takeIds=state.takes.map(t=>String(t.id));
        // 15 dic 2026: la base de datos cuenta como mucho 30 Takes por llamada y aquí hay más;
        // camTakeReplyCounts los pide por tandas para que ninguno salga con 0 comentarios.
        const [counts,viewer]=await Promise.all([
          !takeIds.length ? Promise.resolve({data:new Map()})
            : typeof window.camTakeReplyCounts==='function' ? window.camTakeReplyCounts(c,takeIds)
            : c.rpc('ae_public_take_reply_counts',{p_take_ids:takeIds.slice(0,30)})
              .then(r=>r.error?r:{data:new Map((r.data||[]).map(x=>[String(x.take_id),Math.max(0,Number(x.reply_count)||0)]))}),
          c.auth.getUser().catch(()=>({data:{user:null}}))
        ]);
        state.takeReplyCounts=counts.error ? null : counts.data;
        state.takeViewerId=viewer.data?.user?.id||null;
      }
      state.loadedAt = now();
    } catch (error) {
      if (!state.takesOk) state.takesError = true;
      console.warn('Tu jornada: no se pudieron cargar los partidos o los Takes.', error);
    } finally {
      state.loading = false;
      if (active()) paint();
      finishEntrance?.();
    }
  }

  /* ---------- pintar y mostrar ---------- */
  function paint() {
    today.textContent = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
    paintShortcutCounts();
    paintNews();
    paintTakes();
  }
  let on = false;
  function sync() {
    const next = active();
    if (next) place();
    if (next !== on) {
      on = next;
      root.hidden = !on;
      document.body.classList.toggle('cam-home-jornada', on);
      if (on) {
        mountTakeViews();
        paint();
        void load(false);
        // Vuelve de la Liguilla: puede haber guardado sus 8 o su cuadro.
        if (state.evDirty) { state.evDirty = false; void refreshEvent(); }
      } else returnTakeViews();
    }
  }
  const repaint = () => { if (on) paint(); };

  place();
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (typeof mobile.addEventListener === 'function') mobile.addEventListener('change', sync);
  else if (typeof mobile.addListener === 'function') mobile.addListener(sync);
  for (const id of ['searchInput', 'mobileSearchInput']) {
    document.getElementById(id)?.addEventListener('input', () => queueMicrotask(sync));
  }
  // La página pinta las noticias cuando llegan sus datos.
  const original = window.renderArticlesFeed;
  if (typeof original === 'function') {
    window.renderArticlesFeed = function camJornadaArticles() {
      const result = original.apply(this, arguments);
      queueMicrotask(() => { sync(); if (on) paintNews(); });
      return result;
    };
  }
  document.addEventListener('ae:takes-updated', () => { state.loadedAt = 0; if (on) void load(true); });
  // Al entrar o salir de la cuenta cambia lo propio de la Liguilla (tus 8, tu cuadro).
  try {
    client()?.auth?.onAuthStateChange?.(() => {
      if (state.evLoadedAt) setTimeout(() => { if (on) void refreshEvent(); else state.evDirty = true; }, 80);
    });
  } catch {}
  // Al volver a la página (otra app, otra pestaña) se refresca si pasaron 5 min.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on) void load(false); });
  window.addEventListener('pageshow', sync);
  sync();

  window.camHomeJornada = Object.freeze({ refresh: () => load(true), repaint, playQuiniela, _state: () => state });
})();
