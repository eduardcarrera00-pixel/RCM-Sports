/* CAM SPORTS · Redacción (9 dic 2026) — redaccion/index.html
 *
 * Para los tres administradores: escriben o dictan lo que quieren publicar
 * («Power Rankings de la semana 14: 1. 49ers…») y la página prepara todo junto:
 *   · la nota de la web con su foto de portada,
 *   · el carrusel de fotos para Instagram (4:5) y TikTok (9:16),
 *   · la portada para X y el texto de cada red.
 * Se revisa en una sola pantalla, se toca lo que haga falta y se publica con un botón.
 * La web y las redes salen al momento (o las redes a la hora programada). Instagram y
 * TikTok salen solos, sin canción (15 dic: la música se añade después en la app).
 *
 * Quién escribe: con la cuenta gratis de Cloudflare conectada (o la clave de
 * Claude, opcional y de pago), la función cam-redaccion convierte cualquier texto
 * o dictado en la publicación: por defecto la redacta como nota; con «Dejarla
 * como la escribí» respeta las palabras del administrador. Sin nada conectado,
 * el modo guiado entiende listas («1. Chiefs: frase») y notas con título en la
 * primera línea (sale tal cual).
 * Icono (12 dic): con Cloudflare conectado (gratis), cada publicación lleva un
 * icono dorado sobre azul marino, como los del Instagram de CAM Sports, en la
 * portada y el cierre; la foto propia del administrador tiene prioridad.
 * Estilo de escritura (13 dic): el de CAM Sports (para los tres) y el de cada admin
 * se guardan aquí (cam_redaccion_estilo_guardar); la función lo sigue al preparar y
 * al «Mejorar texto», sin inventar datos ni alargar.
 * Las fotos se dibujan aquí (cam-redaccion-slides.js) y se suben a la web.
 * Publicar, deshacer y el estado van por cam_redaccion_publicar/deshacer/estado,
 * que comprueban en la base que la cuenta es de administrador.
 */
