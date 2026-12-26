/* CAM SPORTS · «¿Quién gana?» como boleto en la pestaña Hoy de NFL y Fútbol (22 dic 2026, pedido
   de Eduard). Teléfono. La pieza es la misma del Inicio: banda con la fecha, los dos equipos, la
   línea de corte y tu respuesta en el papel.
   Aquí solo está el dibujo. El partido, los nombres, los colores y el guardado los ponen
   cam-nfl-semana.js y cam-football-semana.js, que en escritorio siguen con sus dos tarjetas.
     · Abierto: los botones llevan el nombre del equipo; debajo del escudo, Local o Visitante.
     · En juego, terminado o sin abrir: no hay papel ni botones (el papel crema es «te toca a ti»);
       el nombre y los puntos van debajo de cada escudo. */
(() => {
  'use strict';
  if (window.camDueloBoleto) return;
  const TZ = window.camZona || 'America/Toronto';
  const el = (tag, cls, text, attrs) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) n.setAttribute(k, v);
    return n;
  };
  const on = () => document.body.dataset.camTab === 'hoy';

  /* ---------- La fecha, en la hora de quien mira (cam-telefono.js) ---------- */
  const part = (value, options) => new Intl.DateTimeFormat('es', { timeZone: TZ, ...options }).format(new Date(value));
  const dayKey = value => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
  // «4:30 p.m.»: armada a mano porque cada navegador escribe la hora de 12 a su manera.
  function clock(value) {
    const [hour, minute] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value)).split(':');
    const h = Number(hour) % 24;
    return (h % 12 || 12) + ':' + minute + (h < 12 ? ' a.m.' : ' p.m.');
  }
  function day(value) {
    const key = dayKey(value);
    if (key === dayKey(Date.now())) return 'hoy';
    if (key === dayKey(Date.now() + 864e5)) return 'mañana';
    return part(value, { weekday: 'short' }).replace('.', '') + ' ' + part(value, { day: 'numeric' });
  }
  function moment(g) {
    if (g.status === 'postponed') return 'Aplazado';
    if (g.status === 'cancelled') return 'Cancelado';
    if (g.status === 'final' || g.status === 'tie') return 'Final';
    if (g.status === 'live' || Date.parse(g.kickoff) <= Date.now()) return 'En juego';
    return day(g.kickoff) + ' · ' + clock(g.kickoff);
  }

  /* ---------- El boleto ----------
     sides:   [{ key, team, name, sub, color, crest, score, result }] en el orden en que se leen.
     options: [{ key, team, label, name, chosen, saved, check }] o null si ya no se puede elegir.
     hint:    la línea de estado de cada deporte; extras: lo que va debajo (NFL: la comunidad y Tu jornada). */
  function build({ title, titleId, summary, band, sides, options, saving, pick, hint, extras }) {
    const box = el('section', 'cam-dl', null, { 'data-block': 'duelo', 'aria-labelledby': titleId });
    const head = el('div', 'cam-ag-head');
    const all = el('button', 'cam-hoy-more', 'Ver todos ›', { type: 'button', 'aria-label': 'Ver todos los partidos' });
    all.addEventListener('click', () => window.camSectionTabs?.select('semana'));
    head.append(el('h2', 'cam-ag-heading', title, { id: titleId }), all);

    const ticket = el('article', 'cam-ag-ticket' + (options ? '' : ' is-closed'));
    const top = el('div', 'cam-ag-band');
    top.append(...band.map(text => el('span', null, text)));
    const body = el('div', 'cam-dl-body');
    const row = el('div', 'cam-dl-sides');
    const scored = sides.every(side => side.score != null);
    for (const side of sides) {
      const node = el('div', 'cam-dl-side' + (side.result ? ' is-' + side.result : ''), null, { 'data-side': side.key, 'data-team': side.team });
      node.style.setProperty('--duel-team-accent', side.color || 'var(--ag-gold)');
      node.append(side.crest);
      if (scored) node.append(el('strong', 'cam-dl-score', side.score));
      if (!options) node.append(el('span', 'cam-dl-name', side.name));
      if (!scored) node.append(el('span', 'cam-dl-sub', side.sub));
      row.append(node);
    }
    row.append(el('span', 'cam-dl-vs', 'vs', { 'aria-hidden': 'true' }));
    body.append(el('p', 'cam-ns-sr', summary), row);
    ticket.append(top, body);

    const below = [hint?.textContent ? hint : null, ...(extras || [])].filter(Boolean);
    if (options) {
      const group = el('div', 'cam-dl-options is-' + options.length, null, { role: 'group', 'aria-labelledby': titleId });
      const chosen = options.some(o => o.chosen);
      for (const o of options) {
        const b = el('button', 'cam-dl-pick' + (o.chosen ? ' is-selected' : chosen ? ' is-other' : ''), o.label + (o.chosen && o.check ? ' ✓' : ''),
          { type: 'button', 'data-pick': o.key, 'data-team': o.team, 'aria-pressed': String(!!o.chosen), 'aria-label': (o.chosen ? 'Tu pick: ' : 'Elegir ') + o.name });
        b.disabled = !!saving;
        b.addEventListener('click', () => {
          if (o.saved) return;
          for (const other of group.children) other.disabled = true;
          pick(o.key);
        });
        group.append(b);
      }
      const stub = el('div', 'cam-dl-stub');
      stub.append(group, ...below);
      ticket.append(el('div', 'cam-ag-cut', null, { 'aria-hidden': 'true' }), stub);
    } else if (below.length) {
      const foot = el('div', 'cam-dl-foot');
      foot.append(...below);
      body.append(foot);
    }
    box.append(head, ticket);
    return box;
  }
  /* Mientras llega el partido: el mismo boleto, vacío. Mide lo que medirá, así lo de abajo no salta. */
  function wait(options = 2) {
    const box = el('section', 'cam-dl is-wait', null, { role: 'status', 'aria-label': 'Cargando el partido' });
    const head = el('div', 'cam-ag-head', null, { 'aria-hidden': 'true' });
    head.append(el('span', 'cam-ag-heading', '¿Quién gana?'));
    const ticket = el('article', 'cam-ag-ticket', null, { 'aria-hidden': 'true' });
    const top = el('div', 'cam-ag-band'), body = el('div', 'cam-dl-body'), row = el('div', 'cam-dl-sides');
    top.append(el('span', null, '\u00a0'));
    for (let i = 0; i < 2; i++) {
      const side = el('div', 'cam-dl-side');
      side.append(el('span', 'cam-dl-blank is-crest'), el('span', 'cam-dl-sub', '\u00a0'));
      row.append(side);
    }
    body.append(row);
    const group = el('div', 'cam-dl-options is-' + options), stub = el('div', 'cam-dl-stub');
    for (let i = 0; i < options; i++) group.append(el('span', 'cam-dl-blank is-pick'));
    stub.append(group);
    ticket.append(top, body, el('div', 'cam-ag-cut'), stub);
    box.append(head, ticket);
    return box;
  }
  window.camDueloBoleto = Object.freeze({ on, clock, moment, build, wait });
})();
