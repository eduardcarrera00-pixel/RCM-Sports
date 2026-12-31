/* CAM SPORTS · «¿Quiénes llegan a los playoffs?» (31 dic 2026, pedido de Eduard: «agrégale a la parte de Takes
   de NFL, después de la cuerda y antes que los Takes por votar, que sea elegir quiénes llegan a los playoffs»).
   Lo trae cam-playoffs-carga.js al entrar en NFL › Takes, en diciembre y enero.

   Un templo por conferencia con siete columnas, los siete que entran. En crema, los que ya tienen su sitio; en
   línea punteada, los que faltan. Debajo, los equipos que siguen peleando: se toca uno y su escudo sube a
   levantar una columna dorada. Con los siete, el techo se enciende.
   · Quién está dentro, fuera o en la pelea lo dice ESPN, cada hora (cam_sport_tables). Aquí no se decide nada.
   · Elegir es guardar. Sin cuenta se queda en el aparato y se guarda solo al entrar.
   · Lo que ya se decidió no se cambia: si tu equipo entró, acierto; si quedó fuera, columna caída.
   · Se cierra con el primer partido de la semana 18. Después, siete días de «así quedó», solo a quien eligió.
   · No da puntos: quien elige más tarde sabe más. Los puntos son del cuadro (cam-playoffs.js).
   {base, picks}: base son los que ya estaban dentro cuando no los elegiste; picks, los tuyos, en orden. */
