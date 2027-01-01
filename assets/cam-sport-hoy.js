/* CAM SPORTS · NFL y Fútbol, pestaña «Hoy» (22 dic 2026, pedido de Eduard). Teléfono.
   Las dos secciones abren con el mismo orden:
     1. ¿Quién gana?: el partido de cam-nfl-semana.js / cam-football-semana.js, dibujado como boleto
        (cam-duelo-boleto.js). Debajo, ¿Quién será campeón? mientras se pueda elegir
        (ae-season-predictions.js).
     2. El Take: un solo Take abierto de ese deporte (cam-take-boleto.js).
     3. Power Rankings: un boleto con los cinco primeros; el resto, al tocar «Ver los diez». El papel
        pregunta «¿Cambiarías algo?» y abre la nota de ese ranking, donde se comenta.
        Con el modo edición encendido, los admins tienen aquí «Editar ranking».
     4. Últimas noticias: las tres más nuevas de ese deporte, en lista (#camSportNews). La pestaña
        Noticias y el bloque grande se quitaron el mismo día (pedidos de Eduard). En escritorio
        cierran la página (cam-escritorio.js las coloca).
   Este archivo solo pinta el hueco del Take, el ranking y las noticias (#camHoy, #camSportNews). El orden y lo
   que se ve en cada pestaña están en cam-sport-hoy.css. La lista copia el ranking publicado
   (#rankingList / #championsList): ni otra consulta ni posiciones propias. */
