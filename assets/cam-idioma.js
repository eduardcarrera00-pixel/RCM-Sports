/* CAM SPORTS · Español e inglés (29 dic 2026). Guía: docs/idiomas.md
 *
 * La web se escribe en español, como siempre. Este archivo va el primero en <head> y decide el
 * idioma; en español solo pone el botón «EN». En inglés:
 *  1. Interfaz: cambia los textos según el diccionario (cam-idioma-en.js) antes de que se pinten.
 *     Quien lea un texto desde el código (textContent, getAttribute) sigue recibiendo el español,
 *     así que la lógica de los demás módulos no se entera.
 *  2. Contenido (notas, Takes, respuestas, Picks): llega ya traducido, porque cam-red.js pasa por
 *     aquí cada respuesta. Se busca por la huella del texto en español: cam-idioma-en-notas.js y,
 *     si no está, la tabla de traducciones (cam_textos_en). Lo que no tenga traducción sale en español.
 *  3. Fechas, horas y números, a la manera de Estados Unidos.
 *
 * Qué idioma: ?lang=en|es (solo esa visita) → el que eligió la persona con el botón (se recuerda) →
 * el idioma principal de su aparato, en cada visita: español si es español, inglés si no.
 * El original queda al lado (title_es, body_es) para el código que entiende español, como la fecha de un Take.
 * La vista de admin va siempre en español: así nadie guarda una traducción encima del original. */
