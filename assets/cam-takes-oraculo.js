/* CAM SPORTS · Sección Takes «El Oráculo» (18 dic 2026, pedido de Eduard).
   Ocupa el lugar de Actualidad en la barra (?s=takes). Un Take a la vez:
   «Lo firmo» / «Burrada» cuenta como apoyar / cuestionar (ae_vote_free_take).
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

   21 dic 2026 (pedido de Eduard, «más visual»): Laureles y Columnas caídas, «Se está
   debatiendo» y «La Hemeroteca» (todos los Takes con buscador y filtros) viven en
   assets/cam-takes-vitrina.js; aquí solo se le pasa el contexto.

   21 dic 2026 (pedido de Eduard, «como en Tinder»): la ficha del mazo se desliza. A la
   derecha = «Lo firmo», a la izquierda = «Burrada» (con un sello que aparece al
   arrastrar); soltarla pasado el punto vota y la ficha muestra el resultado con
   «Comentar» y «Siguiente Take ›». Los botones siguen para quien no quiera deslizar.

   21 dic 2026 (pedido de Eduard, «que sea fluido» y «que puedan comentar antes»): mazo de
   verdad, con las dos fichas siguientes asomando detrás. El voto es inmediato (se guarda por
   detrás): la ficha sale volando y la siguiente sube a su sitio, sin repintar la página.
   Debajo queda «Tu voto» (resultado y «Comentar», que abre la conversación). En la ficha,
   «Añade tu razón» deja escribir antes de votar.

   21 dic 2026 (pedido de Eduard, «limpiar el texto»): sin «El Oráculo · Takes»; el título es
   «¿Qué crees que solo tú crees?» y debajo «Crea tu Take. Una vez publicado, quedará para la
   historia.». Sobre el mazo solo los puntos (sin «Te faltan N por decidir»). Al entrar en Takes
   sale la pantalla de carga de CAM SPORTS, como en las demás secciones.

   23 dic 2026 (pedido de Eduard, lienzo «Sección Takes»): el mismo boleto que Inicio, NFL y
   Fútbol. Barra de papel para escribir; la ficha del mazo es un boleto (banda, fecha en que se
   decide, el Take, línea de corte y los dos botones); el recibo «Dijiste…» debajo; Laureles,
   Columnas caídas (dos filas de tarjetas, como el 21 dic), el estante de la Hemeroteca y «Se está
   debatiendo» salen de cam-takes-vitrina.js. */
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

  const CHIPS = [['todo', 'Todo'], ['nfl', 'NFL'], ['futbol', 'Fútbol'], ['otros', 'Otros']];
  const MONTHS = { enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11 };
  const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const LEAGUES = new Map([['nfl', 'NFL'], ['premier', 'Premier'], ['premier league', 'Premier'], ['ligamx', 'Liga MX'], ['liga mx', 'Liga MX'],
    ['champions', 'Champions'], ['champions league', 'Champions'], ['laliga', 'LaLiga'], ['futbol', 'Fútbol'], ['fútbol', 'Fútbol']]);
  const NO_DATE_DAYS = 14;
  const SOON_DAYS = 60, SEASON_DAYS = 200;   // «pronto» y «esta temporada», para el orden del mazo
  const BRIDGE_EVERY = 5;                    // cada cuántos votos aparece «¿Quién gana?»

  const state = { sport: 'todo', takes: [], verdicts: new Map(), me: null, index: 0, answered: null, loaded: false, loading: false, error: false, last: 0,
    replies: new Map(), drafts: new Map(), compose: null, focusAfter: null, sealOpen: null, view: 'takes',
    rank: new Map(), games: null, bridge: null, sinceBridge: 0, bridgeGap: BRIDGE_EVERY, bridged: new Set(),
    opinion: null, lastVote: null, receiptNew: false, review: false, busy: false, dragging: false, flew: false, pendingRender: false };

  const sportOf = t => t.sport === 'nfl' ? 'nfl' : t.sport === 'football' ? 'futbol' : 'otros';
  const league = t => {
    const name = String(t.competition || '').trim();
    return LEAGUES.get(name.toLowerCase()) || name || (t.sport === 'nfl' ? 'NFL' : t.sport === 'football' ? 'Fútbol' : 'Otros');
  };
  const votes = t => ({ up: Math.max(0, Number(t.upvotes) || 0), down: Math.max(0, Number(t.downvotes) || 0) });
  const pctOf = t => { const { up, down } = votes(t); return up + down ? Math.round(100 * up / (up + down)) : null; };
  function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  // En inglés, el Take llega traducido y el original va aparte: las fechas se leen del español (cam-idioma.js).
  const original = (t, key) => String(t[key + '_es'] ?? t[key] ?? '');
  /* El primer día escrito que sirve de final. «Entre el 1 de enero y el final de la liga» o «desde el 1 de marzo»
     dicen cuándo empieza a contar, no cuándo se decide (30 dic 2026): esos días se saltan y, si no hay otro,
     vale el mes o la temporada (horizon). */
  const DAY_OF = /\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\b/gi;
  const STARTS = /(?:\bdesde|\bentre|\ba partir de|\bdespu[eé]s de)(?:l| el)?(?: (?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo))?\s+$/i;
  const RUNS_ON = /^(?: de 20\d{2})?,? (?:al|hasta)\b/i;   // «del 1 de enero al 31 de marzo»
  function lastDay(text) {
    for (const m of text.matchAll(DAY_OF))
      if (!STARTS.test(text.slice(0, m.index)) && !RUNS_ON.test(text.slice(m.index + m[0].length))) return m;
    return null;
  }
  function decides(t) {
    if (t._decides !== undefined) return t._decides;
    const m = lastDay(original(t, 'title')) || lastDay(original(t, 'body').slice(0, 400));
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
  // Con un día escrito, aunque sea el de inicio, el Take predice algo: no es un debate (la Hemeroteca lo pone «En juego»).
  const dated = t => Boolean(decides(t)) || original(t, 'title').search(DAY_OF) >= 0 || original(t, 'body').slice(0, 400).search(DAY_OF) >= 0;
  /* Lo que se decide en la temporada (26 dic 2026, pedido de Eduard). «Los Chiefs ganarán el Super Bowl
     esta temporada» no trae día, pero se sabe cuándo se decide. Antes salía del mazo a los 14 días;
     ahora se queda hasta que llega su momento. Aquí se calcula ese día, más o menos:
       NFL: la temporada regular acaba cinco semanas antes del Super Bowl (segundo domingo de febrero);
       las finales de conferencia, dos. Fútbol: ligas, fin de mayo; Champions, primeros de junio, y su
       fase liga, fin de enero. Sin una pista clara no se adivina (null) y siguen los 14 días. */
  const MONTH = '(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)';
  const LONG = new RegExp('(?:antes|despu[eé]s) (?:de|del)[^.;]*?(20\\d{2})', 'i');
  const SPAN = /\b(?:20)?(\d{2})\/(?:20)?(\d{2})\b/, YEAR = /\b(20\d{2})\b/;
  const MONTH_YEAR = new RegExp('\\b' + MONTH + ' de (20\\d{2})', 'i'), IN_MONTH = new RegExp('\\b(en|antes de|hasta|a) ' + MONTH + '\\b', 'i');
  const NOW = /\best[ea] (temporada|campaña|año|liga|premier|champions|copa|super bowl)\b|\bestos playoffs\b|\b(la|esta) primavera\b|\ben primavera\b/i;
  const superBowl = season => { const d = new Date(season + 1, 1, 1); d.setDate(8 + (7 - d.getDay()) % 7); return d; };
  const before = (d, days) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - days);
  function nflEnd(season, text) {
    const last = superBowl(season);
    if (/\bmvp\b/i.test(text)) return before(last, 3);
    if (/super ?bowl|campe[oó]n|playoffs|postemporada/i.test(text)) return last;
    if (/\b(afc|nfc)\b/i.test(text)) return before(last, 14);
    return before(last, 35);
  }
  function footballEnd(season, text) {
    if (/fase (de )?liga/i.test(text)) return new Date(season + 1, 0, 31);
    if (/champions/i.test(text)) return /semifinal/i.test(text) ? new Date(season + 1, 3, 20) : new Date(season + 1, 5, 7);
    return new Date(season + 1, 4, 31);
  }
  function seasonEnd(t, created, text) {
    const nfl = t.sport === 'nfl', now = created.getFullYear();
    const over = nfl ? superBowl(now - 1) : new Date(now, 5, 8);
    const current = created > over ? now : now - 1;
    const end = season => nfl ? nflEnd(season, text) : footballEnd(season, text);
    let m;
    if ((m = /bal[oó]n de oro (?:masculino |femenino )?(20\d{2})/i.exec(text))) return new Date(Number(m[1]), 10, 1);
    if ((m = LONG.exec(text))) return /temporada|campaña/i.test(m[0]) ? end(Number(m[1])) : new Date(Number(m[1]), 0, 1);
    if ((m = SPAN.exec(text)) && (Number(m[1]) + 1) % 100 === Number(m[2])) return end(2000 + Number(m[1]));
    if ((m = MONTH_YEAR.exec(text))) return new Date(Number(m[2]), MONTHS[m[1].toLowerCase()] + 1, 0);
    if ((m = YEAR.exec(text))) return nfl ? end(Number(m[1])) : new Date(Number(m[1]), 11, 31);
    if ((m = IN_MONTH.exec(text))) {
      const month = MONTHS[m[2].toLowerCase()];
      return new Date(now + (month < created.getMonth() ? 1 : 0), month + (/antes/i.test(m[1]) ? 0 : 1), 0);
    }
    return NOW.test(text) ? end(current) : null;
  }
  function horizon(t) {
    if (t._horizon !== undefined) return t._horizon;
    let when = decides(t);
    const created = new Date(t.created_at);
    if (!when && (t.sport === 'nfl' || t.sport === 'football') && Number.isFinite(created.getTime())) {
      const title = original(t, 'title'), start = original(t, 'body').slice(0, 400);
      when = seasonEnd(t, created, title) || (FUTURE.test(title) && (SPAN.test(start) || NOW.test(start)) ? seasonEnd(t, created, title + '. ' + (SPAN.exec(start)?.[0] || NOW.exec(start)[0])) : null);
      if (when && !(when > created)) when = null;
    }
    t._horizon = when;
    return when;
  }
  const daysTo = when => (when.getTime() - startOfToday().getTime()) / 864e5;
  // «¿Va a pasar?» solo se pregunta de lo que aún puede pasar (22 dic 2026). Los textos firmados
  // «Editorial CAM SPORTS» que no hablan en futuro («ganará», «va a ganar») recuerdan algo que ya
  // se vio: salen de la votación y quedan para leer y comentar. Los Takes de la gente no se tocan.
  const FUTURE = /(?<!\p{L})(\p{L}+(rá|rán|ré|remos)|(va|van|voy|vamos) a)(?!\p{L})/iu;
  const isEditorial = t => /Editorial CAM SPORTS\.?\s*$/i.test(original(t, 'body'));
  const isMemory = t => isEditorial(t) && !FUTURE.test(original(t, 'title'));
  function status(t) {
    if (state.verdicts.get(String(t.id))?.outcome) return 'sealed';
    if (isMemory(t)) return 'memory';
    const when = decides(t);
    if (when) return when >= startOfToday() ? 'open' : 'waiting';
    const soon = horizon(t);
    if (soon && daysTo(soon) < 0) return 'old';
    if (soon && daysTo(soon) <= SEASON_DAYS) return 'open';
    const age = (Date.now() - new Date(t.created_at).getTime()) / 864e5;
    return age <= NO_DATE_DAYS ? 'open' : 'old';
  }
  const whenLabel = t => { const d = decides(t); return d ? DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()] : ''; };
  // Lo que se decide pronto sin día exacto dice el mes: «Se decide en febrero».
  function whenLine(t) {
    if (decides(t)) return 'Se decide el ' + whenLabel(t);
    const when = horizon(t), left = when ? daysTo(when) : Infinity;
    return left >= 0 && left <= SOON_DAYS ? 'Se decide en ' + Object.keys(MONTHS).find(name => MONTHS[name] === when.getMonth()) : '';
  }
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
        c.auth?.getUser ? c.auth.getUser().catch(() => null) : null,
        Promise.race([window.camDemoProfiles?.done, new Promise(done => setTimeout(done, 1500))])   // para el orden (tier)
      ]);
      if (feed.error) throw feed.error;
      state.takes = (feed.data || []).map(t => ({ ...t }));
      state.verdicts = new Map((verdicts && !verdicts.error ? verdicts.data || [] : []).map(v => [String(v.take_id), v]));
      state.me = auth?.data?.user?.id || null;
      state.loaded = true; state.error = false; state.last = Date.now();
      state.rank = rankDeck(state.takes);
      state.games = null;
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
  const UNDER = [{ y: 8, s: 0.93, o: 1 }, { y: 16, s: 0.86, o: 1 }];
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
      u.style.setProperty('--lift-ms', (ms || 0) + 'ms');
      u.style.setProperty('--lift', k.toFixed(3));   // el papel de atrás se aclara al subir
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
      card.parentElement?.querySelectorAll(':scope > .cam-tk-card.is-under').forEach(u => { u.style.cssText = ''; });
      if (state.pendingRender && !state.busy && !state.dragging) { state.pendingRender = false; render(); }
    }, 440);
  }
  function afterThrow(keyboard) {
    state.busy = false;
    state.flew = true;
    if (state.pendingRender) { state.pendingRender = false; render(); } else renderDeck();
    state.flew = false;
    if (keyboard) root.querySelector('.cam-tk-card.is-top :is(.cam-tk-card-title, .cam-tk-choice, .cam-tk-main)')?.focus({ preventScroll: true });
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
    // Sin cuenta el voto se queda en el teléfono (cam-sin-cuenta.js); publicar la razón sí la pide.
    const user = await (o.user || quickUser());
    if (!user && !window.camSinCuenta?.on) { askLogin(); return false; }
    if (state.busy || (user && user.id === t.author_id)) return false;
    if (user && !state.me) state.me = user.id;
    const id = String(t.id);
    const text = (state.drafts.get(id) || '').trim();
    const comment = text.length >= 2 ? text : '';
    if (comment && user) state.drafts.delete(id);
    if (state.opinion === id) state.opinion = null;
    t.my_vote = value;
    if (value === 1) t.upvotes = (Number(t.upvotes) || 0) + 1; else t.downvotes = (Number(t.downvotes) || 0) + 1;
    const lv = { t, value, comment, commentState: !comment ? null : user ? 'sending' : 'guest', voteState: 'saving' };
    state.lastVote = lv; state.receiptNew = true; state.compose = null; state.sealOpen = null;
    if (o.swiped) { try { localStorage.setItem(SWIPED_KEY, '1'); } catch {} }
    const stamp = card?.querySelector(':scope > .cam-tk-swipe-stamp.' + (value === 1 ? 'is-yes' : 'is-no'));
    if (stamp) { stamp.style.opacity = '1'; stamp.classList.add('is-past'); }
    const flying = throwCard(card, value, o);
    saveVote(lv);
    raiseBridge();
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
      state.review = false; state.bridge = null;
      const at = computeDeck().filter(x => !votedTake(x)).findIndex(x => String(x.id) === id);
      if (at >= 0) state.index = at;
      if (!state.busy) renderDeck();
      return;
    }
    if (lv.comment && lv.commentState !== 'guest') {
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

  /* ---------- Del Take al partido de hoy (26 dic 2026, pedido de Eduard) ----------
     Cada pocos votos, y al terminar el mazo, la ficha de arriba es «¿Quién gana?»: un partido abierto
     de la quiniela que aún no elegiste. Se elige ahí mismo y cuenta igual que en su sección; «Seguir
     con los Takes» (o deslizarla) la aparta. Quien la aparta sin elegir tarda el doble en ver otra. */
  const partidos = () => window.camPartidos || null;
  function loadGames() {
    if (state.games || !partidos()) return;
    state.games = [];
    partidos().load().then(list => {
      state.games = list;
      if (list.length && !state.busy && !state.dragging && root.querySelector('.cam-tk-card.is-end')) renderDeck();
    }).catch(() => {});
  }
  function nextGame() {
    if (!state.games?.length) return null;
    const kind = { nfl: 'nfl', futbol: 'football' }[state.sport];
    return partidos().best(state.games.filter(g => (!kind || g.kind === kind) && !state.bridged.has(g.key) && !partidos().chosen(g)));
  }
  function raiseBridge() {
    loadGames();
    if (state.review || ++state.sinceBridge < state.bridgeGap || !cycleLength(computeDeck())) return;
    const g = nextGame();
    if (g) openBridge(g);
  }
  function openBridge(g) {
    state.bridge = { g, pick: null, saving: false, error: '' };
    state.bridged.add(g.key);
    state.sinceBridge = 0;
  }
  async function leaveBridge(keyboard, dir = 0, o = {}) {
    if (state.busy || !state.bridge) return false;
    state.bridgeGap = state.bridge.pick ? BRIDGE_EVERY : BRIDGE_EVERY * 2;
    await throwCard(root.querySelector('.cam-tk-stack > .cam-tk-card.is-top'), dir, o);
    state.bridge = null;
    afterThrow(keyboard);
    return true;
  }
  async function pickGame(pick, keyboard) {
    const b = state.bridge;
    if (!b || b.saving || b.pick) return;
    b.saving = true; b.error = '';
    root.querySelectorAll('.cam-tk-card.is-match .cam-tk-choice').forEach(x => { x.disabled = true; });
    try { if (await partidos().save(b.g, pick)) b.pick = pick; }
    catch (e) { b.error = e?.message || 'No se pudo guardar. Inténtalo de nuevo.'; }
    b.saving = false;
    if (state.bridge !== b || state.busy || state.dragging) return;
    renderDeck();
    if (keyboard) root.querySelector('.cam-tk-card.is-match :is(.cam-tk-main, .cam-tk-choice)')?.focus({ preventScroll: true });
  }
  function linkButton(text, onClick) {
    const b = make('button', 'cam-tk-link is-paper', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function bridgeCard() {
    const { g, pick, error } = state.bridge, P = partidos(), chosen = g.options.find(x => x.pick === pick);
    const card = make('article', 'cam-tk-card is-top is-ticket is-match');
    card.dataset.sport = g.kind === 'nfl' ? 'nfl' : 'futbol';
    card.setAttribute('aria-label', '¿Quién gana? ' + g.sides[0].name + ' o ' + g.sides[1].name + ', ' + P.moment(g));
    const sides = make('div', 'cam-tk-match');
    g.sides.forEach((team, i) => {
      const side = make('div', 'cam-tk-match-side');
      side.append(P.crest(team), make('span', 'cam-tk-match-name', team.short));
      if (i) sides.append(make('span', 'cam-tk-match-vs', 'vs'));
      sides.append(side);
    });
    const words = make('div', 'cam-tk-card-words');
    words.append(make('p', 'cam-tk-when', g.league), sides);
    const body = make('div', 'cam-tk-card-body');
    if (chosen) {
      const ok = make('p', 'cam-tk-match-ok', chosen.pick === 'draw' ? 'Elegiste el empate.' : 'Elegiste a ' + chosen.label + '.');
      ok.setAttribute('role', 'status');
      body.append(ok);
      if (window.camSinCuenta?.picks(g.kind).has(g.id)) body.append(window.camSinCuenta.offer('partido'));
      const row = make('div', 'cam-tk-match-links');
      row.append(linkButton('Ver la quiniela ›', () => P.open(g)));
      body.append(mainButton(cycleLength(computeDeck()) ? 'Seguir con los Takes' : 'Listo', e => leaveBridge(e.detail === 0)), row);
    } else {
      const choices = make('div', 'cam-tk-choices is-teams is-' + g.options.length);
      choices.setAttribute('role', 'group');
      choices.setAttribute('aria-label', '¿Quién gana?');
      for (const x of g.options) {
        const b = make('button', 'cam-tk-choice is-yes', x.label);
        b.type = 'button';
        b.setAttribute('aria-label', x.pick === 'draw' ? 'Elegir empate' : 'Elegir a ' + x.name);
        b.addEventListener('click', e => pickGame(x.pick, e.detail === 0));
        choices.append(b);
      }
      const foot = make('div', 'cam-tk-card-foot');
      const tip = make('p', 'cam-tk-swipe-tip' + (error ? ' is-error' : ''), error || 'Cuenta para la quiniela');
      if (error) tip.setAttribute('role', 'alert');
      const skip = make('button', 'cam-tk-skip', cycleLength(computeDeck()) ? 'Seguir con los Takes ›' : 'Ahora no ›');
      skip.type = 'button';
      skip.addEventListener('click', e => leaveBridge(e.detail === 0));
      foot.append(tip, skip);
      body.append(choices, foot);
    }
    card.append(band('¿Quién gana?', P.moment(g)), words, cutLine(), body);
    swipeable(card, (dir, o) => leaveBridge(false, dir, o), false);
    return card;
  }

  // Arrastrar la ficha. Solo gestos claramente de lado: si el dedo va más hacia abajo,
  // la página se desplaza como siempre. La ficha sigue al dedo en cada fotograma.
  function swipeable(card, onPass, stamps) {
    card.classList.add('is-swipe');
    card.setAttribute('data-cam-no-swipe', '');   // no cambia de apartado (cam-section-swipe.js)
    let yes = null, no = null;
    if (stamps) {
      yes = make('span', 'cam-tk-swipe-stamp is-yes', 'Lo firmo');
      no = make('span', 'cam-tk-swipe-stamp is-no', 'Burrada');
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
      inSport, status, verdictOf, votes, decides, dated, league, openTake,
      seal: (t, outcome, input, button) => seal(t, outcome, input, button),
      reload: () => load(true), rerender: () => render(), publish,
      setSport: key => { state.sport = key; state.index = 0; state.review = false; state.compose = null; state.sealOpen = null; state.opinion = null; state.bridge = null; render(); },
      openHemeroteca, closeHemeroteca, heading, band, mainButton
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
  // Encabezado de cada bloque: título y, a la derecha, su enlace. Lo usa también cam-takes-vitrina.js.
  function heading(text, id, link, onLink, tag = 'h2') {
    const row = make('div', 'cam-tk-h');
    const h = make(tag, 'cam-tk-h-title', text);
    if (id) h.id = id;
    row.append(h);
    if (link) {
      const b = make('button', 'cam-tk-link', link + ' ›');
      b.type = 'button';
      b.setAttribute('aria-label', link + ': ' + text);
      b.addEventListener('click', onLink);
      row.append(b);
    }
    return row;
  }
  function band(left, right) {
    const row = make('div', 'cam-tk-band');
    row.append(make('span', null, left));
    if (right) row.append(make('span', null, right));
    return row;
  }
  function cutLine() {
    const cut = make('div', 'cam-tk-cut');
    cut.setAttribute('aria-hidden', 'true');
    return cut;
  }
  function mainButton(text, onClick) {
    const b = make('button', 'cam-tk-main', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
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
    if (up + down <= 1) return ['Abres el debate.', 'Eres el primero en responder.'];
    if (share === 50) return ['La afición está partida.', 'Mitad y mitad.'];
    if (share > 50) return ['Vas con la mayoría.', 'El ' + share + ' % ' + (yes ? 'lo firma.' : 'lo ve burrada.')];
    return ['Vas contra la corriente.', 'Si aciertas, entras en los Laureles.'];
  }
  const shortTitleOf = t => window.camTakesVitrina?.shortTitle?.(t) || t.title || 'Take';

  // Ficha ya votada (al repasar): resultado, «Comentar» (cuadro aquí mismo) y «Siguiente Take».
  function afterVote(t, n, yes) {
    const id = String(t.id);
    const count = state.replies.get(id) || 0;
    const c = state.compose && state.compose.id === id ? state.compose : null;
    const box = make('div', 'cam-tk-after');
    const next = make('button', 'cam-tk-next', 'Siguiente ›');
    next.type = 'button';
    next.addEventListener('click', e => skipTop(e.detail === 0));
    const hasNext = n > 1;

    if (c && !c.done) {
      const form = make('div', 'cam-tk-compose');
      const label = make('label', 'cam-tk-sr', 'Tu comentario');
      const field = make('textarea', 'cam-tk-compose-field');
      field.id = 'camTkComment'; label.htmlFor = field.id;
      field.rows = 3; field.maxLength = 900;
      field.placeholder = yes ? 'Lo firmo porque…' : 'Es una burrada porque…';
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
  const PENCIL = 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4';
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
    open.append(icon(PENCIL, 19), label, icon(CHEVRON, 18));
    if (top) open.addEventListener('click', () => {
      state.opinion = id;
      const fresh = opinion(t, true);
      box.replaceWith(fresh);
      fresh.querySelector('textarea')?.focus();
    });
    box.append(open);
    return box;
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
    const words = make('div', 'cam-tk-card-words');
    const when = whenLine(t);
    if (when) words.append(make('p', 'cam-tk-when', when));
    words.append(titleButton(t, 'cam-tk-card-title', shortTitleOf(t)));
    card.append(band('@' + (t.author || 'aficionado'), league(t)), words, cutLine());
    const body = make('div', 'cam-tk-card-body');

    if (voted) {
      const yes = Number(t.my_vote) === 1;
      const pct = pctOf(t);
      const reveal = make('div', 'cam-tk-reveal');
      const legend = make('div', 'cam-tk-reveal-legend');
      legend.append(make('span', 'is-yes', 'Lo firma ' + (pct ?? 0) + ' %'), make('span', 'is-no', (pct == null ? 0 : 100 - pct) + ' % burrada'));
      const said = make('div', 'cam-tk-said');
      const [headline, line] = sideLine(t, yes);
      said.append(make('p', 'cam-tk-said-head', headline), make('p', 'cam-tk-reveal-text', line));
      reveal.append(make('p', 'cam-tk-reveal-mine ' + (yes ? 'is-yes' : 'is-no'), yes ? 'Lo firmaste' : 'Votaste «Burrada»'), legend, bar(pct, 'is-big'), said);
      body.append(reveal);
      reveal.append(afterVote(t, n, yes));
    } else {
      body.append(opinion(t, top));
      const choices = make('div', 'cam-tk-choices');
      const no = make('button', 'cam-tk-choice is-no', 'Burrada');
      const yes = make('button', 'cam-tk-choice is-yes', 'Lo firmo');
      no.type = yes.type = 'button';
      if (top) {
        no.addEventListener('click', e => vote(t, -1, card, { keyboard: e.detail === 0 }));
        yes.addEventListener('click', e => vote(t, 1, card, { keyboard: e.detail === 0 }));
      }
      choices.append(no, yes);
      const foot = make('div', 'cam-tk-card-foot');
      const tip = make('p', 'cam-tk-swipe-tip', 'Desliza para votar');
      tip.setAttribute('aria-hidden', 'true');
      foot.append(tip);
      if (n > 1) {
        const skip = make('button', 'cam-tk-skip', 'Saltar ›');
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

  // Un aviso con forma de boleto: ya no queda nada por decidir, o aún nadie ha dicho nada.
  function noticeCard(title, text, extra, main) {
    const card = make('article', 'cam-tk-card is-top is-end' + (state.flew ? ' is-arriving' : ''));
    const words = make('div', 'cam-tk-card-words');
    words.append(make('p', 'cam-tk-end-title', title), make('p', 'cam-tk-end-text', text));
    const body = make('div', 'cam-tk-card-body');
    body.append(main || mainButton('Publicar mi Take', publish));
    if (extra) body.append(extra);
    card.append(words, cutLine(), body);
    return card;
  }
  function endCard(total) {
    const again = linkButton('Ver mis votos', () => { state.review = true; state.index = 0; renderDeck(); root.querySelector('.cam-tk-card.is-top .cam-tk-card-title')?.focus({ preventScroll: true }); });
    const title = total === 1 ? 'Ya dijiste lo tuyo.' : 'Ya dijiste lo tuyo en los ' + total + '.';
    loadGames();
    const g = nextGame();
    if (!g) return noticeCard(title, 'Cuando alguien publique un Take nuevo, aparecerá aquí. ¿Ves venir algo que nadie dice?', again);
    // Queda un partido por elegir: es lo siguiente. Publicar y repasar siguen debajo.
    const row = make('div', 'cam-tk-match-links');
    row.append(linkButton('Publicar mi Take', publish), again);
    return noticeCard(title, 'Ahora, el partido: ' + g.sides[0].short + ' o ' + g.sides[1].short + ', ' + partidos().moment(g).replace(/\.?$/, '.'), row,
      mainButton('¿Quién gana?', e => { openBridge(g); renderDeck(); if (e.detail === 0) root.querySelector('.cam-tk-card.is-match .cam-tk-choice')?.focus({ preventScroll: true }); }));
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
    const [side, more] = sideLine(t, yes);
    live.append(yes ? 'Lo firmaste' : 'Votaste «Burrada»');
    text.append(live, make('p', 'cam-tk-receipt-take', shortTitleOf(t)), make('p', 'cam-tk-receipt-side', side + ' ' + more));
    const pct = pctOf(t);
    if (lv.commentState) {
      const note = { sending: 'Publicando tu opinión…', ok: 'Tu opinión ya está en la conversación.', error: 'No se pudo publicar tu opinión. Te la guardamos para que lo intentes.',
        guest: 'Para publicar tu razón necesitas una cuenta. Toca «Comentar»: lo escrito sigue ahí.' }[lv.commentState];
      text.append(make('p', 'cam-tk-receipt-note' + (lv.commentState === 'error' ? ' is-error' : ''), note));
    }
    const row = make('div', 'cam-tk-receipt-row');
    const posted = lv.commentState === 'ok';
    const count = state.replies.get(id) || 0;
    const btn = make('button', 'cam-tk-receipt-btn cam-tk-link', (posted ? 'Ver' : 'Comentar') + (count ? ' (' + count + ')' : '') + ' ›');
    btn.type = 'button';
    btn.setAttribute('aria-label', (posted ? 'Ver la conversación' : 'Comentar') + (count ? ' (' + count + ' comentarios)' : ''));
    btn.addEventListener('click', () => {
      openTake(t, posted ? {} : { focusComposer: true });
      const draft = state.drafts.get(id);
      if (!posted && draft) setTimeout(() => {
        const f = document.getElementById('aeDiscussionText');
        if (f && !f.value) { f.value = draft; f.dispatchEvent(new Event('input', { bubbles: true })); }
      }, 80);
    });
    row.append(bar(pct), make('span', 'cam-tk-receipt-pct', (pct ?? 0) + ' % sí'), btn);
    if (window.camSinCuenta?.has(id)) text.append(window.camSinCuenta.offer('voto'));
    box.append(mark, text, row);
    return box;
  }
  function refreshReceipt() {
    if (state.busy) return;
    const old = root.querySelector('.cam-tk-deck .cam-tk-receipt');
    const fresh = receipt();
    if (old && fresh) old.replaceWith(fresh);
  }

  /* El orden del mazo (26 dic 2026, pedido de Eduard: «primero lo conocido y lo que se decide pronto»).
     Quien llega entiende las primeras fichas sin haber visto el partido: lo que alguien acaba de
     publicar, lo que se decide pronto y habla de un equipo o jugador que todos conocen, lo demás que
     se decide pronto, lo conocido de esta temporada, lo conocido a largo plazo y, al final, el resto.
     No más de dos seguidas del mismo deporte. Se calcula al cargar, no al votar: así la ficha que
     asoma detrás es siempre la siguiente. */
  const subject = t => String(t.title || '').split(FUTURE)[0];
  const famous = t => Boolean(window.camPartidos?.known(subject(t)));
  function tier(t) {
    const when = horizon(t), known = famous(t), days = when ? daysTo(when) : Infinity, left = days < 0 ? Infinity : days;
    const fresh = (Date.now() - new Date(t.created_at).getTime()) / 864e5 <= 3;
    const person = window.camDemoProfiles?.ready?.() && t.author_id && !window.camDemoProfiles.isDemo(t.author_id);
    if (fresh && person) return 0;
    if (left <= SOON_DAYS) return known ? 1 : 2;
    if (left <= SEASON_DAYS) return known ? 3 : 5;
    return known ? 4 : 6;
  }
  function rankDeck(takes) {
    const rows = takes.map(t => ({ t, tier: tier(t), when: horizon(t)?.getTime() ?? Infinity, at: new Date(t.created_at).getTime() || 0 }))
      .sort((a, b) => a.tier - b.tier || (a.when === b.when ? 0 : a.when - b.when) || b.at - a.at || String(a.t.id).localeCompare(String(b.t.id)));
    const rank = new Map();
    let last = '', run = 0;
    while (rows.length) {
      let i = 0;
      // Dos iguales seguidas: pasa delante la primera de otro deporte, si no es mucho menos conocida.
      if (run >= 2) { const other = rows.findIndex(r => sportOf(r.t) !== last && r.tier <= rows[0].tier + 2); if (other > 0) i = other; }
      const [next] = rows.splice(i, 1), sport = sportOf(next.t);
      run = sport === last ? run + 1 : 1; last = sport;
      rank.set(String(next.t.id), rank.size);
    }
    return rank;
  }
  // El mazo: los Takes por decidir (no los propios), primero los que aún no votaste.
  function computeDeck() {
    const place = t => state.rank.get(String(t.id)) ?? 1e6;
    return state.takes.filter(t => inSport(t) && status(t) === 'open' && !(state.me && t.author_id === state.me))
      .sort((a, b) => (votedTake(a) - votedTake(b)) || (place(a) - place(b)));
  }
  // Cuántas fichas dan la vuelta: las que faltan por votar (o todas al repasar).
  const cycleLength = deck => state.review ? deck.length : deck.filter(t => !votedTake(t)).length;
  function deckSection(deck) {
    const wrap = make('section', 'cam-tk-deck');
    wrap.setAttribute('aria-label', 'Takes que se deciden pronto');
    if (!deck.length) {
      const stack = make('div', 'cam-tk-stack');
      stack.append(state.sport === 'otros'
        ? noticeCard('Aquí todavía nadie ha dicho nada.', 'El primero que lo diga se queda con la fecha.')
        : noticeCard('No hay Takes por decidir ahora mismo.', 'Di tú lo que ves venir.'));
      wrap.append(stack);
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
    if (state.bridge) {
      for (let k = Math.min(2, order.length); k >= 1; k--) stack.append(face(order[k - 1], n, k));
      stack.append(bridgeCard());
    } else if (!n) stack.append(endCard(deck.length));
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

  // «Esperan tu veredicto»: pasó la fecha y nadie lo ha sellado. Un boleto de papel por Take, con
  // las mismas dos respuestas que el mazo. Los controles de sellar de los admins van debajo.
  function waitingList(items) {
    if (!items.length) return null;
    const box = make('section', 'cam-tk-waiting');
    box.setAttribute('aria-labelledby', 'camTkWaiting');
    box.append(heading('Esperan tu veredicto', 'camTkWaiting'));
    for (const t of items) {
      const verdict = verdictOf(t) || {};
      const item = make('article', 'cam-tk-wait');
      const words = make('div', 'cam-tk-card-words');
      const when = whenLabel(t);
      if (when) words.append(make('p', 'cam-tk-when', 'Se decidía el ' + when));
      words.append(titleButton(t, 'cam-tk-card-title', shortTitleOf(t)));
      const body = make('div', 'cam-tk-card-body');
      const yes = Number(verdict.yes_votes) || 0, no = Number(verdict.no_votes) || 0;
      if (!(state.me && state.me === t.author_id)) {
        const row = make('div', 'cam-tk-choices' + (verdict.my_verdict == null ? '' : ' is-answered'));
        const nope = make('button', 'cam-tk-choice cam-tk-wait-btn is-no', 'No pasó');
        const si = make('button', 'cam-tk-choice cam-tk-wait-btn is-yes', 'Sí, pasó');
        si.type = nope.type = 'button';
        si.setAttribute('aria-pressed', String(verdict.my_verdict === true));
        nope.setAttribute('aria-pressed', String(verdict.my_verdict === false));
        si.addEventListener('click', () => voteVerdict(t, true, si));
        nope.addEventListener('click', () => voteVerdict(t, false, nope));
        row.append(nope, si);
        body.append(row);
      }
      body.append(make('p', 'cam-tk-wait-meta', 'Ya pasó la fecha. ¿Se cumplió?' + (yes + no ? ' ' + yes + ' sí · ' + no + ' no' : '')));
      const admin = adminSeal(t, false);
      if (admin) body.append(admin);
      item.append(band('@' + (t.author || 'aficionado'), league(t)), words, cutLine(), body);
      box.append(item);
    }
    return box;
  }

  // ---------- Pintar ----------
  function header() {
    const head = make('header', 'cam-tk-head');
    head.append(heading('¿Qué crees que solo tú crees?', 'camTakesTitle', null, null, 'h1'));
    const b = make('button', 'cam-tk-publish');
    b.type = 'button';
    b.setAttribute('aria-label', 'Escribir mi Take');
    const pen = make('span', 'cam-tk-publish-pen');
    pen.append(icon(PENCIL, 20));
    b.append(make('span', 'cam-tk-publish-text', '«Gilberto Mora balón de oro 2030»'), pen);
    b.addEventListener('click', publish);
    head.append(b, make('p', 'cam-tk-sub', 'Una vez publicado, quedará para la historia.'));
    const chips = make('div', 'cam-tk-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Deporte');
    for (const [key, label] of CHIPS) {
      const c = make('button', 'cam-tk-chip', label);
      c.type = 'button';
      c.setAttribute('aria-pressed', String(key === state.sport));
      c.addEventListener('click', () => {
        if (state.sport === key) return;
        state.sport = key; state.index = 0; state.review = false; state.compose = null; state.sealOpen = null; state.opinion = null; state.bridge = null;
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
    const waiting = byStatus('waiting').sort((a, b) => time(b) - time(a)).slice(0, isAdmin() ? 12 : 3);

    // Orden: mazo → Takes de tu grupo (cam-grupo-takes.js) → Laureles → Columnas caídas → Esperan tu veredicto → el estante de la Hemeroteca → Se está debatiendo.
    const v = vitrina(), ctx = context();
    nodes.push(deckSection(computeDeck()), window.camGrupoTakes?.entry(), ...(v?.rows(ctx) || []), waitingList(waiting), v?.entry(ctx), v?.debates(ctx));
    const keep = document.activeElement && root.contains(document.activeElement) ? document.activeElement.className : null;
    root.replaceChildren(...nodes.filter(Boolean));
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
  // isMemory, la conversación de cada Take (ae-take-replies.js); isOld, «Jala la cuerda» (cam-cuerda.js);
  // decides e isMemory, los Takes del perfil (cam-takes-perfil.js).
  window.camTakesOraculo = Object.freeze({ isOpen: t => status(t) === 'open', isOld: t => status(t) === 'old', isEditorial, isMemory, decides, shortTitle: shortTitleOf, show, reload: () => load(true), openHemeroteca, _state: state });
  // Si la página ya abrió en Takes (?s=takes) antes de este script, se pinta ahora.
  if (document.body.classList.contains('cam-is-takes')) show();
})();
