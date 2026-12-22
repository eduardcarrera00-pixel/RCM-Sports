/* CAM SPORTS · Sección Takes «El Oráculo» (18 dic 2026, pedido de Eduard).
   Ocupa el lugar de Actualidad en la barra (?s=takes). Un Take a la vez:
   «¿Va a pasar?» Sí / No cuenta como apoyar / cuestionar (ae_vote_free_take).
   Fichas Todo · NFL · Fútbol · Otros filtran todo.

   El sello: cuando llega la fecha del Take, un admin lo sella como «se cumplió»
   o «no se cumplió», con el marcador (ae_set_take_verdict). Mientras, la afición
   puede votar «¿Se cumplió?» (ae_vote_take_verdict). Un Take sellado ya no admite
   votos. Con los sellados salen: el veredicto (cuántas veces acertó la mayoría),
   Laureles (se cumplió y casi nadie lo creía) y Columnas caídas (todos lo creían
   y no). No es una puntuación.

   La fecha de cada Take se lee del título («… el 19 de diciembre»); sin fecha,
   el Take se queda en el mazo dos semanas y no pide veredicto.

   21 dic 2026 (pedido de Eduard): al responder, la tarjeta dice algo según con
   quién vas («Vas con la mayoría» / «Vas contra la corriente» / «Abres el debate»)
   y da dos salidas: «Comentar» (cuadro dentro de la tarjeta, publica con
   ae_post_take_reply) o «Siguiente Take».

   21 dic 2026 (pedido de Eduard, «más visual»): Laureles y Columnas caídas pasan a filas
   en carrusel con tarjetas de partido (escudos, marcador, sello), se añade «Se está
   debatiendo» y la entrada a «La Hemeroteca» (todos los Takes con buscador y filtros).
   Todo eso vive en assets/cam-takes-vitrina.js; aquí solo se le pasa el contexto.

   21 dic 2026 (pedido de Eduard, «como en Tinder»): la ficha del mazo se desliza. A la
   derecha = «Va a pasar», a la izquierda = «No va a pasar» (con un sello que aparece al
   arrastrar); soltarla pasado el punto vota y la ficha muestra el resultado con
   «Comentar» y «Siguiente Take ›». Los botones siguen para quien no quiera deslizar.

   21 dic 2026 (pedido de Eduard, «que sea fluido» y «que puedan comentar antes»): mazo de
   verdad, con las dos fichas siguientes asomando detrás. El voto es inmediato (se guarda por
   detrás): la ficha sale volando y la siguiente sube a su sitio, sin repintar la página.
   Debajo queda «Tu voto» (resultado y «Comentar», que abre la conversación). En la ficha,
   «Añade tu razón» deja escribir antes de votar. La ficha tiene forma de entrada de
   estadio y conserva el partido junto a las comillas (cam-takes-vitrina.js).

   21 dic 2026 (pedido de Eduard, «limpiar el texto»): sin «El Oráculo · Takes»; el título es
   «¿Qué crees que solo tú crees?» y debajo «Crea tu Take. Una vez publicado, quedará para la
   historia.». Sobre el mazo solo los puntos (sin «Te faltan N por decidir»). Al entrar en Takes
   sale la pantalla de carga de CAM SPORTS, como en las demás secciones. */
