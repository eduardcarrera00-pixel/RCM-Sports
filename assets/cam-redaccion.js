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
 * Portada (24 dic): una escena de CAM Sports que sale del título (cam-redaccion-portadas.js):
 * cambia sola al cambiar el título; la foto propia del administrador tiene prioridad.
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
const FUNCTION_URL = SUPABASE_URL + '/functions/v1/cam-redaccion';
const BUCKET = 'article-images';
const SITE = 'camsports.github.io';
const CATEGORIES = ['NFL', 'Fútbol', 'Fútbol Americano Colegial', 'Básquetbol', 'Tenis', 'Ciclismo', 'Picks'];
const OPINION_SPORTS = [['nfl', 'NFL'], ['futbol', 'Fútbol'], ['colegial', 'Colegial'], ['tenis', 'Tenis'], ['ciclismo', 'Ciclismo']];
const NETWORKS = [['twitter', 'X', 'Portada + enlace'], ['instagram', 'Instagram', 'Carrusel 4:5'], ['tiktok', 'TikTok', 'Carrusel 9:16']];
const TYPES = [['', 'Lo decide la Redacción'], ['power_rankings_nfl', 'Power Rankings NFL'], ['power_rankings_champions', 'Power Rankings Champions'], ['noticia', 'Noticia'], ['opinion', 'Opinión']];