(() => {
'use strict';
if (window.camRedaccion) return;

const SUPABASE_URL = 'https://zahuhmvmqvxaunqebqaa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_QK4qV6totowE4KjolNANrQ_O46olHYg';
// Clave pública (anon) del acceso por usuario; la cuenta sigue necesitando su contraseña.
const GATEWAY_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InphaHVobXZtcXZ4YXVucWVicWFhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTExNDQ1MTcsImV4cCI6MjEwNjcyMDUxN30.0tszsvlScd-IG4YoJ0LMs9F4J-q1ukiMTHeWFixom7o';
const FUNCTION_URL = SUPABASE_URL + '/functions/v1/cam-redaccion';
const BUCKET = 'article-images';
const SITE = 'camsports.github.io';
const CATEGORIES = ['NFL', 'Fútbol', 'Fútbol Americano Colegial', 'Básquetbol', 'Tenis', 'Ciclismo', 'Picks'];
const OPINION_SPORTS = [['nfl', 'NFL'], ['futbol', 'Fútbol'], ['colegial', 'Colegial'], ['tenis', 'Tenis'], ['ciclismo', 'Ciclismo']];
const NETWORKS = [['twitter', 'X', 'Portada + enlace'], ['instagram', 'Instagram', 'Carrusel 4:5'], ['tiktok', 'TikTok', 'Carrusel 9:16']];
const TYPES = [['', 'Lo decide la Redacción'], ['power_rankings_nfl', 'Power Rankings NFL'], ['power_rankings_champions', 'Power Rankings Champions'], ['noticia', 'Noticia'], ['opinion', 'Opinión']];

const Slides = window.CamRedaccionSlides;
const Icons = window.CamRedaccionIconos;
const Partido = window.CamRedaccionPartido;
const Once = window.CamRedaccionOnce;
const sb = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

/* ---------- utilidades ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
function h(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k in n && typeof v !== 'string') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return n;
}
const clean = (v, max = 4000) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const oneLine = (v, max = 400) => clean(v, NO_MAX).replace(/\s+/g, ' ').trim().slice(0, max);
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[ch]);
const sentences = text => oneLine(text, NO_MAX).match(/[^.!?…]+[.!?…]+["»”)]*|[^.!?…]+$/g)?.map(s => s.trim()).filter(Boolean) || [];
function shorten(text, max) {
  const t = oneLine(text, NO_MAX);
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max * .6)).replace(/[,;:\s]+$/, '') + '…';
}
/* Sin límite de texto (14 dic, Eduard: «que no haya límite de texto o caracteres»): lo
 * que escriben los admins no se corta. Solo quedan los límites de las redes (X 280,
 * Instagram y TikTok 2.200). Un texto enorme (más de lo que el modelo lee de una vez)
 * se prepara con las palabras del admin tal cual, sin pasar por el modelo. */
const NO_MAX = Infinity;
const MODEL_MAX = 150000;
const NET_MAX = {instagram: 2200, tiktok: 2200};
/* Ideas del carrusel (14 dic): salen solas del texto, una por foto, hasta 6 (con un
 * texto corto, menos: no se rellenan con frases vacías). Las mismas cuentas que la
 * función (ideasFor en cam-redaccion). Los admins las pueden cambiar o vaciar. */
const MAX_IDEAS = 6;
function ideasFor(text) {
  const n = String(text || '').split(/\s+/).filter(Boolean).length;
  return n < 20 ? 2 : n < 40 ? 3 : n < 70 ? 4 : n < 100 ? 5 : MAX_IDEAS;
}
// Una frase de la nota convertida en idea: sin «Y…»/«Pero…» de arranque. Entera, sin
// cortar (14 dic): la foto achica la letra si hace falta.
function ideaText(s) {
  let t = oneLine(s, NO_MAX).replace(/^(?:(?:y|pero|además|ademas|bueno|pues|entonces|o sea|eh|este),\s+|(?:y|pero)\s+)/i, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const IDEA_SKIP = new Set('para pero como esta este estos estas esto todo todos toda todas desde hasta sobre entre cuando donde porque aunque tiene tienen tener solo muy mas menos tambien ahora otra otro otros otras algo nada hace hacer puede pueden sera seran fueron estan esos esas ellos ellas nuestro nuestra creo'.split(' '));
const ideaWords = s => new Set(norm(s).split(' ').filter(w => w.length >= 4 && !IDEA_SKIP.has(w)).map(w => w.length > 5 ? w.replace(/(?:es|s)$/, '') : w));
function sameIdea(a, b) {
  const A = ideaWords(a), B = ideaWords(b);
  if (!A.size || !B.size) return norm(a) === norm(b);
  let both = 0; A.forEach(w => { if (B.has(w)) both++; });
  return both >= Math.min(2, A.size, B.size) && both / Math.min(A.size, B.size) >= .5;
}
// Las frases que más dicen de unos párrafos (nombres, cifras, primera de cada párrafo),
// en el orden del texto, sin repetir las que ya están en `have`.
function keyIdeas(paragraphs, max, have = []) {
  const pool = [];
  paragraphs.forEach(p => sentences(p).forEach((s, k) => {
    const words = s.split(/\s+/).length;
    if (words < 4) return;
    let score = (k === 0 ? 1 : 0) + (words >= 7 && words <= 28 ? 1 : 0) - (/\?\s*$/.test(s) ? 1 : 0);
    if (/\d/.test(s)) score += 2;
    if (/\s[A-ZÁÉÍÓÚÑ][\p{L}'’-]{2,}/u.test(s)) score += 2;
    pool.push({s, at: pool.length, score});
  }));
  const picked = [];
  for (const c of [...pool].sort((a, b) => b.score - a.score || a.at - b.at)) {
    if (picked.length >= max) break;
    const text = ideaText(c.s);
    if ([...have, ...picked.map(p => p.text)].some(x => sameIdea(x, text))) continue;
    picked.push({...c, text});
  }
  return picked.sort((a, b) => a.at - b.at).map(p => p.text);
}
// Ideas del modelo + las que falten hasta `want`, sacadas de la nota; todas en el orden
// de la nota (en la prueba real del 14 dic Mistral puso la 3.ª frase primero). Una idea
// que no se encuentra en la nota se queda detrás de la que tenía delante.
function withKeyIdeas(ideas, body, want) {
  const paragraphs = body.filter(b => b.tipo === 'parrafo').map(b => b.texto);
  const all = paragraphs.flatMap(p => sentences(p));
  const at = idea => all.findIndex(s => sameIdea(s, idea));
  const extra = ideas.length < want ? keyIdeas(paragraphs, want - ideas.length, ideas) : [];
  let last = -1;
  const out = [...ideas, ...extra].map((t, i) => {
    const a = at(t);
    const pos = a >= 0 ? a : i < ideas.length ? last : all.length;
    if (i < ideas.length) last = pos;
    return {t, pos, i};
  });
  return out.sort((a, b) => a.pos - b.pos || a.i - b.i).map(x => x.t).slice(0, MAX_IDEAS);
}
const uuid = () => (crypto.randomUUID ?crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
const TZ = 'America/Toronto';
const timeLabel = d => new Intl.DateTimeFormat('es-MX', {timeZone: TZ, hour: 'numeric', minute: '2-digit'}).format(new Date(d));
const dayLabel = d => new Intl.DateTimeFormat('es-MX', {timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'}).format(new Date(d));
function ago(d) {
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 1) return 'ahora mismo';
  if (m < 60) return 'hace ' + m + ' min';
  if (m < 60 * 24) return 'hace ' + Math.round(m / 60) + ' h';
  return dayLabel(d);
}
function friendly(error, fallback = 'Algo falló. Inténtalo de nuevo.') {
  const msg = String(error?.message || error || '').replace(/^.*?ERROR:\s*/, '');
  if (!msg) return fallback;
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'No hay conexión con CAM Sports. Revisa el internet y vuelve a intentarlo.';
  if (/JWT|jwt|session/i.test(msg) && !/[áéíóú]/.test(msg)) return 'Tu sesión caducó. Recarga la página y vuelve a entrar.';
  return msg.length > 240 ? fallback : msg;
}

/* ---------- estado ---------- */
const state = {
  user: null, name: '', estado: null,
  teams: {nfl: [], champions: []},
  tipo: '', texto: '', author: '',
  photo: null, photoUrl: '',
  modo: 'nota', art: null, artStatus: 'idle', artError: '', useArt: true,
  pkg: null, format: 'post', thumbs: {post: [], tiktok: []}, coverUrl: '',
  networks: {twitter: true, instagram: true, tiktok: true},
  when: 'now', at: '',
  result: null, busy: false,
  // Secciones (12 dic): nota u opinión, Power Rankings y Quiniela de los admins.
  section: 'nota', rankSport: 'nfl', rankDraft: {}, quiniela: null, partido: null,
  // Estilo de escritura (13 dic): {casa, mio} desde cam_redaccion_estilo(); null si no cargó.
  estilo: null
};
// Una elección de música anterior no debe dejar las siguientes publicaciones en modo manual.
try { localStorage.removeItem('cam_redaccion_cancion'); } catch {}
try { state.author = localStorage.getItem('cam_redaccion_author') || ''; } catch {}
try { const v = localStorage.getItem('cam_redaccion_seccion'); if (['nota', 'ranking', 'quiniela', 'partido'].includes(v)) state.section = v; } catch {}
try { if (localStorage.getItem('cam_redaccion_modo') === 'literal') state.modo = 'literal'; } catch {}
// Lo que va en portada y cierre: la foto propia o el icono.
const artSource = () => state.photo || (state.useArt && state.art) || null;
// ¿Hay quién escriba? Cloudflare (gratis) o Claude (de pago).
const writer = () => Boolean(state.estado?.cloudflare || state.estado?.claude);

const view = () => $('#rdView');
function show(...nodes) {
  const v = view();
  v.replaceChildren(...nodes.filter(n => n != null && n !== false));
  window.scrollTo({top: 0, behavior: 'instant' in window ? 'instant' : 'auto'});
}
function notice(text, kind = 'info') {
  return h('p', {class: 'rd-notice rd-notice-' + kind, role: kind === 'error' ? 'alert' : 'status'}, text);
}

/* ---------- sesión ---------- */
async function boot() {
  if (!sb || !Slides || !Icons || !Partido || !Once) { show(h('section', {class: 'rd-card rd-center'}, notice('No se pudo cargar la Redacción. Recarga la página.', 'error'))); return; }
  try {
    const {data, error} = await sb.auth.getUser();
    if (error || !data?.user) return showLogin();
    state.user = data.user;
    const meta = data.user.user_metadata || {};
    state.name = meta.display_name || meta.username || (data.user.email || '').split('@')[0] || '';
    const permission = await sb.from('editors').select('user_id').eq('user_id', data.user.id).maybeSingle();
    if (permission.error) throw permission.error;
    if (!permission.data) return showDenied();
    if (!state.author) state.author = state.name;
    await Promise.all([refreshEstado(), loadTeams(), loadEstilo()]);
    $('#rdConnectionsButton').hidden = false;
    showCompose();
    renderHistory();
  } catch (e) {
    show(h('section', {class: 'rd-card rd-center'}, notice(friendly(e, 'No pude comprobar tu sesión.'), 'error'),
      h('button', {type: 'button', class: 'rd-button', onclick: boot}, 'Reintentar')));
  }
}
async function refreshEstado() {
  const {data, error} = await sb.rpc('cam_redaccion_estado');
  if (error) throw error;
  state.estado = data || {};
  return state.estado;
}
async function loadTeams() {
  const [nfl, clubs] = await Promise.all([
    sb.from('nfl_teams').select('id,name,logo').order('name'),
    sb.from('champions_clubs').select('id,name,logo').eq('season', '2026/27').eq('participating', true).order('name')
  ]);
  state.teams.nfl = nfl.data || [];
  state.teams.champions = clubs.data || [];
}
function showLogin(message) {
  const user = h('input', {id: 'rdUser', name: 'username', autocomplete: 'username', required: true, autocapitalize: 'none', spellcheck: false});
  const pass = h('input', {id: 'rdPass', name: 'password', type: 'password', autocomplete: 'current-password', required: true});
  const status = h('p', {class: 'rd-form-status', role: 'status'}, message || '');
  const form = h('form', {class: 'rd-card rd-login', onsubmit: async ev => {
    ev.preventDefault();
    const button = form.querySelector('button'); button.disabled = true; status.textContent = 'Entrando…';
    try {
      const res = await fetch(SUPABASE_URL + '/functions/v1/username-auth', {
        method: 'POST',
        headers: {'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + GATEWAY_KEY},
        body: JSON.stringify({action: 'login', username: user.value.trim(), password: pass.value})
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.session) throw Error(out.error || 'Usuario o contraseña incorrectos.');
      const saved = await sb.auth.setSession({access_token: out.session.access_token, refresh_token: out.session.refresh_token});
      if (saved.error) throw saved.error;
      pass.value = '';
      boot();
    } catch (e) { status.textContent = friendly(e, 'No se pudo entrar.'); button.disabled = false; }
  }},
    h('h1', null, 'Entra con tu cuenta de administrador'),
    h('p', {class: 'rd-muted'}, 'La misma de CAM Sports. Si ya entraste en la web desde este teléfono, no hace falta.'),
    h('label', {for: 'rdUser'}, 'Usuario'), user,
    h('label', {for: 'rdPass'}, 'Contraseña'), pass,
    h('button', {type: 'submit', class: 'rd-button rd-primary'}, 'Entrar'),
    status);
  show(form);
}
function showDenied() {
  show(h('section', {class: 'rd-card rd-center'},
    h('h1', null, 'Esta página es solo para los administradores'),
    h('p', {class: 'rd-muted'}, 'Tu cuenta no tiene permiso de administración en CAM Sports.'),
    h('a', {class: 'rd-button', href: '../'}, 'Volver a CAM Sports')));
}

/* ---------- 1. Escribir o dictar ---------- */
const PLACEHOLDER = {
  '': 'Escríbelo o díctalo como se lo contarías a otro admin.\n\nEj.: «Voy a subir los Power Rankings de la semana 14: 1. 49ers, cuatro triunfos al hilo y una defensa que ahoga…»',
  power_rankings_nfl: 'Power Rankings NFL · Semana 14\n1. 49ers: cuatro triunfos al hilo y una defensa que ahoga.\n2. Bills: ganan sin brillar…\n3. …',
  power_rankings_champions: 'Power Rankings Champions · Jornada 6\n1. PSG: …\n2. Real Madrid: …\n3. …',
  noticia: 'Título en la primera línea.\n\nDespués, lo que pasó, con tus palabras. Cada párrafo en su línea.',
  opinion: 'Título de tu opinión en la primera línea.\n\nDespués, lo que piensas y por qué.'
};
const SECTIONS = [['nota', 'Notas'], ['ranking', 'Power Rankings'], ['quiniela', 'Quiniela'], ['partido', 'Partido']];
function sectionTabs() {
  return h('nav', {class: 'rd-sections', 'aria-label': 'Secciones de la Redacción'}, SECTIONS.map(([value, label]) =>
    h('button', {type: 'button', class: 'rd-section-tab', 'aria-current': state.section === value ? 'page' : null, onclick: () => {
      if (state.section === value) return;
      state.section = value; state.pkg = null;
      try { localStorage.setItem('cam_redaccion_seccion', value); } catch {}
      showCompose();
    }}, label)));
}
function showCompose() {
  state.result = null;
  if (state.section === 'ranking') return showRankingSection();
  if (state.section === 'quiniela') return showQuinielaSection();
  if (state.section === 'partido') return showPartidoSection();
  const claude = writer();
  const text = h('textarea', {id: 'rdText', rows: 9, placeholder: PLACEHOLDER[state.tipo], 'aria-describedby': 'rdTextHelp',
    oninput: () => { state.texto = text.value; }});
  text.value = state.texto;
  const chips = h('div', {class: 'rd-chips', role: 'radiogroup', 'aria-label': 'Tipo de publicación'},
    TYPES.map(([value, label]) => h('button', {type: 'button', class: 'rd-chip', role: 'radio', 'aria-checked': String(state.tipo === value),
      onclick: ev => {
        state.tipo = value; text.placeholder = PLACEHOLDER[value];
        chips.querySelectorAll('.rd-chip').forEach(c => c.setAttribute('aria-checked', String(c === ev.currentTarget)));
        photoRow.hidden = value.startsWith('power_rankings');
      }}, label)));
  const mic = micButton(text);
  const author = h('input', {id: 'rdAuthor', value: state.author, maxlength: 80, autocomplete: 'name',
    oninput: () => { state.author = author.value; try { localStorage.setItem('cam_redaccion_author', author.value); } catch {} }});
  const photoInput = h('input', {type: 'file', accept: 'image/*', id: 'rdPhoto', class: 'rd-visually-hidden', onchange: () => pickPhoto(photoInput.files?.[0], photoRow)});
  const photoRow = h('div', {class: 'rd-photo-row'});
  photoRow.hidden = state.tipo.startsWith('power_rankings');
  paintPhotoRow(photoRow, photoInput);
  const status = h('div', {class: 'rd-form-status', role: 'status'});
  const go = h('button', {type: 'button', class: 'rd-button rd-primary rd-wide', onclick: () => prepare(status, go)}, 'Preparar publicación');
  show(sectionTabs(), h('section', {class: 'rd-card rd-compose'},
    h('h1', null, state.name ? 'Hola, ' + state.name.split(/[\s_]/)[0] + '. ¿Qué vas a publicar?' : '¿Qué vas a publicar?'),
    chips,
    h('div', {class: 'rd-input'}, text, mic),
    claude ? improveBox(() => text.value, v => { text.value = v; state.texto = v; }, 'nota') : null,
    h('p', {id: 'rdTextHelp', class: 'rd-help'}, claude
      ? 'La Redacción escribe la nota, las fotos y los textos de cada red a partir de lo que digas. No inventa datos: solo ordena lo tuyo.'
      : 'Modo guiado: para un ranking, un equipo por línea («1. Chiefs: frase»); para una nota, el título en la primera línea. Conecta Cloudflare (gratis) para dictar libremente.'),
    modeChoice(claude),
    claude ? styleRow() : null,
    photoRow, photoInput,
    h('div', {class: 'rd-field'}, h('label', {for: 'rdAuthor'}, 'Firma'), author),
    go, status,
    connectionsSummary()));
  text.focus({preventScroll: true});
}
function modeChoice(claude) {
  const pick = value => { state.modo = value; try { localStorage.setItem('cam_redaccion_modo', value); } catch {} };
  const option = (value, title, detail) => h('label', null,
    h('input', {type: 'radio', name: 'rdModo', value, checked: state.modo === value, onchange: () => pick(value)}),
    h('span', null, title, h('small', null, detail)));
  return h('fieldset', {class: 'rd-mode'},
    h('legend', null, 'El texto de la nota'),
    option('nota', 'Que la redacte como nota', claude ? 'La escribe con estilo de CAM Sports, con tu opinión y tus datos.' : 'Necesita conectar Cloudflare (gratis); mientras, sale como la escribiste.'),
    option('literal', 'Dejarla como la escribí', 'Tus palabras tal cual; solo se separan los párrafos.'));
}
function paintPhotoRow(row, input) {
  row.replaceChildren(...[
    state.photoUrl ? h('img', {src: state.photoUrl, alt: 'Foto elegida', class: 'rd-photo-thumb'}) : null,
    h('div', null,
      h('button', {type: 'button', class: 'rd-button rd-ghost', onclick: () => input.click()}, state.photoUrl ? 'Cambiar foto' : 'Añadir una foto (opcional)'),
      state.photoUrl ? h('button', {type: 'button', class: 'rd-link', onclick: () => { state.photo = null; state.photoUrl = ''; paintPhotoRow(row, input); }}, 'Quitar') : null,
      h('p', {class: 'rd-help'}, 'Para noticias y opiniones: sale de fondo en la portada.'))
  ].filter(Boolean));
}
async function pickPhoto(file, row) {
  if (!file) return;
  if (!/^image\//.test(file.type) || file.size > 25 * 1024 * 1024) { alert('Elige una foto de hasta 25 MB.'); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try { await img.decode(); } catch { alert('No pude abrir esa foto. Prueba con otra.'); return; }
  state.photo = img; state.photoUrl = url;
  paintPhotoRow(row, $('#rdPhoto'));
}
function micButton(textarea, onText = v => { state.texto = v; }, best = null) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return h('p', {class: 'rd-mic-tip'}, 'Para dictar, usa el micrófono del teclado del teléfono.');
  let rec = null, base = '';
  const button = h('button', {type: 'button', class: 'rd-mic', 'aria-pressed': 'false', 'aria-label': 'Dictar', title: 'Dictar',
    onclick: () => rec ? rec.stop() : start()},
    h('span', {class: 'rd-mic-dot', 'aria-hidden': 'true'}), h('span', {class: 'rd-mic-label'}, 'Dictar'));
  function start() {
    rec = new SR();
    rec.lang = 'es-MX'; rec.continuous = true; rec.interimResults = true; if (best) rec.maxAlternatives = 4;
    base = textarea.value ? textarea.value.replace(/\s*$/, '') + '\n' : '';
    rec.onresult = ev => {
      const done = [];
      let interim = '';
      for (let i = 0; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (!r.isFinal) { interim += r[0].transcript; continue; }
        const said = oneLine(best && r.length > 1 ? best([...r].map(a => a.transcript)) : r[0].transcript, NO_MAX);
        if (!said) continue;
        // Chrome en Android manda «Joan», «Joan García», «Joan García Koundé»: vale la última.
        if (done.length && norm(said).startsWith(norm(done.at(-1)) + ' ')) done[done.length - 1] = said; else done.push(said);
      }
      const all = done.join(' ');
      if (done.length && norm(interim).startsWith(norm(done.at(-1)) + ' ')) interim = interim.trim().slice(done.at(-1).length);
      textarea.value = base + (all + ' ' + interim).replace(/\s+/g, ' ').trim();
      onText(textarea.value);
    };
    rec.onerror = ev => { if (ev.error === 'not-allowed') alert('Permite el micrófono para dictar, o usa el del teclado.'); else if (ev.error === 'service-not-allowed') alert('Aquí no se puede dictar con este botón. Usa el micrófono del teclado: funciona igual.'); };
    rec.onend = () => { rec = null; button.setAttribute('aria-pressed', 'false'); button.querySelector('.rd-mic-label').textContent = 'Dictar'; };
    try { rec.start(); } catch { rec = null; return; }
    button.setAttribute('aria-pressed', 'true'); button.querySelector('.rd-mic-label').textContent = 'Escuchando… toca para parar';
  }
  return button;
}
function connectionsSummary() {
  const e = state.estado || {};
  const redes = e.redes || {};
  const items = [
    ['Escritura', e.claude ? 'Claude' : e.cloudflare ? 'conectada (gratis)' : 'sin conectar (modo guiado)', writer()],
    ['Ilustraciones', e.imagenes ? 'conectadas (gratis)' : 'sin conectar', e.imagenes],
    ['Redes', redes.activas && redes.clave_buffer ? 'conectadas' : 'sin conectar: solo se publica en la web', redes.activas && redes.clave_buffer]
  ];
  return h('div', {class: 'rd-connections-summary'},
    items.map(([name, label, ok]) => h('span', {class: 'rd-pill ' + (ok ? 'rd-ok' : 'rd-off')}, name + ': ' + label)),
    h('button', {type: 'button', class: 'rd-link', onclick: openConnections}, 'Conexiones'));
}

/* ---------- Estilo de escritura (13 dic) ----------
 * Pedido de Eduard: «¿podemos darle un prompt para que siga cierto tipo de escritura?».
 * Dos textos opcionales: el de CAM Sports (cualquiera de los tres lo cambia; queda quién)
 * y el de cada admin (solo cuando prepara él; si chocan, manda el suyo). Instrucciones o
 * una nota de ejemplo; lo que va entre comillas se puede usar tal cual. */
async function loadEstilo() {
  try {
    const {data, error} = await sb.rpc('cam_redaccion_estilo');
    if (error) throw error;
    state.estilo = data && typeof data === 'object' && !Array.isArray(data) ? data : {casa: null, mio: null};
  } catch { state.estilo = null; }
  return state.estilo;
}
function styleSummary() {
  const e = state.estilo || {};
  const casa = Boolean(e.casa?.texto), mio = Boolean(e.mio?.texto);
  return casa && mio ? 'el de CAM Sports y el tuyo' : casa ? 'el de CAM Sports' : mio ? 'el tuyo' : 'sin estilo guardado';
}
function styleRow() {
  const has = Boolean(state.estilo?.casa?.texto || state.estilo?.mio?.texto);
  return h('div', {class: 'rd-style-row', id: 'rdStyleRow'},
    h('span', {class: 'rd-style-label'}, 'Estilo de escritura: ', h('strong', null, styleSummary())),
    h('button', {type: 'button', class: 'rd-link', onclick: openStyle}, has ? 'Cambiar' : 'Añadir'));
}
async function openStyle() {
  if (!state.estilo && !(await loadEstilo())) {
    openDialog('Estilo de escritura', h('div', null, notice('No pude cargar el estilo guardado. Revisa la conexión e inténtalo otra vez.', 'error')));
    return;
  }
  const e = state.estilo;
  const area = (id, value, placeholder) => {
    const t = h('textarea', {id, rows: 6, maxlength: 2000, placeholder, spellcheck: true});
    t.value = value || '';
    return t;
  };
  const counter = t => {
    const c = h('small', {class: 'rd-style-count', 'aria-live': 'polite'});
    const paint = () => { c.textContent = t.value.length.toLocaleString('es-MX') + ' / 2.000'; };
    t.addEventListener('input', paint); paint();
    return c;
  };
  const casa = area('rdStyleCasa', e.casa?.texto,
    'Ej.: Frases cortas y claras. Tuteamos al lector. Empezamos con lo más fuerte y cerramos con una pregunta. Nada de «sin duda» ni «cabe destacar». En redes terminamos con «Nos leemos en CAM Sports».');
  const mio = area('rdStyleMio', e.mio?.texto,
    'Ej.: Escribo como hablo, directo y con humor, sin palabras rebuscadas. O pega aquí una nota tuya para que imite cómo escribes.');
  const who = e.casa ? (e.casa.por === 'ti' ? 'Lo cambiaste tú ' : 'Lo cambió ' + e.casa.por + ' ') + ago(e.casa.cuando).replace(/ /g, '\u00a0') + '.' : '';
  const status = h('p', {class: 'rd-form-status', role: 'status'});
  const save = h('button', {type: 'button', class: 'rd-button rd-primary', onclick: async () => {
    save.disabled = true; status.textContent = 'Guardando…';
    try {
      let changed = false;
      for (const [alcance, t, before] of [['casa', casa, e.casa?.texto], ['mio', mio, e.mio?.texto]]) {
        const value = clean(t.value, 2000);
        if (value === clean(before, 2000)) continue;
        const {data, error} = await sb.rpc('cam_redaccion_estilo_guardar', {p_alcance: alcance, p_texto: value});
        if (error) throw error;
        state.estilo = data || state.estilo;
        changed = true;
      }
      status.textContent = changed ? 'Guardado ✓ La próxima publicación ya lo sigue.' : 'No había cambios.';
      $('#rdStyleRow')?.replaceWith(styleRow());
      setTimeout(closeDialog, changed ? 1100 : 500);
    } catch (err) {
      status.textContent = friendly(err, 'No se pudo guardar el estilo. Inténtalo otra vez.');
      $('#rdStyleRow')?.replaceWith(styleRow());
    } finally { save.disabled = false; }
  }}, 'Guardar');
  openDialog('Estilo de escritura', h('div', {class: 'rd-style'},
    h('p', {class: 'rd-help'}, 'La Redacción lo sigue al escribir la nota y los textos de redes, y en «Mejorar texto». Cambia cómo se escribe, no lo que se dice: nunca inventa datos ni alarga lo que dictas.'),
    h('section', {class: 'rd-connection'},
      h('label', {for: 'rdStyleCasa'}, 'Estilo de CAM Sports'),
      h('p', {class: 'rd-help'}, 'Para los tres admins. ' + who),
      casa, counter(casa)),
    h('section', {class: 'rd-connection'},
      h('label', {for: 'rdStyleMio'}, 'Tu estilo'),
      h('p', {class: 'rd-help'}, 'Solo cuando preparas tú. Si choca con el de CAM Sports, manda el tuyo.'),
      mio, counter(mio)),
    h('p', {class: 'rd-help'}, 'Escribe cómo quieres que escriba («frases cortas», «tutea al lector», «termina con una pregunta») o pega una nota tuya como ejemplo. Si pides cerrar con una frase entre comillas, sale siempre (en Instagram y TikTok si no dices dónde). Para quitar un estilo, déjalo vacío y guarda.'),
    h('div', {class: 'rd-style-actions'}, save, h('button', {type: 'button', class: 'rd-button rd-ghost', onclick: closeDialog}, 'Cancelar')),
    status));
}

/* 15 dic (Eduard): todo sale solo en las redes, sin canción; la música se pone después en
 * Instagram o TikTok. Ya no hay aviso de Buffer al teléfono (fallaba sin su app). */
const NO_SONG = 'Instagram y TikTok salen solos, sin canción: la música se la pones después en la app.';

/* ---------- Mejorar texto (12 dic) ----------
 * Botón bajo un texto: la IA lo pule sin cambiar lo que dice y enseña cómo quedó,
 * al lado del original, para usarlo o quedarse con el propio. */
function improveBox(get, set, para) {
  const box = h('div', {class: 'rd-improve'});
  let original = '';
  const idle = () => box.replaceChildren(h('button', {type: 'button', class: 'rd-button rd-ghost rd-improve-go', onclick: run}, '✨ Mejorar texto'));
  async function run() {
    const texto = get();
    if (oneLine(texto).length < 4) { box.replaceChildren(notice('Escribe algo primero.', 'warn')); setTimeout(idle, 1800); return; }
    original = texto;
    box.replaceChildren(h('p', {class: 'rd-improve-wait'}, h('span', {class: 'rd-spinner', 'aria-hidden': 'true'}), ' Mejorando el texto…'));
    try {
      const out = await callFunction({accion: 'mejorar', texto, para}, 120000);
      const better = clean(out.texto, NO_MAX);
      box.replaceChildren(
        h('p', {class: 'rd-improve-title'}, 'Así quedó:'),
        h('div', {class: 'rd-improve-text', tabindex: '0'}, better),
        h('div', {class: 'rd-actions rd-actions-wrap'},
          h('button', {type: 'button', class: 'rd-button rd-primary', onclick: () => { set(better); done(); }}, 'Usar este'),
          h('button', {type: 'button', class: 'rd-button', onclick: run}, 'Otra versión'),
          h('button', {type: 'button', class: 'rd-link', onclick: idle}, 'Dejar el mío')));
    } catch (e) {
      box.replaceChildren(notice(friendly(e, 'No se pudo mejorar el texto.'), 'error'),
        h('button', {type: 'button', class: 'rd-link', onclick: idle}, 'Cerrar'));
    }
  }
  function done() {
    box.replaceChildren(h('p', {class: 'rd-improve-done'}, 'Texto mejorado. ',
      h('button', {type: 'button', class: 'rd-link', onclick: () => { set(original); idle(); }}, 'Deshacer'), ' · ',
      h('button', {type: 'button', class: 'rd-link', onclick: run}, 'Mejorar otra vez')));
  }
  idle();
  return box;
}

/* ---------- Sección Power Rankings (12 dic) ----------
 * Los diez equipos se eligen tocando (empieza con el ranking vigente), con una
 * explicación por equipo; luego, la misma vista previa y publicación.
 * 17 dic: también se pega o dicta el ranking entero y se llenan solos los diez con
 * su explicación (el 1, el 2 y el 3 la llevan en su foto del carrusel). */
function nextEdition(current, sport) {
  const m = String(current || '').match(/(\d+)/);
  return m ? (sport === 'champions' ? 'Jornada ' : 'Semana ') + (Number(m[1]) + 1) : '';
}
function rankDraft(sport) {
  if (!state.rankDraft[sport]) {
    const current = sport === 'champions' ? state.estado?.champions : state.estado?.nfl;
    state.rankDraft[sport] = {
      edition: nextEdition(current?.edition, sport), text: '',
      teams: Array.from({length: 10}, (_, i) => ({id: String((current?.team_ids || [])[i] || ''), frase: '', texto: ''}))
    };
  }
  return state.rankDraft[sport];
}
// La primera frase de una explicación: la que se guarda como frase del equipo.
const firstSentence = text => oneLine(sentences(clean(text, NO_MAX))[0] || text, NO_MAX);
// Del texto pegado o dictado a los diez: primero el lector propio («10. Steelers: …»,
// «número uno, los 49ers…»); si no salen los diez y la escritura gratis está
// conectada, el modelo en modo literal (con las palabras del admin).
async function rankingFromText(text, sport) {
  const tipo = sport === 'champions' ? 'power_rankings_champions' : 'power_rankings_nfl';
  const mine = guided(text, tipo);
  let teams = mine.teams, edition = mine.edition, note = '';
  const count = list => (list || []).filter(t => t && t.id).length;
  if (count(teams) < 10 && writer()) {
    try {
      const raw = (await callFunction({accion: 'preparar', texto: text, tipo, autor: state.author, modo: 'literal'}, 120000)).paquete;
      if (raw?.kind === 'power_rankings' && Array.isArray(raw.teams)) {
        const kept = keepWords(raw, text);
        if (count(kept.teams) > count(teams)) { teams = kept.teams; edition = edition || oneLine(raw.edition, 60); }
      }
    } catch (e) {
      if (e.status === 401 || e.status === 403) throw e;
      note = 'La lectura automática no respondió; llené lo que entendí.';
    }
  }
  return {teams, edition, intro: mine.intro, note};
}
function showRankingSection() {
  const sport = state.rankSport === 'champions' ? 'champions' : 'nfl';
  const draft = rankDraft(sport);
  const label = sport === 'champions' ? 'Champions' : 'NFL';
  const sports = h('div', {class: 'rd-chips', role: 'radiogroup', 'aria-label': 'Deporte del ranking'},
    [['nfl', 'NFL'], ['champions', 'Fútbol · Champions']].map(([value, text]) => h('button', {type: 'button', class: 'rd-chip', role: 'radio',
      'aria-checked': String(sport === value), onclick: () => { state.rankSport = value; showRankingSection(); }}, text)));
  const edition = h('input', {id: 'rdRankEdition', value: draft.edition, maxlength: 60, placeholder: sport === 'champions' ? 'Jornada 6' : 'Semana 15',
    oninput: () => { draft.edition = edition.value; }});
  const rows = draft.teams.map((t, i) => {
    const select = h('select', {'aria-label': 'Equipo del puesto ' + (i + 1), onchange: () => { draft.teams[i].id = select.value; }}, teamOptions(sport, t.id));
    const why = h('textarea', {rows: i < 3 ? 3 : 2, class: 'rd-rank-why', 'aria-label': 'Explicación del puesto ' + (i + 1),
      placeholder: i < 3 ? 'Explicación (sale en su foto y en la nota)' : 'Explicación (sale en la nota)',
      oninput: () => { draft.teams[i].texto = why.value; draft.teams[i].frase = ''; }});
    why.value = t.texto || t.frase || '';
    return h('li', {class: 'rd-rank-row'}, h('span', {class: 'rd-rank-n', 'aria-hidden': 'true'}, String(i + 1)), h('div', null, select, why));
  });
  // Pegar o dictar el ranking entero.
  const fillStatus = h('div', {class: 'rd-form-status', role: 'status'});
  const area = h('textarea', {id: 'rdRankText', rows: 5, 'aria-label': 'Texto del ranking',
    placeholder: sport === 'champions'
      ? '1. PSG: …\n2. Barcelona: …\n3. Real Madrid: …'
      : '10. Steelers: …\n9. Vikings: …\n…\n1. 49ers: …'});
  area.value = draft.text || '';
  area.addEventListener('input', () => { draft.text = area.value; });
  const fill = h('button', {type: 'button', class: 'rd-button rd-primary', onclick: async () => {
    const text = area.value.trim();
    if (text.length < 8) { fillStatus.replaceChildren(notice('Pega o dicta el ranking: los diez equipos con su explicación.', 'error')); area.focus(); return; }
    fill.disabled = true;
    fillStatus.replaceChildren(notice('Leyendo el ranking…'));
    try {
      const out = await rankingFromText(text, sport);
      const missing = [];
      out.teams.forEach((t, i) => {
        if (t && t.id) draft.teams[i] = {id: String(t.id), frase: oneLine(t.frase, NO_MAX), texto: clean(t.texto || t.frase || '', NO_MAX)};
        else missing.push(i + 1);
      });
      if (out.edition) draft.edition = out.edition;
      // Lo que va antes del 1 (o del 10) es la entrada de la nota; se puede cambiar en la vista previa.
      draft.intro = out.intro || '';
      draft.text = text;
      draft.filled = missing.length
        ? (out.note ? out.note + ' ' : '') + 'No encontré los puestos ' + missing.join(', ') + ': elígelos abajo.'
        : 'Listo: los diez llenos con su explicación. Revísalos abajo.';
      draft.filledOk = !missing.length;
      showRankingSection();
    } catch (e) {
      fill.disabled = false;
      fillStatus.replaceChildren(notice(friendly(e, 'No pude leer el ranking.'), 'error'));
    }
  }}, 'Llenar los 10');
  if (draft.filled) fillStatus.replaceChildren(notice(draft.filled, draft.filledOk ? 'info' : 'warn'));
  const paste = h('details', {class: 'rd-q-details', open: Boolean(draft.text || draft.pasteOpen), ontoggle: () => { draft.pasteOpen = paste.open; }},
    h('summary', null, 'Pegar o dictar el ranking'),
    h('div', {class: 'rd-input'}, area, micButton(area, v => { draft.text = v; })),
    h('p', {class: 'rd-help'}, 'Pega el texto tal cual: cada equipo con su número y su explicación, en el mismo renglón o debajo, en el orden que quieras (del 10 al 1 también). El título, la entrada y «Fuera del top 10» no se mezclan con los equipos, y los movimientos («(+1)», «Sube dos puestos») se quitan: se calculan solos.'),
    h('div', {class: 'rd-actions'}, fill), fillStatus);
  const status = h('div', {class: 'rd-form-status', role: 'status'});
  const go = h('button', {type: 'button', class: 'rd-button rd-primary rd-wide', onclick: async () => {
    const ids = draft.teams.map(t => t.id);
    if (ids.some(id => !id)) { status.replaceChildren(notice('Elige los diez equipos.', 'error')); return; }
    if (new Set(ids).size !== 10) { status.replaceChildren(notice('Hay un equipo repetido.', 'error')); return; }
    if (!oneLine(draft.edition)) { status.replaceChildren(notice('Escribe la semana o jornada.', 'error')); edition.focus(); return; }
    state.texto = '';
    const pkg = normalize({kind: 'power_rankings', sport, edition: draft.edition, intro: draft.intro || '',
      title: 'Power Rankings ' + label + ' · ' + oneLine(draft.edition, 60),
      teams: draft.teams.map(t => ({id: t.id, frase: firstSentence(t.texto || t.frase), texto: clean(t.texto || t.frase || '', NO_MAX)}))});
    if (pkg.missing.length) { status.replaceChildren(notice(pkg.missing.join(' '), 'error')); return; }
    state.pkg = pkg;
    await showPreview();
  }}, 'Preparar publicación');
  show(sectionTabs(), h('section', {class: 'rd-card rd-compose'},
    h('h1', null, 'Power Rankings'),
    sports,
    paste,
    field('Semana o jornada', edition),
    h('p', {class: 'rd-help'}, 'Empieza con el ranking vigente: cambia los equipos que se movieron. Las flechas se calculan solas. En el carrusel: del 10 al 4 en una foto y el 3, el 2 y el 1 con su explicación.'),
    h('ol', {class: 'rd-rank-list'}, rows),
    go, status));
}

/* ---------- Sección Partido: las notas de los jugadores (21 dic) ----------
 * La plantilla de «Barça 3-0 Real Sociedad» (Eduard: «Agrégalo»): el partido, las notas
 * en la cancha (cam-redaccion-once.js lee el once y el dictado) y sale el carrusel con
 * el resultado, cada línea, los tres mejores, el entrenador y la pizarra. El lector y
 * los dibujos están en cam-redaccion-partido.js. */
const PARTIDO_HINT = 'Joan García: 8.75\nEmpezó irregular, pero volvió a ser ese portero…\n\nKoundé: 9.15\n…\n\nSuplentes\nPedri: 8\n…\n\nFlick: 10 MVP\n…';
// El entrenador, los tres mejores y la nota más baja tienen más sitio en su foto.
const PHOTO_MAX = (pkg, p) => p.role === 'dt' ? 170 : Partido.bestOf(pkg).includes(p) || Partido.lowOf(pkg) === p ? 140 : 92;
/* El borrador. Desde el 21 dic (tarde) manda la cancha: «que sea muy sencillo, que ponga
 * por posición los números y que se pueda dictar también, sobre todo las alineaciones».
 * Se elige el equipo y su último partido entra solo (once, cambios, goles y resultado de
 * ESPN); el admin pone el número en cada camiseta. Dictar, escribir el once a mano y pegar
 * las notas llenan la misma cancha. Se guarda en el teléfono hasta publicar. */
const PARTIDO_PREFS = 'cam_redaccion_partido', PARTIDO_DRAFT = 'cam_redaccion_partido_borrador';
const readLocal = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const writeLocal = (key, value) => { try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const partidoPrefs = () => ({clubs: [], dts: {83: 'Flick'}, ...(readLocal(PARTIDO_PREFS) || {})});
const partidoWork = d => d.players.some(p => p.grade || oneLine(p.texto));
function partidoDraft() {
  if (!state.partido) {
    const prefs = partidoPrefs(), saved = readLocal(PARTIDO_DRAFT);
    state.partido = {match: {home: '', away: '', hg: '', ag: '', ours: 'home', comp: '', goals: ''}, headline: '', club: null, games: null, game: null, sides: null, squad: [], players: [], intro: '',
      formation: Partido.formations.includes(prefs.sistema) ? prefs.sistema : '4-3-3', text: '', read: '', sel: null, run: 0};
    if (saved?.v === 1 && Date.now() - saved.at < 36 * 3600000 && Array.isArray(saved.players)) Object.assign(state.partido, saved.d, {players: saved.players, restored: true});
  }
  return state.partido;
}
let partidoTimer = 0;
function keepPartido() {
  clearTimeout(partidoTimer);
  partidoTimer = setTimeout(() => {
    const d = state.partido; if (!d) return;
    const {match, headline, club, game, sides, squad, intro, formation, text, read} = d;
    writeLocal(PARTIDO_DRAFT, partidoWork(d) || oneLine(text) ? {v: 1, at: Date.now(), players: d.players.map(({name, role, slot, grade, texto, mvp, frase, auto, doubt}) => ({name, role, slot, grade, texto, mvp, frase, auto, doubt, code: ''})), d: {match, headline, club, game, sides, squad, intro, formation, text, read}} : null);
  }, 400);
}
const spotLabel = (formation, p) => p.role === 'dt' ? 'Entrenador' : p.role === 'suplente' ? 'Suplente' : Partido.slotsOf(formation).find(s => s.code === p.slot)?.label || 'Titular';
// Cambia a alguien de puesto; el que estaba ahí ocupa el suyo.
function moveSpot(players, p, value) {
  if (value === 'dt') { const old = players.find(x => x.role === 'dt'); if (old && old !== p) old.role = 'suplente'; p.role = 'dt'; p.slot = ''; return; }
  if (value === 'suplente') { p.role = 'suplente'; p.slot = ''; return; }
  const other = players.find(x => x !== p && x.role === 'titular' && x.slot === value);
  if (other) { if (p.role === 'titular') other.slot = p.slot; else { other.role = p.role === 'dt' ? 'suplente' : p.role; other.slot = ''; } }
  p.role = 'titular'; p.slot = value;
}
const spotOptions = (formation, p) => [...Partido.slotsOf(formation).map(s => h('option', {value: s.code, selected: p.role === 'titular' && p.slot === s.code}, s.label)),
  h('option', {value: 'suplente', selected: p.role === 'suplente'}, 'Suplente'), h('option', {value: 'dt', selected: p.role === 'dt'}, 'Entrenador')];
const TEE = '<svg viewBox="-3 0 126 103" aria-hidden="true"><path d="M41 5L13 16L0 43L19 53L25 46V99H95V46L101 53L120 43L107 16L79 5C74 18 46 18 41 5Z"/></svg>';
const PITCH = '<svg class="rd-pitch-lines" viewBox="0 0 330 600" preserveAspectRatio="none" aria-hidden="true"><path d="M3 3H327V597H3ZM3 279H327M90 3V93H240V3M90 597V510H240V597"/><circle cx="165" cy="279" r="44"/></svg>';
const gameDay = iso => new Intl.DateTimeFormat('es-MX', {timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short'}).format(new Date(iso));

function showPartidoSection() {
  const d = partidoDraft(), m = d.match, prefs = partidoPrefs();
  const says = h('div', {class: 'rd-form-status', role: 'status'}), status = h('div', {class: 'rd-form-status', role: 'status'});
  const tell = (text, kind) => says.replaceChildren(...(text ? [notice(text, kind)] : []));

  /* --- 1. el partido --- */
  const teams = h('div', {class: 'rd-chips', role: 'radiogroup', 'aria-label': 'Equipo'}), finder = h('div', {class: 'rd-finder', hidden: true}), games = h('div', {class: 'rd-games'}), byHand = h('details', {class: 'rd-more'});
  const search = h('input', {id: 'rdClubSearch', type: 'search', placeholder: 'Escribe el equipo', 'aria-label': 'Buscar equipo', autocomplete: 'off'}), found = h('div', {class: 'rd-chips'});
  const chipFor = c => h('button', {type: 'button', class: 'rd-chip', role: 'radio', 'aria-checked': String(d.club?.id === c.id), onclick: () => pickClub(c)}, c.name);
  search.addEventListener('input', () => { const list = Once.clubs(search.value); found.replaceChildren(...(list.length ? list.map(chipFor) : search.value.trim() ? [h('p', {class: 'rd-help'}, 'No lo tengo. Escribe el partido a mano, aquí abajo.')] : [])); });
  finder.append(search, found);
  const paintTeams = () => {
    const ids = [...new Set([...partidoPrefs().clubs, '83', '86', '218', '360'])].slice(0, 3);
    if (d.club && !ids.includes(d.club.id)) ids.splice(2, 1, d.club.id);
    teams.replaceChildren(...ids.map(Once.club).filter(Boolean).map(chipFor), h('button', {type: 'button', class: 'rd-chip', 'aria-expanded': String(!finder.hidden), onclick: () => { finder.hidden = !finder.hidden; paintTeams(); if (!finder.hidden) search.focus(); }}, 'Otro'));
  };
  const paintGames = () => {
    if (d.loading) { games.replaceChildren(h('p', {class: 'rd-improve-wait'}, h('span', {class: 'rd-spinner', 'aria-hidden': 'true'}), ' Buscando el partido…')); return; }
    games.replaceChildren(...(d.games || []).slice(0, d.allGames ? 5 : 1).map(g => h('button', {type: 'button', class: 'rd-game', 'aria-pressed': String(d.game?.id === g.id), onclick: () => pickGame(g, true)},
      h('strong', null, g.home + ' ' + (g.hg !== '' ? g.hg + '-' + g.ag : 'vs') + ' ' + g.away), h('small', null, [g.comp, gameDay(g.date)].filter(Boolean).join(' · ')))),
    ...((d.games || []).length > 1 && !d.allGames ? [h('button', {type: 'button', class: 'rd-link', onclick: () => { d.allGames = true; paintGames(); }}, 'Otro partido')] : []));
  };
  async function pickClub(c) {
    if (d.club?.id !== c.id && partidoWork(d) && !confirm('Se borran las notas que llevas. ¿Cambiar de equipo?')) return;
    const run = ++d.run;
    Object.assign(d, {club: c, games: null, game: null, sides: null, squad: [], players: [], loading: true, allGames: false}); finder.hidden = true; search.value = ''; found.replaceChildren(); tell();
    const p = partidoPrefs(); writeLocal(PARTIDO_PREFS, {...p, clubs: [c.id, ...p.clubs.filter(x => x !== c.id)].slice(0, 4)});
    paintTeams(); paintGames(); paintAll();
    Once.squad(c).then(list => { if (run === d.run) { d.squad = Once.mergeSquad(d.squad, list); names(); keepPartido(); } }).catch(() => {});
    try {
      const list = await Once.matches(c.id); if (run !== d.run) return;
      d.games = list; d.loading = false;
      if (list.length) await pickGame(list[0]); else { paintGames(); tell('No encontré partidos de ' + c.name + '. Escribe el partido a mano y dicta la alineación.'); byHand.open = true; }
    } catch { if (run !== d.run) return; d.loading = false; paintGames(); tell('No pude buscar el partido. Escríbelo a mano y dicta la alineación.', 'error'); byHand.open = true; }
  }
  async function pickGame(g, asked) {
    if (asked && d.game?.id !== g.id && partidoWork(d) && !confirm('Se borran las notas que llevas. ¿Cambiar de partido?')) return;
    const run = d.run;
    Object.assign(d, {game: g, sides: null, players: [], loading: true}); Object.assign(m, {home: g.home, away: g.away, hg: g.hg, ag: g.ag, ours: g.ours, comp: g.comp, goals: ''});
    paintGames(); fillMatch(); paintAll(); tell();
    let info = null;
    try { info = await Once.lineup(g); } catch {}
    if (run !== d.run || d.game?.id !== g.id) return;
    d.loading = false;
    if (info) { d.sides = info.sides; if (info.goals) m.goals = info.goals; if (info.hg !== '') { m.hg = info.hg; m.ag = info.ag; } }
    takeSide(); paintGames(); fillMatch(); paintAll(); keepPartido();
    if (!d.players.some(p => p.role === 'titular')) tell('Este partido todavía no tiene alineación. Díctala o escribe los nombres en la cancha.');
  }
  function takeSide() {
    const id = d.club && d.game?.ours === m.ours ? d.club.id : '', boss = partidoPrefs().dts[id];
    d.players = boss ? [Once.person(boss, 'dt')] : []; d.sel = null;
    Once.useSide(d, d.sides?.[m.ours]);
  }
  const fields = {};
  const input = (key, attrs) => { const n = h('input', {value: m[key], ...attrs}); fields[key] = n; n.addEventListener('input', () => { m[key] = n.value; if (key === 'home' || key === 'away') paintOurs(); keepPartido(); }); return n; };
  const goals = (key, label) => input(key, {id: 'rdMatch-' + key, class: 'rd-match-goals', inputmode: 'numeric', maxlength: 2, 'aria-label': label, placeholder: '0'});
  const ours = h('div', {class: 'rd-chips', role: 'radiogroup', 'aria-label': '¿De quién son las notas?'});
  const paintOurs = () => ours.replaceChildren(...[['home', m.home || 'Local'], ['away', m.away || 'Visitante']].map(([v, label]) =>
    h('button', {type: 'button', class: 'rd-chip', role: 'radio', 'aria-checked': String(m.ours === v), onclick: () => {
      if (m.ours === v || d.sides?.[v]?.starters.length && partidoWork(d) && !confirm('Se borran las notas que llevas. ¿Cambiar de equipo?')) return;
      m.ours = v; if (d.sides?.[v]?.starters.length) { d.squad = []; takeSide(); paintAll(); } paintOurs(); keepPartido();
    }}, label)));
  const fillMatch = () => { for (const [k, n] of Object.entries(fields)) if (document.activeElement !== n) n.value = m[k]; paintOurs(); };

  /* --- 2. la cancha --- */
  const pitch = h('div', {class: 'rd-pitch'}), bench = h('div', {class: 'rd-bench'}), note = h('div', {class: 'rd-note', id: 'rdNote'}), tally = h('p', {class: 'rd-help rd-tally', role: 'status'}), people = h('datalist', {id: 'rdPeople'});
  const names = () => people.replaceChildren(...d.squad.map(p => h('option', {value: p.name})));
  const system = h('select', {'aria-label': 'Sistema', class: 'rd-system', onchange: () => { d.formation = system.value; Partido.place(d.players, d.formation); paintAll(); keepPartido(); }});
  const paintTally = () => {
    const once = Partido.starters(state.partido), done = once.filter(p => p.grade).length, missing = 11 - once.length;
    tally.textContent = !once.length ? 'Elige el partido, dicta la alineación o toca una camiseta para escribir el nombre.' : missing ? 'Faltan ' + missing + ' en la cancha.' : done === 11 ? 'Los 11 tienen nota.' : done ? done + ' de 11 con nota.' : 'Toca una camiseta y pon el número. «875» se escribe solo 8.75.';
  };
  const shirt = p => {
    const box = h('div', {class: 'rd-spot'}), tee = h('label', {class: 'rd-tee'}); tee.innerHTML = TEE;
    const who = p.name || spotLabel(d.formation, p);
    const grade = h('input', {class: 'rd-tee-grade', value: p.grade, inputmode: 'decimal', enterkeyhint: 'next', autocomplete: 'off', maxlength: 5, placeholder: '·', 'aria-label': 'Nota de ' + who});
    const look = () => { const n = Partido.gradeOf(p.grade); box.classList.toggle('rd-has', n != null && n >= 6); box.classList.toggle('rd-low', n != null && n < 6); box.classList.toggle('rd-on', d.sel === p); };
    const set = v => { p.grade = v; look(); paintTally(); keepPartido(); };
    grade.addEventListener('focus', () => { select(p); grade.select(); });
    grade.addEventListener('input', () => {
      const v = grade.value.trim(), full = Once.typed(v); set(full);
      if (/^(\d{3}|\d[.,]\d\d|10)$/.test(v) && full) { grade.value = full; next(grade); }
    });
    grade.addEventListener('blur', () => { grade.value = p.grade; });
    grade.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); next(grade); } });
    tee.append(grade);
    box.append(tee, h('button', {type: 'button', class: 'rd-spot-name', 'aria-label': who + ': escribir su texto', onclick: () => { select(p); openNote(); }}, p.name ? Partido.shortName(p.name) + (p.doubt ? ' ?' : '') : 'Nombre'));
    box.look = look; look();
    return box;
  };
  const next = from => { const all = [...document.querySelectorAll('.rd-tee-grade')], to = all[all.indexOf(from) + 1]; if (to) to.focus(); else from.blur(); };
  const paintLooks = () => [...pitch.children, ...bench.children].forEach(n => n.look?.());
  function select(p) { if (d.sel === p) return; d.sel = p; if (p.doubt) { p.doubt = false; keepPartido(); } paintLooks(); paintNote(); }
  function openNote(edit) { if (edit) note.querySelector('details').open = true; note.scrollIntoView({block: 'center', behavior: 'smooth'}); (edit ? note.querySelector('.rd-player-name') : note.querySelector('textarea'))?.focus({preventScroll: true}); }
  const add = p => { d.players.push(p); d.sel = null; paintPitch(); select(p); openNote(true); };
  function paintPitch() {
    const slots = Partido.slotsOf(d.formation); pitch.innerHTML = PITCH;
    for (const s of slots) {
      const p = d.players.find(x => x.role === 'titular' && x.slot === s.code);
      const n = p ? shirt(p) : h('button', {type: 'button', class: 'rd-spot rd-empty', 'aria-label': s.label + ': escribir el nombre', onclick: () => add(Once.person('', 'titular', s.code))}, h('span', {class: 'rd-tee'}), h('span', {class: 'rd-spot-name'}, s.label));
      if (!p) n.querySelector('.rd-tee').innerHTML = TEE + '<b>+</b>';
      n.style.left = s.x * 100 + '%'; n.style.top = s.y * 100 + '%'; pitch.append(n);
    }
    const subs = d.players.filter(p => p.role === 'suplente'), boss = d.players.find(p => p.role === 'dt');
    const more = h('select', {class: 'rd-add', 'aria-label': 'Añadir suplente', onchange: () => { const v = more.value; if (v) add(Once.person(v === '+' ? '' : v, 'suplente')); }},
      h('option', {value: ''}, '+ Suplente'), d.squad.filter(q => !d.players.some(p => p.name === q.name)).map(q => h('option', {value: q.name}, q.name)), h('option', {value: '+'}, 'Escribir otro…'));
    bench.replaceChildren(...subs.map(shirt), ...(boss ? [shirt(boss)] : []), h('div', {class: 'rd-bench-more'}, more, boss ? null : h('button', {type: 'button', class: 'rd-button rd-ghost', onclick: () => add(Once.person('', 'dt'))}, '+ Entrenador')));
    system.replaceChildren(...Partido.formations.map(f => h('option', {value: f, selected: f === d.formation}, f)));
    paintTally();
  }
  // El jugador elegido: su texto (escrito o dictado), MVP, y nombre y puesto por si hay que cambiarlos.
  function paintNote() {
    const p = d.sel, all = Once.order(d);
    if (!p || !d.players.includes(p)) { note.replaceChildren(); note.hidden = true; return; }
    note.hidden = false;
    const go = k => { const q = all[(all.indexOf(p) + k + all.length) % all.length]; select(q); note.querySelector('textarea')?.focus({preventScroll: true}); };
    const text = h('textarea', {rows: 4, 'aria-label': 'Texto de ' + (p.name || 'el jugador'), placeholder: '¿Qué te pareció? Escríbelo o díctalo (opcional)'}); text.value = p.texto || '';
    const setText = v => { p.texto = v; if (p.auto !== false) { p.auto = true; p.frase = null; } keepPartido(); };
    text.addEventListener('input', () => setText(text.value));
    const name = h('input', {class: 'rd-player-name', value: p.name, list: 'rdPeople', maxlength: 40, placeholder: 'Nombre', 'aria-label': 'Nombre del jugador', autocomplete: 'off'});
    name.addEventListener('input', () => { p.name = oneLine(name.value, 40); title.textContent = p.name || spotLabel(d.formation, p); keepPartido(); });
    name.addEventListener('change', () => { if (p.role === 'dt' && p.name && d.club) { const q = partidoPrefs(); writeLocal(PARTIDO_PREFS, {...q, dts: {...q.dts, [d.club.id]: p.name}}); } paintPitch(); paintLooks(); });
    const spot = h('select', {'aria-label': 'Puesto', onchange: () => { moveSpot(d.players, p, spot.value); paintPitch(); paintLooks(); paintNote(); keepPartido(); }}, spotOptions(d.formation, p));
    const title = h('strong', null, p.name || spotLabel(d.formation, p));
    const star = h('button', {type: 'button', class: 'rd-chip', 'aria-pressed': String(Boolean(p.mvp)), 'aria-checked': String(Boolean(p.mvp)), onclick: () => { const on = !p.mvp; d.players.forEach(q => { q.mvp = on && q === p; }); star.setAttribute('aria-checked', String(on)); star.setAttribute('aria-pressed', String(on)); keepPartido(); }}, 'MVP');
    note.replaceChildren(
      h('div', {class: 'rd-note-head'}, h('button', {type: 'button', class: 'rd-icon-button', 'aria-label': 'Jugador anterior', onclick: () => go(-1)}, '‹'), h('div', null, title, h('small', null, spotLabel(d.formation, p))), h('button', {type: 'button', class: 'rd-icon-button', 'aria-label': 'Jugador siguiente', onclick: () => go(1)}, '›')),
      h('div', {class: 'rd-input'}, text, micButton(text, setText)),
      h('div', {class: 'rd-note-row'}, star, h('details', {class: 'rd-more', open: !p.name}, h('summary', null, 'Cambiar nombre o puesto'), name, spot,
        h('button', {type: 'button', class: 'rd-link', onclick: () => { d.players = d.players.filter(q => q !== p); d.sel = null; paintAll(); keepPartido(); }}, 'Quitar de la lista'))));
  }
  const paintAll = () => { if (d.sel && !d.players.includes(d.sel)) d.sel = null; names(); paintPitch(); paintNote(); };

  /* --- 3. dictar --- */
  // La ventana escucha, enseña lo que entendió y solo cambia la cancha al tocar «Poner en la cancha».
  function dictate(kind) {
    const list = Once.mergeSquad(d.squad, d.players.filter(p => p.role !== 'dt' && p.name).map(p => ({name: p.name, num: '', pos: ''}))), coach = Partido.coach(state.partido)?.name || '', dir = Once.book(list, coach);
    const text = h('textarea', {id: 'rdHear', rows: 5, 'aria-label': 'Lo que dictaste', placeholder: kind === 'once' ? 'Joan García, Koundé, Cubarsí, Eric García, Balde…' : 'Joan García 8.75, muy seguro. Koundé 9.15…'}), out = h('div', {class: 'rd-heard', 'aria-live': 'polite'});
    let read = null;
    const put = h('button', {type: 'button', class: 'rd-button rd-primary rd-wide', disabled: true, onclick: () => {
      let msg;
      if (kind === 'once') { Once.applyLineup(d, read); const n = Partido.starters(state.partido).length; msg = n === 11 ? 'Alineación lista. Ahora pon los números.' : 'Puse ' + n + '. Faltan ' + (11 - n) + ' en la cancha.'; }
      else { const n = Once.applyNotes(d, read); msg = 'Puse ' + n + (n === 1 ? ' nota.' : ' notas.'); }
      const odd = d.players.filter(p => p.doubt).map(p => p.name); if (odd.length) msg += ' Revisa: ' + odd.join(', ') + '.';
      d.sel = null; closeDialog(); paintAll(); tell(msg); keepPartido(); pitch.scrollIntoView({block: 'center', behavior: 'smooth'});
    }}, 'Poner en la cancha');
    const item = (small, big, odd, more) => h('li', {class: odd ? 'rd-odd' : null}, h('small', null, small), h('span', null, big + (odd ? ' ?' : '')), more ? h('em', null, more) : null);
    const hear = () => {
      const t = text.value; read = null; out.replaceChildren(); put.disabled = true;
      if (!oneLine(t)) return;
      if (kind === 'once') {
        read = Once.hearLineup(t, list, {formation: d.formation, coach});
        const f = read.formation || d.formation, slots = Partido.slotsOf(f), once = read.players.filter(p => p.role === 'titular').sort((a, b) => slots.findIndex(s => s.code === a.code) - slots.findIndex(s => s.code === b.code));
        if (!read.players.length && !read.formation) return;
        out.append(h('p', {class: 'rd-help'}, 'Entendí ' + once.length + ' de 11' + (read.formation ? ', en ' + f : '') + ':'), h('ul', null, once.map(p => item(slots.find(s => s.code === p.code)?.label || 'Titular', p.name + (p.grade ? ' · ' + p.grade : ''), p.doubt)), read.players.filter(p => p.role !== 'titular').map(p => item(p.role === 'dt' ? 'Entrenador' : 'Suplente', p.name + (p.grade ? ' · ' + p.grade : ''), p.doubt))));
      } else {
        read = Once.hearNotes(t, list, d.players, {coach});
        const order = Once.order(d), rows = read.numbers.length ? read.numbers.slice(0, order.length).map((g, i) => item(g, order[i].name)) : read.players.map(p => item(p.grade || 'S/C', p.name + (p.mvp ? ', MVP' : ''), p.doubt, p.texto));
        if (!rows.length) { read = null; return; }
        out.append(h('p', {class: 'rd-help'}, 'Entendí ' + rows.length + (rows.length === 1 ? ' nota:' : ' notas:')), h('ul', {class: 'rd-heard-notes'}, rows));
      }
      put.disabled = false;
    };
    text.addEventListener('input', hear);
    const mic = micButton(text, hear, alts => alts.map((a, i) => ({a, i, n: Once.countNames(a, dir)})).sort((x, y) => y.n - x.n || x.i - y.i)[0].a);
    const live = mic.tagName === 'BUTTON', stop = () => { if (live && mic.getAttribute('aria-pressed') === 'true') mic.click(); };
    openDialog(kind === 'once' ? 'Dictar la alineación' : 'Dictar las notas', h('div', {class: 'rd-hear'},
      h('p', {class: 'rd-help'}, kind === 'once' ? 'Di los nombres del portero al delantero, y luego «suplentes» y «entrenador». También vale «lateral derecho Koundé» o solo un cambio.' : 'Di el nombre, su número y lo que piensas: «Koundé nueve quince, el mejor fichaje». O solo los números, del portero al delantero.'),
      h('div', {class: 'rd-input'}, text, mic), h('button', {type: 'button', class: 'rd-link', onclick: () => { stop(); setTimeout(() => { text.value = ''; hear(); if (live) mic.click(); else text.focus(); }, 250); }}, 'Empezar otra vez'), out, put));
    $('#rdDialog').addEventListener('close', stop, {once: true});
    if (live) mic.click(); else text.focus();
  }

  /* --- 4. pegar, detalles y seguir --- */
  const paste = h('textarea', {id: 'rdPartidoText', rows: 10, placeholder: PARTIDO_HINT, 'aria-label': 'Las notas escritas', oninput: () => { d.text = paste.value; keepPartido(); }}); paste.value = d.text;
  function usePaste() {
    if (!oneLine(d.text) || d.read === d.text) return true;
    const read = Partido.parse(d.text);
    if (read.players.length < 3) return false;
    const n = Once.applyPaste(d, read); d.read = d.text; d.sel = null; paintAll(); keepPartido();
    tell('Puse ' + n + ' notas en la cancha. Revísalas.');
    return true;
  }
  const badPaste = 'No encontré las notas. Cada jugador va en su renglón, con su nota: «Joan García: 8.75», y debajo su texto.';
  const headline = h('input', {value: d.headline, placeholder: 'Con diez, y ni lo notó', oninput: () => { d.headline = headline.value; keepPartido(); }});
  const author = h('input', {value: state.author, maxlength: 80, autocomplete: 'name',
    oninput: () => { state.author = author.value; try { localStorage.setItem('cam_redaccion_author', author.value); } catch {} }});
  const go = h('button', {type: 'button', class: 'rd-button rd-primary rd-wide', onclick: async ev => {
    const fail = (msg, at) => { status.replaceChildren(notice(msg, 'error')); at?.focus(); };
    status.replaceChildren();
    if (!usePaste()) return fail(badPaste, paste);
    if (!oneLine(m.home) || !oneLine(m.away)) { byHand.open = true; return fail('Elige el partido o escribe los dos equipos.', fields[oneLine(m.home) ? 'away' : 'home']); }
    if (!/^\s*\d{1,2}\s*$/.test(m.hg) || !/^\s*\d{1,2}\s*$/.test(m.ag)) { byHand.open = true; return fail('Escribe el resultado.', fields.hg); }
    const pkg = partidoPackage(d), wrong = Partido.problem(pkg), bare = Partido.starters(pkg).filter(p => !p.grade);
    if (wrong) return fail(wrong);
    if (bare.length && !ev.detail?.bare) {
      status.replaceChildren(notice('Sin nota: ' + bare.map(p => Partido.shortName(p.name)).join(', ') + '.', 'error'), h('button', {type: 'button', class: 'rd-link', onclick: () => go.dispatchEvent(new CustomEvent('click', {detail: {bare: true}}))}, 'Seguir y dejarlos sin calificar'));
      return;
    }
    go.disabled = true;
    writeLocal(PARTIDO_PREFS, {...partidoPrefs(), sistema: d.formation});
    state.pkg = pkg;
    try { await showPreview(); } finally { go.disabled = false; }
  }}, 'Preparar publicación');
  byHand.append(h('summary', null, 'Escribir el partido a mano'), h('div', {class: 'rd-match'},
    h('div', {class: 'rd-match-row'}, input('home', {id: 'rdMatch-home', maxlength: 40, placeholder: 'Local', 'aria-label': 'Equipo local'}), goals('hg', 'Goles del local')),
    h('div', {class: 'rd-match-row'}, input('away', {id: 'rdMatch-away', maxlength: 40, placeholder: 'Visitante', 'aria-label': 'Equipo visitante'}), goals('ag', 'Goles del visitante'))),
    h('p', {class: 'rd-label'}, '¿De quién son las notas?'), ours);
  if (!d.club && (m.home || m.away)) byHand.open = true;
  show(sectionTabs(),
    h('section', {class: 'rd-card'}, h('h1', null, 'Las notas del partido'),
      d.restored ? h('p', {class: 'rd-help rd-restored'}, 'Seguimos donde lo dejaste. ', h('button', {type: 'button', class: 'rd-link', onclick: () => { state.partido = null; writeLocal(PARTIDO_DRAFT, null); showCompose(); }}, 'Empezar de nuevo')) : null,
      teams, finder, games, byHand),
    h('section', {class: 'rd-card'},
      h('div', {class: 'rd-pitch-head'}, h('h2', null, 'La cancha'), system),
      h('div', {class: 'rd-dictate'}, h('button', {type: 'button', class: 'rd-button', onclick: () => dictate('once')}, h('span', {class: 'rd-mic-dot', 'aria-hidden': 'true'}), 'Dictar alineación'), h('button', {type: 'button', class: 'rd-button', onclick: () => dictate('notas')}, h('span', {class: 'rd-mic-dot', 'aria-hidden': 'true'}), 'Dictar notas')),
      says, tally, pitch, h('p', {class: 'rd-label rd-bench-label'}, 'Suplentes y entrenador'), bench, h('p', {class: 'rd-help'}, 'Los suplentes sin número no salen. Toca un nombre para escribir o dictar su texto.'), note, people,
      h('details', {class: 'rd-more', id: 'rdPaste'}, h('summary', null, 'Pegar las notas ya escritas'), paste, h('p', {class: 'rd-help'}, 'El nombre con su número y debajo su texto. Cada nota va sola a su jugador.'), h('button', {type: 'button', class: 'rd-button', onclick: () => { d.read = ''; if (!usePaste()) tell(badPaste, 'error'); pitch.scrollIntoView({block: 'center', behavior: 'smooth'}); }}, 'Poner en la cancha')),
      h('details', {class: 'rd-more', id: 'rdPartidoMore'}, h('summary', null, 'Jornada, frase y firma'),
        field('Competición y jornada', input('comp', {maxlength: 60, placeholder: 'LaLiga, jornada 17'})),
        field('Frase del título (opcional)', headline),
        field('Firma', author)),
      go, status));
  paintTeams(); paintOurs(); paintAll();
  // Con un equipo de siempre y nada empezado, su último partido entra solo.
  if (d.club && !d.games && !d.loading) { if (partidoWork(d)) { d.games = d.game ? [d.game] : []; paintGames(); } else pickClub(d.club); }
  else if (!d.club && prefs.clubs[0] && !partidoWork(d) && !oneLine(d.text) && !m.home) { const c = Once.club(prefs.clubs[0]); if (c) pickClub(c); }
  else paintGames();
}
function partidoPackage(d) {
  const m = Object.fromEntries(Object.entries(d.match).map(([k, v]) => [k, oneLine(v, 160)]));
  // Un suplente o un entrenador sin número ni texto no sale.
  const players = Once.order(d).filter(p => p.role === 'titular' || p.grade || oneLine(p.texto));
  const pkg = {kind: 'partido', sport: 'futbol', category: 'Fútbol', kicker: 'Notas', missing: [], body: [], puntos: [], escena: '', author: oneLine(state.author || state.name, 80),
    match: m, headline: oneLine(d.headline, 120), formation: d.formation, players, intro: d.intro || '', pregunta: '¿A quién le cambias la nota?', title: '', summary: '', texts: {}};
  pkg.players.forEach(p => { if (p.frase == null || p.auto) { p.frase = Partido.phrase(p.texto, PHOTO_MAX(pkg, p)); p.auto = true; } });
  pkg.summary = 'Las notas de ' + (m.ours === 'away' ? m.away : m.home) + ', línea por línea: ' + (Partido.subs(pkg).length ? 'suplentes, ' : '') + 'defensa, medio y ataque, y los tres mejores.';
  syncPartido(pkg);
  return pkg;
}
// Título y textos de redes a partir del partido, mientras el admin no los toque. Los textos
// dejan la misma pregunta que la primera foto y no cuentan de quién es cada nota (23 dic).
function syncPartido(pkg) {
  const m = pkg.match, marcador = Partido.score(m), dt = Partido.coach(pkg), dot = s => /[.!?…]$/.test(s) ? s : s + '.';
  const line = oneLine(pkg.headline, 120), start = Partido.score({...m, home: Partido.fullName(m.home), away: Partido.fullName(m.away)}) + '.' + (line ? ' ' + dot(line) : '');
  if (!pkg.titleTouched) { pkg.title = line ? line.replace(/[.\s]+$/, '') + ': las notas del ' + marcador : 'Las notas del ' + marcador; const t = $('#rdTitle'); if (t && document.activeElement !== t) t.value = pkg.title; }
  const tag = s => '#' + String(s || '').replace(/[^\p{L}\p{N}]+/gu, '');
  const tags = [...new Set(['#CAMSports', '#Fútbol', tag(m.ours === 'away' ? m.away : m.home), tag(m.comp.split(/[,·]/)[0])])].filter(t => t.length > 2).join(' ');
  let fight = '', clue = '';
  if (Partido.bestOf(pkg).length === 3) {
    const [mid, hi, lo] = Partido.teaserOf(pkg), tops = Partido.topsOf(pkg), top = Partido.gradeOf(hi.grade), un = p => 'un ' + Partido.gradeText(p.grade);
    if (lo && Partido.gradeOf(lo.grade) < top) fight = 'Hay ' + [Partido.howMany(tops.length, top), ...(Partido.gradeOf(mid.grade) < top && Partido.gradeOf(mid.grade) > Partido.gradeOf(lo.grade) ? [un(mid)] : [])].join(', ') + ' y ' + un(lo) + '. ';
    if (dt && tops.includes(dt)) clue = 'Una pista: uno de los ' + Partido.howMany(2, top).slice(4) + ' no jugó ni un minuto. ';
  }
  const long = start + '\n\n' + Partido.ASK + '\n\n' + (fight || clue ? (fight + clue).trim() + '\n\n' : '') + 'Desliza hasta la última foto. ' + pkg.pregunta + ' Te leo en los comentarios.\n\nLas notas completas, en ' + SITE + '\n\n' + tags;
  const fresh = {twitter: start + '\n\n' + Partido.ASK + ' ' + fight + pkg.pregunta + '\n\n{enlace}', instagram: long, tiktok: long};
  for (const net of Object.keys(fresh)) if (!pkg.touched?.[net]) pkg.texts[net] = fresh[net];
  pkg.paintTexts?.();
}
function partidoHtml(pkg, paras) {
  const best = Partido.bestOf(pkg), slots = Partido.slotsOf(pkg.formation), at = p => slots.findIndex(s => s.code === p.slot);
  const once = Partido.starters(pkg).filter(p => !best.includes(p)).sort((a, b) => at(a) - at(b)), back = p => slots[at(p)]?.line === 'def', dt = Partido.coach(pkg);
  const one = p => {
    const [first, ...rest] = clean(p.texto, NO_MAX).split(/\n\s*\n|\n/).map(t => t.trim()).filter(Boolean);
    return '<p><strong>' + esc(oneLine(p.name, 80)) + ': ' + esc(Partido.gradeText(p.grade)) + (p.mvp ? ', MVP' : '') + '.</strong>' + (first ? ' ' + esc(first) : '') + '</p>' + rest.map(t => '<p>' + esc(t) + '</p>').join('');
  };
  const part = (title, list) => list.length ? '<h3>' + title + '</h3>' + list.map(one).join('') : '';
  return (pkg.intro ? paras(pkg.intro) : '') + part('Los suplentes', Partido.subs(pkg).filter(p => !best.includes(p))) + part('Portero y defensas', once.filter(back))
    + part('Medios y delanteros', once.filter(p => !back(p))) + part('Los tres mejores', best) + (dt ? part('El entrenador', [dt]) : '') + (oneLine(pkg.pregunta) ? paras(pkg.pregunta) : '');
}
// La lista de jugadores en la vista previa: nombre, nota, puesto, la frase de su foto y su texto.
function partidoEditor(pkg) {
  const card = h('section', {class: 'rd-card'}), list = h('div', {class: 'rd-players'}), warn = h('div', {role: 'status'}), better = h('div', {class: 'rd-improve'});
  const refresh = () => {
    const wrong = Partido.problem(pkg);
    warn.replaceChildren(...(wrong ? [notice(wrong, 'error')] : []));
    syncPartido(pkg); scheduleRender(); keepPartido();
  };
  const setSpot = (p, value) => { moveSpot(pkg.players, p, value); paint(); refresh(); };
  const row = p => {
    const name = h('input', {value: p.name, 'aria-label': 'Nombre', class: 'rd-player-name'}), grade = h('input', {value: p.grade, 'aria-label': 'Nota de ' + p.name, class: 'rd-match-goals', inputmode: 'decimal', maxlength: 5, placeholder: 's/c'});
    name.addEventListener('input', () => { p.name = oneLine(name.value, 40); refresh(); });
    grade.addEventListener('input', () => { const v = grade.value.trim(); if (!v || Partido.gradeOf(v) != null) { grade.removeAttribute('aria-invalid'); p.grade = v ? Partido.gradeText(v) : ''; refresh(); } else grade.setAttribute('aria-invalid', 'true'); });
    const spot = h('select', {'aria-label': 'Puesto de ' + p.name, onchange: () => setSpot(p, spot.value)}, spotOptions(pkg.formation, p));
    const photo = h('textarea', {rows: 3, 'aria-label': 'Frase de la foto de ' + p.name, placeholder: 'Frase corta para su foto'}), full = h('textarea', {rows: 5, 'aria-label': 'Texto de ' + p.name + ' en la nota'});
    photo.value = p.frase || ''; full.value = p.texto || '';
    photo.addEventListener('input', () => { p.frase = oneLine(photo.value, 400); p.auto = false; scheduleRender(); });
    full.addEventListener('input', () => { p.texto = full.value; if (p.auto) { p.frase = photo.value = Partido.phrase(p.texto, PHOTO_MAX(pkg, p)); scheduleRender(); } });
    return h('div', {class: 'rd-player'}, h('div', {class: 'rd-match-row'}, name, grade), spot, photo, h('details', null, h('summary', null, 'Su texto en la nota'), full));
  };
  const mvp = h('select', {onchange: () => { pkg.players.forEach((p, i) => { p.mvp = String(i) === mvp.value; }); refresh(); }});
  const paint = () => {
    const slots = Partido.slotsOf(pkg.formation), at = p => slots.findIndex(s => s.code === p.slot);
    const group = (title, items) => items.length ? [h('h3', null, title), ...items.map(row)] : [];
    list.replaceChildren(...group('Titulares', Partido.starters(pkg).sort((a, b) => at(a) - at(b))), ...group('Suplentes', Partido.subs(pkg)), ...group('Entrenador', pkg.players.filter(p => p.role === 'dt')));
    mvp.replaceChildren(h('option', {value: ''}, 'Nadie'), ...pkg.players.map((p, i) => h('option', {value: String(i), selected: Boolean(p.mvp)}, p.name)));
  };
  const system = h('select', {onchange: () => { pkg.formation = system.value; if (state.partido) state.partido.formation = system.value; Partido.place(pkg.players, system.value); paint(); refresh(); }},
    Partido.formations.map(f => h('option', {value: f, selected: f === pkg.formation}, f)));
  // «Mejorar los textos»: todos de una vez, cada uno bajo su nombre, para no mezclarlos.
  // Uno que vuelva con cifras nuevas, muy largo o sin su nombre se queda como estaba.
  async function improveAll() {
    const items = pkg.players.filter(p => oneLine(p.texto).length > 3), before = pkg.players.map(p => ({p, texto: p.texto, frase: p.frase, auto: p.auto}));
    if (!items.length) return;
    better.replaceChildren(h('p', {class: 'rd-improve-wait'}, h('span', {class: 'rd-spinner', 'aria-hidden': 'true'}), ' Mejorando los textos… (hasta un minuto)'));
    try {
      const out = await callFunction({accion: 'mejorar', para: 'nota', texto: items.map(p => '## ' + p.name + '\n\n' + p.texto).join('\n\n')}, 120000);
      const found = new Map(), digits = s => new Set(String(s).match(/\d+/g) || []);
      clean(out.texto, NO_MAX).split(/^#{1,4}\s+/m).slice(1).forEach(b => { const i = b.indexOf('\n'); if (i > 0) found.set(norm(b.slice(0, i).replace(/[*:]/g, '')), b.slice(i + 1).trim()); });
      let n = 0;
      for (const p of items) {
        const v = found.get(norm(p.name)), known = digits(p.texto + ' ' + p.grade + ' ' + p.name);
        if (!v || v.length > p.texto.length * 1.6 + 60 || v.length < p.texto.length * .35 || [...digits(v)].some(x => !known.has(x))) continue;
        p.texto = v; if (p.auto) p.frase = Partido.phrase(v, PHOTO_MAX(pkg, p)); n++;
      }
      paint(); refresh();
      better.replaceChildren(h('p', {class: 'rd-improve-done'}, n ? 'Mejoré ' + n + ' de ' + items.length + ' textos. Léelos antes de publicar. ' : 'Esta vez no salió nada mejor que lo tuyo. ',
        n ? h('button', {type: 'button', class: 'rd-link', onclick: () => { before.forEach(b => Object.assign(b.p, {texto: b.texto, frase: b.frase, auto: b.auto})); paint(); refresh(); idle(); }}, 'Deshacer') : h('button', {type: 'button', class: 'rd-link', onclick: improveAll}, 'Probar otra vez')));
    } catch (e) { better.replaceChildren(notice(friendly(e, 'No se pudieron mejorar los textos.'), 'error'), h('button', {type: 'button', class: 'rd-link', onclick: idle}, 'Cerrar')); }
  }
  const idle = () => better.replaceChildren(h('button', {type: 'button', class: 'rd-button rd-ghost rd-improve-go', onclick: improveAll}, '✨ Mejorar los textos'));
  if (writer()) idle();
  card.append(h('h2', null, 'Los jugadores'),
    h('p', {class: 'rd-help'}, 'Una frase de cada texto sale en su foto; el texto completo, en la nota. Los tres mejores se eligen solos por su número.'),
    warn, better, h('details', {class: 'rd-more', id: 'rdPlayersEdit'}, h('summary', null, 'Cambiar nombres, notas, puestos o frases'), field('Sistema', system), field('MVP', mvp), list));
  paint();
  const wrong = Partido.problem(pkg); if (wrong) warn.replaceChildren(notice(wrong, 'error'));
  return card;
}

/* ---------- Sección Quiniela de los admins (12 dic) ----------
 * Cada admin elige el ganador de cada partido de la jornada (se guarda al tocar,
 * en la quiniela de la web) y se genera la imagen de Instagram «Quiniela NFL ·
 * Pronósticos jornada N», con los récords, para descargarla o publicarla. */
const recordText = r => (Number(r?.won) || 0) + '-' + (Number(r?.lost) || 0);
const parseRecord = t => { const m = String(t || '').trim().match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})$/); return m ? {won: Number(m[1]), lost: Number(m[2])} : null; };
function quinielaMode(data) {
  const games = data?.games || [];
  return games.length && games.every(g => g.status === 'final' && g.winner_id) ? 'resultados' : 'pronosticos';
}
function quinielaTexts(data) {
  const label = (quinielaMode(data) === 'resultados' ? 'Resultados' : 'Pronósticos') + ' jornada ' + data.week;
  const tags = '#CAMSports #NFL #QuinielaNFL';
  return {
    instagram: 'Quiniela NFL · ' + label + ' 🏈\n\nAsí vamos los admins esta semana. ¿Con quién vas tú?\n\nParticipa con tus amigos para competir contra los Admins en ' + SITE + '\n\n' + tags,
    // TikTok ya muestra el título de la jornada encima de la descripción.
    tiktok: '🏈 ¿Con quién vas? Compite contra los Admins en ' + SITE + ' ' + tags,
    twitter: 'Quiniela NFL · ' + label + ' 🏈 ¿Con quién vas? Compite contra los Admins:\n\n{enlace}'
  };
}
/* La publicación del grupo (23 dic): sale sola con la quiniela de los admins, cinco
 * minutos después. Tres fotos: «¿Ya creaste tu grupo?» → desliza → la quiniela de los
 * admins → cómo se arma un grupo. Se puede quitar con su casilla. */
const GROUP_DELAY = 5 * 60000, GROUP_KEY = 'cam_redaccion_quiniela_grupo';
const groupTitle = data => '¿Ya creaste tu grupo? Quiniela NFL · Jornada ' + data.week;
function groupTexts(data) {
  const done = quinielaMode(data) === 'resultados', tags = '#CAMSports #NFL #QuinielaNFL';
  const swipe = done ? 'Desliza para ver si les ganaste a los admins' : 'Desliza para ver si les ganas a los admins';
  return {
    instagram: '¿Ya creaste tu grupo y estás participando con tus amigos? 🏈\n\n' + swipe + ' en la jornada ' + data.week + '.\n\n¿Todavía no tienes grupo? Entra a tu perfil en ' + SITE + ', abre Grupo, ponle nombre e invita a los tuyos.\n\n' + tags,
    // TikTok ya muestra «¿Ya creaste tu grupo?» como título.
    tiktok: '¿Y ya estás participando con tus amigos? 🏈 ' + swipe + '. Arma tu grupo en ' + SITE + ' ' + tags,
    twitter: '¿Ya creaste tu grupo y estás participando con tus amigos? 🏈 ' + (done ? 'Mira si les ganaste a los admins en la jornada ' : 'Mira si les ganas a los admins en la jornada ') + data.week + ':\n\n{enlace}'
  };
}
async function showQuinielaSection(week) {
  const loading = h('section', {class: 'rd-card'}, h('h1', null, 'Quiniela NFL'), notice('Cargando la jornada…'));
  show(sectionTabs(), loading);
  try {
    const {data, error} = await sb.rpc('cam_redaccion_quiniela', {p_week: week ?? state.quiniela?.week ?? null});
    if (error) throw error;
    const prev = state.quiniela || {};
    const q = state.quiniela = {data, week: data.week, format: prev.format || 'post',
      networks: prev.networks || {twitter: true, instagram: true, tiktok: true}, when: 'now', at: ''};
    const me = (data.admins || []).find(a => a.user_id === state.user?.id);
    q.who = (data.admins || []).some(a => a.user_id === prev.who) ? prev.who : me?.user_id || data.admins?.[0]?.user_id;
    const results = quinielaMode(data) === 'resultados';
    q.records = Object.fromEntries((data.admins || []).map(a => [a.user_id,
      results ? [recordText(a.week), recordText(a.total_after)] : [recordText(a.prev), recordText(a.total_before)]]));
    q.texts = quinielaTexts(data);
    let on = true; try { on = localStorage.getItem(GROUP_KEY) !== 'no'; } catch {}
    q.group = {on, texts: groupTexts(data)};
    paintQuiniela();
  } catch (e) {
    loading.replaceChildren(h('h1', null, 'Quiniela NFL'), notice(friendly(e, 'No pude cargar la jornada.'), 'error'),
      h('button', {type: 'button', class: 'rd-button', onclick: () => showQuinielaSection(week)}, 'Reintentar'));
  }
}
function teamById(id) { return state.teams.nfl.find(t => String(t.id) === String(id)) || {id, name: id, logo: ''}; }
function paintQuiniela() {
  const q = state.quiniela, data = q.data;
  const results = quinielaMode(data) === 'resultados';
  const admins = data.admins || [];
  const who = admins.find(a => a.user_id === q.who) || admins[0];
  const weekSelect = h('select', {id: 'rdQWeek', 'aria-label': 'Jornada', onchange: () => showQuinielaSection(Number(weekSelect.value))},
    (data.weeks || []).map(w => h('option', {value: String(w), selected: w === data.week}, 'Jornada ' + w)));
  const count = a => (data.games || []).filter(g => a.picks?.[g.id]).length;
  const whoTabs = h('div', {class: 'rd-chips rd-q-who', role: 'radiogroup', 'aria-label': 'Admin que elige'},
    admins.map(a => h('button', {type: 'button', class: 'rd-chip', role: 'radio', 'aria-checked': String(a === who),
      onclick: () => { q.who = a.user_id; paintQuiniela(); }}, a.label + ' · ' + count(a) + '/' + (data.games || []).length)));
  const status = h('div', {class: 'rd-form-status', role: 'status', id: 'rdQStatus'});
  const games = h('ul', {class: 'rd-q-list'}, (data.games || []).map(g => {
    const mine = who?.picks?.[g.id];
    const side = id => {
      const t = teamById(id);
      const won = g.status === 'final' && g.winner_id === id;
      return h('button', {type: 'button', class: 'rd-q-team' + (won ? ' rd-q-won' : ''), 'aria-pressed': String(mine === id), disabled: !g.open,
        'aria-label': (t.name || id) + (mine === id ? ' (elegido)' : ''), onclick: () => choose(g, id)},
        t.logo ? h('img', {src: t.logo, alt: '', width: 28, height: 28, loading: 'lazy', referrerpolicy: 'no-referrer'}) : null,
        h('span', null, id));
    };
    return h('li', {class: 'rd-q-game' + (g.open ? '' : ' rd-q-closed')},
      h('span', {class: 'rd-q-when'}, g.status === 'final' ? 'Final' : g.open ? dayLabel(g.kickoff) : 'Cerrado'),
      h('div', {class: 'rd-q-pair'}, side(g.away_id), h('span', {class: 'rd-q-at', 'aria-hidden': 'true'}, '@'), side(g.home_id)));
  }));
  const missing = admins.map(a => [a.label, (data.games || []).length - count(a)]).filter(([, n]) => n > 0);

  // La imagen
  const preview = h('img', {id: 'rdQPreview', class: 'rd-q-preview rd-q-preview-' + q.format, alt: 'Imagen de la quiniela'});
  const formats = h('div', {class: 'rd-chips', role: 'radiogroup', 'aria-label': 'Formato de la imagen'},
    [['post', 'Instagram y X · 4:5'], ['tiktok', 'TikTok · 9:16']].map(([value, text]) => h('button', {type: 'button', class: 'rd-chip', role: 'radio',
      'aria-checked': String(q.format === value), onclick: () => { q.format = value; paintQuiniela(); }}, text)));
  const boxNames = results ? ['Jornada ' + data.week, 'Total'] : ['Semana previa', 'Total'];
  const records = h('table', {class: 'rd-q-records'},
    h('thead', null, h('tr', null, h('th', null, 'Récord'), h('th', {scope: 'col'}, boxNames[0]), h('th', {scope: 'col'}, boxNames[1]))),
    h('tbody', null, admins.map(a => h('tr', null, h('th', {scope: 'row'}, a.label), ...[0, 1].map(i => h('td', null,
      h('input', {value: q.records[a.user_id][i], inputmode: 'numeric', maxlength: 7, 'aria-label': 'Récord ' + boxNames[i] + ' de ' + a.label,
        oninput: ev => { q.records[a.user_id][i] = ev.target.value; scheduleQuiniela(); }})))))));
  const textField = (net, label, rows, texts = q.texts, what = 'Texto para ') => {
    const area = h('textarea', {rows, maxlength: 2200, 'aria-label': what + label, oninput: () => { texts[net] = area.value; }});
    area.value = texts[net];
    return h('div', {class: 'rd-field'}, h('label', null, label), area,
      writer() ? improveBox(() => area.value, v => { area.value = v; texts[net] = v; }, net) : null);
  };
  const socialOn = state.estado?.redes?.activas && state.estado?.redes?.clave_buffer;
  const nets = h('div', {class: 'rd-nets'}, NETWORKS.map(([net, label]) => h('label', {class: 'rd-net' + (socialOn ? '' : ' rd-net-off')},
    h('input', {type: 'checkbox', checked: socialOn && q.networks[net], disabled: !socialOn, onchange: ev => { q.networks[net] = ev.target.checked; }}),
    h('span', null, label, h('small', null, net === 'tiktok' ? 'Imagen 9:16' : 'Imagen 4:5')))));
  const at = h('input', {type: 'datetime-local', hidden: q.when !== 'later', value: q.at, 'aria-label': 'Hora de las redes', onchange: () => { q.at = at.value; }});
  const when = h('div', {class: 'rd-when'},
    h('label', null, h('input', {type: 'radio', name: 'rdQWhen', checked: q.when === 'now', onchange: () => { q.when = 'now'; at.hidden = true; }}),
      h('span', null, 'Publicar ahora', h('small', null, 'Sale al momento en las redes.'))),
    h('label', null, h('input', {type: 'radio', name: 'rdQWhen', checked: q.when === 'later', onchange: () => { q.when = 'later'; at.hidden = false; at.focus(); }}),
      h('span', null, 'Programar')),
    at);
  // La segunda publicación: tu grupo contra los admins.
  const groupOut = h('div', {class: 'rd-save-status', role: 'status'});
  const groupBody = h('div', {id: 'rdQGroupBody', hidden: !q.group.on},
    h('div', {id: 'rdQGroupStrip', class: 'rd-strip', 'aria-label': 'Fotos de la publicación del grupo'}, h('p', {class: 'rd-muted'}, 'Dibujando las fotos…')),
    h('details', {class: 'rd-q-details'}, h('summary', null, 'Textos del grupo'),
      textField('instagram', 'Instagram', 7, q.group.texts, 'Texto del grupo para '), textField('tiktok', 'TikTok', 4, q.group.texts, 'Texto del grupo para '), textField('twitter', 'X', 4, q.group.texts, 'Texto del grupo para ')),
    h('div', {class: 'rd-actions rd-actions-wrap'},
      h('button', {type: 'button', class: 'rd-button', onclick: () => saveGroupPhotos(groupOut)}, 'Guardar las 3 fotos')),
    groupOut);
  const groupCard = h('section', {class: 'rd-card', id: 'rdQGroup'},
    h('h2', null, 'Tu grupo contra los admins'),
    h('label', {class: 'rd-net'},
      h('input', {type: 'checkbox', id: 'rdQGroupOn', checked: q.group.on, onchange: ev => {
        q.group.on = ev.target.checked; groupBody.hidden = !q.group.on;
        try { localStorage.setItem(GROUP_KEY, q.group.on ? 'si' : 'no'); } catch {}
        if (q.group.on) renderGroup();
      }}),
      h('span', null, 'Publicar también la del grupo', h('small', null, 'Tres fotos para deslizar. Sale en las mismas redes, 5 minutos después de la quiniela.'))),
    groupBody);
  const out = h('div', {class: 'rd-form-status', role: 'status', id: 'rdQOut'});
  const publishButton = h('button', {type: 'button', class: 'rd-button rd-primary', disabled: !socialOn, onclick: () => publishQuiniela(out, publishButton)}, 'Publicar en redes');
  show(sectionTabs(),
    h('section', {class: 'rd-card'},
      h('h1', null, 'Quiniela NFL'),
      field('Jornada', weekSelect),
      h('p', {class: 'rd-help'}, 'Toca el equipo que gana, o llénalas de una con «Favoritos», «Igual que…» o escribiéndolas. Se guardan al momento en la quiniela de la web (cuentan en la clasificación).'),
      whoTabs, quickTools(who, admins), games, status),
    h('section', {class: 'rd-card'},
      h('h2', null, 'La imagen'),
      missing.length ? notice('Faltan elecciones: ' + missing.map(([n, k]) => n + ' (' + k + ')').join(', ') + '. Salen con «—».', 'warn') : null,
      formats,
      h('div', {class: 'rd-q-frame'}, preview),
      h('details', {class: 'rd-q-details'}, h('summary', null, 'Récords de la imagen'), records,
        h('p', {class: 'rd-help'}, 'Se calculan solos con los resultados de lo que eligieron. Si alguno no cuadra con su cuenta, corrígelo aquí: al descargar o publicar se recuerda para las próximas jornadas.')),
      h('div', {class: 'rd-actions rd-actions-wrap'},
        h('button', {type: 'button', class: 'rd-button', onclick: () => downloadQuiniela(out)}, 'Descargar imagen'))),
    groupCard,
    h('section', {class: 'rd-card'},
      h('h2', null, 'Redes'),
      socialOn ? null : notice('Las redes no están conectadas: descarga la imagen y súbela a mano.', 'warn'),
      nets, socialOn ? h('p', {class: 'rd-help'}, NO_SONG) : null, when,
      h('details', {class: 'rd-q-details'}, h('summary', null, 'Textos de cada red'),
        textField('instagram', 'Instagram', 6), textField('tiktok', 'TikTok', 3), textField('twitter', 'X', 3)),
      h('div', {class: 'rd-bar'}, publishButton),
      out));
  renderQuiniela();
}
/* Elegir rápido (12 dic): favoritos de un toque, copiar de otro admin, o
 * escribir/dictar «Eduard: Chiefs, Packers… Marco: igual que Eduard pero Bills». */
function quickTools(who, admins) {
  const q = state.quiniela, data = q.data;
  if (!who) return null;
  const open = (data.games || []).filter(g => g.open);
  const status = h('div', {class: 'rd-form-status', role: 'status'});
  const run = async plan => { await applyQuick(plan, status); };
  const favs = open.filter(g => g.favorite);
  const buttons = h('div', {class: 'rd-q-quick'},
    favs.length ? h('button', {type: 'button', class: 'rd-button rd-ghost', onclick: () => run(new Map([[who.user_id, Object.fromEntries(favs.map(g => [g.id, g.favorite]))]]))}, 'Favoritos para ' + who.label) : null,
    admins.filter(a => a !== who && open.some(g => a.picks?.[g.id])).map(a => h('button', {type: 'button', class: 'rd-button rd-ghost',
      onclick: () => run(new Map([[who.user_id, Object.fromEntries(open.filter(g => a.picks?.[g.id]).map(g => [g.id, a.picks[g.id]]))]]))}, 'Igual que ' + a.label)));
  const area = h('textarea', {id: 'rdQText', rows: 4, placeholder: 'Eduard: Chiefs, Packers, Eagles, Bills…\nMarco: igual que Eduard pero Bears\nAdrián: favoritos',
    'aria-label': 'Elecciones escritas o dictadas'});
  area.value = q.text || '';
  area.addEventListener('input', () => { q.text = area.value; });
  const go = h('button', {type: 'button', class: 'rd-button rd-primary', onclick: async () => {
    const parsed = parseQuinielaText(area.value, data, who.user_id);
    if (!parsed.plan.size) {
      status.replaceChildren(notice(['No reconocí equipos de esta jornada en lo que escribiste. Usa sus nombres (Chiefs, Packers…) o siglas (KC, GB…).',
        ...parsed.notes.filter(n => n.startsWith('Ya empezaron'))].join(' '), 'warn'));
      return;
    }
    q.text = '';
    await applyQuick(parsed.plan, status, parsed.notes);
  }}, 'Elegir con este texto');
  const details = h('details', {class: 'rd-q-details', open: Boolean(q.text || q.textOpen), ontoggle: () => { q.textOpen = details.open; }},
    h('summary', null, 'Escribir o dictar las elecciones'),
      h('div', {class: 'rd-input'}, area, micButton(area, v => { q.text = v; })),
      h('p', {class: 'rd-help'}, 'Un admin por renglón (o dictado seguido). «Todos:» vale para los tres; sin nombre, es para ' + who.label + '. También entiende «favoritos» e «igual que Eduard».'),
      go);
  return h('div', {class: 'rd-q-tools'}, buttons, details, status);
}
function quinielaTeamIndex(data) {
  const playing = new Set((data.games || []).flatMap(g => [String(g.home_id), String(g.away_id)]));
  const list = state.teams.nfl.filter(t => playing.has(String(t.id)));
  // Siglas que son palabras en español: solo cuentan escritas en MAYÚSCULAS.
  const risky = new Set(['no', 'ten', 'sea', 'mia', 'den', 'min', 'car', 'was', 'ne', 'ind', 'dal', 'det', 'ari']);
  return {list, index: teamIndex(list).filter(([key, id]) => !(risky.has(key) && key === norm(id)))};
}
function teamsIn(rawText, idx) {
  const n = ' ' + norm(rawText) + ' ';
  const taken = new Array(n.length).fill(false), found = [];
  for (const [key, id] of idx.index) {
    let from = 0;
    for (;;) {
      const at = n.indexOf(' ' + key + ' ', from);
      if (at < 0) break;
      const a = at + 1, b = a + key.length;
      if (!taken.slice(a, b).some(Boolean)) { for (let i = a; i < b; i++) taken[i] = true; found.push({id: String(id), at: a}); }
      from = at + 1;
    }
  }
  const ids = new Set(idx.list.map(t => String(t.id)));
  for (const m of String(rawText).matchAll(/\b[A-Z]{2,3}\b/g)) if (ids.has(m[0]) && !found.some(f => f.id === m[0])) found.push({id: m[0], at: 1e9 + m.index});
  return found.sort((x, y) => x.at - y.at).map(f => f.id);
}
function parseQuinielaText(text, data, defaultWho) {
  const admins = data.admins || [];
  const idx = quinielaTeamIndex(data);
  const byTeam = new Map();
  for (const g of data.games || []) { byTeam.set(String(g.home_id), g); byTeam.set(String(g.away_id), g); }
  const names = admins.map(a => [norm(a.label), a.user_id]);
  // Trozos por admin: «Eduard … Marco …»; un nombre después de «igual que»/«como» no corta.
  const n = norm(text);
  const re = new RegExp('\\b(' + [...names.map(([k]) => k), 'todos', 'los tres', 'los 3'].join('|') + ')\\b', 'g');
  const cuts = [];
  for (const m of n.matchAll(re)) {
    const before = n.slice(Math.max(0, m.index - 16), m.index);
    if (/(igual que|igual a|como|mismo que|mismas que|copia de)\s*(a\s+)?$/.test(before)) continue;
    cuts.push({at: m.index, end: m.index + m[0].length, who: /^(todos|los tres|los 3)$/.test(m[0]) ? 'all' : names.find(([k]) => k === m[0])[1]});
  }
  const segments = [];
  if (!cuts.length || cuts[0].at > 0) segments.push({who: defaultWho, text: n.slice(0, cuts.length ? cuts[0].at : n.length)});
  cuts.forEach((c, i) => segments.push({who: c.who, text: n.slice(c.end, i + 1 < cuts.length ? cuts[i + 1].at : n.length)}));
  // Lo que se va a guardar: copia de lo que hay, con los cambios encima.
  const planned = new Map(admins.map(a => [a.user_id, {...(a.picks || {})}]));
  const plan = new Map(), notes = [], closed = new Set();
  const set = (uid, game, team) => {
    if (!game.open) { closed.add(game.away_id + ' @ ' + game.home_id); return; }
    planned.get(uid)[game.id] = team;
    if (!plan.has(uid)) plan.set(uid, {});
    plan.get(uid)[game.id] = team;
  };
  for (const seg of segments) {
    const targets = seg.who === 'all' ? admins.map(a => a.user_id) : [seg.who];
    const t = seg.text;
    if (!t.trim()) continue;
    const copy = t.match(/\b(?:igual que|igual a|como|mismo que|mismas que|copia de)\s+(?:a\s+)?([a-z]+)/);
    let used = false;
    for (const uid of targets) {
      if (/\bfavorit/.test(t)) { used = true; for (const g of data.games || []) if (g.favorite) set(uid, g, g.favorite); }
      if (copy) {
        const src = names.find(([k]) => k === copy[1]);
        if (src && src[1] !== uid) { used = true; for (const [gid, team] of Object.entries(planned.get(src[1]) || {})) { const g = (data.games || []).find(x => x.id === gid); if (g) set(uid, g, team); } }
      }
    }
    const teams = teamsIn(t.replace(copy ? copy[0] : '', ' '), idx);
    for (const uid of targets) for (const id of teams) { const g = byTeam.get(id); if (g) set(uid, g, id); }
    if (!teams.length && !used) notes.push('No entendí «' + shorten(t, 40) + '».');
  }
  if (closed.size) notes.push('Ya empezaron (no se cambian): ' + [...closed].join(', ') + '.');
  return {plan, notes};
}
async function applyQuick(plan, status, notes = []) {
  const q = state.quiniela, data = q.data;
  const items = [];
  for (const [uid, picks] of plan) for (const [gid, team] of Object.entries(picks)) {
    const a = data.admins.find(x => x.user_id === uid);
    if (a && a.picks?.[gid] !== team) items.push({user_id: uid, game_id: gid, team_id: team});
  }
  if (!items.length) { status.replaceChildren(notice(['Ya estaban así.', ...notes].join(' '), 'info')); return; }
  status.replaceChildren(notice('Guardando ' + items.length + ' elecciones…'));
  const {data: res, error} = await sb.rpc('cam_redaccion_quiniela_elegir_varias', {p: items});
  if (error) { status.replaceChildren(notice(friendly(error, 'No se guardaron las elecciones.'), 'error')); return; }
  const saved = Array.isArray(res?.guardadas) ? res.guardadas : [];
  for (const x of saved) { const a = data.admins.find(y => y.user_id === x.user_id); if (a) a.picks = {...(a.picks || {}), [x.game_id]: x.team_id}; }
  const per = data.admins.map(a => [a.label, saved.filter(x => x.user_id === a.user_id).length]).filter(([, k]) => k);
  const skipped = Array.isArray(res?.saltadas) ? res.saltadas.length : 0;
  const y = window.scrollY;
  paintQuiniela(); window.scrollTo(0, y);
  const st = $('#rdQStatus');
  if (st) st.replaceChildren(notice(['Listo: ' + per.map(([l, k]) => l + ' ' + k).join(' · ') + '.', skipped ? skipped + ' no se pudieron (partido ya empezado).' : '', ...notes].filter(Boolean).join(' '), skipped || notes.length ? 'warn' : 'info'));
}
async function choose(game, teamId) {
  const q = state.quiniela, admin = q.data.admins.find(a => a.user_id === q.who);
  if (!admin || !game.open) return;
  const before = admin.picks?.[game.id];
  if (before === teamId) return;
  admin.picks = {...(admin.picks || {}), [game.id]: teamId};
  const y = window.scrollY;
  paintQuiniela(); window.scrollTo(0, y);
  const {error} = await sb.rpc('cam_redaccion_quiniela_elegir', {p_user: admin.user_id, p_game: game.id, p_team: teamId});
  if (error) {
    if (before) admin.picks[game.id] = before; else delete admin.picks[game.id];
    paintQuiniela(); window.scrollTo(0, y);
    const st = $('#rdQStatus'); if (st) st.replaceChildren(notice(friendly(error, 'No se guardó la elección.'), 'error'));
  }
}
let quinielaTimer = 0, quinielaToken = 0;
function scheduleQuiniela() { clearTimeout(quinielaTimer); quinielaTimer = setTimeout(renderQuiniela, 400); }
function quinielaSource() {
  const q = state.quiniela, data = q.data, results = quinielaMode(data) === 'resultados';
  const admins = data.admins || [];
  const box = i => admins.map(a => { const r = parseRecord(q.records[a.user_id]?.[i]); return r ? r.won + '-' + r.lost : '—'; });
  return {
    week: data.week, games: data.games, teams: state.teams.nfl,
    admins: admins.map(a => ({label: a.label, picks: a.picks || {}})),
    pill: results ? 'Resultados jornada ' + data.week : null,
    boxes: [{label: ['RÉCORD', results ? 'JORNADA ' + data.week : 'SEMANA PREVIA'], values: box(0)}, {label: ['RÉCORD', 'TOTAL'], values: box(1)}]
  };
}
async function quinielaCanvas(size) {
  const Share = window.CamStandingsShare;
  if (!Share?.adminWeek) throw Error('No se pudo cargar el dibujo de la quiniela. Recarga la página.');
  return Share.adminWeek(quinielaSource(), size);
}
async function renderQuiniela() {
  const img = $('#rdQPreview'); if (!img) return;
  const token = ++quinielaToken;
  try {
    const canvas = await quinielaCanvas(state.quiniela.format);
    if (token !== quinielaToken) return;
    const url = await new Promise(res => canvas.toBlob(b => res(b ? URL.createObjectURL(b) : canvas.toDataURL('image/jpeg', .9)), 'image/jpeg', .9));
    if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
    img.src = url;
  } catch (e) {
    img.replaceWith(notice(friendly(e, 'No pude dibujar la imagen.'), 'error'));
  }
  renderGroup();
}
async function groupCanvases(size) {
  const Share = window.CamStandingsShare;
  if (!Share?.adminGroup) throw Error('No se pudo cargar el dibujo del grupo. Recarga la página.');
  return Share.adminGroup({...quinielaSource(), results: quinielaMode(state.quiniela.data) === 'resultados'}, size);
}
let groupToken = 0, groupUrls = [];
async function renderGroup() {
  const q = state.quiniela;
  if (!q?.group?.on || !$('#rdQGroupStrip')) return;
  const token = ++groupToken, size = q.format;
  try {
    const urls = [];
    for (const cv of await groupCanvases(size)) urls.push(URL.createObjectURL(await canvasBlob(cv)));
    const strip = $('#rdQGroupStrip');
    if (token !== groupToken || !strip) { urls.forEach(u => URL.revokeObjectURL(u)); return; }
    groupUrls.forEach(u => URL.revokeObjectURL(u)); groupUrls = urls;
    const alts = ['¿Ya creaste tu grupo?', 'La quiniela de los admins', 'Cómo armar tu grupo'];
    strip.replaceChildren(...urls.map((src, i) => h('div', {class: 'rd-slide rd-slide-' + size}, h('img', {src, alt: 'Foto ' + (i + 1) + ': ' + alts[i]}))));
  } catch (e) {
    if (token === groupToken) $('#rdQGroupStrip')?.replaceChildren(notice(friendly(e, 'No pude dibujar las fotos del grupo.'), 'error'));
  }
}
async function saveGroupPhotos(out) {
  try {
    out.replaceChildren(notice('Preparando las fotos…'));
    const {format, data} = state.quiniela, base = 'grupo-quiniela-nfl-jornada-' + data.week + (format === 'tiktok' ? '-tiktok' : '');
    const files = [];
    for (const cv of await groupCanvases(format)) files.push(new File([await canvasBlob(cv)], base + '-' + (files.length + 1) + '.jpg', {type: 'image/jpeg'}));
    await savePhotos(files, out, groupTitle(data));
  } catch (e) { out.replaceChildren(notice(friendly(e, 'No pude guardar las fotos.'), 'error')); }
}
// Los récords que salen en la imagen se guardan (17 dic: también el de la semana): las
// jornadas siguientes suman solas los resultados desde ahí.
async function saveQuinielaRecords() {
  const q = state.quiniela, data = q.data, results = quinielaMode(data) === 'resultados';
  const rows = [];
  for (const a of data.admins || []) {
    const r = parseRecord(q.records[a.user_id]?.[1]);
    if (!r) throw Error('El récord total de ' + a.label + ' debe ser como «42-15».');
    const w = parseRecord(q.records[a.user_id]?.[0]);
    if (!w) throw Error('El récord de ' + a.label + ' debe ser como «9-5».');
    if (w.won > r.won || w.lost > r.lost) throw Error('El récord de la semana de ' + a.label + ' no puede ser mayor que su total.');
    rows.push({user_id: a.user_id, won: r.won, lost: r.lost, week_won: w.won, week_lost: w.lost});
  }
  const week = results ? data.week : (data.previous_week || 0);
  const {error} = await sb.rpc('cam_redaccion_quiniela_records', {p_week: week, p: rows});
  if (error) throw error;
}
async function downloadQuiniela(out) {
  try {
    await saveQuinielaRecords();
    const q = state.quiniela;
    const canvas = await quinielaCanvas(q.format);
    const blob = await canvasBlob(canvas);
    const a = h('a', {href: URL.createObjectURL(blob), download: 'quiniela-nfl-jornada-' + q.data.week + (q.format === 'tiktok' ? '-tiktok' : '') + '.jpg'});
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    out.replaceChildren(notice('Imagen descargada.', 'info'));
  } catch (e) { out.replaceChildren(notice(friendly(e, 'No se pudo descargar.'), 'error')); }
}
async function publishQuiniela(out, button) {
  if (state.busy) return;
  const q = state.quiniela, data = q.data;
  const networks = Object.entries(q.networks).filter(([, on]) => on).map(([k]) => k);
  if (!networks.length) { out.replaceChildren(notice('Elige al menos una red.', 'error')); return; }
  if (q.networks.twitter && xCount(q.texts.twitter) > 280) { out.replaceChildren(notice('El texto de X pasa de 280 caracteres.', 'error')); return; }
  const group = q.group.on;
  if (group && q.networks.twitter && xCount(q.group.texts.twitter) > 280) { out.replaceChildren(notice('El texto de X de la publicación del grupo pasa de 280 caracteres.', 'error')); return; }
  if (group && networks.some(n => q.group.texts[n].trim().length < 5)) { out.replaceChildren(notice('Falta algún texto de la publicación del grupo.', 'error')); return; }
  if (q.when === 'later' && (!q.at || isNaN(new Date(q.at)) || new Date(q.at) < Date.now() + 3 * 60000)) {
    out.replaceChildren(notice('Elige una hora para las redes (al menos dentro de 3 minutos).', 'error')); return;
  }
  state.busy = true; button.disabled = true;
  const step = text => out.replaceChildren(notice(text));
  try {
    step('Guardando los récords…');
    await saveQuinielaRecords();
    step('Dibujando las imágenes…');
    const folder = 'redaccion/' + uuid() + '/';
    const images = {};
    let post = null, tall = null;
    if (networks.includes('instagram') || networks.includes('twitter')) post = await upload(folder + 'quiniela-post.jpg', await quinielaCanvas('post'));
    if (networks.includes('tiktok')) tall = await upload(folder + 'quiniela-tiktok.jpg', await quinielaCanvas('tiktok'));
    if (networks.includes('instagram')) images.instagram = [post];
    if (networks.includes('twitter')) images.twitter = [post];
    if (networks.includes('tiktok')) images.tiktok = [tall];
    // Las fotos del grupo se suben antes de publicar nada: si algo falla, no sale ninguna.
    const groupImages = {};
    if (group) {
      const send = async (size, name) => { const urls = []; for (const cv of await groupCanvases(size)) urls.push(await upload(folder + name + (urls.length + 1) + '.jpg', cv)); return urls; };
      const wide = post ? await send('post', 'grupo-ig-') : null;
      if (networks.includes('instagram')) groupImages.instagram = wide;
      // X enseña las fotos juntas: la pregunta y la quiniela.
      if (networks.includes('twitter')) groupImages.twitter = wide.slice(0, 2);
      if (networks.includes('tiktok')) groupImages.tiktok = await send('tiktok', 'grupo-tt-');
    }
    step('Publicando…');
    const title = 'Quiniela NFL · ' + (quinielaMode(data) === 'resultados' ? 'Resultados' : 'Pronósticos') + ' jornada ' + data.week;
    const payload = {title, author: oneLine(state.author || state.name, 80) || 'CAM Sports', season: data.season, week: data.week,
      networks, images, aviso: [], texts: {twitter: q.texts.twitter, instagram: q.texts.instagram, tiktok: q.texts.tiktok},
      social_at: q.when === 'later' ? new Date(q.at).toISOString() : null,
      quiniela: Object.fromEntries((data.admins || []).map(a => [a.label, {picks: a.picks || {}, records: q.records[a.user_id]}]))};
    const {data: res, error} = await sb.rpc('cam_redaccion_publicar_quiniela', {p: payload});
    if (error) throw error;
    state.result = {...res, title, kind: 'quiniela', aviso: payload.aviso};
    if (group) await publishGroup({title: groupTitle(data), author: payload.author, season: data.season, week: data.week, networks, images: groupImages, aviso: [],
      texts: {...q.group.texts}, social_at: new Date((q.when === 'later' ? new Date(q.at).getTime() : Date.now()) + GROUP_DELAY).toISOString(), quiniela: {grupo: true}});
    await refreshEstado().catch(() => {});
    showDone();
    renderHistory();
  } catch (e) {
    out.replaceChildren(notice(friendly(e, 'No se pudo publicar. No salió nada; inténtalo de nuevo.'), 'error'));
  } finally { state.busy = false; button.disabled = false; }
}

// La quiniela ya salió: si la del grupo falla, se dice y se puede reintentar sola.
async function publishGroup(payload) {
  const r = state.result;
  const {data, error} = await sb.rpc('cam_redaccion_publicar_quiniela', {p: payload}).then(x => x, e => ({error: e}));
  r.group = error ? {error: friendly(error, 'No se pudo publicar.'), payload} : {...data, title: payload.title};
}

/* ---------- 2. Preparar ---------- */
async function prepare(status, button) {
  const texto = clean(state.texto, NO_MAX);
  if (texto.length < 8) { status.replaceChildren(notice('Escribe o dicta un poco más de lo que quieres publicar.', 'error')); $('#rdText').focus(); return; }
  button.disabled = true;
  status.replaceChildren(notice(writer() ? 'Escribiendo la nota, las fotos y los textos… (unos segundos)' : 'Preparando…'));
  // Si tarda, se avisa de que sigue trabajando (la escritura gratis a veces pasa de 20 s).
  const slow = writer() ? setTimeout(() => status.replaceChildren(notice('Sigue escribiendo… a veces tarda hasta un minuto. No cierres la página.')), 20000) : 0;
  try {
    let raw;
    if (writer() && texto.length > MODEL_MAX) {
      raw = {...guided(texto, state.tipo), respaldo: 'Tu texto es muy largo para que lo redacte el modelo de una vez, así que preparé la publicación con tus palabras tal cual. Revísala antes de publicar.'};
    } else if (writer()) {
      try {
        raw = (await callFunction({accion: 'preparar', texto, tipo: state.tipo, autor: state.author, modo: state.modo}, 120000)).paquete;
        if (!raw || typeof raw !== 'object') throw Object.assign(Error('La Redacción no devolvió la publicación.'), {status: 502});
        if (state.modo === 'literal') raw = keepWords(raw, texto);
      } catch (e) {
        // Sesión o permiso: eso sí hay que arreglarlo. Todo lo demás (la escritura gratis
        // no contestó, tardó demasiado, se acabó el cupo, no hay conexión con ella) no
        // deja al administrador sin publicar: se prepara con su texto, como el modo guiado.
        if (e.status === 401 || e.status === 403) throw e;
        if (e.status === 409) await refreshEstado().catch(() => {});
        raw = {...guided(texto, state.tipo), respaldo: e.status === 429
          ? 'Se acabó el cupo gratis de hoy para redactar, así que preparé la publicación con tu texto tal cual. Revísala antes de publicar.'
          : 'La redacción automática no respondió esta vez, así que preparé la publicación con tu texto tal cual. Revísala antes de publicar, o pulsa «Volver» y prueba otra vez en un momento.'};
      }
    } else raw = guided(texto, state.tipo);
    clearTimeout(slow);
    const pkg = normalize(raw);
    if (pkg.missing.length || raw.falta) return askMissing(pkg, raw.falta, status, button, raw.respaldo);
    state.pkg = pkg;
    await showPreview();
  } catch (e) {
    status.replaceChildren(notice(friendly(e, 'No se pudo preparar. Inténtalo de nuevo.'), 'error'));
  } finally { clearTimeout(slow); button.disabled = false; }
}
async function callFunction(body, timeoutMs = 90000) {
  const {data} = await sb.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw Object.assign(Error('Tu sesión caducó. Recarga la página y vuelve a entrar.'), {status: 401});
  const stop = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = stop ? setTimeout(() => stop.abort(), timeoutMs) : 0;
  let res;
  try {
    res = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token},
      body: JSON.stringify(body),
      signal: stop?.signal
    });
  } catch (e) {
    if (stop?.signal.aborted) throw Object.assign(Error('La Redacción tardó demasiado en contestar. Inténtalo otra vez.'), {status: 504});
    throw e;
  } finally { clearTimeout(timer); }
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.ok === false) { const err = Error(out.error || 'La Redacción no respondió.'); err.status = res.status; err.respaldo = Boolean(out.respaldo); throw err; }
  return out;
}
function askMissing(pkg, question, status, button, lead = '') {
  const parts = [];
  if (question) parts.push(question);
  if (pkg.missing.length) parts.push(pkg.missing.join(' '));
  const answer = h('textarea', {rows: 3, 'aria-label': 'Tu respuesta', placeholder: 'Responde aquí (también puedes dictarlo con el teclado)'});
  const box = h('div', {class: 'rd-question'},
    lead ? notice(lead.replace(/ Revísala antes de publicar.*$/, ' Solo falta esto:'), 'info') : null,
    h('p', null, h('strong', null, 'Falta algo: '), parts.join(' ')),
    answer,
    h('div', {class: 'rd-actions'},
      h('button', {type: 'button', class: 'rd-button rd-primary', onclick: () => {
        if (!answer.value.trim()) { answer.focus(); return; }
        state.texto = clean(state.texto, NO_MAX) + '\n\n' + answer.value.trim();
        $('#rdText').value = state.texto;
        prepare(status, button);
      }}, 'Responder y seguir'),
      pkg.missing.length ? null : h('button', {type: 'button', class: 'rd-button', onclick: async () => { state.pkg = pkg; await showPreview(); }}, 'Seguir así')));
  status.replaceChildren(box);
  answer.focus();
}

/* El modo guiado: listas numeradas y notas con título. */
const ALIASES = {
  'paris saint germain': ['psg', 'paris', 'paris sg'], 'bayern munchen': ['bayern', 'bayern munich', 'bayern de munich'],
  'inter': ['inter de milan', 'inter milan', 'internazionale'], 'leipzig': ['rb leipzig'], 'atletico de madrid': ['atletico', 'atletico madrid', 'atleti'],
  'club brugge': ['brujas', 'club brujas', 'brugge'], 'manchester city': ['city', 'man city'], 'manchester united': ['united', 'man united'],
  'barcelona': ['barca', 'fc barcelona'], 'fc barcelona': ['barca', 'barcelona'], 'real madrid': ['madrid', 'el madrid'],
  'san francisco 49ers': ['niners', 'sf', '49ers'], 'new england patriots': ['pats'], 'kansas city chiefs': ['kc', 'chiefs', 'jefes'],
  'tampa bay buccaneers': ['bucs'], 'green bay packers': ['packers', 'empacadores'], 'dallas cowboys': ['vaqueros'],
  'pittsburgh steelers': ['acereros'], 'new york jets': ['jets'], 'new york giants': ['giants', 'gigantes'],
  'los angeles rams': ['rams', 'carneros'], 'los angeles chargers': ['chargers', 'cargadores'], 'philadelphia eagles': ['eagles', 'aguilas']
};
function teamIndex(list) {
  const keys = new Map(), count = new Map();
  const partial = list.map(t => {
    const w = norm(t.name).split(' ').filter(Boolean), out = [];
    if (w.length >= 2) out.push(w.slice(0, -1).join(' '), w.at(-1));
    if (w.length >= 3) out.push(w.slice(0, 2).join(' '), w.slice(-2).join(' '));
    return [...new Set(out)];
  });
  partial.flat().forEach(k => count.set(k, (count.get(k) || 0) + 1));
  list.forEach((t, i) => {
    const own = [norm(t.name), norm(t.id), ...(ALIASES[norm(t.name)] || [])];
    partial[i].forEach(k => { if (count.get(k) === 1 && k.length >= 3) own.push(k); });
    own.filter(Boolean).forEach(k => { if (!keys.has(k)) keys.set(k, t.id); });
  });
  return [...keys.entries()].sort((a, b) => b[0].length - a[0].length);
}
function findTeam(text, index) {
  const n = ' ' + norm(text).slice(0, 80) + ' ';
  let best = null;
  for (const [key, id] of index) {
    const at = n.indexOf(' ' + key + ' ');
    if (at >= 0 && (!best || at < best.at || (at === best.at && key.length > best.key.length))) best = {id, key, at};
  }
  return best;
}
const SPANISH_NUMBERS = {uno: 1, primero: 1, dos: 2, segundo: 2, tres: 3, tercero: 3, cuatro: 4, cuarto: 4, cinco: 5, quinto: 5, seis: 6, sexto: 6, siete: 7, septimo: 7, ocho: 8, octavo: 8, nueve: 9, noveno: 9, diez: 10, decimo: 10};
function guidedKind(text, tipo) {
  if (tipo.startsWith('power_rankings')) return {kind: 'power_rankings', sport: tipo.endsWith('champions') ? 'champions' : 'nfl'};
  if (tipo) return {kind: tipo};
  const n = norm(text);
  if (/power ?rank/.test(n)) return {kind: 'power_rankings', sport: /champions|champ/.test(n) ? 'champions' : 'nfl'};
  if (/\b(opinion|creo que|pienso que|para mi|en mi opinion)\b/.test(n)) return {kind: 'opinion'};
  return {kind: 'noticia'};
}
/* De qué deporte habla el texto (21 dic). El modelo a veces se equivoca (una opinión de los
 * Bears salió como fútbol) y de eso dependen la sección y el balón del icono. Cada palabra
 * cuenta una vez; las que no dejan duda valen 2. */
const SPORT_WORDS = {
  futbol: [['premier league', 2], ['liga mx', 2], ['laliga', 2], ['la liga', 1], ['serie a', 1], ['bundesliga', 2], ['champions', 1], ['europa league', 2], ['libertadores', 2], ['concacaf', 2],
    ['fa cup', 2], ['carabao', 2], ['mundial', 1], ['liguilla', 2], ['futbol', 1], ['gol', 1], ['goles', 1], ['golazo', 1], ['portero', 1], ['porteria', 1], ['delantero', 1], ['mediocampista', 1], ['mediocampo', 1],
    ['lateral', 1], ['penal', 1], ['penalti', 1], ['tiro libre', 1], ['fuera de lugar', 1], ['balon de oro', 2], ['descenso', 1], ['premier', 1], ['empates', 1], ['clasico', 1],
    ['barca', 2], ['barcelona', 1], ['real madrid', 2], ['psg', 2], ['bayern', 2], ['juventus', 2], ['milan', 1], ['chelsea', 2], ['tottenham', 2], ['newcastle', 1], ['brighton', 1], ['old trafford', 2],
    ['chivas', 2], ['cruz azul', 2], ['pumas', 1], ['tigres', 1], ['rayados', 2], ['toluca', 1], ['pachuca', 1], ['club america', 2], ['messi', 2], ['mbappe', 2], ['vinicius', 1], ['haaland', 2], ['lamine', 2], ['cristiano', 1]],
  gridiron: [['touchdown', 2], ['touchdowns', 2], ['quarterback', 2], ['mariscal de campo', 2], ['qb', 2], ['wide receiver', 2], ['running back', 2], ['linea ofensiva', 2], ['yardas', 1], ['intercepcion', 1], ['intercepciones', 1],
    ['futbol americano', 2], ['down', 1], ['snap', 1], ['sack', 1], ['sacks', 1], ['field goal', 2], ['draft', 1]],
  nfl: [['nfl', 2], ['super bowl', 2], ['nfc', 2], ['afc', 2], ['soldier field', 2], ['lambeau', 2], ['mahomes', 2], ['josh allen', 2], ['lamar jackson', 2], ['caleb williams', 2], ['burrow', 1], ['pro bowl', 2]],
  colegial: [['colegial', 2], ['ncaa', 2], ['college football', 2], ['heisman', 2], ['big ten', 2], ['big 12', 2], ['cfp', 2], ['alabama', 1], ['ohio state', 2], ['notre dame', 2], ['longhorns', 2], ['michigan', 1], ['clemson', 2], ['rose bowl', 2]],
  tenis: [['tenis', 2], ['tenista', 2], ['atp', 2], ['wta', 2], ['grand slam', 1], ['wimbledon', 2], ['roland garros', 2], ['us open', 1], ['australian open', 2], ['alcaraz', 2], ['sinner', 2], ['djokovic', 2], ['nadal', 2], ['federer', 2], ['sabalenka', 2], ['swiatek', 2], ['raqueta', 1]],
  ciclismo: [['ciclismo', 2], ['ciclista', 2], ['tour de francia', 2], ['giro de italia', 2], ['vuelta a espana', 2], ['pogacar', 2], ['vingegaard', 2], ['peloton', 2], ['maillot', 2], ['contrarreloj', 1], ['isaac del toro', 2]],
  basquet: [['nba', 2], ['basquetbol', 2], ['baloncesto', 2], ['basquet', 2], ['lakers', 2], ['celtics', 2], ['warriors', 2], ['knicks', 2], ['lebron', 2], ['curry', 1], ['jokic', 2], ['doncic', 2], ['wembanyama', 2], ['canasta', 1], ['triples', 1]]
};
// Clubes cuyo nombre también es una palabra corriente («como»), fuera.
const CLUB_WORDS_OUT = new Set(['como', 'lens', 'inter', 'viking', 'porto', 'lille']);
function sportScores(text) {
  let n = ' ' + norm(text) + ' ';
  const score = {};
  const count = (sport, words) => { for (const [w, v] of words) if (n.includes(' ' + w + ' ')) score[sport] = (score[sport] || 0) + v; };
  count('gridiron', SPORT_WORDS.gridiron);
  n = n.replaceAll(' futbol americano ', ' '); // que no cuente también como fútbol
  for (const k of ['futbol', 'nfl', 'colegial', 'tenis', 'ciclismo', 'basquet']) count(k, SPORT_WORDS[k]);
  count('nfl', state.teams.nfl.map(t => [norm(t.name).split(' ').at(-1), 2]));
  const known = new Set(SPORT_WORDS.futbol.map(([w]) => w));
  count('futbol', state.teams.champions.map(t => norm(t.name)).filter(w => w && !CLUB_WORDS_OUT.has(w) && !known.has(w)).map(w => [w, 2]));
  return score;
}
// {sport, sure}: el deporte que dice el texto y si lo dice sin dudas.
function readSport(text) {
  const s = sportScores(text), v = k => s[k] || 0;
  const list = [['futbol', v('futbol')], [v('colegial') > v('nfl') ? 'colegial' : 'nfl', v('gridiron') + v('nfl') + v('colegial')],
    ['tenis', v('tenis')], ['ciclismo', v('ciclismo')], ['basquet', v('basquet')]].sort((a, b) => b[1] - a[1]);
  const [sport, best] = list[0];
  return {sport: best ? sport : '', sure: best >= 2 && best >= list[1][1] * 2};
}
const sameBall = (a, b) => a === b || [a, b].every(x => x === 'nfl' || x === 'colegial');
// El del modelo, salvo que el texto diga otro sin dudas.
function pickSport(model, text) {
  const read = readSport(text);
  if (model && (!read.sure || sameBall(model, read.sport))) return model;
  return read.sport || model || 'nfl';
}
function guessSport(text) {
  const sport = readSport(text).sport;
  return OPINION_SPORTS.some(([v]) => v === sport) ? sport : 'nfl';
}
const SPORT_CATEGORY = {futbol: 'Fútbol', nfl: 'NFL', colegial: 'Fútbol Americano Colegial', tenis: 'Tenis', ciclismo: 'Ciclismo', basquet: 'Básquetbol'};
function edition(text) {
  const m = norm(text).match(/\b(semana|jornada|week|matchday)\s+(\d{1,2})\b/);
  if (!m) return '';
  return (m[1] === 'jornada' || m[1] === 'matchday' ? 'Jornada ' : 'Semana ') + m[2];
}
/* Texto pegado de otro sitio (17 dic, Eduard: «cuando pegue el texto, que se pegue el
 * texto»). Los renglones pueden traer formato: «## 1. Real Madrid», «**1. Barcelona**»,
 * «- 3. PSG», con la explicación en los renglones de abajo. Se quita el formato antes de
 * leer el puesto. Un renglón que era título («## …» o todo en negrita) y no abre puesto
 * es un apartado aparte. */
function plainRankLine(raw) {
  const t = raw.trim();
  const heading = /^#{1,6}\s/.test(t) || /^(\*\*|__)[^*_].*\1[:.]?$/.test(t);
  const line = t.replace(/^>\s*/, '').replace(/^#{1,6}\s*/, '').replace(/^[-•–]\s+|^\*\s+/, '').replace(/\*\*|__/g, '').trim();
  return {line, heading};
}
// Lo que va después de los diez y no es de ningún puesto: «Fuera del top 10», menciones…
const RANK_OUTRO = /^(?:fuera del (?:top|ranking)|se (?:caen|cayeron|quedan fuera|salen)|salen del|bajan del|menci[oó]n(?:es)?\b|tambi[eé]n (?:recibieron|votados|en la pelea)|los que (?:salen|se caen|se quedan)|llamando a la puerta|en la puerta|otros equipos)/i;
// Renglones que no son texto: la fecha o la semana sueltas («17 de diciembre de 2026»).
const RANK_LABEL = /^(?:\d{1,2}\s+de\s+[a-záéíóú]+(?:\s+(?:de|del)\s+\d{4})?|(?:semana|jornada|week|matchday)\s+\d{1,2})[.:]?$/i;
// Detrás del equipo: el movimiento escrito («(Nuevo)», «(+1)», «(sube 2)») y una nota
// suelta («— 91,3 (sube 2)»). Las flechas se calculan con el ranking vigente.
const RANK_MOVE_TAG = /^\(\s*(?:nuev[oa]|new|=|igual|sin cambios?|[+\-−–]\s*\d+|[▲▼↑↓]\s*\d*|(?:sube|baja|cae)\s+[^)]{1,20}|entra|repite)\s*\)/i;
function rankTail(s) {
  let out = String(s || '').replace(/^[\s,.:;\-–—)]+/, '');
  for (let k = 0; k < 4; k++) {
    const before = out;
    out = out.replace(/^\d{1,3}(?:[.,]\d+)?(?=\s*(?:\(|$))/, '').replace(/^\s*/, '').replace(RANK_MOVE_TAG, '').replace(/^[\s,.:;\-–—)]+/, '');
    if (out === before) break;
  }
  return out.trim();
}
// Frases que solo dicen cómo se movió («Sube dos puestos.», «Entra al top 10.», «Se
// mantiene sexto.»): sobran, porque el movimiento sale solo en la web y en las fotos, y
// podrían contradecirlo. Una frase que además explica algo se queda.
const RANK_MOVE_SENTENCE = /^(?:sube|baja|cae|escala|desciende|retrocede|avanza|entra|vuelve|regresa|repite|sigue|se mantiene|mantiene|se queda|conserva)\b[^.!?]{0,40}?\b(?:puestos?|lugar(?:es)?|posici[oó]n(?:es)?|top\s*10|primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|quint[oa]|sext[oa]|s[eé]ptim[oa]|octav[oa]|noven[oa]|d[eé]cim[oa])\b[^.!?]{0,12}[.!]?$/i;
function withoutMoveSentences(text) {
  return String(text || '').split(/\n\s*\n|\n/).map(p => {
    const parts = p.match(/[^.!?…]+(?:[.!?…]+["»”)]*)?\s*/g) || [];
    return parts.filter(s => !RANK_MOVE_SENTENCE.test(s.trim())).join('').replace(/\s{2,}/g, ' ').trim();
  }).filter(Boolean).join('\n\n');
}
// El resto del renglón después del nombre del equipo (el nombre puede tener guiones:
// «Paris Saint-Germain: Sigue invicto…» no pierde «Sigue»).
function afterTeam(rest, key) {
  const words = rest.split(/\s+/);
  for (let j = 1; j <= words.length; j++) {
    if ((' ' + norm(words.slice(0, j).join(' ')) + ' ').includes(' ' + key + ' ')) return words.slice(j).join(' ');
  }
  return rest;
}
function guided(text, tipo) {
  const {kind, sport} = guidedKind(text, tipo);
  if (kind === 'power_rankings') {
    const list = sport === 'champions' ? state.teams.champions : state.teams.nfl;
    const index = teamIndex(list);
    const slots = [];
    let current = null, intro = [], outro = false;
    for (const raw of text.split(/\n+/)) {
      const {line, heading} = plainRankLine(raw);
      if (!line) continue;
      // «3-1», «2-0»: un marcador al empezar el renglón no es un puesto (17 dic).
      let m = line.match(/^(?:#|n\.?\s*[ºo°]?\s*|n[uú]mero\s+|el\s+)?(\d{1,2})\s*(?:[.)\-–—:º°](?!\d)\s*|\s+)(.+)$/i);
      if (!m) {
        // Dictado: «número uno, los 49ers…», «en el tercero los Bears…».
        const w = line.match(/^(?:(?:en\s+)?el\s+|n[uú]mero\s+|puesto\s+)?(uno|primero|dos|segundo|tres|tercero|cuatro|cuarto|cinco|quinto|seis|sexto|siete|s[eé]ptimo|ocho|octavo|nueve|noveno|diez|d[eé]cimo)\b[\s,.:;\-–—]*(?:lugar\s+|puesto\s+)?(.+)$/i);
        if (w) m = [line, String(SPANISH_NUMBERS[norm(w[1])]), w[2]];
      }
      const rank = m ? Number(m[1]) : 0;
      // «10.», «#3», «2)» abren puesto siempre. Un número sin signo o en palabras
      // («Cuatro triunfos seguidos…», «3 victorias…») solo si el equipo va justo
      // detrás: si no, es otra línea de la explicación (17 dic). Un equipo nombrado
      // muy adentro de la frase no es el del puesto («…tras ganar en Jacksonville»).
      const strong = /^(?:#|n\.?\s*[ºo°]?\s*|n[uú]mero\s+|el\s+)?\d{1,2}\s*[.)\-–—:º°](?!\d)/i.test(line);
      let found = rank ? findTeam(m[2], index) : null;
      if (found && found.at > (strong ? 32 : 6)) found = null;
      // Dentro de una explicación, un número sin equipo detrás no pisa un puesto ya leído.
      if (rank >= 1 && rank <= 10 && (strong || found) && !(current && !found && slots[rank - 1])) {
        const rest = m[2];
        let frase = rankTail(found ? afterTeam(rest, found.key) : rest);
        frase = frase.charAt(0).toUpperCase() + frase.slice(1);
        current = {rank, id: found?.id || '', raw: rest, frase, texto: [frase].filter(Boolean)};
        slots[rank - 1] = current;
        outro = false;
      } else if (outro) continue;
      else if (current && (heading || RANK_OUTRO.test(line))) { current = null; outro = true; }
      else if (current) current.texto.push(line);
      else if (!heading && !/power ?rank/i.test(line) && !RANK_LABEL.test(line)) intro.push(line);
    }
    const teams = Array.from({length: 10}, (_, i) => {
      const s = slots[i];
      if (!s) return null;
      const texto = withoutMoveSentences(s.texto.join('\n\n'));
      return {id: s.id, frase: oneLine(withoutMoveSentences(s.frase), NO_MAX) || firstSentence(texto), texto, raw: s.raw};
    });
    return {kind, sport, edition: edition(text), teams, intro: intro.join('\n\n'), guided: true};
  }
  const lines = text.split(/\n/).map(l => l.trim());
  let title = lines.find(Boolean) || '';
  let rest = lines.slice(lines.indexOf(title) + 1).join('\n').trim();
  // Una primera línea larga no es un título: es el primer párrafo (no es un tope).
  if (!rest || title.length > 160) {
    const s = sentences(text);
    title = s[0] || title; rest = s.slice(1).join(' ') || text;
  }
  title = title.replace(/^(?:voy a (?:subir|publicar)|quiero (?:subir|publicar))\s*(?:una|la|el)?\s*(?:noticia|nota|opini[oó]n)?\s*(?:de|sobre)?\s*[:,-]?\s*/i, '').replace(/[.:;,]+$/, '');
  const paragraphs = rest.split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean);
  const body = paragraphs.map(p => /^##\s+/.test(p) ? {tipo: 'subtitulo', texto: p.replace(/^##\s+/, '')} : {tipo: 'parrafo', texto: p});
  const allSentences = paragraphs.filter(p => !/^##/.test(p)).flatMap(sentences);
  // Sin modelo, las ideas son frases del propio admin: no hay nada inventado, así que
  // salen hasta 6 aunque el texto sea corto.
  let puntos = keyIdeas(paragraphs.filter(p => !/^##/.test(p)), MAX_IDEAS);
  if (puntos.length < 2) puntos = allSentences.slice(0, MAX_IDEAS).map(s => ideaText(s));
  return {kind, sport: guessSport(text), title: oneLine(title, NO_MAX), summary: allSentences[0] || '', body, puntos, guided: true};
}

/* «Dejarla como la escribí»: el texto de la nota son las palabras del
 * administrador; Claude solo pone título, frases del carrusel y textos de redes. */
function keepWords(raw, texto) {
  if (!raw) return raw;
  const out = {...raw};
  if (raw.kind === 'power_rankings') {
    const mine = guided(texto, raw.sport === 'champions' ? 'power_rankings_champions' : 'power_rankings_nfl');
    out.teams = (raw.teams || []).map((t, i) => {
      const own = mine.teams[i];
      return own && own.id && String(own.id) === String(t?.id) && own.texto ? {...t, texto: own.texto} : t;
    });
    return out;
  }
  let paragraphs = texto.split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean);
  const first = paragraphs[0] || '';
  if (paragraphs.length > 1 && (norm(first) === norm(raw.title) || (first.length <= 120 && !/[.!?…]$/.test(first)))) paragraphs = paragraphs.slice(1);
  out.body = paragraphs.map(p => /^##\s+/.test(p) ? {tipo: 'subtitulo', texto: p.replace(/^##\s+/, '')} : {tipo: 'parrafo', texto: p});
  return out;
}

/* Paquete completo, venga de Claude o del modo guiado. */
function normalize(raw) {
  const kind = ['power_rankings', 'noticia', 'opinion'].includes(raw?.kind) ? raw.kind : 'noticia';
  const pkg = {kind, missing: [], guided: Boolean(raw?.guided), respaldo: typeof raw?.respaldo === 'string' ? raw.respaldo : '', author: oneLine(state.author || state.name, 80)};
  if (kind === 'power_rankings') {
    pkg.sport = raw.sport === 'champions' ? 'champions' : 'nfl';
    const list = state.teams[pkg.sport];
    const byId = new Map(list.map(t => [String(t.id), t]));
    const current = pkg.sport === 'champions' ? state.estado?.champions : state.estado?.nfl;
    const previous = (current?.team_ids || []).map(String);
    pkg.expected = pkg.sport === 'champions' ? current?.id || null : current?.updated_at || null;
    pkg.season = current?.season || '2026/27';
    const src = Array.isArray(raw.teams) ? raw.teams : [];
    const missingRanks = [], unknown = [];
    pkg.teams = Array.from({length: 10}, (_, i) => {
      const t = src[i];
      const team = t && byId.get(String(t.id));
      if (!t) missingRanks.push(i + 1);
      else if (!team) unknown.push((i + 1) + '.º («' + oneLine(t.raw || t.id, 40) + '»)');
      const prev = team ? previous.indexOf(String(team.id)) : -1;
      return {id: team?.id || '', name: team?.name || '', logo: team?.logo || '',
        frase: oneLine(t?.frase || '', NO_MAX), texto: clean(t?.texto || t?.frase || '', NO_MAX),
        move: !team ? 0 : !previous.length ? 0 : prev < 0 ? 'new' : prev - i};
    });
    const ids = pkg.teams.map(t => t.id).filter(Boolean);
    if (new Set(ids).size !== ids.length) pkg.missing.push('Hay un equipo repetido en el ranking.');
    if (missingRanks.length) pkg.missing.push('Faltan los puestos ' + missingRanks.join(', ') + '.');
    if (unknown.length) pkg.missing.push('No reconozco el equipo del ' + unknown.join(', ') + '. Escríbelo con su nombre o su ciudad.');
    pkg.edition = oneLine(raw.edition, 60) || edition(state.texto);
    const label = pkg.sport === 'champions' ? 'Champions' : 'NFL';
    pkg.title = oneLine(raw.title, NO_MAX) && !raw.guided ? oneLine(raw.title, NO_MAX) : 'Power Rankings ' + label + (pkg.edition ? ' · ' + pkg.edition : '');
    pkg.kicker = oneLine(raw.kicker, 40) || 'Power Rankings ' + label;
    pkg.intro = clean(raw.intro, NO_MAX);
    const top3 = pkg.teams.slice(0, 3).map(t => t.name).filter(Boolean);
    pkg.summary = oneLine(raw.summary, NO_MAX) || (top3.length === 3 ? `${top3[0]} manda; ${top3[1]} y ${top3[2]} completan el podio.` : 'Los diez mejores de la semana, según CAM Sports.');
    // El cierre del carrusel, como en las publicaciones de los admins (17 dic).
    pkg.pregunta = '¿Los quieres conocer de lleno?';
    pkg.category = pkg.sport === 'champions' ? 'Fútbol' : 'NFL';
  } else {
    pkg.title = oneLine(raw.title, NO_MAX);
    if (pkg.title.length < 5) pkg.missing.push('Falta el título.');
    pkg.kicker = oneLine(raw.kicker, 40) || (kind === 'opinion' ? 'Opinión' : ''); // la sección de una noticia, abajo
    pkg.summary = oneLine(raw.summary, NO_MAX);
    pkg.body = (Array.isArray(raw.body) ? raw.body : []).map(b => ({tipo: b.tipo === 'subtitulo' ? 'subtitulo' : 'parrafo', texto: clean(b.texto, NO_MAX)})).filter(b => b.texto);
    if (!pkg.body.length) pkg.missing.push('Falta el texto de la nota.');
    const ideas = [];
    for (const p of Array.isArray(raw.puntos) ? raw.puntos : []) {
      const t = ideaText(typeof p === 'string' ? p : p?.texto);
      if (t && !ideas.some(x => norm(x) === norm(t))) ideas.push(t);
    }
    // Si el modelo se quedó corto (o quitó alguna por inventada), se completan con
    // frases de la nota hasta las que pide el largo del texto.
    pkg.puntos = withKeyIdeas(ideas.length >= 2 ? ideas : [], pkg.body, ideasFor(state.texto));
    pkg.pregunta = oneLine(raw.pregunta, NO_MAX) || (kind === 'opinion' ? '¿Estás de acuerdo?' : '¿Tú qué opinas?');
    const said = state.texto + '\n' + pkg.title;
    if (kind === 'opinion') {
      const model = OPINION_SPORTS.some(([v]) => v === raw.sport) ? raw.sport : '';
      const sport = pickSport(model, said);
      pkg.sport = OPINION_SPORTS.some(([v]) => v === sport) ? sport : (model || 'nfl');
      pkg.artSport = sport; // de básquetbol no hay Opiniones: al menos que el icono no lleve otro balón
    } else {
      const model = Object.keys(SPORT_CATEGORY).find(k => SPORT_CATEGORY[k] === raw.category) || '';
      // «Picks» es una sección, no un deporte: se respeta.
      pkg.category = raw.category === 'Picks' ? 'Picks' : SPORT_CATEGORY[pickSport(model, said)];
      if (pkg.category === 'Picks') pkg.artSport = readSport(said).sport;
      if (!pkg.kicker) pkg.kicker = pkg.category;
    }
    if (!pkg.summary) pkg.summary = sentences(pkg.body.find(b => b.tipo === 'parrafo')?.texto || '')[0] || '';
  }
  pkg.escena = oneLine(raw.escena, 400);
  pkg.texts = socialTexts(pkg, raw);
  return pkg;
}
function hashtags(pkg) {
  const tags = ['#CAMSports'];
  if (pkg.kind === 'power_rankings') tags.push('#PowerRankings', pkg.sport === 'champions' ? '#ChampionsLeague' : '#NFL');
  else if ((pkg.category || pkg.sport) === 'Fútbol' || pkg.sport === 'futbol') tags.push('#Fútbol');
  else tags.push('#NFL');
  return tags.join(' ');
}
function socialTexts(pkg, raw) {
  const withSite = (t, max) => {
    let text = clean(t, max);
    if (!/camsports\.github\.io/i.test(text)) text = text.replace(/\s*$/, '') + '\n\n👉 Lee todo en ' + SITE;
    if (!/#CAMSports/i.test(text)) text += '\n\n' + hashtags(pkg);
    return text;
  };
  const podium = pkg.kind === 'power_rankings' ? pkg.teams.slice(0, 3).map((t, i) => (i + 1) + '. ' + (t.name || '…')).join('\n') : '';
  const x = oneLine(raw?.x, 200) || (pkg.kind === 'power_rankings' ? pkg.title + '\n' + podium : pkg.title);
  const ig = raw?.instagram || (pkg.kind === 'power_rankings'
    ? pkg.title + '\n\n' + podium + '\n\n' + pkg.pregunta + ' Deja tu Take en CAM Sports.'
    : pkg.title + '\n\n' + pkg.summary + '\n\n' + pkg.pregunta);
  const tt = raw?.tiktok || (pkg.kind === 'power_rankings' ? pkg.title + ' 🔥 ' + pkg.pregunta : pkg.title + ' — ' + pkg.pregunta);
  return {twitter: clean(x, 230) + '\n\n{enlace}', instagram: withSite(ig, 2000), tiktok: withSite(tt, 2000)};
}

/* ---------- 3. Vista previa ---------- */
let renderTimer = 0, renderToken = 0;
function scheduleRender() { clearTimeout(renderTimer); renderTimer = setTimeout(renderSlides, 450); }
async function renderSlides() {
  const pkg = state.pkg; if (!pkg) return;
  const token = ++renderToken;
  const strip = $('#rdStrip'), coverImg = $('#rdCoverImg');
  try {
    const wrong = pkg.kind === 'partido' ? Partido.problem(pkg) : '';
    if (wrong) throw Error(wrong);
    await Slides.prepare(pkg);
    if (token !== renderToken) return;
    // Las de la vista previa son las que se guardan con «Guardar las fotos»: la misma calidad que las publicadas.
    const toUrl = cv => new Promise(res => cv.toBlob(b => res(b ? URL.createObjectURL(b) : cv.toDataURL('image/jpeg', .95)), 'image/jpeg', .95));
    const cover = await toUrl(Slides.cover(pkg, artSource()));
    const list = await Promise.all(Slides.carousel(pkg, state.format, artSource()).map(toUrl));
    if (token !== renderToken) return;
    [state.coverUrl, ...state.thumbs[state.format]].forEach(u => u && u.startsWith('blob:') && URL.revokeObjectURL(u));
    state.coverUrl = cover; state.thumbs[state.format] = list;
    if (coverImg) coverImg.src = cover;
    if (strip) strip.replaceChildren(...list.map((src, i) => h('button', {type: 'button', class: 'rd-slide rd-slide-' + state.format, onclick: () => openViewer(i)},
      h('img', {src, alt: 'Foto ' + (i + 1) + ' de ' + list.length, loading: 'lazy'}))));
    const count = $('#rdSlideCount'); if (count) count.textContent = list.length + ' fotos';
  } catch (e) {
    if (strip) strip.replaceChildren(notice(friendly(e, 'No pude dibujar las fotos.'), 'error'));
  }
}
function field(label, input, help) {
  const id = input.id || ('rd' + Math.random().toString(36).slice(2, 8));
  input.id = id;
  return h('div', {class: 'rd-field'}, h('label', {for: id}, label), input, help ? h('p', {class: 'rd-help'}, help) : null);
}
function bind(input, apply, rerender = true) {
  input.addEventListener('input', () => { apply(input.value); if (rerender) scheduleRender(); });
  return input;
}
function teamOptions(sport, selected) {
  return [h('option', {value: ''}, 'Elige equipo'), ...state.teams[sport].map(t => h('option', {value: t.id, selected: String(t.id) === String(selected)}, t.name))];
}
function rankingEditor(pkg) {
  const rows = pkg.teams.map((t, i) => {
    const select = h('select', {'aria-label': 'Equipo del puesto ' + (i + 1), onchange: () => {
      const team = state.teams[pkg.sport].find(x => String(x.id) === select.value);
      Object.assign(pkg.teams[i], {id: team?.id || '', name: team?.name || '', logo: team?.logo || ''});
      recomputeMoves(pkg); scheduleRender();
    }}, teamOptions(pkg.sport, t.id));
    const texto = bind(h('textarea', {rows: i < 3 ? 4 : 3, class: 'rd-rank-why', 'aria-label': 'Explicación del puesto ' + (i + 1),
      placeholder: i < 3 ? 'Sale en su foto y en la nota' : 'Sale en la nota'}),
      v => { pkg.teams[i].texto = v; pkg.teams[i].frase = firstSentence(v); }, i < 3);
    texto.value = t.texto || t.frase || '';
    return h('li', {class: 'rd-rank-row'},
      h('span', {class: 'rd-rank-n', 'aria-hidden': 'true'}, String(i + 1)),
      h('div', null, select, texto));
  });
  return h('ol', {class: 'rd-rank-list'}, rows);
}
function recomputeMoves(pkg) {
  const current = pkg.sport === 'champions' ? state.estado?.champions : state.estado?.nfl;
  const previous = (current?.team_ids || []).map(String);
  pkg.teams.forEach((t, i) => { const prev = previous.indexOf(String(t.id)); t.move = !t.id || !previous.length ? 0 : prev < 0 ? 'new' : prev - i; });
}
// Cada idea en un cuadro que crece con el texto (en el teléfono se lee entera); una
// idea es una sola frase, así que Intro no salta de línea.
function fitIdea(box) {
  if (!box.isConnected || !box.offsetParent) return; // oculto: se ajusta al escribir
  box.style.height = 'auto'; box.style.height = (box.scrollHeight + 2) + 'px';
}
window.addEventListener('resize', () => document.querySelectorAll('.rd-idea').forEach(fitIdea), {passive: true});
function ideaBox(pkg, i) {
  const box = bind(h('textarea', {rows: 1, class: 'rd-idea', placeholder: i >= 2 ? 'Opcional' : ''}),
    v => { pkg.puntos[i] = v.replace(/\s*\n+\s*/g, ' '); pkg.puntos = Array.from(pkg.puntos, x => x || ''); fitIdea(box); });
  box.value = pkg.puntos[i] || '';
  box.addEventListener('keydown', ev => { if (ev.key === 'Enter') ev.preventDefault(); });
  requestAnimationFrame(() => fitIdea(box));
  return box;
}
function bodyText(pkg) { return pkg.body.map(b => b.tipo === 'subtitulo' ? '## ' + b.texto : b.texto).join('\n\n'); }
function parseBodyText(text) {
  return text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => /^##\s+/.test(p) ? {tipo: 'subtitulo', texto: p.replace(/^##\s+/, '')} : {tipo: 'parrafo', texto: p});
}
function xCount(text) { return text.replace('{enlace}', 'x'.repeat(23)).length; }
async function showPreview() {
  const pkg = state.pkg;
  // El icono es de esta nota: al volver y preparar otro texto no se queda el anterior.
  const artKey = [pkg.kind, artSport(pkg), state.texto].join('|');
  if (state.artKey !== artKey) { state.artKey = artKey; state.artRun = (state.artRun || 0) + 1; state.art = null; state.artStatus = 'idle'; state.artError = ''; state.artTurn = 0; state.useArt = true; }
  state.thumbs = {post: [], tiktok: []};
  const redes = state.estado?.redes || {};
  const socialOn = Boolean(redes.activas && redes.clave_buffer);
  const connected = new Set((redes.canales || []).filter(c => c.conectado).map(c => c.network));

  const web = h('section', {class: 'rd-card'},
    h('h2', null, 'La nota en la web'),
    h('img', {id: 'rdCoverImg', class: 'rd-cover', alt: 'Portada de la nota', src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'}),
    h('div', {id: 'rdArtBar', class: 'rd-art-bar', role: 'status'}),
    field('Título', bind(h('input', {id: 'rdTitle', value: pkg.title}), v => { pkg.title = v; pkg.titleTouched = true; })),
    ...(pkg.kind === 'partido' ? [
      field('Frase del título (opcional)', bind(h('input', {value: pkg.headline, placeholder: 'Con diez, y ni lo notó'}), v => { pkg.headline = v; syncPartido(pkg); }))] : []),
    pkg.kind === 'power_rankings' ? field(pkg.sport === 'champions' ? 'Jornada' : 'Semana', bind(h('input', {value: pkg.edition, maxlength: 60, placeholder: pkg.sport === 'champions' ? 'Jornada 6' : 'Semana 14'}), v => { pkg.edition = v; }), 'Así sale en la portada del carrusel y en el ranking de la web.') : null,
    field('Entradilla', bind(h('textarea', {rows: 2}), v => { pkg.summary = v; }), null),
    pkg.kind === 'noticia' ? field('Sección', h('select', {onchange: ev => { pkg.category = ev.target.value; sportChanged(pkg); }}, CATEGORIES.map(c => h('option', {value: c, selected: c === pkg.category}, c)))) : null,
    pkg.kind === 'opinion' ? field('Deporte', h('select', {onchange: ev => { pkg.sport = ev.target.value; sportChanged(pkg); }}, OPINION_SPORTS.map(([v, l]) => h('option', {value: v, selected: v === pkg.sport}, l)))) : null,
    pkg.kind === 'power_rankings' || pkg.kind === 'partido'
      ? field('Entrada (opcional)', bind(h('textarea', {rows: 3}), v => { pkg.intro = v; }, false))
      : h('details', {class: 'rd-body-details'}, h('summary', null, 'Texto completo de la nota'),
          bind(h('textarea', {rows: 12, 'aria-label': 'Texto completo de la nota'}), v => { pkg.body = parseBodyText(v); }, false),
          h('p', {class: 'rd-help'}, 'Un párrafo por bloque. Un subtítulo empieza por «## ».'),
          writer() ? improveBox(() => bodyText(pkg), v => { pkg.body = parseBodyText(v); const ta = web.querySelector('.rd-body-details textarea'); if (ta) ta.value = v; scheduleRender(); }, 'nota') : null));
  web.querySelectorAll('textarea')[0].value = pkg.summary;
  if (pkg.kind === 'power_rankings' || pkg.kind === 'partido') web.querySelectorAll('textarea')[1].value = pkg.intro || '';
  else web.querySelector('.rd-body-details textarea').value = bodyText(pkg);

  const content = pkg.kind === 'partido' ? partidoEditor(pkg) : pkg.kind === 'power_rankings'
    ? h('section', {class: 'rd-card'}, h('h2', null, 'Los diez del ranking'),
        h('p', {class: 'rd-help'}, 'La explicación del 1, el 2 y el 3 sale en su foto; la de los diez, en la nota. Las flechas se calculan con el ranking vigente.'),
        rankingEditor(pkg))
    : h('section', {class: 'rd-card'}, h('h2', null, 'Ideas del carrusel'),
        h('p', {class: 'rd-help'}, 'Salen solas de tu texto: una por foto, de 2 a 6. Cámbialas si quieres; la que dejes vacía no sale.'),
        ...Array.from({length: MAX_IDEAS}, (_, i) => field('Idea ' + (i + 1), ideaBox(pkg, i))));
  const question = field(pkg.kind === 'partido' ? 'Pregunta del final (sale en la pizarra)' : 'Pregunta del cierre', bind(h('input', {value: pkg.pregunta}), v => { pkg.pregunta = v; }));
  content.append(question);

  const tabs = h('div', {class: 'rd-tabs', role: 'tablist'},
    [['post', 'Instagram 4:5'], ['tiktok', 'TikTok 9:16']].map(([f, label]) => h('button', {type: 'button', role: 'tab', 'aria-selected': String(state.format === f), class: 'rd-tab',
      onclick: ev => { state.format = f; tabs.querySelectorAll('.rd-tab').forEach(t => t.setAttribute('aria-selected', String(t === ev.currentTarget))); renderSlides(); }}, label)));
  const carousel = h('section', {class: 'rd-card'},
    h('div', {class: 'rd-row-between'}, h('h2', null, 'Carrusel'), h('span', {id: 'rdSlideCount', class: 'rd-muted'}, '')),
    tabs,
    h('div', {id: 'rdStrip', class: 'rd-strip', 'aria-label': 'Fotos del carrusel'}, h('p', {class: 'rd-muted'}, 'Dibujando las fotos…')),
    h('p', {class: 'rd-help'}, 'Toca una foto para verla grande. Se actualizan solas al cambiar los textos.'),
    h('div', {class: 'rd-actions rd-actions-wrap'},
      h('button', {type: 'button', id: 'rdSaveSlides', class: 'rd-button', onclick: () => saveCarousel($('#rdSaveOut'))}, 'Guardar las fotos')),
    h('div', {id: 'rdSaveOut', class: 'rd-save-status', role: 'status'}));

  // Un texto que tocó el admin ya no se rehace solo (notas del partido).
  const touched = net => { (pkg.touched = pkg.touched || {})[net] = true; };
  const xCounter = h('span', {class: 'rd-counter'});
  const xArea = h('textarea', {rows: 4});
  const updateX = () => { const n = xCount(xArea.value); xCounter.textContent = n + ' / 280'; xCounter.classList.toggle('rd-over', n > 280); };
  xArea.value = pkg.texts.twitter; xArea.addEventListener('input', () => { pkg.texts.twitter = xArea.value; touched('twitter'); updateX(); }); updateX();
  // Instagram y TikTok: contador con el límite de cada red (como el de X).
  const netArea = (net, rows) => {
    const area = h('textarea', {rows}), counter = h('span', {class: 'rd-counter'});
    const update = () => { const n = area.value.length; counter.textContent = n.toLocaleString('es-MX') + ' / ' + NET_MAX[net].toLocaleString('es-MX'); counter.classList.toggle('rd-over', n > NET_MAX[net]); };
    area.value = pkg.texts[net]; area.addEventListener('input', () => { pkg.texts[net] = area.value; touched(net); update(); }); update();
    return {area, counter, update};
  };
  const ig = netArea('instagram', 7), tt = netArea('tiktok', 5);
  const igArea = ig.area, ttArea = tt.area;
  const better = (area, net, after) => writer() ? improveBox(() => area.value, v => { area.value = v; pkg.texts[net] = v; touched(net); if (after) after(); }, net) : null;
  const texts = h('section', {class: 'rd-card'},
    h('h2', null, 'Textos para cada red'),
    h('div', {class: 'rd-field'}, h('div', {class: 'rd-row-between'}, h('label', {for: 'rdTextX'}, 'X'), xCounter), Object.assign(xArea, {id: 'rdTextX'}),
      h('p', {class: 'rd-help'}, '«{enlace}» se cambia solo por el enlace de la nota.'), better(xArea, 'twitter', updateX)),
    h('div', {class: 'rd-field'}, h('div', {class: 'rd-row-between'}, h('label', {for: 'rdTextIg'}, 'Instagram'), ig.counter), Object.assign(igArea, {id: 'rdTextIg'})), better(igArea, 'instagram', ig.update),
    h('div', {class: 'rd-field'}, h('div', {class: 'rd-row-between'}, h('label', {for: 'rdTextTt'}, 'TikTok'), tt.counter), Object.assign(ttArea, {id: 'rdTextTt'})), better(ttArea, 'tiktok', tt.update));

  const nets = h('div', {class: 'rd-nets'}, NETWORKS.map(([key, label, detail]) => {
    const available = socialOn && connected.has(key);
    if (!available) state.networks[key] = false;
    return h('label', {class: 'rd-net' + (available ? '' : ' rd-net-off')},
      h('input', {type: 'checkbox', checked: available && state.networks[key], disabled: !available, onchange: ev => { state.networks[key] = ev.target.checked; }}),
      h('span', null, h('strong', null, label), h('small', null, available ? detail : 'sin conectar')));
  }));
  const at = h('input', {type: 'datetime-local', 'aria-label': 'Fecha y hora de las redes', hidden: state.when !== 'later', value: state.at, onchange: ev => { state.at = ev.target.value; }});
  const whenGroup = h('div', {class: 'rd-when', role: 'radiogroup', 'aria-label': 'Cuándo salen las redes'},
    h('label', null, h('input', {type: 'radio', name: 'rdWhen', value: 'now', checked: state.when === 'now', onchange: () => { state.when = 'now'; at.hidden = true; }}),
      h('span', null, 'Ahora', h('small', null, 'La web y las redes al momento.'))),
    h('label', null, h('input', {type: 'radio', name: 'rdWhen', value: 'later', checked: state.when === 'later', onchange: () => { state.when = 'later'; at.hidden = false; at.focus(); }}),
      h('span', null, 'Programar las redes', h('small', null, 'La web sale ahora.'))),
    at);
  pkg.paintTexts = () => { xArea.value = pkg.texts.twitter; updateX(); igArea.value = pkg.texts.instagram; ig.update(); ttArea.value = pkg.texts.tiktok; tt.update(); };
  const where = h('section', {class: 'rd-card'},
    h('h2', null, 'Dónde y cuándo'),
    h('p', {class: 'rd-help'}, 'La web siempre. Las redes que marques:'),
    nets,
    socialOn ? h('p', {class: 'rd-help'}, NO_SONG) : null,
    socialOn ? null : notice('Las redes no están conectadas. Conecta Buffer en «Conexiones» para que salgan solas; mientras, puedes guardar las fotos y subirlas a mano.', 'warn'),
    whenGroup);

  const status = h('div', {class: 'rd-form-status', role: 'status'});
  const publishButton = h('button', {type: 'button', class: 'rd-button rd-primary', onclick: () => publish(status, publishButton)}, 'Publicar');
  const bar = h('div', {class: 'rd-bar'},
    h('button', {type: 'button', class: 'rd-button', onclick: () => { state.pkg = null; showCompose(); }}, 'Volver'),
    publishButton);

  show(h('div', {class: 'rd-steps', 'aria-label': 'Pasos'}, h('span', {class: 'rd-step-done'}, '1 · Lo que dijiste'), h('span', {class: 'rd-step-now'}, '2 · Revisa'), h('span', null, '3 · Publica')),
    pkg.respaldo ? notice(pkg.respaldo, 'info') : pkg.guided ? notice('Preparado en modo guiado. Revisa los textos: con Cloudflare (gratis) conectado salen redactados.', 'info') : null,
    web, carousel, content, texts, where, status, bar);
  paintArtBar();
  if (!state.photo && !state.art && state.artStatus !== 'loading') generateArt();
  renderSlides();
}
function paintArtBar() {
  const bar = $('#rdArtBar');
  if (!bar) return;
  const button = (label, onclick, cls = 'rd-link') => h('button', {type: 'button', class: cls, onclick}, label);
  let content;
  if (state.photo && state.pkg?.kind !== 'partido') content = [h('span', null, 'De fondo va tu foto.')];
  else if (state.pkg?.kind === 'power_rankings') content = [h('span', null, 'El ranking lleva los escudos de los equipos: no usa icono.')];
  else if (state.pkg?.kind === 'partido') content = [h('span', null, 'En la web, la portada es la cancha con las notas. En las redes, la primera foto es el resultado, con tres notas sin nombre.')];
  else if (state.artStatus === 'loading') content = [h('span', {class: 'rd-spinner', 'aria-hidden': 'true'}), h('span', null, 'Dibujando el icono… (unos segundos)')];
  else if (state.artStatus === 'error') content = [h('span', {class: 'rd-art-error'}, state.artError || 'No se pudo dibujar el icono.'), ' ', button('Reintentar', generateArt)];
  else if (state.art) content = [
    h('span', null, !state.useArt ? 'Sin icono.' : state.art.ai ? 'Lo dibujó la IA: míralo bien antes de publicar.' : (state.art.note ? state.art.note + ' ' : '') + 'Icono de CAM Sports en la portada.'), ' ',
    state.useArt ? button('Otro icono', generateArt) : null,
    button(state.useArt ? 'Quitarlo' : 'Ponerlo', () => { state.useArt = !state.useArt; paintArtBar(); renderSlides(); })];
  else content = [button('Dibujar icono', generateArt)];
  bar.replaceChildren(...content.filter(Boolean));
}
/* Las medidas del icono, siempre las mismas (21 dic): lo que llega del modelo cambia de
 * azul, de dorado y de tamaño, y a veces queda descentrado. Aquí se pasa a los dos
 * colores de la casa, se quitan motas y se centra ocupando el 78 % del cuadro. */
const ICON = {navy: [2, 27, 67], gold: [250, 188, 85], size: 1024, fill: .78};
const ICON_BG = 'rgb(' + ICON.navy.join(',') + ')';
function normalizeIcon(img) {
  const S = ICON.size, make = () => { const cv = document.createElement('canvas'); cv.width = cv.height = S; return cv; };
  const src = make(), x = src.getContext('2d', {willReadFrequently: true});
  const side = Math.min(img.width, img.height);
  x.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
  const data = x.getImageData(0, 0, S, S), d = data.data;
  // Dorado − azul: el fondo queda en negativo y el dibujo en positivo, sea cual sea el tono.
  const warm = i => (d[i] + d[i + 1]) / 2 - d[i + 2] * .35;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) hist[Math.max(0, Math.min(255, Math.round(warm(i))))]++;
  let low = 0, high = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= S * S * .2) { low = v; break; } }
  acc = 0;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= S * S * .03) { high = v; break; } }
  if (high - low < 40) return null; // sin dibujo claro
  // Solo dos colores: el corte va donde hay menos píxeles, para que un tono intermedio
  // (una cruz más oscura dentro del dorado) quede entero de un lado y no a manchas.
  let cut2 = .5, least = Infinity;
  for (let q = .3; q <= .72; q += .02) {
    let around = 0;
    for (let v = Math.round(low + (high - low) * (q - .05)); v <= low + (high - low) * (q + .05); v++) around += hist[Math.max(0, Math.min(255, v))];
    if (around < least * .98) { least = around; cut2 = q; }
  }
  const on = new Uint8Array(S * S);
  let count = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const t = Math.max(0, Math.min(1, ((warm(i) - low) / (high - low) - cut2 + .06) / .12));
    for (let k = 0; k < 3; k++) d[i + k] = Math.round(ICON.gold[k]);
    d[i + 3] = Math.round(t * 255);
    if (t > .5) { on[p] = 1; count++; }
  }
  // Motas sueltas fuera, y la caja de lo que queda.
  const stack = new Int32Array(S * S), min = S * S * .0004;
  let l = S, r = 0, t = S, b = 0;
  for (let p = 0; p < on.length; p++) {
    if (on[p] !== 1) continue;
    let n = 0, head = 0, pl = S, pr = 0, pt = S, pb = 0;
    stack[n++] = p; on[p] = 2;
    while (head < n) {
      const q = stack[head++], qx = q % S, qy = (q - qx) / S;
      if (qx < pl) pl = qx; if (qx > pr) pr = qx; if (qy < pt) pt = qy; if (qy > pb) pb = qy;
      if (qx > 0 && on[q - 1] === 1) { on[q - 1] = 2; stack[n++] = q - 1; }
      if (qx < S - 1 && on[q + 1] === 1) { on[q + 1] = 2; stack[n++] = q + 1; }
      if (qy > 0 && on[q - S] === 1) { on[q - S] = 2; stack[n++] = q - S; }
      if (qy < S - 1 && on[q + S] === 1) { on[q + S] = 2; stack[n++] = q + S; }
    }
    if (n < min) {
      for (let k = 0; k < n; k++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = stack[k] % S + dx, ny = Math.floor(stack[k] / S) + dy;
        if (nx >= 0 && nx < S && ny >= 0 && ny < S && on[ny * S + nx] === 0 || nx === stack[k] % S && ny === Math.floor(stack[k] / S)) d[(ny * S + nx) * 4 + 3] = 0;
      }
      count -= n; continue;
    }
    if (pl < l) l = pl; if (pr > r) r = pr; if (pt < t) t = pt; if (pb > b) b = pb;
  }
  if (r <= l || b <= t) return null;
  x.putImageData(data, 0, 0);
  const w = r - l + 1, hh = b - t + 1, k = S * ICON.fill / Math.max(w, hh);
  const icon = make(), o = icon.getContext('2d');
  o.fillStyle = ICON_BG; o.fillRect(0, 0, S, S);
  o.imageSmoothingQuality = 'high';
  o.drawImage(src, l, t, w, hh, (S - w * k) / 2, (S - hh * k) / 2, w * k, hh * k);
  // Cortado por el borde, casi vacío o casi lleno: no sirve de portada.
  // Trazos finos (letras, líneas de un campo): se comen al encoger el dibujo 7 px.
  let solid = 0;
  const q = 7;
  for (let y = q; y < S - q; y++) for (let xx = q; xx < S - q; xx++) { const p = y * S + xx; if (on[p] === 2 && on[p - q] === 2 && on[p + q] === 2 && on[p - q * S] === 2 && on[p + q * S] === 2) solid++; }
  const thick = solid / Math.max(1, count);
  const edge = 3, cut = l < edge || t < edge || r > S - 1 - edge || b > S - 1 - edge, share = count / (S * S);
  return {icon, good: !cut && share > .04 && share < .6 && thick > .6, thick};
}
// El deporte de la publicación, para que el balón sea el suyo.
const artSport = pkg => pkg.artSport || (pkg.kind === 'noticia' ? Object.keys(SPORT_CATEGORY).find(k => SPORT_CATEGORY[k] === pkg.category) : pkg.sport) || 'general';
// El admin corrige el deporte: el icono se vuelve a dibujar con su balón.
function sportChanged(pkg) {
  const before = state.artSport;
  pkg.artSport = '';
  if (!state.photo && state.useArt && before && !sameBall(before, artSport(pkg))) { state.artTurn = Math.max(0, (state.artTurn || 1) - 1); generateArt(); }
}
function loadImage(src) {
  return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(Error('El icono llegó dañado. Prueba otro.')); img.src = src; });
}
/* El icono de la nota lo dibuja la página (21 dic, cam-redaccion-iconos.js): la idea sale
 * del título y la entradilla, con el balón de su deporte. El modelo gratis no es de fiar
 * para la primera portada (balón de otro deporte, flechas al revés, letras inventadas):
 * queda como un dibujo más al final de «Otro icono». */
async function generateArt() {
  const pkg = state.pkg;
  if (!pkg || pkg.kind === 'power_rankings' || pkg.kind === 'partido' || state.artStatus === 'loading') return;
  state.artStatus = 'loading'; state.artError = ''; paintArtBar();
  const sport = artSport(pkg), run = state.artRun = (state.artRun || 0) + 1;
  const {dibujos} = Icons.idea(pkg), list = state.estado?.imagenes ? [...dibujos, 'ia'] : dibujos;
  const turn = (state.artTurn = (state.artTurn || 0) + 1) - 1, pick = list[turn % list.length];
  const house = async name => normalizeIcon(await Icons.dibujar(name, sport));
  let art = null, note = '';
  try {
    if (pick === 'ia') {
      try {
        const out = await callFunction({accion: 'ilustrar', escena: pkg.escena, sport, kind: pkg.kind, title: pkg.title});
        art = out.icono ? normalizeIcon(await loadImage(out.icono)) : null;
        if (art?.good) art.ai = true;
        else { art = null; note = 'La IA no dibujó nada que sirva.'; }
      } catch (e) {
        note = friendly(e, 'La IA no respondió.');
        if (e.status === 409) refreshEstado().catch(() => {});
      }
    }
    if (!art) art = await house(pick === 'ia' ? dibujos[0] : pick);
    if (run !== state.artRun) return; // ya se dibuja el de otra nota
    state.art = {icon: art.icon, bg: ICON_BG, ai: Boolean(art.ai), name: art.ai ? 'ia' : pick === 'ia' ? dibujos[0] : pick, note};
    state.useArt = true; state.artStatus = 'ready';
  } catch (e) {
    if (run !== state.artRun) return;
    state.artStatus = 'error'; state.artError = friendly(e, 'No se pudo dibujar el icono.');
  }
  state.artSport = sport;
  // Cambió el deporte mientras se dibujaba: otro, con el balón bueno.
  if (!sameBall(sport, artSport(pkg))) { state.artTurn = turn; return generateArt(); }
  paintArtBar(); renderSlides();
}
/* Guardar las fotos del carrusel (17 dic): «Guardar imágenes» desde la hoja de
 * compartir del teléfono (todas de una vez); si el navegador no deja, se descargan
 * una por una. Usa las fotos ya dibujadas del formato que se ve. */
async function carouselFiles(pkg, format) {
  let urls = state.thumbs?.[format];
  if (!urls?.length) {
    await Slides.prepare(pkg);
    urls = await Promise.all(Slides.carousel(pkg, format, artSource()).map(cv => canvasBlob(cv).then(b => URL.createObjectURL(b))));
    state.thumbs[format] = urls;
  }
  const base = (norm(pkg.title || KIND_LABEL[pkg.kind] || 'cam sports').replace(/\s+/g, '-').slice(0, 60) || 'cam-sports') + (format === 'tiktok' ? '-tiktok' : '');
  return Promise.all(urls.map(async (u, i) => new File([await (await fetch(u)).blob()], base + '-' + (i + 1) + '.jpg', {type: 'image/jpeg'})));
}
async function saveCarousel(out, format = state.format) {
  const pkg = state.pkg;
  if (!pkg) return;
  try {
    out.replaceChildren(notice('Preparando las fotos…'));
    await savePhotos(await carouselFiles(pkg, format), out, pkg.title);
  } catch (e) { out.replaceChildren(notice(friendly(e, 'No pude guardar las fotos.'), 'error')); }
}
// En el teléfono, el menú de compartir («Guardar imágenes»); si no, se descargan.
async function savePhotos(files, out, title) {
  if (navigator.share && navigator.canShare?.({files})) {
    try {
      await navigator.share({files, title});
      out.replaceChildren(notice('Listo: elige «Guardar imágenes» para tenerlas en tus fotos.', 'info'));
      return;
    } catch (e) {
      if (e?.name === 'AbortError') { out.replaceChildren(); return; }
    }
  }
  for (const f of files) {
    const a = h('a', {href: URL.createObjectURL(f), download: f.name});
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    await new Promise(r => setTimeout(r, 300));
  }
  out.replaceChildren(notice(files.length + ' fotos descargadas.', 'info'));
}
function openViewer(index) {
  const list = state.thumbs[state.format];
  let i = index;
  const img = h('img', {class: 'rd-viewer-img rd-viewer-' + state.format, alt: ''});
  const label = h('p', {class: 'rd-muted'});
  const paint = () => { img.src = list[i]; img.alt = 'Foto ' + (i + 1) + ' de ' + list.length; label.textContent = (i + 1) + ' / ' + list.length; };
  openDialog('Foto del carrusel', h('div', {class: 'rd-viewer'}, img,
    h('div', {class: 'rd-actions'},
      h('button', {type: 'button', class: 'rd-button', onclick: () => { i = (i + list.length - 1) % list.length; paint(); }}, 'Anterior'),
      label,
      h('button', {type: 'button', class: 'rd-button', onclick: () => { i = (i + 1) % list.length; paint(); }}, 'Siguiente'))));
  paint();
}

/* ---------- 4. Publicar ---------- */
function articleHtml(pkg) {
  const paras = text => clean(text, NO_MAX).split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean).map(p => '<p>' + esc(p) + '</p>').join('');
  if (pkg.kind === 'power_rankings') {
    return (pkg.intro ? paras(pkg.intro) : '') + pkg.teams.map((t, i) =>
      '<h3 data-cam-rank-team="' + esc(t.id) + '" data-cam-rank="' + (i + 1) + '">' + (i + 1) + '. ' + esc(t.name) + '</h3>' + paras(t.texto || t.frase)).join('');
  }
  if (pkg.kind === 'partido') return partidoHtml(pkg, paras);
  return pkg.body.map(b => b.tipo === 'subtitulo' ? '<h3>' + esc(b.texto) + '</h3>' : paras(b.texto)).join('');
}
function canvasBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error('No pude preparar una foto.')), 'image/jpeg', .95));
}
async function upload(path, canvas) {
  const blob = await canvasBlob(canvas);
  const {error} = await sb.storage.from(BUCKET).upload(path, blob, {contentType: 'image/jpeg', cacheControl: '31536000', upsert: false});
  if (error) throw Error('No se pudo subir una foto (' + (error.message || 'error') + ').');
  return SUPABASE_URL + '/storage/v1/object/public/' + BUCKET + '/' + path;
}
function validate(pkg) {
  if (pkg.title.trim().length < 5) return 'El título necesita al menos 5 caracteres.';
  if (pkg.kind === 'power_rankings') {
    const ids = pkg.teams.map(t => t.id);
    if (ids.some(id => !id)) return 'Elige los diez equipos del ranking.';
    if (new Set(ids).size !== 10) return 'Hay un equipo repetido en el ranking.';
    if (!pkg.edition.trim()) return 'Escribe la semana o jornada del ranking.';
  } else if (pkg.kind === 'partido') {
    const wrong = Partido.problem(pkg);
    if (wrong) return wrong;
  } else {
    if (!pkg.body.length) return 'Falta el texto de la nota.';
    if (pkg.puntos.filter(p => oneLine(p)).length < 2) return 'El carrusel necesita al menos dos ideas.';
  }
  if (!oneLine(pkg.author || state.author)) return 'Falta la firma.';
  if (state.networks.twitter && xCount(pkg.texts.twitter) > 280) return 'El texto de X pasa de 280 caracteres (es el límite de X).';
  for (const [net, label] of [['instagram', 'Instagram'], ['tiktok', 'TikTok']]) {
    if (state.networks[net] && (pkg.texts[net] || '').length > NET_MAX[net]) return 'El texto de ' + label + ' pasa de ' + NET_MAX[net].toLocaleString('es-MX') + ' caracteres (es el límite de ' + label + ').';
  }
  if (state.when === 'later') {
    const t = new Date(state.at);
    if (!state.at || isNaN(t) || t < Date.now() + 3 * 60000) return 'Elige una hora para las redes (al menos dentro de 3 minutos).';
  }
  return '';
}
async function publish(status, button) {
  if (state.busy) return;
  const pkg = state.pkg;
  pkg.puntos = (pkg.puntos || []).map(p => oneLine(p, NO_MAX)).filter(Boolean);
  pkg.author = oneLine(state.author || pkg.author, 80);
  const problem = validate(pkg);
  if (problem) { status.replaceChildren(notice(problem, 'error')); return; }
  const networks = Object.entries(state.networks).filter(([, on]) => on).map(([k]) => k);
  state.busy = true; button.disabled = true;
  const step = text => status.replaceChildren(notice(text));
  try {
    step('Dibujando las fotos…');
    await Slides.prepare(pkg);
    const folder = 'redaccion/' + uuid() + '/';
    if (state.artStatus === 'loading') { step('Esperando el icono…'); while (state.artStatus === 'loading') await new Promise(r => setTimeout(r, 400)); }
    const art = artSource();
    const jobs = [['web.jpg', Slides.cover(pkg, art)]];
    if (networks.includes('instagram')) Slides.carousel(pkg, 'post', art).forEach((cv, i) => jobs.push(['ig-' + (i + 1) + '.jpg', cv]));
    if (networks.includes('tiktok')) Slides.carousel(pkg, 'tiktok', art).forEach((cv, i) => jobs.push(['tt-' + (i + 1) + '.jpg', cv]));
    // Notas del partido: la web abre con la cancha y las notas; X, con el resultado y después la pizarra.
    if (pkg.kind === 'partido' && networks.includes('twitter')) { const all = Partido.plan(pkg); jobs.push(['x-1.jpg', Partido.resultCover(pkg)], ['x-2.jpg', Partido.slide(pkg, 'board', 'post', all.length, all.length)]); }
    const urls = {};
    for (let i = 0; i < jobs.length; i++) {
      step('Subiendo fotos (' + (i + 1) + ' de ' + jobs.length + ')…');
      urls[jobs[i][0]] = await upload(folder + jobs[i][0], jobs[i][1]);
    }
    const pick = prefix => Object.keys(urls).filter(k => k.startsWith(prefix)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3))).map(k => urls[k]);
    const images = {};
    if (networks.includes('twitter')) images.twitter = pkg.kind === 'partido' ? [urls['x-1.jpg'], urls['x-2.jpg']] : [urls['web.jpg']];
    if (networks.includes('instagram')) images.instagram = pick('ig-');
    if (networks.includes('tiktok')) images.tiktok = pick('tt-');
    step('Publicando…');
    const payload = {
      // Las notas del partido son una noticia de Fútbol para la base.
      kind: pkg.kind === 'partido' ? 'noticia' : pkg.kind, title: oneLine(pkg.title, NO_MAX), summary: oneLine(pkg.summary, NO_MAX),
      // Las opiniones también salen como noticia (Me gusta, comentarios, «Sigue leyendo»).
      body: articleHtml(pkg),
      author: pkg.author, cover_url: urls['web.jpg'], sport: pkg.sport, category: pkg.category,
      image_focus_x: 50, image_focus_y: pkg.kind === 'partido' ? 50 : 40, prompt: clean(pkg.kind === 'partido' ? pkg.players.map(p => p.name + ': ' + (p.grade || 's/c') + (p.mvp ? ' MVP' : '') + '\n' + clean(p.texto, NO_MAX)).join('\n\n') : state.texto, NO_MAX),
      ranking: pkg.kind === 'power_rankings' ? {edition: oneLine(pkg.edition, 100), team_ids: pkg.teams.map(t => t.id), expected: pkg.expected, season: pkg.season} : null,
      slides: pkg.kind === 'power_rankings' ? pkg.teams.map(t => ({id: t.id, frase: t.frase}))
        : pkg.kind === 'partido' ? {tipo: 'partido', partido: pkg.match, sistema: pkg.formation, jugadores: pkg.players.map(p => ({nombre: p.name, nota: p.grade, papel: p.role, puesto: p.slot, mvp: Boolean(p.mvp)}))} : pkg.puntos,
      networks, images, aviso: [],
      texts: {twitter: pkg.texts.twitter, instagram: pkg.texts.instagram, tiktok: pkg.texts.tiktok},
      social_at: state.when === 'later' ? new Date(state.at).toISOString() : null
    };
    const {data, error} = await sb.rpc('cam_redaccion_publicar', {p: payload});
    if (error) throw error;
    state.result = {...data, title: payload.title, kind: pkg.kind, aviso: payload.aviso};
    if (pkg.kind === 'partido') { clearTimeout(partidoTimer); state.partido = null; writeLocal(PARTIDO_DRAFT, null); }
    state.texto = ''; state.photo = null; state.photoUrl = ''; state.art = null; state.artStatus = 'idle'; state.useArt = true;
    await refreshEstado().catch(() => {});
    showDone();
    renderHistory();
  } catch (e) {
    status.replaceChildren(notice(friendly(e, 'No se pudo publicar. No salió nada; inténtalo de nuevo.'), 'error'));
  } finally { state.busy = false; button.disabled = false; }
}

