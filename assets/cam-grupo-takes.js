/* CAM SPORTS · Takes de grupo (23 dic 2026).
   Pedido de Eduard: grupos donde los Takes se queden entre los del grupo y todos los
   puedan comentar. Cualquier grupo los tiene, también los de Quiniela y Picks:
   · La pestaña «Takes» de la ventana del grupo (cam-parties.js pone la ventana): la barra
     de papel para escribir y un boleto por Take, con sus votos y el último comentario.
   · La conversación de un Take, en la misma ventana: el Take arriba, los comentarios
     debajo y el cuadro para escribir siempre a mano.
   · «Takes de tu grupo», el acceso desde la sección Takes (cam-takes-oraculo.js).
   Solo los ven los miembros: están en sus propias tablas (cam_party_takes…), sin puntos y
   fuera de las listas públicas. Reglas y permisos, en la migración cam_party_takes.
   Llamadas: una al abrir la pestaña y una al abrir un Take. Sin bucles: la conversación
   abierta se pone al día cuando llega un aviso suyo (ae-notifications.js) o se vuelve a la web. */
(() => {
'use strict';
if (window.camGrupoTakes) return;
const G = () => window.camParties, K = () => window.camParties.kit;
const PAGE = 12, FRESH = 20000, TITLE = 160, BODY = 2000, REPLY = 900;
const num = v => Math.max(0, Number(v) || 0);
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const clean = name => String(name || 'Aficionado').replace(/^@+/, '');
const flat = text => String(text || '').replace(/\s+/g, ' ').trim();
const talk = n => n ? plural(n, 'comentario', 'comentarios') : '';

const ICON = {
  pen: '<path d="M4 20l1.200-4.500L16.500 4.200a2.100 2.100 0 0 1 3 3L8.500 18.800z"/><path d="M14.500 6.500l3 3"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  lock: '<rect x="5.500" y="10.500" width="13" height="9" rx="2"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>'
};
function icon(name, cls) {
  const box = document.createElement('span');
  box.className = 'cam-gt-icon' + (cls ? ' ' + cls : '');
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ICON[name] + '</svg>';
  return box;
}
// «ahora», «hace 5 min», «hace 3 h», «ayer» y, después, la fecha.
function ago(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const min = Math.floor((Date.now() - d.getTime()) / 6e4);
  if (min < 1) return 'ahora';
  if (min < 60) return 'hace ' + min + ' min';
  if (min < 1440) return 'hace ' + Math.floor(min / 60) + ' h';
  const midnight = v => { const x = new Date(v); x.setHours(0, 0, 0, 0); return x.getTime(); };
  return Math.round((midnight(Date.now()) - midnight(d)) / 864e5) <= 1 ? 'ayer' : K().shortDate(iso);
}
function time(iso, cls) { const t = K().el('time', ago(iso), cls); t.dateTime = iso; return t; }

/* ---------- lo que se guarda de cada grupo mientras la página está abierta ---------- */
const store = new Map();
function room(id) {
  if (!store.has(id)) store.set(id, {items: [], more: false, loaded: false, loading: false, error: '', at: 0, req: 0, open: false, title: '', body: '', sending: false, note: '', scroll: 0});
  return store.get(id);
}
const T = {id: null, data: null, error: '', req: 0, at: 0, draft: new Map(), sending: false, note: '', party: null, from: null};
let host = null, party = null;   // la pestaña a la vista y su grupo

async function load(id, {more = false, quiet = false} = {}) {
  const r = room(id), req = ++r.req, last = more ? r.items[r.items.length - 1] : null;
  r.loading = true; r.error = '';
  if (!quiet) paint();
  try {
    const d = await K().rpc('cam_party_takes', {p_party: id, p_before: last ? last.created_at : null, p_before_id: last ? last.id : null, p_limit: PAGE});
    if (req !== r.req) return;
    const items = Array.isArray(d?.items) ? d.items : [];
    r.items = more ? r.items.concat(items.filter(x => !r.items.some(y => y.id === x.id))) : items;
    r.more = Boolean(d?.more); r.loaded = true; r.at = Date.now();
  } catch (e) {
    if (req !== r.req) return;
    if (!quiet || !r.loaded) r.error = G().message(e);
  }
  r.loading = false;
  paint();
}
// Un Take que cambió (voto, comentario): se cambia donde esté, sin volver a pedir la lista.
function put(t) {
  const r = store.get(t.party_id), at = r ? r.items.findIndex(x => x.id === t.id) : -1;
  if (at >= 0) r.items[at] = t;
  if (T.data?.take?.id === t.id) T.data.take = t;
}
function drop(t) {
  const r = store.get(t.party_id);
  if (r) r.items = r.items.filter(x => x.id !== t.id);
}

/* ---------- piezas ---------- */
function author(t) {
  const {el, button} = K(), name = clean(t.username);
  const b = button('', 'cam-gt-author', () => window.openAePublicProfile?.(t.user_id, true), {'aria-label': 'Ver perfil de @' + name});
  b.append(G().face(name, t.user_id, 'cam-gt-face'), el('span', '@' + name, 'cam-gt-name'));
  return b;
}
function band(t) {
  const box = K().el('div', null, 'cam-gt-band');
  box.append(author(t), time(t.created_at, 'cam-gt-time'));
  return box;
}
function votes(t, after) {
  const {el, button} = K(), mine = Number(t.my_vote) || 0, up = num(t.up), down = num(t.down);
  if (t.is_mine) {
    // El suyo no se vota: ve cómo va.
    const box = el('div', null, 'cam-gt-tally', {role: 'img', 'aria-label': plural(down, 'burrada', 'burradas') + ' y ' + plural(up, 'firma', 'firmas') + '.'});
    const no = el('span', null, 'is-no'), yes = el('span', null, 'is-yes');
    no.append(el('b', String(down)), down === 1 ? ' burrada' : ' burradas'); yes.append(el('b', String(up)), up === 1 ? ' firma' : ' firmas');
    box.append(no, yes);
    return box;
  }
  const box = el('div', null, 'cam-gt-choices', {role: 'group', 'aria-label': 'Votar este Take'});
  for (const [value, cls, text, n] of [[-1, 'is-no', 'Burrada', down], [1, 'is-yes', 'Lo firmo', up]]) {
    const b = button('', 'cam-gt-choice ' + (mine && mine !== value ? 'is-plain' : cls), async () => {
      if (box.dataset.busy) return;
      box.dataset.busy = '1';
      try { put(await K().rpc('cam_party_take_vote', {p_take: t.id, p_value: value})); after('', value); }
      catch (e) { after(G().message(e), value); }
    }, {'aria-pressed': String(mine === value), 'data-vote': value, 'aria-label': text + ', ' + plural(n, 'voto', 'votos')});
    b.append(el('span', text), el('b', String(n)));
    box.append(b);
  }
  return box;
}

/* ---------- la pestaña Takes del grupo ---------- */
function composer(id) {
  const {el, button} = K(), r = room(id);
  if (!r.open) {
    const b = button('', 'cam-gt-write', () => { r.open = true; paint(); host?.querySelector('.cam-gt-field')?.focus(); }, {id: 'camGrupoTakeWrite', 'aria-label': 'Escribir un Take para el grupo'});
    b.append(el('span', '¿Qué crees que solo tú crees?', 'cam-gt-write-text'), icon('pen', 'cam-gt-write-pen'));
    return b;
  }
  const form = el('form', null, 'cam-gt-form', {novalidate: true});
  const title = el('textarea', null, 'cam-gt-field is-title', {id: 'camGrupoTakeTitle', rows: '2', maxlength: String(TITLE), 'aria-label': 'Tu Take', placeholder: 'Buffalo ganará el Super Bowl', enterkeyhint: 'next'});
  const body = el('textarea', null, 'cam-gt-field', {id: 'camGrupoTakeBody', rows: '2', maxlength: String(BODY), 'aria-label': 'Por qué lo crees (opcional)', placeholder: '¿Por qué? (opcional)'});
  title.value = r.title; body.value = r.body;
  const status = el('p', r.note, 'cam-gt-note is-error', {role: 'alert'});
  title.addEventListener('input', () => { r.title = title.value; if (r.note) { r.note = ''; status.textContent = ''; } grow(title); });
  body.addEventListener('input', () => { r.body = body.value; grow(body); });
  // Una línea por Take: Intro pasa al porqué.
  title.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); body.focus(); } });
  const row = el('div', null, 'cam-gt-form-row');
  const cancel = button('Cancelar', 'cam-gt-cancel', () => { r.open = false; r.note = ''; paint(); host?.querySelector('.cam-gt-write')?.focus(); });
  const send = el('button', r.sending ? 'Publicando…' : 'Publicar en el grupo', 'cam-gt-send', {type: 'submit'});
  send.disabled = cancel.disabled = r.sending;
  row.append(cancel, send);
  form.append(title, body, status, row);
  form.addEventListener('submit', e => { e.preventDefault(); void publish(id); });
  queueMicrotask(() => { grow(title); grow(body); });
  return form;
}
function grow(field) {
  if (!field.isConnected) return;
  field.style.setProperty('height', 'auto', 'important');
  field.style.setProperty('height', Math.min(220, field.scrollHeight + 3) + 'px', 'important');
}
async function publish(id) {
  const r = room(id);
  if (r.sending) return;
  const n = G().chars(flat(r.title));
  if (n < 5 || n > TITLE) { r.note = n ? 'Tu Take debe tener entre 5 y ' + TITLE + ' caracteres.' : 'Escribe tu Take.'; paint(); host?.querySelector('.cam-gt-field')?.focus(); return; }
  r.sending = true; r.note = ''; paint();
  try {
    const t = await K().rpc('cam_party_take_post', {p_party: id, p_title: r.title, p_body: r.body});
    r.req++; r.loading = false;   // una lista pedida antes de publicar ya no vale
    r.items = [t, ...r.items.filter(x => x.id !== t.id)];
    if (G()._state().data?.party?.id === id) G()._state().data.party.takes_count = num(G()._state().data.party.takes_count) + 1;
    Object.assign(r, {title: '', body: '', open: false, loaded: true});
    changed(id);
  } catch (e) { r.note = G().message(e); }
  r.sending = false; paint();
}
const changed = id => document.dispatchEvent(new CustomEvent('cam:grupo-takes', {detail: {party: id}}));

