/* CAM SPORTS · NFL y Fútbol, pestaña «Hoy» (22 dic 2026, pedido de Eduard). Teléfono.
   Las dos secciones abren con el mismo orden:
     1. ¿Quién gana?: el duelo de cam-nfl-semana.js / cam-football-semana.js, sin tocar.
     2. El Take: un solo Take abierto de ese deporte, con el boleto de la sección Takes.
     3. Power Rankings: los cinco primeros en una lista quieta; el resto, al tocar «Ver los diez».
        Con el modo edición encendido, los admins tienen aquí «Editar ranking».
   Sin noticias (pedido de Eduard, mismo día): se leen en Inicio.
   Este archivo solo pinta el enlace a la quiniela, el Take y la lista (#camHoy). El orden y lo
   que se ve en cada pestaña están en cam-sport-hoy.css. La lista copia el ranking publicado
   (#rankingList / #championsList): ni otra consulta ni posiciones propias.
   Tras votar no se enseña un porcentaje: se pregunta por qué y se ofrece el siguiente Take. */
(() => {
  'use strict';
  const main = document.getElementById('mainContent');
  const takesRoot = document.getElementById('freeTakes');
  if (!main || !takesRoot || document.getElementById('camHoy')) return;

  const SPORTS = {
    nfl: { title: 'El Take de la NFL', takes: ['nfl'], list: 'rankingList', edition: 'rankingEdition', edit: 'rankingEditButton', ranking: 'Power Rankings' },
    futbol: { title: 'El Take del fútbol', takes: ['football', 'laliga', 'premier', 'ligamx', 'champions'], list: 'championsList', edition: 'championsEdition', edit: 'championsEditButton', ranking: 'Power Rankings' }
  };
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
  const sportNow = () => (document.body.dataset.camTab === 'hoy' && SPORTS[document.body.dataset.camSection] ? document.body.dataset.camSection : null);

  const root = el('div', 'cam-hoy', null, { id: 'camHoy' });
  const all = el('div', 'cam-hoy-all');
  all.append(button('cam-hoy-more', 'Ver todos los partidos ›', () => window.camSectionTabs?.select('semana')));
  const takeBox = el('section', 'cam-hoy-take', null, { 'aria-labelledby': 'camHoyTakeTitle' });
  const rankBox = el('section', 'cam-hoy-rank', null, { id: 'camHoyRank', 'aria-labelledby': 'camHoyRankTitle' });
  takeBox.hidden = rankBox.hidden = true;
  root.append(all, takeBox, rankBox);
  takesRoot.after(root);

  /* ---------- El Take ---------- */
  const state = { takes: null, sealed: new Set(), time: 0, loading: false, shown: {}, said: null, busy: false, error: '', skipped: new Set(), ranksOpen: {} };
  async function load() {
    const c = client();
    if (!c || state.loading || (state.takes && Date.now() - state.time < 60000)) return;
    state.loading = true;
    try {
      const [feed, verdicts] = await Promise.all([c.rpc('ae_public_take_feed', { p_sport: 'all' }), c.rpc('ae_public_take_verdicts')]);
      if (feed.error) throw feed.error;
      state.takes = feed.data || [];
      state.sealed = new Set((verdicts?.error ? [] : verdicts?.data || []).filter(v => v.outcome).map(v => String(v.take_id)));
      state.time = Date.now();
    } catch { /* Sin conexión: el Take no sale y el resto de Hoy sigue igual. */ }
    finally { state.loading = false; paintTake(); }
  }
  // «¿Va a pasar?» solo se pregunta de lo que aún puede pasar: el título tiene que hablar en futuro
  // («ganará», «va a ganar»). Los que recuerdan algo ya visto siguen en la sección Takes.
  const FUTURE = /(?<!\p{L})(\p{L}+(rá|rán|ré|remos)|(va|van|voy|vamos) a)(?!\p{L})/iu;
  const LEAGUES = { nfl: 'NFL', football: 'Fútbol', futbol: 'Fútbol', champions: 'Champions', laliga: 'LaLiga', premier: 'Premier', ligamx: 'Liga MX' };
  const leagueOf = (t, sport) => LEAGUES[String(t.competition || '').toLowerCase()] || t.competition || (sport === 'nfl' ? 'NFL' : 'Fútbol');
  const votes = t => (Number(t.upvotes) || 0) + (Number(t.downvotes) || 0);
  function choose(sport) {
    const me = viewer()?.id;
    const open = window.camTakesOraculo?.isOpen;
    const list = (state.takes || []).filter(t => SPORTS[sport].takes.includes(t.sport) && !state.sealed.has(String(t.id)) &&
      FUTURE.test(t.title || '') && (!open || open(t)) && !(Number(t.my_vote) || 0) && !(me && String(t.author_id) === String(me)));
    const fresh = list.filter(t => !state.skipped.has(String(t.id)));
    return (fresh.length ? fresh : list).sort((a, b) => votes(b) - votes(a) || Date.parse(b.created_at) - Date.parse(a.created_at))[0] || null;
  }
  function openTakes() {
    if (typeof window.filterByCategory === 'function') window.filterByCategory('Takes');
  }
  async function vote(t, value) {
    if (state.busy) return;
    if (!viewer()) { window.openUserAuthModal?.(); return; }
    state.busy = true; state.error = ''; paintTake();
    try {
      const r = await client().rpc('ae_vote_free_take', { p_take_id: t.id, p_value: value });
      if (r.error) throw r.error;
      t.my_vote = value;
      state.said = { id: String(t.id), value };
      document.dispatchEvent(new CustomEvent('ae:takes-updated', { detail: { source: 'hoy', takeId: t.id } }));
    } catch { state.error = 'No se guardó tu voto. Inténtalo otra vez.'; }
    finally { state.busy = false; paintTake(); }
  }
  function next(sport) {
    if (state.shown[sport]) state.skipped.add(String(state.shown[sport].id));
    state.shown[sport] = null; state.said = null; state.error = '';
    paintTake();
    takeBox.querySelector('.cam-hoy-take-title')?.focus({ preventScroll: true });
  }
  function paintTake() {
    const sport = sportNow();
    if (!sport) return;
    const current = state.shown[sport];
    if (!current || (Number(current.my_vote) && state.said?.id !== String(current.id))) state.shown[sport] = choose(sport);
    const t = state.shown[sport];
    takeBox.hidden = !t;
    if (!t) { takeBox.replaceChildren(); return; }
    const head = el('div', 'cam-hoy-head');
    head.append(el('h2', 'cam-hoy-title', SPORTS[sport].title, { id: 'camHoyTakeTitle' }), button('cam-hoy-more', 'Ver más ›', openTakes, { 'aria-label': 'Ver más Takes' }));
    const card = el('article', 'cam-hoy-ticket');
    const top = el('div', 'cam-hoy-ticket-top');
    top.append(el('span', null, '@' + String(t.author || 'aficionado').replace(/^@+/, '')), el('span', null, leagueOf(t, sport)));
    const title = el('h3', 'cam-hoy-take-title', window.camTakesOraculo?.shortTitle?.(t) || t.title || 'Take', { tabindex: '-1' });
    const cut = el('div', 'cam-hoy-cut', null, { 'aria-hidden': 'true' });
    const foot = el('div', 'cam-hoy-ticket-foot');
    const said = state.said?.id === String(t.id) ? state.said : null;
    if (said) {
      foot.append(el('p', 'cam-hoy-said', 'Dijiste: ' + (said.value === 1 ? 'Va a pasar' : 'No va a pasar') + '. ¿Por qué?', { role: 'status' }));
      const row = el('div', 'cam-hoy-choices');
      row.append(button('cam-hoy-choice is-yes', 'Comentar', () => window.aeTakeReplies?.open(t, { focusComposer: true })),
        button('cam-hoy-choice is-plain', 'Siguiente Take ›', () => next(sport)));
      foot.append(row);
    } else {
      const row = el('div', 'cam-hoy-choices', null, { role: 'group', 'aria-label': '¿Va a pasar?' });
      for (const [cls, text, value] of [['is-no', 'No va a pasar', -1], ['is-yes', 'Va a pasar', 1]]) {
        const b = button('cam-hoy-choice ' + cls, text, () => vote(t, value));
        b.disabled = state.busy;
        row.append(b);
      }
      foot.append(row);
      if (state.error) foot.append(el('p', 'cam-hoy-error', state.error, { role: 'alert' }));
    }
    card.append(top, title, cut, foot);
    takeBox.replaceChildren(head, card);
  }

  /* ---------- Power Rankings ---------- */
  function paintRank() {
    const sport = sportNow();
    if (!sport) return;
    const cfg = SPORTS[sport];
    const rows = [...(document.getElementById(cfg.list)?.children || [])];
    rankBox.hidden = rows.length < 5;
    if (rankBox.hidden) { rankBox.replaceChildren(); return; }
    const open = Boolean(state.ranksOpen[sport]);
    const head = el('div', 'cam-hoy-head');
    const label = el('div');
    const edition = document.getElementById(cfg.edition)?.textContent.trim();
    label.append(el('h2', 'cam-hoy-title', cfg.ranking, { id: 'camHoyRankTitle' }));
    if (edition) label.append(el('p', 'cam-hoy-edition', (sport === 'futbol' ? 'Champions · ' : '') + edition));
    head.append(label);
    if (rows.length > 5) head.append(button('cam-hoy-more', open ? 'Ver cinco' : 'Ver los diez ›', () => {
      state.ranksOpen[sport] = !open; paintRank();
      rankBox.querySelector('.cam-hoy-more')?.focus({ preventScroll: true });
    }, { 'aria-expanded': String(open), 'aria-controls': 'camHoyRankList' }));
    const list = el('ol', 'cam-hoy-list', null, { id: 'camHoyRankList' });
    for (const row of rows.slice(0, open ? 10 : 5)) {
      const copy = row.cloneNode(true);
      copy.removeAttribute('id');
      copy.classList.remove('ae-rank-note-anchor');
      copy.tabIndex = 0;   // con teclado, Enter abre la nota del equipo (ae-ranking-notes.js)
      for (const img of copy.querySelectorAll('img')) {
        const emblem = img.closest('.ae-team-emblem');
        img.addEventListener('load', () => emblem?.classList.add('ae-logo-loaded'));
        img.addEventListener('error', () => img.remove());
        if (img.complete && img.naturalWidth) emblem?.classList.add('ae-logo-loaded');
      }
      list.append(copy);
    }
    rankBox.replaceChildren(head, list);
    // El editor de siempre: solo existe para admins y cam-global-edit.css lo enseña en modo edición.
    const edit = document.getElementById(cfg.edit);
    if (edit && !edit.classList.contains('hidden')) rankBox.append(button('cam-hoy-more cam-hoy-edit', edit.textContent.trim(), () => edit.click()));
  }
  // Los accesos al Top 10 («Ver Top 10», la «i») llegan aquí en el teléfono, con los diez abiertos.
  function openRanking() {
    if (!document.body.dataset.camTabs || !SPORTS[document.body.dataset.camSection]) return false;
    window.camSectionTabs?.select('hoy', { scroll: false });
    state.ranksOpen[document.body.dataset.camSection] = true;
    paintRank();
    if (!rankBox.hidden) rankBox.scrollIntoView({ block: 'start' });
    return true;
  }

  /* ---------- Cuándo se pinta ---------- */
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!sportNow()) return;
      paintTake(); paintRank(); void load();
    });
  }
  new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['data-cam-tab', 'data-cam-section'] });
  for (const { list, edit } of Object.values(SPORTS)) {
    const source = document.getElementById(list);
    if (source) new MutationObserver(schedule).observe(source, { childList: true });
    const editor = document.getElementById(edit);
    if (editor) new MutationObserver(schedule).observe(editor, { attributes: true, attributeFilter: ['class'] });
  }
  document.addEventListener('ae:takes-updated', event => {
    if (event.detail?.source === 'hoy') return;
    state.time = 0; schedule();
  });
  // Al entrar o salir de la cuenta cambian los votos propios.
  client()?.auth?.onAuthStateChange?.(event => {
    if (!['SIGNED_IN', 'SIGNED_OUT'].includes(event)) return;
    state.time = 0; state.shown = {}; state.said = null; schedule();
  });
  window.camSportHoy = Object.freeze({ refresh: schedule, openRanking, _state: state });
  schedule();
})();
