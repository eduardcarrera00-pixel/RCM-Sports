/* CAM SPORTS · Publicar un Pick: con tu captura o rápido (26 dic 2026, pedido de Eduard).
   Lo principal es subir la captura de la apuesta («la idea es que suban sus capturas»): va delante en
   Picks y en la ventana, y abre el formulario de siempre (aeOpenPickCapture, community-picks.js).
   Quien no tiene captura hace un «Pick rápido»: elige un partido de la quiniela, con el momio ya puesto,
   y lo firma con una razón (opcional). El partido y el momio los
   pone la base (cam_publish_game_pick) y el resultado, el mismo cálculo de los demás Picks.
     1 · «Publica tu Pick»       la captura y, debajo, los partidos abiertos con lo que paga cada lado.
     2 · «Tu Pick»               el boleto, lo que sumas o restas y tu razón. La cuenta se pide al publicar;
                                 lo elegido y lo escrito te esperan.
     3 · «Ya está publicado».
   Desde «Otros partidos» la ventana es solo la lista, y la captura queda al final.
   En Picks, «Cocina tu Pick» es la captura y, debajo, el partido de hoy: tocar un lado abre el paso 2.
   Estilos: assets/cam-pick-partido.css. Partidos: assets/cam-partidos.js. */
(() => {
  'use strict';
  if (window.camPickPartido) return;
  const FIRST = 10, MORE = 20, REASON_MAX = 1000;
  const P = () => window.camPartidos;
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const el = (tag, cls, text, attrs) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) n.setAttribute(k, v);
    return n;
  };
  const button = (cls, text, fn, attrs) => { const b = el('button', cls, text, { type: 'button', ...attrs }); b.addEventListener('click', fn); return b; };
  const icon = d => {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    path.setAttribute('d', d); svg.append(path);
    return svg;
  };
  const state = { step: 'partidos', quick: false, sport: 'todo', list: null, signed: new Set(), now: new Set(), shown: FIRST, game: null, pick: null, reason: '', posting: false, note: '', error: '', id: null };
  let dialog = null;

  /* ---------- Piezas ---------- */
  const option = () => state.game?.options.find(o => o.pick === state.pick) || null;
  const claim = o => o.pick === 'draw' ? 'Empatan' : 'Gana ' + o.label;
  const versus = g => g.sides[0].short + ' vs. ' + g.sides[1].short;
  function choice(g, o, fn) {
    const b = button('cam-pp-option', null, fn, { 'data-pick': o.pick, 'aria-label': claim(o) + ', momio ' + P().momio(o.odds) });
    b.append(el('span', 'cam-pp-option-name', o.label), el('span', 'cam-pp-option-odds', P().momio(o.odds)));
    return b;
  }
  function dayName(at) {
    const p = P(), key = p.day(at);
    if (key === p.day(Date.now())) return 'Hoy';
    if (key === p.day(Date.now() + 864e5)) return 'Mañana';
    const text = new Intl.DateTimeFormat('es', { timeZone: window.camZona || 'America/Toronto', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(at));
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const hour = g => P().moment(g).split(' · ').pop();

  /* ---------- 1 · Los partidos ---------- */
  function gameRow(g, when, pick) {
    const signed = state.signed.has(g.id);
    const row = el('article', 'cam-pp-game' + (signed ? ' is-signed' : ''), null, { 'data-game': g.key, 'aria-label': versus(g) });
    const top = el('p', 'cam-pp-game-top');
    top.append(el('span', null, g.league), el('span', null, signed ? 'Ya lo firmaste' : when));
    const options = el('div', 'cam-pp-options is-' + g.options.length);
    for (const o of g.options) {
      const b = choice(g, o, () => pick(o));
      b.disabled = signed;
      options.append(b);
    }
    row.append(top, options);
    return row;
  }
  // La entrada principal: la captura de una apuesta ya hecha.
  function captureButton() {
    const b = button('cam-pp-send', null, openCapture, { 'aria-label': 'Subir la captura de mi apuesta' });
    const copy = el('span', 'cam-pp-send-copy'), disc = el('span', 'cam-pp-send-go', null, { 'aria-hidden': 'true' });
    copy.append(el('strong', null, 'Sube la captura de tu apuesta'), el('small', null, 'Leemos el partido y el momio. Tú solo lo revisas.'));
    disc.append(icon('M9 5l7 7-7 7'));
    b.append(copy, disc);
    return b;
  }
  function matches() {
    const nodes = state.quick ? [] : [captureButton(), el('h3', 'cam-pp-quick', 'O haz un Pick rápido')];
    nodes.push(el('p', 'cam-pp-sub', 'Toca a quien crees que gana. El momio ya está puesto.'));
    if (!state.list) { nodes.push(el('p', 'cam-pp-status', 'Buscando los partidos…', { role: 'status' })); return nodes; }
    const kinds = new Set(state.list.map(g => g.kind));
    if (kinds.size > 1) {
      const chips = el('div', 'cam-pp-chips', null, { role: 'group', 'aria-label': 'Deporte' });
      for (const [key, name] of [['todo', 'Todo'], ['football', 'Fútbol'], ['nfl', 'NFL']])
        chips.append(button('cam-pp-chip', name, () => { state.sport = key; state.shown = FIRST; paint(); }, { 'aria-pressed': String(state.sport === key), 'data-f': 'chip-' + key }));
      nodes.push(chips);
    } else state.sport = 'todo';
    const rows = state.list.filter(g => state.sport === 'todo' || g.kind === state.sport);
    if (!rows.length) nodes.push(el('p', 'cam-pp-status', 'Ahora mismo no hay partidos con momio. Vuelve en unas horas o sube una captura.', { role: 'status' }));
    let last = '';
    for (const g of rows.slice(0, state.shown)) {
      const name = dayName(g.at);
      if (name !== last) { nodes.push(el('h3', 'cam-pp-day', name)); last = name; }
      nodes.push(gameRow(g, hour(g), o => { state.game = g; state.pick = o.pick; state.error = state.note = ''; go('firma'); }));
    }
    if (rows.length > state.shown) nodes.push(button('cam-pp-link', 'Ver más partidos ›', () => { state.shown += MORE; paint(); }, { 'data-f': 'more' }));
    if (state.quick) nodes.push(captureLine());
    return nodes;
  }
  function captureLine() {
    const box = el('p', 'cam-pp-capture');
    box.append(el('span', null, '¿Ya hiciste tu apuesta? '), button('cam-pp-link is-inline', 'Sube una captura ›', openCapture));
    return box;
  }
  function openCapture() {
    if (dialog?.open) dialog.close();
    window.aeOpenPickCapture?.();
  }

  /* ---------- 2 · El boleto ---------- */
  function ticket() {
    const { game: g } = state, o = option(), box = el('article', 'cam-pp-ticket');
    const band = el('div', 'cam-pp-band');
    band.append(el('span', null, g.league), el('span', null, P().moment(g)));
    const body = el('div', 'cam-pp-ticket-body'), row = el('div', 'cam-pp-claim');
    row.append(el('strong', null, claim(o)), el('span', 'cam-pp-odds', P().momio(o.odds)));
    body.append(row, el('p', 'cam-pp-match', versus(g)));
    box.append(band, body);
    return box;
  }
  const worth = () => 'Si aciertas, +' + P().gain(option().odds) + '. Si fallas, −1.';
  function sign() {
    const label = el('label', 'cam-pp-field-name', '¿Por qué lo crees? ', { for: 'camPpReason' });
    label.append(el('span', null, '(opcional)'));
    const field = el('textarea', 'cam-pp-field', null, { id: 'camPpReason', rows: '3', maxlength: String(REASON_MAX), placeholder: 'Lo que viste, el dato o la corazonada…' });
    field.value = state.reason;
    field.addEventListener('input', () => { state.reason = field.value; });
    return [ticket(), el('p', 'cam-pp-worth', worth()), label, field];
  }

  /* ---------- 3 · Publicado ---------- */
  const done = () => [ticket(), el('p', 'cam-pp-worth', worth()), el('p', 'cam-pp-status', 'Sabrás el resultado al terminar el partido.')];

  /* ---------- La ventana ---------- */
  const HEAD = {
    partidos: () => state.quick ? 'Pick rápido' : 'Publica tu Pick',
    firma: () => 'Tu Pick',
    listo: () => 'Ya está publicado'
  };
  function build() {
    if (dialog) return;
    dialog = el('dialog', 'cam-pp', null, { id: 'camPickPartido', 'aria-labelledby': 'camPpTitle' });
    dialog.addEventListener('cancel', event => { if (state.posting) event.preventDefault(); });
    dialog.addEventListener('click', event => { if (event.target === dialog && !state.posting) dialog.close(); });
    document.body.append(dialog);
  }
  function paint() {
    if (!dialog) return;
    const keep = dialog.contains(document.activeElement) ? document.activeElement.dataset?.f : null;
    const at = dialog.querySelector('.cam-pp-scroll')?.scrollTop || 0;
    dialog.dataset.paso = state.step;
    const head = el('header', 'cam-pp-head');
    if (state.step === 'firma') {
      const back = button('cam-pp-icon', null, () => go('partidos'), { 'aria-label': 'Elegir otro partido' });
      back.append(icon('M15 5l-7 7 7 7'));
      head.append(back);
    }
    const close = button('cam-pp-icon is-close', '×', () => { if (!state.posting) dialog.close(); }, { 'aria-label': 'Cerrar' });
    head.append(el('h2', null, HEAD[state.step](), { id: 'camPpTitle', tabindex: '-1' }), close);
    const scroll = el('div', 'cam-pp-scroll');
    scroll.append(...(state.step === 'partidos' ? matches() : state.step === 'firma' ? sign() : done()));
    dialog.replaceChildren(el('span', 'cam-pp-grip', null, { 'aria-hidden': 'true' }), head, scroll);
    if (state.step !== 'partidos') {
      const foot = el('footer', 'cam-pp-foot');
      if (state.step === 'firma') {
        const text = state.error || state.note || 'Una vez publicado, no se edita ni se borra.';
        foot.append(el('p', 'cam-pp-note' + (state.error ? ' is-error' : ''), text, { role: state.error ? 'alert' : 'status' }));
        const send = button('cam-pp-main', state.posting ? 'Publicando…' : 'Publicar mi Pick', publish, { 'data-f': 'send' });
        send.disabled = state.posting;
        foot.append(send);
      } else {
        const id = state.id, painted = Date.now();
        // Quien toca «Publicar» dos veces no se salta esta pantalla con el segundo toque.
        const calm = fn => () => { if (Date.now() - painted > 600) fn(); };
        foot.append(button('cam-pp-main', 'Ver mi Pick', calm(() => { dialog.close(); if (id) window.openAeCommunityPick?.(id); })));
        foot.append(button('cam-pp-link', 'Otro Pick rápido', calm(() => { reset(); state.quick = true; go('partidos'); })));
      }
      dialog.append(foot);
    }
    if (state.step === 'partidos') scroll.scrollTop = at;
    if (keep) dialog.querySelector('[data-f="' + keep + '"]')?.focus({ preventScroll: true });
  }
  function go(step) {
    state.step = step;
    paint();
    // Abrir o cambiar de paso no saca el teclado del teléfono: el foco va al título.
    dialog.querySelector('#camPpTitle')?.focus({ preventScroll: true });
    if (step === 'partidos') dialog.querySelector('.cam-pp-scroll').scrollTop = 0;
  }
  function reset() { state.game = state.pick = state.id = null; state.reason = state.error = state.note = ''; }

  // Los que ya firmaste no se vuelven a ofrecer.
  async function readSigned() {
    const c = client(), user = (await c?.auth?.getSession?.().catch(() => null))?.data?.session?.user;
    if (!user) { state.signed = new Set(); state.now.clear(); return; }
    const r = await c.from('ae_pick_feed').select('legs').eq('user_id', user.id).eq('outcome', 'pending').order('created_at', { ascending: false }).limit(60);
    if (!r.error) state.signed = new Set((r.data || []).flatMap(p => p.legs || []).filter(l => l?.source === 'quiniela').map(l => String(l.source_game_id)).concat([...state.now]));
  }
  const priced = async force => ((await P()?.load(force)) || []).filter(g => g.priced);
  // choice: { game, pick } para empezar en el boleto; quick: solo la lista de partidos.
  function open(choice, quick) {
    state.quick = Boolean(quick);
    if (!P()) { window.aeOpenPickCapture?.(); return; }
    build();
    if (state.step === 'listo') reset();
    if (choice?.game && choice.pick) {
      if (state.game?.key !== choice.game.key) state.reason = '';
      state.game = choice.game; state.pick = choice.pick; state.error = state.note = ''; state.step = 'firma';
    } else if (state.step !== 'firma' || !state.game || state.game.kickoff <= Date.now()) { reset(); state.step = 'partidos'; state.shown = FIRST; }
    if (!dialog.open) dialog.showModal();
    go(state.step);
    priced().then(list => { state.list = list; if (dialog.open && state.step === 'partidos') paint(); });
    readSigned().then(() => { if (dialog.open && state.step === 'partidos') paint(); }).catch(() => {});
  }

  /* ---------- Publicar ---------- */
  async function send() {
    if (state.posting) return;
    const g = state.game, o = option();
    if (!g || !o) return;
    state.posting = true; state.error = state.note = '';
    paint();
    try {
      const r = await client().rpc('cam_publish_game_pick', { p_sport: g.kind, p_game_id: g.id, p_pick: o.pick, p_reason: state.reason.trim() || null });
      if (r.error) throw r.error;
      state.id = r.data; state.signed.add(g.id); state.now.add(g.id); state.reason = '';
      state.posting = false;
      go('listo');
      document.dispatchEvent(new CustomEvent('cam:pick-publicado', { detail: { id: r.data } }));
      document.dispatchEvent(new Event('ae:picks-updated'));
      void entry();
    } catch (e) {
      state.posting = false;
      state.error = e?.message || 'No se pudo publicar. Inténtalo de nuevo.';
      paint();
    }
  }
  /* La cuenta se pide aquí, al final. Mientras se crea, la ventana se quita (la taparía) y al volver está
     como la dejaste. No se publica solo: lo publicado no se borra, así que el último toque es tuyo. */
  let asking = false;
  async function publish() {
    if (state.posting || asking) return;
    if (typeof aeRequestPublication !== 'function') { void send(); return; }
    asking = true;
    let away = false;
    try {
      await aeRequestPublication('pick', () => {
        if (!away) { void send(); return; }
        state.note = 'Sesión iniciada. Dale un último vistazo y publícalo.';
        state.step = 'firma';
        if (!dialog.open) dialog.showModal();
        go('firma');
        void readSigned().catch(() => {});
      }, () => { away = true; if (dialog.open) dialog.close(); });
    } finally { asking = false; }
  }

  /* ---------- «Cocina tu Pick» en Picks: la captura y, debajo, el partido de hoy ---------- */
  function captureTicket() {
    const card = el('article', 'cam-pp-ticket is-entry'), band = el('div', 'cam-pp-band'), body = el('div', 'cam-pp-ticket-body'), stub = el('div', 'cam-pp-stub');
    band.append(el('span', null, 'Con tu captura'), el('span', null, 'Directa o combinada'));
    body.append(el('p', 'cam-pp-lead', 'Sube la captura de tu apuesta'), el('p', 'cam-pp-match', 'Leemos el partido, tu selección y el momio. Tú solo lo revisas.'));
    stub.append(button('cam-pp-upload', 'Subir mi captura', openCapture));
    card.append(band, body, stub);
    return card;
  }
  let painted = '';
  async function entry() {
    const root = document.getElementById('camPickEntrada');
    if (!root || !P()) return;
    // La captura no espera a nada; el sitio del partido se guarda mientras llega.
    if (!root.firstChild) root.append(captureTicket(), el('div', 'cam-pp-fast', null, { 'aria-busy': 'true' }));
    const fast = root.querySelector('.cam-pp-fast');
    const [list] = await Promise.all([priced(), readSigned().catch(() => {})]);
    const g = P().best(list.filter(x => !state.signed.has(x.id)));
    const key = g ? g.key + P().moment(g) : list.length ? 'firmados' : 'nada';
    if (key === painted) return;
    painted = key;
    fast.removeAttribute('aria-busy');
    fast.hidden = !list.length;
    const head = el('div', 'cam-pp-fast-head');
    head.append(el('h4', 'cam-pp-quick', '¿Sin captura? Pick rápido'));
    fast.replaceChildren(head);
    if (g) fast.append(gameRow(g, P().moment(g), o => open({ game: g, pick: o.pick })));
    else fast.append(el('p', 'cam-pp-status', 'Ya firmaste los partidos de hoy.'));
    fast.append(button('cam-pp-link', 'Otros partidos ›', () => { reset(); state.step = 'partidos'; open(null, true); }));
  }
  const onPicks = () => document.body.dataset.camTabs === 'picks';
  let was = false;
  new MutationObserver(() => { const now = onPicks(); if (now && !was) void entry(); was = now; })
    .observe(document.body, { attributes: true, attributeFilter: ['data-cam-tabs'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && onPicks()) void entry(); });
  client()?.auth?.onAuthStateChange?.(() => setTimeout(() => { painted = ''; if (onPicks()) void entry(); }, 0));
  if (onPicks()) { was = true; void entry(); }

  window.camPickPartido = Object.freeze({ open, entry });
  window.aeOpenPickComposer = () => open();
})();
