/* CAM SPORTS · NFL y Fútbol, pestaña «Hoy» (22 dic 2026, pedido de Eduard). Teléfono.
   Las dos secciones abren con el mismo orden:
     1. ¿Quién gana?: el duelo de cam-nfl-semana.js / cam-football-semana.js, sin tocar.
     2. El Take: un solo Take abierto de ese deporte (cam-take-boleto.js).
     3. Power Rankings: los cinco primeros en una lista quieta; el resto, al tocar «Ver los diez».
     4. Noticias del deporte (las de siempre).
   Este archivo solo pinta el enlace a la quiniela, el hueco del Take y la lista (#camHoy). El orden y lo
   que se ve en cada pestaña están en cam-sport-hoy.css. La lista copia el ranking publicado
   (#rankingList / #championsList): ni otra consulta ni posiciones propias. */
(() => {
  'use strict';
  const main = document.getElementById('mainContent');
  const takesRoot = document.getElementById('freeTakes');
  if (!main || !takesRoot || document.getElementById('camHoy')) return;

  const SPORTS = {
    nfl: { title: 'El Take de la NFL', takes: ['nfl'], list: 'rankingList', edition: 'rankingEdition', ranking: 'Power Rankings' },
    futbol: { title: 'El Take del fútbol', takes: ['football', 'laliga', 'premier', 'ligamx', 'champions'], list: 'championsList', edition: 'championsEdition', ranking: 'Power Rankings' }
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
  const sportNow = () => (document.body.dataset.camTab === 'hoy' && SPORTS[document.body.dataset.camSection] ? document.body.dataset.camSection : null);

  const root = el('div', 'cam-hoy', null, { id: 'camHoy' });
  const all = el('div', 'cam-hoy-all');
  all.append(button('cam-hoy-more', 'Ver todos los partidos ›', () => window.camSectionTabs?.select('semana')));
  // Un boleto por deporte (cam-take-boleto.js); solo se ve el de la sección abierta.
  const boletos = Object.fromEntries(Object.entries(SPORTS).map(([key, cfg]) =>
    [key, window.camTakeBoleto?.create({ id: 'camHoyTake-' + key, title: cfg.title, sports: cfg.takes, active: () => sportNow() === key })]).filter(([, b]) => b));
  const rankBox = el('section', 'cam-hoy-rank', null, { 'aria-labelledby': 'camHoyRankTitle' });
  rankBox.hidden = true;
  root.append(all, ...Object.values(boletos).map(b => b.node), rankBox);
  takesRoot.after(root);

  const state = { ranksOpen: {} };
  function showTake() {
    const sport = sportNow();
    for (const [key, b] of Object.entries(boletos)) if (key !== sport) b.node.hidden = true;
    boletos[sport]?.show();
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
      for (const img of copy.querySelectorAll('img')) {
        const emblem = img.closest('.ae-team-emblem');
        img.addEventListener('load', () => emblem?.classList.add('ae-logo-loaded'));
        img.addEventListener('error', () => img.remove());
        if (img.complete && img.naturalWidth) emblem?.classList.add('ae-logo-loaded');
      }
      list.append(copy);
    }
    rankBox.replaceChildren(head, list);
  }

  /* ---------- Cuándo se pinta ---------- */
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!sportNow()) return;
      showTake(); paintRank();
    });
  }
  new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['data-cam-tab', 'data-cam-section'] });
  for (const { list } of Object.values(SPORTS)) {
    const source = document.getElementById(list);
    if (source) new MutationObserver(schedule).observe(source, { childList: true });
  }
  window.camSportHoy = Object.freeze({ refresh: schedule, _state: state });
  schedule();
})();
