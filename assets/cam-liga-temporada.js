/* CAM SPORTS · La Temporada (31 dic 2026, pedido de Eduard: una clasificación de la temporada entera «para que la
 * gente nueva entre»). Va en NFL y en Fútbol › Quiniela, encima de la clasificación de siempre, y es la misma en las dos.
 *
 *  · Todos empiezan en 0. Cada mes, el puesto en cada quiniela da puntos y solo cuentan los mejores; encima, los
 *    campeones acertados y el Take del mes. Las cuentas las hace el servidor: cam_temporada_state().
 *  · Mismo boleto, misma fila y mismas piezas que la clasificación (cam-chefs-liga.css, window.CamTablaLiga).
 *  · El papel es «te toca a ti»: tu puesto o lo que te falta para entrar y, debajo, tu Take del mes.
 *  · El Take del mes se elige uno y no se cambia: se confirma ahí mismo, sin ventana.
 * Lo carga y lo refresca cam-quiniela-standings.js, después de la tabla. */
(() => {
  'use strict';
  if (window.CamLigaTemporada) return;
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const LEAGUES = { nfl: 'NFL', laliga: 'LaLiga', premier: 'Premier League', ligamx: 'Liga MX', champions: 'Champions League' };
  const QUINIELA = { nfl: 'NFL', football: 'Fútbol' };
  const FRESH = 15000, FIRST = 5;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = String(text); if (cls) n.className = cls; return n; };
  const button = (text, cls, run) => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', run); return b; };
  const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const client = () => { try { return typeof db !== 'undefined' ? db : window.db; } catch { return null; } };
  const date = iso => { const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number); return { y, m, d }; };
  const day = iso => { const { m, d } = date(iso); return d + ' de ' + (MONTHS[m - 1] || ''); };
  const capital = text => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);
  // Los playoffs de la NFL van en un solo bloque, y el final de las ligas de Fútbol también (cam_temporada.resultados).
  function block(result) {
    const { m } = date(result.month), month = MONTHS[m - 1] || '';
    if (result.competition === 'nfl' && m === 1) return 'enero y febrero';
    if (result.competition === 'football' && m === 5) return 'mayo y junio';
    return month;
  }

  let data = null, loadedAt = 0, loading = null, userId = null, failed = false, again = false;
  const boards = new Map();

  function create(sport) {
    const anchor = document.getElementById(sport === 'nfl' ? 'camNflLiga' : 'camFootballLiga');
    if (!anchor) return null;
    const id = sport === 'nfl' ? 'camNflTemporada' : 'camFootballTemporada';
    const root = el('div', null, 'cam-chefs-liga cam-quiniela-liga cam-liga-temporada'); root.id = id; root.hidden = true;
    root.setAttribute('role', 'group'); root.setAttribute('aria-labelledby', id + 'Title');
    const board = el('section', null, 'cam-cl-board'), head = el('header', null, 'cam-cl-head'), title = el('h3', 'Temporada'); title.id = id + 'Title'; head.append(title);
    const ticket = el('div', null, 'cam-cl-ticket'), body = el('div', null, 'cam-cl-body'), band = el('div', null, 'cam-cl-band');
    const until = el('p', null, 'cam-tp-until'); band.append(el('p', 'NFL y Fútbol, juntos', 'cam-tp-what'), until);
    const list = el('ol', null, 'cam-cl-list'); list.id = id + 'List'; list.setAttribute('aria-label', 'Clasificación de la Temporada');
    const start = el('div', null, 'cam-tp-start'), actions = el('div', null, 'cam-ql-actions'), paper = el('div', null, 'cam-tp-paper');
    body.append(band, start, list, actions); ticket.append(body, paper);
    // En el teléfono se despliega; en el ordenador va al lado, abierto.
    const rules = el('details', null, 'cam-cl-rules'), how = el('section', null, 'cam-tp-rules'), wide = matchMedia('(min-width:1024px)');
    rules.append(el('summary', '¿Cómo se suma?'), el('ul')); rules.open = wide.matches; wide.addEventListener('change', () => { rules.open = wide.matches; });
    board.append(head, ticket); how.append(rules); root.append(board, how); anchor.before(root);
    const open = new Set(); let everyone = false, picking = false, chosen = null, saving = false, note = '';

    /* ---------- Una fila: el puesto y, al tocarla, de dónde sale cada punto ---------- */
    function line(name, meta, points, off) {
      const box = el('div', null, 'cam-cl-pick' + (off ? ' is-off' : '')), copy = el('span', null, 'cam-cl-pick-copy');
      copy.append(el('strong', name, 'cam-cl-pick-name'), el('small', meta, 'cam-cl-pick-meta'));
      box.append(copy, el('span', off ? 'No cuenta' : '+' + points, 'cam-cl-odds')); return box;
    }
    function summary(record) {
      const places = record.results.filter(r => r.counts).length, parts = [];
      if (places) parts.push(places + (places === 1 ? ' mes' : ' meses'));
      if (record.champions.length) parts.push(record.champions.length + (record.champions.length === 1 ? ' campeón' : ' campeones'));
      if (record.takes.length) parts.push(record.takes.length + (record.takes.length === 1 ? ' Take' : ' Takes'));
      return parts.join(' · ');
    }
    function row(record) {
      const kit = window.CamTablaLiga, name = record.username || 'Aficionado', key = String(record.user_id);
      const li = el('li', null, 'cam-cl-item'); if (record.mine) li.dataset.mine = 'true';
      const more = el('div', null, 'cam-cl-more'); more.id = id + '-' + key;
      const b = button('', 'cam-cl-row', () => set(more.hidden)), who = el('span', null, 'cam-cl-who'), under = el('span', null, 'cam-cl-under');
      under.append(el('span', summary(record), 'cam-tp-sum'), kit.chevron()); who.append(kit.name(name), under);
      b.append(el('span', record.position, 'cam-cl-pos'), kit.crest(record, 'cam-cl-crest'), who, el('span', record.points, 'cam-cl-pts is-even'));
      for (const child of b.children) child.setAttribute('aria-hidden', 'true');
      b.setAttribute('aria-label', 'Puesto ' + record.position + ': ' + name + (record.mine ? ' (tú)' : '') + '. ' + record.points + ' puntos. ' + summary(record));
      for (const r of record.results) more.append(line(capital(block(r)) + ' · ' + QUINIELA[r.competition], r.position + '.º de ' + r.participants + (r.open ? ' · en curso' : ''), r.points, !r.counts));
      for (const c of record.champions) more.append(line('Campeón · ' + c.team, LEAGUES[c.competition] || '', c.points));
      for (const t of record.takes) more.append(line('Take de ' + MONTHS[date(t.month).m - 1], t.title, t.points));
      const profile = button('Ver perfil', 'cam-cl-profile', () => window.openAePublicProfile?.(record.user_id)), arrow = el('span', '›');
      profile.setAttribute('aria-label', 'Ver perfil de ' + name); arrow.setAttribute('aria-hidden', 'true'); profile.append(arrow); more.append(profile);
      function set(value) { b.setAttribute('aria-expanded', String(value)); more.hidden = !value; value ? open.add(key) : open.delete(key); }
      b.setAttribute('aria-controls', more.id); set(open.has(key)); li.append(b, more); return li;
    }

    /* ---------- El papel: tu puesto y tu Take del mes ---------- */
    function toGames() {
      const phone = document.body.dataset.camTabs === 'sport', games = document.getElementById((sport === 'nfl' ? 'camNfl' : 'camFootball') + (phone ? 'Semana' : 'MatchPanel'));
      games?.scrollIntoView({ block: phone ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    }
    function mine() {
      const own = data.rows.find(r => r.mine);
      if (own && [...list.children].some(li => li.dataset.mine)) return null;
      const box = el('div', null, 'cam-cl-me');
      if (own) { const ol = el('ol', null, 'cam-cl-list'); ol.append(row(own)); box.append(ol); return box; }
      // Lo que lleva este mes en esta quiniela; si no ha jugado aquí, la otra.
      const progress = data.me?.progress || [], now = progress.find(p => p.competition === sport && p.resolved) || progress.find(p => p.resolved);
      const copy = el('span', null, 'cam-cl-me-copy'), left = now ? num(now.required) - num(now.resolved) : 0;
      copy.append(el('strong', data.signed ? 'Tú, desde 0' : '¿Y tú?'),
        el('small', now && left > 0 ? 'Llevas ' + now.resolved + ' de los ' + now.required + ' partidos para entrar (' + QUINIELA[now.competition] + ')'
          : data.state === 'open' ? 'Juega la quiniela y entra este mes' : 'Empieza de cero con todos'));
      box.append(copy, window.CamTablaLiga.go('Jugar', toGames)); return box;
    }
    function takeOfMonth() {
      const me = data.me; if (!me || data.state !== 'open') return null;
      const month = MONTHS[date(me.month).m - 1], box = el('div', null, 'cam-tp-take'), copy = el('span', null, 'cam-cl-me-copy');
      copy.append(el('strong', 'Tu Take de ' + month));
      if (me.take) {
        copy.append(el('small', me.take.title || 'Ya no está publicado: este mes no suma.', 'cam-tp-title'));
        if (me.take.title) copy.append(el('small', me.take.outcome === 'hit' ? 'Se cumplió: +5' : me.take.outcome === 'miss' ? 'No se cumplió' : '+5 si se cumple', 'cam-tp-state' + (me.take.outcome === 'hit' ? ' is-hit' : '')));
        box.append(copy); return box;
      }
      if (!me.can_mark) return null;
      const has = me.candidates.length > 0;
      copy.append(el('small', has ? 'Elige uno de los tuyos: +5 si se cumple' : 'Publica uno y márcalo aquí: +5 si se cumple'));
      const act = button(has ? (picking ? 'Cerrar' : 'Elegir') : 'Publicar', 'cam-tp-act', () => {
        if (!has) { window.aeOpenTakeComposer?.(sport === 'nfl' ? 'NFL' : 'Fútbol'); return; }
        picking = !picking; chosen = null; note = ''; paintPaper();
        paper.querySelector(picking ? '.cam-tp-option' : '.cam-tp-act')?.focus({ preventScroll: true });
      });
      if (has) act.setAttribute('aria-expanded', String(picking));
      box.append(copy, act);
      if (!picking) return box;
      const options = el('div', null, 'cam-tp-options'); options.setAttribute('role', 'group'); options.setAttribute('aria-label', 'Tus Takes sin decidir');
      for (const t of me.candidates) {
        const b = button('', 'cam-tp-option', () => { chosen = chosen === t.id ? null : t.id; note = ''; paintPaper(); paper.querySelector('[data-take="' + t.id + '"]')?.focus({ preventScroll: true }); });
        b.dataset.take = t.id; b.setAttribute('aria-pressed', String(chosen === t.id)); b.append(el('span', null, 'cam-tp-dot'), el('span', t.title)); options.append(b);
      }
      box.append(options);
      if (chosen) {
        const bar = el('div', null, 'cam-tp-confirm'), ok = button(saving ? 'Guardando…' : 'Confirmar', 'cam-tp-ok', () => void mark());
        ok.disabled = saving; bar.append(el('small', 'Uno al mes. Después no se cambia.'), ok); box.append(bar);
      }
      if (note) { const n = el('p', note, 'cam-tp-note'); n.setAttribute('role', 'alert'); box.append(n); }
      return box;
    }
    async function mark() {
      if (saving || !chosen) return;
      saving = true; note = ''; paintPaper();
      try {
        const { data: next, error } = await client().rpc('cam_temporada_take', { p_take_id: chosen });
        if (error) throw error;
        if (next?.season) { data = next; loadedAt = Date.now(); } else void load(true);
        picking = false; chosen = null;
      } catch (error) {
        const known = /ya elegiste|ya se decidió|ya fue tu take/i.test(error?.message || '');
        note = known ? error.message + '.' : 'No se guardó. Revisa la conexión y vuelve a intentarlo.';
        if (known) { chosen = null; void load(true); }
      }
      saving = false; for (const b of boards.values()) b.paint();
    }
    function paintPaper() { paper.replaceChildren(...[mine(), takeOfMonth()].filter(Boolean)); paper.hidden = !paper.children.length; }

    /* ---------- Todo ---------- */
    function paintRules() {
      const from = day(data.starts_on), best = num(data.best_of);
      const items = [
        ['Todos empiezan en 0 el ' + from + '.', ' Termina con la final de la Champions, el ' + day(data.ends_on) + '.'],
        ['Tu puesto de cada mes da puntos', ' en la quiniela NFL y en la de Fútbol: 25, 18, 15, 12, 10, 8, 6, 4, 2 y 1. Cuentan tus ' + best + ' mejores.'],
        ['Cada campeón que aciertes', ' suma lo que pagaba el día que lo elegiste.'],
        ['Tu Take del mes suma 5', ' si se cumple. Se elige uno al mes y no se cambia.'],
        [null, 'Si en un mes clasifican menos de 5 personas, el puesto da la mitad.'],
        [null, 'Enero y febrero de la NFL cuentan como un solo mes. Mayo y junio de Fútbol, también.'],
        [null, 'Los rangos no cambian: los sigue decidiendo la clasificación de cada mes.']];
      rules.querySelector('ul').replaceChildren(...items.map(([strong, text]) => { const li = el('li'); if (strong) li.append(el('strong', strong)); li.append(text); return li; }));
    }
    function paintStart() {
      start.hidden = data.rows.length > 0; if (start.hidden) return;
      // Con pocos clasificados el mes paga la mitad, y el campeón, lo que pague hoy: por eso «hasta».
      const ways = [['25', 'Ganar un mes', 'hasta'], data.champion_max && [data.champion_max, 'Acertar un campeón', 'hasta'], ['5', 'Tu Take del mes']].filter(Boolean), box = el('div', null, 'cam-tp-ways');
      for (const [n, text, lead] of ways) { const w = el('div', null, 'cam-tp-way'), big = el('strong'); if (lead) big.append(el('small', lead)); big.append('+' + n); w.append(big, el('span', text)); box.append(w); }
      start.replaceChildren(el('p', data.state === 'soon' ? 'Empieza el ' + day(data.starts_on) + '. Todos en 0.' : 'Todos empiezan en 0.', 'cam-tp-zero'), box);
    }
    function paint() {
      if (!data) { root.hidden = true; return; }
      root.hidden = false;
      title.textContent = 'Temporada ' + data.season;
      until.textContent = (data.state === 'closed' || data.state === 'closing' ? 'Terminó el ' : 'Hasta el ') + day(data.ends_on);
      const rows = data.rows, shown = everyone ? rows : rows.slice(0, FIRST);
      paintStart(); list.hidden = !rows.length; list.replaceChildren(...shown.map(row));
      actions.hidden = rows.length <= FIRST; actions.replaceChildren();
      if (!actions.hidden) {
        const all = button(everyone ? 'Ver solo los ' + FIRST + ' primeros' : 'Ver los ' + rows.length, 'cam-ql-more', () => { everyone = !everyone; paint(); });
        all.setAttribute('aria-expanded', String(everyone)); all.setAttribute('aria-controls', list.id); actions.append(all);
      }
      paintPaper(); paintRules();
    }
    return { paint, root };
  }

  async function load(force) {
    if (loading) { again ||= !!force; return loading; }
    if (!force && data && Date.now() - loadedAt < FRESH) return;
    const c = client(), who = userId; if (!c) return;
    loading = (async () => {
      try {
        const result = await c.rpc('cam_temporada_state', {});
        if (result.error) throw result.error;
        if (who === userId) { data = Array.isArray(result.data?.rows) ? result.data : null; loadedAt = Date.now(); failed = false; }
      } catch { failed = true; }   // Sin conexión se queda lo que ya se leía; si no había nada, no sale.
      if (!failed || data) for (const board of boards.values()) board.paint();
    })().finally(() => { loading = null; if (again || who !== userId) { again = false; void load(true); } });
    return loading;
  }
  function refresh(sport, options = {}) {
    if (!window.CamTablaLiga) return Promise.resolve();
    if (!boards.has(sport)) { const board = create(sport); if (!board) return Promise.resolve(); boards.set(sport, board); if (data) board.paint(); }
    const next = options.userId || null, changed = next !== userId;
    if (changed) { userId = next; data = null; }
    return load(changed || Boolean(options.force));
  }
  // Un Take recién publicado (free-takes.js avisa sin detalle) entra en la lista para elegir el del mes.
  document.addEventListener('ae:takes-updated', event => { if (!event.detail && userId && boards.size) void load(true); });
  window.CamLigaTemporada = Object.freeze({ refresh });
})();