const Slides = window.CamRedaccionSlides;
const Portadas = window.CamRedaccionPortadas;
const Partido = window.CamRedaccionPartido;
const Once = window.CamRedaccionOnce;
const Top = window.CamTopJugadores;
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
  modo: 'nota', artTurn: 0, artEdits: {}, useArt: true,
  pkg: null, format: 'post', thumbs: {post: [], tiktok: []}, coverUrl: '',
  networks: {twitter: true, instagram: true, tiktok: true},
  when: 'now', at: '',
  result: null, busy: false,
  // Secciones (12 dic): nota u opinión, Power Rankings y Quiniela de los admins.
  section: 'nota', rankSport: 'nfl', rankDraft: {}, rankGames: null, quiniela: null, partido: null, partidoNfl: null, top: null,
  // Estilo de escritura (13 dic): {casa, mio} desde cam_redaccion_estilo(); null si no cargó.
  estilo: null
};
// Una elección de música anterior no debe dejar las siguientes publicaciones en modo manual.
try { localStorage.removeItem('cam_redaccion_cancion'); } catch {}
try { state.author = localStorage.getItem('cam_redaccion_author') || ''; } catch {}
try { const v = localStorage.getItem('cam_redaccion_seccion'); if (['nota', 'ranking', 'quiniela', 'partido', 'top'].includes(v)) state.section = v; } catch {}
// «Editar ranking», en la web, trae aquí: a los diez del deporte que se estaba mirando.
{
  const m = location.hash.match(/^#power-rankings-(nfl|champions)$/);
  if (m) { state.section = 'ranking'; state.rankSport = m[1]; history.replaceState(null, '', location.pathname + location.search); }
}
try { if (localStorage.getItem('cam_redaccion_modo') === 'literal') state.modo = 'literal'; } catch {}
// ¿Hay quién escriba? Cloudflare (gratis) o Claude (de pago).
const writer = () => Boolean(state.estado?.cloudflare || state.estado?.claude);

const view = () => $('#rdView');
function show(...nodes) {
  const v = view();
  v.querySelectorAll('.rd-mic[aria-pressed="true"]').forEach(b => b.click()); // al cambiar de pantalla deja de escuchar
  v.replaceChildren(...nodes.filter(n => n != null && n !== false));
  const tab = $('.rd-section-tab[aria-current]', v); // en teléfonos estrechos, la pestaña abierta a la vista
  if (tab) tab.parentNode.scrollLeft = tab.offsetLeft + tab.offsetWidth - tab.parentNode.clientWidth + 6;
  window.scrollTo({top: 0, behavior: 'instant' in window ? 'instant' : 'auto'});
}
function notice(text, kind = 'info') {
  return h('p', {class: 'rd-notice rd-notice-' + kind, role: kind === 'error' ? 'alert' : 'status'}, text);
}

/* ---------- sesión ---------- */
async function boot() {
  if (!sb || !Slides || !Portadas || !Partido || !Once || !Top) { show(h('section', {class: 'rd-card rd-center'}, notice('No se pudo cargar la Redacción. Recarga la página.', 'error'))); return; }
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
        headers: {'Content-Type': 'application/json', apikey: SUPABASE_KEY},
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
  noticia: 'Título en la primera línea.\n\nDespués, lo que pasó, con tus palabras. Cada párrafo en su línea.',
  opinion: 'Título de tu opinión en la primera línea.\n\nDespués, lo que piensas y por qué.'
};
const SECTIONS = [['nota', 'Notas'], ['ranking', 'Power Rankings'], ['quiniela', 'Quiniela'], ['partido', 'Partido'], ['top', 'Top 10']];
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
  if (state.section === 'top') return showTopSection();
  const claude = writer();
  const text = h('textarea', {id: 'rdText', rows: 9, placeholder: PLACEHOLDER[state.tipo], 'aria-describedby': 'rdTextHelp',
    oninput: () => { state.texto = text.value; }});
  text.value = state.texto;
  const chips = h('div', {class: 'rd-chips', role: 'radiogroup', 'aria-label': 'Tipo de publicación'},
    TYPES.map(([value, label]) => h('button', {type: 'button', class: 'rd-chip', role: 'radio', 'aria-checked': String(state.tipo === value),
      onclick: async ev => {
        // Los rankings tienen su mesa (23 dic): va con lo que ya estuviera escrito.
        if (value.startsWith('power_rankings')) {
          state.section = 'ranking'; state.rankSport = value.endsWith('champions') ? 'champions' : 'nfl';
          try { localStorage.setItem('cam_redaccion_seccion', 'ranking'); } catch {}
          showCompose();
          const written = clean(state.texto, NO_MAX);
          // Si lo escrito era otra cosa (una opinión a medias), se queda en Notas.
          if (readCount(guided(written, value).teams) < 3 && !/power ?rank/i.test(written)) return;
          // Lo escrito va al cuadro de la mesa y se reparte ahí mismo.
          const d = rankDraft(state.rankSport);
          d.box = [clean(d.box, NO_MAX), written].filter(Boolean).join('\n\n'); showRankingSection();
          if (await $('#rdRankText').share()) state.texto = '';
          return;
        }
        state.tipo = value; text.placeholder = PLACEHOLDER[value];
        chips.querySelectorAll('.rd-chip').forEach(c => c.setAttribute('aria-checked', String(c === ev.currentTarget)));
      }}, label)));
  const mic = micButton(text);
  const author = h('input', {id: 'rdAuthor', value: state.author, maxlength: 80, autocomplete: 'name',
    oninput: () => { state.author = author.value; try { localStorage.setItem('cam_redaccion_author', author.value); } catch {} }});
  const photoInput = h('input', {type: 'file', accept: 'image/*', id: 'rdPhoto', class: 'rd-visually-hidden', onchange: () => pickPhoto(photoInput.files?.[0], photoRow)});
  const photoRow = h('div', {class: 'rd-photo-row'});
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

/* ---------- Sección Power Rankings (12 dic; la mesa, 23 dic) ----------
 * Eduard (23 dic): «haz que sea más fácil para los admins subirlos». Una sola lista con
 * los diez, empezando por el ranking vigente:
 *   · un cuadro de texto a la vista (30 dic): al pegar se reparte solo en los diez; lo que
 *     se escribe o se dicta, con «Separar en los diez» (con números, sin números o solo el
 *     orden; del 10 al 1 también; o el texto de unos pocos, sin tocar el orden);
 *   · se arrastra un equipo para moverlo y los demás se recorren solos: nunca hay repetidos;
 *   · se toca un equipo para escribir o dictar lo suyo; el texto va con el equipo, no con
 *     el puesto;
 *   · en NFL, cada equipo enseña cómo le fue esa semana y contra quién sigue;
 *   · el borrador se guarda en el teléfono hasta publicar. */
const RANK_DRAFT = 'cam_redaccion_ranking_borrador';
const RANK_LABEL_SPORT = {nfl: 'NFL', champions: 'Champions'};
const PHOTO_COMFY = 900; // con más letras, en la foto salen pequeñas
const rankCurrent = sport => (sport === 'champions' ? state.estado?.champions : state.estado?.nfl) || null;
const rankPrevious = sport => (rankCurrent(sport)?.team_ids || []).map(String);
const rankBase = sport => { const c = rankCurrent(sport); return String((sport === 'champions' ? c?.id : c?.updated_at) || ''); };
const rankTeam = (sport, id) => state.teams[sport].find(t => String(t.id) === String(id)) || null;
const nickname = team => team ? team.name.split(' ').at(-1) : '';
const listOf = items => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' y ' + items.at(-1);
const editionNumber = text => Number((String(text || '').match(/(\d+)/) || [])[1]) || 0;

/* Los partidos de la NFL alrededor de hoy: cómo le fue a cada equipo y con quién sigue. */
async function loadRankGames() {
  if (state.rankGames) return state.rankGames;
  const day = 86400000, iso = d => new Date(Date.now() + d * day).toISOString();
  try {
    const {data, error} = await sb.from('cam_nfl_games').select('week,home_id,away_id,home_score,away_score,status,kickoff')
      .gte('kickoff', iso(-16)).lte('kickoff', iso(9)).order('kickoff');
    if (error) throw error;
    state.rankGames = data || [];
  } catch { state.rankGames = []; }
  return state.rankGames;
}
const isPlayed = g => g.status === 'final' || g.status === 'tie';
function lastPlayedWeek() {
  const weeks = new Map();
  for (const g of state.rankGames || []) weeks.set(g.week, (weeks.get(g.week) ?? true) && !/^(?:scheduled|live|in_progress|halftime)$/.test(g.status));
  return Math.max(0, ...[...weeks].filter(([, done]) => done).map(([w]) => w));
}
function teamWeek(sport, id, week) {
  const games = sport === 'nfl' && week ? state.rankGames || [] : [];
  const of = g => g.home_id === id || g.away_id === id;
  const rival = g => nickname(rankTeam('nfl', g.home_id === id ? g.away_id : g.home_id));
  const game = games.find(g => g.week === week && of(g)), next = games.find(g => g.week === week + 1 && of(g));
  let result = '';
  if (game && isPlayed(game)) {
    const mine = game.home_id === id ? game.home_score : game.away_score, theirs = game.home_id === id ? game.away_score : game.home_score;
    result = (mine > theirs ? 'Ganó ' : mine < theirs ? 'Perdió ' : 'Empató ') + mine + '-' + theirs + (mine > theirs ? ' a ' : ' con ') + rival(game);
  } else if (!game && games.some(g => g.week === week && isPlayed(g))) result = 'Descansó';
  return {result, next: next ? 'Sigue: ' + rival(next) + (next.home_id === id ? ' en casa' : ' de visita') : ''};
}
// La semana que toca: la siguiente a la del ranking vigente o, si se saltó alguna, la última jugada.
function nextEdition(sport) {
  const n = editionNumber(rankCurrent(sport)?.edition);
  if (!n) return '';
  return sport === 'champions' ? 'Jornada ' + (n + 1) : 'Semana ' + Math.max(n + 1, lastPlayedWeek());
}

function freshRank(sport) {
  const order = rankPrevious(sport).filter(id => rankTeam(sport, id)).slice(0, 10);
  while (order.length < 10) order.push('');
  return {base: rankBase(sport), edition: nextEdition(sport), editionTouched: false, order, texts: {}, intro: '', box: '',
    title: '', summary: '', pregunta: '', fotos: null, nets: {}, open: -1, note: null};
}
const rankTouched = d => d.editionTouched || d.order.join() !== freshRank(d.sport).order.join() || Object.values(d.texts).some(t => oneLine(t)) || Boolean(d.title || d.summary || oneLine(d.box));
function rankDraft(sport) {
  if (!state.rankDraft[sport]) {
    const d = {sport, ...freshRank(sport)}, saved = readLocal(RANK_DRAFT)?.[sport];
    // Un borrador de hace más de dos semanas ya no es de este ranking.
    if (saved?.v === 1 && Array.isArray(saved.order) && saved.order.length === 10 && Date.now() - saved.at < 14 * 86400000) {
      Object.assign(d, {order: saved.order.map(id => rankTeam(sport, id) ? String(id) : ''), texts: saved.texts || {}, edition: saved.edition || d.edition,
        editionTouched: Boolean(saved.editionTouched), intro: saved.intro || '', box: saved.box || '', title: saved.title || '', summary: saved.summary || '', pregunta: saved.pregunta || '', fotos: saved.fotos || null, nets: saved.nets || {}});
      d.note = saved.base === d.base
        ? {text: 'Seguimos donde lo dejaste.', kind: 'info', reset: true}
        : {text: 'Mientras tenías este borrador se publicó «' + oneLine(rankCurrent(sport)?.edition, 60) + '». Tus textos siguen aquí; revisa el orden y la semana.', kind: 'warn', reset: true};
    }
    state.rankDraft[sport] = d;
  }
  return state.rankDraft[sport];
}
let rankTimer = 0;
function keepRank(now) {
  clearTimeout(rankTimer);
  const save = () => {
    const all = {};
    for (const [sport, d] of Object.entries(state.rankDraft)) {
      if (!d || !rankTouched(d)) continue;
      const {base, edition, editionTouched, order, texts, intro, box, title, summary, pregunta, fotos, nets} = d;
      all[sport] = {v: 1, at: Date.now(), base, edition, editionTouched, order, texts, intro, box, title, summary, pregunta, fotos, nets};
    }
    // El del otro deporte puede seguir guardado sin haberse abierto hoy.
    for (const [sport, d] of Object.entries(readLocal(RANK_DRAFT) || {})) if (!(sport in state.rankDraft)) all[sport] = d;
    writeLocal(RANK_DRAFT, Object.keys(all).length ? all : null);
  };
  if (now === true) save(); else rankTimer = setTimeout(save, 300);
}
window.addEventListener('pagehide', () => { if (Object.keys(state.rankDraft).length) keepRank(true); });
function dropRank(sport) { state.rankDraft[sport] = null; keepRank(true); delete state.rankDraft[sport]; }

// La primera frase de una explicación: la que se guarda como frase del equipo.
const firstSentence = text => oneLine(sentences(clean(text, NO_MAX))[0] || text, NO_MAX);
// Del texto pegado o dictado a los diez: primero el lector propio («10. Steelers: …»,
// «número uno, los 49ers…», los nombres sin número); si no salen los diez y la escritura
// gratis está conectada, el modelo en modo literal (con las palabras del admin).
const readCount = list => (list || []).filter(t => t && t.id).length;
const rankTipo = sport => sport === 'champions' ? 'power_rankings_champions' : 'power_rankings_nfl';
// ¿Es a propósito solo el texto de unos pocos («Bears: Caleb ya…»)? Entonces no hay nada que
// completar. Si en lo de uno se nombran varios más, es que el lector no supo cortar.
function someTeams(mine, sport) {
  const got = mine.teams.filter(Boolean), index = teamIndex(state.teams[sport]).filter(([k]) => k.length > 3);
  const named = text => { const n = ' ' + norm(text) + ' '; return new Set(index.filter(([k]) => n.includes(' ' + k + ' ')).map(([, id]) => id)).size; };
  return got.length > 0 && got.length <= 5 && !mine.order && !mine.intro && got.every(t => t.id && named(t.texto) < 4);
}
async function rankingFromText(text, sport) {
  const tipo = rankTipo(sport), mine = guided(text, tipo, true);
  let teams = mine.teams, edition = mine.edition, note = '';
  if (readCount(teams) < 10 && !mine.order && !someTeams(mine, sport) && writer()) {
    try {
      const raw = (await callFunction({accion: 'preparar', texto: text, tipo, autor: state.author, modo: 'literal'}, 120000)).paquete;
      if (raw?.kind === 'power_rankings' && Array.isArray(raw.teams)) {
        const kept = keepWords(raw, text);
        if (readCount(kept.teams) > readCount(teams)) { teams = kept.teams; edition = edition || oneLine(raw.edition, 60); }
      }
    } catch (e) {
      if (e.status === 401 || e.status === 403) throw e;
      note = 'La lectura automática no respondió; acomodé lo que entendí. ';
    }
  }
  return {teams, edition, intro: mine.intro, note, order: Boolean(mine.order), reversed: Boolean(mine.reversed),
    plain: teams === mine.teams && Boolean(mine.plain)};
}
/* Pone en la mesa lo leído. Lo que falte lo ocupan, en su orden, los equipos que ya
 * estaban: siempre quedan diez distintos. Devuelve false si no había ningún equipo y null si
 * mientras leía se cambió de pantalla (`alive`). */
async function readRanking(text, alive = () => true) {
  const from = state.rankSport === 'champions' ? 'champions' : 'nfl';
  let sport = from;
  // Pegó el de Champions estando en NFL (o al revés): se cambia solo.
  const other = sport === 'champions' ? 'nfl' : 'champions';
  if (readCount(guided(text, rankTipo(sport)).teams) < 3 && readCount(guided(text, rankTipo(other)).teams) >= 5) sport = other;
  const out = await rankingFromText(text, sport);
  if (!alive()) return null;
  const got = out.teams.filter(t => t && rankTeam(sport, t.id));
  if (!got.length) return false;
  const d = rankDraft(sport);
  // «Deshacer» devuelve también el texto al cuadro.
  const before = JSON.stringify({order: d.order, texts: d.texts, edition: d.edition, editionTouched: d.editionTouched, intro: d.intro, box: text});
  const namesOf = ids => listOf(ids.map(id => sport === 'nfl' ? nickname(rankTeam(sport, id)) : rankTeam(sport, id).name));
  // Unos pocos sin número y ya están en la mesa: es su texto, el orden no se toca.
  const textsOnly = out.plain && !out.order && got.length <= 5 && got.every(t => d.order.includes(String(t.id)));
  if (textsOnly) out.teams = d.order.map(id => got.find(t => String(t.id) === id) || {id, texto: ''});
  const used = new Set(), order = Array(10).fill('');
  out.teams.slice(0, 10).forEach((t, i) => {
    const id = t && rankTeam(sport, t.id) ? String(t.id) : '';
    if (!id || used.has(id)) return;
    used.add(id); order[i] = id;
    const texto = clean(t.texto || t.frase || '', NO_MAX);
    if (texto) d.texts[id] = texto;
  });
  const rest = [...d.order, ...rankPrevious(sport)].filter(id => id && rankTeam(sport, id) && !used.has(id));
  const gaps = [];
  order.forEach((id, i) => {
    if (id) return;
    const fill = rest.find(x => !used.has(x)) || '';
    if (fill) used.add(fill);
    order[i] = fill;
    const raw = oneLine(out.teams[i]?.raw, 28);
    gaps.push({n: i + 1, raw, name: fill ? rankTeam(sport, fill).name : ''});
  });
  d.order = order; d.open = -1;
  if (out.edition) { d.edition = out.edition; d.editionTouched = true; }
  if (out.intro) d.intro = out.intro; // la entrada de la nota: se cambia en la vista previa
  const texts = order.filter(id => oneLine(d.texts[id])).length;
  let said, kind = gaps.length ? 'warn' : 'info';
  if (textsOnly) said = 'Puse el texto de ' + namesOf(got.map(t => t.id)) + '. El orden sigue igual.';
  else if (got.length <= 5 && !gaps.some(g => g.raw || !g.name)) { kind = 'info'; said = 'Puse a ' + namesOf(got.map(t => t.id)) + ' en su puesto. Los demás siguen en su orden.'; }
  else if (gaps.length) {
    const kept = gaps.map(g => g.name).filter(Boolean), one = gaps.length === 1;
    said = (one && gaps[0].raw ? 'En el ' + gaps[0].n + ' no reconocí «' + gaps[0].raw + '»' : 'No encontré ' + (one ? 'el puesto ' : 'los puestos ') + listOf(gaps.map(g => String(g.n))))
      + (kept.length ? ': dejé a ' + listOf(kept) + '. Revísalo.' : '. Tócalo' + (one ? '' : 's') + ' para elegir equipo.');
  } else if (out.order) said = 'Listo: el orden quedó como lo pusiste.' + (texts ? '' : ' Toca cada equipo para escribir lo suyo.');
  else said = 'Listo: los diez en su lugar' + (texts === 10 ? ' y con su texto.' : '.');
  d.note = {kind, reset: false, before, text: out.note + said + (out.reversed ? ' Lo leí del 10 al 1.' : '')};
  // Lo repartido sale del cuadro: desde aquí mandan las filas.
  d.box = ''; if (state.rankDraft[from]) state.rankDraft[from].box = '';
  state.section = 'ranking'; state.rankSport = sport;
  keepRank(); showRankingSection();
  const seen = $('.rd-pr-note'); seen.focus({preventScroll: true}); seen.scrollIntoView({block: 'start'});
  return true;
}
function crestOf(team, cls = 'rd-pr-crest') {
  const initials = () => h('b', {class: 'rd-pr-initials'}, String(team?.id && /\D/.test(team.id) ? team.id : (team?.name || '?').slice(0, 3)).toUpperCase());
  const box = h('span', {class: cls, 'aria-hidden': 'true'});
  if (!team?.logo) box.append(team ? initials() : h('b', {class: 'rd-pr-initials'}, '+'));
  else box.append(h('img', {src: team.logo, alt: '', width: '34', height: '34', draggable: 'false', onerror: ev => ev.target.replaceWith(initials())}));
  return box;
}
function moveText(previous, id, i) {
  if (!id || !previous.length) return ['', ''];
  const at = previous.indexOf(String(id));
  if (at < 0) return ['Nuevo', 'up'];
  const by = at - i;
  return by > 0 ? ['+' + by, 'up'] : by < 0 ? ['−' + -by, 'down'] : ['=', 'same'];
}
function showRankingSection() {
  const sport = state.rankSport === 'champions' ? 'champions' : 'nfl';
  const d = rankDraft(sport), previous = rankPrevious(sport);
  const week = () => editionNumber(d.edition);
  const nameOf = id => rankTeam(sport, id)?.name || 'Elige equipo';

  const sports = h('div', {class: 'rd-chips', role: 'radiogroup', 'aria-label': 'Deporte del ranking'},
    [['nfl', 'NFL'], ['champions', 'Fútbol · Champions']].map(([value, text]) => h('button', {type: 'button', class: 'rd-chip', role: 'radio',
      'aria-checked': String(sport === value), onclick: () => { state.rankSport = value; showRankingSection(); }}, text)));
  const edition = h('input', {id: 'rdRankEdition', value: d.edition, maxlength: 60, placeholder: sport === 'champions' ? 'Jornada 7' : 'Semana 15',
    oninput: () => { d.edition = edition.value; d.editionTouched = true; keepRank(); subtitles(); }});

  /* El cuadro (30 dic, Eduard: «que haya un cuadro de texto y se separe de una vez en el
   * top 10»). Pegar reparte al momento; escribiendo o dictando dice a quién va reconociendo
   * y se reparte con el botón. Se guarda con el borrador. */
  const box = h('textarea', {id: 'rdRankText', rows: 3, 'aria-label': 'Texto del ranking', 'aria-describedby': 'rdRankHint',
    placeholder: 'Pega, escribe o dicta aquí tu ranking.\n' + (sport === 'champions' ? '1. Real Madrid: …\n2. Barcelona: …' : '1. 49ers: …\n2. Bears: …')});
  const hint = h('p', {class: 'rd-help', id: 'rdRankHint', role: 'status'});
  const paste = h('button', {type: 'button', id: 'rdRankPaste', class: 'rd-button rd-primary rd-wide', onclick: () => pasteText()}, 'Pegar mi texto');
  const split = h('button', {type: 'button', id: 'rdRankSplit', class: 'rd-button rd-primary rd-wide', onclick: () => share()}, 'Separar en los diez');
  let written = box.value = d.box, hintTimer = 0;
  const say = (text, bad) => { clearTimeout(hintTimer); hint.textContent = text; hint.classList.toggle('rd-pr-problem', Boolean(bad)); };
  const paintHint = () => {
    if (!oneLine(d.box)) return say('Con números o sin ellos, del 1 al 10 o del 10 al 1. Al pegarlo se separa solo.');
    const read = s => guided(d.box, rankTipo(s), true).teams.filter(t => t && t.id).map(t => rankTeam(s, t.id));
    let teams = read(sport), s = sport;
    if (teams.length < 3) { const o = sport === 'nfl' ? 'champions' : 'nfl', others = read(o); if (others.length >= 5) { teams = others; s = o; } }
    say(!teams.length ? 'Cada equipo en su renglón: «1. ' + (sport === 'champions' ? 'Real Madrid' : '49ers') + ': tu texto».'
      : teams.length === 10 ? 'Reconozco a los diez.' : 'Reconozco ' + teams.length + ' de 10: ' + listOf(teams.map(t => s === 'nfl' ? nickname(t) : t.name)) + '.');
  };
  const boxChanged = () => {
    if (!box.isConnected) return; // el dictado puede contestar cuando ya se cambió de pantalla
    d.box = written = box.value; keepRank();
    const some = Boolean(oneLine(d.box));
    paste.hidden = some; split.hidden = !some;
    box.style.height = 'auto'; box.style.height = Math.min(Math.max(146, box.scrollHeight + 2), Math.round(window.innerHeight * .45)) + 'px';
    clearTimeout(hintTimer); hintTimer = setTimeout(paintHint, some ? 250 : 0);
  };
  box.addEventListener('input', ev => {
    const first = oneLine(written).length < 8, grew = box.value.length - written.length;
    boxChanged();
    if (first && oneLine(box.value).length >= 8 && (ev.inputType === 'insertFromPaste' || grew > 80)) setTimeout(() => { if (box.isConnected) share(); }); // lo pegó: se reparte solo
  });
  const mic = micButton(box, boxChanged);
  async function share(nothing = 'No encontré equipos en ese texto. Escribe cada uno con su nombre o su ciudad.') {
    const text = clean(box.value, NO_MAX);
    if (box.readOnly) return false;
    if (mic.getAttribute('aria-pressed') === 'true') mic.click();
    box.readOnly = split.disabled = true; split.textContent = 'Separando…';
    let done = false, problem = nothing;
    try { done = await readRanking(text, () => box.isConnected); } catch (e) { problem = friendly(e, 'No pude leer el ranking.'); }
    if (!box.isConnected) return Boolean(done);
    box.readOnly = split.disabled = false; split.textContent = 'Separar en los diez';
    say(problem, true); box.scrollIntoView({block: 'center'}); box.focus({preventScroll: true});
    return false;
  }
  box.share = share;
  // Un toque: lee lo copiado y lo reparte. Si el teléfono no deja leerlo, se pega en el cuadro.
  async function pasteText() {
    let text = '';
    try { text = clean(await navigator.clipboard.readText(), NO_MAX); } catch {}
    if (!box.isConnected) return;
    if (text.length < 8) { box.focus(); return say('Mantén el dedo en el cuadro y toca «Pegar».'); }
    box.value = text; boxChanged();
    await share('Lo que tienes copiado no trae equipos. Copia tu ranking y pégalo aquí.');
  }

  const noteBox = h('div', {class: 'rd-pr-note', tabindex: '-1'});
  const paintNote = () => {
    const n = d.note;
    noteBox.replaceChildren(...(n ? [h('p', {class: 'rd-notice rd-notice-' + n.kind, role: 'status'}, n.text, ' ',
      n.before ? h('button', {type: 'button', class: 'rd-link', onclick: () => { Object.assign(d, JSON.parse(n.before), {note: null, open: -1}); keepRank(); showRankingSection(); }}, 'Deshacer') : null,
      n.reset ? h('button', {type: 'button', class: 'rd-link', onclick: restart}, 'Empezar de nuevo') : null)] : []));
  };
  const restart = () => {
    if (rankTouched(d) && !confirm('¿Empezar de nuevo? Se borran el orden y los textos que llevas.')) return;
    dropRank(sport); showRankingSection();
  };

  const live = h('p', {class: 'rd-visually-hidden', role: 'status', id: 'rdRankLive'});
  const list = h('ol', {class: 'rd-pr', id: 'rdRankList'});
  const leaving = h('p', {class: 'rd-help rd-pr-leaving'});
  const progress = h('span', {class: 'rd-pr-progress', id: 'rdRankProgress'});
  const hasText = id => Boolean(oneLine(d.texts[id]));

  function paintMark(row, id, i) {
    row.querySelector('.rd-pr-n b').textContent = String(i + 1);
    const [text, tone] = moveText(previous, id, i), mark = row.querySelector('.rd-pr-n small');
    mark.textContent = text; mark.dataset.tone = tone;
  }
  function paintDone() {
    [...list.children].forEach((row, i) => {
      const id = d.order[i], done = hasText(id);
      row.classList.toggle('rd-pr-done', done);
      row.querySelector('.rd-pr-state').textContent = done ? 'Con texto' : '';
      row.querySelector('.rd-pr-peek').textContent = done ? oneLine(d.texts[id], 120) : id ? 'Escribe su explicación' : '';
    });
    const without = d.order.map((id, i) => hasText(id) ? 0 : i + 1).filter(Boolean);
    progress.textContent = !without.length ? 'Los diez con su texto' : without.length === 10 ? 'Todavía sin textos'
      : without.length > 5 ? (10 - without.length) + ' de 10 con texto' : 'Sin texto: ' + listOf(without.map(String));
    const out = previous.filter(id => rankTeam(sport, id) && !d.order.includes(id)).map(nameOf);
    leaving.textContent = out.length ? (out.length > 1 ? 'Salen: ' : 'Sale: ') + listOf(out) + '.' : '';
  }
  function subtitles() {
    [...list.children].forEach((row, i) => {
      row.querySelector('.rd-pr-sub').textContent = teamWeek(sport, d.order[i], week()).result;
      const info = row.querySelector('.rd-pr-info');
      if (info) info.textContent = teamWeek(sport, d.order[i], week()).next;
    });
  }

  function move(from, to, focus) {
    if (to < 0 || to > 9 || from === to) return;
    const openId = d.open >= 0 ? d.order[d.open] : null;
    const [id] = d.order.splice(from, 1); d.order.splice(to, 0, id);
    if (openId != null) d.open = d.order.indexOf(openId);
    keepRank(); paintRows();
    live.textContent = nameOf(id) + ', puesto ' + (to + 1);
    if (focus) list.children[to].querySelector(focus)?.focus({preventScroll: true});
  }
  // Quita el panel abierto sin rehacer la fila (así no se corta un arrastre).
  function closePanel() {
    const row = list.children[d.open];
    d.open = -1;
    if (!row) return;
    row.querySelector('.rd-mic[aria-pressed="true"]')?.click();
    row.querySelector('.rd-pr-panel')?.remove();
    row.classList.remove('rd-pr-on');
    row.querySelector('.rd-pr-open').setAttribute('aria-expanded', 'false');
  }
  function openPanel(i, write) {
    closePanel();
    if (!d.order[i]) return chooseTeam(i);
    const row = list.children[i];
    d.open = i;
    row.classList.add('rd-pr-on');
    row.querySelector('.rd-pr-open').setAttribute('aria-expanded', 'true');
    row.append(panel(i));
    fitWhy(row.querySelector('.rd-pr-why'));
    if (write) { row.scrollIntoView({block: 'start'}); row.querySelector('.rd-pr-why').focus({preventScroll: true}); }
  }
  function fitWhy(box) { if (box?.isConnected) { box.style.height = 'auto'; box.style.height = Math.max(132, box.scrollHeight + 2) + 'px'; } }
  function panel(i) {
    const id = d.order[i];
    const hint = h('p', {class: 'rd-help'});
    const paintHint = () => {
      hint.textContent = 'El título sale solo: «' + (i + 1) + '. ' + nameOf(id) + '». ' + (i > 2 ? 'Tu explicación va debajo, en la nota.'
        : (d.texts[id] || '').length > PHOTO_COMFY ? 'Tu explicación va en la nota y en su foto. Es larga: en la foto la letra sale pequeña.' : 'Tu explicación va en la nota y en su foto.');
    };
    const change = v => { d.texts[id] = v; keepRank(); paintDone(); paintHint(); fitWhy(why); };
    const why = h('textarea', {rows: 4, class: 'rd-pr-why', id: 'rdRankWhy', 'aria-label': 'Texto de ' + nameOf(id), placeholder: '¿Por qué va en el ' + (i + 1) + '?', oninput: () => change(why.value)});
    why.value = d.texts[id] || '';
    paintHint();
    const nextUp = d.order.findIndex((x, k) => k > i && x);
    return h('div', {class: 'rd-pr-panel'},
      h('p', {class: 'rd-pr-info'}, teamWeek(sport, id, week()).next),
      h('label', {class: 'rd-pr-label', for: 'rdRankWhy'}, 'Tu explicación'),
      h('div', {class: 'rd-input'}, why, micButton(why, change)), hint,
      writer() ? improveBox(() => why.value, v => { why.value = v; change(v); }, 'nota') : null,
      h('div', {class: 'rd-pr-tools'},
        h('button', {type: 'button', class: 'rd-button rd-pr-up', disabled: i === 0, onclick: () => move(i, i - 1, '.rd-pr-up')}, 'Subir'),
        h('button', {type: 'button', class: 'rd-button rd-pr-down', disabled: i === 9, onclick: () => move(i, i + 1, '.rd-pr-down')}, 'Bajar'),
        h('button', {type: 'button', class: 'rd-button', onclick: () => chooseTeam(i)}, 'Cambiar equipo')),
      nextUp > 0
        ? h('button', {type: 'button', class: 'rd-button rd-pr-next', onclick: () => openPanel(nextUp, true)}, 'Siguiente: ' + (nextUp + 1) + '. ' + (sport === 'nfl' ? nickname(rankTeam(sport, d.order[nextUp])) : nameOf(d.order[nextUp])))
        : h('button', {type: 'button', class: 'rd-button rd-pr-next', onclick: () => { closePanel(); go.focus(); }}, 'Listo'));
  }
  function chooseTeam(i) {
    const out = d.order[i];
    const free = state.teams[sport].filter(t => !d.order.includes(String(t.id)));
    // Primero los que estaban en el ranking vigente.
    free.sort((a, b) => previous.includes(String(b.id)) - previous.includes(String(a.id)));
    openDialog(out ? '¿Quién entra por ' + nameOf(out) + '?' : '¿Quién va en el ' + (i + 1) + '?', h('div', {class: 'rd-pr-pick'},
      free.map(t => h('button', {type: 'button', class: 'rd-pr-choice', onclick: () => {
        const open = d.open;
        d.order[i] = String(t.id); closeDialog(); keepRank(); paintRows();
        if (open === i || !out) openPanel(i);
        live.textContent = t.name + ', puesto ' + (i + 1);
      }}, crestOf(t), h('span', null, t.name, h('small', null, teamWeek(sport, String(t.id), week()).result))))));
  }

  /* Arrastrar por el asa: la fila sigue al dedo, las demás se recorren y el número y la
   * flecha se ven al momento. Con teclado, flechas arriba y abajo. */
  function drag(ev) {
    if (ev.button || !ev.isPrimary) return;
    ev.preventDefault();
    const grip = ev.currentTarget, row = grip.closest('li'), rows = [...list.children], from = rows.indexOf(row);
    if (d.open >= 0) { // el panel abierto se cierra sin que la fila se mueva del dedo
      const top = row.getBoundingClientRect().top;
      closePanel(); window.scrollBy(0, row.getBoundingClientRect().top - top);
    }
    try { grip.setPointerCapture(ev.pointerId); } catch {}
    const pitch = rows[1].offsetTop - rows[0].offsetTop, start = ev.clientY + window.scrollY;
    let y = ev.clientY, to = from, frame = 0;
    row.classList.add('rd-pr-drag'); list.classList.add('rd-pr-dragging');
    const place = () => {
      const by = Math.max(-from * pitch, Math.min((9 - from) * pitch, y + window.scrollY - start));
      row.style.transform = 'translateY(' + by + 'px)';
      const at = Math.max(0, Math.min(9, Math.round(from + by / pitch)));
      if (at === to) return;
      to = at;
      const order = [...d.order]; order.splice(to, 0, order.splice(from, 1)[0]);
      rows.forEach((r, k) => {
        const shift = k > from && k <= to ? -1 : k < from && k >= to ? 1 : 0;
        if (r !== row) r.style.transform = shift ? 'translateY(' + shift * pitch + 'px)' : '';
        paintMark(r, d.order[k], order.indexOf(d.order[k]));
      });
    };
    const edge = () => {
      const by = y < 120 ? -9 : y > window.innerHeight - 130 ? 9 : 0;
      if (by) { window.scrollBy(0, by); place(); }
      frame = requestAnimationFrame(edge);
    };
    const onMove = e => { if (e.pointerId === ev.pointerId) { y = e.clientY; place(); } };
    const end = e => {
      if (e.pointerId !== ev.pointerId) return;
      cancelAnimationFrame(frame);
      grip.removeEventListener('pointermove', onMove);
      grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
      list.classList.remove('rd-pr-dragging'); row.classList.remove('rd-pr-drag');
      rows.forEach(r => { r.style.transform = ''; });
      if (e.type === 'pointerup' && to !== from) move(from, to); else paintRows();
    };
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    frame = requestAnimationFrame(edge);
  }
  function paintRows() {
    const open = d.open;
    d.open = -1;
    list.replaceChildren(...d.order.map((id, i) => {
      const team = rankTeam(sport, id);
      const row = h('li', {class: 'rd-pr-row', 'data-id': id},
        h('span', {class: 'rd-pr-n'}, h('b'), h('small')),
        h('button', {type: 'button', class: 'rd-pr-open', 'aria-expanded': 'false', onclick: () => { if (d.open === i) closePanel(); else openPanel(i, !hasText(id)); }},
          crestOf(team), h('span', {class: 'rd-pr-name'}, nameOf(id), h('small', {class: 'rd-pr-sub'}), h('small', {class: 'rd-pr-peek'})), h('span', {class: 'rd-visually-hidden rd-pr-state'})),
        h('button', {type: 'button', class: 'rd-pr-grip', 'aria-label': 'Mover ' + nameOf(id) + ': arrastra, o usa las flechas arriba y abajo', onpointerdown: drag,
          onkeydown: ev => { const by = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0; if (by) { ev.preventDefault(); move(i, i + by, '.rd-pr-grip'); } }},
          h('span', {'aria-hidden': 'true'})));
      paintMark(row, id, i);
      return row;
    }));
    subtitles(); paintDone();
    if (open >= 0 && d.order[open]) openPanel(open);
  }

  const status = h('div', {class: 'rd-form-status', role: 'status'});
  const go = h('button', {type: 'button', class: 'rd-button rd-primary', onclick: async () => {
    // Quedó texto en el cuadro: primero se reparte, para que no se quede fuera de la nota.
    if (oneLine(d.box)) { await share('Lo que hay en el cuadro no trae equipos y no saldría en la nota. Añade los equipos o bórralo.'); return; }
    const empty = d.order.map((id, i) => id ? 0 : i + 1).filter(Boolean);
    if (empty.length) { status.replaceChildren(notice('Falta el equipo del ' + listOf(empty.map(String)) + '.', 'error')); return; }
    if (!oneLine(d.edition)) { status.replaceChildren(notice('Escribe la semana o jornada.', 'error')); edition.focus(); return; }
    closePanel(); keepRank(true);
    state.texto = '';
    if (sport === 'nfl') await loadRankGames(); // los resultados salen en las fotos
    const pkg = rankPkg(d);
    if (pkg.missing.length) { status.replaceChildren(notice(pkg.missing.join(' '), 'error')); return; }
    d.note = null;
    state.pkg = pkg;
    await showPreview();
  }}, 'Ver cómo queda');

  show(sectionTabs(), h('section', {class: 'rd-card rd-compose'},
    h('h1', null, 'Power Rankings'),
    sports,
    h('div', {class: 'rd-pr-week'}, h('label', {for: 'rdRankEdition'}, sport === 'champions' ? 'Jornada' : 'Semana'), edition),
    h('div', {class: 'rd-pr-box'}, h('div', {class: 'rd-input'}, box, mic), hint, paste, split),
    noteBox,
    h('p', {class: 'rd-help'}, 'Toca un equipo para escribir su explicación. Arrastra para moverlo.'),
    list, leaving, live, status),
  h('div', {class: 'rd-bar rd-pr-bar'}, progress, go));
  paintNote(); paintRows(); boxChanged();
  if (sport === 'nfl' && !state.rankGames) loadRankGames().then(() => {
    if (!list.isConnected) return;
    if (!d.editionTouched && !rankTouched(d)) { d.edition = nextEdition(sport) || d.edition; edition.value = d.edition; }
    subtitles();
  });
}
/* Qué dicen las fotos del ranking (24 dic, regla de Eduard para todos los Power Rankings):
 * la noticia primero, el podio al final y una polémica para cerrar. Sale solo del ranking
 * vigente y, en la NFL, de los partidos de la semana. Lo que cambie el admin en la vista
 * previa va en pkg.fotos {titulo, lineas: {id}, polemica} y manda sobre lo automático. */
const ORDINALS = ['primeros', 'segundos', 'terceros', 'cuartos', 'quintos', 'sextos', 'séptimos', 'octavos', 'novenos', 'décimos'];
const places = n => ['', 'un puesto', 'dos puestos', 'tres puestos', 'cuatro puestos', 'cinco puestos', 'seis puestos', 'siete puestos', 'ocho puestos', 'nueve puestos'][n] || n + ' puestos';
const PLURAL = {Ganó: 'Ganaron', Perdió: 'Perdieron', Empató: 'Empataron', Descansó: 'Descansaron'};
const plural = text => text.replace(/^\S+/, v => PLURAL[v] || v);
// Una frase para la foto, con palabras del admin: la primera corta que traiga un dato; si no,
// la primera corta; si todas son largas, el arranque de la primera hasta los dos puntos o una coma.
function shortLine(text) {
  const all = oneLine(text, NO_MAX).replace(/([.!?…]["»”)]*)\s+/g, '$1\n').split('\n')
    .map(s => s.replace(/\s*—[^—]*—\s*/g, ' ').replace(/\s*\([^)]*\)/g, '').replace(/\s+([,;:.])/g, '$1').replace(/[.,;:\s]+$/, '').trim()).filter(Boolean);
  const fits = all.filter(s => s.length >= 18 && s.length <= 90), pick = fits.find(s => /\d/.test(s)) || fits[0];
  if (pick || !all.length) return pick || '';
  if (all[0].length <= 90) return all[0];
  const head = all[0].slice(0, 90), stop = head.search(/[:;]/), comma = stop >= 15 ? stop : head.lastIndexOf(',');
  return comma >= 15 ? head.slice(0, comma) : head.slice(0, head.lastIndexOf(' ')) + '…';
}
function rankPhotos(pkg) {
  const own = pkg.fotos = {titulo: '', polemica: '', ...pkg.fotos, lineas: {...pkg.fotos?.lineas}};
  const {sport, teams} = pkg, nfl = sport === 'nfl', week = nfl ? editionNumber(pkg.edition) : 0;
  const rankOf = id => teams.findIndex(t => t.id && t.id === id) + 1, called = t => nfl ? 'los ' + nickname(t) : t.name;
  const games = week ? state.rankGames || [] : [], plays = id => g => g.home_id === id || g.away_id === id;
  // El partido de la semana, siempre con el marcador del ganador primero.
  const played = id => {
    const g = games.find(x => x.week === week && plays(id)(x) && isPlayed(x)); if (!g) return null;
    const home = g.home_id === id, diff = (g.home_score - g.away_score) * (home ? 1 : -1);
    return {diff, score: Math.max(g.home_score, g.away_score) + '-' + Math.min(g.home_score, g.away_score), rival: rankTeam('nfl', home ? g.away_id : g.home_id)};
  };
  const result = id => {
    const g = played(id);
    if (g?.rival) return (g.diff > 0 ? 'Ganó ' : g.diff < 0 ? 'Perdió ' : 'Empató ') + g.score + (g.diff > 0 ? ' a los ' : ' con los ') + nickname(g.rival);
    return !g && games.some(x => x.week === week && isPlayed(x)) && !games.some(x => x.week === week && plays(id)(x)) ? 'Descansó' : '';
  };
  // El siguiente partido; si el rival es del podio y todavía no ha salido, solo su número.
  const next = (id, rank) => {
    const g = games.find(x => x.week === week + 1 && plays(id)(x)), at = g ? new Date(g.kickoff) : 0, home = g?.home_id === id;
    const rival = g && rankTeam('nfl', home ? g.away_id : g.home_id);
    if (!rival || !(at > Date.now())) return '';
    const f = options => new Intl.DateTimeFormat('es', {timeZone: 'America/Toronto', ...options}).format(at), r = rankOf(rival.id);
    return 'El ' + f({weekday: 'long'}) + (at - Date.now() > 6 * 86400000 ? ' ' + f({day: 'numeric'}) : '') + (home ? ' reciben a' : ' visitan a') + (r && r < rank ? 'l número ' + r : ' los ' + nickname(rival));
  };
  teams.forEach((t, i) => {
    t.resultado = nfl && t.id ? result(t.id) : '';
    if (i > 2) return;
    t.proximo = nfl && t.id ? next(t.id, i + 1) : '';
    const frase = oneLine(t.frase, NO_MAX), texto = oneLine(t.texto, NO_MAX);
    t.lineaAuto = frase && frase.length <= 100 && !texto.startsWith(frase) ? frase.replace(/\.$/, '') : shortLine(texto || frase);
    t.linea = oneLine(own.lineas[t.id], NO_MAX) || t.lineaAuto;
  });

  // La noticia: quién sale; si no sale nadie, el número uno nuevo o el que más se movió.
  const previous = rankPrevious(sport).slice(0, 10), name = t => nfl ? 'Los ' + nickname(t) : t.name;
  const outs = previous.map((id, i) => ({team: rankTeam(sport, id), was: i + 1})).filter(o => o.team && !rankOf(String(o.team.id))), out = outs[0];
  const mover = teams.slice(3).filter(t => t.id && t.move !== 'new' && Math.abs(t.move) > 1).sort((a, b) => Math.abs(b.move) - Math.abs(a.move))[0];
  const tail = id => { const r = nfl ? plural(result(id)) : ''; return r ? ' ' + r + '.' : ''; };
  const week_ = /^(?:semana|jornada)\b/i.test(oneLine(pkg.edition)) ? ' de la ' + oneLine(pkg.edition, 60) : '';
  let hook;
  if (out) hook = {titulo: name(out.team) + ', fuera del top 10', linea: (nfl ? 'Eran ' + ORDINALS[out.was - 1] : 'Estaba en el puesto ' + out.was) + '.' + tail(String(out.team.id)),
    equipo: {id: String(out.team.id), name: out.team.name, logo: out.team.logo || ''}, portada: outs.length > 1 ? '¿Quiénes entraron en su lugar?' : '¿Quién entró en su lugar?'};
  else if (previous.length && teams[0].id && teams[0].move) hook = {titulo: 'Hay nuevo número uno', linea: 'Los diez, del último al primero.', numero: '1', portada: '¿Quién manda ahora?'};
  else if (mover) hook = {titulo: name(mover) + (nfl ? (mover.move > 0 ? ' suben ' : ' caen ') : (mover.move > 0 ? ' sube ' : ' cae ')) + places(Math.abs(mover.move)),
    linea: 'Del ' + (rankOf(mover.id) + mover.move) + ' al ' + rankOf(mover.id) + '.' + tail(mover.id), equipo: {id: mover.id, name: mover.name, logo: mover.logo}, portada: 'Mira los diez, uno por uno'};
  else hook = {titulo: 'El top 10' + week_, linea: 'Los diez, del último al primero.', numero: '10', portada: 'Mira los diez, uno por uno'};
  pkg.tituloAuto = hook.titulo;
  pkg.gancho = {...hook, titulo: oneLine(own.titulo, NO_MAX) || hook.titulo};

  // La polémica: el que ganó y va por debajo del que perdió; si no, el que perdió y no bajó;
  // si no, el cambio de la semana; si no, el uno contra el dos.
  const upset = teams.map((t, i) => { const g = t.id && played(t.id), r = g?.rival && g.diff > 0 ? rankOf(String(g.rival.id)) : 0; return r && r < i + 1 ? {win: t, lose: teams[r - 1], a: r, b: i + 1, score: g.score, diff: g.diff} : null; })
    .filter(Boolean).sort((x, y) => (y.b - y.a) - (x.b - x.a) || y.diff - x.diff)[0];
  const spared = teams.find(t => t.id && t.move !== 'new' && t.move >= 0 && played(t.id)?.diff < 0);
  const fresh = teams.find(t => t.id && t.move === 'new');
  let row;
  if (upset) {
    // «Carolina» o, si la ciudad tiene dos equipos, «Los Rams».
    const cities = [upset.win, upset.lose].map(t => t.name.split(' ').slice(0, -1).join(' ')), shared = cities.some(c => /^(?:New York|Los Angeles)$/.test(c)), under = places(upset.b - upset.a) + ' por debajo.';
    row = {texto: shared ? `Los ${nickname(upset.win)} les ganaron ${upset.score} a los ${nickname(upset.lose)} y van ${under}` : `${cities[0]} le ganó ${upset.score} a ${cities[1]} y va ${under}`,
      equipos: [{id: upset.lose.id, puesto: upset.a}, {id: upset.win.id, puesto: upset.b}], pregunta: '¿Quién está mal puesto?'};
  } else if (spared) row = {texto: `${name(spared)} ${plural(spared.resultado).replace(/^P/, 'p')} y ${spared.move ? 'suben al' : 'siguen en el'} ${rankOf(spared.id)}.`, equipos: [{id: spared.id, puesto: rankOf(spared.id)}], pregunta: '¿Se lo merecen?'};
  else if (out && fresh) row = {texto: nfl ? `Salen ${called(out.team)} y entran ${called(fresh)}.` : `Sale ${called(out.team)} y entra ${called(fresh)}.`,
    equipos: [{id: String(out.team.id), puesto: 'Fuera'}, {id: fresh.id, puesto: rankOf(fresh.id)}], pregunta: '¿Estás de acuerdo?'};
  else row = {texto: 'El uno y el dos, según CAM Sports.', equipos: [{id: teams[0].id, puesto: 1}, {id: teams[1].id, puesto: 2}], pregunta: '¿Quién debería ser el número uno?'};
  pkg.polemicaAuto = row.texto;
  pkg.polemica = {texto: oneLine(own.polemica, NO_MAX) || row.texto, equipos: row.equipos};
  pkg.preguntaAuto = row.pregunta;
  if (!pkg.preguntaTouched) pkg.pregunta = row.pregunta;
  // La entradilla tampoco dice el podio.
  const summary = pkg.gancho.titulo.replace(/[.\s]+$/, '') + '. ' + pkg.gancho.linea;
  if (!oneLine(pkg.summary) || pkg.summary === pkg.autoSummary) pkg.summary = summary;
  pkg.autoSummary = summary;
  return pkg;
}
// De la mesa a la publicación, con lo que ya se hubiera cambiado en la vista previa.
function rankPkg(d) {
  const pkg = normalize({kind: 'power_rankings', sport: d.sport, edition: d.edition, intro: d.intro,
    title: d.title || rankTitle(d.sport, d.edition), summary: d.summary, pregunta: d.pregunta, fotos: d.fotos,
    teams: d.order.map(id => ({id, frase: firstSentence(d.texts[id] || ''), texto: clean(d.texts[id] || '', NO_MAX)}))});
  for (const [net, text] of Object.entries(d.nets || {})) { pkg.texts[net] = text; (pkg.touched = pkg.touched || {})[net] = true; }
  return pkg;
}
const rankTitle = (sport, edition) => 'Power Rankings ' + RANK_LABEL_SPORT[sport] + (oneLine(edition, 60) ? ' · ' + oneLine(edition, 60) : '');
// Y de vuelta a la mesa: nada de lo cambiado en la vista previa se pierde.
function rankFromPkg(pkg) {
  const d = rankDraft(pkg.sport);
  d.order = pkg.teams.map(t => String(t.id || ''));
  pkg.teams.forEach(t => { if (t.id && oneLine(t.texto)) d.texts[t.id] = t.texto; });
  if (pkg.edition !== d.edition) { d.edition = pkg.edition; d.editionTouched = true; }
  d.intro = pkg.intro || '';
  d.title = pkg.title !== rankTitle(pkg.sport, pkg.edition) ? pkg.title : '';
  d.summary = pkg.summary !== pkg.autoSummary ? pkg.summary : '';
  d.pregunta = pkg.preguntaTouched ? pkg.pregunta : '';
  d.fotos = pkg.fotos;
  d.nets = Object.fromEntries(Object.keys(pkg.touched || {}).map(net => [net, pkg.texts[net]]));
  d.note = null; d.open = -1;
  state.section = 'ranking'; state.rankSport = pkg.sport; state.pkg = null;
  try { localStorage.setItem('cam_redaccion_seccion', 'ranking'); } catch {}
  keepRank(); showRankingSection();
}

/* ---------- Sección Top 10: los diez mejores jugadores del mundo (29 dic) ----------
 * Eduard: «añade que podamos elegir fácil los 10 mejores del mundo y que el formato sea
 * entretenido de compartir», «que la publicación sea de los admins, cada quien va a tener su
 * top 10» y «un mini sistema de puntos… y al final que salga la lista de los 3». El 30 dic: «que sea
 * un poco nuestro balón de oro»: se cuenta del 10 al 1 y los puntos salen al final.
 * La pirámide para elegir, la suma y las fotos están en cam-top-jugadores.js, que no depende
 * de la Redacción (después será para la gente); aquí, lo de los admins. Cada lista se guarda
 * sola en la base (cam_redaccion_top10_guardar), para que cada uno la haga en su teléfono y se
 * junten al publicar. Como en la quiniela, uno puede poner la de otro. */
const TOP_DRAFT = 'cam_redaccion_top10';
const topMonth = () => { const t = new Intl.DateTimeFormat('es-MX', {timeZone: TZ, month: 'long', year: 'numeric'}).format(new Date()).replace(' de ', ' '); return Top.capital(t); };
// De la base al teléfono: {id, frase}, y quien se añadió a mano con su nombre, país y club.
const topIn = row => { if (!row) return null; const p = Top.byId(row.id); return p || (row.name ? {...Top.custom(row.name), country: oneLine(row.country, 40), club: oneLine(row.club, 40)} : null); };
const topOut = a => a.lista.map(p => !p ? null : {id: p.id, ...(p.propio ? {name: p.name, country: p.country, club: p.club} : {}), ...(oneLine(a.frases[p.id]) ? {frase: clean(a.frases[p.id], NO_MAX)} : {})});
function topFill(a, rows) {
  a.lista = Array.from({length: 10}, (_, i) => topIn(rows?.[i]));
  (rows || []).forEach(x => { if (x?.id && x.frase) a.frases[x.id] = x.frase; });
}
const topLocal = () => { const v = readLocal(TOP_DRAFT); return v?.v === 2 ? v : {v: 2, pend: {}, extra: {}, old: v?.v === 1 ? v : null}; };
const topFull = a => a.lista.every(Boolean), topCount = a => a.lista.filter(Boolean).length;
const topNow = () => state.top.admins.find(a => a.id === state.top.who) || state.top.admins[0];
/* Las listas de los tres. Lo que este teléfono no llegó a guardar (sin conexión) manda si es
 * más nuevo que lo de la base, y se vuelve a mandar. `keep`: la que se está tocando no se pisa. */
async function loadTop(keep = '') {
  const {data, error} = await sb.rpc('cam_redaccion_top10');
  if (error) throw error;
  const local = topLocal(), t = state.top = state.top || {admins: [], who: '', note: null, extra: local.extra || {}};
  t.admins = (data?.admins || []).map(x => {
    const id = String(x.user_id), a = t.admins.find(v => v.id === id) || {id, lista: Array(10).fill(null), frases: {}};
    const mine = local.pend[id], same = Boolean(a.cuando) && +new Date(a.cuando) === +new Date(x.cuando || 0);
    Object.assign(a, {label: x.label, por: x.por || '', cuando: x.cuando || ''});
    if (id === keep && (a.dirty || same)) return a;
    if (mine && (!x.cuando || mine.at > new Date(x.cuando).getTime())) { topFill(a, mine.lista); a.dirty = true; saveTop(a, 0); }
    else topFill(a, x.lista);
    return a;
  });
  t.at = Date.now();
  if (!t.admins.length) throw Error('No encontré a los administradores.');
  if (!t.admins.some(a => a.id === t.who)) t.who = (t.admins.find(a => a.id === String(data.yo)) || t.admins[0]).id;
  // Quien empezó su lista antes de que se guardaran en la base no la pierde.
  const old = local.old, me = t.admins.find(a => a.id === String(data.yo));
  if (old && Array.isArray(old.lista) && me && !me.cuando && !topCount(me)) {
    topFill(me, old.lista.map(p => !p ? null : typeof p === 'string' ? {id: p, frase: old.frases?.[p]} : {...p, frase: old.frases?.[p.id]}));
    if (topCount(me)) { me.dirty = true; saveTop(me, 0); }
  }
  return t;
}
const keepTopLocal = change => { const v = topLocal(); delete v.old; change(v); writeLocal(TOP_DRAFT, Object.keys(v.pend).length || Object.keys(v.extra).length ? v : null); };
// Se guarda sola, medio segundo después del último toque. Si no hay conexión, se queda aquí.
function saveTop(a, wait = 600) {
  a.dirty = true; a.turn = (a.turn || 0) + 1;
  keepTopLocal(v => { v.pend[a.id] = {at: Date.now(), lista: topOut(a)}; });
  clearTimeout(a.timer); a.timer = setTimeout(() => { a.saving = sendTop(a); }, wait);
}
async function sendTop(a) {
  const turn = a.turn;
  const {data, error} = await Promise.resolve(sb.rpc('cam_redaccion_top10_guardar', {p_user: a.id, p_lista: topOut(a)})).catch(e => ({error: e}));
  if (turn !== a.turn) return; // cambió mientras se guardaba: ya va otra
  a.failed = error ? friendly(error, 'No se pudo guardar.') : '';
  if (!error) { a.dirty = false; a.cuando = data || new Date().toISOString(); a.por = a.id === state.user?.id ? '' : state.name; keepTopLocal(v => { delete v.pend[a.id]; }); }
  state.top?.paint?.();
}
// Antes de juntarlas: que no quede nada por mandar.
async function flushTop() {
  for (const a of state.top?.admins || []) if (a.dirty) { clearTimeout(a.timer); a.saving = sendTop(a); }
  await Promise.all((state.top?.admins || []).map(a => a.saving));
}
window.addEventListener('online', () => { if (state.top) flushTop(); });
// Al volver a la página, lo que hayan elegido los otros.
async function refreshTop() {
  const t = state.top, a = t && topNow(); if (!a || state.pkg || state.section !== 'top' || Date.now() - t.at < 5000) return;
  const before = JSON.stringify(topOut(a));
  try { await loadTop(a.id); } catch { return; }
  if (state.pkg || state.section !== 'top') return;
  if (JSON.stringify(topOut(topNow())) === before) t.paint?.(); else showTopSection();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshTop(); });

/* La lista pegada o dictada → [{n, p, texto, raw, nuevo}]. Un jugador por renglón («3. Yamal:
 * porque…», también del 10 al 1), separados por comas o dichos de corrido. */
function readTop(text) {
  const rows = clean(text, NO_MAX).split('\n').map(r => r.replace(/\*\*|^#+\s*|^[\s•·▪◦*\-–—]+/g, '').trim()).filter(Boolean);
  const who = raw => {
    const name = oneLine(raw.replace(/\([^)]*\)/g, ' ').replace(/[.,;]+$/, ''), 60), near = Top.find(name) || Top.PLAYERS.find(p => p.name === Once.findName(name, Top.PLAYERS));
    return near ? {p: near} : {p: Top.custom(name), nuevo: true};
  };
  const numbered = rows.map(r => r.match(/^(?:(?:el|n[uú]mero)\s+)*(\d{1,2})\s*(?:\.º|º|°|[.):\-–—]|\s)\s*(.+)$/i)).map(m => m && Number(m[1]) >= 1 && Number(m[1]) <= 10 ? m : null);
  const cut = s => { const m = s.match(/^([^:—–]{2,60}?)\s*(?::|—|–|\s-\s)\s*(.+)$/); return m ? [m[1], m[2]] : [s, '']; };
  if (numbered.filter(Boolean).length >= 3) {
    const out = [];
    rows.forEach((r, i) => {
      const m = numbered[i];
      if (!m) { if (out.length) out.at(-1).texto = (out.at(-1).texto + '\n\n' + r).trim(); return; }
      const [name, texto] = cut(m[2]); out.push({n: Number(m[1]), texto, raw: name, ...who(name)});
    });
    return out;
  }
  const parts = rows.length >= 5 ? rows.map(cut) : rows.length === 1 && (rows[0].match(/,/g) || []).length >= 3 ? rows[0].replace(/\s+y\s+(?=[^,]+$)/, ', ').split(',').map(s => [s.trim(), '']).filter(p => p[0]) : null;
  if (parts) {
    // Sin números: un título suelto arriba («Mi top 10») no es un jugador.
    const list = parts.map(([name, texto]) => ({texto, raw: name, ...who(name)})).filter((x, i) => !(x.nuevo && (/\btop\b|mejores|mundo/i.test(x.raw) || x.raw.length > 32)));
    return list.slice(0, 10).map((x, i) => ({n: i + 1, ...x}));
  }
  return Once.hearLineup(rows.join(' '), Top.PLAYERS).players.filter(p => p.known).slice(0, 10).map((x, i) => ({n: i + 1, texto: '', raw: x.name, p: Top.PLAYERS.find(p => p.name === x.name)}));
}
// Pone en la pirámide lo leído. Lo que falte se queda vacío para tocarlo. false si no había nadie.
function useTop(text) {
  const found = readTop(text), d = topNow(), used = new Set(), lista = Array(10).fill(null), before = {lista: d.lista, frases: {...d.frases}};
  for (const x of found) {
    if (!x.p || used.has(x.p.id) || lista[x.n - 1]) continue;
    used.add(x.p.id); lista[x.n - 1] = x.p; if (oneLine(x.texto)) d.frases[x.p.id] = clean(x.texto, NO_MAX);
  }
  if (used.size < 2 || !found.some(x => !x.nuevo)) return false;
  d.lista = lista;
  const gaps = lista.map((p, i) => p ? 0 : i + 1).filter(Boolean), odd = lista.filter(p => p?.propio).map(p => p.name);
  state.top.note = {kind: gaps.length || odd.length ? 'warn' : 'info', before, text: (gaps.length ? 'Falta' + (gaps.length > 1 ? 'n los puestos ' : ' el puesto ') + listOf(gaps.map(String)) + ': tócalo' + (gaps.length > 1 ? 's' : '') + ' en la lista.' : 'Listo: los diez en su sitio.')
    + (odd.length ? ' A ' + listOf(odd) + ' no lo' + (odd.length > 1 ? 's' : '') + ' tenía: toca su camiseta para poner país y club.' : '')};
  saveTop(d); showTopSection();
  return true;
}
function topTextDialog(kind, preset = '', problem = '') {
  const area = h('textarea', {id: 'rdTopText', rows: 7, 'aria-label': 'Tu lista', placeholder: '1. …\n2. …\n3. …'}), status = h('div', {class: 'rd-form-status', role: 'status'});
  area.value = preset;
  if (problem) status.append(notice(problem, 'error'));
  const mic = micButton(area, () => {}, list => list.sort((a, b) => Once.countNames(b, book) - Once.countNames(a, book))[0]), book = Once.book(Top.PLAYERS), live = mic.tagName === 'BUTTON';
  const stop = () => { if (live && mic.getAttribute('aria-pressed') === 'true') mic.click(); };
  const go = h('button', {type: 'button', class: 'rd-button rd-primary rd-wide', onclick: () => {
    stop();
    if (useTop(area.value)) closeDialog(); else status.replaceChildren(notice('No encontré jugadores en ese texto. Escribe cada uno con su nombre.', 'error'));
  }}, 'Poner a los diez');
  openDialog(kind === 'dictar' ? 'Dictar la lista' : 'Pegar mi lista', h('div', {class: 'rd-hear'},
    h('p', {class: 'rd-help'}, kind === 'dictar' ? 'Di los nombres del 1 al 10, uno detrás de otro.' : 'Uno por renglón, con número o sin él. Si pones dos puntos, lo que sigue es su porqué: «1. Kane: …».'),
    h('div', {class: 'rd-input'}, area, mic), go, status));
  $('#rdDialog').addEventListener('close', stop, {once: true});
  if (kind === 'dictar' && live) mic.click(); else area.focus();
}
async function pasteTop() {
  let text = '';
  try { text = clean(await navigator.clipboard.readText(), NO_MAX); } catch { return topTextDialog('pegar'); }
  if (text.length < 8) return topTextDialog('pegar', text);
  if (!useTop(text)) topTextDialog('pegar', text, 'Lo que tienes copiado no trae jugadores. Copia tu lista y pégala aquí.');
}
function showTopSection() {
  if (!state.top) {
    const box = h('section', {class: 'rd-card rd-center'}, h('p', {class: 'rd-muted'}, 'Cargando los top 10…'));
    show(sectionTabs(), box);
    loadTop().then(() => { if (box.isConnected) showTopSection(); }).catch(e => { state.top = null; box.replaceChildren(notice(friendly(e, 'No pude cargar los top 10.'), 'error'), h('button', {type: 'button', class: 'rd-button', onclick: showTopSection}, 'Reintentar')); });
    return;
  }
  const t = state.top, a = topNow(), me = a.id === state.user?.id;
  const noteBox = h('div', {class: 'rd-pr-note'}), progress = h('span', {class: 'rd-pr-progress', id: 'rdTopProgress', role: 'status'}), status = h('div', {class: 'rd-form-status', role: 'status'});
  const who = h('div', {class: 'rd-chips rd-top-who', role: 'radiogroup', 'aria-label': '¿De quién es la lista?'}), saved = h('p', {class: 'rd-help', id: 'rdTopSaved', role: 'status'}), tally = h('section', {class: 'rd-card', id: 'rdTopSum'});
  const paintNote = () => noteBox.replaceChildren(...(t.note ? [h('p', {class: 'rd-notice rd-notice-' + t.note.kind, role: 'status'}, t.note.text, ' ',
    t.note.before ? h('button', {type: 'button', class: 'rd-link', onclick: () => { Object.assign(a, t.note.before); t.note = null; saveTop(a); showTopSection(); }}, 'Deshacer') : null)] : []));
  const paint = () => {
    who.replaceChildren(...t.admins.map(x => h('button', {type: 'button', class: 'rd-chip', role: 'radio', 'aria-checked': String(x === a), onclick: () => { if (x === a) return; t.who = x.id; t.note = null; showTopSection(); }},
      x.label, h('small', null, topFull(x) ? '✓' : topCount(x) + '/10'))));
    saved.textContent = a.failed ? 'Sin guardar: ' + a.failed + ' Se queda en este teléfono.' : a.dirty ? 'Guardando…' : !a.cuando ? (me ? 'Tu lista se guarda sola.' : 'La lista de ' + a.label + ' se guarda sola.') : 'Guardada' + (a.por ? ' por ' + a.por : '') + ', ' + ago(a.cuando) + '.';
    const n = topCount(a), ready = t.admins.filter(topFull).length;
    progress.textContent = n < 10 ? (n ? 'Llevas ' + n + ' · sigue el ' + (a.lista.indexOf(null) + 1) : 'Elige a diez') : ready === t.admins.length ? 'Los ' + ready + ', listos' : 'Falta' + (t.admins.length - ready > 1 ? 'n ' : ' ') + listOf(t.admins.filter(x => !topFull(x)).map(x => x.label));
    go.classList.toggle('rd-primary', ready > 1);
    paintSum();
  };
  // Cómo va la suma, con lo que ya hay de cada uno.
  const paintSum = () => {
    const some = t.admins.filter(topCount), list = Top.sum(t.admins.map(x => ({jugadores: x.lista}))).slice(0, 10), done = t.admins.every(topFull);
    tally.hidden = some.length < 2;
    if (tally.hidden) return;
    tally.replaceChildren(h('h2', null, done ? 'El top 10 de los ' + ['', 'uno', 'dos', 'tres', 'cuatro'][t.admins.length] : 'Así va la suma'), h('p', {class: 'rd-help'}, Top.RULE + '.'),
      h('table', {class: 'rd-top-sum'}, h('thead', null, h('tr', null, h('th', {scope: 'col'}, h('span', {class: 'rd-visually-hidden'}, 'Jugador')), t.admins.map(x => h('th', {scope: 'col'}, x.label)), h('th', {scope: 'col'}, 'Puntos'))),
        h('tbody', null, list.map((e, i) => h('tr', null, h('th', {scope: 'row'}, h('b', null, String(i + 1)), e.p.short), e.votos.map(v => h('td', null, v ? String(v) : '–')), h('td', {class: 'rd-top-points'}, String(e.puntos)))))),
      list.some((e, i) => i && e.puntos === list[i - 1].puntos) ? h('p', {class: 'rd-help'}, 'Si empatan, va antes el que está en más listas; después, el que llegó más arriba en una y, si sigue igual, el del Balón de Oro.') : null);
  };
  // Lo que se abre al tocar una camiseta: su porqué y, si se añadió a mano, de dónde es.
  const panel = (p, rank) => {
    const why = h('textarea', {rows: 3, class: 'rd-pr-why', 'aria-label': 'Por qué ' + p.name + ' va en el ' + rank, placeholder: '¿Por qué va en el ' + rank + '? (opcional)', oninput: () => change(why.value)});
    const change = v => { a.frases[p.id] = v; saveTop(a); paint(); };
    why.value = a.frases[p.id] || '';
    const fact = (key, label) => { const n = h('input', {value: p[key] || '', maxlength: 40, placeholder: label, 'aria-label': label + ' de ' + p.name}); n.addEventListener('input', () => { p[key] = oneLine(n.value, 40); saveTop(a); paint(); }); return n; };
    return h('div', {class: 'rd-top-panel'}, p.propio ? h('div', {class: 'rd-top-facts'}, fact('country', 'País'), fact('club', 'Club')) : null,
      h('div', {class: 'rd-input'}, why, micButton(why, change)), h('p', {class: 'rd-help'}, 'Sale en la nota de la web y, si queda en el podio, en su foto.'));
  };
  const picker = Top.picker({value: a.lista, panel, onchange: list => { a.lista = list; if (t.note) { t.note = null; paintNote(); } status.replaceChildren(); saveTop(a); paint(); }});
  const open = async list => { state.texto = ''; t.note = null; state.pkg = topPkg(list); await showPreview(); };
  const go = h('button', {type: 'button', class: 'rd-button', onclick: async () => {
    go.disabled = true;
    try { await flushTop(); await loadTop(a.id); } catch {} // sin conexión, con lo que hay aquí
    go.disabled = false;
    if (!go.isConnected) return;
    paint();
    const ready = t.admins.filter(topFull), wait = t.admins.filter(x => !topFull(x));
    if (!wait.length) return open(ready);
    const lack = wait.map(x => x.label + ' (' + (topCount(x) ? 'lleva ' + topCount(x) : 'no ha empezado') + ')');
    status.replaceChildren(notice('Falta' + (wait.length > 1 ? 'n ' : ' ') + listOf(lack) + '. Cada uno puede hacer la suya aquí mismo desde su teléfono.', 'warn'), h('div', {class: 'rd-actions rd-actions-wrap'},
      ready.length > 1 ? h('button', {type: 'button', class: 'rd-button', onclick: () => open(ready)}, 'Seguir con ' + listOf(ready.map(x => x.label))) : null,
      topFull(a) ? h('button', {type: 'button', class: 'rd-button', onclick: () => open([a])}, 'Solo el de ' + a.label) : null));
    status.scrollIntoView({block: 'center'});
  }}, 'Ver cómo queda');
  show(sectionTabs(), h('section', {class: 'rd-card rd-compose'},
    h('h1', null, 'Top 10 del mundo'), who,
    h('div', {class: 'rd-dictate'},
      h('button', {type: 'button', id: 'rdTopPaste', class: 'rd-button', onclick: pasteTop}, 'Pegar mi lista'),
      h('button', {type: 'button', id: 'rdTopDictate', class: 'rd-button', onclick: () => topTextDialog('dictar')}, h('span', {class: 'rd-mic-dot', 'aria-hidden': 'true'}), 'Dictarla')),
    noteBox, picker.node, saved),
  tally, status, h('div', {class: 'rd-bar rd-pr-bar'}, progress, go));
  t.paint = () => { if (who.isConnected) paint(); };
  paintNote(); paint();
  refreshTop();
}
/* De las listas a la publicación: la de los admins o, si solo hay una, la de ese. Lo que se
 * hubiera cambiado en la vista previa se queda en este teléfono, aparte para cada caso. */
const topKey = list => list.map(a => a.id).join();
function topPkg(list) {
  const d = {intro: '', title: '', summary: '', fotos: {}, cuando: '', nets: {}, ...state.top.extra[topKey(list)]}, long = list.length > 1 ? 100 : 150;
  // En la foto va una frase corta; en la nota, el texto entero.
  const people = a => a.lista.map(p => { const texto = clean(a.frases[p.id] || '', NO_MAX); return {...p, texto, frase: Partido.phrase(texto, long)}; });
  const pkg = {kind: 'top_jugadores', sport: 'futbol', category: 'Fútbol', kicker: 'Top 10', missing: [], body: [], puntos: [], author: oneLine(state.author || state.name, 80), key: topKey(list),
    ...(list.length > 1 ? {listas: list.map(a => ({nombre: a.label, jugadores: people(a)})), firma: listOf(list.map(a => a.label))} : {jugadores: people(list[0]), dueno: list[0].label}),
    cuando: d.cuando || topMonth(), intro: d.intro, fotos: {...d.fotos}, title: d.title, titleTouched: Boolean(d.title), summary: d.summary, summaryTouched: Boolean(d.summary), pregunta: '', texts: {...d.nets},
    touched: Object.fromEntries(Object.keys(d.nets).map(net => [net, true]))};
  syncTop(pkg);
  return pkg;
}
// El título, la entradilla y los textos de redes siguen a las listas mientras el admin no los toque.
// Como en los rankings, nunca adelantan el podio ni los puntos.
function syncTop(pkg) {
  const t = Top.story(pkg), lead = t.titulo.replace(/[.\s]+$/, ''), end = /[!?…]$/.test(lead) ? lead : lead + '.', all = pkg.firma;
  // Sin la foto delante, el texto tiene que decir de qué top 10 se habla.
  const said = all ? end + '\n\n' + all + ' votaron a los diez mejores jugadores del mundo. Del 10 al 4, y luego: 3, 2, 1. Al final, los puntos que lo decidieron.'
    : end + ' El top 10 de jugadores del mundo de ' + pkg.dueno + ', del 10 al 1.';
  if (!pkg.titleTouched) pkg.title = all ? 'Nuestro Balón de Oro: el top 10 de los admins' : 'El top 10 de ' + pkg.dueno + ': los mejores jugadores del mundo';
  if (!pkg.summaryTouched) pkg.summary = end + ' ' + (all ? all + ' votan a los diez mejores del mundo. Del 10 al 1 y, al final, los puntos.' : 'Estos son los diez mejores del mundo para ' + pkg.dueno + '.');
  for (const [id, value] of [['#rdTitle', pkg.title], ['#rdSummary', pkg.summary]]) { const box = $(id); if (box && document.activeElement !== box) box.value = value; }
  pkg.pregunta = t.pregunta;
  const long = said + '\n\n' + t.pregunta + '\n\nEn la última foto está la pirámide vacía: haz la tuya y etiquétanos.\n\n' + (all ? 'La lista de cada uno' : 'La lista completa') + ', en ' + SITE + '\n\n' + tagList(all ? ['BalonDeOro', 'BallonDor', 'Futbol', 'Top10', 'Football'] : ['Futbol', 'BalonDeOro', 'Top10', 'Football', 'Soccer']);
  const fresh = {twitter: said + ' ' + t.pregunta + '\n\n{enlace}', instagram: long, tiktok: long};
  for (const net of Object.keys(fresh)) if (!pkg.touched[net]) pkg.texts[net] = fresh[net];
  pkg.paintTexts?.();
}
function topPhotoFields(pkg) {
  const again = () => { syncTop(pkg); paint(); scheduleRender(); }, own = pkg.fotos, first = Top.story(pkg).fuera;
  // El de los admins va del 10 al 1: solo se cambian el titular y la fecha.
  const title = h('textarea', {rows: 2, id: 'rdTopHook'}), ask = h('input', {id: 'rdTopAsk'}), when = h('input', {id: 'rdTopWhen', maxlength: 40, value: pkg.cuando});
  const label = p => p.name + (p.balon ? ' · ' + p.balon + '.º en el Balón de Oro' : '');
  const options = pkg.listas ? [] : Top.missing(pkg).slice(0, 20).map(p => [p.id, label(p)]);
  const out = h('select', {id: 'rdTopOut', onchange: () => { own.fuera = out.value; own.titulo = ''; again(); }}, options.map(([id, text]) => h('option', {value: id, selected: id === first?.id}, text)));
  const paint = () => { const t = Top.story(pkg); if (document.activeElement !== title) title.value = t.titulo; if (document.activeElement !== ask) ask.value = t.pregunta; };
  title.addEventListener('input', () => { own.titulo = oneLine(title.value, 160); again(); });
  ask.addEventListener('input', () => { own.pregunta = oneLine(ask.value, 160); again(); });
  when.addEventListener('input', () => { pkg.cuando = when.value; again(); });
  paint();
  return pkg.listas ? [field('Titular de la primera foto', title), field('Fecha', when)]
    : [field('Quién se queda fuera (primera foto)', out), field('Titular de la primera foto', title), field('Pregunta de los diez juntos', ask), field('Fecha', when)];
}
function topHtml(pkg, paras) {
  const about = p => [p.pos ? {POR: 'Portero', DEF: 'Defensa', MED: 'Medio', DEL: 'Delantero'}[p.pos] : '', p.country, p.club].filter(v => oneLine(v)).join(', ');
  const head = (p, i) => '<h3>' + (i + 1) + '. ' + esc(oneLine(p.name, 80)) + '</h3>', pts = n => n + (n === 1 ? ' punto' : ' puntos');
  if (pkg.listas) {
    // Del 10 al 1, con lo que dijo cada uno; después, los puntos y la lista de cada admin. El final de
    // la nota (cam-nota-cierre.js) lee los puestos también al revés, para mover a uno de sitio.
    const ten = Top.sum(pkg.listas).slice(0, 10), win = Top.verdict(ten), top = p => p.balon ? p.balon + '.º en el ' + Top.BALON : '';
    return (pkg.intro ? paras(pkg.intro) : '') + '<p>' + esc(pkg.firma) + ' eligieron cada uno a sus diez. Aquí van del 10 al 1; los puntos que lo decidieron, al final.</p>'
      + ten.map((e, i) => head(e.p, i) + '<p><em>' + esc([about(e.p), top(e.p)].filter(Boolean).join('. ') || 'Elegido por los admins') + '.</em></p>'
        + pkg.listas.map(l => [l.nombre, l.jugadores.find(p => p.id === e.p.id)?.texto]).filter(x => oneLine(x[1])).map(([who, texto]) => '<p><strong>' + esc(who) + ':</strong> ' + paras(texto).slice(3)).join('')).reverse().join('')
      + '<h3>Los puntos</h3><p>' + esc(win.titulo + '. ' + (win.linea === Top.RULE ? '' : win.linea + '. ') + 'Cada admin dio ' + Top.RULE) + '.</p><p>'
      + ten.map((e, i) => (i + 1) + '. ' + esc(oneLine(e.p.name, 80)) + ': <strong>' + pts(e.puntos) + '</strong> (' + esc(pkg.listas.map((l, k) => l.nombre + '\u00a0' + (e.votos[k] || '–')).join(' · ')) + ')').join('<br>') + '</p>'
      + pkg.listas.map(l => '<h3>El top 10 de ' + esc(l.nombre) + '</h3><p>' + l.jugadores.map((p, i) => (i + 1) + '. ' + esc(oneLine(p.name, 80))).join('<br>') + '</p>').join('');
  }
  const out = Top.missing(pkg).filter(p => p.balon && p.balon <= 11).slice(0, 3);
  return (pkg.intro ? paras(pkg.intro) : '') + pkg.jugadores.map((p, i) => {
    const facts = [about(p), p.balon ? p.balon + '.º en el ' + Top.BALON : ''].filter(Boolean).join('. ');
    return head(p, i) + (facts ? '<p><em>' + esc(facts) + '.</em></p>' : '') + (oneLine(p.texto) ? paras(p.texto) : '');
  }).join('') + (out.length ? '<h3>Se quedan fuera</h3><p>' + esc(listOf(out.map(p => p.name + ' (' + p.balon + '.º en el ' + Top.BALON + ')'))) + '.</p>' : '');
}
const topText = pkg => (pkg.listas || [{nombre: pkg.dueno, jugadores: pkg.jugadores}]).map(l => l.nombre + '\n' + l.jugadores.map((p, i) => (i + 1) + '. ' + p.name + (oneLine(p.texto) ? ': ' + p.texto : '')).join('\n')).join('\n\n');
const topSlides = pkg => {
  const row = (p, i) => ({puesto: i + 1, id: p.id, nombre: p.name, pais: p.country, club: p.club, frase: p.frase});
  return {tipo: 'top_jugadores', cuando: oneLine(pkg.cuando, 40), fuera: Top.story(pkg).fuera?.id || null,
    listas: (pkg.listas || [{nombre: pkg.dueno, jugadores: pkg.jugadores}]).map(l => ({nombre: l.nombre, jugadores: l.jugadores.map(row)})),
    ...(pkg.listas ? {suma: Top.sum(pkg.listas).slice(0, 10).map((e, i) => ({puesto: i + 1, id: e.p.id, nombre: e.p.name, puntos: e.puntos, votos: e.votos}))} : {})};
};
// Lo cambiado en la vista previa, al volver a las pirámides y después de publicar.
function topFromPkg(pkg) {
  const extra = {intro: pkg.intro || '', title: pkg.titleTouched ? pkg.title : '', summary: pkg.summaryTouched ? pkg.summary : '', fotos: {...pkg.fotos}, cuando: pkg.cuando === topMonth() ? '' : pkg.cuando,
    nets: Object.fromEntries(Object.keys(pkg.touched).map(net => [net, pkg.texts[net]]))};
  state.top.extra[pkg.key] = extra; keepTopLocal(v => { v.extra[pkg.key] = extra; });
  state.pkg = null; showTopSection();
}
function dropTop(pkg) { if (state.top) delete state.top.extra[pkg.key]; keepTopLocal(v => { delete v.extra[pkg.key]; }); }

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
    state.partido = {match: {home: '', away: '', hg: '', ag: '', ours: 'home', comp: '', goals: ''}, headline: '', club: null, games: null, game: null, sides: null, wear: null, squad: [], players: [], intro: '',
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
    const {match, headline, club, game, sides, wear, squad, intro, formation, text, read} = d;
    writeLocal(PARTIDO_DRAFT, partidoWork(d) || oneLine(text) ? {v: 1, at: Date.now(), players: d.players.map(({name, role, slot, grade, texto, mvp, frase, auto, doubt}) => ({name, role, slot, grade, texto, mvp, frase, auto, doubt, code: ''})), d: {match, headline, club, game, sides, wear, squad, intro, formation, text, read}} : null);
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

// Fútbol o NFL: cada uno con su borrador. Se recuerda el último en el teléfono.
const sportChips = () => h('div', {class: 'rd-chips rd-sports', role: 'radiogroup', 'aria-label': 'Deporte'}, [['futbol', 'Fútbol'], ['nfl', 'NFL']].map(([v, label]) =>
  h('button', {type: 'button', class: 'rd-chip', role: 'radio', 'aria-checked': String((partidoPrefs().deporte || 'futbol') === v), onclick: () => { if ((partidoPrefs().deporte || 'futbol') === v) return; writeLocal(PARTIDO_PREFS, {...partidoPrefs(), deporte: v}); showCompose(); }}, label)));

/* ---------- Partido, NFL (31 dic, Eduard: «tanto fútbol como NFL») ----------
 * Se elige el equipo y entra su último partido con los que destacaron (ESPN); se pone el número
 * a cada uno. No hay once: el que no tenga número no sale. Las fotos, en cam-redaccion-partido.js. */
const NFL_DRAFT = 'cam_redaccion_partido_nfl_borrador', NFL_HINT = 'Ataque\nCaleb Williams (QB): 9 MVP\nSe echó el equipo al hombro…\n\nDefensa\nMontez Sweat (DL): 8.5\n…\n\nEntrenador\nBen Johnson: 9\n…';
let nflTimer = 0;
const nflPerson = (name, code, more = {}) => ({name, role: 'titular', code, slot: '', grade: '', texto: '', mvp: false, frase: null, auto: true, stats: '', ...more});
function nflDraft() {
  if (!state.partidoNfl) {
    const saved = readLocal(NFL_DRAFT);
    state.partidoNfl = {match: {home: '', away: '', hg: '', ag: '', ours: 'home', comp: '', goals: ''}, headline: '', team: '', games: null, game: null, squad: [], players: [], intro: '', text: '', read: '', run: 0};
    if (saved?.v === 1 && Date.now() - saved.at < 36 * 3600000 && Array.isArray(saved.d?.players)) Object.assign(state.partidoNfl, saved.d, {restored: true});
  }
  return state.partidoNfl;
}
function keepNfl() {
  clearTimeout(nflTimer);
  nflTimer = setTimeout(() => {
    const d = state.partidoNfl; if (!d) return;
    const {match, headline, team, game, squad, players, intro, text, read} = d;
    writeLocal(NFL_DRAFT, partidoWork(d) || oneLine(text) ? {v: 1, at: Date.now(), d: {match, headline, team, game, squad, players, intro, text, read}} : null);
  }, 400);
}
function dropNfl() { clearTimeout(nflTimer); state.partidoNfl = null; writeLocal(NFL_DRAFT, null); }
async function nflGames(team) {
  const {data, error} = await sb.from('cam_nfl_games').select('id,week,home_id,away_id,home_score,away_score,status,kickoff')
    .gte('kickoff', new Date(Date.now() - 24 * 86400000).toISOString()).in('status', ['final', 'tie']).order('kickoff', {ascending: false});
  if (error) throw error;
  return (data || []).filter(g => g.home_id === team || g.away_id === team).slice(0, 3);
}
function showPartidoNfl() {
  const d = nflDraft(), m = d.match, nick = id => nickname(rankTeam('nfl', id)) || id;
  const says = h('div', {class: 'rd-form-status', role: 'status'}), status = h('div', {class: 'rd-form-status', role: 'status'});
  const tell = (text, kind) => says.replaceChildren(...(text ? [notice(text, kind)] : []));
  const byHand = h('details', {class: 'rd-more'}), games = h('div', {class: 'rd-games'}), list = h('div', {class: 'rd-players rd-nfl-players'}), people = h('datalist', {id: 'rdNflPeople'}), fields = {};
  const input = (key, attrs) => { const n = h('input', {value: m[key], ...attrs}); fields[key] = n; n.addEventListener('input', () => { m[key] = n.value; keepNfl(); }); return n; };
  const pickTeam = (key, label) => { const n = h('select', {id: 'rdNfl-' + key, 'aria-label': label, onchange: () => { m[key] = n.value; paintOurs(); keepNfl(); }}, h('option', {value: ''}, label), ...state.teams.nfl.map(t => h('option', {value: nickname(t)}, t.name))); n.value = m[key]; fields[key] = n; return n; };
  const points = (key, label) => input(key, {id: 'rdNfl-' + key, class: 'rd-match-goals', inputmode: 'numeric', maxlength: 2, 'aria-label': label, placeholder: '0'});
  const ours = h('div', {class: 'rd-chips', role: 'radiogroup', 'aria-label': '¿De quién son las notas?'});
  const paintOurs = () => ours.replaceChildren(...[['home', m.home || 'Local'], ['away', m.away || 'Visitante']].map(([v, label]) => h('button', {type: 'button', class: 'rd-chip', role: 'radio', 'aria-checked': String(m.ours === v), onclick: () => { m.ours = v; paintOurs(); keepNfl(); }}, label)));
  const team = h('select', {id: 'rdNflTeam', 'aria-label': 'Equipo', onchange: () => {
    if (partidoWork(d) && !confirm('Se borran las notas que llevas. ¿Cambiar de equipo?')) { team.value = d.team; return; }
    pickClub(team.value);
  }}, h('option', {value: ''}, 'Elige el equipo'), ...state.teams.nfl.map(t => h('option', {value: t.id}, t.name)));
  team.value = d.team;
  const names = () => people.replaceChildren(...d.squad.map(p => h('option', {value: p.name})));
  const paintGames = () => {
    if (d.loading) { games.replaceChildren(h('p', {class: 'rd-improve-wait'}, h('span', {class: 'rd-spinner', 'aria-hidden': 'true'}), ' Buscando el partido…')); return; }
    games.replaceChildren(...(d.games || []).slice(0, d.allGames ? 3 : 1).map(g => h('button', {type: 'button', class: 'rd-game', 'aria-pressed': String(d.game?.id === g.id), onclick: () => { if (d.game?.id === g.id || partidoWork(d) && !confirm('Se borran las notas que llevas. ¿Cambiar de partido?')) return; pickGame(g); }},
      h('strong', null, nick(g.home_id) + ' ' + g.home_score + '-' + g.away_score + ' ' + nick(g.away_id)), h('small', null, 'Semana ' + g.week + ' · ' + gameDay(g.kickoff)))),
    ...((d.games || []).length > 1 && !d.allGames ? [h('button', {type: 'button', class: 'rd-link', onclick: () => { d.allGames = true; paintGames(); }}, 'Otro partido')] : []));
  };
  const fillMatch = () => { for (const [k, n] of Object.entries(fields)) if (document.activeElement !== n) n.value = m[k]; paintOurs(); };
  async function pickClub(id) {
    const run = ++d.run;
    Object.assign(d, {team: id, games: null, game: null, squad: [], players: [], allGames: false, loading: Boolean(id)}); tell(); paintGames(); paint();
    if (!id) return;
    writeLocal(PARTIDO_PREFS, {...partidoPrefs(), nfl: id});
    Once.nflSquad(id).then(({list: all, coach}) => {
      if (run !== d.run) return;
      d.squad = all; names();
      // La estadística no dice la posición: sale de la plantilla.
      d.players.forEach(p => { const who = all.find(x => x.id && x.id === p.espn || x.name === p.name); if (who?.pos && !p.moved) p.code = who.pos; });
      const boss = d.players.find(p => p.role === 'dt');
      if (coach && !boss) d.players.push(nflPerson(coach, '', {role: 'dt'})); else if (coach && !boss.name) boss.name = coach;
      paint();
    }).catch(() => {});
    try {
      const found = await nflGames(id); if (run !== d.run) return;
      d.games = found;
      if (found.length) return await pickGame(found[0]);
      d.loading = false; paintGames(); byHand.open = true; tell('No encontré partidos recientes de ' + nick(id) + '. Escribe el partido a mano.');
    } catch { if (run !== d.run) return; d.loading = false; paintGames(); byHand.open = true; tell('No pude buscar el partido. Escríbelo a mano.', 'error'); }
  }
  async function pickGame(g) {
    const run = d.run, boss = d.players.find(p => p.role === 'dt'), prefs = partidoPrefs();
    Object.assign(d, {game: g, loading: true, players: boss ? [boss] : prefs.nflDts?.[d.team] ? [nflPerson(prefs.nflDts[d.team], '', {role: 'dt'})] : []});
    if (boss) Object.assign(boss, {grade: '', texto: '', frase: null, auto: true, mvp: false});
    Object.assign(m, {home: nick(g.home_id), away: nick(g.away_id), hg: String(g.home_score ?? ''), ag: String(g.away_score ?? ''), ours: g.away_id === d.team ? 'away' : 'home', comp: 'NFL, semana ' + g.week, goals: ''});
    paintGames(); fillMatch(); paint();
    let stars = [];
    try { stars = await Once.nflGame(g.id, d.team); } catch {}
    if (run !== d.run || d.game?.id !== g.id) return;
    d.loading = false;
    d.players = [...stars.map(s => nflPerson(s.name, d.squad.find(x => x.id === s.id || x.name === s.name)?.pos || s.code, {espn: s.id, stats: s.stats})), ...d.players.filter(p => p.role === 'dt')];
    paintGames(); paint(); keepNfl();
    if (!stars.length) tell('No pude traer a los jugadores. Añádelos o pega las notas.');
  }

  /* --- los jugadores, por unidad --- */
  const row = p => {
    const boss = p.role === 'dt', who = p.name || 'el jugador';
    const name = h('input', {class: 'rd-player-name', value: p.name, list: boss ? null : 'rdNflPeople', maxlength: 40, placeholder: boss ? 'Entrenador' : 'Nombre', 'aria-label': boss ? 'Nombre del entrenador' : 'Nombre del jugador', autocomplete: 'off'});
    name.addEventListener('input', () => { p.name = oneLine(name.value, 40); keepNfl(); });
    name.addEventListener('change', () => {
      if (boss && p.name && d.team) { const q = partidoPrefs(); writeLocal(PARTIDO_PREFS, {...q, nflDts: {...q.nflDts, [d.team]: p.name}}); }
      const known = d.squad.find(x => x.name === p.name); if (!boss && known?.pos && known.pos !== p.code) { p.code = known.pos; paint(); }
    });
    const grade = h('input', {value: p.grade, 'aria-label': 'Nota de ' + who, class: 'rd-match-goals', inputmode: 'decimal', maxlength: 5, placeholder: 'Nota', autocomplete: 'off'});
    grade.addEventListener('input', () => { p.grade = Once.typed(grade.value); grade.toggleAttribute('aria-invalid', Boolean(grade.value.trim()) && !p.grade); keepNfl(); });
    grade.addEventListener('change', () => { grade.value = p.grade; });
    grade.addEventListener('keydown', ev => { if (ev.key !== 'Enter') return; ev.preventDefault(); const all = [...list.querySelectorAll('.rd-match-goals')]; all[all.indexOf(grade) + 1]?.focus(); });
    const spot = boss ? null : h('select', {'aria-label': 'Posición de ' + who, onchange: () => { p.code = spot.value; p.moved = true; paint(); keepNfl(); }}, Partido.NFL_SPOTS.map(s => h('option', {value: s.code, selected: s.code === p.code}, s.label)));
    const text = h('textarea', {rows: 3, 'aria-label': 'Texto de ' + who, placeholder: '¿Qué te pareció? Escríbelo o díctalo (opcional)'}); text.value = p.texto || '';
    const setText = v => { p.texto = v; if (p.auto !== false) { p.auto = true; p.frase = null; } keepNfl(); };
    text.addEventListener('input', () => setText(text.value));
    const star = h('button', {type: 'button', class: 'rd-chip', 'aria-pressed': String(Boolean(p.mvp)), 'aria-checked': String(Boolean(p.mvp)), onclick: () => { const on = !p.mvp; d.players.forEach(q => { q.mvp = on && q === p; }); paint(); keepNfl(); }}, 'MVP');
    return h('div', {class: 'rd-player'}, h('div', {class: 'rd-match-row'}, name, grade), p.stats ? h('small', {class: 'rd-nfl-stats'}, p.stats) : null,
      h('details', {open: Boolean(oneLine(p.texto)) || !p.name && !boss}, h('summary', null, boss ? 'Su texto' : 'Su texto y su posición'), h('div', {class: 'rd-input'}, text, micButton(text, setText)), spot,
        h('div', {class: 'rd-note-row'}, star, h('button', {type: 'button', class: 'rd-link', onclick: () => { d.players = d.players.filter(q => q !== p); paint(); keepNfl(); }}, 'Quitar'))));
  };
  const paint = () => {
    const unit = u => d.players.filter(p => Partido.unitOf(p) === u);
    const add = code => h('button', {type: 'button', class: 'rd-link', onclick: () => { d.players.push(nflPerson('', code)); paint(); [...list.querySelectorAll('.rd-player-name')].filter(n => !n.value).at(-1)?.focus(); }}, '+ Añadir');
    if (!d.players.some(p => p.role === 'dt')) d.players.push(nflPerson('', '', {role: 'dt'}));
    list.replaceChildren(...[['ata', 'Ataque', 'WR'], ['def', 'Defensa', 'LB'], ['esp', 'Equipos especiales', 'K']].flatMap(([u, title, code]) => [h('h3', null, title), ...unit(u).map(row), add(code)]), h('h3', null, 'Entrenador'), ...unit('dt').map(row));
  };

  /* --- pegar, dictar y seguir --- */
  const paste = h('textarea', {id: 'rdNflText', rows: 10, placeholder: NFL_HINT, 'aria-label': 'Las notas escritas', oninput: () => { d.text = paste.value; keepNfl(); }}); paste.value = d.text;
  const last = s => norm(String(s).replace(/\s+(?:jr|sr|ii|iii|iv)\.?$/i, '')).split(' ').at(-1);
  // Cada nota va a su jugador, por el nombre entero o por el apellido si solo hay uno así.
  function putNotes(read) {
    let n = 0;
    for (const x of read) {
      const dt = x.role === 'dt' || x.dt, here = d.players.filter(p => (p.role === 'dt') === Boolean(dt)), same = here.filter(p => p.name && norm(p.name) === norm(x.name)), near = here.filter(p => p.name && last(p.name) === last(x.name));
      let p = same[0] || (near.length === 1 ? near[0] : null) || (dt ? here[0] : null);
      if (!p) {
        const known = d.squad.filter(s => last(s.name) === last(x.name)), who = d.squad.find(s => norm(s.name) === norm(x.name)) || (known.length === 1 ? known[0] : null);
        p = nflPerson(who?.name || x.name, who?.pos || x.code || 'WR'); d.players.push(p);
      } else if (dt && !p.name) p.name = x.name;
      if (x.grade != null && x.grade !== '') p.grade = x.grade;
      if (x.texto) Object.assign(p, {texto: x.texto, auto: true, frase: null});
      if (x.mvp) d.players.forEach(q => { q.mvp = q === p; });
      n++;
    }
    paint(); keepNfl(); return n;
  }
  function usePaste() {
    if (!oneLine(d.text) || d.read === d.text) return true;
    const read = Partido.parse(d.text, {nfl: true}).players; if (!read.length) return false;
    const n = putNotes(read); d.read = d.text; tell('Puse ' + n + (n === 1 ? ' nota.' : ' notas.') + ' Revísalas.'); return true;
  }
  const badPaste = 'No encontré las notas. Cada jugador va en su renglón, con su nota: «Caleb Williams (QB): 9», y debajo su texto.';
  function dictate() {
    const squad = Once.mergeSquad(d.squad.map(p => ({...p})), d.players.filter(p => p.role !== 'dt' && p.name).map(p => ({name: p.name, num: '', pos: ''}))), coach = d.players.find(p => p.role === 'dt')?.name || '', dir = Once.book(squad, coach);
    const text = h('textarea', {id: 'rdHear', rows: 5, 'aria-label': 'Lo que dictaste', placeholder: 'Caleb Williams nueve, se echó el equipo al hombro. Montez Sweat ocho y medio…'}), out = h('div', {class: 'rd-heard', 'aria-live': 'polite'});
    let read = [];
    const put = h('button', {type: 'button', class: 'rd-button rd-primary rd-wide', disabled: true, onclick: () => { const n = putNotes(read), odd = read.filter(p => p.doubt).map(p => p.name); closeDialog(); tell('Puse ' + n + (n === 1 ? ' nota.' : ' notas.') + (odd.length ? ' Revisa: ' + odd.join(', ') + '.' : '')); }}, 'Poner las notas');
    const hear = () => {
      read = oneLine(text.value) ? Once.hearNotes(text.value, squad, d.players, {coach}).players : []; put.disabled = !read.length;
      out.replaceChildren(...(read.length ? [h('p', {class: 'rd-help'}, 'Entendí ' + read.length + (read.length === 1 ? ' nota:' : ' notas:')), h('ul', {class: 'rd-heard-notes'}, read.map(p => h('li', {class: p.doubt ? 'rd-odd' : null}, h('small', null, p.grade || 'S/C'), h('span', null, p.name + (p.mvp ? ', MVP' : '') + (p.doubt ? ' ?' : '')), p.texto ? h('em', null, p.texto) : null)))] : []));
    };
    text.addEventListener('input', hear);
    const mic = micButton(text, hear, alts => alts.map((a, i) => ({a, i, n: Once.countNames(a, dir)})).sort((x, y) => y.n - x.n || x.i - y.i)[0].a), live = mic.tagName === 'BUTTON', stop = () => { if (live && mic.getAttribute('aria-pressed') === 'true') mic.click(); };
    openDialog('Dictar las notas', h('div', {class: 'rd-hear'}, h('p', {class: 'rd-help'}, 'Di el nombre, su número y lo que piensas: «Caleb Williams nueve, se echó el equipo al hombro».'), h('div', {class: 'rd-input'}, text, mic), out, put));
    $('#rdDialog').addEventListener('close', stop, {once: true});
    if (live) mic.click(); else text.focus();
  }
  const headline = h('input', {value: d.headline, placeholder: 'Ganaron con la defensa', oninput: () => { d.headline = headline.value; keepNfl(); }});
  const author = h('input', {value: state.author, maxlength: 80, autocomplete: 'name', oninput: () => { state.author = author.value; try { localStorage.setItem('cam_redaccion_author', author.value); } catch {} }});
  const go = h('button', {type: 'button', class: 'rd-button rd-primary rd-wide', onclick: async () => {
    status.replaceChildren();
    const fail = msg => status.replaceChildren(notice(msg, 'error'));
    if (!usePaste()) return fail(badPaste);
    const pkg = partidoPackage(d, 'nfl'), wrong = Partido.problem(pkg);
    if (wrong) { if (/equipos|resultado/.test(wrong)) byHand.open = true; return fail(wrong); }
    go.disabled = true; state.pkg = pkg;
    try { await showPreview(); } finally { go.disabled = false; }
  }}, 'Preparar publicación');
  byHand.append(h('summary', null, 'Escribir el partido a mano'), h('div', {class: 'rd-match'},
    h('div', {class: 'rd-match-row'}, pickTeam('home', 'Equipo local'), points('hg', 'Puntos del local')), h('div', {class: 'rd-match-row'}, pickTeam('away', 'Equipo visitante'), points('ag', 'Puntos del visitante'))),
    h('p', {class: 'rd-label'}, '¿De quién son las notas?'), ours);
  if (!d.team && (m.home || m.away)) byHand.open = true;
  show(sectionTabs(),
    h('section', {class: 'rd-card'}, h('h1', null, 'Las notas del partido'), sportChips(),
      d.restored ? h('p', {class: 'rd-help rd-restored'}, 'Seguimos donde lo dejaste. ', h('button', {type: 'button', class: 'rd-link', onclick: () => { dropNfl(); showCompose(); }}, 'Empezar de nuevo')) : null,
      team, games, byHand),
    h('section', {class: 'rd-card'}, h('h2', null, 'Los jugadores'),
      h('p', {class: 'rd-help'}, 'Entran los que destacaron en la estadística. Pon el número a los que quieras: los que se queden sin número no salen.'),
      h('div', {class: 'rd-dictate rd-one'}, h('button', {type: 'button', class: 'rd-button', onclick: dictate}, h('span', {class: 'rd-mic-dot', 'aria-hidden': 'true'}), 'Dictar notas')),
      says, list, people,
      h('details', {class: 'rd-more', id: 'rdPaste'}, h('summary', null, 'Pegar las notas ya escritas'), paste, h('p', {class: 'rd-help'}, 'El nombre con su número y debajo su texto. La posición, entre paréntesis si quieres.'), h('button', {type: 'button', class: 'rd-button', onclick: () => { d.read = ''; if (!usePaste()) tell(badPaste, 'error'); }}, 'Poner las notas')),
      h('details', {class: 'rd-more', id: 'rdPartidoMore'}, h('summary', null, 'Semana, frase y firma'), field('Competición y semana', input('comp', {maxlength: 60, placeholder: 'NFL, semana 16'})), field('Frase del título (opcional)', headline), field('Firma', author)),
      go, status));
  paintOurs(); paintGames(); names(); paint();
  if (d.team && !d.games && !d.loading) { if (partidoWork(d)) { d.games = d.game ? [d.game] : []; paintGames(); } else pickClub(d.team); }
  else if (!d.team && partidoPrefs().nfl && !partidoWork(d) && !m.home) { team.value = partidoPrefs().nfl; pickClub(team.value); }
}

function showPartidoSection() {
  if (partidoPrefs().deporte === 'nfl') return showPartidoNfl();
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
    Object.assign(d, {club: c, games: null, game: null, sides: null, wear: null, squad: [], players: [], loading: true, allGames: false}); finder.hidden = true; search.value = ''; found.replaceChildren(); tell();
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
    Object.assign(d, {game: g, sides: null, wear: null, players: [], loading: true}); Object.assign(m, {home: g.home, away: g.away, hg: g.hg, ag: g.ag, ours: g.ours, comp: g.comp, goals: ''});
    paintGames(); fillMatch(); paintAll(); tell();
    let info = null;
    try { info = await Once.lineup(g); } catch {}
    if (run !== d.run || d.game?.id !== g.id) return;
    d.loading = false;
    if (info) { d.sides = info.sides; d.wear = info.wear; if (info.goals) m.goals = info.goals; if (info.hg !== '') { m.hg = info.hg; m.ag = info.ag; } }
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
    h('section', {class: 'rd-card'}, h('h1', null, 'Las notas del partido'), sportChips(),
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
function partidoPackage(d, sport = 'futbol') {
  const m = Object.fromEntries(Object.entries(d.match).map(([k, v]) => [k, oneLine(v, 160)]));
  // Un suplente o un entrenador sin número ni texto no sale.
  const nfl = sport === 'nfl', players = nfl ? d.players.filter(p => p.grade && oneLine(p.name)) : Once.order(d).filter(p => p.role === 'titular' || p.grade || oneLine(p.texto));
  // El uniforme de ESPN vale mientras el equipo siga siendo el mismo.
  const uniforms = Object.fromEntries(['home', 'away'].map(k => [k, d.game && oneLine(d.game[k]) === m[k] ? d.wear?.[k] || null : null]));
  const pkg = {kind: 'partido', uniforms, sport, category: nfl ? 'NFL' : 'Fútbol', kicker: 'Notas', missing: [], body: [], puntos: [], author: oneLine(state.author || state.name, 80),
    match: m, headline: oneLine(d.headline, 120), formation: d.formation || '', players, intro: d.intro || '', pregunta: '¿A quién le cambias la nota?', title: '', summary: '', texts: {}};
  pkg.players.forEach(p => { if (p.frase == null || p.auto) { p.frase = Partido.phrase(p.texto, PHOTO_MAX(pkg, p)); p.auto = true; } });
  if (nfl) pkg.summary = 'Las notas de los ' + (m.ours === 'away' ? m.away : m.home) + ': ' + (Partido.offense(pkg).length && Partido.defense(pkg).length ? 'ataque, defensa' : Partido.offense(pkg).length ? 'el ataque' : 'la defensa') + ' y los tres mejores.';
  else pkg.summary = 'Las notas de ' + (m.ours === 'away' ? m.away : m.home) + ', línea por línea: ' + (Partido.subs(pkg).length ? 'suplentes, ' : '') + 'defensa, medio y ataque, y los tres mejores.';
  syncPartido(pkg);
  return pkg;
}
// Título y textos de redes a partir del partido, mientras el admin no los toque. Los textos
// dejan la misma pregunta que la primera foto y no cuentan de quién es cada nota (23 dic).
function syncPartido(pkg) {
  const m = pkg.match, nfl = pkg.sport === 'nfl', dt = Partido.coach(pkg), dot = s => /[.!?…]$/.test(s) ? s : s + '.';
  const line = oneLine(pkg.headline, 120), start = Partido.scoreText(pkg) + '.' + (line ? ' ' + dot(line) : '');
  // «Chiefs 20-9 49ers» no se lee: en la NFL, de quién son y cómo quedaron.
  const mine = m.ours === 'away' ? [m.away, m.ag, m.hg, m.home] : [m.home, m.hg, m.ag, m.away], gap = Number(mine[1]) - Number(mine[2]);
  const marcador = nfl ? mine[0] + ', ' + mine[1] + '-' + mine[2] + (gap > 0 ? ' a los ' : ' con los ') + mine[3] : Partido.score(m), del = nfl ? 'de los ' : 'del ';
  if (!pkg.titleTouched) { pkg.title = line ? line.replace(/[.\s]+$/, '') + ': las notas ' + del + marcador : 'Las notas ' + del + marcador; const t = $('#rdTitle'); if (t && document.activeElement !== t) t.value = pkg.title; }
  const tags = matchTags(m, nfl);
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
  if (pkg.sport === 'nfl') {
    const rest = list => list.filter(p => !best.includes(p)), of = u => rest(pkg.players.filter(p => Partido.unitOf(p) === u));
    return (pkg.intro ? paras(pkg.intro) : '') + part('La defensa', of('def')) + part('Equipos especiales', of('esp')) + part('El ataque', of('ata')) + part('Los tres mejores', best) + (dt ? part('El entrenador', [dt]) : '') + (oneLine(pkg.pregunta) ? paras(pkg.pregunta) : '');
  }
  return (pkg.intro ? paras(pkg.intro) : '') + part('Los suplentes', Partido.subs(pkg).filter(p => !best.includes(p))) + part('Portero y defensas', once.filter(back))
    + part('Medios y delanteros', once.filter(p => !back(p))) + part('Los tres mejores', best) + (dt ? part('El entrenador', [dt]) : '') + (oneLine(pkg.pregunta) ? paras(pkg.pregunta) : '');
}
// La lista de jugadores en la vista previa: nombre, nota, puesto, la frase de su foto y su texto.
function partidoEditor(pkg) {
  const nfl = pkg.sport === 'nfl', card = h('section', {class: 'rd-card'}), list = h('div', {class: 'rd-players'}), warn = h('div', {role: 'status'}), better = h('div', {class: 'rd-improve'});
  const refresh = () => {
    const wrong = Partido.problem(pkg);
    warn.replaceChildren(...(wrong ? [notice(wrong, 'error')] : []));
    syncPartido(pkg); scheduleRender(); if (nfl) keepNfl(); else keepPartido();
  };
  const setSpot = (p, value) => { if (nfl) { p.code = value; p.moved = true; } else moveSpot(pkg.players, p, value); paint(); refresh(); };
  const row = p => {
    const name = h('input', {value: p.name, 'aria-label': 'Nombre', class: 'rd-player-name'}), grade = h('input', {value: p.grade, 'aria-label': 'Nota de ' + p.name, class: 'rd-match-goals', inputmode: 'decimal', maxlength: 5, placeholder: 's/c'});
    name.addEventListener('input', () => { p.name = oneLine(name.value, 40); refresh(); });
    grade.addEventListener('input', () => { const v = grade.value.trim(); if (!v || Partido.gradeOf(v) != null) { grade.removeAttribute('aria-invalid'); p.grade = v ? Partido.gradeText(v) : ''; refresh(); } else grade.setAttribute('aria-invalid', 'true'); });
    const spot = nfl && p.role === 'dt' ? null : h('select', {'aria-label': 'Puesto de ' + p.name, onchange: () => setSpot(p, spot.value)}, nfl ? Partido.NFL_SPOTS.map(s => h('option', {value: s.code, selected: s.code === p.code}, s.label)) : spotOptions(pkg.formation, p));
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
    if (nfl) list.replaceChildren(...[['ata', 'Ataque'], ['def', 'Defensa'], ['esp', 'Equipos especiales'], ['dt', 'Entrenador']].flatMap(([u, title]) => group(title, pkg.players.filter(p => Partido.unitOf(p) === u))));
    else list.replaceChildren(...group('Titulares', Partido.starters(pkg).sort((a, b) => at(a) - at(b))), ...group('Suplentes', Partido.subs(pkg)), ...group('Entrenador', pkg.players.filter(p => p.role === 'dt')));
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
    warn, better, h('details', {class: 'rd-more', id: 'rdPlayersEdit'}, h('summary', null, 'Cambiar nombres, notas, puestos o frases'), nfl ? null : field('Sistema', system), field('MVP', mvp), list));
  paint();
  const wrong = Partido.problem(pkg); if (wrong) warn.replaceChildren(notice(wrong, 'error'));
  return card;
}

/* ---------- Hashtags (31 dic) ----------
 * Eduard: «que los hashtags lleguen mejor a la gente, quita CAM Sports e intenta poner algo
 * que atraiga a gente». Instagram y TikTok solo aceptan cinco: van los que la gente sigue y
 * busca (el equipo, su afición, el rival, la liga y el deporte), nunca la marca. Sin acentos:
 * «#futbol» y «#fútbol» son páginas distintas y la grande es la primera. */
const TAGS_MAX = 5;
// id: [como se le nombra, su hashtag, el de su afición]
const NFL_TAGS = {ARI: ['Cardinals', 'AZCardinals', 'BirdGang'], ATL: ['Falcons', 'Falcons', 'DirtyBirds'], BAL: ['Ravens', 'Ravens', 'RavensFlock'], BUF: ['Bills', 'BuffaloBills', 'BillsMafia'],
  CAR: ['Panthers', 'Panthers', 'KeepPounding'], CHI: ['Bears', 'ChicagoBears', 'DaBears'], CIN: ['Bengals', 'Bengals', 'WhoDey'], CLE: ['Browns', 'Browns', 'DawgPound'], DAL: ['Cowboys', 'Cowboys', 'DallasCowboys'],
  DEN: ['Broncos', 'Broncos', 'BroncosCountry'], DET: ['Lions', 'DetroitLions', 'OnePride'], GB: ['Packers', 'Packers', 'GoPackGo'], HOU: ['Texans', 'Texans', 'HoustonTexans'], IND: ['Colts', 'Colts', 'ForTheShoe'],
  JAX: ['Jaguars', 'Jaguars', 'DUUUVAL'], KC: ['Chiefs', 'Chiefs', 'ChiefsKingdom'], LAC: ['Chargers', 'Chargers', 'BoltUp'], LAR: ['Rams', 'LARams', 'RamsHouse'], LV: ['Raiders', 'Raiders', 'RaiderNation'],
  MIA: ['Dolphins', 'MiamiDolphins', 'FinsUp'], MIN: ['Vikings', 'Vikings', 'SKOL'], NE: ['Patriots', 'Patriots', 'PatsNation'], NO: ['Saints', 'Saints', 'WhoDat'], NYG: ['Giants', 'NYGiants', 'BigBlue'], NYJ: ['Jets', 'NYJets', 'JetUp'],
  PHI: ['Eagles', 'Eagles', 'FlyEaglesFly'], PIT: ['Steelers', 'Steelers', 'SteelersNation'], SEA: ['Seahawks', 'Seahawks', 'GoHawks'], SF: ['49ers', '49ers', 'FTTB'], TB: ['Buccaneers', 'Buccaneers', 'GoBucs'], TEN: ['Titans', 'Titans', 'TitanUp'], WAS: ['Commanders', 'Commanders', 'RaiseHail']};
const tagList = (list, max = TAGS_MAX) => {
  const seen = new Set(['camsports']);
  return list.map(t => String(t || '').replace(/^#/, '')).filter(t => {
    const key = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return /\p{L}/u.test(t) && !seen.has(key) && seen.add(key);
  }).slice(0, max).map(t => '#' + t).join(' ');
};
// La quiniela: el partido que abre la jornada trae a esas dos aficiones; en playoffs, la ronda.
function quinielaTags(week, games) {
  const next = [...(games || [])].filter(g => g.status === 'scheduled' && NFL_TAGS[g.home_id] && NFL_TAGS[g.away_id]).sort((a, b) => String(a.kickoff).localeCompare(String(b.kickoff)))[0];
  const round = week >= 22 ? ['SuperBowl'] : week >= 19 ? ['NFLPlayoffs'] : [];
  return tagList(['NFL', ...round, 'QuinielaNFL', ...(next ? [NFL_TAGS[next.away_id][1], NFL_TAGS[next.home_id][1]] : []), 'NFLMexico', 'FutbolAmericano']);
}
/* ---------- fin de los hashtags de la quiniela ---------- */
// Los clubes con hashtag propio; los demás llevan su nombre junto («#AstonVilla»).
const CLUB_TAGS = [[/\bbarcelona\b(?! sc\b)|\bbarca\b/, 'FCBarcelona', 'Barça'], [/\breal madrid\b/, 'RealMadrid', 'HalaMadrid'], [/\batletico (?:de )?madrid\b|\batleti\b/, 'AtleticoMadrid', 'Atleti'], [/\bbetis\b/, 'RealBetis', 'Betis'],
  [/\bmanchester united\b|\bman united\b|\bel united\b/, 'ManchesterUnited', 'MUFC'], [/\bmanchester city\b|\bman city\b|\bel city\b/, 'ManchesterCity', 'ManCity'], [/\bliverpool\b/, 'Liverpool', 'LFC'], [/\barsenal\b/, 'Arsenal', 'COYG'],
  [/\bchelsea\b/, 'Chelsea', 'CFC'], [/\btottenham\b|\bspurs\b/, 'Tottenham', 'COYS'], [/\bnewcastle\b/, 'NewcastleUnited', 'NUFC'], [/\bbayern\b/, 'BayernMunich', 'MiaSanMia'], [/\bdortmund\b/, 'BorussiaDortmund', 'BVB'],
  [/\bpsg\b|\bparis saint germain\b/, 'PSG', 'ParisSaintGermain'], [/\bjuventus\b|\bla juve\b/, 'Juventus', 'ForzaJuve'], [/\binter\b(?! miami)/, 'InterMilan', 'ForzaInter'], [/(?<!\binter )(?<!\binter de )\bmilan\b/, 'ACMilan', 'ForzaMilan'], [/\bnapoli\b|\bnapoles\b/, 'Napoli', 'ForzaNapoli'],
  [/(?<!\bcopa )(?<!\ben )\bamerica\b(?! latina)/, 'ClubAmerica', 'Aguilas'], [/\bchivas\b/, 'Chivas', 'RebañoSagrado'], [/\bcruz azul\b/, 'CruzAzul', 'LaMaquina'], [/\bpumas\b/, 'Pumas', 'PumasUNAM'], [/\btigres\b/, 'Tigres', 'TigresUANL'],
  [/\bmonterrey\b|\brayados\b/, 'Rayados', 'Monterrey'], [/\btoluca\b/, 'Toluca', 'DiablosRojos'], [/\binter miami\b/, 'InterMiami', 'MLS']];
const COMP_TAGS = [[/\bchampions\b/, 'ChampionsLeague'], [/\bpremier\b/, 'PremierLeague'], [/\bla ?liga\b(?! mx)/, 'LaLiga'], [/\bliga mx\b/, 'LigaMX'], [/\bserie a\b/, 'SerieA'], [/\bbundesliga\b/, 'Bundesliga'], [/\beuropa league\b/, 'EuropaLeague'],
  [/\bcopa del rey\b/, 'CopaDelRey'], [/\bbalon de oro\b/, 'BalonDeOro'], [/\bsuper bowl\b/, 'SuperBowl'], [/\bplayoffs?\b/, 'NFLPlayoffs'], [/\bmvp\b/, 'MVP']];
const SPORT_TAGS = {nfl: ['NFL', 'NFLMexico', 'FutbolAmericano', 'Football'], futbol: ['Futbol', 'Football', 'Soccer'], colegial: ['CollegeFootball', 'CFB', 'NCAA', 'FutbolAmericano'], tenis: ['Tenis', 'Tennis'],
  ciclismo: ['Ciclismo', 'Cycling'], basquet: ['NBA', 'Basquetbol', 'Basketball'], picks: ['Pronosticos', 'Picks']};
const tagWord = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('');
const compTag = comp => { const c = oneLine(comp).split(/[,·]/)[0]; return /^amistoso/i.test(c) ? '' : COMP_TAGS.find(([re]) => re.test(norm(c)))?.[1] || tagWord(c); };
// Los equipos que nombra un texto, en el orden en que salen: [hashtag, el de su afición].
function teamTagsIn(text, nfl) {
  const t = norm(text), all = nfl ? Object.values(NFL_TAGS).map(([nick, ...tags]) => [RegExp('\\b' + norm(nick) + '\\b'), ...tags]) : CLUB_TAGS;
  return all.map(([re, ...tags]) => ({at: t.search(re), tags})).filter(x => x.at >= 0).sort((a, b) => a.at - b.at).map(x => x.tags);
}
// De un equipo, el suyo y el de su afición; de dos o más, el de cada uno.
const teamTags = found => found.length > 1 ? found.slice(0, 2).map(t => t[0]) : found.flat();
function matchTags(m, nfl) {
  const [ours, rival] = m.ours === 'away' ? [m.away, m.home] : [m.home, m.away], of = name => teamTagsIn(name, nfl)[0] || [tagWord(name)];
  return tagList([...of(ours), of(rival)[0], ...(nfl ? [] : [compTag(m.comp)]), ...SPORT_TAGS[nfl ? 'nfl' : 'futbol']]);
}
function storyTags(pkg) {
  const nfl = pkg.sport === 'nfl' && pkg.kind === 'power_rankings';
  // En un ranking, solo los equipos que ya nombra la primera frase: el podio no se adelanta.
  if (pkg.kind === 'power_rankings') return [...teamTags(teamTagsIn(pkg.titleTouched ? pkg.title : pkg.gancho?.titulo, nfl)), ...(nfl ? ['NFL', 'PowerRankings', 'NFLMexico', 'FutbolAmericano', 'Football'] : ['ChampionsLeague', 'PowerRankings', 'UCL', 'Futbol', 'Football'])];
  const picks = pkg.category === 'Picks', sport = Object.keys(SPORT_CATEGORY).find(k => SPORT_CATEGORY[k] === pkg.category) || (picks ? pkg.artSport : pkg.sport) || pkg.artSport || '';
  const said = [pkg.title, pkg.summary].join('. '), teams = sport === 'nfl' || sport === 'futbol' ? teamTags(teamTagsIn(said, sport === 'nfl')) : [];
  const comps = sport === 'nfl' || sport === 'futbol' ? COMP_TAGS.filter(([re, tag]) => re.test(norm(said)) && /^(?:NFLPlayoffs|SuperBowl|MVP)$/.test(tag) === (sport === 'nfl')).map(([, tag]) => tag).slice(0, 2) : [];
  return [...teams, ...comps, ...(picks ? SPORT_TAGS.picks : []), ...(SPORT_TAGS[sport] || [])];
}
/* Cierra un texto de Instagram o TikTok: los hashtags que ya trae al final van primero (sin la
 * marca) y se completan hasta cinco con los de la nota. */
function withTags(text, extra) {
  const word = /#[\p{L}\p{N}_]+/gu, tail = text.match(/(?:\s*#[\p{L}\p{N}_]+)+\s*$/u);
  const body = (tail ? text.slice(0, tail.index) : text).replace(/[ \t]*#CAM_?Sports\b/gi, '').trim(), inside = body.match(word) || [];
  const tags = tagList([...inside, ...(tail?.[0].match(word) || []), ...extra]).split(' ').filter(t => t && !inside.includes(t)).slice(0, Math.max(0, TAGS_MAX - inside.length)).join(' ');
  return tags ? body + '\n\n' + tags : body;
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
  const tags = quinielaTags(data.week, data.games);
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
  const done = quinielaMode(data) === 'resultados', tags = quinielaTags(data.week, data.games);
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
 * Bears salió como fútbol) y de eso dependen la sección y el balón de la portada. Cada palabra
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
/* 23 dic · tres maneras más de traer el ranking:
 *   · todo en un renglón, como sale al dictar («número uno los 49ers… número dos los Bears…»);
 *   · los equipos como título y sin número (así escribe Adrián), con su texto debajo;
 *   · solo el orden: «49ers, Bears, Broncos…».
 * Sin números valen del 1 al 10, salvo que vayan claramente al revés que el vigente. */
const RANK_WORD = 'uno|primer[oa]?|dos|segund[oa]|tres|tercer[oa]?|cuatro|cuart[oa]|cinco|quint[oa]|seis|sext[oa]|siete|s[eé]ptim[oa]|ocho|octav[oa]|nueve|noven[oa]|diez|d[eé]cim[oa]';
const rankWord = w => Number(w) || SPANISH_NUMBERS[norm(w).replace(/^(primer|tercer)$/, '$1o').replace(/a$/, 'o')] || 0;
function splitInline(text, index) {
  const mark = new RegExp('(^|[\\s,.;:])((?:(?:en\\s+)?el\\s+(?:puesto\\s+|lugar\\s+|n[uú]mero\\s+)?|n[uú]mero\\s+|puesto\\s+|lugar\\s+|#)?(\\d{1,2}|' + RANK_WORD + ')\\s*[.):º°,–—-]*\\s+)(?=\\S)', 'gi');
  return text.split('\n').map(line => {
    const cuts = [], ranks = new Set();
    for (const m of line.matchAll(mark)) {
      const from = m.index + m[1].length, at = from + m[2].length, rank = rankWord(m[3]);
      const team = rank >= 1 && rank <= 10 && !ranks.has(rank) ? findTeam(line.slice(at, at + 60), index) : null;
      if (team && team.at <= 6) { cuts.push({from, at, rank}); ranks.add(rank); }
    }
    if (cuts.length < 3) return line;
    return [line.slice(0, cuts[0].from), ...cuts.map((c, i) => c.rank + '. ' + line.slice(c.at, cuts[i + 1]?.from).replace(/[\s,;]+(?:y|luego|despu[eé]s)?[\s,;]*$/i, ''))].filter(x => x.trim()).join('\n');
  }).join('\n');
}
const ORDER_FILLER = new Set(('los las el la y e luego despues de del a al en que es esta van va con por mi sigue siguen cierra cierran ultimo final power rankings ranking nfl champions league semana jornada orden top numero puesto lugar '
  + Object.keys(SPANISH_NUMBERS).join(' ')).split(' '));
function unnumbered(text, index, previous, few) {
  // Las siglas que también son palabras («no», «sea», «den») no cuentan como equipo.
  const keys = new Map(index.filter(([k]) => k.length > 3 || /^(?:psg|psv|aek|sf|kc|gb)$/.test(k)));
  const keyOf = s => keys.get(norm(s)) || keys.get(norm(s).replace(/^(?:los|las|el|la) /, '')) || '';
  const found = [], intro = [];
  for (const raw of text.split(/\n+/)) {
    const {line, heading} = plainRankLine(raw);
    if (!line) continue;
    const bare = line.replace(/\([^)]*\)/g, ' ').replace(/[\s.:–—-]+$/, '');
    let id = keyOf(bare), rest = '';
    if (!id) {
      const m = line.match(/^([^:–—]{2,44}?)\s*(?::|\s[–—-])\s*(\S.*)$/);
      if (m) { id = keyOf(m[1].replace(/\([^)]*\)/g, ' ')); rest = m[2]; }
    }
    if (id && !found.some(f => f.id === id)) found.push({id, raw: line, lines: rest ? [rankTail(rest).replace(/^./, c => c.toUpperCase())] : []});
    else if (found.length && RANK_OUTRO.test(line)) break;
    else if (found.length) found.at(-1).lines.push(line);
    else if (!heading && !/power ?rank/i.test(line) && !RANK_LABEL.test(line)) intro.push(line);
  }
  let order = false;
  if (found.length < 3 || !found.some(f => f.lines.length)) {
    // ¿Solo nombres, uno detrás de otro?
    const words = norm(text).split(' '), ids = [];
    let odd = 0;
    for (let i = 0; i < words.length;) {
      let n = Math.min(4, words.length - i);
      while (n && !keys.has(words.slice(i, i + n).join(' '))) n--;
      if (n) { const id = keys.get(words.slice(i, i + n).join(' ')); if (!ids.includes(id)) ids.push(id); i += n; }
      else { if (!ORDER_FILLER.has(words[i]) && !/^\d+$/.test(words[i])) odd++; i++; }
    }
    if (ids.length < 5 || odd > 2) { if (found.length < 3 && !(few && found.some(f => f.lines.length))) return null; }
    else { found.length = 0; intro.length = 0; order = true; ids.forEach(id => found.push({id, raw: '', lines: []})); }
  }
  const ten = found.slice(0, 10);
  let reversed = false;
  if (ten.length === 10) {
    let same = 0, upside = 0;
    const at = ten.map(f => previous.indexOf(String(f.id)));
    at.forEach((x, i) => at.slice(i + 1).forEach(y => { if (x >= 0 && y >= 0) { if (x < y) same++; else upside++; } }));
    reversed = /\bdel\s+(?:10|diez)\s+al\s+(?:1|uno)\b/i.test(text) || upside > same * 2 && upside > 9;
    if (reversed) ten.reverse();
  }
  return {intro: intro.join('\n\n'), order, reversed, plain: true, teams: Array.from({length: 10}, (_, i) => {
    const f = ten[i];
    if (!f) return null;
    const texto = withoutMoveSentences(f.lines.join('\n\n'));
    return {id: f.id, frase: firstSentence(texto), texto, raw: f.raw};
  })};
}
function guided(text, tipo, few = false) {
  const {kind, sport} = guidedKind(text, tipo);
  if (kind === 'power_rankings') {
    const list = sport === 'champions' ? state.teams.champions : state.teams.nfl;
    const index = teamIndex(list);
    const slots = [];
    text = splitInline(text, index);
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
    if (!slots.some(s => s?.id)) {
      const plain = unnumbered(text, index, rankPrevious(sport), few);
      if (plain) return {kind, sport, edition: edition(text), ...plain, guided: true};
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
    pkg.titleTouched = pkg.title !== rankTitle(pkg.sport, pkg.edition);
    // Lo escribió el admin; la que proponga el modelo no: la pregunta sale de la semana.
    pkg.pregunta = raw.fotos !== undefined ? oneLine(raw.pregunta, NO_MAX) : '';
    pkg.preguntaTouched = Boolean(pkg.pregunta);
    pkg.fotos = raw.fotos;
    pkg.summary = oneLine(raw.summary, NO_MAX);
    rankPhotos(pkg);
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
      pkg.artSport = sport; // de básquetbol no hay Opiniones: al menos que la portada no lleve otro balón
    } else {
      const model = Object.keys(SPORT_CATEGORY).find(k => SPORT_CATEGORY[k] === raw.category) || '';
      // «Picks» es una sección, no un deporte: se respeta.
      pkg.category = raw.category === 'Picks' ? 'Picks' : SPORT_CATEGORY[pickSport(model, said)];
      if (pkg.category === 'Picks') pkg.artSport = readSport(said).sport;
      if (!pkg.kicker) pkg.kicker = pkg.category;
    }
    if (!pkg.summary) pkg.summary = sentences(pkg.body.find(b => b.tipo === 'parrafo')?.texto || '')[0] || '';
  }
  // Lo que propuso el modelo para la portada (escena, nombres); lo valida Portadas.leer.
  pkg.portada = raw.portada && typeof raw.portada === 'object' ? raw.portada : null;
  pkg.texts = socialTexts(pkg, raw);
  return pkg;
}
function socialTexts(pkg, raw) {
  const withSite = (t, max) => {
    let text = clean(t, max);
    // El enlace va antes de los hashtags, que cierran el texto.
    if (!/camsports\.github\.io/i.test(text)) text = text.replace(/((?:\s*#[\p{L}\p{N}_]+)*)\s*$/u, (_, tags) => '\n\n👉 Lee todo en ' + SITE + (tags.trim() ? '\n\n' + tags.trim() : ''));
    return withTags(text, storyTags(pkg));
  };
  if (pkg.kind === 'power_rankings') {
    // La noticia y la invitación, sin decir quién está en el podio (24 dic).
    const lead = (pkg.titleTouched ? pkg.title : pkg.gancho.titulo).replace(/[.\s]+$/, ''), label = rankTitle(pkg.sport, pkg.edition);
    return {twitter: clean(lead + (/[!?…]$/.test(lead) ? '' : '.') + ' ' + pkg.gancho.portada + '\n\n' + label, 230) + '\n\n{enlace}',
      instagram: withSite(lead + '.\n\nMira el top 10 swipeando y dinos a quién moverías.\n\n' + label, 2000),
      tiktok: withSite(lead + '. Mira el top 10 swipeando y dinos a quién moverías.', 2000)};
  }
  const x = oneLine(raw?.x, 200) || pkg.title;
  const ig = raw?.instagram || pkg.title + '\n\n' + pkg.summary + '\n\n' + pkg.pregunta;
  const tt = raw?.tiktok || pkg.title + ' — ' + pkg.pregunta;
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
    const wrong = pkg.kind === 'partido' ? Partido.problem(pkg) : pkg.kind === 'top_jugadores' ? Top.problem(pkg) : '';
    if (wrong) throw Error(wrong);
    await prepareArt(pkg);
    if (token !== renderToken) return;
    // Las de la vista previa son las que se guardan con «Guardar las fotos»: la misma calidad que las publicadas.
    const toUrl = cv => new Promise(res => cv.toBlob(b => res(b ? URL.createObjectURL(b) : cv.toDataURL('image/jpeg', .95)), 'image/jpeg', .95));
    const art = artSource(pkg), cover = await toUrl(Slides.cover(pkg, art));
    const list = await Promise.all(Slides.carousel(pkg, state.format, art).map(toUrl));
    if (token !== renderToken) return;
    [state.coverUrl, ...state.thumbs[state.format]].forEach(u => u && u.startsWith('blob:') && URL.revokeObjectURL(u));
    state.coverUrl = cover; state.thumbs[state.format] = list;
    if (coverImg) coverImg.src = cover;
    if (strip) strip.replaceChildren(...list.map((src, i) => h('button', {type: 'button', class: 'rd-slide rd-slide-' + state.format, onclick: () => openViewer(i)},
      h('img', {src, alt: 'Foto ' + (i + 1) + ' de ' + list.length, loading: 'lazy'}))));
    paintArtBar(art);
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
// El título, las fotos y los textos de las redes siguen a la semana mientras el admin no los toque.
function syncRank(pkg) {
  if (!pkg.titleTouched) { pkg.title = rankTitle(pkg.sport, pkg.edition); const t = $('#rdTitle'); if (t) t.value = pkg.title; }
  rankPhotos(pkg); pkg.paintPhotos?.();
  const intro = $('#rdSummary'); if (intro && document.activeElement !== intro) intro.value = pkg.summary;
  const fresh = socialTexts(pkg, null);
  for (const net of Object.keys(fresh)) if (!pkg.touched?.[net]) pkg.texts[net] = fresh[net];
  pkg.paintTexts?.();
}
// Lo que dicen las fotos: sale solo y se puede cambiar. Un cuadro vacío vuelve a lo automático.
function rankPhotoFields(pkg) {
  const boxes = [];
  const box = (label, id, get, set, help) => {
    const area = h('textarea', {rows: 2, id});
    area.addEventListener('input', () => { set(oneLine(area.value, NO_MAX)); syncRank(pkg); scheduleRender(); });
    boxes.push(() => { if (document.activeElement !== area) area.value = get(); });
    return field(label, area, help);
  };
  pkg.paintPhotos = () => boxes.forEach(paint => paint());
  const list = [box('Titular de la primera foto', 'rdPhotoHook', () => pkg.gancho.titulo, v => { pkg.fotos.titulo = v; }),
    ...[2, 1, 0].map(i => box((i + 1) + '.º · ' + pkg.teams[i].name, 'rdPhotoTop' + (i + 1), () => pkg.teams[i].linea, v => { pkg.fotos.lineas[pkg.teams[i].id] = v; }, i === 2 ? 'Una frase corta: el análisis completo va en la nota.' : null)),
    box('La polémica', 'rdPhotoRow', () => pkg.polemica.texto, v => { pkg.fotos.polemica = v; }),
    box('Pregunta del cierre', 'rdPhotoAsk', () => pkg.pregunta, v => { pkg.preguntaTouched = Boolean(v); pkg.pregunta = v; })];
  pkg.paintPhotos();
  return list;
}
// La nota del top 10: el mismo HTML que se publica.
function topReader(pkg) {
  const box = h('div', {class: 'rd-pr-read'}); box.innerHTML = articleHtml(pkg);
  return box;
}
// La nota entera, como saldrá en la web.
function rankReader(pkg) {
  const paras = text => clean(text, NO_MAX).split(/\n+/).map(p => p.trim()).filter(Boolean).map(p => h('p', null, p));
  return h('div', {class: 'rd-pr-read'}, pkg.intro ? paras(pkg.intro) : null, pkg.teams.map((t, i) => [h('h3', null, (i + 1) + '. ' + t.name),
    ...(oneLine(t.texto || t.frase) ? paras(t.texto || t.frase) : [h('p', {class: 'rd-muted'}, 'Sin texto.')])]).flat());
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
  // Los cambios del dibujo son de esta nota: al volver y preparar otro texto no se quedan.
  const artKey = [pkg.kind, state.texto].join('|');
  if (state.artKey !== artKey) { state.artKey = artKey; state.artTurn = 0; state.artEdits = {}; state.useArt = true; }
  state.thumbs = {post: [], tiktok: []};
  const redes = state.estado?.redes || {};
  const socialOn = Boolean(redes.activas && redes.clave_buffer);
  const connected = new Set((redes.canales || []).filter(c => c.conectado).map(c => c.network));

  // Power Rankings (23 dic): primero las fotos y dónde sale; lo demás ya está listo y se
  // guarda en desplegables. Los diez se cambian en su mesa, no aquí otra vez.
  const ranking = pkg.kind === 'power_rankings', top = pkg.kind === 'top_jugadores', folded = ranking || top;
  const card = (title, detail, attrs, ...kids) => folded
    ? h('details', {class: 'rd-card rd-fold', ...attrs}, h('summary', null, h('span', null, h('strong', null, title), h('small', null, detail))), ...kids)
    : h('section', {class: 'rd-card'}, h('h2', null, title), ...kids);

  const web = card(folded ? 'Título y portada' : 'La nota en la web', (ranking ? 'La semana, el' : 'El') + ' título y la entradilla de la nota', {id: 'rdFoldWeb', open: ranking && !oneLine(pkg.edition)},
    h('img', {id: 'rdCoverImg', class: 'rd-cover', alt: 'Portada de la nota', src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'}),
    h('div', {id: 'rdArtBar', class: 'rd-art-bar', role: 'status'}),
    field('Título', bind(h('input', {id: 'rdTitle', value: pkg.title}), v => { pkg.title = v; pkg.titleTouched = true; if (ranking) syncRank(pkg); if (top) syncTop(pkg); }), hasScene(pkg) && !state.photo ? 'El dibujo sale del título: si lo cambias, cambia con él.' : null),
    hasScene(pkg) && !state.photo ? sceneBox() : null,
    ...(pkg.kind === 'partido' ? [
      field('Frase del título (opcional)', bind(h('input', {value: pkg.headline, placeholder: 'Con diez, y ni lo notó'}), v => { pkg.headline = v; syncPartido(pkg); }))] : []),
    pkg.kind === 'power_rankings' ? field(pkg.sport === 'champions' ? 'Jornada' : 'Semana', bind(h('input', {value: pkg.edition, maxlength: 60, placeholder: pkg.sport === 'champions' ? 'Jornada 6' : 'Semana 14'}), v => { pkg.edition = v; syncRank(pkg); }), 'Así sale en las fotos y en el ranking de la web.') : null,
    field('Entradilla', bind(h('textarea', {rows: 2, id: 'rdSummary'}), v => { pkg.summary = v; pkg.summaryTouched = true; }), null),
    pkg.kind === 'noticia' ? field('Sección', h('select', {onchange: ev => { pkg.category = ev.target.value; pkg.artSport = ''; scheduleRender(); }}, CATEGORIES.map(c => h('option', {value: c, selected: c === pkg.category}, c)))) : null,
    pkg.kind === 'opinion' ? field('Deporte', h('select', {onchange: ev => { pkg.sport = ev.target.value; pkg.artSport = ''; scheduleRender(); }}, OPINION_SPORTS.map(([v, l]) => h('option', {value: v, selected: v === pkg.sport}, l)))) : null,
    folded || pkg.kind === 'partido'
      ? field('Entrada (opcional)', bind(h('textarea', {rows: 3}), v => { pkg.intro = v; }, false))
      : h('details', {class: 'rd-body-details'}, h('summary', null, 'Texto completo de la nota'),
          bind(h('textarea', {rows: 12, 'aria-label': 'Texto completo de la nota'}), v => { pkg.body = parseBodyText(v); }, false),
          h('p', {class: 'rd-help'}, 'Un párrafo por bloque. Un subtítulo empieza por «## ».'),
          writer() ? improveBox(() => bodyText(pkg), v => { pkg.body = parseBodyText(v); const ta = web.querySelector('.rd-body-details textarea'); if (ta) ta.value = v; scheduleRender(); }, 'nota') : null));
  web.querySelectorAll('textarea')[0].value = pkg.summary;
  if (folded || pkg.kind === 'partido') web.querySelectorAll('textarea')[1].value = pkg.intro || '';
  else web.querySelector('.rd-body-details textarea').value = bodyText(pkg);

  const content = pkg.kind === 'partido' ? partidoEditor(pkg) : folded
    ? card('Leer la nota completa', 'Los diez, como saldrán en la web', {id: 'rdFoldNote'}, top ? topReader(pkg) : rankReader(pkg))
    : h('section', {class: 'rd-card'}, h('h2', null, 'Ideas del carrusel'),
        h('p', {class: 'rd-help'}, 'Salen solas de tu texto: una por foto, de 2 a 6. Cámbialas si quieres; la que dejes vacía no sale.'),
        ...Array.from({length: MAX_IDEAS}, (_, i) => field('Idea ' + (i + 1), ideaBox(pkg, i))));
  const question = folded ? null : field(pkg.kind === 'partido' ? 'Pregunta del final (sale en la pizarra)' : 'Pregunta del cierre', bind(h('input', {value: pkg.pregunta}), v => { pkg.pregunta = v; }));
  if (question) content.append(question);
  const photos = ranking ? card('Lo que dicen las fotos', 'El titular, las frases del podio y la polémica', {id: 'rdFoldPhotos', open: true}, ...rankPhotoFields(pkg))
    : top ? card('Lo que dicen las fotos', pkg.listas ? 'El titular de la primera y la fecha' : 'La primera, el titular y la pregunta', {id: 'rdFoldPhotos', open: true}, ...topPhotoFields(pkg)) : null;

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
  const texts = card('Textos para cada red', 'Ya están escritos; cámbialos si quieres', {id: 'rdFoldTexts'},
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
    h('button', {type: 'button', class: 'rd-button', onclick: () => { if (ranking) return rankFromPkg(pkg); if (top) return topFromPkg(pkg); state.pkg = null; showCompose(); }}, top ? 'Cambiar las listas' : folded ? 'Cambiar los diez' : 'Volver'),
    publishButton);

  show(h('div', {class: 'rd-steps', 'aria-label': 'Pasos'}, h('span', {class: 'rd-step-done'}, folded ? '1 · Los diez' : '1 · Lo que dijiste'), h('span', {class: 'rd-step-now'}, '2 · Revisa'), h('span', null, '3 · Publica')),
    pkg.respaldo ? notice(pkg.respaldo, 'info') : pkg.guided && !ranking ? notice('Preparado en modo guiado. Revisa los textos: con Cloudflare (gratis) conectado salen redactados.', 'info') : null,
    ...(folded ? [carousel, photos, where, content, web, texts] : [web, carousel, content, texts, where]), status, bar);
  renderSlides();
  // Un ranking dictado en Notas llega sin los partidos: al cargar, entran en las fotos.
  if (ranking && pkg.sport === 'nfl' && !state.rankGames) loadRankGames().then(() => { if (state.pkg === pkg) { syncRank(pkg); scheduleRender(); } });
}
/* ---------- la portada sale del título (24 dic, cam-redaccion-portadas.js) ---------- */
const hasScene = pkg => pkg.kind === 'noticia' || pkg.kind === 'opinion';
// El deporte de la publicación, para que el balón sea el suyo.
const artSport = pkg => pkg.artSport || (pkg.kind === 'noticia' ? Object.keys(SPORT_CATEGORY).find(k => SPORT_CATEGORY[k] === pkg.category) : pkg.sport) || 'general';
// Lo que se dibuja ahora: la foto propia, la escena del título (con lo que cambió el admin) o
// nada («Quitarlo»: el título solo).
function artSource(pkg) {
  if (!hasScene(pkg)) return null;
  if (state.photo) return {foto: state.photo};
  if (!state.useArt) return {};
  const e = state.artEdits, others = (e.otros || '').split(',').map(v => oneLine(v, 28)).filter(Boolean);
  const read = Portadas.leer({...pkg, portada: {...pkg.portada, ...(others.length ? {otros: others} : {})}}, [...state.teams.nfl, ...state.teams.champions]);
  const d = {...read, heroe: oneLine(e.heroe, 28) || read.heroe, otros: others.length ? others : read.otros, cifra: oneLine(e.cifra, 16) || read.cifra, deporte: artSport(pkg)};
  if (oneLine(e.heroe)) d.nombre = d.heroe;
  d.escena = d.escenas[state.artTurn % d.escenas.length];
  return {escena: d};
}
async function prepareArt(pkg) {
  await Promise.all([Slides.prepare(pkg), hasScene(pkg) ? Portadas.cargar(artSport(pkg)) : null]);
}
// Los nombres del dibujo, por si el título dice una cosa y el admin quiere otra.
function sceneBox() {
  const edit = (key, label, help) => field(label, bind(h('input', {id: 'rdArt-' + key, value: state.artEdits[key] || ''}), v => { state.artEdits[key] = v; }), help);
  return h('details', {class: 'rd-body-details', id: 'rdArtEdits'}, h('summary', null, 'Cambiar los nombres del dibujo'),
    edit('heroe', 'En el escudo principal'), edit('otros', 'Los otros (separados por comas)'), edit('cifra', 'Cifra'),
    h('p', {class: 'rd-help'}, 'Vacío, sale solo del título y de la nota. No todos los dibujos usan los tres.'));
}
function paintArtBar(art) {
  const bar = $('#rdArtBar'), pkg = state.pkg;
  if (!bar || !pkg) return;
  const button = (label, onclick) => h('button', {type: 'button', class: 'rd-link', onclick}, label);
  const again = fn => () => { fn(); renderSlides(); };
  let content;
  if (pkg.kind === 'power_rankings') content = [h('span', null, 'El ranking lleva los escudos de los equipos.')];
  else if (pkg.kind === 'partido') content = [h('span', null, 'En la web, la portada es ' + (pkg.sport === 'nfl' ? 'el campo' : 'la cancha') + ' con las notas. En las redes, la primera foto es el resultado con las camisetas de los dos equipos y tres notas sin nombre.')];
  else if (pkg.kind === 'top_jugadores') content = [h('span', null, pkg.listas ? 'La portada es el podio por descubrir. Ni aquí ni en las redes se dice quién gana.' : 'La portada pregunta quién es el 1. Ni aquí ni en las redes se dice el podio antes de su foto.')];
  else if (state.photo) content = [h('span', null, 'En la portada va tu foto.')];
  else if (!state.useArt) content = [h('span', null, 'Solo el título, sin dibujo.'), button('Poner el dibujo', again(() => { state.useArt = true; }))];
  else content = [h('span', null, 'Dibujo de CAM Sports, hecho con el título.'),
    button('Otro dibujo', again(() => { state.artTurn++; })), button('Quitarlo', again(() => { state.useArt = false; }))];
  bar.replaceChildren(...content);
  const d = art?.escena;
  for (const [key, value] of d ? [['heroe', d.heroe], ['otros', d.otros.join(', ')], ['cifra', d.cifra]] : []) { const input = $('#rdArt-' + key); if (input) input.placeholder = value || ''; }
}
/* Guardar las fotos del carrusel (17 dic): «Guardar imágenes» desde la hoja de
 * compartir del teléfono (todas de una vez); si el navegador no deja, se descargan
 * una por una. Usa las fotos ya dibujadas del formato que se ve. */
async function carouselFiles(pkg, format) {
  let urls = state.thumbs?.[format];
  if (!urls?.length) {
    await prepareArt(pkg);
    urls = await Promise.all(Slides.carousel(pkg, format, artSource(pkg)).map(cv => canvasBlob(cv).then(b => URL.createObjectURL(b))));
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
/* La dirección para compartir nace con la nota (2 ene 2027): la página que leen WhatsApp, X o iMessage
 * ya está publicada y espera la foto en redaccion/<id>/compartir.jpg. Antes tardaba horas en existir y
 * el enlace recién publicado salía con el logo y «Publica tu Take». Sin reservas se publica igual que
 * siempre. Cómo funciona: docs/compartir-notas.md. */
const usedLinks = new Set();
async function reservedLink() {
  const soon = () => AbortSignal.timeout(6000);
  try {
    const catalog = await (await fetch('../assets/cam-article-previews.json', {cache: 'no-cache', signal: soon()})).json();
    const ids = (catalog.reservas || []).filter(id => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) && !usedLinks.has(id));
    if (!ids.length) return '';
    const {data, error} = await sb.from('articles').select('id').in('id', ids);
    if (error) return '';
    const free = ids.filter(id => !(data || []).some(a => a.id === id)), id = free[Math.floor(Math.random() * free.length)];
    if (!id) return '';
    usedLinks.add(id);
    return (await fetch('../compartir/noticias/' + id + '/', {method: 'HEAD', cache: 'no-store', signal: soon()})).ok ? id : '';
  } catch { return ''; }
}
function articleHtml(pkg) {
  const paras = text => clean(text, NO_MAX).split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean).map(p => '<p>' + esc(p) + '</p>').join('');
  if (pkg.kind === 'power_rankings') {
    return (pkg.intro ? paras(pkg.intro) : '') + pkg.teams.map((t, i) =>
      '<h3 data-cam-rank-team="' + esc(t.id) + '" data-cam-rank="' + (i + 1) + '">' + (i + 1) + '. ' + esc(t.name) + '</h3>' + paras(t.texto || t.frase)).join('');
  }
  if (pkg.kind === 'partido') return partidoHtml(pkg, paras);
  if (pkg.kind === 'top_jugadores') return topHtml(pkg, paras);
  return pkg.body.map(b => b.tipo === 'subtitulo' ? '<h3>' + esc(b.texto) + '</h3>' : paras(b.texto)).join('');
}
function canvasBlob(canvas, quality = .95) {
  return new Promise((resolve, reject) => {
    // Si la página se queda en segundo plano, el navegador puede dejar toBlob a medias: a los
    // 4 segundos se saca la foto por el otro camino, para que «Publicar» no se quede parado.
    const late = setTimeout(() => fetch(canvas.toDataURL('image/jpeg', quality)).then(r => r.blob()).then(resolve, reject), 4000);
    canvas.toBlob(b => { clearTimeout(late); b ? resolve(b) : reject(Error('No pude preparar una foto.')); }, 'image/jpeg', quality);
  });
}
async function upload(path, canvas) {
  let blob = await canvasBlob(canvas);
  // WhatsApp no enseña en la tarjeta una foto de más de 600 KB.
  if (path.endsWith('/compartir.jpg')) for (const quality of [.88, .78, .65]) if (blob.size > 560000) blob = await canvasBlob(canvas, quality);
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
  } else if (pkg.kind === 'partido' || pkg.kind === 'top_jugadores') {
    const wrong = (pkg.kind === 'partido' ? Partido : Top).problem(pkg);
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
  pkg.author = oneLine(pkg.firma || state.author || pkg.author, 80); // el top 10 de los admins lo firman los tres
  const problem = validate(pkg);
  if (problem) { document.querySelectorAll('#rdView .rd-fold').forEach(d => { d.open = true; }); status.replaceChildren(notice(problem, 'error')); return; }
  const networks = Object.entries(state.networks).filter(([, on]) => on).map(([k]) => k);
  state.busy = true; button.disabled = true;
  const step = text => status.replaceChildren(notice(text));
  try {
    step('Dibujando las fotos…');
    await prepareArt(pkg);
    let link = await reservedLink(), folder = 'redaccion/' + (link || uuid()) + '/';
    const art = artSource(pkg);
    // nota.jpg es la foto en la web; compartir.jpg, a su lado, es la que sale al compartir el
    // enlace y en X, con el logo y el título (cam-article-seo.js la busca por ese nombre).
    // La portada del ranking ya lleva las dos cosas: una sola foto.
    const pair = pkg.kind !== 'power_rankings', shared = 'compartir.jpg', web = pair ? 'nota.jpg' : shared;
    const jobs = [[shared, pair ? Slides.share(pkg, art) : Slides.cover(pkg, art)], ...(pair ? [[web, Slides.cover(pkg, art)]] : [])];
    if (networks.includes('instagram')) Slides.carousel(pkg, 'post', art).forEach((cv, i) => jobs.push(['ig-' + (i + 1) + '.jpg', cv]));
    if (networks.includes('tiktok')) Slides.carousel(pkg, 'tiktok', art).forEach((cv, i) => jobs.push(['tt-' + (i + 1) + '.jpg', cv]));
    // Notas del partido: la web abre con la cancha y las notas; X, con el resultado y después la pizarra.
    if (pkg.kind === 'partido' && networks.includes('twitter')) { const all = Partido.plan(pkg); jobs.push(['x-2.jpg', Partido.slide(pkg, 'board', 'post', all.length, all.length)]); }
    const urls = {};
    for (let i = 0; i < jobs.length; i++) {
      step('Subiendo fotos (' + (i + 1) + ' de ' + jobs.length + ')…');
      try { urls[jobs[i][0]] = await upload(folder + jobs[i][0], jobs[i][1]); }
      catch (e) {
        if (i || !link) throw e;
        link = ''; folder = 'redaccion/' + uuid() + '/'; i--; // esa dirección ya tenía foto: se publica con una corriente
      }
    }
    const pick = prefix => Object.keys(urls).filter(k => k.startsWith(prefix)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3))).map(k => urls[k]);
    const images = {};
    if (networks.includes('twitter')) images.twitter = [urls[shared], ...(pkg.kind === 'partido' ? [urls['x-2.jpg']] : [])];
    if (networks.includes('instagram')) images.instagram = pick('ig-');
    if (networks.includes('tiktok')) images.tiktok = pick('tt-');
    step('Publicando…');
    const payload = {
      article_id: link || null,
      // Las notas del partido y el top 10 de jugadores son una noticia de Fútbol para la base.
      kind: pkg.kind === 'partido' || pkg.kind === 'top_jugadores' ? 'noticia' : pkg.kind, title: oneLine(pkg.title, NO_MAX), summary: oneLine(pkg.summary, NO_MAX),
      // Las opiniones también salen como noticia (Me gusta, comentarios, «Sigue leyendo»).
      body: articleHtml(pkg),
      author: pkg.author, cover_url: urls[web], sport: pkg.sport, category: pkg.category,
      image_focus_x: 50, image_focus_y: pkg.kind === 'partido' || pkg.kind === 'top_jugadores' ? 50 : 40, prompt: clean(pkg.kind === 'top_jugadores' ? topText(pkg) : pkg.kind === 'partido' ? pkg.players.map(p => p.name + ': ' + (p.grade || 's/c') + (p.mvp ? ' MVP' : '') + '\n' + clean(p.texto, NO_MAX)).join('\n\n') : state.texto, NO_MAX),
      ranking: pkg.kind === 'power_rankings' ? {edition: oneLine(pkg.edition, 100), team_ids: pkg.teams.map(t => t.id), expected: pkg.expected, season: pkg.season} : null,
      slides: pkg.kind === 'power_rankings' ? pkg.teams.map(t => ({id: t.id, frase: t.frase}))
        : pkg.kind === 'top_jugadores' ? topSlides(pkg)
        : pkg.kind === 'partido' ? {tipo: 'partido', partido: pkg.match, sistema: pkg.formation, jugadores: pkg.players.map(p => ({nombre: p.name, nota: p.grade, papel: p.role, puesto: p.slot || p.code || '', mvp: Boolean(p.mvp)}))} : pkg.puntos,
      networks, images, aviso: [],
      texts: {twitter: pkg.texts.twitter, instagram: pkg.texts.instagram, tiktok: pkg.texts.tiktok},
      social_at: state.when === 'later' ? new Date(state.at).toISOString() : null
    };
    const {data, error} = await sb.rpc('cam_redaccion_publicar', {p: payload});
    if (error) throw error;
    state.result = {...data, title: payload.title, kind: pkg.kind, aviso: payload.aviso,
      share: link && data?.article_id === link ? 'https://' + SITE + '/compartir/noticias/' + link + '/' : ''};
    if (pkg.kind === 'power_rankings') dropRank(pkg.sport);
    if (pkg.kind === 'partido' && pkg.sport === 'nfl') dropNfl();
    else if (pkg.kind === 'partido') { clearTimeout(partidoTimer); state.partido = null; writeLocal(PARTIDO_DRAFT, null); }
    if (pkg.kind === 'top_jugadores') dropTop(pkg);
    state.texto = ''; state.photo = null; state.photoUrl = ''; state.useArt = true;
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
/* Mandar la nota a WhatsApp o donde sea: el título y el enlace, que lleva su tarjeta. */
async function sendNote(r, out, copy = false) {
  const url = r.share || r.link, said = text => out.replaceChildren(notice(text, 'info'));
  if (!copy && navigator.share) {
    try { await navigator.share({title: r.title, text: r.title + '\n', url}); return; }
    catch (e) { if (e?.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); said('Enlace copiado.'); } catch { said(url); }
}
function showDone() {
  clearInterval(doneTimer);
  const r = state.result;
  const box = h('section', {class: 'rd-card rd-done'});
  const saveOut = h('div', {class: 'rd-save-status', role: 'status'}), sendOut = h('div', {class: 'rd-save-status', role: 'status'});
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
      pub?.undone_at || r.kind === 'quiniela' ? null : h('div', {class: 'rd-done-send', id: 'rdDoneSend'},
        h('div', {class: 'rd-actions rd-actions-wrap'},
          h('button', {type: 'button', class: 'rd-button', onclick: () => sendNote(r, sendOut)}, 'Compartir el enlace'),
          h('button', {type: 'button', class: 'rd-button', onclick: () => sendNote(r, sendOut, true)}, 'Copiar enlace')),
        r.share ? null : h('p', {class: 'rd-muted'}, 'La foto y el título de este enlace tardan unas horas en salir en WhatsApp; mientras, sale el logo.'),
        sendOut),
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

  // Cloudflare: gratis, escribe.
  const account = h('input', {autocomplete: 'off', spellcheck: false, autocapitalize: 'none', placeholder: 'Account ID (32 letras y números)', 'aria-label': 'Account ID de Cloudflare'});
  const cfToken = keyInput('Token de Workers AI', e.cloudflare);
  const cfStatus = h('p', {class: 'rd-form-status', role: 'status'});
  const cloudflare = h('section', {class: 'rd-connection'},
    h('h3', null, 'Cloudflare · gratis ', pill(e.cloudflare)),
    h('p', {class: 'rd-help'}, 'Escribe la nota a partir de lo que dictas. Gratis y sin tarjeta (alcanza para unas 18 publicaciones al día).'),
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

window.camRedaccion = Object.freeze({_state: () => state, _guided: guided, _rankPhotos: rankPhotos, _readSport: readSport, _pickSport: pickSport, _artSource: () => artSource(state.pkg), _normalize: normalize, _articleHtml: articleHtml, refresh: boot});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
