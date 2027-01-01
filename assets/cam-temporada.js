/* CAM SPORTS · De temporada (29 dic 2026, pedido de Eduard: «que cuando entren esté lo mismo, más los
   seasonal»). Un sitio en Inicio, entre la barra para escribir el Take y «Ejemplo de Take», para lo que
   solo dura unos días. Sin evento, la sección no existe e Inicio queda como siempre.

   1 · EL SITIO. Cada evento dice cómo se ve con set(id, evento):
         {closes, todo, big() → nodo, line() → nodo}
       Solo uno va en grande: el que aún puedes hacer y cierra antes; si no queda ninguno por hacer, el
       que esté en marcha. Los demás, y el que ya hiciste, en una línea.
       Hoy lo usan el top 10 de jugadores (abajo) y el cuadro de la NFL (cam-playoffs.js).
   2 · EL TOP 10. Pregunta si está abierto (cam_top10_state, incluida en la portada sin cuenta) y pone su
       tarjeta. La pantalla de armarlo, la del grupo y las fotos están en cam-top10.js, que solo baja al
       abrirlas. ?top10 en la dirección lo abre directo.
   3 · FÚTBOL › TAKES (30 dic 2026, pedido de Eduard). El mismo top 10, entre «Jala la cuerda» y «Te faltan
       por votar» (#camTakesTemporada). Un evento entra ahí si trae takes: su nodo para ese sitio.
   Un evento nuevo: su fecha en cam_top10_events (o su propia tabla) y, si pasa de UNTIL, cambiar UNTIL. */