function ticket(t) {
  const {el, button} = K(), n = num(t.replies), last = t.last_reply;
  const box = el('article', null, 'cam-gt-ticket', {'data-take': t.id}), paper = el('div', null, 'cam-gt-paper');
  const open = focus => openTake(t.id, {take: t, focus});
  const h = el('h3', null, 'cam-gt-title');
  h.append(button(t.title, 'cam-gt-title-btn', () => open(false), {'aria-label': 'Abrir la conversación: ' + t.title}));
  paper.append(h);
  if (flat(t.body)) paper.append(el('p', t.body, 'cam-gt-why'));
  const status = el('p', '', 'cam-gt-note is-error', {role: 'alert'});
  paper.append(el('span', null, 'cam-gt-cut', {'aria-hidden': 'true'}), votes(t, (error, value) => {
    if (error) { status.textContent = error; delete box.querySelector('.cam-gt-choices')?.dataset.busy; return; }
    const next = room(t.party_id).items.find(x => x.id === t.id), fresh = ticket(next || t);
    box.replaceWith(fresh);
    fresh.querySelector('[data-vote="' + value + '"]')?.focus({preventScroll: true});
  }), status);
  if (last) {
    const quote = button('', 'cam-gt-last', () => open(false), {'aria-label': 'Último comentario, de @' + clean(last.username) + ': ' + flat(last.body)});
    const said = el('span', null, 'cam-gt-last-text');
    said.append(el('b', '@' + clean(last.username)), ' ' + flat(last.body));
    quote.append(said);
    paper.append(quote);
  }
  const foot = el('div', null, 'cam-gt-row');
  foot.append(el('span', n ? talk(n) : 'Nadie ha comentado', 'cam-gt-count'), button(n > 1 ? 'Ver y comentar ›' : 'Comentar ›', 'cam-gt-talk', () => open(true), {'aria-label': 'Comentar: ' + t.title}));
  paper.append(foot);
  box.append(band(t), paper);
  return box;
}
function empty(p) {
  const {el, button} = K(), box = el('div', null, 'cam-gt-empty'), alone = num(p.member_count) <= 1;
  box.append(el('h3', 'Aquí se discute entre ustedes', 'cam-gt-empty-title'),
    el('p', alone ? 'Escribe el primero e invita a los tuyos: aquí votan y comentan todos.' : 'Escribe el primero y que el grupo te lo discuta.', 'cam-gt-empty-text'));
  if (alone) box.append(button('Invitar a los tuyos', 'cam-gt-send', () => K().invite()));
  return box;
}
function paint() {
  if (!host?.isConnected || !party) return;
  const {el, button, line} = K(), r = room(party.id), focus = host.contains(document.activeElement) ? document.activeElement.id : '';
  const nodes = [composer(party.id)];
  const secret = el('p', null, 'cam-gt-secret');
  secret.append(icon('lock'), el('span', 'Solo los ven los miembros del grupo.'));
  nodes.push(secret);
  if (!r.loaded && r.error) nodes.push(line(r.error), button('Reintentar', 'cam-party-btn', () => void load(party.id)));
  else if (!r.loaded) nodes.push(line('Cargando…'));
  else if (!r.items.length) nodes.push(empty(party));
  else {
    const list = el('div', null, 'cam-gt-list');
    list.append(...r.items.map(ticket));
    nodes.push(list);
    if (r.error) nodes.push(line(r.error, 'cam-party-error'));
    if (r.more) nodes.push(button(r.loading ? 'Cargando…' : 'Ver más', 'cam-party-btn is-wide', () => void load(party.id, {more: true}), {disabled: r.loading}));
  }
  host.replaceChildren(...nodes);
  if (focus && focus !== document.activeElement?.id) {
    const back = document.getElementById(focus);
    if (back && host.contains(back)) { back.focus({preventScroll: true}); if (back.matches('textarea')) back.setSelectionRange(back.value.length, back.value.length); }
  }
}
/* cam-parties.js: pinta la pestaña Takes de un grupo en `target`. */
function panel(target, p, {compose = false} = {}) {
  const same = host === target && party?.id === p.id;
  host = target; party = p;
  const r = room(p.id);
  if (compose) r.open = true;
  paint();
  if (!same && r.scroll) { const box = target.closest('.cam-party-scroll'); if (box) box.scrollTop = r.scroll; r.scroll = 0; }
  if (compose) host.querySelector('.cam-gt-field')?.focus({preventScroll: true});
  if (!r.loading && Date.now() - r.at > FRESH) void load(p.id, {quiet: r.loaded});
}

