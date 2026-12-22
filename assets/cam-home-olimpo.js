/* CAM SPORTS · El Ágora. Inicio comparte los botones y los datos del resto del sitio.
   15 dic 2026 (diseño «D · Fusión A + B» que eligió Eduard): arriba el titular
   «yo lo dije» y una barra para escribir (o dictar) el Take. 22 dic 2026: debajo, un solo
   Take para votar (cam-take-boleto.js) y «¿Por qué competir?» corto: los escudos sobre
   escalones y un botón a la quiniela que cierra antes. Al final, la Actualidad. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('camHomeJornada');
  if (!root || root.querySelector('.cam-ag-intro')) return;
  const SVG = 'http://www.w3.org/2000/svg';

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = 'cam-ag-' + cls;
    if (text) el.textContent = text;
    return el;
  }
  function icon(path) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', path);
    svg.append(p);
    return svg;
  }
  function button(cls, text, fn, path) {
    const b = node('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    if (path) b.prepend(icon(path));
    return b;
  }
  const PEN = 'M4 16 17 3a2.5 2.5 0 0 1 3.5 0l.5.5a2.5 2.5 0 0 1 0 3.5L8 20l-5 1 1-5ZM15 5l4 4';
  const MIC = 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21';
  const openTake = () => window.aeOpenTakeComposer?.();

  /* ---------- Bienvenida y barra para escribir ---------- */
  const welcome = node('div', 'welcome');
  welcome.id = 'camAgoraWelcome';
  const question = node('h2', 'question');
  question.id = 'camAgoraQuestion';
  question.append('¿Cuántas veces has dicho ', node('em', 'emphasis', '«yo lo dije»?'));
  welcome.append(question, node('p', 'welcome-text', 'Escríbelo aquí. Queda guardado con tu nombre y la fecha.'));

  const intro = node('section', 'intro');
  intro.setAttribute('aria-label', 'Publica tu Take');
  $('aeHomeTakePublish')?.addEventListener('click', openTake);
  const publish = button('publish', '', openTake, PEN);
  publish.append(node('span', 'placeholder', '¿Qué crees que va a pasar?'));
  publish.setAttribute('aria-label', 'Publicar mi Take: ¿qué crees que va a pasar?');
  publish.setAttribute('aria-haspopup', 'dialog');
  // El micrófono abre el formulario y empieza a escuchar en el mismo toque
  // (el navegador solo deja usar el micrófono tras un gesto de la persona).
  const mic = button('mic', '', () => {
    openTake();
    window.camTakeDictation?.start?.();
  }, MIC);
  mic.setAttribute('aria-label', 'Dictar mi Take');
  mic.setAttribute('aria-haspopup', 'dialog');
  intro.append(publish, mic);

  /* ---------- ¿Por qué competir? ---------- */
  const compete = node('section', 'compete');
  const kicker = node('p', 'kicker', '¿Por qué competir?');
  const lead = node('h3', 'lead');
  lead.id = 'camAgoraCompete';
  compete.setAttribute('aria-labelledby', lead.id);
  lead.append('Opinar es fácil. ', node('em', 'emphasis', 'Acertar te sube.'));
  const hint = node('div', 'hint');
  const rules = [
    ['Clasifica', 'En Picks necesitas 10 aciertos o fallos en el mes. En cada quiniela, pronostica al menos la mitad de los partidos terminados. Tu rango más alto aparece en tus takes.'],
    ['Subes', 'Si terminas el mes en el 20 % superior de tu modalidad, avanzas un rango hasta Diamante.'],
    ['Bajas', 'Si quedas en el 20 % inferior o pasas dos meses seguidos sin clasificar, bajas un rango. Los meses en pausa no cuentan. Cobre es el mínimo.'],
    ['Leyenda CAM', 'Desde Diamante, termina dos meses seguidos en el top 5 %. Mantente en el top 10 % cada mes para conservarlo.']
  ];
  for (const [label, text] of rules) {
    const line = node('p', 'rule');
    line.append(node('strong', 'label', label), ' · ', text);
    hint.append(line);
  }
  hint.id = 'camAgoraInfo';
  hint.hidden = true;
  const info = button('info', '', () => {
    hint.hidden = !hint.hidden;
    info.setAttribute('aria-expanded', String(!hint.hidden));
  }, 'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 11v5.5M12 7.5v.25');
  info.setAttribute('aria-label', 'Cómo subir o bajar de rango');
  info.setAttribute('aria-controls', hint.id);
  info.setAttribute('aria-expanded', 'false');
  const top = node('div', 'copy');
  top.append(kicker, info);

  const ranks = node('ol', 'ranks');
  ranks.setAttribute('aria-label', 'Rangos de CAM SPORTS, de menor a mayor');
  const leagues = window.CamLeagues;
  leagues?.levels.forEach((name, index) => {
    const step = node('li', 'rank');
    const shield = leagues.emblem(index);
    step.dataset.rank = shield.dataset.rank;
    step.title = name;
    step.append(shield, node('span', 'step'), node('span', 'rank-name', name));
    ranks.append(step);
  });
  const ends = node('p', 'ends');
  ends.setAttribute('aria-hidden', 'true');
  const startEnd = node('span', 'end-start', 'Cobre · empiezas aquí');
  ends.append(startEnd, node('span', 'end-top', 'Leyenda CAM'));

  const actions = node('div', 'actions');
  const play = sport => {
    if (window.camHomeJornada?.playQuiniela) window.camHomeJornada.playQuiniela(sport);
    else window.camGoQuiniela?.(sport);
  };
  // Un botón grande a la quiniela que cierra antes; la otra y los Picks, en enlaces pequeños.
  const QUINIELAS = { nfl: 'Quiniela NFL', football: 'Quiniela de fútbol' };
  let soon = 'nfl';
  const main = button('main', '', () => play(soon));
  const mainText = node('span', 'main-text');
  const mainNote = node('span', 'main-note');
  const mainTitle = node('strong', 'main-title');
  mainText.append(mainTitle, mainNote);
  main.append(mainText, icon('M9 5l7 7-7 7'));
  const links = node('div', 'links');
  const other = button('link', '', () => play(soon === 'nfl' ? 'football' : 'nfl'));
  const pick = button('link', 'Subir un Pick ›', () => {
    if (window.aeOpenPickComposer) window.aeOpenPickComposer();
    else window.filterByCategory?.('Picks');
  });
  links.append(other, pick);
  actions.append(main, links);
  function left(iso) {
    const m = Math.max(1, Math.round((Date.parse(iso) - Date.now()) / 6e4)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    const nb = '\u00a0';   // «2 d 11 h» no se parte en dos líneas
    if (d >= 1) return d + nb + 'd' + (h ? nb + h + nb + 'h' : '');
    return h >= 1 ? h + nb + 'h' + (m % 60 ? nb + (m % 60) + nb + 'min' : '') : m + nb + 'min';
  }
  function paintNext() {
    const next = window.camHomeJornada?.nextQuiniela?.();
    soon = next?.sport || 'nfl';
    // El editor solo juega la quiniela de la NFL.
    mainTitle.textContent = soon === 'nfl' ? '¿Le ganas al editor?' : '¿Quién gana?';
    mainNote.textContent = QUINIELAS[soon] + (next ? ' · cierra\u00a0en\u00a0' + left(next.kickoff) : '');
    other.textContent = QUINIELAS[soon === 'nfl' ? 'football' : 'nfl'] + ' ›';
  }
  paintNext();
  document.addEventListener('cam:home-painted', paintNext);
  setInterval(() => { if (!document.hidden && active()) paintNext(); }, 60000);

  compete.append(top, lead, hint);
  if (ranks.childElementCount) compete.append(ranks, ends);
  compete.append(actions);

  // El escalón propio sale del escudo de la cabecera (sin sesión: Cobre).
  const headerRank = $('camHeaderRank');
  function syncMine() {
    const key = headerRank && !headerRank.hidden ? headerRank.dataset.rank : '';
    const index = leagues ? ['cobre', 'bronce', 'plata', 'oro', 'platino', 'diamante', 'leyenda'].indexOf(key) : -1;
    for (const step of ranks.children) step.classList.toggle('is-mine', index >= 0 && step.dataset.rank === key);
    startEnd.textContent = index > 0 ? 'Cobre' : 'Cobre · empiezas aquí';
    const mine = ranks.querySelector('.is-mine');
    ranks.setAttribute('aria-label', 'Rangos de CAM SPORTS, de menor a mayor' + (mine ? '. Tu rango: ' + mine.title : ''));
  }
  if (headerRank) new MutationObserver(syncMine).observe(headerRank, { attributes: true, attributeFilter: ['data-rank', 'hidden'] });
  syncMine();

  /* ---------- Orden de la página ---------- */
  const news = root.querySelector('[data-row="news"]');
  const take = root.querySelector('.cam-boleto');
  root.append(welcome, intro, ...(take ? [take] : []), compete);
  const record = $('aeHomeTakeHistoric');
  if (record) root.append(record);
  if (news) {
    news.querySelector('.cam-hj-heading').textContent = 'Actualidad';
    root.append(news);
  }
  root.setAttribute('aria-labelledby', question.id);
  const active = () => document.body.classList.contains('cam-home-jornada');
  function sync() {
    document.body.classList.toggle('cam-agora', active());
  }
  new MutationObserver(sync).observe(document.body, {attributes:true, attributeFilter:['class']});
  sync();
  window.camHomeOlimpo = Object.freeze({sync, active});
})();
