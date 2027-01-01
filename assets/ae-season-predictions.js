/* CAM SPORTS · «¿Quién será campeón?» de Fútbol y NFL.
 * 23 dic 2026 (pedido de Eduard): se elige en Hoy (en el ordenador, en la página del deporte) y,
 * una vez elegido, solo sale en el perfil («Campeones elegidos», cam-profile-overview.js), nunca
 * en la quiniela. Aquí solo se ve lo que la persona todavía puede elegir: ni lo ya elegido, ni lo
 * cerrado, ni los resultados. Sin nada por elegir, el bloque no sale.
 *   · En Fútbol sale también al final de Takes (30 dic 2026, pedido de Eduard). Es el mismo bloque.
 *   · Sin cuenta se elige igual; la cuenta se pide al confirmar y al entrar se guarda ese club.
 *   · Justo después de elegir queda un recibo que lleva al perfil; se va al cambiar de pestaña.
 *   · En la vista de admin salen además las preguntas cerradas a las que les falta el resultado.
 *   · Así se elige (30 dic 2026, «que elegir campeón sea más bonito»): una crátera por liga sobre el friso.
 *     Tocar un club lo lleva volando a su copa; se cambia tocando otro y solo cuenta al confirmar. Al
 *     guardar, la copa se enciende con sus laureles y se queda así mientras se siga en la pestaña.
 * Usa las preguntas de ae_take_questions; los puntos se suman a la clasificación de la quiniela
 * (desde el 18 dic 2026) cuando se confirma el resultado. La elección es definitiva.
 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = String(text); if (cls) n.className = cls; return n; };
  const LEAGUES = { laliga: 'LaLiga', premier: 'Premier League', ligamx: 'Liga MX', champions: 'Champions', nfl: 'NFL', colegial: 'Colegial' };
  const shortLeague = c => (LEAGUES[c] || c).replace(' League', '');   // «Premier»: con tres ligas, cada botón cabe en una línea
  const ORDER = ['laliga', 'premier', 'ligamx', 'champions', 'nfl', 'colegial'];
  const FOOTBALL = new Set(['laliga', 'premier', 'ligamx', 'champions']);
  const FOOTBALL_LOGO_IDS = {
    'fc barcelona': 83, 'barcelona': 83, 'real madrid': 86, 'atletico de madrid': 1068,
    'atletico madrid': 1068, 'sevilla': 243, 'real sociedad': 89, 'athletic club': 93,
    'celta': 85, 'celta vigo': 85, 'elche': 3751, 'espanyol': 88, 'getafe': 2922,
    'levante': 1538, 'rc deportivo': 90, 'deportivo': 90, 'real betis': 244,
    'valencia': 94, 'villarreal': 102, 'arsenal': 359, 'manchester city': 382,
    'chelsea': 363, 'liverpool': 364, 'manchester united': 360, 'aston villa': 362,
    'bournemouth': 349, 'brentford': 337, 'crystal palace': 384, 'everton': 368,
    'fulham': 370, 'leeds united': 357, 'newcastle united': 361,
    'nottingham forest': 393, 'tottenham': 367, 'tottenham hotspur': 367,
    'toluca': 223, 'america': 227, 'chivas': 219, 'guadalajara': 219,
    'cruz azul': 218, 'tigres': 232, 'tigres uanl': 232, 'monterrey': 220,
    'tijuana': 10125, 'atlas': 216, 'atlante': 226, 'leon': 228, 'necaxa': 229,
    'pachuca': 234, 'puebla': 231, 'pumas': 233, 'pumas unam': 233,
    'santos laguna': 225, 'santos': 225, 'paris saint-germain': 160,
    'bayern munchen': 132, 'bayern munich': 132, 'inter de milan': 110,
    'internazionale': 110, 'napoli': 114, 'borussia dortmund': 124, 'sporting cp': 2250
  };
  const FIRST = 6;   // favoritos a la vista; el resto, al tocar «Ver los N»
  let questions = [], options = [], mine = [], nflLogos = new Map(), user = null;
  let active = '', section = '', busy = false, request = 0, loaded = false;
  const saved = new Map();     // pregunta → club, lo elegido desde que se abrió esta pestaña
  const draft = new Map();     // pregunta → club tocado, aún sin confirmar
  const cups = new Map();      // liga → su copa: el mismo nodo siempre, para que se mueva en vez de aparecer
  const expanded = new Set();  // preguntas con todas las opciones a la vista

  const client = () => { try { return typeof db !== 'undefined' ? db : window.db; } catch { return window.db; } };
  const isAdmin = () => { try { return typeof currentAdmin !== 'undefined' && Boolean(currentAdmin); } catch { return false; } };
  const isOpen = q => q.status === 'open' && new Date(q.closes_at).getTime() > Date.now();
  const closeText = s => new Intl.DateTimeFormat('es', { timeZone: 'America/Toronto', day: 'numeric', month: 'short' }).format(new Date(s)).replace('.', '');
  const optionsOf = q => options.filter(o => o.question_id === q.id);
  const pointsOf = (q, o) => { const n = Number(o.points); return Number.isFinite(n) && n > 0 ? n : Number(q.points); };
  const status = text => { const n = $('aeSeasonStatus'); if (n) n.textContent = text || ''; };
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const sectionName = value => value === 'NFL' || value === 'nfl' ? 'nfl' : value === 'Fútbol' || value === 'football' ? 'football' : '';
  const allowedCompetition = q => section === 'nfl' ? q.competition === 'nfl' : section === 'football' && FOOTBALL.has(q.competition);
  const initials = label => String(label).split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const logoOf = (q, o) => {
    if (q.competition === 'nfl') return nflLogos.get(normalize(o.label)) || '';
    const id = FOOTBALL_LOGO_IDS[normalize(o.label)];
    return id ? 'https://a.espncdn.com/i/teamlogos/soccer/500/' + id + '.png' : '';
  };
  const sortOptions = (q, list) => list.slice().sort((a, b) =>
    (/^otro/i.test(a.label) ? 1 : 0) - (/^otro/i.test(b.label) ? 1 : 0) || pointsOf(q, a) - pointsOf(q, b) || a.label.localeCompare(b.label, 'es'));

  // «¿Quién será campeón de la Liga MX Apertura 2026?» → «Liga MX Apertura 2026»: el título ya hace la pregunta.
  const editionOf = q => (/^¿Quién será campeón de (?:la )?(.+)\?$/i.exec(String(q.prompt || '').trim()) || [])[1] || '';
  // En la NFL, el apodo («Chiefs»); en fútbol, el club entero.
  const shortName = (q, o) => q.competition === 'nfl' ? String(o.label).split(/\s+/).pop() : o.label;

  function crestOf(q, o) {
    if (/^otro\b/i.test(o.label)) return drawing('cam-camp-crest is-other', OTHER);
    const crest = el('span', null, 'cam-camp-crest');
    crest.setAttribute('aria-hidden', 'true');
    crest.append(el('span', initials(o.label), 'cam-camp-initials'));
    const logo = logoOf(q, o);
    if (logo) {
      const img = el('img'); img.alt = ''; img.width = 48; img.height = 48;
      img.loading = 'lazy'; img.decoding = 'async';
      img.addEventListener('load', () => crest.classList.add('is-loaded'));
      img.addEventListener('error', () => img.remove());
      img.src = logo;
      crest.append(img);
    }
    return crest;
  }

  /* La crátera: dibujo propio, el mismo trofeo griego del cuadro de la NFL (cam-playoffs.js) con el escudo más
     grande. Vacía, lleva una interrogación; con club, es de oro; guardada, salen los laureles y los rayos. */
  const leaves = Array.from({ length: 8 }, (_, i) => { const deg = 118 + i * 13.5, a = deg * Math.PI / 180;
    return '<g transform="translate(' + (60 + 62 * Math.cos(a)).toFixed(1) + ' ' + (58 + 58 * Math.sin(a)).toFixed(1) + ') rotate(' + (deg + 90) + ') scale(' + (.68 - i * .03).toFixed(2) + ')"><path d="M0 0C2-9 12-14 22-12 18-3 9 3 0 0Z"/><path d="M0 0C4 8 13 11 22 8 16 0 8-4 0 0Z"/></g>'; }).join('');
  const rays = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2, f = (d, b) => (60 + Math.cos(b) * d).toFixed(1) + ' ' + (50 + Math.sin(b) * d).toFixed(1);
    return '<path d="M' + f(46, a) + 'L' + f(620, a - .02) + 'L' + f(620, a + .13) + 'L' + f(46, a + .11) + 'Z"/>'; }).join('');
  const CUP = '<svg viewBox="0 0 120 128" focusable="false"><g class="is-rays">' + rays + '</g><circle class="is-sun" cx="60" cy="50" r="56"/>'
    + '<g class="is-laurel"><g>' + leaves + '</g><g transform="translate(120 0) scale(-1 1)">' + leaves + '</g></g>'
    + '<path class="is-handle" d="M28 29C8 24 5 53 19 61c5 3 10 4 16 3M92 29c20-5 23 24 9 32-5 3-10 4-16 3"/>'
    + '<path class="is-cup" d="M20 11H100V20H95C96 62 86 83 68 90V98H80V104H40V98H52V90C34 83 24 62 25 20H20Z"/>'
    + '<path class="is-step" d="M34 104H86V112H34ZM25 112H95V120H25ZM16 120H104V128.8H16Z"/>'
    + '<circle class="is-disc" cx="60" cy="49" r="26"/><path class="is-ask" d="M52.5 42.5A7.6 7.6 0 1 1 63 50.6C60.4 51.8 60 53.4 60 56.4M60 62.6V62.7"/></svg>';
  const SKY = '<svg viewBox="0 0 358 170" preserveAspectRatio="xMidYMax slice" focusable="false"><g class="is-star">'
    + [[24, 14], [62, 8], [104, 17], [118, 62], [150, 6], [206, 14], [240, 66], [262, 8], [304, 16], [338, 9], [10, 70]].map(([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 3 ? 1 : 1.5) + '"/>').join('')
    + '</g><path class="is-hill" d="M-400 170V118L-20 106L26 74L60 100L104 62L146 108H214L262 60L300 98L334 72L378 106L760 118V170Z"/></svg>';
  const drawing = (cls, markup) => { const n = el('span', null, cls); n.setAttribute('aria-hidden', 'true'); n.innerHTML = markup; return n; };
  // «Otro club» no tiene escudo: lleva uno en blanco.
  const OTHER = '<svg viewBox="0 0 48 48" focusable="false"><path d="M24 5 41 10V24C41 34 33 40 24 44 15 40 7 34 7 24V10Z"/><path d="M19.5 19.5A4.8 4.8 0 1 1 26.2 24.6C24.3 25.5 24 26.6 24 28.6M24 33.2V33.3"/></svg>';

  const picked = q => mine.some(m => m.question_id === q.id);
  function visibleQuestions() {
    return questions.filter(q => allowedCompetition(q) && q.status === 'open' &&
      (saved.has(q.id) || (isOpen(q) ? !picked(q) : isAdmin())));
  }

  function choose(competition) {
    active = competition;
    status(''); render();
  }
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  // El escudo sale de su casilla y sube a la copa.
  function fly(from, competition) {
    const home = cups.get(competition)?.querySelector('.cam-camp-crest'), a = from.getBoundingClientRect(), b = home?.getBoundingClientRect();
    if (!b?.width || still() || !home.animate) return;
    const ghost = from.cloneNode(true), x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2, s = a.width / b.width;
    ghost.classList.add('is-flying');
    for (const [k, v] of Object.entries({ left: b.left, top: b.top, width: b.width, height: b.height })) ghost.style.setProperty(k, v + 'px', 'important');
    $('aeSeasonPredictions').append(ghost); home.classList.add('is-landing');
    const run = ghost.animate([{ transform: `translate(${x}px,${y}px) scale(${s})` }, { transform: `translate(${x * .4}px,${y * .4 - 22}px) scale(${(s + 1.2) / 2})`, offset: .55 }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,.7,.25,1)' });
    run.onfinish = run.oncancel = () => { ghost.remove(); home.classList.remove('is-landing'); };
  }

  // El perfil propio (o el de otra persona) con «Campeones elegidos» abierto y a la vista. El perfil
  // sigue llegando por partes: se recoloca un momento, salvo que la persona ya lo esté moviendo.
  async function openProfile(userId) {
    if (userId) await window.openAePublicProfile?.(userId, true, 'perfil');
    else await window.openAeProfile?.();
    const find = () => document.querySelector('#aeProfileDialog[open] #camProfileOverview [data-kind="champions"]');
    if (!find()) return;
    find().open = true;
    let touched = false;
    const stop = () => { touched = true; };
    const gestures = ['pointerdown', 'wheel', 'keydown'];
    for (const name of gestures) document.addEventListener(name, stop, { capture: true, passive: true });
    for (const wait of [0, 300, 700]) {
      await new Promise(resolve => setTimeout(resolve, wait));
      if (touched || !find()) break;
      find().scrollIntoView({ block: 'center' });
    }
    for (const name of gestures) document.removeEventListener(name, stop, { capture: true });
  }

  function renderQuestion(q) {
    const card = el('article', null, 'cam-camp-ticket');
    const open = isOpen(q), edition = editionOf(q);
    const band = el('div', null, 'cam-camp-band');
    band.append(el('span', edition || LEAGUES[q.competition] || 'Campeón'),
      el('span', open ? 'Cierra el ' + closeText(q.closes_at) : 'Falta el resultado'));
    const body = el('div', null, 'cam-camp-body');
    card.append(band, body);
    if (!edition) body.append(el('h3', q.prompt, 'cam-camp-question'));

    if (saved.has(q.id)) { body.append(...receipt(q)); return card; }
    if (!open) { body.append(adminTools(q)); return card; }

    const all = sortOptions(q, optionsOf(q));
    const shown = expanded.has(q.id) || all.length <= FIRST + 1 ? all : all.slice(0, FIRST);
    const mineNow = draft.get(q.id);
    // Lo que ya habías tocado sigue a la vista aunque no sea de los favoritos.
    if (mineNow && !shown.some(o => o.id === mineNow.id)) shown.splice(-1, 1, all.find(o => o.id === mineNow.id) || shown.at(-1));
    const grid = el('div', null, 'cam-camp-options' + (shown.length > FIRST + 1 ? ' is-all' : ''));
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', q.prompt);
    const foot = el('div', null, 'cam-camp-foot');
    const paintFoot = () => (foot.classList.toggle('is-on', draft.has(q.id)), foot.replaceChildren(draft.has(q.id) ? confirmBar(q, draft.get(q.id)) : el('p', 'Solo se elige una vez. Si aciertas, suma a tu quiniela y a la Temporada.', 'cam-camp-note')));
    for (const o of shown) {
      const value = pointsOf(q, o);
      const b = el('button', null, 'cam-camp-option');
      b.type = 'button'; b.dataset.team = o.label;
      b.append(crestOf(q, o), el('span', shortName(q, o), 'cam-camp-name'), el('span', '+' + value + ' pts', 'cam-camp-points'));
      b.setAttribute('aria-label', o.label + ', ' + value + ' puntos si es campeón');
      b.setAttribute('aria-pressed', String(draft.get(q.id)?.id === o.id));
      b.disabled = busy;
      // Sin repintar la lista: los escudos no parpadean y el foco se queda donde está.
      b.addEventListener('click', () => {
        const again = draft.get(q.id)?.id === o.id;
        if (again) draft.delete(q.id); else draft.set(q.id, o);
        status('');
        for (const other of grid.children) other.setAttribute('aria-pressed', String(!again && other === b));
        paintFoot(); renderCups(visibleQuestions(), b.firstChild);
        if (!again) fly(b.firstChild, q.competition);
      });
      grid.append(b);
    }
    const ask = el('p', null, 'cam-camp-ask');
    ask.append(el('strong', 'Toca a tu campeón.'), ' ', el('span', 'Cuanto menos favorito, más puntos.'));
    body.append(ask, grid);
    if (shown.length < all.length) {
      const more = el('button', 'Ver los ' + all.length + ' ›', 'cam-camp-all');
      more.type = 'button';
      more.addEventListener('click', () => {
        expanded.add(q.id); render();
        $('aeSeasonList')?.querySelectorAll('.cam-camp-option')[FIRST]?.focus({ preventScroll: true });
      });
      body.append(more);
    }
    paintFoot();
    body.append(foot);
    return card;
  }
  // Nada se guarda hasta aquí: la elección es definitiva.
  function confirmBar(q, o) {
    const bar = el('div', null, 'cam-camp-confirm'), copy = el('div', null, 'cam-camp-confirm-copy');
    copy.setAttribute('role', 'status');
    copy.append(el('strong', shortName(q, o)), el('span', '+' + pointsOf(q, o) + ' puntos si es campeón. Después no se cambia.'));
    const go = el('button', busy ? 'Guardando…' : 'Confirmar', 'cam-camp-go');
    go.type = 'button'; go.disabled = busy;
    go.setAttribute('aria-label', 'Confirmar a ' + o.label);
    go.addEventListener('click', () => submit(q, o));
    bar.append(copy, go);
    return bar;
  }

  // El recibo: dice dónde queda la elección y ofrece la siguiente liga por elegir. El escudo está arriba, en su copa.
  function receipt(q) {
    const o = saved.get(q.id);
    const copy = el('div', null, 'cam-camp-saved');
    const title = el('p', 'Elegiste ' + shortName(q, o), 'cam-camp-saved-title');
    title.tabIndex = -1;
    copy.append(title, el('p', '+' + pointsOf(q, o) + ' puntos si es campeón. Lo tienes en tu perfil.', 'cam-camp-note'));
    const actions = el('div', null, 'cam-camp-actions');
    const see = el('button', 'Ver en mi perfil', 'cam-camp-action');
    see.type = 'button';
    see.addEventListener('click', () => { openProfile(); forget(); });
    const next = ORDER.find(c => visibleQuestions().some(x => x.competition === c && !saved.has(x.id) && isOpen(x)));
    if (next) {
      const b = el('button', next === q.competition ? 'Siguiente ›' : 'Elegir ' + shortLeague(next), 'cam-camp-action');
      b.type = 'button';
      b.addEventListener('click', () => { choose(next); $('aeSeasonList')?.querySelector('.cam-camp-option')?.focus({ preventScroll: true }); });
      see.classList.add('is-plain');
      actions.append(b);
    }
    actions.append(see);
    return [copy, actions];
  }
  function forget() { if (saved.size || draft.size) { saved.clear(); draft.clear(); status(''); render(); } }

  function adminTools(q) {
    const box = el('div', null, 'cam-camp-admin');
    const select = el('select');
    select.setAttribute('aria-label', 'Resultado oficial de ' + q.prompt);
    const empty = el('option', 'Resultado oficial…'); empty.value = ''; select.append(empty);
    for (const o of sortOptions(q, optionsOf(q))) { const n = el('option', o.label + ' · ' + pointsOf(q, o) + ' pts'); n.value = o.id; select.append(n); }
    const settle = el('button', 'Validar resultado'); settle.type = 'button';
    settle.addEventListener('click', async () => {
      if (!select.value || busy || !confirm('¿Confirmar el resultado oficial y repartir los puntos?')) return;
      await adminAction('ae_settle_take', { p_question_id: q.id, p_option_id: select.value }, 'Resultado confirmado. Los puntos ya cuentan en la quiniela.');
    });
    box.append(select, settle);
    const cancel = el('button', 'Anular pregunta', 'is-minor'); cancel.type = 'button';
    cancel.addEventListener('click', async () => {
      if (busy || !confirm('¿Anular esta pregunta para todos, sin repartir puntos?')) return;
      await adminAction('ae_void_take', { p_question_id: q.id }, 'Pregunta anulada.');
    });
    box.append(cancel);
    return box;
  }

  const byImportance = (a, b) => isOpen(b) - isOpen(a) || (b.period === 'season') - (a.period === 'season') || new Date(a.closes_at) - new Date(b.closes_at);
  // Las copas: una por liga, y son también el cambio de liga. from: el escudo que se acaba de tocar, ya cargado.
  function renderCups(list, from) {
    const box = $('aeSeasonTabs'), leagues = ORDER.filter(c => list.some(q => q.competition === c));
    if (!box.firstChild) box.append(drawing('cam-camp-sky', SKY));
    for (const c of leagues) if (!cups.has(c)) {
      const b = el('button', null, 'cam-camp-cup'); b.type = 'button';
      b.append(el('span', shortLeague(c), 'cam-camp-cup-name'), drawing('cam-camp-cup-art', CUP));
      b.addEventListener('click', () => { if (c !== active) choose(c); });
      cups.set(c, b);
    }
    const now = [...box.children].slice(1), nodes = leagues.map(c => cups.get(c));
    if (now.length !== nodes.length || now.some((n, i) => n !== nodes[i])) box.replaceChildren(box.firstChild, ...nodes);
    box.dataset.cups = String(leagues.length);
    for (const c of leagues) {
      const b = cups.get(c), q = list.filter(x => x.competition === c).sort((x, y) => saved.has(y.id) - saved.has(x.id) || byImportance(x, y))[0];
      const o = saved.get(q.id) || draft.get(q.id), won = saved.has(q.id), art = b.lastChild;
      b.setAttribute('aria-pressed', String(c === active));
      b.disabled = leagues.length < 2;
      b.setAttribute('aria-label', (LEAGUES[c] || c) + (!o ? ', sin elegir' : won ? ', elegiste ' + shortName(q, o) : ', sin confirmar'));
      b.classList.toggle('has-club', Boolean(o)); b.classList.toggle('is-won', won);
      if (b.dataset.club === (o?.id || '')) continue;
      b.dataset.club = o?.id || '';
      art.querySelector('.cam-camp-crest')?.remove();
      if (o) art.append(from && c === active ? from.cloneNode(true) : crestOf(q, o));
    }
  }

  function render() {
    const root = $('aeSeasonPredictions');
    if (!root) return;
    const list = visibleQuestions();
    const leagues = ORDER.filter(c => list.some(q => q.competition === c));
    root.hidden = !section || !leagues.length;
    if (root.hidden) return;
    if (!leagues.includes(active)) active = leagues.find(c => list.some(q => q.competition === c && isOpen(q))) || leagues[0];

    renderCups(list);
    const shown = list.filter(q => q.competition === active).sort((a, b) => saved.has(b.id) - saved.has(a.id) || byImportance(a, b));
    $('aeSeasonList').replaceChildren(...shown.map(renderQuestion));
  }

  // Sin cuenta: se pide y, al entrar, se guarda el club que ya había confirmado.
  async function signIn(q, o) {
    if (typeof aeRequestPublication !== 'function') { if (typeof openUserAuthModal === 'function') openUserAuthModal(); else status('Inicia sesión para participar.'); return; }
    await aeRequestPublication('champion', async () => {
      await load(true);
      const now = questions.find(x => x.id === q.id);
      if (!user || user.is_anonymous || !now || !isOpen(now)) return;
      active = now.competition;
      if (picked(now)) { draft.delete(now.id); render(); status('Con esta cuenta ya habías elegido. Lo tienes en tu perfil.'); return; }
      void submit(now, o);
    });
    const hint = $('aeAuthPublishHint');
    if (hint && !hint.hidden) hint.textContent = 'Para guardar a ' + o.label + ', crea tu cuenta o inicia sesión. Se guarda al entrar.';
  }

  async function submit(q, o) {
    if (busy) return;
    const api = client();
    if (!api) return status('La conexión no está disponible.');
    if (!user || user.is_anonymous) { void signIn(q, o); return; }
    busy = true; draft.set(q.id, o); render();
    try {
      const r = await api.rpc('ae_submit_take', { p_question_id: q.id, p_option_id: o.id });
      if (r.error) throw r.error;
      saved.set(q.id, o); draft.delete(q.id);
      mine.push({ question_id: q.id, option_id: o.id, awarded_points: 0 });
      status('');
    } catch (e) { status(e.message || 'No se pudo guardar tu elección. Inténtalo otra vez.'); }
    finally { busy = false; render(); }
    if (!saved.has(q.id)) return;
    $('aeSeasonList')?.querySelector('.cam-camp-saved-title')?.focus({ preventScroll: true });
    const cup = cups.get(q.competition);
    cup.classList.add('is-crowned'); setTimeout(() => cup.classList.remove('is-crowned'), 1400);
    // Que se vea encenderse la copa, también si se eligió desde el final de la lista.
    if (cup.getBoundingClientRect().top < 120) $('aeSeasonTitle').scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
  }

  async function adminAction(name, args, success) {
    busy = true; render();
    try { const r = await client().rpc(name, args); if (r.error) throw r.error; status(success); busy = false; await load(true); }
    catch (e) { status(e.message || 'No se pudo guardar.'); }
    finally { busy = false; render(); }
  }

  let latest = null;   // la lectura más nueva: quien espera a una que se quedó vieja espera a esta
  function load(force) {
    if (!client() || !$('aeSeasonPredictions')) return Promise.resolve();
    if (loaded && !force) { render(); return Promise.resolve(); }
    return latest = readAll(++request);
  }
  async function readAll(seq) {
    const api = client();
    try {
      const auth = await api.auth.getUser();
      const before = user?.id;
      user = auth?.data?.user || null;
      if (user?.id !== before) { saved.clear(); if (before) draft.clear(); active = ''; }   // quien entra no pierde lo que tocó
      const q = await api.from('ae_take_questions').select('id,competition,period,prompt,closes_at,points,status,correct_option_id,settled_at')
        .neq('status', 'void').order('closes_at', { ascending: true }).limit(200);
      if (q.error) throw q.error;
      const ids = (q.data || []).map(x => x.id);
      const [opts, preds, nfl] = await Promise.all([
        ids.length ? api.from('ae_take_options').select('id,question_id,label,points').in('question_id', ids) : { data: [], error: null },
        user ? api.from('ae_take_predictions').select('question_id,option_id,awarded_points').eq('user_id', user.id) : { data: [], error: null },
        api.from('nfl_teams').select('name,logo')
      ]);
      if (opts.error) throw opts.error;
      if (preds.error) throw preds.error;
      if (seq !== request) return latest;
      questions = q.data || []; options = opts.data || []; mine = preds.data || [];
      nflLogos = new Map((nfl.error ? [] : nfl.data || []).map(team => [normalize(team.name), team.logo]));
      loaded = true;
      render();
    } catch (e) {
      if (seq === request) status('No pudimos cargar las predicciones. ' + (e.message || ''));
    }
  }

  function setSection(value) {
    const next = sectionName(value);
    const changed = next !== section;
    section = next;
    if (changed) { active = ''; saved.clear(); draft.clear(); status(''); }
    if (!section) { render(); return; }
    if (loaded) render(); else load();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const sportRoot = $('freeTakes');
    if (sportRoot && 'MutationObserver' in window) {
      new MutationObserver(() => setSection(sportRoot.dataset.sport || (sportRoot.hidden ? '' : (typeof currentCategory === 'undefined' ? '' : currentCategory))))
        .observe(sportRoot, { attributes: true, attributeFilter: ['hidden', 'data-sport'] });
    }
    try { client()?.auth?.onAuthStateChange?.(() => setTimeout(() => { if (section) load(true); else loaded = false; }, 200)); } catch {}
    // El recibo dura mientras se sigue en la misma pestaña.
    document.addEventListener('cam:section-tab', forget);
    setSection(sportRoot?.dataset.sport || (typeof currentCategory === 'undefined' ? '' : currentCategory));
  });
  window.aeSeasonPredictions = { refresh: () => load(true), rerender: () => { if (loaded) render(); }, setSection, openProfile,
    crest: (competition, label) => logoOf({ competition }, { label }) };
})();