/* ---------- 5. Publicado ---------- */
const NET_LABEL = {twitter: 'X', instagram: 'Instagram', tiktok: 'TikTok'};
const STATUS_LABEL = {queued: 'en cola', submitting: 'enviando', accepted: 'enviada', published: 'publicada', failed: 'falló', uncertain: 'revisar en Buffer', cancelled: 'cancelada'};
let doneTimer = 0;
function showDone() {
  clearInterval(doneTimer);
  const r = state.result;
  const box = h('section', {class: 'rd-card rd-done'});
  const saveOut = h('div', {class: 'rd-save-status', role: 'status'});
  // La publicación del grupo, con su propio estado y su «Deshacer».
  const groupStatus = () => {
    const g = r.group;
    if (!g) return null;
    if (g.error) return h('div', {class: 'rd-net-status', id: 'rdDoneGroup'},
      notice('La quiniela salió, pero la del grupo no: ' + g.error, 'error'),
      h('button', {type: 'button', class: 'rd-button', onclick: async ev => {
        ev.currentTarget.disabled = true;
        const at = Math.max(new Date(g.payload.social_at).getTime(), Date.now());
        await publishGroup({...g.payload, social_at: new Date(at).toISOString()});
        await refreshEstado().catch(() => {}); paint(); renderHistory();
      }}, 'Reintentar la del grupo'));
    const redes = (state.estado?.publicaciones || []).find(p => p.id === g.id)?.redes || {};
    const waiting = (g.networks || []).some(n => (redes[n]?.status || 'queued') === 'queued');
    return h('div', {class: 'rd-net-status', id: 'rdDoneGroup'},
      h('p', null, h('strong', null, 'La del grupo'), waiting ? ' · sale a las ' + timeLabel(g.social_at) : ''),
      h('ul', null, (g.networks || []).map(n => h('li', null, h('strong', null, NET_LABEL[n]), ' · ', STATUS_LABEL[redes[n]?.status || 'queued'],
        redes[n]?.url ? [' · ', h('a', {href: redes[n].url, target: '_blank', rel: 'noopener'}, 'ver')] : null,
        redes[n]?.status === 'failed' && redes[n].error ? h('small', null, ' ' + redes[n].error) : null))),
      waiting ? h('button', {type: 'button', class: 'rd-button', onclick: () => undo(g.id, false)}, 'Deshacer la del grupo') : null);
  };
  const paint = () => {
    const pub = (state.estado?.publicaciones || []).find(p => p.id === r.id);
    const redes = pub?.redes || {};
    const pending = Object.values(redes).some(d => d.status === 'queued');
    const left = r.social_at ? Math.max(0, Math.round((new Date(r.social_at) - Date.now()) / 60000)) : 0;
    box.replaceChildren(...[
      h('p', {class: 'rd-done-mark', 'aria-hidden': 'true'}, '✓'),
      h('h1', null, pub?.undone_at ? 'Retirado de la web' : 'Publicado'),
      h('p', {class: 'rd-done-title'}, r.title),
      pub?.undone_at || r.kind === 'quiniela' ? null : h('a', {class: 'rd-button rd-primary', href: r.link, target: '_blank', rel: 'noopener'}, 'Ver la nota en la web'),
      r.note ? notice(r.note, 'warn') : null,
      (r.aviso || []).length && !pub?.undone_at ? notice('Te llegará un aviso de Buffer al teléfono para ' + r.aviso.map(n => NET_LABEL[n]).join(' y ') +
        ': ábrelo, elige la canción en la app y publica. X sale sola.', 'info') : null,
      (r.networks || []).length ? h('div', {class: 'rd-net-status'},
        h('p', null, pending ? (left ? 'Las redes salen a las ' + timeLabel(r.social_at) + ' (en ' + left + ' min).' : 'Subiendo a las redes…') : 'Redes:'),
        h('ul', null, r.networks.map(n => {
          const d = redes[n] || {status: 'queued'};
          const aviso = (r.aviso || []).includes(n) && d.status === 'accepted';
          return h('li', null, h('strong', null, NET_LABEL[n]), ' · ', aviso ? 'aviso enviado: falta elegir la canción' : STATUS_LABEL[d.status] || d.status,
            d.url ? [' · ', h('a', {href: d.url, target: '_blank', rel: 'noopener'}, 'ver')] : null,
            d.status === 'failed' && d.error ? h('small', null, ' ' + d.error) : null);
        }))) : null,
      groupStatus(),
      r.kind !== 'quiniela' && state.pkg ? h('div', {class: 'rd-done-photos'},
        h('p', null, 'Las fotos del carrusel, por si las subes tú (con música en la app):'),
        h('div', {class: 'rd-actions rd-actions-wrap'},
          h('button', {type: 'button', class: 'rd-button', onclick: () => saveCarousel(saveOut, 'post')}, 'Fotos 4:5 · Instagram'),
          h('button', {type: 'button', class: 'rd-button', onclick: () => saveCarousel(saveOut, 'tiktok')}, 'Fotos 9:16 · TikTok')),
        saveOut) : null,
      h('div', {class: 'rd-actions rd-actions-wrap'},
        pending ? h('button', {type: 'button', class: 'rd-button', onclick: () => undo(r.id, false)}, r.group && !r.group.error ? 'Deshacer la quiniela' : 'Deshacer redes') : null,
        pub && !pub.undone_at && r.kind !== 'quiniela' ? h('button', {type: 'button', class: 'rd-button rd-danger', onclick: () => undo(r.id, true)}, pending ? 'Deshacer todo (también la web)' : 'Quitar de la web') : null,
        h('button', {type: 'button', class: 'rd-button', onclick: () => { clearInterval(doneTimer); state.pkg = null; showCompose(); }}, 'Nueva publicación'))
    ].filter(Boolean));
  };
  paint();
  show(box);
  doneTimer = setInterval(async () => {
    if (!document.body.contains(box)) { clearInterval(doneTimer); return; }
    await refreshEstado().catch(() => {});
    paint(); renderHistory();
  }, 30000);
}
async function undo(id, web) {
  const sure = web
    ? confirm('¿Quitar la nota de la web y cancelar las redes que no han salido? Si era un ranking, vuelve el anterior si nadie lo cambió.')
    : confirm('¿Cancelar las publicaciones en redes que todavía no han salido? La nota sigue en la web.');
  if (!sure) return;
  const {data, error} = await sb.rpc('cam_redaccion_deshacer', {p_id: id, p_quitar_web: web});
  if (error) { alert(friendly(error)); return; }
  const sent = (data?.ya_salieron || []).map(n => NET_LABEL[n]);
  await refreshEstado().catch(() => {});
  if (sent.length) alert('Ya había salido en ' + sent.join(' y ') + '. Bórrala desde esa red o desde Buffer.');
  if (state.result?.id === id || state.result?.group?.id === id) showDone();
  renderHistory();
}

