/* CAM SPORTS · «Jala la cuerda» en NFL y Fútbol › Takes (23 dic 2026, pedido de Eduard).
   Sustituye a las listas de Takes populares e impopulares. Un Take a la vez y dos equipos que
   jalan: a la izquierda los que no lo creen, a la derecha los que sí. El lazo dorado se va hacia
   donde hay más votos y, al votar, tú entras de dorado al frente de tu lado.
   Los Takes los trae ae-sport-top-takes.js (camCuerda.show). Votar y comentar son los de siempre
   (ae_vote_free_take y ae_post_take_reply). Debajo, en corto, lo que explica
   quien escribió el Take (cam-take-resumen.js): se toca y se abre entero. Quien no quiera opinar pasa al siguiente sin votar ni escribir.
   Solo entran Takes que todavía se pueden cumplir. En cada pestaña van primero los Takes en los que
   más participó la gente el día anterior (ae_take_participation_yesterday), no los más recientes. */
(() => {
  'use strict';
  const root = document.getElementById('camLaCuerda');
  if (!root || window.camCuerda) return;

  const NS = 'http://www.w3.org/2000/svg';
  const TABS = [['pop', 'Populares'], ['imp', 'Impopulares'], ['deb', 'Debatidos']];
  const LIMIT = 10, MEN = 12, SEASON_DAYS = 150;
  const LEAGUE = { nfl: 'NFL', futbol: 'Fútbol', 'fútbol': 'Fútbol', premier: 'Premier', 'premier league': 'Premier', laliga: 'LaLiga', ligamx: 'Liga MX', 'liga mx': 'Liga MX', champions: 'Champions', 'champions league': 'Champions' };
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  };
  const button = (cls, text, fn) => { const b = make('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const svg = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const count = v => Math.max(0, Number(v) || 0);
  const handle = name => '@' + String(name || 'aficionado').replace(/^@+/, '');
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

  const state = { sport: '', takes: new Map(), verdicts: new Set(), replies: new Map(), yesterday: new Map(), lists: null, tab: 'pop', at: { pop: 0, imp: 0, deb: 0 },
    asked: new Set(), drafts: new Map(), mine: new Map(), notes: new Map(), saving: new Set(), posting: new Set(), me: null, status: 'loading', hold: false };

  /* ---------- Qué Takes entran ---------- */
  // Lo mismo que se pregunta en Takes («¿Va a pasar?») y, además, lo de toda la temporada
  // («ganará la AFC esta temporada»), que tarda meses en decidirse.
  function inPlay(t) {
    if (state.verdicts.has(String(t.id))) return false;
    const rules = window.camTakesOraculo;
    if (!rules || rules.isMemory(t)) return !rules;
    if (rules.isOpen(t)) return true;
    const days = (Date.now() - new Date(t.created_at).getTime()) / 864e5;
    return Boolean(rules.isOld?.(t)) && days <= SEASON_DAYS && Boolean(window.camTakesVitrina?.isSeason?.(t));
  }
  const net = t => count(t.upvotes) - count(t.downvotes);
  const newest = (a, b) => new Date(b.created_at) - new Date(a.created_at) || String(b.id).localeCompare(String(a.id));
  const talk = t => state.replies.get(String(t.id)) || 0;
  // Lo que más se movió ayer va delante; lo que ayer no se movió, detrás y en el orden de siempre.
  const rank = t => state.yesterday.get(String(t.id)) || 1e6;
  const moved = (a, b) => rank(a) - rank(b);
  function buildLists() {
    const all = [...state.takes.values()].filter(inPlay);
    const ids = rows => rows.slice(0, LIMIT).map(t => String(t.id));
    state.lists = {
      pop: ids(all.filter(t => net(t) > 0).sort((a, b) => moved(a, b) || net(b) - net(a) || count(b.upvotes) - count(a.upvotes) || newest(a, b))),
      imp: ids(all.filter(t => net(t) < 0).sort((a, b) => moved(a, b) || net(a) - net(b) || count(b.downvotes) - count(a.downvotes) || newest(a, b))),
      deb: ids(all.filter(t => talk(t) > 0).sort((a, b) => moved(a, b) || talk(b) - talk(a) || count(b.upvotes) + count(b.downvotes) - count(a.upvotes) - count(a.downvotes) || newest(a, b)))
    };
  }
  const list = () => (state.lists?.[state.tab] || []).filter(id => state.takes.has(id));
  const current = () => { const ids = list(); return ids.length ? state.takes.get(ids[Math.min(state.at[state.tab], ids.length - 1)]) : null; };

  /* ---------- Las piezas (se crean una vez; así la gente se mueve en vez de aparecer) ---------- */
  const head = make('div', 'cam-cu-head');
  head.append(make('h2', 'cam-cu-heading', 'Jala la cuerda'));
  const tabs = make('div', 'cam-cu-tabs');
  tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Qué Takes ver');
  for (const [key, label] of TABS) {
    const b = button('cam-cu-tab', label, () => { state.tab = key; state.at[key] = 0; buildLists(); paint(); });
    b.dataset.cu = key;
    tabs.append(b);
  }
  const notice = make('div', 'cam-cu-notice');
  const body = make('div', 'cam-cu-body');
  const title = make('h3', 'cam-cu-title');
  const titleButton = button('cam-cu-open', '', () => open(current()));
  title.append(titleButton);
  const line = make('div', 'cam-cu-line'), by = make('p', 'cam-cu-by'), place = make('span', 'cam-cu-place');
  line.append(by, place);
  const scene = make('div', 'cam-cu-scene');
  const share = make('div', 'cam-cu-share');
  const pctNo = make('strong', 'cam-cu-pct is-no'), pctYes = make('strong', 'cam-cu-pct is-yes');
  share.setAttribute('aria-hidden', 'true');
  share.append(pctNo, pctYes);

  const BODY = 'M30 34L20 62L6 91M20 62L24 91M30 36L3 31';
  const field = svg('svg', { viewBox: '0 0 390 146', class: 'cam-cu-field', role: 'img', focusable: 'false' });
  const defs = svg('defs', {}), key = svg('pattern', { id: 'camCuMeandro', width: 22, height: 20, patternUnits: 'userSpaceOnUse' });
  key.append(svg('path', { d: 'M0 18H18V3H5V12H12M18 18H22', class: 'cam-cu-key' }));
  defs.append(key);
  const middle = svg('path', { d: 'M195 4V116', class: 'cam-cu-middle' });
  const rope = svg('path', { d: 'M-20 44.5H410', class: 'cam-cu-rope' });
  const crowd = svg('g', {});
  const men = { no: [], yes: [] };
  for (const side of ['no', 'yes']) for (let i = MEN - 1; i >= 0; i--) {
    const man = svg('g', { class: 'cam-cu-man is-' + side + (i % 2 ? ' is-alt' : '') });
    const figure = svg('g', { transform: (side === 'no' ? 'translate(54 0) scale(-1 1) ' : '') + 'scale(1.174)' });
    figure.append(svg('path', { d: BODY, class: 'cam-cu-edge' }), svg('circle', { cx: 35, cy: 17, r: 10.5, class: 'cam-cu-edge-head' }),
      svg('path', { d: BODY, class: 'cam-cu-limbs' }), svg('circle', { cx: 35, cy: 17, r: 8, class: 'cam-cu-face' }));
    man.append(figure);
    men[side][i] = man;
    crowd.append(man);
  }
  const knot = svg('g', { class: 'cam-cu-knot' });
  knot.append(svg('path', { d: 'M9 14L4 54l10-9 10 9-5-40z' }), svg('path', { d: 'M14 0l12 12-12 12L2 12z', class: 'cam-cu-bow' }));
  field.append(defs, middle, rope, crowd, knot, svg('rect', { x: 0, y: 122, width: 390, height: 20, fill: 'url(#camCuMeandro)' }));
  scene.append(share, field);

  const choices = make('div', 'cam-cu-choices');
  choices.setAttribute('role', 'group'); choices.setAttribute('aria-label', '¿Lo firmas o es una burrada?');
  const choice = {};
  for (const [side, value, label] of [['no', -1, 'Burrada'], ['yes', 1, 'Lo firmo']]) {
    const b = button('cam-cu-choice is-' + side, null, () => vote(current(), value));
    b.dataset.vote = value === 1 ? 'up' : 'down';
    b.append(make('span', 'cam-cu-choice-name', label), make('span', 'cam-cu-choice-votes'));
    choice[side] = b;
    choices.append(b);
  }
  const note = make('p', 'cam-cu-note');
  note.setAttribute('role', 'status'); note.setAttribute('aria-live', 'polite');
  const under = make('div', 'cam-cu-under');
  const nextButton = button('cam-cu-next', null, next);
  const keep = make('div', 'cam-cu-keep');   // sin cuenta: guardar el voto con su nombre (cam-sin-cuenta.js)
  // El recuadro entero se puede tocar; quien usa teclado o lector de pantalla tiene «Leer completo».
  const summary = make('div', 'cam-cu-sum'), why = make('div', 'cam-cu-why');
  summary.addEventListener('click', e => { if (!e.target.closest('button') && !String(getSelection?.() || '')) open(current()); });
  const foot = make('div', 'cam-cu-foot');
  const readLink = button('cam-cu-link', 'Leer completo ›', () => open(current())), talkLink = button('cam-cu-link');
  readLink.setAttribute('aria-label', 'Leer completo el Take');
  foot.append(readLink, talkLink);
  summary.append(why, foot);
  body.append(title, line, scene, choices, note, under, keep, nextButton, summary);
  root.replaceChildren(head, tabs, notice, body);

  /* ---------- Pintar ---------- */
  function percents(up, down) {
    if (!(up + down)) return [0, 0];
    // Con votos en los dos lados, ninguno llega a 0 % ni a 100 % por redondeo.
    const raw = Math.round(up / (up + down) * 100), yes = up && down ? Math.min(99, Math.max(1, raw)) : raw;
    return [100 - yes, yes];
  }
  function paint() {
    const t = current();
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cu === state.tab)));
    root.setAttribute('aria-busy', String(state.status === 'loading'));
    body.hidden = !t;
    notice.hidden = Boolean(t);
    if (!t) return paintNotice();
    const id = String(t.id), up = count(t.upvotes), down = count(t.downvotes), total = up + down;
    const mine = Number(t.my_vote) || 0, own = isOwn(t), [no, yes] = percents(up, down);
    titleButton.textContent = t.title || 'Take';
    titleButton.setAttribute('aria-label', 'Leer el Take y su conversación: ' + (t.title || 'Take'));
    paintBy(t);
    pctNo.textContent = total ? no + ' %' : ''; pctYes.textContent = total ? yes + ' %' : '';
    field.setAttribute('aria-label', total ? 'La cuerda: ' + plural(down, 'persona jala', 'personas jalan') + ' hacia «Burrada» y ' + up + ' hacia «Lo firmo».' : 'La cuerda está quieta: aún no hay votos.');
    paintCrowd(up, down, mine, total ? yes : 50);
    for (const [side, n, share, value] of [['no', down, no, -1], ['yes', up, yes, 1]]) {
      const b = choice[side];
      b.classList.toggle('is-plain', Boolean(mine) && mine !== value);
      b.setAttribute('aria-pressed', String(mine === value));
      b.disabled = own || state.saving.has(id);
      b.lastChild.textContent = total ? plural(n, 'voto', 'votos') + ' · ' + share + ' %' : 'Aún sin votos';
    }
    paintNote(t);
    paintUnder(t);
    const guest = Boolean(mine) && Boolean(window.camSinCuenta?.has(id));
    keep.hidden = !guest;
    if (guest !== Boolean(keep.firstChild)) keep.replaceChildren(...(guest ? [window.camSinCuenta.offer('voto')] : []));
    paintSummary(t);
    const replies = talk(t);
    const shared = state.mine.get(id)?.fresh && window.CamPickShare && t.author_id;
    talkLink.textContent = shared ? 'Retar a un amigo ›' : replies ? plural(replies, 'respuesta', 'respuestas') + ' ›' : 'Responder ›';
    talkLink.onclick = () => shared ? window.CamPickShare.open(t, { kind: 'take', opener: talkLink }) : open(t, { focusComposer: !replies });
    const ids = list();
    nextButton.hidden = ids.length < 2;
    nextButton.textContent = mine || own ? 'Siguiente Take ›' : 'No opino, ver el siguiente ›';
    place.textContent = ids.length > 1 ? ids.indexOf(id) + 1 + ' de ' + ids.length : '';
  }
  function paintNotice() {
    notice.replaceChildren();
    if (state.status === 'loading') { notice.append(make('p', null, 'Cargando Takes…')); return; }
    if (state.status === 'error') {
      notice.append(make('p', null, 'No se pudieron cargar los Takes.'), button('cam-cu-link', 'Volver a intentar', () => window.refreshAeSportTopTakes?.(true)));
      return;
    }
    notice.append(make('p', null, { pop: 'Ningún Take va ganando todavía.', imp: 'Nadie está en contra de nada, por ahora.', deb: 'Aún no hay Takes con respuestas.' }[state.tab]),
      button('cam-cu-link', 'Publicar mi Take ›', () => window.aeOpenTakeComposer?.(state.sport)));
  }
  function paintBy(t) {
    const author = button('cam-cu-author', handle(t.author), () => { if (t.author_id) window.openAePublicProfile?.(t.author_id); });
    author.dataset.camAuthorId = String(t.author_id || '');
    author.disabled = !t.author_id;
    author.setAttribute('aria-label', 'Ver perfil y Takes de ' + handle(t.author));
    const raw = String(t.competition || '').trim(), league = LEAGUE[raw.toLowerCase()] || raw || (t.sport === 'nfl' ? 'NFL' : 'Fútbol');
    by.replaceChildren(author, ' · ' + league);
  }
  // Hasta doce por lado: con más votos se dibuja la proporción y el número exacto va en el botón.
  function paintCrowd(up, down, mine, yes) {
    const top = Math.max(up, down, MEN), figures = n => n ? Math.max(1, Math.round(n / top * MEN)) : 0;
    const x = 195 + (yes - 50) / 50 * 30;
    knot.style.transform = 'translate(' + (x - 14).toFixed(1) + 'px,34px)';
    for (const [side, n, dir, value] of [['no', figures(down), -1, -1], ['yes', figures(up), 1, 1]]) {
      // Una multitud no cabe entera: el último asoma por el borde.
      const room = (dir > 0 ? 390 - x : x) - 22 - 54 + (n > 8 ? 18 : -6), step = n > 1 ? Math.min(26, room / (n - 1)) : 0;
      men[side].forEach((man, i) => {
        const inside = i < n, away = dir > 0 ? 410 + i * 8 : -74 - i * 8;
        const left = inside ? (dir > 0 ? x + 22 + i * step : x - 22 - 54 - i * step) : away;
        man.style.transform = 'translate(' + left.toFixed(1) + 'px,8px)';
        man.classList.toggle('is-you', inside && i === 0 && mine === value);
      });
    }
  }
  function paintNote(t) {
    const text = state.notes.get(String(t.id)) || (isOwn(t) ? 'Es tu Take: aquí jalan los demás.' : '');
    if (note.textContent !== text) note.textContent = text;
  }
  function isOwn(t) { return Boolean(state.me && t.author_id && String(state.me) === String(t.author_id)); }

  // Lo que explica quien escribió el Take, en corto.
  function paintSummary(t) {
    const text = window.camTakeResumen?.(t) || '', key = [t.id, isOwn(t), text.length].join();
    why.hidden = !text;
    if (why.dataset.key === key) return;
    why.dataset.key = key;
    const head = make('div', 'cam-cu-who');
    head.append(shield(t.author, t.author_id), make('strong', null, isOwn(t) ? 'Por qué lo dices' : 'Por qué lo dice ' + handle(t.author)));
    why.replaceChildren(head, make('p', null, text));
  }
  // Si ya votaste: el cuadro para decir por qué o, si lo dijiste, tu razón.
  function paintUnder(t) {
    const id = String(t.id), vote = Number(t.my_vote) || 0;
    const kind = state.mine.has(id) ? 'mine' : vote ? 'write' + vote : '';
    if (vote) loadThread(t);
    under.hidden = !kind;
    if (kind.startsWith('write') && under.dataset.kind === kind && under.dataset.take === id) {   // no tocar lo que se está escribiendo
      const n = vote === 1 ? count(t.upvotes) : count(t.downvotes);
      under.querySelector('label').textContent = question(n, vote);
      under.querySelector('.cam-cu-send').disabled = state.posting.has(id);
      return;
    }
    under.dataset.kind = kind; under.dataset.take = id;
    under.replaceChildren(...(!kind ? [] : [kind === 'mine' ? said(state.mine.get(id)) : composer(t, vote)]));
  }
  const question = (n, vote) => (n > 1 ? 'Contigo ya son ' + n + '.' : vote === 1 ? 'Eres el primero en firmarlo.' : 'Eres el primero que lo ve burrada.') + (vote === 1 ? ' ¿Por qué sí?' : ' ¿Por qué no?');
  function composer(t, vote) {
    const id = String(t.id), form = make('form', 'cam-cu-compose');
    form.noValidate = true;
    const label = make('label', null, question(vote === 1 ? count(t.upvotes) : count(t.downvotes), vote));
    const bar = make('div', 'cam-cu-bar'), field = make('textarea', 'cam-cu-text');
    field.id = 'camCuRazon'; label.htmlFor = field.id;
    field.rows = 1; field.maxLength = 900;
    field.placeholder = vote === 1 ? 'Lo firmo porque…' : 'Es una burrada porque…';
    field.value = state.drafts.get(id) || '';
    const grow = () => { field.style.setProperty('height', 'auto', 'important'); field.style.setProperty('height', Math.min(field.scrollHeight, 132) + 'px', 'important'); };
    field.addEventListener('input', () => { state.drafts.set(id, field.value); grow(); });
    field.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit(); } });
    const send = make('button', 'cam-cu-send');
    send.type = 'submit'; send.disabled = state.posting.has(id);
    send.setAttribute('aria-label', 'Publicar mi razón');
    const arrow = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
    arrow.append(svg('path', { d: 'M12 20V5M5 12l7-7 7 7' }));
    send.append(arrow);
    bar.append(field, send);
    form.append(label, bar);
    form.addEventListener('submit', e => { e.preventDefault(); post(t, field); });
    if (field.value) requestAnimationFrame(grow);
    return form;
  }
  function shield(name, id) {
    const face = make('span', 'cam-cu-face-rank');
    face.dataset.rankLetter = (String(name || 'A').match(/[\p{L}\p{N}]/u)?.[0] || 'A').toLocaleUpperCase('es');
    face.dataset.rankFace = String(id || '');
    face.setAttribute('aria-hidden', 'true');
    window.CamLeagues?.avatar?.(face, id);
    return face;
  }
  function said(mine) {
    const box = make('div', 'cam-cu-voice'), words = make('div', 'cam-cu-words');
    const text = mine.text.replace(/\s+/g, ' ').trim();
    words.append(make('p', null, text.length > 170 ? text.slice(0, 168).replace(/\s+\S*$/, '') + '…' : text),
      make('span', null, 'Tú · ' + (mine.side === 1 ? 'Lo firmo' : 'Burrada')));
    box.append(shield(mine.author, state.me), words);
    return box;
  }

  /* ---------- Datos y acciones ---------- */
  // Lo que ya habías escrito otro día se enseña en vez de volver a preguntar.
  async function loadThread(t) {
    const id = String(t.id), c = client();
    if (!c?.rpc || state.asked.has(id) || state.mine.has(id) || !talk(t) || !state.me) return;
    state.asked.add(id);
    let rows = [];
    try { rows = (await c.rpc('ae_take_comment_thread', { p_take_id: t.id })).data || []; } catch { /* se pregunta, y ya */ }
    const mine = rows.filter(r => !r.parent_id && String(r.author_id) === String(state.me)).sort(newest)[0], now = state.takes.get(id);
    if (!mine || !now?.my_vote || state.mine.has(id) || state.drafts.get(id)) return;
    state.mine.set(id, { text: String(mine.body || ''), side: Number(now.my_vote), author: mine.author });
    if (current() === now) paint();
  }
  function open(t, options) { if (t) window.aeTakeReplies?.open(t, options || {}); }
  function next() {
    const ids = list();
    if (ids.length < 2) return;
    state.at[state.tab] = (Math.min(state.at[state.tab], ids.length - 1) + 1) % ids.length;
    paint();
    // Los Takes no miden lo mismo: que el nuevo empiece a la vista.
    if (title.getBoundingClientRect().top < 60) title.scrollIntoView({ block: 'start' });
  }
  async function session() {
    const c = client();
    if (!c) throw Error('No hay conexión.');
    const r = await c.auth.getSession();
    return r?.data?.session?.user || null;
  }
  function apply(t, to) {
    const from = Number(t.my_vote) || 0;
    if (from === 1) t.upvotes = count(t.upvotes) - 1;
    if (from === -1) t.downvotes = count(t.downvotes) - 1;
    if (to === 1) t.upvotes = count(t.upvotes) + 1;
    if (to === -1) t.downvotes = count(t.downvotes) + 1;
    t.my_vote = to || null;
  }
  // Tocar otra vez tu lado retira el voto, como en el resto de la web.
  async function vote(t, value) {
    if (!t) return;
    const id = String(t.id);
    if (state.saving.has(id) || isOwn(t)) return;
    state.notes.delete(id);
    try {
      const user = await session();
      if (!user && !window.camSinCuenta?.on) { signIn('vote', async () => {
        await window.refreshAeSportTopTakes?.(true);
        const fresh = state.takes.get(id);
        if (fresh && (Number(fresh.my_vote) || 0) !== value) vote(fresh, value);
      }); return; }
      state.me = user?.id || null;
      if (isOwn(t)) { paint(); return; }
      const from = Number(t.my_vote) || 0, to = from === value ? 0 : value;
      state.saving.add(id);
      apply(t, to);
      paint();
      let failed = '';
      try {
        const r = await client().rpc('ae_vote_free_take', { p_take_id: t.id, p_value: value });
        if (r.error) throw r.error;
        if (r.data != null && [1, -1, 0].includes(Number(r.data)) && Number(r.data) !== to) apply(t, Number(r.data));   // manda la base de datos
      } catch (e) { failed = 'No se guardó tu voto. ' + (e?.message || 'Inténtalo otra vez.'); apply(t, from); }
      state.saving.delete(id);
      if (failed) state.notes.set(id, failed); else state.hold = true;
      paint();
      if (!failed) document.dispatchEvent(new CustomEvent('ae:takes-updated', { detail: { source: 'cuerda', takeId: id } }));
    } catch (e) { state.saving.delete(id); state.notes.set(id, e?.message || 'No se pudo votar.'); paint(); }
  }
  function signIn(kind, after) {
    if (typeof aeRequestPublication === 'function') void aeRequestPublication(kind, after);
    else if (typeof openUserAuthModal === 'function') openUserAuthModal();
  }
  async function post(t, field) {
    const id = String(t.id), text = field.value.trim();
    if (state.posting.has(id)) return;
    if (text.length < 2) { field.focus(); return; }
    state.drafts.set(id, field.value);
    try {
      const user = await session();
      if (!user) { signIn('reply', () => paint()); return; }
      state.me = user.id;
      state.posting.add(id); state.notes.delete(id); paint();
      const r = await client().rpc('ae_post_take_reply', { p_take_id: t.id, p_body: text, p_parent_id: null });
      if (r.error) throw r.error;
      const fresh = state.takes.get(id) || t;
      state.drafts.delete(id);
      state.mine.set(id, { text, side: Number(fresh.my_vote) || 0, author: user.user_metadata?.username || 'Tú', fresh: true });
      state.replies.set(id, talk(t) + 1);
      state.posting.delete(id);
      state.hold = true;
      paint();
      if (!document.activeElement || document.activeElement === document.body) talkLink.focus({ preventScroll: true });   // el cuadro ya no está
      document.dispatchEvent(new CustomEvent('ae:takes-updated', { detail: { source: 'cuerda', takeId: id } }));
    } catch (e) { state.posting.delete(id); state.notes.set(id, 'No se publicó tu razón. ' + (e?.message || 'Inténtalo otra vez.')); paint(); }
  }

  /* ---------- Lo que llama ae-sport-top-takes.js ---------- */
  async function show(sport, takes) {
    const c = client(), changed = sport !== state.sport;
    const seen = changed ? null : String(current()?.id || '');
    if (changed) Object.assign(state, { sport, tab: 'pop', at: { pop: 0, imp: 0, deb: 0 }, lists: null });
    const read = q => Promise.resolve(q).catch(() => null);
    const [verdicts, replies, yesterday, auth] = await Promise.all([
      read(c?.rpc('ae_public_take_verdicts')),
      read(typeof window.camTakeReplyCounts === 'function' ? window.camTakeReplyCounts(c, takes.map(t => t.id)) : null),
      read(c?.rpc('ae_take_participation_yesterday')),
      read(c?.auth?.getSession?.())
    ]);
    if (sport !== state.sport) return;
    if (verdicts && !verdicts.error) {
      const sealed = new Set((verdicts.data || []).filter(v => v.outcome).map(v => String(v.take_id))), more = [...sealed].some(id => !state.verdicts.has(id));
      state.verdicts = sealed;
      if (more) document.dispatchEvent(new CustomEvent('cam:takes-sellados'));   // el carrusel de abajo sigue la misma regla
    }
    if (replies && !replies.error && replies.data) {
      state.replies = new Map([...replies.data].map(([id, n]) => [String(id), count(n)]));
    }
    // Si no llega, se queda el orden de siempre.
    if (yesterday && !yesterday.error) state.yesterday = new Map((yesterday.data || []).map(r => [String(r.take_id), count(r.place)]));
    state.me = auth?.data?.session?.user?.id || null;
    // Un voto que aún se está guardando manda sobre lo que acaba de llegar.
    state.takes = new Map(takes.map(t => { const id = String(t.id); return [id, state.saving.has(id) && state.takes.has(id) ? state.takes.get(id) : { ...t }]; }));
    state.status = 'ready';
    // Al votar cambian los números, no el orden: el Take que estás viendo se queda donde está,
    // aunque con tu voto deje de ser popular o impopular.
    if (!state.lists || !state.hold) buildLists();
    state.hold = false;
    const seenTake = seen && state.takes.get(seen), ids = state.lists[state.tab];
    if (seenTake?.my_vote && !ids.includes(seen) && inPlay(seenTake)) ids.splice(Math.min(state.at[state.tab], ids.length), 0, seen);
    if (seen && ids.includes(seen)) state.at[state.tab] = list().indexOf(seen);
    paint();
  }
  function loading(sport) { if (sport !== state.sport) { state.takes = new Map(); state.lists = null; state.status = 'loading'; paint(); } }
  function fail() { if (!state.takes.size) { state.status = 'error'; paint(); } }

  window.camCuerda = Object.freeze({ show, loading, fail, inPlay, _state: state });
  paint();
})();
