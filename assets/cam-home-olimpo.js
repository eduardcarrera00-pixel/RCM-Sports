/* CAM SPORTS · Inicio «Camino al Olimpo» en el teléfono (14 dic 2026).
   Pedido de Eduard: el centro de la página son los Takes y después se compite.
   Diseño F del lienzo «Inicio con el Take al centro»: la fecha en números
   romanos, «Eso que solo tú ves venir.» y un camino con una columna acanalada
   y tres pasos Α · Β · Γ:
     Α Tu Take  → tarjeta propia: «¿Qué va a pasar?», el ejemplo (abre el
                  formulario) y el micrófono (dicta con cam-take-dictado.js);
     Β Compite  → la sección «Quinielas» de siempre (cam-home-jornada.js);
     Γ Sube al Olimpo → los siete escudos de rango sobre escalones (los dibuja
                  CamLeagues.emblem); el rango propio sale de la cabecera.
   Después, una franja de meandro y «El Ágora» (los Takes de la comunidad).
   No pide nada nuevo a la base de datos ni mueve las secciones existentes:
   añade piezas dentro de #camHomeJornada y el orden lo pone cam-home-olimpo.css.
   Solo en el teléfono (≤ 760 px) y con Inicio activo; en escritorio no cambia. */
(() => {
  'use strict';

  const phone = window.matchMedia ? window.matchMedia('(max-width: 760px)') : null;
  const LEVELS = ['Cobre', 'Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Leyenda CAM'];
  const KEYS = ['cobre', 'bronce', 'plata', 'oro', 'platino', 'diamante', 'leyenda'];
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg>';

  function el(tag, text, className, attrs) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
    return node;
  }
  function roman(n) {
    let x = Math.max(1, Math.min(3999, Math.floor(Number(n) || 1))), out = '';
    for (const [v, s] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) {
      while (x >= v) { out += s; x -= v; }
    }
    return out;
  }
  function medal(letter, kind) {
    return el('span', letter, 'cam-ol-medal' + (kind ? ' is-' + kind : ''), { 'aria-hidden': 'true' });
  }
  function stepLabel(letter, text, kind, id) {
    const row = el('div', null, 'cam-ol-label');
    row.append(medal(letter, kind), el('span', text, 'cam-ol-label-text', id ? { id } : null));
    return row;
  }

  /* ---------- acciones ---------- */
  function openComposer() {
    if (typeof window.aeOpenTakeComposer === 'function') window.aeOpenTakeComposer();
  }
  // El reconocimiento de voz tiene que arrancar dentro del mismo toque (Safari lo exige):
  // primero se empieza a escuchar y después se abre el formulario, que recibe el texto.
  function dictate() {
    try { window.camTakeDictation?.start?.(); } catch {}
    openComposer();
  }
  function openRanks() {
    if (typeof window.openAeProfile === 'function') window.openAeProfile('rangos');
  }

  /* ---------- piezas ---------- */
  let built = null;
  function build() {
    if (built) return built;
    const hero = el('header', null, 'cam-ol-hero');
    const date = el('p', '', 'cam-ol-date');
    const title = el('h2', null, 'cam-ol-title');
    title.append(document.createTextNode('Eso que solo tú '), el('em', 'ves venir.'));
    hero.append(date, title, el('span', null, 'cam-ol-base', { 'aria-hidden': 'true' }));

    // Α · Tu Take
    const take = el('section', null, 'cam-ol-step cam-ol-take', { 'aria-labelledby': 'camOlTakeLabel' });
    const card = el('div', null, 'cam-ol-take-card');
    const question = el('h3', '¿Qué va a pasar?', 'cam-ol-take-title');
    const line = el('div', null, 'cam-ol-take-row');
    const example = el('button', 'Ej.: Gilberto Mora será Balón de Oro en 2030', 'cam-ol-take-example', {
      type: 'button', 'aria-label': 'Escribir mi Take. Ejemplo: Gilberto Mora será Balón de Oro en 2030'
    });
    example.addEventListener('click', openComposer);
    const mic = el('button', null, 'cam-ol-mic', { type: 'button', 'aria-label': 'Dictar mi Take' });
    mic.innerHTML = MIC;
    mic.addEventListener('click', dictate);
    line.append(example, mic);
    card.append(question, line);
    take.append(stepLabel('Α', 'Tu Take', 'first', 'camOlTakeLabel'), card);

    // Β · Compite (la etiqueta va dentro de la sección «Quinielas»)
    const compete = stepLabel('Β', 'Compite');
    compete.classList.add('cam-ol-compete');

    // Γ · Sube al Olimpo
    const rank = el('section', null, 'cam-ol-step cam-ol-rank', { 'aria-labelledby': 'camOlRankLabel' });
    const ladder = el('button', null, 'cam-ol-ladder', { type: 'button' });
    const steps = el('span', null, 'cam-ol-rungs', { 'aria-hidden': 'true' });
    const rungs = LEVELS.map((name, i) => {
      const rung = el('span', null, 'cam-ol-rung');
      rung.dataset.rank = KEYS[i];
      const emblem = window.CamLeagues?.emblem ? window.CamLeagues.emblem(i) : el('span', null, 'cam-ol-shield');
      rung.append(emblem, el('span', null, 'cam-ol-stone'));
      rung.style.setProperty('--step', String(i));
      steps.append(rung);
      return rung;
    });
    const ends = el('span', null, 'cam-ol-ends');
    const mine = el('span', '', 'cam-ol-mine');
    ends.append(mine, el('span', 'Leyenda CAM', 'cam-ol-top'));
    const note = el('span', 'Cada mes sube el 20 % mejor.', 'cam-ol-note');
    ladder.append(steps, ends, note);
    ladder.addEventListener('click', openRanks);
    rank.append(stepLabel('Γ', 'Sube al Olimpo', 'last', 'camOlRankLabel'), ladder);

    // Franja de meandro y antetítulo del Ágora
    const meander = el('div', null, 'cam-ol-meander', { 'aria-hidden': 'true' });
    const agora = el('p', 'El Ágora', 'cam-ol-agora');

    built = { hero, date, take, compete, rank, ladder, rungs, mine, meander, agora };
    return built;
  }

  function paintDate(parts) {
    const d = new Date();
    const day = d.toLocaleDateString('es', { weekday: 'long' });
    const month = d.toLocaleDateString('es', { month: 'long' });
    parts.date.textContent = day + ' ' + roman(d.getDate()) + ' · ' + month;
    parts.date.setAttribute('aria-label', d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }));
  }

  // El rango propio sale del escudo de la cabecera (cam-leagues.js); sin sesión, Cobre.
  function currentLevel() {
    const b = document.getElementById('camHeaderRank');
    const key = b && !b.hidden ? b.dataset.rank : '';
    const n = KEYS.indexOf(key);
    return n >= 0 ? n : -1;
  }
  function paintRank(parts) {
    const n = currentLevel();
    const at = n >= 0 ? n : 0;
    parts.rungs.forEach((rung, i) => {
      rung.classList.toggle('is-mine', i === at);
      rung.classList.toggle('is-done', i < at);
      rung.classList.toggle('is-top', i === LEVELS.length - 1);
    });
    parts.mine.textContent = n >= 0 ? LEVELS[n] + ' · Tú' : 'Empiezas en Cobre';
    parts.ladder.setAttribute('aria-label', (n >= 0 ? 'Tu rango: ' + LEVELS[n] : 'Todos empiezan en Cobre')
      + '. Siete rangos, de Cobre a Leyenda CAM. Ver los rangos');
  }

  /* ---------- montar y desmontar ---------- */
  const host = () => document.getElementById('camHomeJornada');
  const active = () => !!phone && phone.matches && document.body.classList.contains('cam-home-jornada');
  let on = false;

  function mount(root) {
    const parts = build();
    if (parts.hero.parentNode !== root) root.prepend(parts.hero);
    if (parts.take.parentNode !== root) parts.hero.after(parts.take);
    const quinielas = root.querySelector('.cam-hj-section[data-row="jornada"]');
    if (quinielas) {
      quinielas.classList.add('cam-ol-step', 'cam-ol-quinielas');
      if (parts.compete.parentNode !== quinielas) quinielas.prepend(parts.compete);
      if (parts.rank.parentNode !== root) quinielas.after(parts.rank);
    } else if (parts.rank.parentNode !== root) parts.take.after(parts.rank);
    const takes = root.querySelector('.cam-hj-section[data-row="takes"]');
    if (takes) {
      if (parts.meander.parentNode !== root) takes.before(parts.meander);
      if (parts.agora.parentNode !== takes) takes.prepend(parts.agora);
    } else if (parts.meander.parentNode !== root) root.append(parts.meander);
    paintDate(parts);
    paintRank(parts);
  }
  function unmount(root) {
    root?.querySelector('.cam-hj-section[data-row="jornada"]')?.classList.remove('cam-ol-step', 'cam-ol-quinielas');
  }
  function sync() {
    const root = host();
    const next = !!root && active();
    if (next) mount(root);
    if (next === on) return;
    on = next;
    document.body.classList.toggle('cam-olimpo', on);
    if (!on) unmount(root);
  }

  // Inicio aparece y desaparece cambiando clases del <body> (cam-home-jornada.js).
  new MutationObserver(() => queueMicrotask(sync)).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (phone?.addEventListener) phone.addEventListener('change', sync);
  else phone?.addListener?.(sync);
  // El rango de la cabecera llega cuando termina cam_league_profile.
  const watchRank = () => {
    const b = document.getElementById('camHeaderRank');
    if (!b) return;
    new MutationObserver(() => { if (built) paintRank(built); })
      .observe(b, { attributes: true, attributeFilter: ['data-rank', 'hidden'] });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { watchRank(); sync(); }, { once: true });
  else { watchRank(); }
  window.addEventListener('pageshow', sync);
  sync();

  window.camHomeOlimpo = Object.freeze({ sync, active: () => on });
})();
