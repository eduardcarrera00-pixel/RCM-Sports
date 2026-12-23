/* CAM SPORTS · «¿Quién será campeón?» de Fútbol y NFL.
 * 23 dic 2026 (pedido de Eduard): se elige en Hoy (en el ordenador, en la página del deporte) y,
 * una vez elegido, solo sale en el perfil («Campeones elegidos», cam-profile-overview.js), nunca
 * en la quiniela. Aquí solo se ve lo que la persona todavía puede elegir: ni lo ya elegido, ni lo
 * cerrado, ni los resultados. Sin nada por elegir, el bloque no sale.
 *   · Justo después de elegir queda un recibo que lleva al perfil; se va al salir de Hoy.
 *   · En la vista de admin salen además las preguntas cerradas a las que les falta el resultado.
 * Usa las preguntas de ae_take_questions; los puntos se suman a la clasificación de la quiniela
 * (desde el 18 dic 2026) cuando se confirma el resultado. La elección es definitiva.
 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = String(text); if (cls) n.className = cls; return n; };
  const LEAGUES = { laliga: 'LaLiga', premier: 'Premier League', ligamx: 'Liga MX', champions: 'Champions', nfl: 'NFL', colegial: 'Colegial' };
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
  let saved = null;            // { id, option } recién elegida en esta visita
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
  const initials = label => /^otro\b/i.test(label) ? 'OTRO' : String(label).split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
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

  const picked = q => mine.some(m => m.question_id === q.id);
  function visibleQuestions() {
    return questions.filter(q => allowedCompetition(q) && q.status === 'open' &&
      (saved?.id === q.id || (isOpen(q) ? !picked(q) : isAdmin())));
  }

  function choose(competition) {
    active = competition; saved = null;
    status(''); render();
    $('aeSeasonTabs')?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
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

    if (saved?.id === q.id) { body.append(...receipt(q)); return card; }
    if (!open) { body.append(adminTools(q)); return card; }

    const all = sortOptions(q, optionsOf(q));
    const shown = expanded.has(q.id) || all.length <= FIRST + 1 ? all : all.slice(0, FIRST);
    const grid = el('div', null, 'cam-camp-options');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', q.prompt);
    for (const o of shown) {
      const value = pointsOf(q, o);
      const b = el('button', null, 'cam-camp-option');
      b.type = 'button'; b.dataset.team = o.label;
      b.append(crestOf(q, o), el('span', shortName(q, o), 'cam-camp-name'), el('span', '+' + value, 'cam-camp-points'));
      b.setAttribute('aria-label', o.label + ', ' + value + ' puntos si es campeón');
      b.disabled = busy;
      b.addEventListener('click', () => submit(q, o));
      grid.append(b);
    }
    body.append(grid);
    if (shown.length < all.length) {
      const more = el('button', 'Ver los ' + all.length + ' ›', 'cam-camp-all');
      more.type = 'button';
      more.addEventListener('click', () => {
        expanded.add(q.id); render();
        $('aeSeasonList')?.querySelectorAll('.cam-camp-option')[FIRST]?.focus({ preventScroll: true });
      });
      body.append(more);
    }
    body.append(el('p', 'Solo se elige una vez. Si aciertas, los puntos se suman a tu quiniela.', 'cam-camp-note'));
    return card;
  }

  // El recibo: dice dónde queda la elección y ofrece la siguiente liga por elegir.
  function receipt(q) {
    const o = saved.option;
    const row = el('div', null, 'cam-camp-saved');
    const copy = el('div', null, 'cam-camp-saved-copy');
    const title = el('p', 'Elegiste ' + shortName(q, o), 'cam-camp-saved-title');
    title.tabIndex = -1;
    copy.append(title, el('p', '+' + pointsOf(q, o) + ' puntos si es campeón. Lo tienes en tu perfil.', 'cam-camp-note'));
    row.append(crestOf(q, o), copy);
    const actions = el('div', null, 'cam-camp-actions');
    const see = el('button', 'Ver en mi perfil', 'cam-camp-action');
    see.type = 'button';
    see.addEventListener('click', () => { openProfile(); forget(); });
    actions.append(see);
    const next = ORDER.find(c => visibleQuestions().some(x => x.competition === c && x.id !== q.id && isOpen(x)));
    if (next) {
      const b = el('button', next === q.competition ? 'Siguiente ›' : 'Elegir ' + LEAGUES[next].replace(' League', ''), 'cam-camp-action is-plain');
      b.type = 'button';
      b.addEventListener('click', () => choose(next));
      actions.append(b);
    }
    return [row, actions];
  }
  function forget() { if (saved) { saved = null; status(''); render(); } }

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

  function render() {
    const root = $('aeSeasonPredictions');
    if (!root) return;
    const list = visibleQuestions();
    const leagues = ORDER.filter(c => list.some(q => q.competition === c));
    root.hidden = !section || !leagues.length;
    if (root.hidden) return;
    if (!leagues.includes(active)) active = leagues.find(c => list.some(q => q.competition === c && isOpen(q))) || leagues[0];

    const tabs = $('aeSeasonTabs');
    tabs.replaceChildren(...leagues.map(c => {
      const b = el('button', LEAGUES[c] || c, 'cam-camp-tab'); b.type = 'button';
      b.setAttribute('aria-pressed', String(c === active));
      b.addEventListener('click', () => choose(c));
      return b;
    }));
    tabs.hidden = leagues.length < 2;

    const shown = list.filter(q => q.competition === active)
      .sort((a, b) => (b.id === saved?.id) - (a.id === saved?.id) || isOpen(b) - isOpen(a) || (b.period === 'season') - (a.period === 'season') || new Date(a.closes_at) - new Date(b.closes_at));
    $('aeSeasonList').replaceChildren(...shown.map(renderQuestion));
  }

  async function submit(q, o) {
    if (busy) return;
    const api = client();
    if (!api) return status('La conexión no está disponible.');
    if (!user || user.is_anonymous) { if (typeof openUserAuthModal === 'function') openUserAuthModal(); else status('Inicia sesión para participar.'); return; }
    if (!confirm('Tu campeón: ' + o.label + ' (+' + pointsOf(q, o) + ' pts si aciertas).\nNo podrás cambiarlo después.')) return;
    busy = true; render(); status('Guardando…');
    try {
      const r = await api.rpc('ae_submit_take', { p_question_id: q.id, p_option_id: o.id });
      if (r.error) throw r.error;
      saved = { id: q.id, option: o };
      mine.push({ question_id: q.id, option_id: o.id, awarded_points: 0 });
      status('');
    } catch (e) { status(e.message || 'No se pudo guardar tu elección. Inténtalo otra vez.'); }
    finally { busy = false; render(); }
    if (saved?.id === q.id) $('aeSeasonList')?.querySelector('.cam-camp-saved-title')?.focus({ preventScroll: true });
  }

  async function adminAction(name, args, success) {
    busy = true; render();
    try { const r = await client().rpc(name, args); if (r.error) throw r.error; status(success); busy = false; await load(true); }
    catch (e) { status(e.message || 'No se pudo guardar.'); }
    finally { busy = false; render(); }
  }

  async function load(force) {
    const api = client();
    if (!api || !$('aeSeasonPredictions')) return;
    if (loaded && !force) { render(); return; }
    const seq = ++request;
    try {
      const auth = await api.auth.getUser();
      const before = user?.id;
      user = auth?.data?.user || null;
      if (user?.id !== before) { saved = null; active = ''; }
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
      if (seq !== request) return;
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
    if (changed) { active = ''; saved = null; status(''); }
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
    // El recibo dura mientras se sigue en Hoy.
    document.addEventListener('cam:section-tab', event => { if (event.detail?.tab !== 'hoy') forget(); });
    setSection(sportRoot?.dataset.sport || (typeof currentCategory === 'undefined' ? '' : currentCategory));
  });
  window.aeSeasonPredictions = { refresh: () => load(true), rerender: () => { if (loaded) render(); }, setSection, openProfile,
    crest: (competition, label) => logoOf({ competition }, { label }) };
})();