(() => {
  'use strict';
  const root = document.getElementById('camTakesPage');
  if (!root || window.camTakesOraculo) return;

  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const isAdmin = () => { try { return typeof currentAdmin !== 'undefined' && Boolean(currentAdmin); } catch { return false; } };
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  };
  const SVG = 'http://www.w3.org/2000/svg';
  function icon(d, size = 18) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  }
  const LAUREL = 'M7 20c-3-3-4-8-2-12M17 20c3-3 4-8 2-12M5.5 14c1.5 0 2.5 1 3 2M4.6 10c1.5 0 2.6.8 3 2M18.5 14c-1.5 0-2.5 1-3 2M19.4 10c-1.5 0-2.6.8-3 2';
  const COLUMN = 'M6 4h12M7 7h10M8 7v5l3 1.5-3 1.5v4M16 7v12M6 21h12';
  const PLUS = 'M12 5v14M5 12h14';

  const CHIPS = [['todo', 'Todo'], ['nfl', 'NFL'], ['futbol', 'Fútbol'], ['otros', 'Otros']];
  const MONTHS = { enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11 };
  const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const LEAGUES = new Map([['nfl', 'NFL'], ['premier', 'Premier League'], ['premier league', 'Premier League'], ['ligamx', 'Liga MX'], ['liga mx', 'Liga MX'],
    ['champions', 'Champions'], ['champions league', 'Champions'], ['laliga', 'LaLiga'], ['futbol', 'Fútbol'], ['fútbol', 'Fútbol']]);
  const NO_DATE_DAYS = 14;

  const state = { sport: 'todo', takes: [], verdicts: new Map(), me: null, index: 0, answered: null, loaded: false, loading: false, error: false, last: 0,
    replies: new Map(), drafts: new Map(), compose: null, focusAfter: null, sealOpen: null, view: 'takes',
    opinion: null, lastVote: null, receiptNew: false, review: false, busy: false, dragging: false, flew: false, pendingRender: false };

  const sportOf = t => t.sport === 'nfl' ? 'nfl' : t.sport === 'football' ? 'futbol' : 'otros';
  const league = t => {
    const name = String(t.competition || '').trim();
    return LEAGUES.get(name.toLowerCase()) || name || (t.sport === 'nfl' ? 'NFL' : t.sport === 'football' ? 'Fútbol' : 'Otros');
  };
  const votes = t => ({ up: Math.max(0, Number(t.upvotes) || 0), down: Math.max(0, Number(t.downvotes) || 0) });
  const pctOf = t => { const { up, down } = votes(t); return up + down ? Math.round(100 * up / (up + down)) : null; };
  function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function decides(t) {
    if (t._decides !== undefined) return t._decides;
    const re = /\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\b/i;
    const m = re.exec(t.title || '') || re.exec(String(t.body || '').slice(0, 400));
    let when = null;
    if (m) {
      const created = new Date(t.created_at);
      const month = MONTHS[m[2].toLowerCase()];
      let year = Number.isFinite(created.getTime()) ? created.getFullYear() : new Date().getFullYear();
      if (Number.isFinite(created.getTime()) && month < created.getMonth() - 1) year += 1;
      when = new Date(year, month, Number(m[1]));
      if (!Number.isFinite(when.getTime())) when = null;
    }
    t._decides = when;
    return when;
  }
  // «¿Va a pasar?» solo se pregunta de lo que aún puede pasar (22 dic 2026). Los textos firmados
  // «Editorial CAM SPORTS» que no hablan en futuro («ganará», «va a ganar») recuerdan algo que ya
  // se vio: salen de la votación y quedan para leer y comentar. Los Takes de la gente no se tocan.
  const FUTURE = /(?<!\p{L})(\p{L}+(rá|rán|ré|remos)|(va|van|voy|vamos) a)(?!\p{L})/iu;
  const isEditorial = t => /Editorial CAM SPORTS\.?\s*$/i.test(t.body || '');
  const isMemory = t => isEditorial(t) && !FUTURE.test(t.title || '');
  function status(t) {
    if (state.verdicts.get(String(t.id))?.outcome) return 'sealed';
    if (isMemory(t)) return 'memory';
    const when = decides(t);
    if (when) return when >= startOfToday() ? 'open' : 'waiting';
    const age = (Date.now() - new Date(t.created_at).getTime()) / 864e5;
    return age <= NO_DATE_DAYS ? 'open' : 'old';
  }
  const whenLabel = t => { const d = decides(t); return d ? DAYS[d.getDay()] + ' ' + d.getDate() : ''; };
  const inSport = t => state.sport === 'todo' || sportOf(t) === state.sport;
  const verdictOf = t => state.verdicts.get(String(t.id)) || null;

  // ---------- Datos ----------
  async function load(force) {
    const c = client();
    if (!c || state.loading) return;
    if (!force && state.loaded && Date.now() - state.last < 60000) return;
    state.loading = true;
    if (!state.loaded) render();
    // Al entrar en Takes la pantalla de carga de CAM SPORTS espera a los Takes (cam-mobile-sections.js).
    const entered = window.camPageLoader?.begin?.();
    try {
      const [feed, verdicts, auth] = await Promise.all([
        c.rpc('ae_public_take_feed', { p_sport: 'all' }),
        c.rpc('ae_public_take_verdicts'),
        c.auth?.getUser ? c.auth.getUser().catch(() => null) : null
      ]);
      if (feed.error) throw feed.error;
      state.takes = (feed.data || []).map(t => ({ ...t }));
      state.verdicts = new Map((verdicts && !verdicts.error ? verdicts.data || [] : []).map(v => [String(v.take_id), v]));
      state.me = auth?.data?.user?.id || null;
      state.loaded = true; state.error = false; state.last = Date.now();
    } catch {
      state.error = !state.loaded;
    } finally {
      state.loading = false;
      render();
      entered?.();
    }
    if (state.loaded) countReplies();
  }
  // Cuántos comentarios tiene cada Take del mazo (para «Comentar · n»). No bloquea el mazo.
  async function countReplies() {
    const c = client();
    if (!c || typeof window.camTakeReplyCounts !== 'function') return;
    const ids = state.takes.filter(t => ['open', 'memory'].includes(status(t))).map(t => t.id);
    if (!ids.length) return;
    try {
      const r = await window.camTakeReplyCounts(c, ids);
      if (!r || r.error || !r.data) return;
      let changed = false;
      for (const [id, n] of r.data) if (state.replies.get(id) !== n) { state.replies.set(id, n); changed = true; }
      if (changed) render();
    } catch { /* sin conteo: el botón sale sin número */ }
  }

  // ---------- Acciones ----------
  async function signedIn() {
    const c = client();
    if (!c) return null;
    const auth = await c.auth.getUser().catch(() => null);
    const user = auth?.data?.user || null;
    if (!user && typeof openUserAuthModal === 'function') openUserAuthModal();
    return user;
  }
  // ---------- El mazo como en Tinder (21 dic 2026, 2.ª vuelta: «que sea fluido») ----------
  // Una ficha arriba y las dos siguientes asomando detrás. Deslizar (o tocar un botón) vota al
  // momento: la ficha sale volando, la de atrás sube a su sitio y el voto se guarda por detrás
  // (si falla, el Take vuelve arriba). Debajo del mazo queda «Tu voto» con el resultado y
  // «Comentar». Antes de votar se puede escribir por qué (opcional): se publica con el voto.
  const votedTake = t => (Number(t.my_vote) || 0) !== 0;
  const reduceMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const SWIPE_SHARE = 0.28;           // fracción del ancho de la ficha para votar
  const SWIPE_FLICK = 0.5;            // px/ms de un gesto rápido (y al menos 40 px)
  const SLOP = 8;                     // px antes de saber si el dedo va de lado o hacia abajo
  const UNDER = [{ y: 12, s: 0.95, o: 1 }, { y: 24, s: 0.9, o: 1 }];
  const SWIPED_KEY = 'cam_takes_swiped_v1', HINT_KEY = 'cam_takes_swipe_hint_v1';

  // La sesión sale de lo guardado en el navegador (sin ir al servidor): votar no espera.
  function quickUser() {
    const c = client();
    if (!c?.auth) return Promise.resolve(null);
    const ask = c.auth.getSession
      ? c.auth.getSession().then(r => r?.data?.session?.user || null)
      : c.auth.getUser().then(r => r?.data?.user || null);
    return Promise.resolve(ask).catch(() => null);
  }
  const askLogin = () => { if (typeof openUserAuthModal === 'function') openUserAuthModal(); };

  // Las fichas de atrás: p = 0 en su sitio; p = 1 ya en el sitio de la que tienen delante.
  function lift(card, p, ms) {
    const stack = card?.parentElement;
    if (!stack) return;
    const k = Math.max(0, Math.min(1, p));
    stack.querySelectorAll(':scope > .cam-tk-card.is-under').forEach(u => {
      const i = Number(u.dataset.depth) - 1;
      const a = UNDER[i], b = i ? UNDER[i - 1] : { y: 0, s: 1, o: 1 };
      if (!a) return;
      u.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(.2,.8,.2,1), opacity ' + ms + 'ms ease' : 'none';
      u.style.transform = 'translate3d(0,' + (a.y + (b.y - a.y) * k).toFixed(1) + 'px,0) scale(' + (a.s + (b.s - a.s) * k).toFixed(4) + ')';
      u.style.opacity = (a.o + (b.o - a.o) * k).toFixed(3);
    });
  }
  // La ficha de arriba se va. dir 1 = derecha, -1 = izquierda, 0 = hacia arriba (Saltar, Siguiente).
  function throwCard(card, dir, o = {}) {
    state.busy = true;
    return new Promise(resolve => {
      if (!card || !card.isConnected || reduceMotion()) { resolve(); return; }
      let ms;
      if (dir) {
        const w = card.offsetWidth || 340;
        const far = window.innerWidth / 2 + w * 1.1;
        const speed = Math.max(Math.abs(o.v || 0), 1.6);
        ms = Math.round(Math.max(170, Math.min(300, (far - Math.abs(o.x || 0)) / speed)));
        card.style.transition = 'transform ' + ms + 'ms cubic-bezier(.3,.6,.45,1)';
        card.style.transform = 'translate3d(' + (dir * far).toFixed(0) + 'px,' + ((o.y || 0) + 36).toFixed(0) + 'px,0) rotate(' + (dir * (o.tilt || 1) * 24) + 'deg)';
      } else {
        ms = 240;
        card.style.transition = 'transform ' + ms + 'ms cubic-bezier(.4,0,.2,1), opacity ' + ms + 'ms ease';
        card.style.transform = 'translate3d(0,-30px,0) scale(.97)';
        card.style.opacity = '0';
      }
      lift(card, 1, ms + 40);
      setTimeout(resolve, ms + 50);
    });
  }
  // No llegó: vuelve a su sitio con un pequeño rebote.
  function settleCard(card) {
    if (!card?.isConnected) return;
    card.style.transition = reduceMotion() ? 'none' : 'transform 420ms cubic-bezier(.3,1.35,.5,1)';
    card.style.transform = 'translate3d(0,0,0) rotate(0deg)';
    card.querySelectorAll(':scope > .cam-tk-swipe-stamp').forEach(s => { s.style.opacity = '0'; s.classList.remove('is-past'); });
    lift(card, 0, 360);
    clearTimeout(card._settle);
    card._settle = setTimeout(() => {
      if (card.classList.contains('is-dragging')) return;
      card.style.transition = ''; card.style.transform = '';
      card.parentElement?.querySelectorAll(':scope > .cam-tk-card.is-under').forEach(u => { u.style.transition = ''; u.style.transform = ''; u.style.opacity = ''; });
      if (state.pendingRender && !state.busy && !state.dragging) { state.pendingRender = false; render(); }
    }, 440);
  }
  function afterThrow(keyboard) {
    state.busy = false;
    state.flew = true;
    if (state.pendingRender) { state.pendingRender = false; render(); } else renderDeck();
    state.flew = false;
    if (keyboard) root.querySelector('.cam-tk-card.is-top .cam-tk-card-title')?.focus({ preventScroll: true });
    // Que «Tu voto» quede a la vista (no bajo la barra de abajo) la primera vez que aparece.
    const r = root.querySelector('.cam-tk-receipt.is-new');
    if (r) {
      const nav = document.querySelector('body > nav.cam-mobile-bottom-nav');
      const bottom = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect().top : window.innerHeight;
      if (r.getBoundingClientRect().bottom > bottom - 8) r.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  }

  // Votar con la ficha de arriba (deslizando o con su botón). false si no se pudo (sin sesión…).
  async function vote(t, value, card, o = {}) {
    if (state.busy) return false;
    const user = await (o.user || quickUser());
    if (!user) { askLogin(); return false; }
    if (user.id === t.author_id || state.busy) return false;
    if (!state.me) state.me = user.id;
    const id = String(t.id);
    const text = (state.drafts.get(id) || '').trim();
    const comment = text.length >= 2 ? text : '';
    if (comment) state.drafts.delete(id);
    if (state.opinion === id) state.opinion = null;
    t.my_vote = value;
    if (value === 1) t.upvotes = (Number(t.upvotes) || 0) + 1; else t.downvotes = (Number(t.downvotes) || 0) + 1;
    const lv = { t, value, comment, commentState: comment ? 'sending' : null, voteState: 'saving' };
    state.lastVote = lv; state.receiptNew = true; state.compose = null; state.sealOpen = null;
    if (o.swiped) { try { localStorage.setItem(SWIPED_KEY, '1'); } catch {} }
    const stamp = card?.querySelector(':scope > .cam-tk-swipe-stamp.' + (value === 1 ? 'is-yes' : 'is-no'));
    if (stamp) { stamp.style.opacity = '1'; stamp.classList.add('is-past'); }
    const flying = throwCard(card, value, o);
    saveVote(lv);
    await flying;
    afterThrow(o.keyboard);
    return true;
  }
  async function saveVote(lv) {
    const t = lv.t, id = String(t.id);
    const undo = v => { if (v === 1) t.upvotes = Math.max(0, Number(t.upvotes) - 1); if (v === -1) t.downvotes = Math.max(0, Number(t.downvotes) - 1); };
    try {
      const r = await client().rpc('ae_vote_free_take', { p_take_id: t.id, p_value: lv.value });
      if (r.error) throw r.error;
      const after = Number(r.data);
      if (Number.isFinite(after) && after !== lv.value) {   // manda lo que guardó la base de datos
        undo(lv.value);
        if (after === 1) t.upvotes = Number(t.upvotes) + 1;
        if (after === -1) t.downvotes = Number(t.downvotes) + 1;
        t.my_vote = after;
      }
      lv.voteState = 'ok';
      document.dispatchEvent(new CustomEvent('ae:takes-updated', { detail: { source: 'oraculo', takeId: t.id } }));
    } catch (e) {
      undo(lv.value);
      t.my_vote = 0;
      lv.voteState = 'error';
      if (lv.comment) { state.drafts.set(id, lv.comment); lv.commentState = null; }
      // El Take vuelve arriba del mazo para intentarlo otra vez.
      state.review = false;
      const at = computeDeck().filter(x => !votedTake(x)).findIndex(x => String(x.id) === id);
      if (at >= 0) state.index = at;
      if (!state.busy) renderDeck();
      return;
    }
    if (lv.comment) {
      try {
        const r = await client().rpc('ae_post_take_reply', { p_take_id: t.id, p_body: lv.comment, p_parent_id: null });
        if (r.error) throw r.error;
        state.replies.set(id, (state.replies.get(id) || 0) + 1);
        lv.commentState = 'ok';
      } catch {
        lv.commentState = 'error';
        state.drafts.set(id, lv.comment);
      }
    }
    refreshReceipt();
  }
  // Saltar (o «Siguiente Take» en una ficha ya votada): la ficha se aparta hacia arriba.
  async function skipTop(keyboard, dir = 0, o = {}) {
    if (state.busy) return false;
    const n = cycleLength(computeDeck());
    if (n <= 1) return false;
    await throwCard(root.querySelector('.cam-tk-stack > .cam-tk-card.is-top'), dir, o);
    state.index = (state.index + 1) % n;
    state.compose = null; state.sealOpen = null;
    afterThrow(keyboard);
    return true;
  }

  // Arrastrar la ficha. Solo gestos claramente de lado: si el dedo va más hacia abajo,
  // la página se desplaza como siempre. La ficha sigue al dedo en cada fotograma.
  function swipeable(card, onPass, stamps) {
    card.classList.add('is-swipe');
    card.setAttribute('data-cam-no-swipe', '');   // no cambia de apartado (cam-section-swipe.js)
    let yes = null, no = null;
    if (stamps) {
      yes = make('span', 'cam-tk-swipe-stamp is-yes', 'Va a pasar');
      no = make('span', 'cam-tk-swipe-stamp is-no', 'No va a pasar');
      yes.setAttribute('aria-hidden', 'true'); no.setAttribute('aria-hidden', 'true');
      card.append(yes, no);
    }
    let g = null, moved = false, raf = 0;
    const paint = () => {
      raf = 0;
      if (!g) return;
      const p = Math.min(1, Math.abs(g.dx) / g.limit);
      card.style.transform = 'translate3d(' + g.dx.toFixed(1) + 'px,' + (g.dy * 0.2).toFixed(1) + 'px,0) rotate(' + (g.dx / g.w * 12 * g.tilt).toFixed(2) + 'deg)';
      if (stamps) {
        yes.style.opacity = g.dx > 0 ? p.toFixed(2) : '0';
        no.style.opacity = g.dx < 0 ? p.toFixed(2) : '0';
      }
      const past = p >= 1;
      if (past !== g.past) {
        g.past = past;
        yes?.classList.toggle('is-past', past && g.dx > 0);
        no?.classList.toggle('is-past', past && g.dx < 0);
        if (past && stamps) { try { navigator.vibrate?.(8); } catch {} }
      }
      lift(card, Math.abs(g.dx) / (g.w * 0.9), 0);
    };
    card.addEventListener('pointerdown', e => {
      if (state.busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest('textarea, input, select, a, .cam-tk-admin, .cam-tk-admin-toggle')) return;
      const r = card.getBoundingClientRect();
      g = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, dy: 0, w: r.width, limit: r.width * SWIPE_SHARE,
        tilt: e.clientY - r.top < r.height / 2 ? 1 : -1, drag: false, past: false, track: [[performance.now(), e.clientX]], user: stamps ? quickUser() : null };
      moved = false;
    });
    card.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return;
      const mx = e.clientX - g.x, my = e.clientY - g.y;
      if (!g.drag) {
        if (Math.abs(mx) < SLOP && Math.abs(my) < SLOP) return;
        if (Math.abs(my) > Math.abs(mx)) { g = null; return; }
        g.drag = true; moved = true; state.dragging = true;
        g.x += Math.sign(mx) * SLOP;               // sin salto: la ficha arranca desde aquí
        try { card.setPointerCapture(e.pointerId); } catch {}
        clearTimeout(card._settle);
        card.classList.remove('is-hinting');
        card.classList.add('is-dragging');
        card.style.transition = 'none';
      }
      g.dx = e.clientX - g.x; g.dy = my;
      const now = performance.now();
      g.track.push([now, e.clientX]);
      while (g.track.length > 2 && now - g.track[0][0] > 90) g.track.shift();
      if (!raf) raf = requestAnimationFrame(paint);
      if (e.cancelable) e.preventDefault();
    });
    const finish = async e => {
      if (!g || e.pointerId !== g.id) return;
      const gest = g; g = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      card.classList.remove('is-dragging');
      if (!gest.drag) return;
      state.dragging = false;
      const first = gest.track[0], last = gest.track[gest.track.length - 1];
      const v = (last[1] - first[1]) / Math.max(1, last[0] - first[0]);   // px/ms, con signo
      const dir = Math.sign(gest.dx);
      const pass = e.type === 'pointerup' && dir !== 0 && (Math.abs(gest.dx) >= gest.limit || (Math.abs(v) >= SWIPE_FLICK && Math.sign(v) === dir && Math.abs(gest.dx) >= 40));
      if (!pass) { settleCard(card); return; }
      const ok = await onPass(dir, { x: gest.dx, y: gest.dy * 0.2, v, tilt: gest.tilt, user: gest.user, swiped: true });
      if (!ok) settleCard(card);
    };
    card.addEventListener('pointerup', finish);
    card.addEventListener('pointercancel', finish);
    // Si hubo arrastre, el toque no abre el Take ni pulsa un botón.
    card.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); e.stopPropagation(); } }, true);
  }
  // Una vez al día en pantallas táctiles, hasta que la persona desliza: la ficha amaga a cada lado.
  let hintTimer = 0;
  function swipeHint(card) {
    clearTimeout(hintTimer);
    if (reduceMotion() || !window.matchMedia?.('(hover: none) and (pointer: coarse)').matches) return;
    let today = '';
    try {
      if (localStorage.getItem(SWIPED_KEY) === '1') return;
      today = new Date().toDateString();
      if (localStorage.getItem(HINT_KEY) === today) return;
    } catch { return; }
    hintTimer = setTimeout(() => {
      if (!card.isConnected || root.hidden || state.busy || state.dragging) return;
      const r = card.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      try { localStorage.setItem(HINT_KEY, today); } catch {}
      card.classList.add('is-hinting');
      setTimeout(() => card.classList.remove('is-hinting'), 1700);
    }, 1400);
  }
  async function voteVerdict(t, value, button) {
    const user = await signedIn();
    if (!user || user.id === t.author_id) return;
    button.disabled = true;
    try {
      const r = await client().rpc('ae_vote_take_verdict', { p_take_id: t.id, p_value: value });
      if (r.error) throw r.error;
      const v = state.verdicts.get(String(t.id)) || { take_id: t.id, outcome: null, score: null, yes_votes: 0, no_votes: 0, my_verdict: null };
      if (v.my_verdict === true) v.yes_votes = Math.max(0, Number(v.yes_votes) - 1);
      if (v.my_verdict === false) v.no_votes = Math.max(0, Number(v.no_votes) - 1);
      v.my_verdict = r.data === null || r.data === undefined ? null : Boolean(r.data);
      if (v.my_verdict === true) v.yes_votes = Number(v.yes_votes) + 1;
      if (v.my_verdict === false) v.no_votes = Number(v.no_votes) + 1;
      state.verdicts.set(String(t.id), v);
      render();
    } catch (e) {
      window.alert(e?.message || 'No se pudo guardar tu veredicto.');
      button.disabled = false;
    }
  }
  async function seal(t, outcome, scoreInput, button) {
    const text = outcome === null ? '¿Quitar el sello de este Take?' : '¿Sellar este Take como «' + (outcome === 'hit' ? 'Se cumplió' : 'No se cumplió') + '»?';
    if (!window.confirm(text + '\n\n' + (t.title || ''))) return;
    button.disabled = true;
    try {
      const score = scoreInput ? scoreInput.value.trim() : null;
      const r = await client().rpc('ae_set_take_verdict', { p_take_id: t.id, p_outcome: outcome, p_score: score || null });
      if (r.error) throw r.error;
      await load(true);
    } catch (e) {
      window.alert(e?.message || 'No se pudo guardar el sello.');
      button.disabled = false;
    }
  }
  async function postComment(t, field, button) {
    const id = String(t.id);
    const text = field.value.trim();
    const c = state.compose;
    if (!c || c.id !== id || c.posting) return;
    if (text.length < 2) { c.error = 'Escribe al menos un par de palabras.'; render(); return; }
    const user = await signedIn();
    if (!user) return;
    c.posting = true; c.error = '';
    button.disabled = true; field.readOnly = true;
    try {
      const r = await client().rpc('ae_post_take_reply', { p_take_id: t.id, p_body: text, p_parent_id: null });
      if (r.error) throw r.error;
      state.drafts.delete(id);
      state.replies.set(id, (state.replies.get(id) || 0) + 1);
      state.compose = { id, done: true };
      state.focusAfter = '.cam-tk-comment-btn';
      render();
      document.dispatchEvent(new CustomEvent('ae:takes-updated', { detail: { source: 'oraculo', takeId: t.id } }));
    } catch (e) {
      c.posting = false;
      c.error = 'No se pudo publicar. ' + (e?.message || '');
      render();
    }
  }
  const openTake = (t, options) => window.aeTakeReplies?.open?.(t, options || {});

  // ---------- La Hemeroteca (vista dentro de Takes) ----------
  // Abrirla añade un paso al botón Atrás del teléfono (misma dirección, marca en history.state).
  const vitrina = () => window.camTakesVitrina || null;
  function openHemeroteca(options) {
    if (!vitrina()) return;
    vitrina().preset(options);
    state.view = 'hemeroteca'; state.compose = null; state.sealOpen = null;
    try { if (!history.state?.camHemeroteca) history.pushState({ ...(history.state || {}), camHemeroteca: true }, '', location.href); } catch {}
    render();
    root.querySelector('.cam-tkv-back')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function closeHemeroteca() {
    if (history.state?.camHemeroteca) { try { history.back(); return; } catch {} }
    state.view = 'takes';
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  window.addEventListener('popstate', () => setTimeout(() => {
    if (root.hidden) return;
    const want = history.state?.camHemeroteca && vitrina() ? 'hemeroteca' : 'takes';
    if (want === state.view) return;
    state.view = want;
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, 0));
  // Al salir de Takes, la Hemeroteca se cierra y la marca no pasa a la sección siguiente.
  new MutationObserver(() => {
    if (!root.hidden) return;
    state.view = 'takes';
    setTimeout(() => {
      if (history.state?.camHemeroteca && !document.body.classList.contains('cam-is-takes')) {
        try { const { camHemeroteca, ...rest } = history.state; history.replaceState(rest, '', location.href); } catch {}
      }
    }, 0);
  }).observe(root, { attributes: true, attributeFilter: ['hidden'] });
  function context() {
    return {
      takes: state.takes, sport: state.sport, replies: state.replies, me: state.me,
      inSport, status, verdictOf, votes, decides, league, openTake,
      seal: (t, outcome, input, button) => seal(t, outcome, input, button),
      reload: () => load(true), rerender: () => render(), publish,
      setSport: key => { state.sport = key; state.index = 0; state.review = false; state.compose = null; state.sealOpen = null; state.opinion = null; render(); },
      openHemeroteca, closeHemeroteca
    };
  }
  function publish() {
    const sport = state.sport === 'nfl' ? 'NFL' : state.sport === 'futbol' ? 'Fútbol' : undefined;
    if (typeof window.aeOpenTakeComposer === 'function') window.aeOpenTakeComposer(sport);
  }

  // ---------- Piezas ----------
  function bar(pct, cls) {
    const track = make('span', 'cam-tk-bar' + (cls ? ' ' + cls : ''));
    track.setAttribute('aria-hidden', 'true');
    const fill = make('span', 'cam-tk-bar-fill');
    fill.style.width = (pct == null ? 0 : pct) + '%';
    if (pct == null) track.classList.add('is-empty');
    track.append(fill);
    return track;
  }
  function titleButton(t, cls, text) {
    const b = make('button', cls, text || t.title || 'Ver Take');
    b.type = 'button';
    b.setAttribute('aria-label', 'Abrir Take y conversación: ' + (t.title || 'Take'));
    b.addEventListener('click', () => openTake(t));
    return b;
  }
  // En el mazo (folded) los controles de sellar van plegados tras «Admin · Sellar» (21 dic 2026):
  // el Take aún no se juega y la tarjeta queda tranquila. En «Esperan tu veredicto» siguen a la vista.
  function adminSeal(t, sealed, folded) {
    if (!isAdmin()) return null;
    const id = String(t.id);
    if (folded && !sealed && state.sealOpen !== id) {
      const open = make('button', 'cam-tk-admin-toggle', 'Admin · Sellar');
      open.type = 'button';
      open.setAttribute('aria-expanded', 'false');
      open.addEventListener('click', () => { state.sealOpen = id; state.focusAfter = '.cam-tk-admin-score input'; render(); });
      return open;
    }
    const row = make('div', 'cam-tk-admin');
    if (sealed) {
      const undo = make('button', 'cam-tk-admin-btn', 'Quitar sello');
      undo.type = 'button';
      undo.addEventListener('click', () => seal(t, null, null, undo));
      row.append(undo);
      return row;
    }
    const label = make('label', 'cam-tk-admin-score');
    const span = make('span', 'cam-tk-sr', 'Marcador (opcional)');
    const input = make('input');
    input.type = 'text'; input.maxLength = 80; input.placeholder = 'Marcador (opcional)';
    label.append(span, input);
    const hit = make('button', 'cam-tk-admin-btn is-hit', 'Se cumplió');
    const miss = make('button', 'cam-tk-admin-btn is-miss', 'No se cumplió');
    hit.type = miss.type = 'button';
    hit.addEventListener('click', () => seal(t, 'hit', input, hit));
    miss.addEventListener('click', () => seal(t, 'miss', input, miss));
    row.append(label, hit, miss);
    if (folded) {
      const close = make('button', 'cam-tk-admin-close', 'Cerrar');
      close.type = 'button';
      close.setAttribute('aria-expanded', 'true');
      close.addEventListener('click', () => { state.sealOpen = null; state.focusAfter = '.cam-tk-admin-toggle'; render(); });
      row.append(close);
    }
    return row;
  }

  // Con quién vas: titular y frase (la ficha ya votada y «Tu voto»).
  function sideLine(t, yes) {
    const pct = pctOf(t);
    const { up, down } = votes(t);
    const share = pct == null ? 100 : yes ? pct : 100 - pct;
    const side = yes ? 'que va a pasar.' : 'que no va a pasar.';
    if (up + down <= 1) return ['Abres el debate.', 'Eres el primero en responder. Cuenta por qué lo ves así.'];
    if (share === 50) return ['La afición está partida.', 'Mitad y mitad. Tu razón puede inclinar la balanza.'];
    if (share > 50) return ['Vas con la mayoría.', 'El ' + share + ' % también cree ' + side];
    return ['Vas contra la corriente.', 'Solo el ' + share + ' % piensa como tú. Si aciertas, entras en los Laureles.'];
  }
  const shortTitleOf = t => window.camTakesVitrina?.shortTitle?.(t) || t.title || 'Take';

  // Ficha ya votada (al repasar): resultado, «Comentar» (cuadro aquí mismo) y «Siguiente Take».
  function afterVote(t, n, yes) {
    const id = String(t.id);
    const count = state.replies.get(id) || 0;
    const c = state.compose && state.compose.id === id ? state.compose : null;
    const box = make('div', 'cam-tk-after');
    const next = make('button', 'cam-tk-next', 'Siguiente Take ›');
    next.type = 'button';
    next.addEventListener('click', e => skipTop(e.detail === 0));
    const hasNext = n > 1;

    if (c && !c.done) {
      const form = make('div', 'cam-tk-compose');
      const label = make('label', 'cam-tk-sr', 'Tu comentario');
      const field = make('textarea', 'cam-tk-compose-field');
      field.id = 'camTkComment'; label.htmlFor = field.id;
      field.rows = 3; field.maxLength = 900;
      field.placeholder = yes ? 'Va a pasar porque…' : 'No va a pasar porque…';
      field.value = state.drafts.get(id) || '';
      field.addEventListener('input', () => {
        state.drafts.set(id, field.value);
        field.style.height = 'auto';
        field.style.height = Math.min(field.scrollHeight, 220) + 'px';
      });
      const row = make('div', 'cam-tk-compose-row');
      const cancel = make('button', 'cam-tk-compose-cancel', 'Cancelar');
      const send = make('button', 'cam-tk-compose-send', c.posting ? 'Publicando…' : 'Publicar');
      cancel.type = send.type = 'button';
      send.disabled = Boolean(c.posting);
      cancel.addEventListener('click', () => { state.compose = null; state.focusAfter = '.cam-tk-card.is-top .cam-tk-comment-btn'; render(); });
      send.addEventListener('click', () => postComment(t, field, send));
      field.addEventListener('keydown', e => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); postComment(t, field, send); }
        if (e.key === 'Escape') { e.preventDefault(); cancel.click(); }
      });
      row.append(cancel, send);
      form.append(label, field, row);
      if (c.error) {
        const err = make('p', 'cam-tk-compose-note is-error', c.error);
        err.setAttribute('role', 'alert');
        form.append(err);
      }
      box.append(form);
      if (hasNext) { next.classList.add('is-quiet'); box.append(next); }
      return box;
    }

    const actions = make('div', 'cam-tk-after-row' + (hasNext ? '' : ' is-single'));
    const done = c && c.done;
    const comment = make('button', 'cam-tk-comment-btn');
    comment.type = 'button';
    comment.append(make('span', null, done ? 'Comentarios' : 'Comentar'));
    if (count) comment.append(make('span', 'cam-tk-comment-count', count));
    comment.setAttribute('aria-label', (done ? 'Ver comentarios' : 'Comentar') + (count ? ' (' + count + ')' : ''));
    comment.addEventListener('click', () => {
      if (done) { openTake(t); return; }
      state.compose = { id, posting: false, error: '' };
      state.focusAfter = '#camTkComment';
      render();
    });
    actions.append(comment);
    if (hasNext) actions.append(next);
    if (done) {
      const ok = make('p', 'cam-tk-compose-note', 'Tu comentario ya está en la conversación.');
      ok.setAttribute('role', 'status');
      box.append(ok);
    }
    box.append(actions);
    return box;
  }

  // Opinar antes de votar (opcional): se publica en la conversación junto con el voto.
  const PENCIL = 'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4';
  const CHEVRON = 'M9 5l7 7-7 7';
  function opinion(t, top) {
    const id = String(t.id);
    const box = make('div', 'cam-tk-opinion');
    const draft = state.drafts.get(id) || '';
    if (top && (state.opinion === id || draft)) {
      const label = make('label', 'cam-tk-sr', 'Por qué lo ves así (opcional, se publica con tu voto)');
      const field = make('textarea', 'cam-tk-opinion-field');
      field.id = 'camTkOpinion'; label.htmlFor = field.id;
      field.rows = 2; field.maxLength = 900;
      field.placeholder = 'Cuenta por qué lo ves así…';
      field.value = draft;
      const grow = () => { field.style.height = 'auto'; field.style.height = Math.min(field.scrollHeight, 168) + 'px'; };
      field.addEventListener('input', () => { state.drafts.set(id, field.value); grow(); });
      field.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || field.value.trim()) return;
        e.preventDefault();
        state.opinion = null; state.drafts.delete(id);
        const fresh = opinion(t, true);
        box.replaceWith(fresh);
        fresh.querySelector('button')?.focus();
      });
      requestAnimationFrame(grow);
      box.append(label, field, make('p', 'cam-tk-opinion-note', 'Se publica en la conversación con tu voto.'));
      return box;
    }
    const open = make('button', 'cam-tk-opinion-open');
    open.type = 'button';
    const label = make('span', null, 'Añade tu razón ');
    label.append(make('span', 'cam-tk-optional', '(opcional)'));
    open.append(icon(PENCIL, 18), label, icon(CHEVRON, 18));
    if (top) open.addEventListener('click', () => {
      state.opinion = id;
      const fresh = opinion(t, true);
      box.replaceWith(fresh);
      fresh.querySelector('textarea')?.focus();
    });
    box.append(open);
    return box;
  }

  const SPORT_ICON = {
    nfl: 'M4 20C0 16 6 3 17 3Q21 3 21 7C21 17 8 24 4 20ZM8 16l8-8M8.5 12.5l3 3M11 10l3 3M13.5 7.5l3 3',
    futbol: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7l5 3-2 6H9l-2-6zM12 7V2M17 10l4-1M15 16l3 4M9 16l-3 4M7 10 3 9',
    otros: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H3q0 6 5 6M17 6h4q0 6-5 6M12 14v6M8 20h8'
  };
  function ticketHeader(t) {
    const row = make('div', 'cam-tk-card-top');
    const by = make('span', 'cam-tk-by');
    by.append(make('span', 'cam-tk-avatar', (t.author || '?').charAt(0).toUpperCase()), make('span', null, '@' + (t.author || 'aficionado')));
    const sport = make('span', 'cam-tk-league');
    sport.append(icon(SPORT_ICON[sportOf(t)], 23), make('span', null, league(t)));
    row.append(by, sport);
    return row;
  }

  // Una ficha del mazo. depth 0 = la de arriba; 1 y 2 asoman detrás (sin poder tocarlas).
  function face(t, n, depth) {
    const top = depth === 0, voted = votedTake(t);
    const card = make('article', 'cam-tk-card ' + (top ? 'is-top' : 'is-under') + (voted ? ' is-voted' : ''));
    if (!top) {
      card.dataset.depth = String(depth);
      card.setAttribute('aria-hidden', 'true');
      card.inert = true;
    }
    card.classList.add('is-ticket');
    card.dataset.sport = sportOf(t);
    const quote = make('div', 'cam-tk-quote');
    const line = make('div', 'cam-tk-quote-line');
    const mark = make('span', 'cam-tk-quote-mark', '“');
    mark.setAttribute('aria-hidden', 'true');
    line.append(mark);
    const v = vitrina();
    const match = v?.deckMatch?.(t, context());
    if (match) line.append(match);
    quote.append(line, titleButton(t, 'cam-tk-card-title', v?.deckMatch ? shortTitleOf(t) : null));
    const cut = make('div', 'cam-tk-perforation');
    cut.setAttribute('aria-hidden', 'true');
    card.append(ticketHeader(t), quote, cut);
    const body = make('div', 'cam-tk-card-body');

    if (voted) {
      const yes = Number(t.my_vote) === 1;
      const pct = pctOf(t);
      const reveal = make('div', 'cam-tk-reveal');
      const legend = make('div', 'cam-tk-reveal-legend');
      legend.append(make('span', 'is-yes', 'Va a pasar ' + (pct ?? 0) + ' %'), make('span', 'is-no', (pct == null ? 0 : 100 - pct) + ' % No'));
      const said = make('div', 'cam-tk-said');
      const [headline, line] = sideLine(t, yes);
      said.append(make('p', 'cam-tk-said-head', headline), make('p', 'cam-tk-reveal-text', line));
      reveal.append(make('p', 'cam-tk-reveal-mine ' + (yes ? 'is-yes' : 'is-no'), 'Dijiste: ' + (yes ? 'Va a pasar' : 'No va a pasar')), legend, bar(pct, 'is-big'), said);
      body.append(reveal);
      reveal.append(afterVote(t, n, yes));
    } else {
      body.append(opinion(t, top));
      const choices = make('div', 'cam-tk-choices');
      const no = make('button', 'cam-tk-choice is-no', 'No va a pasar');
      const yes = make('button', 'cam-tk-choice is-yes', 'Va a pasar');
      no.prepend(icon('M5 5l14 14M19 5 5 19', 20));
      yes.prepend(icon('M3 12l6 6L21 5', 22));
      no.type = yes.type = 'button';
      if (top) {
        no.addEventListener('click', e => vote(t, -1, card, { keyboard: e.detail === 0 }));
        yes.addEventListener('click', e => vote(t, 1, card, { keyboard: e.detail === 0 }));
      }
      choices.append(no, yes);
      const foot = make('div', 'cam-tk-card-foot');
      const tip = make('p', 'cam-tk-swipe-tip');
      tip.setAttribute('aria-hidden', 'true');
      tip.append(icon('M2 12h20M7 7l-5 5 5 5M17 7l5 5-5 5', 22), 'Desliza para votar');
      foot.append(tip);
      if (n > 1) {
        const skip = make('button', 'cam-tk-skip', 'Saltar');
        skip.append(icon(CHEVRON, 18));
        skip.type = 'button';
        if (top) skip.addEventListener('click', e => skipTop(e.detail === 0));
        foot.append(skip);
      }
      body.append(choices, foot);
    }
    card.append(body);
    if (top) {
      const admin = adminSeal(t, false, true);
      if (admin) body.append(admin);
      if (voted) swipeable(card, (dir, o) => skipTop(false, dir, o), false);
      else {
        swipeable(card, (dir, o) => vote(t, dir, card, o), true);
        swipeHint(card);
      }
    }
    return card;
  }

  // Ya no queda nada por decidir.
  function endCard(total) {
    const card = make('article', 'cam-tk-card is-top is-end' + (state.flew ? ' is-arriving' : ''));
    const body = make('div', 'cam-tk-card-body');
    body.append(make('p', 'cam-tk-end-kicker', 'Al día'),
      make('p', 'cam-tk-end-title', total === 1 ? 'Ya dijiste lo tuyo.' : 'Ya dijiste lo tuyo en los ' + total + '.'),
      make('p', 'cam-tk-reveal-text', 'Cuando alguien publique un Take nuevo, aparecerá aquí. ¿Ves venir algo que nadie dice?'));
    const row = make('div', 'cam-tk-after-row');
    const again = make('button', 'cam-tk-comment-btn', 'Ver mis votos');
    const pub = make('button', 'cam-tk-next', 'Publicar mi Take');
    again.type = pub.type = 'button';
    again.addEventListener('click', () => { state.review = true; state.index = 0; renderDeck(); root.querySelector('.cam-tk-card.is-top .cam-tk-card-title')?.focus({ preventScroll: true }); });
    pub.addEventListener('click', publish);
    row.append(again, pub);
    body.append(make('span', 'cam-tk-card-grow'), row);
    card.append(body);
    return card;
  }

  // «Tu voto»: debajo del mazo, con el resultado y «Comentar» (abre la conversación).
  const CHECK = 'M5 12.5l4.5 4.5L19 7.5';
  const CROSS = 'M7 7l10 10M17 7L7 17';
  function receipt() {
    const lv = state.lastVote;
    if (!lv) return null;
    const t = lv.t, yes = lv.value === 1, id = String(t.id), failed = lv.voteState === 'error';
    const box = make('section', 'cam-tk-receipt ' + (failed ? 'is-error' : yes ? 'is-yes' : 'is-no'));
    if (state.receiptNew) { box.classList.add('is-new'); state.receiptNew = false; }
    box.setAttribute('aria-label', 'Tu voto');
    const mark = make('span', 'cam-tk-receipt-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.append(icon(failed ? CROSS : yes ? CHECK : CROSS, 18));
    const text = make('div', 'cam-tk-receipt-text');
    const live = make('p', 'cam-tk-receipt-head');
    live.setAttribute('role', 'status');
    if (failed) {
      live.textContent = 'No se guardó tu voto. El Take volvió arriba para que lo intentes otra vez.';
      text.append(live);
      box.append(mark, text);
      return box;
    }
    live.append('Dijiste ', make('b', null, yes ? 'Va a pasar' : 'No va a pasar'), ' · ' + sideLine(t, yes)[0].replace(/\.$/, ''));
    text.append(live, make('p', 'cam-tk-receipt-take', shortTitleOf(t)));
    const pct = pctOf(t);
    if (lv.commentState) {
      const note = { sending: 'Publicando tu opinión…', ok: 'Tu opinión ya está en la conversación.', error: 'No se pudo publicar tu opinión. Te la guardamos para que lo intentes.' }[lv.commentState];
      text.append(make('p', 'cam-tk-receipt-note' + (lv.commentState === 'error' ? ' is-error' : ''), note));
    }
    const row = make('div', 'cam-tk-receipt-row');
    const meter = make('div', 'cam-tk-receipt-meter');
    meter.append(bar(pct), make('span', 'cam-tk-receipt-pct', (pct ?? 0) + ' % sí'));
    const posted = lv.commentState === 'ok';
    const count = state.replies.get(id) || 0;
    const btn = make('button', 'cam-tk-receipt-btn');
    btn.type = 'button';
    btn.append(make('span', null, posted ? 'Ver' : 'Comentar'));
    if (count) btn.append(make('span', 'cam-tk-comment-count', count));
    btn.setAttribute('aria-label', (posted ? 'Ver la conversación' : 'Comentar') + (count ? ' (' + count + ' comentarios)' : ''));
    btn.addEventListener('click', () => {
      openTake(t, posted ? {} : { focusComposer: true });
      const draft = state.drafts.get(id);
      if (!posted && draft) setTimeout(() => {
        const f = document.getElementById('aeDiscussionText');
        if (f && !f.value) { f.value = draft; f.dispatchEvent(new Event('input', { bubbles: true })); }
      }, 80);
    });
    row.append(meter, btn);
    text.append(row);
    box.append(mark, text);
    return box;
  }
  function refreshReceipt() {
    if (state.busy) return;
    const old = root.querySelector('.cam-tk-deck .cam-tk-receipt');
    const fresh = receipt();
    if (old && fresh) old.replaceWith(fresh);
  }

  // El mazo: los Takes por decidir (no los propios), primero los que aún no votaste.
  function computeDeck() {
    const time = t => decides(t)?.getTime() ?? Infinity;
    return state.takes.filter(t => inSport(t) && status(t) === 'open' && !(state.me && t.author_id === state.me))
      .sort((a, b) => (votedTake(a) - votedTake(b)) || (time(a) - time(b)) || (new Date(b.created_at) - new Date(a.created_at)));
  }
  // Cuántas fichas dan la vuelta: las que faltan por votar (o todas al repasar).
  const cycleLength = deck => state.review ? deck.length : deck.filter(t => !votedTake(t)).length;
  function deckSection(deck) {
    const wrap = make('section', 'cam-tk-deck');
    wrap.setAttribute('aria-label', 'Takes que se deciden pronto');
    if (!deck.length) {
      const empty = make('div', 'cam-tk-empty');
      empty.append(make('p', 'cam-tk-empty-text', state.sport === 'otros'
        ? 'Aquí todavía nadie ha dicho nada. El primero que lo diga se queda con la fecha.'
        : 'No hay Takes por decidir ahora mismo. Di tú lo que ves venir.'));
      const b = make('button', 'cam-tk-cta', 'Publicar mi Take');
      b.type = 'button'; b.addEventListener('click', publish);
      empty.append(b);
      wrap.append(empty);
      const r = receipt();
      if (r) wrap.append(r);
      return wrap;
    }
    const pending = deck.filter(t => !votedTake(t)).length;
    if (!pending && !state.review) state.index = 0;
    const n = cycleLength(deck);
    if (state.index >= n) state.index = 0;
    const order = [];
    for (let k = 0; k < Math.min(3, n); k++) order.push(deck[(state.index + k) % n]);
    const head = make('div', 'cam-tk-progress');
    // Sin texto a la vista (21 dic 2026): solo los puntos; la cuenta queda para los lectores de pantalla.
    head.append(make('span', 'cam-tk-sr', pending
      ? (pending === 1 ? 'Te falta 1 por decidir' : 'Te faltan ' + pending + ' por decidir')
      : state.review ? 'Repasando tus votos' : (deck.length === 1 ? 'Ya votaste el único' : 'Ya votaste los ' + deck.length)));
    const dots = make('span', 'cam-tk-dots');
    dots.setAttribute('aria-hidden', 'true');
    deck.slice(0, 14).forEach(t => dots.append(make('span', 'cam-tk-dot' + (order[0] === t ? ' is-now' : votedTake(t) ? ' is-done' : ''))));
    head.append(dots);
    const stack = make('div', 'cam-tk-stack');
    if (!n) stack.append(endCard(deck.length));
    else {
      for (let k = order.length - 1; k >= 1; k--) {
        const under = face(order[k], n, k);
        if (state.flew && k === order.length - 1) under.classList.add('is-entering');
        stack.append(under);
      }
      stack.append(face(order[0], n, 0));
    }
    wrap.append(head, stack);
    const r = receipt();
    if (r) wrap.append(r);
    return wrap;
  }
  // Solo el mazo (al votar o saltar): el resto de la página no se toca.
  function renderDeck() {
    const old = root.querySelector(':scope > .cam-tk-deck');
    if (!old || state.view !== 'takes' || !state.loaded) { render(); return; }
    old.replaceWith(deckSection(computeDeck()));
  }

  function verdictBlock(sealed) {
    const counted = sealed.filter(t => { const { up, down } = votes(t); return up !== down; });
    const ok = counted.filter(t => { const { up, down } = votes(t); const hit = verdictOf(t).outcome === 'hit'; return (up > down) === hit; }).length;
    const box = make('section', 'cam-tk-verdict');
    box.setAttribute('aria-labelledby', 'camTkVerdictTitle');
    box.append(make('p', 'cam-tk-kicker', 'El veredicto'));
    const h = make('h2', 'cam-tk-verdict-title');
    h.id = 'camTkVerdictTitle';
    if (!counted.length) {
      h.textContent = 'Todavía no hay Takes sellados.';
      box.append(h, make('p', 'cam-tk-note', 'Cuando llega la fecha de un Take, queda sellado: se cumplió o no. Aquí verás cuántas veces acertó la mayoría.'));
      return box;
    }
    h.append('La mayoría acertó ', make('em', null, ok + ' de ' + counted.length + '.'));
    box.append(h);
    if (counted.length <= 60) {
      const dots = make('div', 'cam-tk-verdict-dots');
      dots.setAttribute('role', 'img');
      dots.setAttribute('aria-label', ok + ' aciertos de la mayoría y ' + (counted.length - ok) + ' fallos');
      for (let i = 0; i < counted.length; i++) dots.append(make('span', i < ok ? 'is-ok' : 'is-bad'));
      box.append(dots);
    }
    const bad = counted.length - ok;
    box.append(make('p', 'cam-tk-note', bad
      ? 'En ' + bad + (bad === 1 ? ' Take' : ' Takes') + ' la afición se equivocó. Por eso vale la pena decirlo antes que nadie.'
      : 'La afición no ha fallado todavía. ¿Te atreves a llevarle la contraria?'));
    return box;
  }

  function sealedList(kind, items) {
    if (!items.length) return null;
    const hit = kind === 'hit';
    const box = make('section', 'cam-tk-list ' + (hit ? 'is-hit' : 'is-miss'));
    const id = hit ? 'camTkLaurels' : 'camTkFallen';
    box.setAttribute('aria-labelledby', id);
    const head = make('div', 'cam-tk-list-head');
    head.append(icon(hit ? LAUREL : COLUMN, 22));
    const h = make('h2', 'cam-tk-list-title', hit ? 'Laureles' : 'Columnas caídas');
    h.id = id;
    head.append(h, make('span', 'cam-tk-list-sub', hit ? 'nadie le creyó y pasó' : 'todos lo creían'));
    box.append(head);
    const list = make('ol', 'cam-tk-items');
    for (const t of items) {
      const v = verdictOf(t), pct = pctOf(t);
      const li = make('li', 'cam-tk-item');
      li.append(titleButton(t, 'cam-tk-item-title'));
      const meta = make('p', 'cam-tk-item-meta');
      if (v.score) meta.append(make('b', null, v.score), ' · ');
      meta.append((pct == null ? 'sin votos' : (pct < 50 ? 'solo el ' : 'el ') + pct + ' % lo creía') + ' · @' + (t.author || 'aficionado'));
      li.append(meta);
      const admin = adminSeal(t, true);
      if (admin) li.append(admin);
      list.append(li);
    }
    box.append(list);
    return box;
  }

  // «Esperan tu veredicto» (21 dic 2026): como las filas, con el partido en pequeño, el Take sin
  // la fecha y dos botones claros. Los controles de sellar de los admins siguen debajo.
  function waitingList(items) {
    if (!items.length) return null;
    const v = vitrina();
    const box = make('section', 'cam-tk-waiting');
    box.setAttribute('aria-labelledby', 'camTkWaiting');
    const head = make('div', 'cam-tk-waiting-head');
    const h = make('h2', 'cam-tk-list-title', 'Esperan tu veredicto');
    h.id = 'camTkWaiting';
    head.append(h, make('p', 'cam-tk-waiting-sub', 'Ya pasó la fecha. ¿Se cumplió?'));
    box.append(head);
    for (const t of items) {
      const verdict = verdictOf(t) || {};
      const item = make('article', 'cam-tk-wait');
      const top = make('div', 'cam-tk-wait-top');
      if (v?.miniMatch) top.append(v.miniMatch(t, context()));
      const words = make('div', 'cam-tk-wait-words');
      words.append(titleButton(t, 'cam-tk-item-title', v?.shortTitle ? v.shortTitle(t) : null));
      const yes = Number(verdict.yes_votes) || 0, no = Number(verdict.no_votes) || 0;
      words.append(make('span', 'cam-tk-wait-meta', ['@' + (t.author || 'aficionado'), whenLabel(t).toLowerCase(), yes + no ? yes + ' sí · ' + no + ' no' : ''].filter(Boolean).join(' · ')));
      top.append(words);
      item.append(top);
      if (!(state.me && state.me === t.author_id)) {
        const row = make('div', 'cam-tk-wait-row');
        const si = make('button', 'cam-tk-wait-btn is-yes', 'Sí, pasó');
        const nope = make('button', 'cam-tk-wait-btn is-no', 'No pasó');
        si.type = nope.type = 'button';
        si.setAttribute('aria-pressed', String(verdict.my_verdict === true));
        nope.setAttribute('aria-pressed', String(verdict.my_verdict === false));
        si.addEventListener('click', () => voteVerdict(t, true, si));
        nope.addEventListener('click', () => voteVerdict(t, false, nope));
        row.append(si, nope);
        item.append(row);
      }
      const admin = adminSeal(t, false);
      if (admin) item.append(admin);
      box.append(item);
    }
    return box;
  }

  // ---------- Pintar ----------
  function header() {
    const head = make('header', 'cam-tk-head');
    const h = make('h1', 'cam-tk-title', '¿Qué crees que solo tú crees?');
    h.id = 'camTakesTitle';
    head.append(h, make('p', 'cam-tk-sub', 'Crea tu Take. Una vez publicado, quedará para la historia.'));
    const b = make('button', 'cam-tk-publish');
    b.type = 'button';
    b.append(icon(PLUS, 16), make('span', null, 'Publicar mi Take'));
    b.addEventListener('click', publish);
    head.append(b);
    const chips = make('div', 'cam-tk-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Deporte');
    for (const [key, label] of CHIPS) {
      const c = make('button', 'cam-tk-chip', label);
      c.type = 'button';
      c.setAttribute('aria-pressed', String(key === state.sport));
      c.addEventListener('click', () => {
        if (state.sport === key) return;
        state.sport = key; state.index = 0; state.review = false; state.compose = null; state.sealOpen = null; state.opinion = null;
        render();
      });
      chips.append(c);
    }
    head.append(chips);
    return head;
  }

  function render() {
    // Con una ficha en el aire o bajo el dedo no se repinta: se hace al terminar.
    if (state.busy || state.dragging) { state.pendingRender = true; return; }
    if (state.view === 'hemeroteca' && state.loaded && vitrina()) {
      root.replaceChildren(...vitrina().hemeroteca(context()));
      root.setAttribute('aria-busy', 'false');
      return;
    }
    const nodes = [header()];
    if (!state.loaded) {
      const sk = make('div', 'cam-tk-skeleton');
      sk.setAttribute('aria-hidden', 'true');
      nodes.push(sk);
      if (state.error) nodes.push(make('p', 'cam-tk-note', 'No se pudieron cargar los Takes. Inténtalo de nuevo en un momento.'));
      root.replaceChildren(...nodes);
      root.setAttribute('aria-busy', String(state.loading));
      return;
    }
    const takes = state.takes.filter(inSport);
    const byStatus = s => takes.filter(t => status(t) === s);
    const time = t => decides(t)?.getTime() ?? Infinity;
    const sealed = byStatus('sealed');
    const laurels = sealed.filter(t => verdictOf(t).outcome === 'hit').sort((a, b) => (pctOf(a) ?? 50) - (pctOf(b) ?? 50)).slice(0, 3);
    const fallen = sealed.filter(t => verdictOf(t).outcome === 'miss').sort((a, b) => (pctOf(b) ?? 50) - (pctOf(a) ?? 50)).slice(0, 3);
    const waiting = byStatus('waiting').sort((a, b) => time(b) - time(a)).slice(0, isAdmin() ? 12 : 3);

    // El veredicto ya no va suelto bajo el mazo: lo dice la entrada a La Hemeroteca (21 dic 2026).
    nodes.push(deckSection(computeDeck()));
    if (!vitrina()) nodes.push(verdictBlock(sealed));
    const v = vitrina();
    const showcase = v ? v.rows(context()) : [sealedList('hit', laurels), sealedList('miss', fallen)];
    // Orden (21 dic 2026): Laureles → Columnas → Esperan → Hemeroteca → «Se está debatiendo» al final.
    for (const block of [...showcase, waitingList(waiting), v ? v.entry(context()) : null, v?.debates ? v.debates(context()) : null]) if (block) nodes.push(block);
    const keep = document.activeElement && root.contains(document.activeElement) ? document.activeElement.className : null;
    root.replaceChildren(...nodes);
    root.setAttribute('aria-busy', 'false');
    if (keep && /cam-tk-chip/.test(keep)) root.querySelector('.cam-tk-chip[aria-pressed="true"]')?.focus({ preventScroll: true });
    const target = state.focusAfter || (keep && /cam-tk-compose-field/.test(keep) ? '#camTkComment' : keep && /cam-tk-opinion-field/.test(keep) ? '#camTkOpinion' : null);
    state.focusAfter = null;
    const el = target && root.querySelector(target);
    if (el) {
      el.focus({ preventScroll: true });
      if (el.tagName === 'TEXTAREA') { const n = el.value.length; el.setSelectionRange(n, n); el.scrollIntoView({ block: 'nearest' }); }
    }
  }

  function show() {
    root.hidden = false;
    state.view = history.state?.camHemeroteca && vitrina() ? 'hemeroteca' : 'takes';
    if (!state.loaded) render();
    load(false);
  }

  document.addEventListener('ae:takes-updated', event => {
    if (event?.detail?.source === 'oraculo') return;
    state.last = 0;
    if (!root.hidden) load(true);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !root.hidden) load(false); });

  // isOpen, isEditorial y shortTitle: también los usa el boleto de Inicio y de Hoy (cam-take-boleto.js);
  // isMemory, la conversación de cada Take (ae-take-replies.js).
  window.camTakesOraculo = Object.freeze({ isOpen: t => status(t) === 'open', isEditorial, isMemory, shortTitle: shortTitleOf, show, reload: () => load(true), openHemeroteca, _state: state });
  // Si la página ya abrió en Takes (?s=takes) antes de este script, se pinta ahora.
  if (document.body.classList.contains('cam-is-takes')) show();
})();
