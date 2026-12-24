/* CAM SPORTS · El boleto: un solo Take para votar, con el diseño de la sección Takes
   (22 dic 2026, pedido de Eduard). Lo usan Inicio («Ejemplo de Take», cam-home-jornada.js)
   y la pestaña Hoy de NFL y Fútbol (cam-sport-hoy.js).
     · Elige un Take que siga abierto en el mazo de Takes (así no pregunta por algo que ya
       pasó) y que la persona no haya votado ni escrito: el más votado o, con daily (Inicio), uno del último día con
       Takes, primero los de la gente y después los firmados «Editorial CAM SPORTS».
     · Tras votar no enseña un porcentaje: pregunta por qué y ofrece el siguiente.
     · Sin cuenta también se vota (cam-sin-cuenta.js): dice cuántos piensan igual, lleva a más
       Takes y ofrece guardar el voto con su nombre (23 dic 2026).
   Todos comparten una sola lectura de Takes (se renueva como mucho cada minuto). */
(() => {
  'use strict';
  if (window.camTakeBoleto) return;
  const el = (tag, cls, text, attrs) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
    return n;
  };
  const button = (cls, text, run, attrs) => {
    const b = el('button', cls, text, attrs);
    b.type = 'button';
    b.addEventListener('click', run);
    return b;
  };
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const viewer = () => { try { return typeof currentUser !== 'undefined' ? currentUser : null; } catch { return null; } };

  const LEAGUES = { nfl: 'NFL', football: 'Fútbol', futbol: 'Fútbol', champions: 'Champions', 'champions league': 'Champions', laliga: 'LaLiga', premier: 'Premier', 'premier league': 'Premier', ligamx: 'Liga MX', 'liga mx': 'Liga MX' };
  const leagueOf = t => LEAGUES[String(t.competition || '').trim().toLowerCase()] || t.competition || LEAGUES[t.sport] || 'Otros';
  // Fijado en Inicio por decisión editorial; quitar este ID para recuperar la rotación.
  const HOME_PIN = { id: 'c426eee7-d9c4-42c1-a858-892ed11dc4e6', author: 'cda7a193-22cb-408e-9468-b51a46bbde3e', competition: 'ligamx' };
  const votes = t => (Number(t.upvotes) || 0) + (Number(t.downvotes) || 0);

  /* ---------- Una sola lectura para todos ---------- */
  const store = { takes: null, sealed: new Set(), me: null, time: 0, loading: null };
  const boletos = new Set();
  const repaint = () => { for (const b of boletos) b.paint(); };
  function load() {
    const c = client();
    if (!c || store.loading || (store.takes && Date.now() - store.time < 60000)) return store.loading;
    const finish = store.takes ? null : window.camPageLoader?.begin?.();
    store.loading = Promise.all([c.rpc('ae_public_take_feed', { p_sport: 'all' }), c.rpc('ae_public_take_verdicts'),
      c.auth?.getUser ? c.auth.getUser().catch(() => null) : null])
      .then(async ([feed, verdicts, auth]) => {
        if (feed.error) throw feed.error;
        store.takes = feed.data || [];
        // El Take fijado puede quedar fuera del límite de los 200 más recientes.
        if (!store.takes.some(t => String(t.id) === HOME_PIN.id)) {
          try {
            const profile = await c.rpc('ae_public_take_profile', { p_author_id: HOME_PIN.author });
            const pinned = !profile?.error && (profile?.data || []).find(t => String(t.id) === HOME_PIN.id);
            if (pinned) store.takes = [...store.takes, { ...pinned, competition: HOME_PIN.competition }];
          } catch { /* Si no se puede recuperar, sigue funcionando la selección normal. */ }
        }
        store.sealed = new Set((verdicts?.error ? [] : verdicts?.data || []).filter(v => v.outcome).map(v => String(v.take_id)));
        store.me = auth?.data?.user?.id || null;
        store.time = Date.now();
      })
      .catch(() => { /* Sin conexión: el Take no sale y el resto de la página sigue igual. */ })
      .finally(() => { store.loading = null; repaint(); finish?.(); });
    return store.loading;
  }

  const openTakes = () => window.filterByCategory?.('Takes');

  const day = t => new Date(t.created_at).toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
  /* options: { title, id, sports: [claves de deporte] o null (todos), more: 'Ver más ›', daily: boolean, active: () => boolean } */
  function create(options) {
    const node = el('section', 'cam-boleto', null, { 'aria-labelledby': options.id });
    node.hidden = true;
    const state = { shown: null, said: null, busy: false, picked: 0, error: '', skipped: new Set() };

    const pinned = () => options.daily ? (store.takes || []).find(t => String(t.id) === HOME_PIN.id) : null;
    function choose() {
      const me = viewer()?.id || store.me;
      const { isOpen, isEditorial } = window.camTakesOraculo || {};
      if (!isOpen) return null;
      const list = (store.takes || []).filter(t => (!options.sports || options.sports.includes(t.sport)) && !store.sealed.has(String(t.id)) &&
        isOpen(t) && !(Number(t.my_vote) || 0) && !(me && String(t.author_id) === String(me)));
      const fresh = list.filter(t => !state.skipped.has(String(t.id)));
      const daily = (a, b) => day(b).localeCompare(day(a)) || isEditorial(a) - isEditorial(b);
      return (fresh.length ? fresh : list).sort((a, b) => (options.daily ? daily(a, b) : 0) || votes(b) - votes(a) || Date.parse(b.created_at) - Date.parse(a.created_at))[0] || null;
    }
    async function vote(t, value) {
      if (state.busy) return;
      if (!viewer() && !window.camSinCuenta?.on) { window.openUserAuthModal?.(); return; }
      state.busy = true; state.picked = value; state.error = ''; paint();
      try {
        const r = await client().rpc('ae_vote_free_take', { p_take_id: t.id, p_value: value });
        if (r.error) throw r.error;
        t.my_vote = value;
        t[value === 1 ? 'upvotes' : 'downvotes'] = (Number(t[value === 1 ? 'upvotes' : 'downvotes']) || 0) + 1;
        state.said = { id: String(t.id), value };
        document.dispatchEvent(new CustomEvent('ae:takes-updated', { detail: { source: 'boleto', takeId: t.id } }));
      } catch { state.error = 'No se guardó tu voto. Inténtalo otra vez.'; }
      finally { state.busy = false; state.picked = 0; paint(); }
    }
    function next() {
      if (state.shown) state.skipped.add(String(state.shown.id));
      state.shown = null; state.said = null; state.error = '';
      paint();
      node.querySelector('.cam-boleto-title')?.focus({ preventScroll: true });
    }
    function paint() {
      if (options.active && !options.active()) return;
      // Otra lectura trae objetos nuevos: se sigue con el mismo Take.
      if (state.shown && store.takes) state.shown = store.takes.find(t => String(t.id) === String(state.shown.id)) || null;
      const fixed = pinned();
      if (fixed) state.shown = fixed;
      else if (!state.shown || (Number(state.shown.my_vote) && state.said?.id !== String(state.shown.id))) state.shown = choose();
      const t = state.shown;
      node.hidden = !t;
      if (!t) { node.replaceChildren(); return; }
      const head = el('div', 'cam-boleto-head');
      head.append(el('h2', 'cam-boleto-heading', options.title, { id: options.id }),
        button('cam-boleto-more', options.more || 'Ver más ›', openTakes, { 'aria-label': 'Ver más Takes' }));
      const card = el('article', 'cam-boleto-card');
      const top = el('div', 'cam-boleto-top');
      top.append(el('span', null, fixed ? 'Editorial CAM SPORTS' : '@' + String(t.author || 'aficionado').replace(/^@+/, '')), el('span', null, leagueOf(t)));
      const title = el('h3', 'cam-boleto-title', (fixed ? t.title : window.camTakesOraculo?.shortTitle?.(t)) || t.title || 'Take', { tabindex: '-1' });
      const foot = el('div', 'cam-boleto-foot');
      const said = state.said?.id === String(t.id) ? state.said : fixed && Number(t.my_vote) ? { id: String(t.id), value: Number(t.my_vote) } : null;
      const own = fixed && String(viewer()?.id || store.me || '') === String(t.author_id);
      const sealed = fixed && store.sealed.has(String(t.id));
      if (sealed || own) {
        const row = el('div', 'cam-boleto-choices');
        row.append(button('cam-boleto-choice is-yes', 'Comentar', () => window.aeTakeReplies?.open(t, { focusComposer: true })),
          button('cam-boleto-choice is-plain', 'Ver todos ›', openTakes));
        foot.append(row);
      } else if (said && window.camSinCuenta?.has(t.id)) {
        foot.append(el('p', 'cam-boleto-said', (said.value === 1 ? 'Lo firmaste. ' : 'Para ti es una burrada. ') + window.camSinCuenta.tally(t), { role: 'status' }));
        const row = el('div', 'cam-boleto-choices');
        row.append(button('cam-boleto-choice is-plain', 'Comentar', () => window.aeTakeReplies?.open(t, { focusComposer: true })),
          !fixed && choose() ? button('cam-boleto-choice is-yes', 'Siguiente Take ›', next)
            : button('cam-boleto-choice is-yes', 'Votar más ›', openTakes));
        foot.append(row, window.camSinCuenta.offer('voto'));
      } else if (said) {
        foot.append(el('p', 'cam-boleto-said', (said.value === 1 ? 'Lo firmaste.' : 'Para ti es una burrada.') + ' ¿Por qué?', { role: 'status' }));
        const row = el('div', 'cam-boleto-choices');
        row.append(button('cam-boleto-choice is-yes', 'Comentar', () => window.aeTakeReplies?.open(t, { focusComposer: true })),
          !fixed && choose() ? button('cam-boleto-choice is-plain', 'Siguiente Take ›', next)
            : button('cam-boleto-choice is-plain', 'Ver todos ›', openTakes));
        foot.append(row);
      } else {
        const row = el('div', 'cam-boleto-choices', null, { role: 'group', 'aria-label': '¿Lo firmas o es una burrada?' });
        for (const [cls, text, value] of [['is-no', 'Burrada', -1], ['is-yes', 'Lo firmo', 1]]) {
          const b = button('cam-boleto-choice ' + cls, text, () => vote(t, value));
          b.disabled = state.busy;
          b.classList.toggle('is-picked', state.busy && state.picked === value);   // se llena mientras guarda
          row.append(b);
        }
        foot.append(row);
        if (state.error) foot.append(el('p', 'cam-boleto-error', state.error, { role: 'alert' }));
      }
      card.append(top, title, el('div', 'cam-boleto-cut', null, { 'aria-hidden': 'true' }), foot);
      node.replaceChildren(head, card);
    }
    const boleto = Object.freeze({ node, paint, show: () => { paint(); void load(); }, reset: () => { state.shown = state.said = null; } });
    boletos.add(boleto);
    return boleto;
  }

  document.addEventListener('ae:takes-updated', event => {
    if (event.detail?.source === 'boleto') return;
    store.time = 0;
    if ([...boletos].some(b => b.node.getClientRects().length)) void load();
  });
  // Al entrar o salir de la cuenta cambian los votos propios.
  client()?.auth?.onAuthStateChange?.(event => {
    if (!['SIGNED_IN', 'SIGNED_OUT'].includes(event)) return;
    store.time = 0;
    for (const b of boletos) b.reset();
    if (store.takes) setTimeout(load, 0);
  });
  window.camTakeBoleto = Object.freeze({ create, leagueOf });
})();
