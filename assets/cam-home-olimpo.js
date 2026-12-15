/* CAM SPORTS · El Ágora. Inicio comparte los botones y los datos del resto del sitio.
   15 dic 2026 (diseño «D · Fusión A + B» que eligió Eduard): arriba el titular
   «yo lo dije», una barra para escribir (o dictar) el Take y «Lo que dice la
   afición» con tres Takes en vertical; abajo «¿Por qué competir?» con los
   escudos sobre escalones y la Actualidad en lista. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('camHomeJornada');
  if (!root || root.querySelector('.cam-ag-intro')) return;
  const takes = root.querySelector('[data-row="takes"]');
  if (!takes) return;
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

  /* ---------- Lo que dice la afición ---------- */
  const heading = takes.querySelector('.cam-hj-heading');
  if (heading) heading.textContent = 'Lo que dice la afición';
  // En el teléfono se ven tres Takes; «Ver todos» despliega el resto de la lista.
  const more = node('button', 'more', 'Ver todos los Takes ›');
  more.type = 'button';
  more.setAttribute('aria-expanded', 'false');
  more.addEventListener('click', () => {
    const all = !takes.hasAttribute('data-all');
    takes.toggleAttribute('data-all', all);
    more.textContent = all ? 'Ver menos' : 'Ver todos los Takes ›';
    more.setAttribute('aria-expanded', String(all));
    if (!all) takes.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  function visibleTrack() {
    return [...takes.querySelectorAll('.cam-home-takes-track')]
      .find(t => !t.hidden && !t.closest('[hidden]')) || null;
  }
  function syncMore() {
    const track = visibleTrack();
    const count = track ? [...track.children].filter(n => !n.classList.contains('cam-hj-empty') && !n.classList.contains('ae-discovery-empty')).length : 0;
    // Solo se toca si cambia: el observador de abajo también ve este atributo.
    if (more.hidden !== (count <= 3)) more.hidden = count <= 3;
    if (track?.id && more.getAttribute('aria-controls') !== track.id) more.setAttribute('aria-controls', track.id);
  }
  takes.append(more);
  takes.querySelector('.cam-take-filters')?.addEventListener('click', () => queueMicrotask(syncMore));
  new MutationObserver(() => queueMicrotask(syncMore)).observe(takes, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });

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
  }, 'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 7v6m0 3.5v.25');
  info.setAttribute('aria-label', 'Cómo subir o bajar de rango');
  info.setAttribute('aria-controls', hint.id);
  info.setAttribute('aria-expanded', 'false');
  const top = node('div', 'copy');
  top.append(kicker, info);

  const reasons = node('ul', 'reasons');
  for (const [path, text] of [
    ['M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM4 10h16M9 3v4m6-4v4m-6 7.5 2 2 4-4', 'Tu Take queda con tu nombre y la fecha'],
    ['M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4.5a3 3 0 0 0 3 4M17 6h2.5a3 3 0 0 1-3 4M12 14v3m-3.5 3h7l-1-3h-5l-1 3Z', 'Sumas puntos en la quiniela y con tus Picks'],
    ['M12 2.5l7.5 3v6c0 4.6-3.2 8.2-7.5 10-4.3-1.8-7.5-5.4-7.5-10v-6l7.5-3ZM8.6 15 12 11.6l3.4 3.4M8.6 11 12 7.6l3.4 3.4', 'Cada mes, el 20 % mejor sube de rango']
  ]) {
    const li = node('li', 'reason');
    const mark = node('span', 'reason-icon');
    mark.append(icon(path));
    li.append(mark, node('span', 'reason-text', text));
    reasons.append(li);
  }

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
  const play = button('play', 'Jugar quiniela', () => {
    if (window.camHomeJornada?.playQuiniela) window.camHomeJornada.playQuiniela();
    else window.camGoQuiniela?.('nfl');
  }, 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7l5 3.6-2 5.4H9l-2-5.4L12 7Zm0 0V2M7 10.6l-4-1.2M17 10.6l4-1.2M9 16l-2.5 4.2M15 16l2.5 4.2');
  actions.append(play, button('pick', 'Subir un Pick', () => {
    if (window.aeOpenPickComposer) window.aeOpenPickComposer();
    else window.filterByCategory?.('Picks');
  }, 'M20 10a9 9 0 1 1-6-6M16 12a5 5 0 1 1-5-5m0 6L21 3m-5 5V4l3-3v4h4l-3 3Z'));

  compete.append(top, lead, hint, reasons);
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
  root.append(welcome, intro, takes, compete);
  const record = $('aeHomeTakeHistoric');
  if (record) root.append(record);
  if (news) {
    news.querySelector('.cam-hj-heading').textContent = 'Actualidad';
    root.append(news);
  }
  root.setAttribute('aria-labelledby', question.id);
  syncMore();
  const active = () => document.body.classList.contains('cam-home-jornada');
  function sync() {
    document.body.classList.toggle('cam-agora', active());
  }
  new MutationObserver(sync).observe(document.body, {attributes:true, attributeFilter:['class']});
  sync();
  window.camHomeOlimpo = Object.freeze({sync, active});
})();