(() => {
  'use strict';
  const KEY = 'cam_idioma_elegido', VISIT = 'cam_idioma_visita', root = document.documentElement;
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } }
  };
  const valid = v => v === 'en' || v === 'es' ? v : null;
  const adminView = () => { try { return Boolean(sessionStorage.getItem('cam_admin_view')); } catch { return false; } };

  const visit = v => { try { if (v === undefined) return sessionStorage.getItem(VISIT); if (v) sessionStorage.setItem(VISIT, v); else sessionStorage.removeItem(VISIT); } catch {} return null; };
  /* El idioma principal del aparato. Con uno que la web no habla (francés, por ejemplo), el siguiente de su lista que sí. */
  function device() {
    for (const l of navigator.languages?.length ? navigator.languages : [navigator.language]) {
      if (/^(es|ca|gl|eu)\b/i.test(l)) return 'es';
      if (/^en\b/i.test(l)) return 'en';
    }
    return 'en';
  }
  function choose() {
    const asked = valid(new URLSearchParams(location.search).get('lang'));
    if (asked) { visit(asked); return asked; }
    const picked = valid(visit()) || valid(store.get(KEY));
    if (picked) return picked;
    // Los buscadores navegan en inglés: sin ?lang=en ven la web en español, como siempre.
    return /bot|crawl|spider|slurp|preview|externalhit|lighthouse/i.test(navigator.userAgent) ? 'es' : device();
  }
  try { localStorage.removeItem('cam_idioma'); } catch {}   // la primera versión apuntaba aquí un idioma que nadie había elegido
  const lang = adminView() ? 'es' : choose();

  /* Abre la misma página en el otro idioma. */
  function change(to) {
    const url = new URL(location.href);
    url.searchParams.delete('lang'); visit(null);
    if (!store.set(KEY, to)) url.searchParams.set('lang', to);
    if (url.href === location.href) location.reload(); else location.replace(url.href);
  }

  /* ---- El botón: «EN» en español, «ES» en inglés; y en el pie, con todas las letras. Están en index.html. ---- */
  function button() {
    const top = document.getElementById('camIdioma'), foot = document.getElementById('camIdiomaPie');
    for (const b of [top, foot]) {
      if (!b) continue;
      if (lang === 'en') {
        b.lang = 'es';
        b.textContent = b === top ? 'ES' : 'Español';
        if (b === top) b.title = 'Ver CAM Sports en español', b.setAttribute('aria-label', b.title);
      }
      b.addEventListener('click', () => change(lang === 'en' ? 'es' : 'en'));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', button, {once: true}); else button();

  if (lang !== 'en') {
    window.camIdioma = Object.freeze({actual: 'es', t: s => s, texto: s => s, cambiar: change, voz: null, enlace: url => url});
    return;
  }

  /* =================================== INGLÉS =================================== */
  root.lang = 'en';
  root.classList.add('cam-en');
  // El diccionario se carga aquí mismo, antes de que se lea el resto de la página.
  for (const id of ['camEnDiccionario', 'camEnNotas']) {
    const src = document.getElementById(id)?.getAttribute('href');
    if (src) document.write('<script src="' + src + '"><\/script>');
  }

  const tidy = s => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
  let exact = null, rules = null;
  const BIG = / · | • | \| | \+ |\n/;   // separadores que parten un texto en trozos independientes
  const memo = new Map(), missing = new Set();

  /* «Faltan {} partidos» → regla con huecos; {@} solo admite un nombre y {#} una cifra. Las muy cortas
   * («{} gana») y los titulares solo valen si cada hueco es un número, un nombre propio o algo que ya se
   * sabe decir: si no, dejarían a medias lo que escribe la gente. */
  function load() {
    const dic = window.camIdiomaEn;
    if (!dic) return false;
    exact = new Map(Object.entries(dic.textos));
    rules = {first: new Map(), last: new Map(), any: []};
    const add = (es, en, title) => {
      const parts = es.split(/\{[@#]?\}/), kinds = es.match(/\{[@#]?\}/g), text = parts.join(''), letters = text.replace(/[^\p{L}]/gu, '').length;
      const strict = title || letters < 9 && !text.includes('«') && !/^\p{Lu}[^:]*: \{\}$/u.test(es);
      const rule = {parts, kinds, title, en: en.replace(/\{[@#]\}/g, '{}'), strict, late: strict && !BIG.test(es), weight: text.length};
      const head = /^\p{L}+(?=[^\p{L}{])/u.exec(es)?.[0], tail = /[^\p{L}}](\p{L}+)[^\p{L}{}]*$/u.exec(es)?.[1];
      if (head) put(rules.first, head, rule); else if (tail) put(rules.last, tail, rule); else rules.any.push(rule);
    };
    for (const [es, en] of dic.reglas) add(es, en, false);
    for (const [es, en] of dic.titulares) add(es, en, true);
    return true;
  }
  const put = (map, key, value) => { const list = map.get(key); if (list) list.push(value); else map.set(key, [value]); };

  const MONTH = {ene: 'Jan', feb: 'Feb', mar: 'Mar', abr: 'Apr', may: 'May', jun: 'Jun', jul: 'Jul', ago: 'Aug', sep: 'Sep', set: 'Sep', oct: 'Oct', nov: 'Nov', dic: 'Dec'};
  const MONTHS = {enero: 'January', febrero: 'February', marzo: 'March', abril: 'April', mayo: 'May', junio: 'June', julio: 'July', agosto: 'August', septiembre: 'September', octubre: 'October', noviembre: 'November', diciembre: 'December'};
  const DAYS = {lunes: 'Monday', martes: 'Tuesday', 'miércoles': 'Wednesday', jueves: 'Thursday', viernes: 'Friday', 'sábado': 'Saturday', domingo: 'Sunday', lun: 'Mon', mar: 'Tue', 'mié': 'Wed', jue: 'Thu', vie: 'Fri', 'sáb': 'Sat', dom: 'Sun'};
  const DATE = /^(?:(lunes|martes|miércoles|jueves|viernes|sábado|domingo|lun|mar|mié|jue|vie|sáb|dom)\.?,? +)?(\d{1,2})(?: +de)? +(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)\.?(?:,? +(?:de +)?(\d{4}))?$/i;
  const NEAR = /^(lunes|martes|miércoles|jueves|viernes|sábado|domingo) (\d{1,2})$/i;
  function date(s) {
    const near = NEAR.exec(s);
    if (near) return DAYS[near[1].toLowerCase()] + ' the ' + ordinal(Number(near[2]));
    const brief = /^(dom|lun|mar|mié|jue|vie|sáb)\.? (\d{1,2})$/i.exec(s);   // «Dom 3»
    if (brief) return DAYS[brief[1].toLowerCase()] + ' ' + brief[2];
    const when = /^(\p{L}{4,10}) (?:de )?(\d{4})$/u.exec(s);   // «octubre de 2026»
    if (when && MONTHS[when[1].toLowerCase()]) return MONTHS[when[1].toLowerCase()] + ' ' + when[2];
    const m = DATE.exec(s);
    if (!m) return null;
    const month = MONTHS[m[3].toLowerCase()] || MONTH[m[3].toLowerCase().slice(0, 3)];
    const out = (m[1] ? DAYS[m[1].toLowerCase()] + ', ' : '') + month + ' ' + Number(m[2]) + (m[4] ? ', ' + m[4] : '');
    return s === s.toUpperCase() ? out.toUpperCase() : out;
  }
  const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const single = s => s.replace(/(^|[^\d.,:–-])1 (point|game|hit|miss|vote|repl|comment|member|like|month|week|day|hour|Pick|Take)(?:e?s|ies)\b/g, (all, pre, word) => pre + '1 ' + (word === 'repl' ? 'reply' : word));   // «1 points» → «1 point»
  const polish = s => s
    .replace(/(\d{1,2}(?::\d\d)?) ?([ap])\. ?m\.?/gi, (all, at, half) => at + ' ' + half.toUpperCase() + 'M')
    .replace(/(\d+)(?:\.[ºª]|[ºª])/g, (all, n) => ordinal(Number(n)))
    .replace(/^(\w+day) ([A-Z][a-z]+ \d{1,2})$/, '$1, $2').replace(/^(january|february|march|april|may|june|july|august|september|october|november|december)$/, m => m[0].toUpperCase() + m.slice(1))
    .replace(/(\d) %/g, '$1%').replace(/«/g, '“').replace(/»/g, '”').replace(/¿(?=[^?¿]*\?)/g, '');
  const HANDLE = /^@?[\p{L}\d_.]*[\d_][\p{L}\d_.]*$/u;   // un nombre de usuario
  const NUMBER = /^[+\-−#]?[\d.,:/–-]+ ?(?:%|pts?\.?|h|min|d)?$/, NAME = /^(?:los |las |el |la )?@?[\p{Lu}\d+\-−][\p{L}\d'’.,&/–+-]*(?: (?:de|del|la|las|los|y|&|vs\.?|[\p{Lu}\d+\-−][\p{L}\d'’.,&/–+-]*)){0,5}$/u;

  /* Lo que hay en cada hueco, o null. A mano y no con una expresión regular: con varios huecos y un
   * texto largo, una expresión puede tardar segundos en decir que no. */
  function match(parts, s) {
    const head = parts[0], tail = parts.at(-1), end = s.length - tail.length;
    if (end <= head.length || !s.startsWith(head) || !s.endsWith(tail)) return null;
    const slots = [];
    let at = head.length;
    for (let i = 1; i < parts.length - 1; i++) {
      const next = s.indexOf(parts[i], at + 1);
      if (next < 0 || next + parts[i].length >= end) return null;
      slots.push(s.slice(at, next)); at = next + parts[i].length;
    }
    slots.push(s.slice(at, end));
    return slots;
  }
  const named = x => NUMBER.test(x) || NAME.test(x) || HANDLE.test(x) || /^(?:@[\w.]+: )?[^.!?]{2,40} (?:@|vs\.?) [^!?]{2,40}$/.test(x), plain = x => named(x) || /^[\p{Lu}][^.!?¿¡]{0,38}$/u.test(x) && !/ (?:que|para|con|por|en|al|del|no|se|es|un|una) /.test(x);
  const COUNT = /^(?:[^\p{L}]*\d[^\p{L}]*|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|varios|varias|undefined)$/iu;   // lo que admite {#}
  /* La primera regla que encaje, de la que más dice a la que menos. */
  function rule(s, depth, late) {
    const list = [...rules.first.get(/^\p{L}+/u.exec(s)?.[0]) || [], ...rules.last.get(/(\p{L}+)[^\p{L}]*$/u.exec(s)?.[1]) || [], ...rules.any]
      .filter(r => r.late === late).map(r => [r, match(r.parts, s)])
      // Una regla que empieza con un hueco no se come lo que hay antes de un «·» o de dos puntos: eso se traduce por trozos.
      .filter(([r, m]) => m && (r.late || r.parts[0] || !BIG.test(m[0]) && !m[0].includes(': ') || BIG.test(r.parts.join(' ')) || r.parts.join('').includes(': '))).sort((a, b) => b[0].weight - a[0].weight);
    for (const [r, found] of list) {
      // «Le sacas 36.» → el punto se queda al final aunque cambie el orden.
      const stop = r.parts.at(-1) === '' && !r.en.endsWith('}') && /[.!]$/.exec(found.at(-1))?.[0] || '';
      const slots = found.map((whole, i) => {
        const raw = stop && i === found.length - 1 ? whole.slice(0, -1) : whole, text = raw.trim(), user = r.kinds[i] === '{@}' || r.parts[i].endsWith('@');
        // En un titular, un hueco traducido a medias no vale.
        const en = user ? text === 'Fútbol' ? 'Soccer' : null : r.title ? exact.get(text) ?? date(text) : look(text, depth + 1);
        return {raw, text, en, user, ok: user && !text.includes(',') && (HANDLE.test(text) || NAME.test(text) || /^[\p{L}\d_.]+$/u.test(text))};
      });
      if (slots.some((x, i) => x.user && !x.ok || r.kinds[i] === '{#}' && !COUNT.test(x.text)) || r.strict && slots.some(x => x.text && !x.ok && x.en === null && !NUMBER.test(x.text) && !NAME.test(x.text) && !HANDLE.test(x.text))) continue;
      const the = raw => r.title ? raw.replace(/^(\s*)(El|La|Los|Las) (?=\p{Lu})(?!Angeles|Vegas)/u, (all, gap, art) => gap + (art.length > 2 ? 'the ' : '')) : raw;   // «Los Chiefs ganan…»
      const say = x => x.en === null ? x.user ? x.raw : polish(the(x.raw)) : x.raw.replace(x.text, () => x.en);
      let i = 0;
      return r.en.replace(/\{(\d?)\}/g, (all, n) => say(slots[n ? n - 1 : i++] || {en: '', raw: '', text: ''})).replace(/^the /, 'The ') + stop;
    }
    return null;
  }
  const EDGE = /^([^\p{L}\d@¿¡«“{]*)(.*?)([\s›…:.!→←↓↑+·|*]*)$/su;
  const CUTS = [' · ', ' • ', ' | ', '\n', ' + '], SOFT = [' — ', ' – ', ' / ', ': ', ', ', ' y '];
  function cuts(list, s, depth) {
    for (const cut of list) {
      if (!s.includes(cut)) continue;
      const parts = s.split(cut), done = parts.map(p => look(p, depth + 1));
      if (done.some(x => x !== null) && (cut !== ', ' && cut !== ' y ' || done.every((x, i) => x !== null || (cut === ' y ' ? named : plain)(parts[i]))))
        return done.map((x, i) => x === null ? polish(parts[i]) : x).join(cut === ' y ' ? ' and ' : cut);
    }
    return null;
  }
  /* Varias frases seguidas: solo si se saben decir todas. */
  function sentences(s, depth) {
    const parts = s.split(/(?<=[.!?…]»?)(?<!\bvs\.)(?<!\bEj\.) (?=\S)/);
    if (parts.length < 2) return null;
    const done = parts.map(p => look(p, depth + 1));
    return done.some(x => x !== null) && done.every((x, i) => x !== null || named(parts[i].replace(/[.…]+$/, ''))) ? done.map((x, i) => x ?? polish(parts[i])).join(' ') : null;
  }
  const MONTH_NAMES = 'ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic';
  const RANGE = new RegExp('^(\\d{1,2})(?: (' + MONTH_NAMES + '))?\\.?[–-](\\d{1,2}) (' + MONTH_NAMES + ')\\.?$', 'i');   // «29 nov–2 dic»
  const PEOPLE = /^@[\w.]+(?:, @[\w.]+)*(?: y (?:@[\w.]+|\d+ más))$/;                                               // «@ana, @leo y 7 más»
  function shape(s) {
    if (/^\d{1,2}(?::\d\d)? ?[ap]\. ?m\.?$/i.test(s)) return polish(s);
    const m = RANGE.exec(s);
    if (m) { const to = MONTH[m[4].toLowerCase()], from = m[2] ? MONTH[m[2].toLowerCase()] : to; return from + ' ' + m[1] + '–' + (from === to ? '' : to + ' ') + m[3]; }
    return PEOPLE.test(s) ? s.replace(' y ', ' and ').replace(/ más$/, ' more') : null;
  }
  const low = s => s.charAt(0) === s.charAt(0).toLowerCase();
  const flip = s => (low(s) ? s.charAt(0).toUpperCase() : s.charAt(0).toLowerCase()) + s.slice(1);
  const like = (en, s) => low(s) ? /^\p{Lu}{2}/u.test(en) ? en : en.charAt(0).toLowerCase() + en.slice(1) : en.charAt(0).toUpperCase() + en.slice(1);

  /* Un texto en español → inglés, o null si no se sabe. De lo más seguro a lo más suelto: tal cual, fecha, frase
   * por frase, reglas largas, trozos separados por «·», reglas cortas, mayúsculas y, al final, trozos con comas. */
  const known = new Map();
  function look(s, depth = 0) {
    if (!s || depth > 6 || !/\p{L}/u.test(s)) return null;
    if (known.has(s)) return known.get(s);
    const en = find(s, depth);
    if (known.size > 8000) known.clear();
    if (en !== null || depth < 4) known.set(s, en);
    return en;
  }
  function find(s, depth) {
    if (depth && /^(?:en|de|y|a|o|al|del)$/i.test(s)) return null;   // una preposición suelta no es un trozo
    let en = exact.get(s) ?? date(s) ?? shape(s) ?? sentences(s, depth) ?? rule(s, depth, false) ?? cuts(CUTS, s, depth) ?? rule(s, depth, true);
    if (en !== null) return en;
    // «PUNTOS» y «puntos» son la misma palabra.
    if (s === s.toUpperCase() && s.length > 2) {
      const small = s.toLowerCase();
      en = exact.get(small.charAt(0).toUpperCase() + small.slice(1)) ?? exact.get(small);
      if (en !== undefined) return en.toUpperCase();
    }
    if (/^\p{L}/u.test(s)) {
      const other = flip(s);
      en = exact.get(other) ?? rule(other, depth, false) ?? rule(other, depth, true);
      if (en !== null) return like(en, s);
    }
    const m = EDGE.exec(s);
    if (m && m[1] && m[2]) { en = look(m[2] + m[3], depth + 1); if (en !== null) return m[1] + en; }
    if (m && m[3] && m[2]) { en = look(m[2], depth + 1); if (en !== null) return m[1] + en + m[3]; }
    return cuts(SOFT, s, depth);
  }
  const SPANISH = /[áéíóúñ¿¡]|(?:^|[^\p{L}])(?:el|la|los|las|de|del|que|en|un|una|por|para|con|y|se|es|no)(?=[^\p{L}]|$)/iu;
  function t(value) {
    if (typeof value !== 'string' || !value) return value;
    const known = memo.get(value);
    if (known !== undefined) return known;
    if (!exact && !load()) return value;
    const s = tidy(value);
    let en = s.length < 1200 ? look(s) : null;
    if (en === null && s) {
      const words = /\p{L}{3}/u.test(s), nice = SPANISH.test(s) ? s : polish(s);   // un texto entero en español se deja como está
      if (nice !== s) en = nice; else if (words && missing.size < 4000) missing.add(s);
    }
    const out = en === null ? value : (/^\s*/.exec(value)[0] + single(en) + /\s*$/.exec(value)[0]);
    if (memo.size > 6000) memo.clear();
    memo.set(value, out);
    return out;
  }

  /* ---- La página ---- */
  const SKIP = 'script,style,noscript,textarea,code,.cam-cl-word,[translate="no"],[contenteditable]:not([contenteditable="false"])';
  const ATTRS = ['aria-label', 'title', 'placeholder', 'alt', 'aria-valuetext', 'aria-roledescription', 'data-desk-label', 'data-short', 'data-compact', 'label', 'value'];
  const HEADS = {J: 'GP', A: 'W', F: 'L'};   // jugados, aciertos y fallos en las tablas
  const texts = new WeakMap(), attrs = new WeakMap(); // Lo que decía en español.
  const native = {
    text: Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'), value: Object.getOwnPropertyDescriptor(Node.prototype, 'nodeValue'),
    get: Element.prototype.getAttribute, set: Element.prototype.setAttribute
  };
  function text(node) {
    const now = native.value.get.call(node);
    if (!now || !/\p{L}|«|\d/u.test(now)) return;
    const before = texts.get(node);
    if (before && before.en === now) return;
    const parent = node.parentElement;
    if (!parent || parent.closest(SKIP) || parent.querySelector(':scope > wbr')) return;   // con <wbr>, un nombre de usuario partido
    const en = parent.tagName === 'ABBR' && HEADS[now] || (now.length > 1 ? t(now) : now);
    if (en === now) { if (before) texts.delete(node); return; }
    // Una opción sin value vale lo que dice: se le deja el español para que se guarde igual.
    if (parent.tagName === 'OPTION' && !parent.hasAttribute('value')) native.set.call(parent, 'value', tidy(now));
    texts.set(node, {es: now, en});
    native.value.set.call(node, en);
  }
  function attribute(el, name) {
    const now = native.get.call(el, name);
    if (!now || !/\p{L}/u.test(now)) return;
    if (name === 'value' && !(el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type))) return;
    if (name === 'label' && !/^(OPTGROUP|OPTION|TRACK)$/.test(el.tagName)) return;
    const saved = attrs.get(el);
    if (saved?.[name]?.en === now) return;
    if (el.closest('[translate="no"]')) return;
    const en = t(now);
    if (en === now) { if (saved) delete saved[name]; return; }
    if (saved) saved[name] = {es: now, en}; else attrs.set(el, {[name]: {es: now, en}});
    native.set.call(el, name, en);
  }
  const element = el => { for (const name of ATTRS) if (el.hasAttribute(name)) attribute(el, name); };
  function tree(node) {
    if (node.nodeType === 3) return text(node);
    if (node.nodeType !== 1 && node.nodeType !== 11) return;
    if (node.nodeType === 1) { if (node.matches('script,style')) return; element(node); }
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.nodeType === 3) text(n); else element(n);
  }
  // Los avisos de cambios llegan antes de que el navegador pinte: no se ve el español.
  new MutationObserver(records => {
    if (!exact && !load()) return;
    for (const r of records) {
      if (r.type === 'childList') for (const n of r.addedNodes) tree(n);
      else if (r.type === 'characterData') text(r.target);
      else attribute(r.target, r.attributeName);
    }
  }).observe(document, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS});

  // Para el resto del código, la página sigue diciendo lo que él escribió.
  Object.defineProperty(Node.prototype, 'textContent', {...native.text, get() {
    const now = native.text.get.call(this);
    if (!now) return now;
    if (this.nodeType === 3) { const s = texts.get(this); return s && s.en === now ? s.es : now; }
    if (this.nodeType !== 1 && this.nodeType !== 11) return now;
    const walk = document.createTreeWalker(this, NodeFilter.SHOW_TEXT);
    let out = '', changed = false;
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const v = native.value.get.call(n), s = texts.get(n);
      if (s && s.en === v) { out += s.es; changed = true; } else out += v;
    }
    return changed ? out : now;
  }});
  Element.prototype.getAttribute = function (name) {
    const now = native.get.call(this, name), s = now && attrs.get(this)?.[name];
    return s && s.en === now ? s.es : now;
  };

  /* ---- Imágenes para compartir, avisos del navegador y menú de compartir ---- */
  if (window.CanvasRenderingContext2D) for (const name of ['fillText', 'strokeText', 'measureText']) {
    const draw = CanvasRenderingContext2D.prototype[name];
    CanvasRenderingContext2D.prototype[name] = function (value, ...rest) { const s = String(value); return draw.call(this, s.length > 1 ? t(s) : s, ...rest); };
  }
  for (const name of ['alert', 'confirm', 'prompt']) {
    const ask = window[name].bind(window);
    window[name] = (message, ...rest) => ask(t(String(message ?? '')), ...rest);
  }
  /* Un enlace nuestro que sale de la web en inglés se abre en inglés: /en/ pone la vista previa en inglés
   * en WhatsApp o X y lleva a la misma página (en/index.html). */
  function link(value) {
    const add = url => {
      try {
        const u = new URL(url);
        if (u.origin !== location.origin && u.hostname !== 'camsports.github.io') return url;
        // Una nota tiene su propia tarjeta en inglés, al lado de la española (scripts/build-news-seo.mjs).
        if (/\/compartir\/noticias\/[0-9a-f-]{36}\/?$/.test(u.pathname)) u.pathname = u.pathname.replace(/\/?$/, '/en/');
        else if (/\/(index\.html)?$/.test(u.pathname)) u.pathname = u.pathname.replace(/(en\/)?(index\.html)?$/, 'en/');
        else u.searchParams.set('lang', 'en');
        return u.href;
      } catch { return url; }
    };
    return String(value ?? '').replace(/https?:\/\/[^\s]+/g, add);
  }
  const lines = value => String(value ?? '').split('\n').map(l => t(l)).join('\n');
  if (navigator.share) {
    const share = navigator.share.bind(navigator);
    navigator.share = data => share({...data, ...(data?.title ? {title: t(data.title)} : {}), ...(data?.text ? {text: link(lines(data.text))} : {}), ...(data?.url ? {url: link(data.url)} : {})});
  }
  if (navigator.clipboard?.writeText) {
    const write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = value => write(link(lines(value)));
  }

  /* ---- Fechas y números: donde el código pide español, sale a la manera de Estados Unidos ---- */
  const place = l => { const one = Array.isArray(l) ? l[0] : l; return typeof one === 'string' && /^es\b/i.test(one) ? 'en-US' : l; };
  const twelve = (l, o) => o && place(l) !== l && o.hour && o.hour12 === false ? {...o, hour12: true, hour: 'numeric'} : o;
  for (const name of ['DateTimeFormat', 'NumberFormat', 'RelativeTimeFormat', 'ListFormat', 'PluralRules']) {
    const Base = Intl[name]; if (!Base) continue;
    const Local = new Proxy(Base, {
      construct: (B, [l, o], target) => Reflect.construct(B, [place(l), twelve(l, o)], target === Local ? B : target),
      apply: (B, self, [l, o]) => new B(place(l), twelve(l, o))
    });
    try { Intl[name] = Local; } catch {}
  }
  for (const [proto, names] of [[Date.prototype, ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']], [Number.prototype, ['toLocaleString']]])
    for (const name of names) {
      const format = proto[name];
      proto[name] = function (l, o) { return format.call(this, place(l), twelve(l, o)); };
    }

  /* ---- El contenido: lo que escriben la redacción y la gente ---- */
  const API = 'https://zahuhmvmqvxaunqebqaa.supabase.co/rest/v1/';
  // Los campos que son texto de alguien. Las selecciones de un Pick (legs) no: el código las lee; se traducen al pintarlas.
  const FIELDS = new Set(['title', 'body', 'summary', 'explanation', 'analysis', 'prompt', 'article_title', 'context_title', 'take_title', 'take_body', 'last_reply', 'last_comment', 'reply', 'comment', 'pick_title', 'content']);
  // Huella corta de un texto (cyrb53). La misma en scripts/idioma-en.mjs y en la base.
  function print(s) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const notes = new Map(), asked = new Set();
  let table = true, seeded = false;
  function seed() { if (seeded || !window.camIdiomaEnNotas) return; seeded = true; for (const [k, v] of Object.entries(window.camIdiomaEnNotas)) notes.set(k, v); }
  function each(node, visit) {
    if (Array.isArray(node)) { for (const x of node) if (x && typeof x === 'object') each(x, visit); return; }
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (typeof v === 'string') { if (FIELDS.has(k) && /\p{L}{3}/u.test(v)) visit(node, k, v); }
      else if (v && typeof v === 'object' && k !== 'legs') each(v, visit);
    }
  }
  async function ask(prints) {
    const list = prints.filter(p => !asked.has(p)).slice(0, 600);
    if (!table || !list.length) return;
    for (const p of list) asked.add(p);
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 3500);
    try {
      const key = window.camRed?.clave;
      const answer = await window.fetch(API + 'rpc/cam_textos_en', {method: 'POST', signal: stop.signal, body: JSON.stringify({p_huellas: list}),
        headers: {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'}});
      if (answer.status === 404) { table = false; return; }
      if (!answer.ok) throw 0;
      for (const [k, v] of Object.entries(await answer.json() || {})) notes.set(k, v);
    } catch { for (const p of list) asked.delete(p); }
    finally { clearTimeout(timer); }
  }
  async function data(answer, url, method) {
    if (method === 'HEAD' || !String(url).startsWith(API) || adminView()) return answer;
    const response = await answer;
    if (!response.ok || !/json/.test(response.headers.get('content-type') || '')) return response;
    let raw, json;
    try { raw = await response.clone().text(); if (raw.length < 12) return response; json = JSON.parse(raw); } catch { return response; }
    if (!json || typeof json !== 'object') return response;
    seed();
    const found = [];
    each(json, (node, key, value) => found.push([node, key, print(value.trim())]));
    if (!found.length) return response;
    await ask([...new Set(found.map(f => f[2]).filter(p => !notes.has(p)))]);
    let changed = false;
    for (const [node, key, p] of found) { const en = notes.get(p); if (en) { node[key + '_es'] = node[key]; node[key] = en; changed = true; } }
    return changed ? new Response(JSON.stringify(json), {status: response.status, statusText: response.statusText, headers: response.headers}) : response;
  }

  window.camIdioma = Object.freeze({actual: 'en', t, texto: value => link(lines(value)), cambiar: change, datos: data, enlace: link, voz: 'en-US', huella: print, get faltan() { return [...missing]; }});
})();
