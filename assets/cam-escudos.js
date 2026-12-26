/* CAM SPORTS · Escudos de equipos en modo noche (22 dic 2026, pedido de Eduard).
   ESPN sirve cada escudo en dos versiones: /500/ y /500-dark/, pensada para fondos oscuros. Con la
   primera, el Tottenham, los Giants o los Rams (azul marino) se perdían sobre el azul de la web.
   De noche se enseña la segunda en todas partes; de día, la que tenga el equipo. Si a un equipo le
   falta la versión de noche, se queda la de siempre. */
(() => {
  'use strict';
  if (window.camEscudos) return;
  const CREST = /^(https:\/\/a\.espncdn\.com\/i\/teamlogos\/[a-z]+)\/500\//;
  // Fondos claros también de noche, donde va el escudo de siempre: los discos de la conversación y de
  // Laureles y Columnas caídas, el cuadro de «por qué está en este puesto» y el equipo elegido (dorado) en las quinielas, la liguilla
  // y el cuadro de playoffs (también el campeón, en el trofeo), y la ficha «¿Quién gana?» del mazo de Takes, que es de papel.
  const LIGHT = ':is(#aeTakeDiscussion, .cam-tkl-card) .cam-tkv-crest, .cam-tk-card .cam-pt-crest, .ae-rank-note-logo, #camLiguilla :is(.cam-lg-team, .cam-lg-q8-team).is-chosen, #camPlayoffs .cam-po-team.is-gold, .cam-po-cup, '
    + ':is(#camNflQuiniela, #camFootballQuiniela) .cam-nfl-team.is-selected:not(.cam-nfl-game[data-state="fallo"] .cam-nfl-team:not(.is-winner))';
  const root = document.documentElement;
  const missing = new Set();
  const variant = url => CREST.test(url) ? url.replace(CREST, '$1/500-dark/') : '';
  const nightOf = url => { const night = variant(url); return missing.has(night) ? '' : night; };
  function sync(img) {
    const src = img.getAttribute('src') || '';
    // El de día va en un atributo: así lo llevan también las copias (la lista de Power Rankings de Hoy).
    // Si la web cambia de equipo en la misma imagen, el escudo de partida es el nuevo.
    let day = img.dataset.crestDay || '';
    if (!day || (src !== day && src !== variant(day))) {
      if (!CREST.test(src)) { if (day) delete img.dataset.crestDay; return; }
      day = img.dataset.crestDay = src;
    }
    const want = root.classList.contains('dark') && !img.closest(LIGHT) && nightOf(day) || day;
    if (src !== want) img.setAttribute('src', want);
  }
  const scan = node => {
    if (node.nodeType !== 1) return;
    if (node.localName === 'img') sync(node);
    else for (const img of node.getElementsByTagName('img')) sync(img);
  };
  // Antes que los avisos de cada módulo, que quitan el escudo cuando no carga.
  document.addEventListener('error', event => {
    const img = event.target;
    const day = img?.localName === 'img' && img.dataset.crestDay;
    if (!day || img.getAttribute('src') !== variant(day)) return;
    event.stopImmediatePropagation();
    missing.add(variant(day));
    img.setAttribute('src', day);
  }, true);
  new MutationObserver(list => {
    for (const change of list) {
      if (change.type === 'attributes') sync(change.target);
      else change.addedNodes.forEach(scan);
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  new MutationObserver(() => scan(document.body)).observe(root, { attributes: true, attributeFilter: ['class'] });
  scan(document.body);
  window.camEscudos = Object.freeze({ nightOf });
})();