(() => {
  'use strict';
  const main = document.getElementById('mainContent');
  const takesRoot = document.getElementById('freeTakes');
  if (!main || !takesRoot || document.getElementById('camHoy')) return;

  const SPORTS = {
    nfl: { title: 'El Take de la NFL', takes: ['nfl'], list: 'rankingList', edition: 'rankingEdition', edit: 'rankingEditButton', scope: 'nfl', league: 'NFL' },
    futbol: { title: 'El Take del fútbol', takes: ['football', 'laliga', 'premier', 'ligamx', 'champions'], list: 'championsList', edition: 'championsEdition', edit: 'championsEditButton', scope: 'ucl', league: 'Champions' }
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
  // Un boleto por deporte (cam-take-boleto.js); solo se ve el de la sección abierta.
  const boletos = Object.fromEntries(Object.entries(SPORTS).map(([key, cfg]) =>
    [key, window.camTakeBoleto?.create({ id: 'camHoyTake-' + key, title: cfg.title, sports: cfg.takes, active: () => sportNow() === key })]).filter(([, b]) => b));
  const rankBox = el('section', 'cam-hoy-rank', null, { id: 'camHoyRank', 'aria-labelledby': 'camHoyRankTitle' });
  rankBox.hidden = true;
  root.append(...Object.values(boletos).map(b => b.node), rankBox);
  const newsBox = el('section', 'cam-sn', null, { id: 'camSportNews', 'aria-labelledby': 'camSportNewsTitle' });
  newsBox.hidden = true;
  takesRoot.after(root, newsBox);

  const state = { ranksOpen: {} };
  // Con dos columnas (cam-ordenador.css) los diez llenan la derecha: se abren enteros.
  const wide = window.matchMedia('(min-width: 1024px)');
  function showTake() {
    const sport = sportNow();
    for (const [key, b] of Object.entries(boletos)) if (key !== sport) b.node.hidden = true;
    boletos[sport]?.show();
  }

  /* ---------- Power Rankings ---------- */
  // La nota publicada de ese ranking (la que ya usa «por qué está en este puesto»); sin nota no hay pregunta.
  const rankingNote = scope => { try { return window.aeRankingNotes?.notesFor(scope).article || null; } catch { return null; } };
  function paintRank() {
    const sport = sportNow();
    if (!sport) return;
    const cfg = SPORTS[sport];
    const rows = [...(document.getElementById(cfg.list)?.children || [])];
    rankBox.hidden = rows.length < 5;
    if (rankBox.hidden) { rankBox.replaceChildren(); return; }
    const open = state.ranksOpen[sport] ?? wide.matches;
    const head = el('div', 'cam-hoy-head');
    head.append(el('h2', 'cam-hoy-title', 'Power Rankings', { id: 'camHoyRankTitle' }));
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
    const ticket = el('article', 'cam-ag-ticket');
    const band = el('div', 'cam-ag-band');
    band.append(el('span', null, document.getElementById(cfg.edition)?.textContent.trim() || 'Los diez mejores'), el('span', null, cfg.league));
    ticket.append(band, list);
    const note = rankingNote(cfg.scope);
    if (note) {
      const text = el('span', 'cam-ag-main-text');
      text.append(el('strong', 'cam-ag-main-title', '¿Cambiarías algo?'), el('span', 'cam-ag-main-note', 'Lee el análisis y dilo'));
      const go = el('span', 'cam-ag-go', null, { 'aria-hidden': 'true' });
      go.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"><path d="m9 5 7 7-7 7"/></svg>';
      const ask = button('cam-ag-main', null, () => window.openArticleModal?.(note.id));
      ask.append(text, go);
      ticket.append(el('div', 'cam-ag-cut', null, { 'aria-hidden': 'true' }), ask);
    }
    rankBox.replaceChildren(head, ticket);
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

  /* ---------- Últimas noticias ---------- */
  const NEWS = { nfl: 'NFL', futbol: 'Fútbol' };
  let newsKey = '';
  function paintNews() {
    const sport = sportNow();
    if (!NEWS[sport]) return;
    const all = typeof articles !== 'undefined' && Array.isArray(articles) ? articles : [];
    const shown = all.filter(a => a?.remote && a.id && a.title && categoryKey(a.category) === NEWS[sport])
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 3);
    newsBox.hidden = !shown.length;
    // Solo se repinta si cambian las notas: los me gusta y comentarios los actualiza syncArticleInteractions.
    const key = JSON.stringify([sport, shown.map(a => [a.id, a.title, a.image])]);
    if (key === newsKey) return;
    newsKey = key;
    const head = el('div', 'cam-sn-head');
    const more = el('button', 'cam-sn-more', 'Ver todas ›', { type: 'button', 'data-ae-news-category': NEWS[sport], 'aria-label': 'Ver todas las noticias de ' + NEWS[sport] });
    head.append(el('h2', 'cam-sn-title', 'Últimas noticias', { id: 'camSportNewsTitle' }), more);
    const list = el('ul', 'cam-sn-list');
    for (const a of shown) {
      const item = el('li', 'cam-sn-item');
      const open = () => window.openArticleModal?.(a.id);
      const media = el('span', 'cam-sn-media', null, { 'aria-hidden': 'true' });
      // Power Rankings y notas de un partido: el mismo dibujo que en Inicio, no la foto recortada.
      const art = window.camNewsArt?.(a);
      if (art) media.append(art);
      else if (/^https?:\/\//i.test(String(a.image || ''))) {
        const img = el('img', null, null, { alt: '', loading: 'lazy', decoding: 'async' });
        window.setImageFocus?.(img, a);
        img.addEventListener('error', () => img.remove());
        img.src = a.image;
        media.append(img);
      }
      media.addEventListener('click', open);
      const copy = el('div', 'cam-sn-copy');
      const title = el('h3', 'cam-sn-name');
      const read = button('cam-sn-open', null, open);
      read.append(...(window.camTitleParts?.(a.title) || [a.title]));   // el marcador, sin partirse
      title.append(read);
      copy.append(title);
      copy.insertAdjacentHTML('beforeend', window.renderArticleInteractions(a));
      item.append(media, copy);
      list.append(item);
    }
    newsBox.replaceChildren(head, list);
    if (typeof syncArticleInteractions === 'function') syncArticleInteractions();
  }

  /* ---------- Cuándo se pinta ---------- */
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      paintNews();
      if (!sportNow()) return;
      showTake(); paintRank();
    });
  }
  new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['data-cam-tab', 'data-cam-section'] });
  for (const { list, edit } of Object.values(SPORTS)) {
    const source = document.getElementById(list);
    if (source) new MutationObserver(schedule).observe(source, { childList: true });
    const editor = document.getElementById(edit);
    if (editor) new MutationObserver(schedule).observe(editor, { attributes: true, attributeFilter: ['class'] });
  }
  wide.addEventListener?.('change', schedule);
  window.camSportHoy = Object.freeze({ refresh: schedule, openRanking, _state: state });
  schedule();
})();
