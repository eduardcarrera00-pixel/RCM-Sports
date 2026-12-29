/* CAM SPORTS · El top 10 de la gente (29 dic 2026, pedido de Eduard: que cualquiera arme su top 10 de los
   mejores jugadores del mundo y, si quiere, lo haga con su grupo; «que sea más bonito armar el top 10»).
   Lo baja cam-temporada.js al abrirlo. Las pantallas van en la ventana de los grupos (cam-parties.js), así
   que atrás, cerrar y los colores son los de siempre:
     · armar  la pirámide y el vestuario (picker, en cam-top-jugadores.js). Se guarda solo: en el teléfono
              desde el primero y, con cuenta, en la base cuando están los diez.
     · listo  tu top 10, compartirlo y tus grupos.
     · foto   la imagen para publicaciones o historias. Se hace en el teléfono; nada se publica solo.
     · quedo  cuando cierra: el de todos y el de los admins.
   Y la pestaña «Top 10» de un grupo (panel): la suma de sus listas, en qué no coinciden y la de cada quien.
   Nadie ve la lista de otro hasta guardar la suya: la base no la manda (cam_top10_party). */
(() => {
'use strict';
if (window.camTop10) return;
const T = window.CamTopJugadores, S = window.camTemporada, G = window.camParties, K = G.kit, {el, button, frame, mount, line: para} = K;
const SITE = 'https://camsports.github.io/', plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const player = x => x?.id ? T.byId(x.id) || (x.name ? {...T.custom(x.name), id: x.id} : null) : null;
const at = name => '@' + String(name || 'Aficionado').replace(/^@+/, '');
const guest = () => !S.viewer();
const view = name => { G._state().view = 'top10-' + name; };
const showing = name => G._state().view === 'top10-' + name && Boolean(K.dialog()?.open);
const group = () => (S.state()?.groups || []);
const shell = opts => frame({...opts, cls: 'is-top10' + (opts.cls ? ' ' + opts.cls : '')});

/* ---------- armar ---------- */
let timer = 0, sending = null, failed = '';
const slim = p => p ? {id: p.id, ...(p.propio ? {name: p.name} : {})} : null;
function keep(list) {
  const here = list.map(slim);
  S.write(list.some(Boolean) ? {list: here, first: list[0]?.short || '', sent: false} : null);
  clearTimeout(timer); failed = '';
  if (!guest() && list.every(Boolean)) timer = setTimeout(() => void send(), 500);
}
async function send() {
  clearTimeout(timer);
  const v = S.read();
  if (guest() || !v || v.sent || !v.list.every(Boolean) || !S.isOpen()) return !failed;
  if (sending) { await sending; return send(); }
  sending = S.save(v.list).then(() => { failed = ''; }, e => { failed = G.message(e); }).finally(() => { sending = null; });
  paintSaved(); await sending; paintSaved();
  return !failed;
}
let saved = null;   // la línea de «Guardado» que está a la vista
function paintSaved() {
  if (!saved?.isConnected) return;
  const v = S.read(), n = (v?.list || []).filter(Boolean).length;
  saved.classList.toggle('is-bad', Boolean(failed));
  if (failed) { saved.replaceChildren(failed + ' ', button('Reintentar', 'cam-t10-link', () => void send())); return; }
  saved.textContent = !n || !v ? '' : sending ? 'Guardando…' : guest() ? 'Guardado en ' + (window.camSinCuenta?.here || 'este teléfono') + '.' : n < 10 ? 'Se guarda solo.' : v.sent ? 'Guardado.' : '';
}
function build() {
  if (!S.isOpen()) { over(); return; }
  view('armar');
  const start = S.mine() || (S.state().draft || []).map(x => x || null), foot = el('div', null, 'cam-t10-foot');
  saved = el('p', '', 'cam-t10-saved', {role: 'status'});
  const done = button('Ver mi top 10', 'cam-party-btn is-primary is-wide', async () => { done.disabled = true; await send(); done.disabled = false; if (showing('armar')) ready(); });
  foot.append(done);
  const ending = () => { const n = pick.get().filter(Boolean).length; foot.parentElement && (foot.parentElement.hidden = n < 10); };
  const pick = T.picker({value: Array.from({length: 10}, (_, i) => player(start[i])), onchange: list => { keep(list); ending(); paintSaved(); }});
  mount(shell({title: 'Tu top 10 del mundo', body: [pick.node, saved], foot, cls: 'is-armar'}));
  ending(); paintSaved();
}

/* ---------- listo ---------- */
function groupRow(g) {
  const b = button('', 'cam-t10-group', () => void G.openParty(g.id, 'top10', {tab: 'top10'})), copy = el('span', null, 'cam-t10-group-copy');
  const text = g.members < 2 ? 'Solo estás tú: invita a alguien' : g.done >= g.members ? 'Ya están todos' : g.done + ' de ' + g.members + ' ya armaron el suyo';
  copy.append(el('strong', g.name, null, {translate: 'no'}), el('span', text));
  b.append(copy, K.icon('chevron')); return b;
}
function create() {
  // De Quiniela, para que el mismo grupo siga con el cuadro de la NFL; se puede cambiar al crearlo.
  G.openCreate('quiniela', 'all', '', {from: 'top10', tab: 'top10', back: ready});
}
async function ready() {
  const list = (S.mine() || []).map(player);
  if (list.length !== 10 || !list.every(Boolean)) { if (S.isOpen()) build(); else over(); return; }
  view('listo');
  const open = S.isOpen(), actions = el('div', null, 'cam-t10-actions');
  actions.append(button('Compartir', 'cam-party-btn is-primary', () => photo({jugadores: list, dueno: S.viewer()?.user_metadata?.username ? at(S.viewer().user_metadata.username) : ''}, ready)));
  if (open) actions.append(button('Cambiar', 'cam-party-btn', build));
  const body = [T.board(list), actions];
  if (guest() && open) {
    const box = el('div', null, 'cam-sc cam-t10-offer'), go = button('Guárdalo con tu nombre ›', 'cam-sc-go', () => G.requireLogin(() => S.open('listo'), 'Crea tu cuenta y tu top 10 se guarda con tu nombre.'));
    box.append(el('span', 'Tu top 10 está solo en ' + (window.camSinCuenta?.here || 'este teléfono') + '.'), ' ', go); body.push(box);
  }
  const mine = group(), box = el('section', null, 'cam-t10-section'), rows = el('div', null, 'cam-t10-groups');
  box.append(el('h3', 'Ahora, con tu grupo', 'cam-t10-title'), para('Cada quien arma el suyo y se suman los puntos: 10 al primero, 9 al segundo… y 1 al décimo.', 'cam-t10-text'), rows);
  rows.append(...mine.map(groupRow));
  if (open || !mine.length) box.append(button(mine.length ? 'Crear otro grupo' : 'Crear un grupo e invitar', 'cam-party-btn is-wide', create));
  box.append(para('Nadie ve tu lista hasta que arme la suya.', 'cam-t10-text is-end'));
  if (open || mine.length) body.push(box);
  mount(shell({title: 'Este es tu top 10', body}));
  // Los grupos pueden haber avanzado desde que se abrió la página.
  if (!guest()) { await S.refresh(); if (showing('listo')) rows.replaceChildren(...group().map(groupRow)); }
}

/* ---------- la foto ---------- */
let ticket = 0, url = '';
function photo(pkg, back) {
  view('foto');
  const mine = ++ticket, box = el('div', null, 'cam-t10-photo', {'aria-live': 'polite'}), status = el('p', '', 'cam-t10-saved', {role: 'status'});
  let file = null, format = 'post';
  const sizes = [['post', 'Publicación'], ['tiktok', 'Historia']].map(([key, label]) => button(label, 'cam-party-seg-btn', () => { format = key; void draw(); }, {'data-size': key}));
  const seg = el('div', null, 'cam-party-seg is-period', {role: 'group', 'aria-label': 'Tamaño'}); seg.append(...sizes);
  const can = () => { try { return Boolean(file && navigator.canShare?.({files: [file]})); } catch { return false; } };
  const link = SITE + '?top10', words = (pkg.puntos ? 'El top 10 de ' + pkg.dueno + '.' : 'Mi top 10 del mundo.') + ' ¿A quién moverías?';
  function save() { if (!file) return; const a = el('a', null, null, {href: url, download: file.name}); document.body.append(a); a.click(); a.remove(); status.textContent = 'Imagen descargada.'; }
  const share = button('Compartir', 'cam-party-btn is-primary', async () => {
    if (!file) return;
    if (!can()) { save(); return; }
    // Instagram y TikTok descartan el texto cuando va con una imagen; WhatsApp y los mensajes, no.
    const data = {files: [file], text: words + ' ' + link};
    try { await navigator.share(navigator.canShare(data) ? data : {files: [file]}); } catch (e) { if (e?.name !== 'AbortError') status.textContent = 'No se pudo compartir. Descarga la imagen y adjúntala.'; }
  });
  const down = button('Descargar', 'cam-party-btn', save), copy = button('Copiar enlace', 'cam-party-btn', async () => { try { await navigator.clipboard.writeText(link); status.textContent = 'Enlace copiado.'; } catch { status.textContent = link; } });
  const foot = el('div', null, 'cam-party-actions'); foot.append(share, down, copy);
  async function draw() {
    sizes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === format)));
    const now = format; file = null; share.disabled = down.disabled = true; box.dataset.size = format; box.replaceChildren(para('Preparando la imagen…', 'cam-t10-text'));
    try {
      await window.CamRedaccionSlides.prepare();
      const canvas = T.slide(pkg, 'una', format), blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
      if (mine !== ticket || now !== format || !box.isConnected) return;
      file = new File([blob], 'mi-top-10-cam-sports' + (format === 'tiktok' ? '-historia' : '') + '.png', {type: 'image/png'});
      if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
      box.replaceChildren(el('img', null, null, {src: url, alt: words, width: canvas.width, height: canvas.height}));
      share.disabled = down.disabled = false; share.hidden = !can();
    } catch (e) { if (mine === ticket) box.replaceChildren(para(G.message(e), 'cam-t10-text')); }
  }
  mount(shell({title: 'Comparte tu top 10', back, body: [seg, box, status], foot, cls: 'is-foto'}));
  if (pkg.puntos) K.dialog().querySelector('.cam-party-title').textContent = 'Comparte su top 10';
  void draw();
}