(() => {
  'use strict';
  if (window.camClasificados) return;
  const CONFS = ['AFC', 'NFC'], SEATS = 7, STALE = 5 * 60000;
  const SIDE = { East: 'Este', North: 'Norte', South: 'Sur', West: 'Oeste' };
  const el = (tag, cls, text, attrs) => {
    const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) n.setAttribute(k, String(v)); return n;
  };
  const button = (cls, text, run, attrs) => { const b = el('button', cls, text, { type: 'button', ...attrs }); b.addEventListener('click', run); return b; };
  const drawing = (cls, svg) => { const s = el('span', cls, null, { 'aria-hidden': 'true' }); s.innerHTML = svg; return s; };
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const viewer = () => { try { return typeof currentUser !== 'undefined' ? currentUser?.id || null : null; } catch { return null; } };
  const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const root = document.getElementById('camQuienLlega');
  if (!root) return;

  /* ---------- Equipos ---------- */
  const catalog = () => { try { return typeof NFL_TEAMS !== 'undefined' ? NFL_TEAMS : []; } catch { return []; } };
  const full = id => catalog().find(t => t.id === id)?.name || id;
  const nick = id => full(id).trim().split(/\s+/).pop();
  // Cada escudo se crea una vez por sitio: al repintar no parpadea. Sobre azul, el de fondo oscuro.
  const crests = new Map();
  function crest(id, where, onDark) {
    const key = where + id + (onDark ? '·' : ''); if (crests.has(key)) return crests.get(key);
    const box = el('span', 'cam-cf-crest', null, { 'aria-hidden': 'true' }), logo = catalog().find(t => t.id === id)?.logo || '', night = onDark && window.camEscudos?.nightOf(logo) || '';
    box.append(el('span', 'cam-cf-initials', id));
    if (/^https:\/\//.test(logo)) {
      const img = el('img', null, null, { alt: '', decoding: 'async', width: 72, height: 72 });
      img.addEventListener('load', () => box.classList.add('is-loaded'));
      img.addEventListener('error', () => { if (night && img.getAttribute('src') === night) img.src = logo; else img.remove(); });
      img.src = night || logo; box.append(img);
    }
    crests.set(key, box); return box;
  }

  /* ---------- Estado ---------- */
  let state = null, draft = null, draftFor = '', loadedAt = 0, loadedFor, loading = null, again = false;
  let active = 'AFC', touched = false, opened = false, note = null, saving = false, saveAgain = false, failed = '';
  const row = id => state.teams.find(t => t.id === id) || null;
  const status = id => row(id)?.st || null;                                    // in · out · null (en la pelea)
  const of = (conf, list) => list.filter(id => row(id)?.conf === conf);
  const bySeed = (a, b) => row(a).seed - row(b).seed;
  const isOpen = () => !!state?.open && Date.parse(state.closes_at) > Date.now();
  const fighting = conf => state.teams.filter(t => t.conf === conf && !t.st).map(t => t.id).sort(bySeed);
  const free = (conf, d = draft) => SEATS - of(conf, d.base).length - of(conf, d.picks).length;
  // Si entra un equipo que no elegiste y te queda un sitio vacío, lo ocupa él (lo mismo que hace el servidor).
  function settle(d) {
    const base = d.base.filter(id => status(id) === 'in' && !d.picks.includes(id));
    for (const conf of CONFS) {
      const here = state.teams.filter(t => t.conf === conf && t.st === 'in' && !base.includes(t.id) && !d.picks.includes(t.id)).map(t => t.id).sort(bySeed);
      base.push(...here.slice(0, Math.max(0, free(conf, { base, picks: d.picks }))));
    }
    return { base, picks: d.picks };
  }
  const clean = raw => raw && Array.isArray(raw.base) && Array.isArray(raw.picks) ? settle({ base: raw.base.filter(row), picks: [...new Set(raw.picks)].filter(row) }) : null;
  const done = () => CONFS.every(conf => free(conf) <= 0);
  const canChoose = () => isOpen() && CONFS.some(conf => fighting(conf).length);
  const tally = () => ({ all: draft.picks.length, hits: draft.picks.filter(id => status(id) === 'in').length, lost: draft.picks.filter(id => status(id) === 'out').length });

  /* ---------- Lo elegido, en el aparato mientras no esté en la cuenta ---------- */
  const key = who => 'cam:clasificados:' + (who || 'anon') + ':' + state.season;
  function stored(who) { try { const d = clean(JSON.parse(localStorage.getItem(key(who)) || 'null')); return d?.picks.length && CONFS.every(conf => free(conf, d) >= 0) ? d : null; } catch { return null; } }
  function keep() { try { if (draft.picks.length) localStorage.setItem(key(viewer()), JSON.stringify(draft)); else localStorage.removeItem(key(viewer())); } catch {} }
  const forget = who => { try { localStorage.removeItem(key(who)); } catch {} };
  const saved = () => clean(state.mine) || settle({ base: [], picks: [] });
  function recover() {
    const who = viewer(), guest = who ? stored(null) : null;
    draft = stored(who) || saved();
    // Quien eligió sin cuenta y entra no lo pierde, pero nunca pisa lo que la cuenta ya tuviera.
    if (guest) { if (!draft.picks.length) { draft = guest; keep(); } forget(null); }
    draftFor = who + ':' + state.season;
  }
  const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  async function save() {
    if (!viewer() || !isOpen() || same(draft.picks, saved().picks)) return;
    if (saving) { saveAgain = true; return; }
    saving = true; failed = ''; foot();
    const sent = [...draft.picks];
    try {
      const { data, error } = await client().rpc('cam_clasificados_save', { p_teams: sent });
      if (error) throw error;
      state.mine = data;
      if (same(draft.picks, sent)) { draft = saved(); forget(viewer()); }
    } catch (error) { failed = error?.code && error.message ? error.message + '.' : 'No se pudo guardar.'; }
    finally {
      saving = false;
      if (saveAgain) { saveAgain = false; if (!failed) { void save(); return; } }
      foot();
    }
  }

  /* ---------- Elegir ---------- */
  // De cada división entra siempre uno. No deja llenar la conferencia dejando una división vacía.
  function missingDivision(conf, id) {
    const mine = [...draft.picks.filter(x => status(x) !== 'out'), id];
    const open = [...new Set(state.teams.filter(t => t.conf === conf).map(t => t.div))].filter(div => {
      const teams = state.teams.filter(t => t.div === div);
      return !teams.some(t => t.st === 'in' || mine.includes(t.id)) && teams.some(t => !t.st);
    });
    return open.length > free(conf) - 1 ? open[0] : null;
  }
  const spanish = div => div.replace(/East|North|South|West/, x => SIDE[x]);
  function pick(conf, id) {
    if (!isOpen() || status(id)) { paint(); return; }
    const from = draft.picks.includes(id) ? null : crests.get('opt' + id) || crests.get('opt' + id + '·');
    note = null;
    if (!from) draft.picks = draft.picks.filter(x => x !== id);
    else if (free(conf) <= 0) {
      const n = of(conf, draft.picks).length;
      note = { conf, text: n === 1 ? 'Ya elegiste al que falta. Quítalo para cambiarlo.' : 'Ya elegiste a los ' + n + ' que faltan. Quita uno para cambiarlo.' }; paint(); return;
    } else {
      const div = missingDivision(conf, id);
      if (div) { note = { conf, div, text: 'De la ' + spanish(div) + ' siempre entra uno: elígelo primero.' }; paint(); return; }
      draft.picks = [...draft.picks, id];
    }
    draft = settle(draft); touched = true; keep();
    const start = from?.getBoundingClientRect(), ghost = from?.cloneNode(true);
    paint();
    if (start?.width) fly(ghost, start, crests.get('seat' + id + '·'));
    void save();
  }
  // El escudo sube del botón a su columna.
  function fly(ghost, a, home) {
    const b = home?.getBoundingClientRect();
    if (!b?.width || still() || !home.animate) return;
    const x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2, s = a.width / b.width;
    ghost.classList.add('is-flying');
    for (const [k, v] of Object.entries({ left: b.left, top: b.top, width: b.width, height: b.height })) ghost.style.setProperty(k, v + 'px', 'important');
    root.append(ghost); home.classList.add('is-landing');
    const run = ghost.animate([{ transform: `translate(${x}px,${y}px) scale(${s})` }, { transform: `translate(${x * .4}px,${y * .4 - 18}px) scale(${(s + 1.25) / 2})`, offset: .55 }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.3,.7,.25,1)' });
    run.onfinish = run.oncancel = () => { ghost.remove(); home.classList.remove('is-landing'); };
  }

  /* ---------- El templo ---------- */
  const SKY = '<svg viewBox="0 0 358 214" preserveAspectRatio="xMidYMax slice" focusable="false"><g class="is-rays">'
    + Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2, f = (q, b) => (179 + Math.cos(b) * q).toFixed(1) + ' ' + (62 + Math.sin(b) * q).toFixed(1); return '<path d="M' + f(40, a) + 'L' + f(420, a - .02) + 'L' + f(420, a + .12) + 'L' + f(40, a + .1) + 'Z"/>'; }).join('') + '</g><g class="is-stars">'
    + [[20, 26], [52, 12], [36, 58], [84, 24], [300, 14], [330, 34], [276, 26], [344, 66], [12, 90], [350, 100]].map(([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 3 ? 1 : 1.5) + '"/>').join('')
    + '</g><path class="is-hills" d="M-400 214V150L-20 138L22 108L52 132L92 98L128 140H230L266 98L306 132L336 108L378 138L760 150V214Z"/></svg>';
  const ROOF = '<svg viewBox="0 0 336 74" focusable="false"><path class="is-roof" d="M8 60 168 5 328 60Z"/><path class="is-beam" d="M6 60H330V73H6Z"/><path class="is-notch" d="' + Array.from({ length: 15 }, (_, i) => 'M' + (17 + i * 21.5) + ' 63v7M' + (21 + i * 21.5) + ' 63v7').join('') + '"/></svg>';
  const COLUMN = '<svg viewBox="0 0 34 66" focusable="false"><path class="is-stone" d="M2 0H32V7H28V58H32V66H2V58H6V7H2Z"/><path class="is-flute" d="M11.5 11V54M17 11V54M22.500 11V54"/></svg>';
  const FALLEN = '<svg viewBox="0 0 34 66" focusable="false"><path class="is-stone" d="M2 66V58H6V37L11 41 16 33 21 39 28 34V58H32V66Z"/><path class="is-flute" d="M11.500 45V54M17 40V54M22.500 43V54"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" focusable="false"><path d="M5 12.5l4.5 4.500L19 7.500"/></svg>';
  function seats(conf) {
    const list = [...of(conf, draft.base).sort(bySeed).map(id => ({ id, how: 'in' })),
      ...of(conf, draft.picks).map(id => ({ id, how: { in: 'hit', out: 'miss' }[status(id)] || 'mine' }))];
    while (list.length < SEATS) list.push({ id: null, how: 'empty' });
    return list.slice(0, SEATS);
  }
  const SAYS = { in: 'ya está dentro', mine: 'lo elegiste', hit: 'lo elegiste y entró', miss: 'lo elegiste y quedó fuera' };
  function temple(conf) {
    const list = seats(conf), n = list.filter(s => s.id && s.how !== 'miss').length, lit = list.every(s => s.id && s.how !== 'miss');
    const box = el('div', 'cam-cf-scene' + (lit ? ' is-lit' : '')), top = el('div', 'cam-cf-top');
    top.append(drawing('cam-cf-roof', ROOF), el('span', 'cam-cf-count', n + ' de ' + SEATS));
    const row = el('ul', 'cam-cf-seats', null, { 'aria-label': 'Los siete de la ' + conf });
    for (const { id, how } of list) {
      const li = el('li', 'cam-cf-seat is-' + how);
      li.append(id ? crest(id, 'seat', true) : el('span', 'cam-cf-crest', '?', { 'aria-hidden': 'true' }), drawing('cam-cf-column', how === 'miss' ? FALLEN : COLUMN), el('span', 'cam-cf-abbr', id || '\u00a0', { 'aria-hidden': 'true' }));
      if (how === 'hit') li.append(drawing('cam-cf-hit', CHECK));
      li.append(el('span', 'cam-cf-sr', id ? full(id) + ': ' + SAYS[how] : 'Sitio libre'));
      row.append(li);
    }
    const hall = el('div', 'cam-cf-temple'); hall.append(top, row, el('span', 'cam-cf-step'));
    box.append(drawing('cam-cf-sky', SKY), hall);
    return box;
  }

  /* ---------- Los que siguen en la pelea ---------- */
  const count = conf => free(conf) > 1 ? 'faltan ' + free(conf) : free(conf) === 1 ? 'falta 1' : 'completa';
  function line(conf) {
    if (note?.conf === conf) return note.text;
    const n = free(conf), mine = of(conf, draft.picks).length;
    if (n <= 0) return 'Estos son tus siete de la ' + conf + '.';
    if (!mine) return n === 1 ? 'Queda un lugar. Toca al que entra.' : 'Quedan ' + n + ' lugares. Toca a los que entran.';
    return n === 1 ? 'Te falta uno.' : 'Te faltan ' + n + '.';
  }
  function choices(conf) {
    const box = el('div', 'cam-cf-choices'), list = fighting(conf);
    if (!list.length) { box.append(el('p', 'cam-cf-line', 'La ' + conf + ' ya está decidida.')); return box; }
    box.append(el('p', 'cam-cf-line' + (note?.conf === conf ? ' is-note' : ''), line(conf), { 'aria-live': 'polite' }));
    const grid = el('div', 'cam-cf-grid', null, { role: 'group', 'aria-label': 'Equipos de la ' + conf + ' por decidir' });
    for (const id of list) {
      const on = draft.picks.includes(id), hint = note?.div === row(id).div && note?.conf === conf;
      const b = button('cam-cf-team' + (on ? ' is-on' : free(conf) <= 0 ? ' is-out' : '') + (hint ? ' is-hint' : ''), null, () => pick(conf, id), { 'aria-pressed': on, 'data-key': id, 'aria-label': full(id) + ', ' + row(id).rec + ': llega a los playoffs' });
      b.append(crest(id, 'opt', !on && document.documentElement.classList.contains('dark')), el('span', 'cam-cf-name', nick(id)), el('span', 'cam-cf-rec', row(id).rec));
      if (on) b.append(drawing('cam-cf-check', CHECK));
      grid.append(b);
    }
    box.append(grid);
    const other = CONFS.find(c => c !== conf);
    if (free(conf) <= 0 && free(other) > 0) box.append(button('cam-cf-next', 'Ahora la ' + other + ' ›', () => { show(other); root.querySelector('.cam-cf-tab[aria-pressed="true"]')?.focus({ preventScroll: true }); }, { 'data-key': 'next' }));
    return box;
  }
  function show(conf) { active = conf; note = null; paint(); }

  /* ---------- Las palabras ---------- */
  const until = () => window.camTemporada?.day?.(state.closes_at) || '';
  const names = ids => ids.map(nick).join(', ');
  function words() {
    const { all, hits, lost } = tally(), left = all - hits - lost, inside = draft.base.length, open = 14 - inside;
    const score = all === 1 ? (hits ? 'Acertaste el que faltaba' : 'No entró el que elegiste') : 'Acertaste ' + hits + ' de ' + all;
    if (canChoose() && !done()) return { title: '¿Quiénes llegan a los playoffs?', lead: (inside === 1 ? 'Ya hay uno dentro. ' : inside ? 'Ya hay ' + inside + ' dentro. ' : '') + (open === 1 ? 'Elige al que falta.' : 'Elige a los ' + open + ' que faltan.') };
    if (left && !hits && !lost) return { title: 'Ya elegiste a tus 14', lead: isOpen() ? 'Puedes cambiarlos hasta el ' + until() + '.' : 'Se decide en la semana 18.' };
    if (left) return { title: 'Llevas ' + hits + (hits === 1 ? ' acierto de ' : ' aciertos de ') + (hits + lost), lead: left === 1 ? 'Falta uno por decidirse.' : 'Faltan ' + left + ' por decidirse.' };
    return { title: score, lead: 'Ya están los 14 de los playoffs.' };
  }

  /* ---------- Pintar ---------- */
  let footBox = null;
  function foot() {
    if (!footBox?.isConnected) return;
    const list = [], guest = !viewer(), here = window.camSinCuenta?.here || 'este aparato';
    if (failed) { const p = el('p', 'cam-cf-saved is-error', failed + ' '); p.append(button('cam-cf-link', 'Reintentar', () => void save())); list.push(p); }
    else if (saving) list.push(el('p', 'cam-cf-saved', 'Guardando…'));
    else if (draft.picks.length && isOpen()) {
      const p = el('p', 'cam-cf-saved'); p.append(el('span', null, guest ? 'Guardado en ' + here + '.' : 'Guardado.'));
      if (guest) p.append(' ', button('cam-cf-link', 'Guárdalo con tu nombre ›', () => window.openUserAuthModal?.(), { 'data-key': 'enter' }));
      else p.append(' ', el('span', null, 'Puedes cambiarlos hasta el ' + until() + '.'));
      list.push(p);
    }
    const others = !canChoose() && !CONFS.some(conf => fighting(conf).length) ? state.teams.filter(t => t.st === 'in' && !draft.base.includes(t.id) && !draft.picks.includes(t.id)).map(t => t.id) : [];
    if (others.length) list.push(el('p', 'cam-cf-saved', 'También entraron: ' + names(others)));
    if (!canChoose() && window.camPlayoffsCarga?.state()?.playoffs?.open) list.push(button('cam-cf-next is-always', 'Arma tu cuadro ›', () => window.camSectionTabs?.select?.('cuadro')));
    footBox.replaceChildren(...list);
  }
  const TEMPLE = '<svg viewBox="0 0 46 40" focusable="false"><path fill="#fabc55" d="M23 1 45 13H1Z"/><path fill="#f3ebdd" d="M3 14.500H43V18H3ZM6 20H12V33H6ZM16 20H21V33H16ZM25 20H30V33H25ZM34 20H40V33H34Z"/><path fill="#fabc55" d="M1 35H45V39H1Z"/></svg>';
  const onTab = () => document.body.dataset.camSection === 'nfl' && document.body.dataset.camTab === 'takes';
  function paint() {
    const on = state && draft && onTab() && (canChoose() || draft.picks.length);
    root.hidden = !on;
    if (!on) { root.replaceChildren(); return; }
    const text = words(), keyed = root.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const small = !opened && !touched && (!canChoose() || done());
    root.classList.toggle('cam-tm', small);
    if (small) {
      const b = window.camTemporada?.piece('line', { art: drawing('cam-tm-medal', TEMPLE), title: text.title, note: text.lead.replace(/\.$/, ''), go: () => { opened = true; paint(); root.querySelector('h2')?.focus({ preventScroll: true }); } });
      if (b) { b.dataset.key = 'open'; b.setAttribute('aria-expanded', 'false'); root.replaceChildren(b); if (keyed) b.focus({ preventScroll: true }); return; }
    }
    const head = el('header', 'cam-cf-head'); head.append(el('h2', 'cam-cf-title', text.title, { id: 'camQuienLlegaTitulo', tabindex: '-1' }), el('p', 'cam-cf-lead', text.lead));
    const card = el('div', 'cam-cf-card'), tabs = el('div', 'cam-cf-tabs', null, { role: 'group', 'aria-label': 'Conferencia' }), confs = el('div', 'cam-cf-confs'), choosing = canChoose();
    for (const conf of CONFS) {
      const tab = button('cam-cf-tab', null, () => show(conf), { 'aria-pressed': active === conf, 'data-key': 'tab' + conf });
      tab.append(el('strong', null, conf)); if (choosing) tab.append(' ', el('span', null, count(conf)));
      tabs.append(tab);
      const box = el('section', 'cam-cf-conf' + (active === conf ? ' is-active' : ''), null, { 'aria-label': conf, 'data-conf': conf }), band = el('div', 'cam-cf-band');
      band.append(el('h3', null, conf)); if (choosing) band.append(el('span', null, count(conf)));
      box.append(band, temple(conf)); if (choosing) box.append(choices(conf));
      confs.append(box);
    }
    footBox = el('div', 'cam-cf-foot', null, { 'aria-live': 'polite' });
    card.append(tabs, confs); root.replaceChildren(head, card, footBox); foot();
    if (keyed) root.querySelector('[data-key="' + keyed + '"]')?.focus({ preventScroll: true });
  }

  /* ---------- Leer ---------- */
  function load(force) {
    const c = client();
    if (!c || (!force && !onTab())) return Promise.resolve();
    if (!force && loadedFor === viewer() && Date.now() - loadedAt < STALE) { paint(); return Promise.resolve(); }
    if (loading) { again ||= !!force; return loading; }
    const who = viewer();
    loading = (async () => {
      try {
        const { data, error } = await c.rpc('cam_clasificados_state');
        if (error) throw error;
        state = Array.isArray(data?.teams) && data.teams.length ? data : null; loadedAt = Date.now(); loadedFor = who;
        if (state) {
          if (draftFor !== who + ':' + state.season || !draft) recover();
          else if (!saving) draft = stored(who) || saved();
          if (free(active) <= 0 && CONFS.some(conf => free(conf) > 0)) active = CONFS.find(conf => free(conf) > 0);
        }
      } catch { if (!loadedAt) return; }
      paint();
      if (state && who && draft.picks.length) void save();
    })().finally(() => { loading = null; if (again || loadedFor !== viewer()) { again = false; if (loadedAt) void load(true); } });
    return loading;
  }
  let was = false;
  new MutationObserver(() => {
    const now = onTab(); if (now === was) return; was = now;
    if (!now) { touched = opened = false; note = null; paint(); } else void load();
  }).observe(document.body, { attributes: true, attributeFilter: ['data-cam-tab', 'data-cam-section'] });
  // De día y de noche, el escudo de cada botón es otro.
  new MutationObserver(() => { if (!root.hidden) paint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
  window.addEventListener('cam:admin-state-change', () => { if (loadedFor !== viewer()) void load(true); });
  window.camClasificados = Object.freeze({ refresh: () => load(true), _draft: () => draft });
  was = onTab(); void load();
})();