/* ---------- la conversación de un Take ---------- */
async function openTake(id, {take = null, focus = false} = {}) {
  if (!G().isId(id)) return;
  const S = G()._state(), finish = take ? null : window.camPageLoader?.begin?.();
  try {
    if (!take && !await G().currentUser()) { G().requireLogin(() => openTake(id), 'Para ver el Take de tu grupo, inicia sesión.'); return; }
    if (S.view === 'party' && host?.isConnected && party) room(party.id).scroll = host.closest('.cam-party-scroll')?.scrollTop || 0;
    const from = S.view === 'party' && S.data?.party ? S.data.party : null;
    Object.assign(T, {id, data: take ? {take, replies: null, party: from} : null, error: '', note: '', sending: false, party: from, from: S.from});
    renderTake();
    if (focus) K().dialog()?.querySelector('.cam-gt-reply-field')?.focus({preventScroll: true});
    await loadTake();
  } finally { finish?.(); }
}
async function loadTake({end = false} = {}) {
  const id = T.id, req = ++T.req;
  try {
    const d = await K().rpc('cam_party_take', {p_take: id});
    if (req !== T.req || T.id !== id) return;
    T.data = d; T.error = ''; T.at = Date.now();
    put(d.take);
  } catch (e) {
    if (req !== T.req || T.id !== id) return;
    // Si ya se estaba leyendo y solo falló la red, se queda lo que había.
    if (e?.code === '42501' || !T.data?.replies) { T.error = G().message(e); if (e?.code === '42501') T.data = null; }
  }
  if (showing()) { repaintTake(end); window.aeAlerts?.readTarget?.('group_take', id); }
}
const showing = () => G()?._state().view === 'take' && Boolean(K().dialog()?.open);
function back() {
  const S = G()._state(), id = T.data?.party?.id || T.party?.id;
  T.id = null; T.req++;
  if (id && S.data?.party?.id === id) { K().showParty('takes'); return; }
  if (id) { void G().openParty(id, S.from, {tab: 'takes'}); return; }
  K().dialog()?.close();
}
function renderTake() {
  const {el, button, frame, mount, line, icon: glyph} = K(), S = G()._state();
  S.view = 'take';
  const d = T.data, t = d?.take;
  if (!t) { mount(frame({title: T.error ? 'Take no disponible' : 'Take del grupo', back: T.error ? null : back, body: line(T.error || 'Cargando…'), cls: 'is-take'})); return; }
  let menu = null;
  if (t.can_remove) {
    menu = button('', 'cam-party-iconbtn', e => takeMenu(e.currentTarget), {'aria-label': 'Opciones del Take', 'aria-haspopup': 'dialog', id: 'camGrupoTakeMenu'});
    menu.append(glyph('dots', 'is-dots'));
  }
  mount(frame({title: d.party?.name || 'Take del grupo', back, menu, body: el('div', null, 'cam-gt-room', {id: 'camGrupoTakeRoom'}), foot: replyBox(), cls: 'is-take'}));
  repaintTake();
}
function repaintTake(end = false) {
  const {el, line, button} = K(), box = document.getElementById('camGrupoTakeRoom'), d = T.data;
  if (!box || !d?.take) { renderTake(); return; }
  const t = d.take, article = el('article', null, 'cam-gt-ticket is-open', {'data-take': t.id}), paper = el('div', null, 'cam-gt-paper');
  const name = document.getElementById('camPartyTitle');
  if (name && d.party?.name) name.textContent = d.party.name;
  paper.append(el('h3', t.title, 'cam-gt-title'));
  if (flat(t.body)) paper.append(el('p', t.body, 'cam-gt-why'));
  const status = el('p', '', 'cam-gt-note is-error', {role: 'alert'});
  paper.append(el('span', null, 'cam-gt-cut', {'aria-hidden': 'true'}), votes(t, (error, value) => {
    if (error) { status.textContent = error; delete article.querySelector('.cam-gt-choices')?.dataset.busy; return; }
    // Mi lado sale también junto a mis comentarios.
    for (const r of T.data.replies || []) if (r.is_mine) r.side = Number(T.data.take.my_vote) || null;
    repaintTake();
    document.querySelector('#camGrupoTakeRoom [data-vote="' + value + '"]')?.focus({preventScroll: true});
  }), status);
  article.append(band(t), paper);
  const replies = d.replies, section = el('section', null, 'cam-gt-thread', {'aria-label': 'Comentarios'});
  if (!replies) section.append(T.error ? line(T.error) : line('Cargando…'));
  if (!replies && T.error) section.append(button('Reintentar', 'cam-party-btn', () => { T.error = ''; repaintTake(); void loadTake(); }));
  if (replies) {
    section.append(el('h4', replies.length ? talk(num(t.replies)) : 'Nadie ha comentado todavía', 'cam-gt-thread-title'));
    if (replies.length) {
      const ol = el('ol', null, 'cam-gt-replies');
      ol.append(...replies.map(r => comment(r, t)));
      section.append(ol);
    } else section.append(line(t.is_mine ? 'En cuanto alguien del grupo comente, te avisamos.' : 'Sé el primero en contestarle a @' + clean(t.username) + '.', 'cam-gt-empty-text'));
  }
  box.replaceChildren(article, section);
  if (end) { const scroll = box.closest('.cam-party-scroll'); if (scroll) scroll.scrollTop = scroll.scrollHeight; }
}
function comment(r, t) {
  const {el, button} = K(), name = clean(r.username), li = el('li', null, 'cam-gt-reply' + (r.is_mine ? ' is-mine' : '')), box = el('div', null, 'cam-gt-reply-copy');
  const top = el('div', null, 'cam-gt-reply-top');
  top.append(button('@' + name, 'cam-gt-reply-name', () => window.openAePublicProfile?.(r.user_id, true), {'aria-label': 'Ver perfil de @' + name}));
  const side = Number(r.side) || 0;
  if (r.user_id === t.user_id) top.append(el('span', 'Autor', 'cam-gt-side'));
  else if (side) top.append(el('span', side > 0 ? 'lo firmó' : 'votó «Burrada»', 'cam-gt-side ' + (side > 0 ? 'is-yes' : 'is-no')));
  top.append(time(r.created_at, 'cam-gt-reply-time'));
  box.append(top, el('p', r.body, 'cam-gt-reply-text'));
  if (r.can_remove) box.append(button('Borrar', 'cam-gt-reply-remove', () => K().confirmSheet('Borrar comentario', r.is_mine ? 'Se borrará para todo el grupo.' : 'El comentario de @' + name + ' se borrará para todo el grupo.', 'Borrar', async () => {
    await K().rpc('cam_party_take_reply_remove', {p_reply: r.id});
    K().closeSheet(false);
    await loadTake();
  }), {'aria-label': 'Borrar el comentario de @' + name}));
  li.append(G().face(name, r.user_id, 'cam-gt-face'), box);
  return li;
}
function replyBox() {
  const {el} = K(), form = el('form', null, 'cam-gt-reply-form', {novalidate: true}), id = T.id;
  const field = el('textarea', null, 'cam-gt-reply-field', {id: 'camGrupoTakeReply', rows: '1', maxlength: String(REPLY), placeholder: 'Comenta en el grupo…', 'aria-label': 'Tu comentario'});
  field.value = T.draft.get(id) || '';
  const send = el('button', null, 'cam-gt-reply-send', {type: 'submit', 'aria-label': 'Enviar comentario'}), note = el('p', '', 'cam-gt-note is-error', {role: 'alert'});
  send.append(icon('send'));
  const sync = () => { send.disabled = T.sending || !field.value.trim(); field.style.setProperty('height', 'auto', 'important'); if (field.isConnected) field.style.setProperty('height', Math.min(132, field.scrollHeight + 3) + 'px', 'important'); };
  field.addEventListener('input', () => { T.draft.set(id, field.value); note.textContent = ''; sync(); });
  field.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } });
  field.addEventListener('focus', () => fitKeyboard(true));
  field.addEventListener('blur', () => fitKeyboard(false));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const text = field.value.trim();
    if (!text || T.sending) return;
    T.sending = true; note.textContent = ''; sync();
    try {
      await K().rpc('cam_party_take_reply', {p_take: id, p_body: text});
      T.draft.delete(id); field.value = '';
      await loadTake({end: true});
    } catch (err) { note.textContent = G().message(err); }
    T.sending = false; sync();
  });
  form.append(note, field, send);
  queueMicrotask(sync);
  return form;
}
/* Con el teclado del teléfono abierto, la ventana mide lo que queda a la vista: así el
   cuadro para escribir no se esconde detrás. */
