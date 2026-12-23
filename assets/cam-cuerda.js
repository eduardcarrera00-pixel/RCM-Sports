/* CAM SPORTS · «Jala la cuerda» en NFL y Fútbol › Takes (23 dic 2026, pedido de Eduard).
   Sustituye a las listas de Takes populares e impopulares. Un Take a la vez y dos equipos que
   jalan: a la izquierda los que no lo creen, a la derecha los que sí. El lazo dorado se va hacia
   donde hay más votos y, al votar, tú entras de dorado al frente de tu lado.
   Los Takes los trae ae-sport-top-takes.js (camCuerda.show). Votar y comentar son los de siempre
   (ae_vote_free_take y ae_post_take_reply); el lado de cada comentario lo da ae_take_comment_sides.
   Solo entran Takes que todavía se pueden cumplir. */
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

  const state = { sport: '', takes: new Map(), verdicts: new Set(), replies: new Map(), lists: null, tab: 'pop', at: { pop: 0, imp: 0, deb: 0 },
    threads: new Map(), drafts: new Map(), mine: new Map(), notes: new Map(), saving: new Set(), posting: new Set(), me: null, status: 'loading', hold: false };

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
  function buildLists() {
    const all = [...state.takes.values()].filter(inPlay);
    const ids = rows => rows.slice(0, LIMIT).map(t => String(t.id));
    state.lists = {
      pop: ids(all.filter(t => net(t) > 0).sort((a, b) => net(b) - net(a) || count(b.upvotes) - count(a.upvotes) || newest(a, b))),
      imp: ids(all.filter(t => net(t) < 0).sort((a, b) => net(a) - net(b) || count(b.downvotes) - count(a.downvotes) || newest(a, b))),
      deb: ids(all.filter(t => talk(t) > 0).sort((a, b) => talk(b) - talk(a) || count(b.upvotes) + count(b.downvotes) - count(a.upvotes) - count(a.downvotes) || newest(a, b)))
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
  const by = make('p', 'cam-cu-by');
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
  choices.setAttribute('role', 'group'); choices.setAttribute('aria-label', '¿Va a pasar?');
  const choice = {};
  for (const [side, value, label] of [['no', -1, 'No va a pasar'], ['yes', 1, 'Va a pasar']]) {
    const b = button('cam-cu-choice is-' + side, null, () => vote(current(), value));
    b.dataset.vote = value === 1 ? 'up' : 'down';
    b.append(make('span', 'cam-cu-choice-name', label), make('span', 'cam-cu-choice-votes'));
    choice[side] = b;
    choices.append(b);
  }
  const note = make('p', 'cam-cu-note');
  note.setAttribute('role', 'status'); note.setAttribute('aria-live', 'polite');
  const under = make('div', 'cam-cu-under');
  const foot = make('div', 'cam-cu-foot');
  const talkLink = button('cam-cu-link'), nextLink = button('cam-cu-link', null, next);
  foot.append(talkLink, nextLink);
  body.append(title, by, scene, choices, note, under, foot);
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
    field.setAttribute('aria-label', total ? 'La cuerda: ' + plural(down, 'persona jala', 'personas jalan') + ' hacia que no va a pasar y ' + up + ' hacia que sí.' : 'La cuerda está quieta: aún no hay votos.');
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
    const replies = talk(t);
    const shared = state.mine.get(id)?.fresh && window.CamPickShare && t.author_id;
    talkLink.textContent = shared ? 'Retar a un amigo ›' : replies ? plural(replies, 'respuesta', 'respuestas') + ' ›' : 'Responder ›';
    talkLink.onclick = () => shared ? window.CamPickShare.open(t, { kind: 'take', opener: talkLink }) : open(t, { focusComposer: !replies });
    const ids = list();
    nextLink.hidden = ids.length < 2;
    if (ids.length > 1) loadThread(state.takes.get(ids[(ids.indexOf(id) + 1) % ids.length]));   // la siguiente, ya lista
    nextLink.textContent = 'Siguiente (' + (ids.indexOf(id) + 1) + ' de ' + ids.length + ') ›';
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

  // Debajo: si ya votaste, el cuadro para decir por qué; si no, una razón de alguien.
  function paintUnder(t) {
    const id = String(t.id), vote = Number(t.my_vote) || 0;
    const kind = vote && !state.mine.has(id) ? 'write' + vote : 'voice';
    if (kind !== 'voice' && under.dataset.kind === kind && under.dataset.take === id) {   // no tocar lo que se está escribiendo
      const n = vote === 1 ? count(t.upvotes) : count(t.downvotes);
      under.querySelector('label').textContent = question(n, vote);
      under.querySelector('.cam-cu-send').disabled = state.posting.has(id);
      return;
    }
    under.dataset.kind = kind; under.dataset.take = id;
    loadThread(t);
    under.replaceChildren(kind === 'voice' ? voice(t) : composer(t, vote));
  }
  const question = (n, vote) => (n > 1 ? 'Contigo ya son ' + n + '.' : vote === 1 ? 'Eres el primero en creerlo.' : 'Eres el primero en dudarlo.') + (vote === 1 ? ' ¿Por qué sí?' : ' ¿Por qué no?');
  function composer(t, vote) {
    const id = String(t.id), form = make('form', 'cam-cu-compose');
    form.noValidate = true;
    const label = make('label', null, question(vote === 1 ? count(t.upvotes) : count(t.downvotes), vote));
    const bar = make('div', 'cam-cu-bar'), field = make('textarea', 'cam-cu-text');
    field.id = 'camCuRazon'; label.htmlFor = field.id;
    field.rows = 1; field.maxLength = 900;
    field.placeholder = vote === 1 ? 'Va a pasar porque…' : 'No va a pasar porque…';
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
  function voice(t) {
    const id = String(t.id), box = make('div', 'cam-cu-voice');
    const mine = state.mine.get(id), thread = state.threads.get(id);
    if (!mine && thread && !thread.rows) return box;   // llega enseguida: se guarda el sitio
    const rows = thread?.rows || [];
    // Primero, alguien del otro lado que el autor; si nadie ha hablado, lo que escribió el autor.
    const rival = rows.filter(r => !r.parent_id && r.side === -1 && String(r.author_id) !== String(t.author_id)).sort(newest)[0];
    const said = mine ? { text: mine.text, author: mine.author, author_id: state.me, who: 'Tú · ' + (mine.side === 1 ? 'Va a pasar' : 'No va a pasar') }
      : rival ? { text: rival.body, author: rival.author, author_id: rival.author_id, who: handle(rival.author) + ' · No va a pasar' }
      : { text: reason(t), author: t.author, author_id: t.author_id, who: handle(t.author) + ' · Va a pasar' };
    if (!said.text) return box;
    const face = make('span', 'cam-cu-face-rank');
    face.dataset.rankLetter = (String(said.author || 'A').match(/[\p{L}\p{N}]/u)?.[0] || 'A').toLocaleUpperCase('es');
    face.dataset.rankFace = String(said.author_id || '');
    face.setAttribute('aria-hidden', 'true');
    window.CamLeagues?.avatar?.(face, said.author_id);
    const words = make('div', 'cam-cu-words');
    words.append(make('p', null, trim(said.text)), make('span', null, said.who));
    box.append(face, words);
    return box;
  }
  function trim(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > 170 ? clean.slice(0, 168).replace(/\s+\S*$/, '') + '…' : clean;
  }
  // Las primeras frases del Take, sin la línea de contexto de la NFL ni la firma de la redacción.
  function reason(t) {
    const text = String(t.body || '').replace(/\r\n/g, '\n').replace(/^NFL(?: · [^\n]*)?\n\n/, '').replace(/\s*Editorial CAM SPORTS\.?\s*$/i, '').trim().split(/\n+/)[0] || '';
    let out = '';
    for (const s of text.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) || []) {
      if (out && (out.length > 60 || out.length + s.length > 170)) break;
      out += s;
    }
    return out.trim();
  }

  /* ---------- Datos y acciones ---------- */
  async function loadThread(t) {
    const id = String(t.id), c = client();
    if (!c?.rpc || state.threads.has(id) || !talk(t)) return;
    state.threads.set(id, { rows: null });
    let rows = [];
    try {
      const [thread, sides] = await Promise.all([c.rpc('ae_take_comment_thread', { p_take_id: t.id }), Promise.resolve(c.rpc('ae_take_comment_sides', { p_take_id: t.id })).catch(() => null)]);
      if (thread.error) throw thread.error;
      const side = new Map((sides?.error ? [] : sides?.data || []).map(s => [String(s.user_id), Number(s.value)]));
      rows = (thread.data || []).map(r => ({ ...r, side: side.get(String(r.author_id)) || 0 }));
    } catch { /* sin conversación se queda la razón del autor */ }
    state.threads.set(id, { rows });
    // Lo que ya habías escrito otro día se enseña en vez de volver a preguntar.
    const now = state.takes.get(id), said = state.me && !state.mine.has(id) ? rows.filter(r => !r.parent_id && String(r.author_id) === String(state.me)).sort(newest)[0] : null;
    if (said && now?.my_vote && !state.drafts.get(id)) state.mine.set(id, { text: said.body, side: Number(now.my_vote), author: said.author });
    if (now && current() === now && (said || under.dataset.kind === 'voice')) { under.dataset.kind = ''; paint(); }
  }
  function open(t, options) { if (t) window.aeTakeReplies?.open(t, options || {}); }
  function next() {
    const ids = list();
    if (ids.length < 2) return;
    state.at[state.tab] = (Math.min(state.at[state.tab], ids.length - 1) + 1) % ids.length;
    paint();
    // Los Takes no miden lo mismo: que el nuevo empiece a la vista.
    if (title.getBoundingClientRect().top < 60) root.scrollIntoView({ block: 'start' });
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
      if (!user) { signIn('vote', async () => {
        await window.refreshAeSportTopTakes?.(true);
        const fresh = state.takes.get(id);
        if (fresh && (Number(fresh.my_vote) || 0) !== value) vote(fresh, value);
      }); return; }
      state.me = user.id;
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
    const [verdicts, replies, auth] = await Promise.all([
      read(c?.rpc('ae_public_take_verdicts')),
      read(typeof window.camTakeReplyCounts === 'function' ? window.camTakeReplyCounts(c, takes.map(t => t.id)) : null),
      read(c?.auth?.getSession?.())
    ]);
    if (sport !== state.sport) return;
    if (verdicts && !verdicts.error) state.verdicts = new Set((verdicts.data || []).filter(v => v.outcome).map(v => String(v.take_id)));
    if (replies && !replies.error && replies.data) {
      const fresh = new Map([...replies.data].map(([id, n]) => [String(id), count(n)]));
      for (const id of [...state.threads.keys()]) if (fresh.get(id) !== state.replies.get(id)) state.threads.delete(id);
      state.replies = fresh;
    }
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
    if (under.dataset.kind === 'voice') under.dataset.kind = '';
    paint();
  }
  function loading(sport) { if (sport !== state.sport) { state.takes = new Map(); state.lists = null; state.status = 'loading'; paint(); } }
  function fail() { if (!state.takes.size) { state.status = 'error'; paint(); } }

  window.camCuerda = Object.freeze({ show, loading, fail, _state: state });
  paint();
})();
