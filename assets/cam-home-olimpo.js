/* CAM SPORTS · El Ágora. Inicio comparte los botones y los datos del resto del sitio.
   15 dic 2026 (diseño «D · Fusión A + B» que eligió Eduard): arriba el titular
   «yo lo dije» y una barra para escribir (o dictar) el Take. 22 dic 2026: debajo, un solo
   Take para votar (cam-take-boleto.js). 23 dic 2026 («Inicio más calmado»): «Ahora,
   demuéstralo» ya no es un boleto. La escalera de rangos va de lado a lado y termina en el
   templo de la quiniela, con Leyenda CAM dentro; debajo, un botón a la quiniela que cierra
   antes. Al final, la Actualidad. */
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
  welcome.append(question, node('p', 'welcome-text', 'Eso es un Take: decir lo que va a pasar antes de que pase.'));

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

  /* ---------- Ahora, demuéstralo ---------- */
  const compete = node('section', 'compete');
  const heading = node('h2', 'heading', 'Ahora, demuéstralo');
  heading.id = 'camAgoraCompete';
  compete.setAttribute('aria-labelledby', heading.id);
  // Las reglas, dibujadas (24 dic 2026): lo que hay que leer va en pocas palabras y el resto se ve.
  // Son las de cam_league_outcome; el detalle completo está en el perfil, pestaña «Rangos».
  const leagues = window.CamLeagues;
  const hint = node('div', 'hint');
  const CHECK = 'M6.5 12.5l3.6 3.6 7.4-8', CROSS = 'M8 8l8 8M16 8l-8 8';
  const PERSON = 'M12 3.5a4.3 4.3 0 1 1 0 8.6 4.3 4.3 0 0 1 0-8.6ZM3.5 22c0-5 3.7-8 8.5-8s8.5 3 8.5 8Z';
  function rule(title, note, ...drawing) {
    const box = node('section', 'rule');
    box.append(node('h3', 'label', title), ...drawing, node('p', 'note', note));
    return box;
  }
  // Clasifica: una marca por resultado. Acertar o fallar cuenta igual.
  function quota(count, name, hits) {
    const box = node('div', 'quota'), marks = node('span', 'marks');
    marks.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) {
      const mark = node('span', 'mark');
      if (hits.includes(i)) mark.classList.add('is-hit');
      mark.append(icon(hits.includes(i) ? CHECK : CROSS));
      marks.append(mark);
    }
    const text = node('p', 'quota-text');
    text.append(node('strong', 'number', String(count)), ' ', node('span', 'quota-name', name));
    box.append(text, marks);
    return box;
  }
  const quotas = node('div', 'quotas');
  quotas.append(quota(5, 'Picks', [0, 1, 3]), quota(10, 'partidos por quiniela', [0, 2, 3, 5, 6, 9]));
  // Cierra el mes: de cada diez, dos bajan, seis siguen y dos suben.
  const month = node('div', 'month');
  for (const [zone, people, title, who] of [['down', 2, 'Bajas', '20\u00a0% inferior'], ['same', 6, 'Sigues igual', 'el resto'], ['up', 2, 'Subes', '20\u00a0% superior']]) {
    const part = node('div', 'zone'), crowd = node('span', 'crowd'), block = node('p', 'block');
    part.dataset.zone = zone;
    crowd.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < people; i++) crowd.append(icon(PERSON));
    block.append(node('strong', 'zone-title', title), ' ', node('span', 'zone-who', who));
    part.append(crowd, block);
    month.append(part);
  }
  // Dos meses seguidos que cambian el rango: un escudo, dos hojas de calendario y el escudo que queda.
  function twoMonths(from, text, to, empty) {
    const row = node('div', 'months');
    const shield = index => {
      const box = node('div', 'end');
      if (leagues) box.append(leagues.emblem(index), node('span', 'end-name', leagues.levels[index]));
      return box;
    };
    const sheet = number => {
      const box = node('div', 'sheet' + (empty ? ' is-empty' : ''));
      const inside = node('span', 'sheet-text', empty ? '' : text);
      if (empty) inside.append(icon(CROSS), node('span', 'rank-name', text));   // la equis se ve; el texto se lee en voz alta
      box.append(node('span', 'sheet-top', 'Mes ' + number), ' ', inside);
      return box;
    };
    const arrow = icon('M5 12h13M13 7l5 5-5 5');
    arrow.classList.add('cam-ag-arrow');
    row.append(shield(from), sheet(1), sheet(2), arrow, shield(to));
    return row;
  }
  hint.append(
    rule('Clasifica cada mes', 'Cuentan aciertos y fallos.', quotas),
    rule('Al cerrar el mes, de cada 10', 'En tu modalidad. Así llegas hasta Diamante.', month),
    rule('Dos meses sin clasificar, un rango menos', 'Nadie baja de Cobre. Los meses en pausa no cuentan.', twoMonths(3, 'Sin clasificar', 2, true)),
    rule('Leyenda CAM', 'Para conservarla, top 10\u00a0% cada mes.', twoMonths(5, 'Top 5\u00a0%', 6)),
    node('p', 'hint-end', 'Tu rango más alto aparece en tus Takes.')
  );
  hint.id = 'camAgoraInfo';
  hint.hidden = true;
  const info = button('info', 'Cómo subir ›', () => {
    hint.hidden = !hint.hidden;
    info.setAttribute('aria-expanded', String(!hint.hidden));
    info.textContent = hint.hidden ? 'Cómo subir ›' : 'Ocultar';
    info.setAttribute('aria-label', hint.hidden ? 'Cómo subir o bajar de rango' : 'Ocultar cómo subir o bajar de rango');
  });
  info.setAttribute('aria-label', 'Cómo subir o bajar de rango');
  info.setAttribute('aria-controls', hint.id);
  info.setAttribute('aria-expanded', 'false');
  const top = node('div', 'head');
  top.append(heading, info);

  // El templo de la quiniela (cam-templo.js) en pequeño: los colores salen de cam-home-olimpo.css.
  const TEMPLE = '<svg viewBox="0 0 112 106" aria-hidden="true" focusable="false">'
    + '<path class="is-stone" d="M3 100h106v6H3ZM8 94h96v6H8ZM9 36h13v4H9ZM28 36h13v4H28ZM71 36h13v4H71ZM90 36h13v4H90ZM10 40h11v54H10ZM29 40h11v54H29ZM72 40h11v54H72ZM91 40h11v54H91Z"/>'
    + '<path class="is-flute" d="M13.5 42v50M17.5 42v50M32.5 42v50M36.5 42v50M75.5 42v50M79.5 42v50M94.5 42v50M98.5 42v50"/>'
    + '<path class="is-beam" d="M6 30h100v6H6Z"/><path class="is-roof" d="M1.5 30 56 1.5 110.5 30Z"/></svg>';

  const ranks = node('ol', 'ranks');
  ranks.setAttribute('aria-label', 'Rangos de CAM SPORTS, de menor a mayor');
  leagues?.levels.forEach((name, index) => {
    const step = node('li', 'rank');
    const shield = leagues.emblem(index);
    step.dataset.rank = shield.dataset.rank;
    step.title = name;
    let top = shield;
    if (index === leagues.levels.length - 1) {   // el último rango espera dentro del templo
      top = node('span', 'temple');
      top.innerHTML = TEMPLE;
      top.append(shield);
    }
    step.append(top, node('span', 'step'), node('span', 'rank-name', name));
    ranks.append(step);
  });
  const ends = node('p', 'ends');
  ends.setAttribute('aria-hidden', 'true');
  const startEnd = node('span', 'end-start', 'Cobre · empiezas aquí');
  ends.append(startEnd, node('span', 'end-top', 'Leyenda CAM'));

  const play = sport => {
    if (window.camHomeJornada?.playQuiniela) window.camHomeJornada.playQuiniela(sport);
    else window.camGoQuiniela?.(sport);
  };
  // Un solo botón, a la quiniela que cierra antes. La otra y los Picks están en la barra de abajo.
  const QUINIELAS = { nfl: 'Quiniela NFL', football: 'Quiniela de fútbol' };
  let soon = 'nfl';
  const main = button('main', '', () => play(soon));
  const mainText = node('span', 'main-text');
  const mainNote = node('span', 'main-note');   // qué quiniela es y cuándo cierra
  const mainTitle = node('strong', 'main-title');
  mainText.append(mainTitle, mainNote);
  const go = node('span', 'go');
  go.append(icon('M9 5l7 7-7 7'));
  main.append(mainText, go);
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
    mainNote.textContent = QUINIELAS[soon] + (next ? ' · cierra en ' + left(next.kickoff) : '');
  }
  paintNext();
  document.addEventListener('cam:home-painted', paintNext);
  setInterval(() => { if (!document.hidden && active()) paintNext(); }, 60000);

  const climb = node('div', 'climb');
  if (ranks.childElementCount) climb.append(ranks, ends);
  const playBox = node('div', 'play');
  playBox.append(main);
  climb.append(playBox);
  compete.append(top, hint, climb);

  // El escalón propio sale del escudo de la cabecera (sin sesión: Cobre).
  const headerRank = $('camHeaderRank');
  function syncMine() {
    const key = headerRank && !headerRank.hidden ? headerRank.dataset.rank : '';
    const index = leagues ? ['cobre', 'bronce', 'plata', 'oro', 'platino', 'diamante', 'leyenda'].indexOf(key) : -1;
    [...ranks.children].forEach((step, i) => {
      step.classList.toggle('is-mine', index >= 0 && step.dataset.rank === key);
      step.classList.toggle('is-here', i === Math.max(0, index));   // el escalón dorado: el tuyo o, sin rango, Cobre
    });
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