const keyboard = () => {
  const view = window.visualViewport, d = K().dialog();
  if (!d || !view || view.scale > 1.02 || innerWidth > 760) return;
  d.style.setProperty('height', Math.round(view.height) + 'px', 'important');
  d.style.setProperty('top', Math.round(view.offsetTop) + 'px', 'important');
  d.style.setProperty('bottom', 'auto', 'important');
};
function fitKeyboard(on) {
  const view = window.visualViewport, d = K().dialog();
  if (!view || !d) return;
  view.removeEventListener('resize', keyboard); view.removeEventListener('scroll', keyboard);
  if (on) { view.addEventListener('resize', keyboard); view.addEventListener('scroll', keyboard); }
  else for (const p of ['height', 'top', 'bottom']) d.style.removeProperty(p);
}
function takeMenu(anchor) {
  const {el, button, sheet, confirmSheet, closeSheet} = K(), t = T.data.take, list = el('div', null, 'cam-party-sheet-list');
  list.append(button('Borrar Take', 'cam-party-sheet-item is-danger', () => confirmSheet('Borrar Take', 'Se borrará para todo el grupo, con sus comentarios. No se puede deshacer.', 'Borrar', async () => {
    await K().rpc('cam_party_take_remove', {p_take: t.id});
    closeSheet(false);
    drop(t); changed(t.party_id);
    const S = G()._state();
    if (S.data?.party?.id === t.party_id) S.data.party.takes_count = Math.max(0, num(S.data.party.takes_count) - 1);
    back();
  })));
  sheet('Opciones', list, anchor);
}

