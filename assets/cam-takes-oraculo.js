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
   «Comentar» y «Siguiente Take ›». Los botones siguen para quien no quiera deslizar. */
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
    replies: new Map(), drafts: new Map(), compose: null, reveal: null, focusAfter: null, sealOpen: null, view: 'takes' };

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
  function status(t) {
    if (state.verdicts.get(String(t.id))?.outcome) return 'sealed';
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
    }
    if (state.loaded) countReplies();
  }
  // Cuántos comentarios tiene cada Take del mazo (para «Comentar · n»). No bloquea el mazo.
  async function countReplies() {
    const c = client();
    if (!c || typeof window.camTakeReplyCounts !== 'function') return;
    const ids = state.takes.filter(t => status(t) === 'open').map(t => t.id);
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
  async function answer(t, value, button, viaKeyboard) {
    const user = await signedIn();
    if (!user) return false;
    if (user.id === t.author_id) return false;
    button.disabled = true;
    try {
      const r = await client().rpc('ae_vote_free_take', { p_take_id: t.id, p_value: value });
      if (r.error) throw r.error;
      const before = Number(t.my_vote) || 0, after = Number(r.data) || 0;
      if (before === 1) t.upvotes = Math.max(0, Number(t.upvotes) - 1);
      if (before === -1) t.downvotes = Math.max(0, Number(t.downvotes) - 1);
      if (after === 1) t.upvotes = Number(t.upvotes) + 1;
      if (after === -1) t.downvotes = Number(t.downvotes) + 1;
      t.my_vote = after;
      state.answered = { id: String(t.id), value: after || value, fresh: before === 0 };
      state.compose = null; state.reveal = String(t.id); state.showAfter = true;
      if (viaKeyboard) state.focusAfter = '.cam-tk-comment-btn';
      render();
      document.dispatchEvent(new CustomEvent('ae:takes-updated', { detail: { source: 'oraculo', takeId: t.id } }));
      return true;
    } catch (e) {
      window.alert(e?.message || 'No se pudo guardar tu respuesta.');
      button.disabled = false;
      return false;
    }
  }

  // ---------- Deslizar la ficha (como Tinder) ----------
  // Derecha = «Va a pasar», izquierda = «No va a pasar». Solo gestos claramente de lado:
  // si el dedo va más hacia arriba o abajo, la página se desplaza como siempre.
  const SWIPE_SHARE = 0.3;            // fracción del ancho de la ficha para votar
  const SWIPE_FLICK = 0.55;           // px/ms de un gesto rápido (y al menos 40 px)
  const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const SWIPED_KEY = 'cam_takes_swiped_v1', HINT_KEY = 'cam_takes_swipe_hint_v1';
  function swipeable(card, t, noButton, yesButton) {
    card.classList.add('is-swipe');
    card.setAttribute('data-cam-no-swipe', '');   // no cambia de apartado (cam-section-swipe.js)
    const stampYes = make('span', 'cam-tk-swipe-stamp is-yes', 'Va a pasar');
    const stampNo = make('span', 'cam-tk-swipe-stamp is-no', 'No va a pasar');
    stampYes.setAttribute('aria-hidden', 'true'); stampNo.setAttribute('aria-hidden', 'true');
    card.append(stampYes, stampNo);
    let start = null, dx = 0, dragging = false, moved = false, busy = false;
    const paint = x => {
      const k = Math.min(1, Math.abs(x) / Math.max(1, card.offsetWidth * SWIPE_SHARE));
      card.style.transform = reduceMotion() ? '' : 'translateX(' + x + 'px) rotate(' + (x / 22).toFixed(2) + 'deg)';
      stampYes.style.opacity = x > 0 ? k.toFixed(2) : '0';
      stampNo.style.opacity = x < 0 ? k.toFixed(2) : '0';
      card.classList.toggle('is-past', k >= 1);
    };
    const settle = () => {
      card.classList.add('is-settling');
      paint(0);
      setTimeout(() => { card.classList.remove('is-settling', 'is-past'); if (!dragging) card.style.transform = ''; }, 260);
    };
    card.addEventListener('pointerdown', e => {
      if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest('textarea, input, select, a, .cam-tk-admin')) return;
      start = { x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId };
      dx = 0; dragging = false; moved = false;
    });
    card.addEventListener('pointermove', e => {
      if (!start || e.pointerId !== start.id) return;
      const mx = e.clientX - start.x, my = e.clientY - start.y;
      if (!dragging) {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
        if (Math.abs(my) >= Math.abs(mx)) { start = null; return; }
        dragging = true; moved = true;
        try { card.setPointerCapture(e.pointerId); } catch {}
        card.classList.add('is-dragging');
      }
      dx = mx;
      paint(dx);
      e.preventDefault();
    });
    const finish = async e => {
      if (!start || e.pointerId !== start.id) return;
      const speed = Math.abs(dx) / Math.max(1, performance.now() - start.at);
      start = null;
      card.classList.remove('is-dragging');
      if (!dragging) return;
      dragging = false;
      const pass = e.type === 'pointerup' && (Math.abs(dx) >= card.offsetWidth * SWIPE_SHARE || (speed >= SWIPE_FLICK && Math.abs(dx) >= 40));
      if (!pass) { settle(); return; }
      const value = dx > 0 ? 1 : -1;
      busy = true;
      try { localStorage.setItem(SWIPED_KEY, '1'); } catch {}
      // La ficha se va un poco hacia ese lado con el sello puesto mientras se guarda el voto.
      card.classList.add('is-settling');
      card.style.transform = reduceMotion() ? '' : 'translateX(' + value * Math.round(card.offsetWidth * 0.42) + 'px) rotate(' + value * 7 + 'deg)';
      (value === 1 ? stampYes : stampNo).style.opacity = '1';
      const ok = await answer(t, value, value === 1 ? yesButton : noButton, false);
      if (!ok && card.isConnected) { busy = false; settle(); }
    };
    card.addEventListener('pointerup', finish);
    card.addEventListener('pointercancel', finish);
    // Si hubo arrastre, el toque no abre el Take ni pulsa un botón.
    card.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); e.stopPropagation(); } }, true);
  }
  // Una vez al día en pantallas táctiles, hasta que la persona deslice: la ficha amaga a cada lado.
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
      if (!card.isConnected || root.hidden || card.classList.contains('is-dragging')) return;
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
  const openTake = t => window.aeTakeReplies?.open?.(t);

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
      setSport: key => { state.sport = key; state.index = 0; state.answered = null; state.compose = null; state.sealOpen = null; render(); },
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
  function titleButton(t, cls) {
    const b = make('button', cls, t.title || 'Ver Take');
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

  // Después de responder: «Comentar» o «Siguiente Take». Comentar abre el cuadro aquí mismo.
  function afterVote(t, deck, answered, mine, yes) {
    const id = String(t.id);
    const count = state.replies.get(id) || 0;
    const c = state.compose && state.compose.id === id ? state.compose : null;
    const box = make('div', 'cam-tk-after');
    const goNext = () => {
      // Un Take recién respondido pasa al final del mazo: el siguiente ocupa su sitio.
      const slides = answered && state.answered.fresh;
      state.answered = null; state.compose = null; state.sealOpen = null;
      state.index = slides ? state.index : state.index + 1;
      render();
      root.querySelector('.cam-tk-card-title')?.focus({ preventScroll: true });
    };
    const next = make('button', 'cam-tk-next', 'Siguiente Take ›');
    next.type = 'button';
    next.addEventListener('click', goNext);
    const hasNext = deck.length > 1;

    if (c && !c.done) {
      const form = make('div', 'cam-tk-compose');
      const label = make('label', 'cam-tk-sr', 'Tu comentario');
      const field = make('textarea', 'cam-tk-compose-field');
      field.id = 'camTkComment'; label.htmlFor = field.id;
      field.rows = 3; field.maxLength = 900;
      field.placeholder = mine ? 'Responde a la afición…' : yes ? 'Va a pasar porque…' : 'No va a pasar porque…';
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
      cancel.addEventListener('click', () => { state.compose = null; state.focusAfter = '.cam-tk-comment-btn'; render(); });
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
    comment.append(make('span', null, done || mine ? 'Comentarios' : 'Comentar'));
    if (count) comment.append(make('span', 'cam-tk-comment-count', count));
    comment.setAttribute('aria-label', (done || mine ? 'Ver comentarios' : 'Comentar') + (count ? ' (' + count + ')' : ''));
    comment.addEventListener('click', () => {
      if (done || mine) { openTake(t); return; }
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

  function deckCard(deck) {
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
      return wrap;
    }
    if (state.index >= deck.length) state.index = 0;
    const t = deck[state.index];
    const head = make('div', 'cam-tk-progress');
    head.append(make('span', 'cam-tk-progress-text', (state.index + 1) + ' de ' + deck.length + ' por decidir'));
    const dots = make('span', 'cam-tk-dots');
    dots.setAttribute('aria-hidden', 'true');
    deck.slice(0, 14).forEach((_, i) => dots.append(make('span', 'cam-tk-dot' + (i < state.index ? ' is-done' : i === state.index ? ' is-now' : ''))));
    head.append(dots);
    wrap.append(head);

    const card = make('article', 'cam-tk-card');
    const top = make('div', 'cam-tk-card-top');
    top.append(make('span', 'cam-tk-league', league(t)));
    const when = whenLabel(t);
    if (when) top.append(make('span', 'cam-tk-when', when));
    card.append(top, titleButton(t, 'cam-tk-card-title'));
    const by = make('span', 'cam-tk-by');
    by.append(make('span', 'cam-tk-avatar', (t.author || '?').charAt(0).toUpperCase()), make('span', null, '@' + (t.author || 'aficionado')));
    card.append(by);

    const mine = state.me && state.me === t.author_id;
    const answered = state.answered && state.answered.id === String(t.id);
    const already = (Number(t.my_vote) || 0) !== 0;
    if (answered || mine || already) {
      const pct = pctOf(t);
      const { up, down } = votes(t);
      const reveal = make('div', 'cam-tk-reveal');
      const legend = make('div', 'cam-tk-reveal-legend');
      legend.append(make('span', 'is-yes', 'Va a pasar ' + (pct ?? 0) + ' %'), make('span', 'is-no', (pct == null ? 0 : 100 - pct) + ' % No'));
      reveal.append(legend, bar(pct, 'is-big'));
      if (state.reveal === String(t.id)) { reveal.classList.add('is-new'); state.reveal = null; }
      const said = make('div', 'cam-tk-said');
      said.setAttribute('role', 'status');
      const yes = !mine && (answered ? state.answered.value : Number(t.my_vote)) === 1;
      const total = up + down;
      let headline, line;
      if (mine) {
        headline = 'Es tu Take.';
        line = total ? up + (up === 1 ? ' lo apoya y ' : ' lo apoyan y ') + down + (down === 1 ? ' lo cuestiona.' : ' lo cuestionan.') : 'Aún nadie ha votado.';
      } else {
        const share = pct == null ? 100 : yes ? pct : 100 - pct;
        const side = yes ? 'que va a pasar.' : 'que no va a pasar.';
        if (total <= 1) { headline = 'Abres el debate.'; line = 'Eres el primero en responder. Cuenta por qué lo ves así.'; }
        else if (share === 50) { headline = 'La afición está partida.'; line = 'Mitad y mitad. Tu razón puede inclinar la balanza.'; }
        else if (share > 50) { headline = 'Vas con la mayoría.'; line = 'El ' + share + ' % también cree ' + side; }
        else { headline = 'Vas contra la corriente.'; line = 'Solo el ' + share + ' % piensa como tú. Si aciertas, entras en los Laureles.'; }
      }
      said.append(make('p', 'cam-tk-said-head', headline), make('p', 'cam-tk-reveal-text', line));
      reveal.append(said);
      reveal.append(afterVote(t, deck, answered, mine, yes));
      card.append(reveal);
    } else {
      const choices = make('div', 'cam-tk-choices');
      const no = make('button', 'cam-tk-choice is-no', 'No va a pasar');
      const yes = make('button', 'cam-tk-choice is-yes', 'Va a pasar');
      no.type = yes.type = 'button';
      no.addEventListener('click', e => answer(t, -1, no, e.detail === 0));
      yes.addEventListener('click', e => answer(t, 1, yes, e.detail === 0));
      choices.append(no, yes);
      card.append(choices);
      const tip = make('p', 'cam-tk-swipe-tip');
      tip.setAttribute('aria-hidden', 'true');
      tip.append(make('span', 'is-no', '‹ No'), make('span', null, 'desliza la ficha'), make('span', 'is-yes', 'Sí ›'));
      card.append(tip);
      if (!mine) { swipeable(card, t, no, yes); swipeHint(card); }
      const skip = make('button', 'cam-tk-skip', 'Saltar');
      skip.type = 'button';
      skip.addEventListener('click', () => { state.index = (state.index + 1) % deck.length; state.sealOpen = null; render(); });
      if (deck.length > 1) card.append(skip);
    }
    const admin = adminSeal(t, false, true);
    if (admin) card.append(admin);
    wrap.append(card);
    return wrap;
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

  function waitingList(items) {
    if (!items.length) return null;
    const box = make('section', 'cam-tk-waiting');
    box.setAttribute('aria-labelledby', 'camTkWaiting');
    const h = make('h2', 'cam-tk-list-title', 'Esperan tu veredicto');
    h.id = 'camTkWaiting';
    box.append(h, make('p', 'cam-tk-note', 'Ya pasó la fecha. ¿Se cumplió? La afición opina y un admin lo sella.'));
    for (const t of items) {
      const v = verdictOf(t) || {};
      const item = make('article', 'cam-tk-wait');
      item.append(titleButton(t, 'cam-tk-item-title'));
      const row = make('div', 'cam-tk-wait-row');
      const yes = Number(v.yes_votes) || 0, no = Number(v.no_votes) || 0;
      row.append(make('span', 'cam-tk-wait-meta', '@' + (t.author || 'aficionado') + (whenLabel(t) ? ' · ' + whenLabel(t).toLowerCase() : '') + (yes + no ? ' · ' + yes + ' sí, ' + no + ' no' : '')));
      if (!(state.me && state.me === t.author_id)) {
        const si = make('button', 'cam-tk-wait-btn is-yes', 'Se cumplió');
        const nope = make('button', 'cam-tk-wait-btn is-no', 'No');
        si.type = nope.type = 'button';
        si.setAttribute('aria-pressed', String(v.my_verdict === true));
        nope.setAttribute('aria-pressed', String(v.my_verdict === false));
        si.addEventListener('click', () => voteVerdict(t, true, si));
        nope.addEventListener('click', () => voteVerdict(t, false, nope));
        row.append(si, nope);
      }
      item.append(row);
      const admin = adminSeal(t, false);
      if (admin) item.append(admin);
      box.append(item);
    }
    return box;
  }

  // ---------- Pintar ----------
  function header() {
    const head = make('header', 'cam-tk-head');
    head.append(make('p', 'cam-tk-kicker', 'El Oráculo · Takes'));
    const h = make('h1', 'cam-tk-title', '¿Va a pasar?');
    h.id = 'camTakesTitle';
    head.append(h, make('p', 'cam-tk-sub', 'Un Take a la vez. Tu respuesta cuenta como apoyar o cuestionar.'));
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
        state.sport = key; state.index = 0; state.answered = null; state.compose = null; state.sealOpen = null;
        render();
      });
      chips.append(c);
    }
    head.append(chips);
    return head;
  }

  function render() {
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
    const open = byStatus('open').filter(t => !(state.me && t.author_id === state.me) || (state.answered && state.answered.id === String(t.id)));
    const time = t => decides(t)?.getTime() ?? Infinity;
    // Primero los que aún no respondiste; dentro, los que se deciden antes.
    const answeredId = state.answered?.id;
    const deck = open.slice().sort((a, b) => {
      const va = (Number(a.my_vote) || 0) !== 0 && String(a.id) !== answeredId, vb = (Number(b.my_vote) || 0) !== 0 && String(b.id) !== answeredId;
      return (va - vb) || (time(a) - time(b)) || (new Date(b.created_at) - new Date(a.created_at));
    });
    if (answeredId) {
      const at = deck.findIndex(t => String(t.id) === answeredId);
      if (at >= 0) state.index = at;
    }
    const sealed = byStatus('sealed');
    const laurels = sealed.filter(t => verdictOf(t).outcome === 'hit').sort((a, b) => (pctOf(a) ?? 50) - (pctOf(b) ?? 50)).slice(0, 3);
    const fallen = sealed.filter(t => verdictOf(t).outcome === 'miss').sort((a, b) => (pctOf(b) ?? 50) - (pctOf(a) ?? 50)).slice(0, 3);
    const waiting = byStatus('waiting').sort((a, b) => time(b) - time(a)).slice(0, isAdmin() ? 12 : 3);

    nodes.push(deckCard(deck), verdictBlock(sealed));
    const v = vitrina();
    const showcase = v ? v.rows(context()) : [sealedList('hit', laurels), sealedList('miss', fallen)];
    for (const block of [...showcase, waitingList(waiting), v ? v.entry(context()) : null]) if (block) nodes.push(block);
    const keep = document.activeElement && root.contains(document.activeElement) ? document.activeElement.className : null;
    root.replaceChildren(...nodes);
    root.setAttribute('aria-busy', 'false');
    if (keep && /cam-tk-chip/.test(keep)) root.querySelector('.cam-tk-chip[aria-pressed="true"]')?.focus({ preventScroll: true });
    const target = state.focusAfter || (keep && /cam-tk-compose-field/.test(keep) ? '#camTkComment' : null);
    state.focusAfter = null;
    const el = target && root.querySelector(target);
    if (el) {
      el.focus({ preventScroll: true });
      if (el.tagName === 'TEXTAREA') { const n = el.value.length; el.setSelectionRange(n, n); el.scrollIntoView({ block: 'nearest' }); }
    }
    // Recién respondido: que «Comentar» y «Siguiente» queden a la vista (no bajo la barra de abajo).
    if (state.showAfter) {
      state.showAfter = false;
      const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      root.querySelector('.cam-tk-after')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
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

  window.camTakesOraculo = Object.freeze({ show, reload: () => load(true), openHemeroteca, _state: state });
  // Si la página ya abrió en Takes (?s=takes) antes de este script, se pinta ahora.
  if (document.body.classList.contains('cam-is-takes')) show();
})();