(() => {
  'use strict';
  if (window.camTemporada) return;
  const el = (tag, cls, text, attrs) => {
    const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text;
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) n.setAttribute(k, v); return n;
  };
  const drawing = (cls, markup) => { const s = el('span', cls, null, { 'aria-hidden': 'true' }); s.innerHTML = markup; return s; };
  const GO = '<svg viewBox="0 0 24 24" focusable="false"><path d="m9 5 7 7-7 7"/></svg>';
  const day = at => new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', timeZone: window.camZona || 'America/Toronto' }).format(new Date(at));
  function left(at) {
    const m = Math.max(1, Math.round((at - Date.now()) / 6e4)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), nb = '\u00a0';
    return d >= 1 ? d + nb + 'd' + (h && d < 4 ? nb + h + nb + 'h' : '') : h >= 1 ? h + nb + 'h' : m + nb + 'min';
  }

  /* ---------- 1 · El sitio en Inicio ---------- */
  const events = new Map(), inFootball = () => document.body.dataset.camSection === 'futbol';
  let section = null;
  /* Las dos formas de un evento. art: dibujo; title y note: qué es y qué toca; go: a dónde lleva. */
  function piece(form, { art, title, note, go }) {
    const b = el('button', 'cam-tm-' + form, null, { type: 'button' }), copy = el('span', 'cam-tm-copy');
    copy.append(el('strong', null, title), ' ', el('span', null, note));
    if (form === 'card') { const foot = el('span', 'cam-tm-foot'); foot.append(copy, drawing('cam-tm-go', GO)); b.append(art, foot); }
    else b.append(art, copy, drawing('cam-tm-go', GO));
    b.addEventListener('click', go);
    return b;
  }
  const heading = id => {
    const head = el('div', 'cam-ag-head');
    head.append(el('h2', 'cam-ag-heading', 'De temporada', { id }), el('span', 'cam-tm-until'));
    return [head, el('div', 'cam-tm-list')];
  };
  // Solo toca lo que cambió, y el foco se queda donde estaba.
  function fill(box, nodes, closes) {
    box.querySelector('.cam-tm-until').textContent = closes ? 'Hasta el ' + day(closes) : '';
    const list = box.lastChild, at = [...list.children].indexOf(document.activeElement?.closest?.('.cam-tm-list > *'));
    if (nodes.length === list.children.length && nodes.every((n, i) => n === list.children[i])) return;
    list.replaceChildren(...nodes);
    if (at >= 0) (nodes[at]?.matches('button') ? nodes[at] : nodes[at]?.querySelector('button'))?.focus({ preventScroll: true });
  }
  function placeInTakes() {
    const box = document.getElementById('camTakesTemporada');
    if (!box) return;
    const all = [...events.values()].filter(e => e.takes).sort((a, b) => a.closes - b.closes), next = all.find(e => e.closes > Date.now());
    box.hidden = !all.length || !inFootball();
    box.classList.toggle('cam-tm', !box.hidden);
    if (box.hidden) { box.replaceChildren(); return; }
    if (!box.firstChild) box.append(...heading('camTakesTemporadaTitulo'));
    fill(box, all.map(e => e.takes), next?.closes);
  }
  function place() {
    placeInTakes();
    const all = [...events].map(([id, e]) => ({ id, ...e })), late = e => e.closes > Date.now() ? e.closes : Infinity;   // lo que ya cerró, al final
    const first = all.filter(e => e.todo && e.big).sort((a, b) => late(a) - late(b))[0] || all.filter(e => e.big && !e.line)[0] || null;
    const rest = all.filter(e => e !== first).sort((a, b) => late(a) - late(b));
    const nodes = [first && first.big(), ...rest.map(e => (e.line || e.big)())].filter(Boolean);
    if (!nodes.length) { section?.remove(); return; }
    const intro = document.querySelector('#camHomeJornada > .cam-ag-intro');
    if (!intro) return;
    if (!section) {
      section = el('section', 'cam-tm', null, { 'aria-labelledby': 'camTemporada' });
      section.append(...heading('camTemporada'));
    }
    const soon = (first && first.todo ? [first] : all).filter(e => e.closes > Date.now()).sort((a, b) => a.closes - b.closes)[0];
    fill(section, nodes, soon?.closes);
    if (section.previousElementSibling !== intro) intro.after(section);
  }
  function set(id, event) { events.set(id, event); place(); }
  function drop(id) { if (events.delete(id)) place(); }

  /* ---------- 2 · El top 10 de jugadores del mundo ---------- */
  const UNTIL = Date.parse('2027-01-18T05:00:00Z');   // después, este archivo ya no pregunta
  const STALE = 5 * 60000, KEY = 'cam_top10_v1:';
  const HERE = new URL('..', document.currentScript?.src || new URL('assets/x', location.href));
  const TEE = 'M41 5L13 16L0 43L19 53L25 46V99H95V46L101 53L120 43L107 16L79 5C74 18 46 18 41 5Z';
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const viewer = () => { try { return typeof currentUser !== 'undefined' ? currentUser : null; } catch { return null; } };
  const home = () => document.body.classList.contains('ae-is-home');
  const inTakes = () => inFootball() && document.body.dataset.camTab === 'takes';
  const shown = () => home() || inTakes();   // los dos sitios donde sale
  const inSeason = () => Date.now() < UNTIL;
  let state = null, loadedAt = 0, loadedFor, loading = null, again = false, module = null, wanted = new URL(location.href).searchParams.has('top10');

  const isOpen = () => Boolean(state?.event) && Date.parse(state.event.closes_at) > Date.now();
  const full = list => Array.isArray(list) && list.length === 10 && list.every(p => p?.id);
  /* Lo que se está armando vive en el teléfono; con cuenta, los diez se guardan además en la base.
     {event, list: [10 × {id, name?} o null], first: nombre corto del número 1, sent: ya está en la base} */
  function read(who = viewer()?.id) {
    try { const v = JSON.parse(localStorage.getItem(KEY + (who || 'anon')) || 'null'); return v && v.event === state?.event?.id && Array.isArray(v.list) && v.list.length === 10 ? v : null; } catch { return null; }
  }
  function write(v, who = viewer()?.id) {
    try { if (v) localStorage.setItem(KEY + (who || 'anon'), JSON.stringify({ ...v, event: state.event.id })); else localStorage.removeItem(KEY + (who || 'anon')); return true; } catch { return false; }
  }
  const mine = () => read()?.list || state?.mine || null;
  const count = list => (list || []).filter(p => p?.id).length;

  async function save(list) {
    const { data, error } = await client().rpc('cam_top10_save', { p_lista: list.map(p => ({ id: p.id, ...(p.name ? { name: p.name } : {}) })) });
    if (error) throw error;
    state.mine = data; const v = read(); if (v && JSON.stringify(v.list.map(p => p?.id)) === JSON.stringify(list.map(p => p.id))) write({ ...v, sent: true });
    return data;
  }
  // Quien lo armó sin cuenta y entra no lo pierde, pero nunca pisa uno que la cuenta ya tuviera.
  async function adopt() {
    const who = viewer()?.id, guest = who && isOpen() ? read(null) : null;
    if (!guest) return;
    if (state.mine) { write(null, null); return; }
    if (!read()) write({ ...guest, sent: false });
    write(null, null);
    if (full(guest.list)) try { await save(guest.list); if (typeof notifyCommunity === 'function') notifyCommunity('Tu top 10 ya está guardado con tu nombre.'); void load(true); } catch {}
  }

  function script(name) {
    return new Promise((resolve, reject) => {
      const js = el('script'); js.src = new URL(name, HERE).href; js.onload = resolve; js.onerror = () => { js.remove(); reject(Error('No se pudo cargar. Revisa la conexión.')); };
      document.head.append(js);
    });
  }
  function style(name) {
    return new Promise(done => { const css = el('link', null, null, { rel: 'stylesheet', href: new URL(name, HERE).href }); css.onload = css.onerror = done; document.head.append(css); });
  }
  function bring() {
    return module ||= (async () => {
      const looks = [style('assets/cam-top-jugadores.css?v=20270101-ordenador-1'), style('assets/cam-top10.css?v=20261231-letra-1')];
      if (!window.CamRedaccionSlides) await script('assets/cam-redaccion-slides.js?v=20261229-top-1');   // las letras y el logo de las fotos
      if (!window.CamTopJugadores) await script('assets/cam-top-jugadores.js?v=20261230-gala-1');
      await script('assets/cam-top10.js?v=20261230-1'); await Promise.all(looks);
      return window.camTop10;
    })().catch(error => { module = null; throw error; });
  }
  async function open(screen, detail) {
    const finish = window.camPageLoader?.begin?.();
    try { if (!state) await load(true); if (!state?.event) return; (await bring()).open(screen, detail); }
    catch (error) { if (typeof notifyCommunity === 'function') notifyCommunity('No se pudo abrir el top 10. Revisa la conexión.'); console.warn('Top 10:', error); }
    finally { finish?.(); }
  }
  async function panel(host, party) {
    try { (await bring()).panel(host, party); }
    catch { host.replaceChildren(el('p', 'cam-party-empty', 'No se pudo cargar. Inténtalo de nuevo.')); }
  }

  /* La tarjeta: el Olimpo de cam-top-jugadores.js, en pequeño y dibujado de una vez. Sin empezar sale
     encendido, para invitar; a medias, con las tuyas puestas y las que faltan punteadas. */
  const SHADE = 'M79 5L107 16L120 43L101 53L95 46V99H71C79 72 81 42 77 11Z', NECK = 'M41 5C52 9 68 9 79 5C74 18 46 18 41 5Z',
    TRIM = 'M41 5C46 18 74 18 79 5L85 7.3C78 26 42 26 35 7.3ZM0 43L2.7 37.4L23 48.3L19 53ZM120 43L117.3 37.4L97 48.3L101 53Z';
  const CLOTH = [['#fabc55', '#d99a37', '#fff1cf'], ['#dce4ec', '#b9c6d3', '#8fa4ba'], ['#d99058', '#b86f3a', '#f8d9bc'], ['#f3ebdd', '#dccfb6', '#e0a53f']];
  // Una camiseta en un SVG: x es su centro, y su base, w su ancho. on: puesta · next: la que toca · si no, por descubrir.
  function tee(n, x, y, w, on, next) {
    const s = w / 120, [cloth, shade, trim] = CLOTH[Math.min(n, 4) - 1];
    return '<g transform="translate(' + (x - w / 2) + ' ' + (y - 99 * s) + ') scale(' + s + ')">' + (on ? '<path fill="' + cloth + '" d="' + TEE + '"/><path fill="' + shade + '" d="' + SHADE + '"/><path fill="#5a5f6e" d="' + NECK + '"/><path fill="' + trim + '" d="' + TRIM + '"/>'
      : '<path fill="' + (next ? 'rgba(250,188,85,.18)' : 'none') + '" stroke="' + (next ? '#fabc55' : '#7f95b3') + '" stroke-width="5" stroke-linejoin="round" stroke-dasharray="10 8" d="' + TEE + '"/>')
      + '<text x="60" y="77" text-anchor="middle" fill="' + (on ? '#021b43' : next ? '#fabc55' : '#b9c6d6') + '">' + n + '</text></g>';
  }
  function olympus(list) {
    const next = (list || []).findIndex(p => !p?.id), on = k => !list || Boolean(list[k]?.id), done = n => Array.from({ length: n }, (_, k) => on(k)).every(Boolean);
    const step = (half, y) => '<path fill="#0f3566" stroke="#fabc55" stroke-width="1.6" d="M' + (179 - half) + ' ' + (y + 37) + 'V' + y + 'H' + (179 + half) + 'V' + (y + 37) + '"/>';
    const fire = (x, y, lit) => '<g transform="translate(' + (x - 7.5) + ' ' + (y - 25) + ') scale(.5)">' + (lit ? '<path fill="#f28c3a" d="M15 1C17 8 24 11 24 19A9 9 0 0 1 6 19C6 14 9 13 10 8C12 9 13 11 13 13C15 10 16 6 15 1Z"/><path fill="#ffe3a3" d="M15 12C16 16 19 17 19 21A4 4 0 0 1 11 21C11 18 14 17 15 12Z"/>' : '') + '<path fill="' + (lit ? '#fabc55' : '#5b7397') + '" d="M3 27H27C27 34 22 37 18 38V44H22V50H8V44H12V38C8 37 3 34 3 27Z"/></g>';
    const rays = done(10) ? '<g fill="#2c639f" opacity=".4">' + Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2, f = (q, b) => (179 + Math.cos(b) * q).toFixed(1) + ' ' + (50 + Math.sin(b) * q).toFixed(1); return '<path d="M' + f(52, a) + 'L' + f(400, a - .02) + 'L' + f(400, a + .12) + 'L' + f(52, a + .1) + 'Z"/>'; }).join('') + '</g>' : '';
    const stars = [[26, 28], [60, 14], [84, 46], [40, 66], [18, 92], [300, 16], [330, 36], [276, 40], [318, 70], [344, 98], [100, 20], [258, 14]].map(([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 3 ? 1 : 1.5) + '"/>').join('');
    let n = 0; const Y = [66, 103, 140, 177];
    const shirts = Y.map((y, r) => Array.from({ length: r + 1 }, (_, i) => { const k = n++; return tee(k + 1, 179 + (i - r / 2) * 62, y - 1, r ? 33 : 34, on(k), k === next); }).join('')).join('');
    return drawing('cam-tm-scene', '<svg viewBox="0 0 358 192" preserveAspectRatio="xMidYMax slice" focusable="false"><path fill="#021b43" d="M-400-400H800V400H-400Z"/>' + rays
      + '<circle cx="179" cy="50" r="47" fill="' + (done(10) ? '#123f78' : '#092653') + '"' + (done(10) ? ' stroke="#fabc55" stroke-width="1.2"' : '') + '/><g fill="#f3ebdd" opacity=".7">' + stars + '</g><path fill="#08244f" d="M-400 200V130L-20 118L22 88L52 112L92 74L128 120H230L266 74L306 112L336 88L378 118L760 130V200Z"/>'
      + step(500, 177) + step(112, 140) + step(81, 103) + step(50, 66) + '<path fill="#0f3566" d="M-400 178H800V400H-400Z"/>'
      + [[113.5, 103, 3], [244.5, 103, 3], [82.5, 140, 6], [275.5, 140, 6]].map(([x, y, need]) => fire(x, y, done(need))).join('')
      + '<g transform="translate(131.1 2.5) scale(.57)"><path fill="#0f3566" stroke="#fabc55" stroke-width="3" stroke-linejoin="round" d="M4 38 84 4 164 38Z"/><path fill="#f3ebdd" d="M6 38H162V46H6ZM12 46H36V51H12ZM132 46H156V51H132ZM15 51H33V106H15ZM135 51H153V106H135ZM11 106H37V112H11ZM131 106H157V112H131Z"/></g>' + shirts + '</svg>');
  }
  const medal = n => drawing('cam-tm-medal', '<svg viewBox="0 0 46 39" focusable="false">' + tee(n, 23, 38, 46, true) + '</svg>');
  function aboutGroup() {
    const g = [...(state.groups || [])].filter(x => x.members > 1).sort((a, b) => (a.members === a.done) - (b.members === b.done) || b.done - a.done)[0];
    if (!g) return 'Ahora, con tu grupo';
    const lack = g.members - g.done;
    const name = '«' + g.name + '»';
    return !lack ? name + ': ya están todos' : lack === 1 ? 'Falta uno de ' + name : 'Faltan ' + lack + ' de ' + name;
  }
  const two = make => [make(), make()];   // uno para Inicio y otro para Fútbol › Takes
  function paint() {
    if (!state?.event) { drop('top10'); return; }
    const list = mine(), n = count(list), closes = Date.parse(state.event.closes_at);
    if (!isOpen()) {
      const what = [state.admins?.list?.length && 'El de los admins', state.total?.length && 'El de todos'].filter(Boolean);
      if (!what.length) { drop('top10'); return; }
      const [node, takes] = two(() => piece('line', { art: medal(10), title: 'Así quedó el top 10', note: what.length > 1 ? 'El de los admins y el de todos' : what[0], go: () => void open('quedo') }));
      set('top10', { closes, todo: false, line: () => node, takes }); return;
    }
    if (n === 10) {
      const first = read()?.first, guest = !viewer(), title = first ? 'Tu número 1: ' + first : 'Tu top 10 está listo';
      if (!first) void nameFirst();
      const [node, takes] = two(() => piece('line', { art: medal(1), title, note: guest ? 'Guárdalo con tu nombre y hazlo con tu grupo' : aboutGroup(), go: () => void open('listo') }));
      set('top10', { closes, todo: false, line: () => node, takes }); return;
    }
    const [node, takes] = two(() => piece('card', { art: olympus(n ? list : null), title: n ? 'Termina tu top 10' : '¿Quiénes son los 10 mejores del mundo?',
      note: n ? 'Llevas ' + n + ' · cierra en ' + left(closes) : 'Arma tu top 10, solo o con tu grupo', go: () => void open('armar') }));
    const small = piece('line', { art: medal(1), title: n ? 'Termina tu top 10' : 'Arma tu top 10 del mundo', note: 'Cierra en ' + left(closes), go: () => void open('armar') });
    set('top10', { closes, todo: true, big: () => node, line: () => small, takes });
  }
  // Hecho en otro teléfono: el nombre del número 1 está en la lista de jugadores, que se baja con calma.
  let naming = false;
  async function nameFirst() {
    if (naming || !state.mine) return; naming = true;
    try {
      await new Promise(done => (window.requestIdleCallback || (f => setTimeout(f, 1500)))(done, { timeout: 4000 }));
      await bring(); const p = window.CamTopJugadores.byId(state.mine[0].id) || window.CamTopJugadores.custom(state.mine[0].name || '');
      if (state.mine && p.short) { write({ list: state.mine, first: p.short, sent: true }); paint(); }
    } catch {} finally { naming = false; }
  }

  function load(force) {
    const c = client();
    if (!c || !inSeason() || (!force && !shown())) return Promise.resolve();
    const who = viewer()?.id || null;
    if (!force && loadedFor === who && Date.now() - loadedAt < STALE) { paint(); return Promise.resolve(); }
    if (loading) { again ||= !!force; return loading; }
    loading = (async () => {
      try {
        const { data, error } = await c.rpc('cam_top10_state');
        if (error) throw error;
        state = data?.event ? data : null; loadedAt = Date.now(); loadedFor = who;
        // Lo guardado en la cuenta manda, salvo lo que aún no se ha podido mandar desde este teléfono.
        const here = state && read(); if (here?.sent && state.mine) { if (JSON.stringify(here.list.map(p => p?.id)) !== JSON.stringify(state.mine.map(p => p.id))) write(null); }
        else if (here?.sent && !state.mine && who) write({ ...here, sent: false });
        if (who) await adopt();
      } catch { if (!loadedAt) return; }
      paint();
      if (wanted && state) { wanted = false; dropParam(); void open(isOpen() ? count(mine()) === 10 ? 'listo' : 'armar' : 'quedo'); }
    })().finally(() => { loading = null; if (again || loadedFor !== (viewer()?.id || null)) { again = false; if (loadedAt) void load(true); } });
    return loading;
  }
  function dropParam() { const u = new URL(location.href); u.searchParams.delete('top10'); history.replaceState(history.state, '', u.href); }

  if (inSeason()) {
    new MutationObserver(() => { placeInTakes(); if (shown()) void load(); }).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-cam-section', 'data-cam-tab'] });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
    document.addEventListener('cam:parties-changed', () => { loadedAt = 0; if (shown()) void load(true); });
    // index.html avisa así cada vez que sabe quién es la cuenta: al entrar, al salir y al cambiar de vista.
    window.addEventListener('cam:admin-state-change', () => { if (loadedFor !== (viewer()?.id || null)) void load(true); });
    setInterval(() => { if (!document.hidden && state && shown()) paint(); }, 60000);   // la cuenta atrás y el cierre
    void load(wanted);
  }
  window.camTemporada = Object.freeze({ set, drop, piece, open, panel, paint, save, read, write, mine, isOpen, day, left,
    state: () => state, refresh: () => load(true), viewer,
    // ¿Hay pestaña «Top 10» en los grupos? Mientras el evento se enseña.
    live: () => inSeason() && Boolean(state?.event) });
})();
