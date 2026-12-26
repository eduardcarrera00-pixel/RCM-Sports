/* CAM SPORTS · El templo de «¿Quién gana?» (22 dic 2026, pedido de Eduard). Quinielas de NFL y Fútbol
   y escritorio; en Hoy del teléfono, el boleto (cam-duelo-boleto.js).
   Una sola pieza para todo lo que antes eran cuatro: el título en el frontón, las ligas (Fútbol) o los
   días (NFL) en el friso, y los dos equipos sobre columnas que se tocan. La elegida se vuelve dorada.
   En Fútbol, el empate es el pedestal bajo del centro.
   Este archivo solo dibuja: qué partido sale, si se puede elegir y cómo se guarda lo deciden
   cam-nfl-semana.js y cam-football-semana.js. Estilos en cam-templo.css. */
(() => {
  'use strict';
  const TZ = window.camZona || 'America/Toronto';
  const el = (tag, cls, text, attrs) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) n.setAttribute(k, String(v));
    return n;
  };
  const CHECK = '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const check = () => { const i = el('span', 'cam-tp-check', null, { 'aria-hidden': 'true' }); i.innerHTML = CHECK; return i; };

  /* ---------- Fechas, en la hora de quien mira (cam-telefono.js) ---------- */
  const parts = (value, options) => new Intl.DateTimeFormat('es', { timeZone: TZ, ...options }).format(new Date(value)).replace(/\./g, '');
  const dayKey = value => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  // «3:00 p.m.»: el mismo formato que Inicio y las publicaciones.
  function hour(value) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(value)).map(x => [x.type, x.value]));
    return p.hour + ':' + p.minute + (/^p/i.test(p.dayPeriod) ? ' p.m.' : ' a.m.');
  }
  function relativeDay(value) {
    const key = dayKey(value);
    return key === dayKey(Date.now()) ? 'hoy' : key === dayKey(Date.now() + 864e5) ? 'mañana' : null;
  }
  const shortDay = value => parts(value, { weekday: 'short' }) + ' ' + parts(value, { day: 'numeric' });
  // Hasta cuándo se puede cambiar: el día; si es hoy, la hora.
  function until(value) {
    const rel = relativeDay(value);
    return rel === 'hoy' ? 'hasta las ' + hour(value) : 'hasta ' + (rel || 'el ' + parts(value, { weekday: 'long' }));
  }

  /* ---------- Una columna ----------
     o = { attrs, crest, name, sub, score, chosen, dim, won, open, label, busy, choose } */
  function column(o) {
    const cls = 'cam-tp-side' + (o.chosen ? ' is-selected' : '') + (o.dim ? ' is-dim' : '') + (o.won ? ' is-winner' : '') + (o.open ? '' : ' is-static');
    const node = el(o.open ? 'button' : 'div', cls, null, o.attrs);
    const plate = el('span', 'cam-tp-plate'), name = el('span', 'cam-tp-name');
    if (o.chosen) name.append(check());
    name.append(el('span', null, o.name));
    plate.append(name, el('span', 'cam-tp-sub', o.sub));
    const shaft = el('span', 'cam-tp-shaft' + (o.score != null ? ' has-score' : ''));
    if (o.score != null) shaft.append(el('span', 'cam-tp-score', o.score, { 'aria-hidden': 'true' }));
    node.append(o.crest, el('span', 'cam-tp-abacus', null, { 'aria-hidden': 'true' }), el('span', 'cam-tp-echinus', null, { 'aria-hidden': 'true' }), shaft, plate);
    return control(node, o);
  }
  // El empate: el pedestal bajo del centro.
  function plinth(o) {
    const cls = 'cam-tp-draw' + (o.chosen ? ' is-selected' : '') + (o.dim ? ' is-dim' : '') + (o.won ? ' is-winner' : '') + (o.open ? '' : ' is-static');
    const node = el(o.open ? 'button' : 'div', cls, null, o.attrs);
    const plate = el('span', 'cam-tp-plate'), name = el('span', 'cam-tp-name', 'Empate');
    if (o.chosen) plate.append(check());
    plate.append(name);
    node.append(el('span', 'cam-tp-abacus', null, { 'aria-hidden': 'true' }), el('span', 'cam-tp-echinus', null, { 'aria-hidden': 'true' }), plate);
    return control(node, o);
  }
  function control(node, o) {
    if (o.label) node.setAttribute('aria-label', o.label);
    if (!o.open) { if (o.label) node.setAttribute('role', 'img'); return node; }
    node.type = 'button';
    node.disabled = !!o.busy;
    node.setAttribute('aria-pressed', String(!!o.chosen));
    node.addEventListener('click', () => o.choose(node));
    return node;
  }

  /* ---------- El friso de los días (NFL) ----------
     days = [{ key, date, total, mine }]. Cuando ya elegiste alguno de ese día, dice cuántos llevas. */
  function days(list, current, pick) {
    const nav = el('nav', 'cam-tp-days' + (list.length > 5 ? ' is-tight' : ''), null, { 'aria-label': 'Días de partido' });
    nav.style.setProperty('--tp-cells', String(list.length));
    for (const day of list) {
      const games = day.total + (day.total === 1 ? ' partido' : ' partidos'), on = day.key === current;
      const b = el('button', 'cam-tp-day' + (on ? ' is-active' : ''), null, { 'data-day': day.key, 'aria-pressed': on,
        'aria-label': cap(parts(day.date, { weekday: 'long', day: 'numeric', month: 'long' })) + ', ' + games + (day.mine ? ', llevas ' + day.mine : '') });
      b.type = 'button';
      b.append(el('span', 'cam-tp-day-name', cap(parts(day.date, { weekday: 'short' }))), el('strong', null, parts(day.date, { day: 'numeric' })),
        el('small', day.mine ? 'is-counting' : null, day.mine ? day.mine + ' de ' + day.total : games, day.mine ? {} : { 'data-short': day.total + ' part.' }));
      b.addEventListener('click', () => pick(day.key));
      nav.append(b);
    }
    return nav;
  }

  /* ---------- El templo ----------
     o = { titleId, title, sr, frieze, sides: [col, col], mid: [texto…], live, draw, base: {label, value}, message, notes: [nodo…] } */
  const ROOF = '<svg viewBox="0 0 358 72" preserveAspectRatio="none" focusable="false" aria-hidden="true"><path d="M3 70 179 3l176 67Z"/></svg>';
  function build(o) {
    const box = el('section', 'cam-templo', null, { 'data-block': 'duelo', 'data-state': o.state || 'open' });
    if (o.sr) box.append(el('p', 'cam-ns-sr', o.sr));
    const roof = el('div', 'cam-tp-roof');
    roof.innerHTML = ROOF;
    roof.append(el('h2', 'cam-tp-title', o.title, { id: o.titleId }));
    box.append(roof);
    if (o.frieze) { const frieze = el('div', 'cam-tp-frieze'); frieze.append(o.frieze); box.append(frieze); }
    const body = el('div', 'cam-tp-body' + (o.sides ? '' : ' is-message'), null, o.sides ? { role: 'group', 'aria-labelledby': o.titleId } : {});
    if (o.sides) {
      const mid = el('div', 'cam-tp-mid'), when = el('div', 'cam-tp-when');
      when.append(o.live ? el('span', 'cam-tp-live', o.live) : el('span', 'cam-tp-vs', 'vs', { 'aria-hidden': 'true' }));
      for (const line of o.mid || []) when.append(el('span', null, line));
      mid.append(when);
      if (o.draw) mid.append(o.draw);
      else if (o.base) { const b = el('div', 'cam-tp-base'); b.append(el('span', null, o.base.label)); if (o.base.value) b.append(el('strong', null, o.base.value)); mid.append(b); }
      body.append(o.sides[0], mid, o.sides[1]);
    } else body.append(...[].concat(o.message || []));
    box.append(body, el('span', 'cam-tp-step', null, { 'aria-hidden': 'true' }), el('span', 'cam-tp-step is-wide', null, { 'aria-hidden': 'true' }));
    box.append(...(o.notes || []).filter(Boolean));
    return box;
  }
  // Solo el friso, sin columnas: las ligas encima de la Liguilla, cuando está en juego.
  function bar(frieze) {
    const box = el('div', 'cam-templo is-bar'), holder = el('div', 'cam-tp-frieze');
    holder.append(frieze);
    box.append(holder);
    return box;
  }
  // La línea bajo el templo: guardado, cerrado, acertaste o un error.
  function hint(text, kind) {
    const p = el('p', 'cam-tp-hint' + (kind ? ' is-' + kind : ''), null, { role: 'status' });
    if (kind === 'saved') p.append(check());
    p.append(el('span', null, text));
    return p;
  }
  /* Cambia lo pintado guardando su alto. El templo es un contenedor de estilos (container-type): recién creado mide
     cero un instante, y con eso el navegador movía la página al elegir (25 dic 2026). */
  function swap(host, content) {
    host.style.setProperty('min-height', host.offsetHeight + 'px', 'important');
    host.replaceChildren(content);
    void host.offsetHeight;
    host.style.removeProperty('min-height');
  }
  window.CamTemplo = Object.freeze({ build, bar, swap, column, plinth, days, hint, dayKey, hour, shortDay, relativeDay, until });
})();