/* ---------- cuando cierra ---------- */
function over(which) {
  const st = S.state(), sets = [['total', 'Todos', st?.total], ['admins', 'Los admins', st?.admins?.list]].filter(x => x[2]?.length);
  view('quedo');
  const mine = (S.mine() || []).map(player).filter(Boolean), tail = mine.length === 10 ? button('Ver mi top 10', 'cam-party-btn is-wide', ready) : null;
  if (!sets.length) { mount(shell({title: 'El top 10 ya cerró', body: [para('Pronto habrá otro evento de temporada en Inicio.', 'cam-t10-text'), tail]})); return; }
  const now = sets.find(x => x[0] === which) || sets[0], list = now[2].map(x => ({p: player(x), points: x.points})).filter(x => x.p).slice(0, 10);
  const seg = el('div', null, 'cam-party-seg is-period', {role: 'group', 'aria-label': 'De quién'});
  seg.append(...sets.map(([key, label]) => button(label, 'cam-party-seg-btn', () => over(key), {'aria-pressed': String(key === now[0])})));
  const same = mine.filter(p => list.some(x => x.p.id === p.id)).length;
  mount(shell({title: 'Así quedó el top 10', body: [sets.length > 1 ? seg : para('El de ' + (now[0] === 'total' ? 'todos' : 'los admins'), 'cam-t10-text'), T.board(list.map(x => x.p), list.map(x => x.points)),
    mine.length === 10 ? para('Coincides en ' + same + ' de 10.', 'cam-t10-same') : null,
    now[0] === 'admins' && st.admins.article_id && window.openArticleModal ? button('Leer la nota de los admins', 'cam-party-btn is-wide', () => { K.dialog()?.close(); window.openArticleModal(st.admins.article_id); }) : null, tail]}));
}

