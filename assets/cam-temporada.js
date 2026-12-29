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
  const events = new Map();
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
  function place() {
    const all = [...events].map(([id, e]) => ({ id, ...e })), late = e => e.closes > Date.now() ? e.closes : Infinity;   // lo que ya cerró, al final
    const first = all.filter(e => e.todo && e.big).sort((a, b) => late(a) - late(b))[0] || all.filter(e => e.big && !e.line)[0] || null;
    const rest = all.filter(e => e !== first).sort((a, b) => late(a) - late(b));
    const nodes = [first && first.big(), ...rest.map(e => (e.line || e.big)())].filter(Boolean);
    if (!nodes.length) { section?.remove(); return; }
    const intro = document.querySelector('#camHomeJornada > .cam-ag-intro');
    if (!intro) return;
    if (!section) {
      section = el('section', 'cam-tm', null, { 'aria-labelledby': 'camTemporada' });
      const head = el('div', 'cam-ag-head');
      head.append(el('h2', 'cam-ag-heading', 'De temporada', { id: 'camTemporada' }), el('span', 'cam-tm-until'));
      section.append(head, el('div', 'cam-tm-list'));
    }
    const soon = (first && first.todo ? [first] : all).filter(e => e.closes > Date.now()).sort((a, b) => a.closes - b.closes)[0];
    section.querySelector('.cam-tm-until').textContent = soon ? 'Hasta el ' + day(soon.closes) : '';
    const list = section.lastChild, at = [...list.children].indexOf(document.activeElement?.closest?.('.cam-tm-list > *'));
    if (nodes.length !== list.children.length || nodes.some((n, i) => n !== list.children[i])) {
      list.replaceChildren(...nodes);
      if (at >= 0) (nodes[at]?.matches('button') ? nodes[at] : nodes[at]?.querySelector('button'))?.focus({ preventScroll: true });
    }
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
      const looks = [style('assets/cam-top-jugadores.css?v=20261230-1'), style('assets/cam-top10.css?v=20261230-1')];
      if (!window.CamRedaccionSlides) await script('assets/cam-redaccion-slides.js?v=20261229-top-1');   // las letras y el logo de las fotos
      if (!window.CamTopJugadores) await script('assets/cam-top-jugadores.js?v=20261230-1');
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

  /* La tarjeta: la pirámide de camisetas que se va llenando. Hecho el tuyo, una línea con tu número 1. */
  const tee = (n, on) => '<span class="cam-tm-tee' + (on ? ' is-on' : '') + '"><svg viewBox="-3 0 126 104" focusable="false"><path d="' + TEE + '"/></svg><b>' + n + '</b></span>';
  function pyramid(list) {
    let n = 0; const next = (list || []).findIndex(p => !p?.id), at = list ? next : 0;
    return drawing('cam-tm-tees', [1, 2, 3, 4].map(size => '<span>' + Array.from({ length: size }, () => { const k = n++; return tee(k + 1, list?.[k]?.id || k === at); }).join('') + '</span>').join(''));
  }
  const medal = n => drawing('cam-tm-medal', tee(n, true));
  function aboutGroup() {
    const g = [...(state.groups || [])].filter(x => x.members > 1).sort((a, b) => (a.members === a.done) - (b.members === b.done) || b.done - a.done)[0];
    if (!g) return 'Ahora, con tu grupo';
    const lack = g.members - g.done;
    const name = '«' + g.name + '»';
    return !lack ? name + ': ya están todos' : lack === 1 ? 'Falta uno de ' + name : 'Faltan ' + lack + ' de ' + name;
  }
  function paint() {
    if (!state?.event) { drop('top10'); return; }
    const list = mine(), n = count(list), closes = Date.parse(state.event.closes_at);
    if (!isOpen()) {
      const what = [state.admins?.list?.length && 'El de los admins', state.total?.length && 'El de todos'].filter(Boolean);
      if (!what.length) { drop('top10'); return; }
      const node = piece('line', { art: medal(10), title: 'Así quedó el top 10', note: what.length > 1 ? 'El de los admins y el de todos' : what[0], go: () => void open('quedo') });
      set('top10', { closes, todo: false, line: () => node }); return;
    }
    if (n === 10) {
      const first = read()?.first, guest = !viewer(), title = first ? 'Tu número 1: ' + first : 'Tu top 10 está listo';
      if (!first) void nameFirst();
      const node = piece('line', { art: medal(1), title, note: guest ? 'Guárdalo con tu nombre y hazlo con tu grupo' : aboutGroup(), go: () => void open('listo') });
      set('top10', { closes, todo: false, line: () => node }); return;
    }
    const node = piece('card', { art: pyramid(n ? list : null), title: n ? 'Termina tu top 10' : '¿Quiénes son los 10 mejores del mundo?',
      note: n ? 'Llevas ' + n + ' · cierra en ' + left(closes) : 'Arma tu top 10, solo o con tu grupo', go: () => void open('armar') });
    const small = piece('line', { art: medal(n ? n + 1 : 1), title: n ? 'Termina tu top 10' : 'Arma tu top 10 del mundo', note: 'Cierra en ' + left(closes), go: () => void open('armar') });
    set('top10', { closes, todo: true, big: () => node, line: () => small });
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
    if (!c || !inSeason() || (!force && !home())) return Promise.resolve();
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
    new MutationObserver(() => { if (home()) void load(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
    document.addEventListener('cam:parties-changed', () => { loadedAt = 0; if (home()) void load(true); });
    // index.html avisa así cada vez que sabe quién es la cuenta: al entrar, al salir y al cambiar de vista.
    window.addEventListener('cam:admin-state-change', () => { if (loadedFor !== (viewer()?.id || null)) void load(true); });
    setInterval(() => { if (!document.hidden && state && home()) paint(); }, 60000);   // la cuenta atrás y el cierre
    void load(wanted);
  }
  window.camTemporada = Object.freeze({ set, drop, piece, open, panel, paint, save, read, write, mine, isOpen, day, left,
    state: () => state, refresh: () => load(true), viewer,
    // ¿Hay pestaña «Top 10» en los grupos? Mientras el evento se enseña.
    live: () => inSeason() && Boolean(state?.event) });
})();