/* ---------- historial ---------- */
const KIND_LABEL = {power_rankings: 'Power Rankings', noticia: 'Noticia', opinion: 'Opinión', quiniela: 'Quiniela'};
function renderHistory() {
  const wrap = $('#rdHistory');
  const list = state.estado?.publicaciones || [];
  if (!wrap) return;
  wrap.hidden = !list.length;
  if (!list.length) return;
  wrap.replaceChildren(h('h2', {id: 'rdHistoryTitle'}, 'Últimas publicaciones'),
    h('ul', {class: 'rd-history-list'}, list.map(p => {
      const nets = Object.entries(p.redes || {});
      const pending = nets.some(([, d]) => d.status === 'queued');
      return h('li', {class: 'rd-history-item' + (p.undone_at ? ' rd-undone' : '')},
        h('div', null,
          h('span', {class: 'rd-history-kind'}, KIND_LABEL[p.kind] || p.kind, ' · ', p.author, ' · ', ago(p.created_at)),
          p.undone_at ? h('strong', null, p.title) : h('a', {href: p.link, target: '_blank', rel: 'noopener'}, p.title),
          h('div', {class: 'rd-history-nets'}, p.undone_at ? h('span', {class: 'rd-pill rd-off'}, 'retirada de la web') : null,
            nets.map(([n, d]) => h('span', {class: 'rd-pill ' + (d.status === 'published' ? 'rd-ok' : d.status === 'failed' || d.status === 'uncertain' ? 'rd-bad' : '')},
              NET_LABEL[n] + ' · ' + (d.status === 'queued' && p.social_at ? 'sale ' + timeLabel(p.social_at)
                : d.status === 'accepted' && (p.aviso || []).includes(n) ? 'aviso: elige la canción' : STATUS_LABEL[d.status] || d.status))))),
        pending && !p.undone_at ? h('button', {type: 'button', class: 'rd-link', onclick: () => undo(p.id, false)}, 'Deshacer redes') : null);
    })));
}