/* ---------- con el grupo ---------- */
// En qué no coinciden: a quién deja fuera uno solo, a quién pone uno solo y quién está en sitios más distintos.
// who: [{name, me}] en el orden de las listas; a quien mira se le habla de tú.
function gaps(sum, who) {
  const N = who.length, on = e => e.at.filter(Boolean).length, best = e => Math.min(...e.at.filter(Boolean)), out = [], used = new Set();
  const add = (e, title, note) => { used.add(e.p.id); out.push({title, note}); };
  if (N > 2) {
    const e = sum.filter(x => on(x) === N - 1).sort((a, b) => b.puntos - a.puntos)[0];
    if (e) {
      const all = e.at.filter(Boolean), lo = Math.min(...all), hi = Math.max(...all), w = who[e.at.indexOf(0)];
      add(e, w.me ? 'Dejaste fuera a ' + e.p.short : w.name + ' dejó fuera a ' + e.p.short, 'Los demás lo tienen ' + (lo === hi ? 'en el ' + lo : 'entre el ' + lo + ' y el ' + hi) + '.');
    }
  }
  const solo = sum.map((e, i) => ({e, i})).filter(x => on(x.e) === 1 && best(x.e) <= 7).sort((a, b) => best(a.e) - best(b.e))[0];
  if (solo) {
    const w = who[solo.e.at.findIndex(Boolean)], n = best(solo.e);
    add(solo.e, w.me ? 'Solo tú pusiste a ' + solo.e.p.short : 'Solo ' + w.name + ' puso a ' + solo.e.p.short, (w.me ? 'Es tu número ' : 'Es su número ') + n + '.' + (solo.i < 10 ? ' Le bastó para entrar al top 10 del grupo.' : ''));
  }
  const far = e => { const v = e.at.filter(Boolean); return v.length < 2 ? 0 : Math.max(...v) - Math.min(...v); }, wide = sum.filter(e => !used.has(e.p.id)).sort((a, b) => far(b) - far(a))[0];
  if (wide && far(wide) > 3) {
    const hi = best(wide), lo = Math.max(...wide.at), up = who[wide.at.indexOf(hi)], low = who[wide.at.indexOf(lo)];
    add(wide, '¿Dónde va ' + wide.p.short + '?', (up.me ? 'Tú lo pones' : up.name + ' lo pone') + ' en el ' + hi + '; ' + (low.me ? 'tú' : low.name) + ', en el ' + lo + '.');
  }
  return out;
}
let host = null, party = null, turn = 0;
async function panel(where, p) {
  host = where; party = p; const now = ++turn;
  if (!host.childElementCount) host.replaceChildren(para('Cargando…'));
  try { const d = await K.rpc('cam_top10_party', {p_party: p.id}); if (now === turn && host.isConnected) paintGroup(d); }
  catch (e) { if (now === turn && host.isConnected) host.replaceChildren(para(G.message(e)), button('Reintentar', 'cam-party-btn', () => void panel(host, party))); }
}
function whoRow(m) {
  const li = el('li', null, 'cam-t10-member'), name = at(m.username).slice(1);
  li.append(G.face(name, m.user_id, 'cam-party-avatar is-small'), el('span', '@' + name, 'cam-t10-member-name', {translate: 'no'}), el('span', m.done ? 'Ya lo armó' : 'Le falta', 'cam-t10-member-state' + (m.done ? ' is-done' : '')));
  return li;
}
function paintGroup(d) {
  if (!d) { host.replaceChildren(para('El top 10 ya cerró.')); return; }
  const open = Date.parse(d.closes_at) > Date.now(), members = d.members || [], done = members.filter(m => m.done), lack = members.filter(m => !m.done), nodes = [];
  if (!d.see) {
    const list = el('ul', null, 'cam-t10-members'); list.append(...members.map(whoRow));
    nodes.push(el('h3', done.length ? 'Arma el tuyo para ver los demás' : 'Sean los primeros', 'cam-t10-title'), para('Cada quien arma su top 10 y se suman los puntos del grupo.', 'cam-t10-text'),
      button('Armar mi top 10', 'cam-party-btn is-primary is-wide', build), list);
    host.replaceChildren(...nodes); return;
  }
  const lists = done.map(m => ({m, nombre: m.is_me ? 'tú' : at(m.username), jugadores: (m.lista || []).map(player)})).filter(l => l.jugadores.length === 10 && l.jugadores.every(Boolean));
  const invite = text => button(text, 'cam-party-btn is-primary is-wide', () => K.invite());
  if (lists.length < 2) {
    const me = lists[0];
    if (me) nodes.push(T.board(me.jugadores));
    nodes.push(el('h3', me ? 'Eres el primero' : 'Nadie lo armó', 'cam-t10-title'), para(me && open ? 'En cuanto alguien más arme el suyo, aquí sale el top 10 del grupo.' : 'Hacen falta dos listas para sumar.', 'cam-t10-text'));
    if (open) nodes.push(invite('Invitar a que lo armen'));
    if (members.length > 1) { const list = el('ul', null, 'cam-t10-members'); list.append(...members.map(whoRow)); nodes.push(list); }
    host.replaceChildren(...nodes); return;
  }
  const sum = T.sum(lists), ten = sum.slice(0, 10), who = lists.map(l => ({name: l.nombre, me: l.m.is_me}));
  nodes.push(para('La suma de ' + plural(lists.length, 'lista', 'listas') + '.' + (lack.length && open ? lack.length === 1 ? ' Falta una.' : ' Faltan ' + lack.length + '.' : ''), 'cam-t10-text is-top'), T.board(ten.map(e => e.p), ten.map(e => e.puntos)),
    button('Compartir el top 10 del grupo', 'cam-party-btn is-primary is-wide', () => { const go = party; photo({jugadores: ten.map(e => e.p), puntos: ten.map(e => e.puntos), dueno: go.name}, () => K.showParty('top10')); }));
  const apart = gaps(sum, who);
  if (apart.length) {
    const box = el('section', null, 'cam-t10-section'); box.append(el('h3', 'No se ponen de acuerdo', 'cam-t10-title'));
    for (const g of apart) { const item = el('div', null, 'cam-t10-gap'); item.append(el('p', g.title, 'cam-t10-gap-title'), el('p', g.note, 'cam-t10-gap-note')); box.append(item); }
    nodes.push(box);
  }
  const each = el('section', null, 'cam-t10-section'), grid = el('div', null, 'cam-t10-each');
  each.append(el('h3', 'El de cada quien', 'cam-t10-title'), grid);
  for (const l of lists) {
    const b = button('', 'cam-t10-one', () => oneOf(l));
    b.append(el('strong', l.m.is_me ? 'El tuyo' : l.nombre), el('span', 'Su 1: ' + l.jugadores[0].short)); if (l.m.is_me) b.lastChild.textContent = 'Tu 1: ' + l.jugadores[0].short;
    grid.append(b);
  }
  nodes.push(each);
  if (lack.length && open) {
    const box = el('section', null, 'cam-t10-section'), list = el('ul', null, 'cam-t10-members'); list.append(...lack.map(whoRow));
    box.append(el('h3', lack.length === 1 ? 'Falta uno' : 'Faltan ' + lack.length, 'cam-t10-title'), list, button('Recordárselo', 'cam-party-btn is-wide', () => K.invite())); nodes.push(box);
  }
  host.replaceChildren(...nodes);
}
function oneOf(l) {
  view('uno');
  mount(shell({title: l.m.is_me ? 'Tu top 10' : 'El top 10 de ' + l.nombre, back: () => K.showParty('top10'), body: [T.board(l.jugadores), l.m.is_me && S.isOpen() ? button('Cambiar', 'cam-party-btn is-wide', build) : null]}));
}

const screens = {armar: build, listo: ready, quedo: () => over()};
window.camTop10 = Object.freeze({open: (name = 'armar') => (screens[name] || build)(), panel, _gaps: gaps, _send: send});
// Cerrar la ventana con algo sin mandar todavía: se manda igual, e Inicio se pone al día.
document.addEventListener('close', e => { if (e.target?.id === 'camParty') { ticket++; void send().then(() => { S.paint(); if (!guest() && S.state()) void S.refresh(); }); } }, true);
})();