/* ---------- «Takes de tu grupo», desde la sección Takes ---------- */
async function openHub() {
  const finish = window.camPageLoader?.begin?.();
  try {
    if (!await G().currentUser()) { G().requireLogin(() => openHub(), 'Para tener Takes con tu grupo, inicia sesión o crea una cuenta. Después volverás aquí.'); return; }
    const mine = await K().mine();
    if (!mine.length) { G().openCreate('takes', 'all'); return; }
    if (mine.length === 1) { await G().openParty(mine[0].id, null, {tab: 'takes'}); return; }
    G()._state().view = 'takes-hub';
    const {el, button, frame, mount, partyCard} = K(), list = el('div', null, 'cam-party-list');
    for (const p of mine) list.append(partyCard({...p, position: null}, () => G().openParty(p.id, 'takes', {tab: 'takes'}), G().kindLabel(p)));
    const actions = el('div', null, 'cam-party-actions');
    actions.append(button('Crear grupo', 'cam-party-btn is-primary', () => G().openCreate('takes', 'all')), button('Unirme con código', 'cam-party-btn', () => G().openJoin()));
    mount(frame({title: 'Takes de tu grupo', body: [K().line('Cada grupo guarda los suyos. Solo los ven sus miembros.'), list], foot: actions}));
  } catch (e) { K().mount(K().frame({title: 'Takes de tu grupo', body: K().line(G().message(e))})); }
  finally { finish?.(); }
}
function entry() {
  const {el, button} = K(), b = button('', 'cam-gt-entry', () => void openHub(), {id: 'camTakesGrupo'});
  const copy = el('span', null, 'cam-gt-entry-copy');
  copy.append(el('span', 'Takes de tu grupo', 'cam-gt-entry-title'), el('span', 'Solo los ven y los comentan los tuyos.', 'cam-gt-entry-text'));
  b.append(icon('lock', 'cam-gt-entry-lock'), copy, el('span', '›', 'cam-gt-entry-go', {'aria-hidden': 'true'}));
  return b;
}

/* ---------- ponerse al día ---------- */
document.addEventListener('cam:grupo-avisos', e => {
  const ids = e.detail?.takes || [];
  if (showing() && T.id && ids.includes(T.id)) { void loadTake(); return; }
  if (G()?._state().view === 'party' && host?.isConnected && !host.hidden && party && !room(party.id).open && room(party.id).items.length <= PAGE) void load(party.id, {quiet: true});
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && window.camParties && showing() && T.id && Date.now() - T.at > FRESH) void loadTake(); });
// Otra cuenta en el mismo teléfono: nada de lo anterior se queda guardado.
let lastUser;
try { if (typeof db !== 'undefined' && db) db.auth.onAuthStateChange((_, session) => { const id = session?.user?.id || null; if (lastUser !== undefined && id !== lastUser) { store.clear(); T.draft.clear(); T.data = null; } lastUser = id; }); } catch {}

window.camGrupoTakes = Object.freeze({panel, openTake, openHub, entry, ago, talk, _test: {store, T}});
})();