/* ---------- conexiones ---------- */
function openConnections() {
  const e = state.estado || {}, redes = e.redes || {};
  const after = async (status) => {
    status.textContent = 'Conectado ✓';
    await refreshEstado();
    setTimeout(() => { closeDialog(); if (state.pkg) showPreview(); else showCompose(); }, 900);
  };
  const saveButton = (status, run) => {
    const b = h('button', {type: 'button', class: 'rd-button rd-primary', onclick: async () => {
      b.disabled = true; status.textContent = 'Comprobando…';
      try { await run(); await after(status); } catch (err) { status.textContent = friendly(err); } finally { b.disabled = false; }
    }}, 'Guardar');
    return b;
  };
  const pill = ok => h('span', {class: 'rd-pill ' + (ok ? 'rd-ok' : 'rd-off')}, ok ? 'conectado' : 'sin conectar');
  const keyInput = (label, ok) => h('input', {type: 'password', autocomplete: 'off', spellcheck: false, placeholder: ok ? 'Pega una nueva para cambiarla' : 'Pega aquí', 'aria-label': label});

  // Cloudflare: gratis, escribe e ilustra.
  const account = h('input', {autocomplete: 'off', spellcheck: false, autocapitalize: 'none', placeholder: 'Account ID (32 letras y números)', 'aria-label': 'Account ID de Cloudflare'});
  const cfToken = keyInput('Token de Workers AI', e.cloudflare);
  const cfStatus = h('p', {class: 'rd-form-status', role: 'status'});
  const cloudflare = h('section', {class: 'rd-connection'},
    h('h3', null, 'Cloudflare · gratis ', pill(e.cloudflare)),
    h('p', {class: 'rd-help'}, 'Escribe la nota a partir de lo que dictas y dibuja el icono dorado de cada publicación, como los de Instagram. Gratis y sin tarjeta (alcanza para unas 18 publicaciones al día).'),
    h('ol', {class: 'rd-steps-list'},
      h('li', null, 'Crea una cuenta gratis en ', h('a', {href: 'https://dash.cloudflare.com/sign-up', target: '_blank', rel: 'noopener'}, 'dash.cloudflare.com'), '.'),
      h('li', null, 'Entra en ', h('a', {href: 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai', target: '_blank', rel: 'noopener'}, 'Workers AI'), ' y toca «Use REST API».'),
      h('li', null, 'Copia el «Account ID» y pégalo abajo.'),
      h('li', null, 'Toca «Create a Workers AI API Token» → «Create API Token» → «Copy API Token» y pégalo abajo.')),
    account, cfToken,
    saveButton(cfStatus, async () => {
      if (!/^[0-9a-f]{32}$/i.test(account.value.trim())) throw Error('El Account ID son 32 letras y números.');
      if (cfToken.value.trim().length < 20) throw Error('Pega el token completo.');
      await callFunction({accion: 'conectar', servicio: 'cloudflare', cuenta: account.value.trim(), clave: cfToken.value.trim()});
      cfToken.value = '';
    }), cfStatus);

  const simple = (service, title, ok, help, link, linkText) => {
    const input = keyInput('Clave de ' + title, ok);
    const status = h('p', {class: 'rd-form-status', role: 'status'});
    return h('section', {class: 'rd-connection'},
      h('h3', null, title, ' ', pill(ok)),
      h('p', {class: 'rd-help'}, help, ' ', h('a', {href: link, target: '_blank', rel: 'noopener'}, linkText)),
      input,
      saveButton(status, async () => {
        if (input.value.trim().length < 20) throw Error('Pega la clave completa.');
        await callFunction({accion: 'conectar', servicio: service, clave: input.value.trim()});
        input.value = '';
      }), status);
  };
  openDialog('Conexiones', h('div', null,
    cloudflare,
    simple('buffer', 'Redes (Buffer)', redes.activas && redes.clave_buffer,
      'Publica en X, Instagram y TikTok. En Buffer: Settings → API → Personal Access → + New Key (vencimiento 1 year). La clave se comprueba antes de guardarse y nunca vuelve a mostrarse.',
      'https://publish.buffer.com/settings/api', 'Abrir Buffer'),
    simple('claude', 'Claude · opcional, de pago', e.claude,
      'Escribe mejor que la opción gratis. Si la conectas, se usa en lugar de Cloudflare para escribir. Se paga por uso con créditos de la consola de Claude.',
      'https://platform.claude.com/settings/keys', 'Abrir la consola'),
    redes.ultimo_error ? h('p', {class: 'rd-help'}, 'Último error de las redes: ', redes.ultimo_error) : null));
}

/* ---------- diálogo ---------- */
function openDialog(title, content) {
  const d = $('#rdDialog');
  d.replaceChildren(
    h('div', {class: 'rd-dialog-head'}, h('h2', {id: 'rdDialogTitle'}, title),
      h('button', {type: 'button', class: 'rd-icon-button', 'aria-label': 'Cerrar', onclick: closeDialog}, '×')),
    content);
  if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
}
function closeDialog() { const d = $('#rdDialog'); if (d.open && d.close) d.close(); else d.removeAttribute('open'); }

$('#rdConnectionsButton')?.addEventListener('click', openConnections);
$('#rdDialog')?.addEventListener('click', ev => { if (ev.target === ev.currentTarget) closeDialog(); });

window.camRedaccion = Object.freeze({_state: () => state, _guided: guided, _readSport: readSport, _pickSport: pickSport, _normalizeIcon: normalizeIcon, _normalize: normalize, _articleHtml: articleHtml, refresh: boot});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
