/* CAM SPORTS · El final de una noticia (23 dic 2026).
   La nota termina con la opinión del lector: la pregunta se contesta en un boleto, sin salir
   de la lectura. Vale para todas las publicaciones, sin campos nuevos en la base:
   · Notas de un partido («Pedri: 8.»): elegir jugador y ponerle tu nota.
   · Power Rankings («2. Chicago Bears»): elegir equipo y moverlo de puesto.
   · Una nota que acaba preguntando: su pregunta y el cuadro para escribir.
   · Las demás: la idea que se discute (el titular), y las dos respuestas de Inicio.
   Lo que se publica es un comentario normal de `comments`; la cuenta solo se pide al publicar.
   Estilos en cam-nota-cierre.css. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const form = $('commentForm'), field = $('commentText'), options = $('camNcOptions');
  if (!form || !field || !options) return;
  const title = $('camNcTitle'), band = $('camNcBand'), label = $('camNcLabel'), note = $('commentAuthStatus');
  const send = form.querySelector('button[type="submit"]');
  const FIRST = 6, TOP = 5, STEP = 0.5;

  // Cada noticia guarda lo que se estaba escribiendo mientras la página siga abierta.
  const drafts = new Map();
  let current = null, posting = false, plain = true, waiting = false;

  function el(tag, text, className, attrs) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
    return node;
  }
  const user = () => (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null;
  const client = () => (typeof db !== 'undefined' && db) ? db : null;
  const show = n => String(Math.round(n * 100) / 100);

  /* ---------- Qué se pregunta ---------- */
  const NUMBER = '(\\d{1,2}(?:[.,]\\d{1,2})?)';
  // Las líneas del texto, también las separadas con <br> dentro de un párrafo.
  function lines(body) {
    const copy = body.cloneNode(true);
    copy.querySelectorAll('br').forEach(n => n.replaceWith('\n'));
    copy.querySelectorAll('p,li,h1,h2,h3,h4,h5,blockquote').forEach(n => n.append('\n'));
    return copy.textContent.split('\n').map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }
  function ratings(body, article) {
    const found = [];
    const add = (name, value) => {
      const n = parseFloat(value.replace(',', '.'));
      name = name.replace(/,?\s*«[^»]*»/, '').trim();
      if (name && name.length <= 32 && n >= 0 && n <= 10 && !found.some(p => p.name === name)) found.push({ name, n });
    };
    for (const node of body.querySelectorAll('p > strong:first-child, p > b:first-child, h2, h3')) {
      const text = node.textContent.trim();
      const m = /^H\d$/.test(node.tagName)
        ? new RegExp('^(?:[^:]*:\\s*)?([^:,\\d]+),\\s*' + NUMBER + '\\.?$').exec(text)
        : new RegExp('^([^:\\d]+):\\s*' + NUMBER + '\\.?$').exec(text);
      if (m) add(m[1], m[2]);
    }
    // El formato de antes: «Pedri — 8,5 La pausa y la claridad…», solo si la nota dice que son notas.
    if (found.length < 3 && /\b(?:notas|grades)\b/i.test(article.title + ' ' + body.textContent)) {
      for (const line of lines(body)) {
        const m = new RegExp('^([^—–:\\d]{2,44}?)\\s+[—–]\\s+' + NUMBER + '(?=$|[\\s,.])').exec(line);
        if (m) add(m[1], m[2]);
      }
    }
    return found.length >= 3 ? found : [];
  }
  // «REAL MADRID» → «Real Madrid»; lo que ya viene bien escrito no se toca.
  const calm = name => name !== name.toUpperCase() || name.length <= 3 ? name
    : name.toLowerCase().replace(/(^|[\s-])(\p{L}+)/gu, (all, gap, word) => gap + (gap && /^(de|del|la|el|y)$/.test(word) ? word : word[0].toUpperCase() + word.slice(1)));
  // Los puestos de un ranking: numerados («2. Chicago Bears») o, en los más antiguos, solo el nombre en su línea.
  function ranking(body, article) {
    const marked = body.querySelector('[data-cam-rank]');
    if (!marked && !/rankings?\b|\btop\s*\d/i.test(article.title || '')) return [];
    const all = lines(body), listed = [], down = [];   // down: contado al revés, «10. … 1. …»
    for (const line of all) {
      const m = /^(\d{1,2})\s*[.)]\s+(\D{2,36})$/.exec(line) || /^(\d{1,2})\s*[.)]\s+([^.:;]{2,36})$/.exec(line);
      if (!m) continue;
      const n = Number(m[1]), item = { name: calm(m[2].trim()), n };
      if (!listed.length && (down.length ? n === down[0].n - 1 : n >= 4 && n <= 10)) { down.unshift(item); if (n === 1) return down; }
      else if (n === listed.length + 1) listed.push(item);
    }
    if (listed.length >= 4) return listed;
    const names = all.filter((line, k) => line.length <= 28 && line.split(' ').length <= 4 && /^\p{Lu}/u.test(line)
      && !/[.:;,!?]$/.test(line) && !/ranking/i.test(line) && (all[k + 1] || '').length > 60);
    return names.length >= 4 ? [...new Set(names)].map((name, k) => ({ name: calm(name), n: k + 1 })) : [];
  }
  // La última línea, si es solo una pregunta: pasa a ser el título del boleto.
  function closingQuestion(body) {
    const last = [...body.children].reverse().find(n => n.textContent.trim());
    const text = last?.tagName === 'P' ? last.textContent.trim() : '';
    return /^(?:¿[^¿?]{4,138}|\p{Lu}[^¿?.!]{4,138})\?$/u.test(text) ? { node: last, text } : null;
  }
  const firstName = author => /^(\p{Lu}\p{Ll}+)\s+\p{Lu}\p{Ll}/u.exec(String(author || '').trim())?.[1];

  /* ---------- Elegir y cambiar: la nota de un jugador o el puesto de un equipo ---------- */
  const place = (n, state) => n > state.items.length ? 'Fuera' : n + '.º';
  const KINDS = {
    notes: {
      group: 'Jugadores',
      // De entrada, los extremos: los tres más altos y los tres más bajos son los que se discuten.
      few: items => {
        const sorted = [...items].sort((a, b) => b.n - a.n);
        return sorted.length > FIRST + 1 ? [...sorted.slice(0, FIRST / 2), ...sorted.slice(-FIRST / 2)] : sorted;
      },
      chip: p => [el('span', p.name), el('strong', show(p.n))],
      value: n => show(n),
      his: state => state.author ? 'La de ' + state.author : 'En CAM Sports', mine: 'La tuya',
      // De medio en medio, siempre en números redondos: 8.15 pasa a 8.5 o a 8.
      move: (n, dir) => {
        const units = n / STEP;
        return Math.min(10, Math.max(0, (dir > 0 ? Math.floor(units + 1e-6) + 1 : Math.ceil(units - 1e-6) - 1) * STEP));
      },
      less: ['−', 'Bajar mi nota'], more: ['+', 'Subir mi nota'],
      send: 'Publicar mi nota',
      same: p => 'Sube o baja la nota de ' + p.name + ' antes de publicar.',
      none: 'Elige un jugador o escribe tu opinión.',
      text: state => state.pick.name + ': ' + show(state.mine) + ' en vez de ' + show(state.pick.n) + '.',
      empty: 'Todavía nadie ha cambiado una nota. La primera puede ser la tuya.'
    },
    ranking: {
      group: 'Equipos del ranking',
      few: items => items.length > TOP + 1 ? items.slice(0, TOP) : items,
      chip: p => [el('strong', String(p.n)), el('span', p.name)],
      value: place,
      his: state => state.author ? 'El de ' + state.author : 'En CAM Sports', mine: 'El tuyo',
      // Subir es acercarse al 1.º; por debajo del último, queda fuera.
      move: (n, dir, state) => Math.min(state.items.length + 1, Math.max(1, n - dir)),
      less: ['▼', 'Bajar un puesto'], more: ['▲', 'Subir un puesto'],
      send: 'Publicar mi cambio',
      same: p => 'Sube o baja a ' + p.name + ' antes de publicar.',
      none: 'Elige a quién mover o escribe tu opinión.',
      text: state => state.pick.name + ': ' + (state.mine > state.items.length ? 'fuera del top ' + state.items.length : state.mine + '.º') + ' en vez de ' + state.pick.n + '.º.',
      empty: 'Todavía nadie ha movido el ranking. El primer cambio puede ser el tuyo.'
    }
  };
  function paintPicker(state) {
    const kind = KINDS[state.kind], few = kind.few(state.items);
    const chips = el('div', null, 'cam-nc-players', { role: 'group', 'aria-label': kind.group });
    const paint = () => {
      const list = state.all ? state.items : few;
      const shown = !state.pick || list.includes(state.pick) ? list : [...list, state.pick];
      chips.replaceChildren(...shown.map(p => {
        const b = el('button', null, 'cam-nc-player', { type: 'button', 'aria-pressed': String(state.pick === p) });
        b.append(...kind.chip(p));
        b.addEventListener('click', () => {
          const same = state.pick === p;
          state.pick = same ? null : p;
          state.mine = p.n;
          for (const other of chips.children) other.setAttribute('aria-pressed', String(!same && other === b));
          say('');
          paintStepper();
          // Con la lista entera a la vista, los botones pueden quedar fuera de la pantalla.
          if (state.pick) stepper.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        });
        return b;
      }));
      if (few.length < state.items.length && !state.all) {
        const more = el('button', 'Ver los ' + state.items.length, 'cam-nc-more', { type: 'button' });
        more.addEventListener('click', () => {
          state.all = true; paint();
          chips.children[state.kind === 'ranking' ? few.length : 0]?.focus({ preventScroll: true });
        });
        chips.append(more);
      }
    };
    const stepper = el('div', null, 'cam-nc-stepper');
    const paintStepper = () => {
      stepper.hidden = !state.pick;
      stepper.replaceChildren();
      wording(state);
      if (!state.pick) return;
      const his = el('div', null, 'cam-nc-note');
      his.append(el('span', kind.his(state)), el('strong', kind.value(state.pick.n, state)));
      const mine = el('div', null, 'cam-nc-note is-mine', { 'aria-live': 'polite', 'aria-atomic': 'true' });
      const value = el('strong', kind.value(state.mine, state));
      mine.append(el('span', kind.mine), value);
      const button = ([sign, name], dir) => {
        const b = el('button', sign, 'cam-nc-step', { type: 'button', 'aria-label': name });
        b.addEventListener('click', () => { state.mine = kind.move(state.mine, dir, state); value.textContent = kind.value(state.mine, state); say(''); });
        return b;
      };
      const controls = el('div', null, 'cam-nc-controls');
      controls.append(button(kind.less, -1), mine, button(kind.more, 1));
      stepper.append(his, controls);
    };
    paint(); paintStepper();
    options.append(chips, stepper);
  }

  /* ---------- Dos respuestas, como en Inicio ---------- */
  function paintSides(state) {
    // La idea que se discute: sin ella, «¿Estás de acuerdo?» no dice con qué.
    if (state.thesis) options.append(el('p', '«' + state.thesis + '»', 'cam-nc-thesis'));
    const row = el('div', null, 'cam-nc-sides');
    for (const option of [state.ask.no, state.ask.yes]) {
      const b = el('button', option[0], 'cam-nc-side', { type: 'button', 'aria-pressed': String(state.side === option) });
      b.addEventListener('click', () => {
        const same = state.side === option;
        state.side = same ? null : option;
        for (const other of row.children) other.setAttribute('aria-pressed', String(!same && other === b));
        say(''); wording(state);
      });
      row.append(b);
    }
    options.append(row);
  }

  function wording(state) {
    const why = Boolean(state.pick || state.side);
    label.textContent = why ? 'Cuenta por qué' : 'O escribe lo que piensas';
    label.hidden = state.kind === 'open';
    field.setAttribute('aria-label', state.kind === 'open' ? state.question : label.textContent);
    field.placeholder = state.side ? state.side[1] : state.pick ? '¿Por qué? (opcional)' : 'Tu opinión…';
    send.textContent = state.pick ? KINDS[state.kind].send : 'Publicar';
  }

  /* ---------- Cuenta y avisos ---------- */
  function say(text, error) {
    note.classList.toggle('is-error', Boolean(error));
    plain = !text;
    if (text) { note.textContent = text; return; }
    const who = user();
    note.textContent = who ? 'Comentas como ' + who.username + '.' : 'Al publicar te pediremos entrar en tu cuenta.';
  }

  // La sesión cambió o la conversación se repintó: no se pisa un aviso que el lector aún debe leer.
  function account() {
    if (waiting && user()) { waiting = false; say('Comentas como ' + user().username + '. Ya puedes publicar.'); }
    else if (plain) say('');
  }

  /* ---------- Publicar ---------- */
  // Devuelve el comentario ya escrito, o el aviso de lo que falta.
  function compose(state) {
    const text = field.value.trim();
    const kind = KINDS[state.kind];
    if (state.pick) {
      if (state.mine === state.pick.n) return { missing: kind.same(state.pick) };
      return { body: kind.text(state) + (text ? ' ' + text : '') };
    }
    if (text.length < 2) return { missing: state.side ? 'Escribe por qué antes de publicar.' : kind?.none || 'Escribe tu opinión antes de publicar.', focus: !kind };
    return { body: state.side ? state.side[0] + ': ' + text : text };
  }
  async function submit(event) {
    event?.preventDefault();
    const state = current;
    if (!state || posting) return;
    const { body, missing, focus } = compose(state);
    if (missing) { say(missing, true); if (focus) field.focus(); return; }
    const who = user();
    if (!who) { waiting = true; say('Entra y vuelve a tocar «' + send.textContent + '»: lo escrito sigue aquí.'); window.openUserAuthModal?.(); return; }
    if (!client()) { say('No hay conexión. Inténtalo otra vez.', true); return; }
    posting = true; send.disabled = true; field.readOnly = true;
    const caption = send.textContent; send.textContent = 'Publicando…';
    try {
      const { error } = await client().from('comments').insert({ article_id: state.id, user_id: who.id, author: who.username, body });
      if (error) throw error;
      drafts.delete(state.id);
      if (current === state) {
        open(state.article);
        say('Publicado. Ya está en la conversación.');
        await loadCommentsFromSupabase(state.id, true);
      }
      if (typeof refreshCommunity === 'function') void refreshCommunity();
      if (typeof refreshArticleStats === 'function') void refreshArticleStats();
    } catch (error) {
      console.warn('Noticia: no se pudo publicar el comentario.', error);
      if (current === state) { send.textContent = caption; say('No se pudo publicar. Lo escrito sigue aquí; inténtalo otra vez.', true); }
    } finally { posting = false; send.disabled = false; field.readOnly = false; }
  }

  /* ---------- Abrir una noticia ---------- */
  function grow() {
    field.style.setProperty('height', 'auto', 'important');
    field.style.setProperty('height', Math.min(field.scrollHeight + 2, 220) + 'px', 'important');
  }
  function build(article) {
    const body = $('modalBody');
    const own = closingQuestion(body), notes = ratings(body, article), places = notes.length ? [] : ranking(body, article);
    const state = { id: String(article.id), article, text: '', author: firstName(article.author), question: '', thesis: '', kind: 'sides', items: [], pick: null, mine: 0, side: null, all: false };
    if (notes.length) { state.kind = 'notes'; state.items = notes; state.question = own?.text || '¿A quién le cambias la nota?'; }
    else if (places.length) { state.kind = 'ranking'; state.items = places; state.question = own?.text || '¿A quién moverías de puesto?'; }
    else if (own) { state.kind = 'open'; state.question = own.text; }
    else {
      state.ask = window.camNewsAsk?.(article) || { q: '¿Estás de acuerdo?', yes: ['De acuerdo', 'Estoy de acuerdo porque…'], no: ['No lo veo así', 'No lo veo así porque…'] };
      state.question = state.ask.q;
      state.thesis = String(article.title || '').trim();
    }
    return state;
  }
  function open(article) {
    if (!article) return;
    if (current) current.text = field.value;
    const id = String(article.id), saved = drafts.get(id);
    current = saved || build(article);
    current.article = article;
    drafts.set(id, current);
    const own = closingQuestion($('modalBody'));
    if (own && own.text === current.question) own.node.hidden = true;   // no se pregunta dos veces
    title.textContent = current.question;
    band.textContent = article.category || 'Actualidad';
    options.replaceChildren();
    field.value = current.text; field.style.removeProperty('height');
    if (KINDS[current.kind]) paintPicker(current);
    else if (current.kind === 'sides') paintSides(current);
    options.hidden = !options.children.length;
    waiting = false; wording(current); say('');
  }
  field.addEventListener('input', () => { if (current) current.text = field.value; if (!plain) say(''); grow(); });
  form.addEventListener('submit', submit);

  window.camNotaCierre = {
    open,
    account,
    // El vacío invita a lo mismo que pregunta el boleto.
    empty: () => KINDS[current?.kind]?.empty || 'Todavía no hay comentarios. El primero puede ser el tuyo.'
  };
  // Un enlace directo puede haber abierto la noticia antes de cargar este archivo.
  if (typeof activeModalArticleId !== 'undefined' && activeModalArticleId != null && typeof articles !== 'undefined') {
    open(articles.find(a => String(a.id) === String(activeModalArticleId)));
  }
})();
