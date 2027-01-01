/* CAM SPORTS · Por qué está aquí: vista previa de cada equipo en los Power Rankings
 * de NFL y Champions. El texto sale de la última publicación «Power Rankings» de cada
 * deporte (artículos públicos): el párrafo con el nombre del equipo abre su apartado y
 * los párrafos siguientes son la explicación. Nunca se inventa texto: si la publicación
 * no menciona al equipo, la tarjeta lo dice.
 * Escritorio: al pasar el ratón, al lado de la lista. Teléfono: al tocar, una hoja desde abajo.
 * Teclado: Enter abre y Esc cierra.
 * 1 ene 2027 (pedido de Eduard: que los textos se lean mejor): la primera frase abre y el análisis
 * sigue donde ella acaba. Ya no se repite, ni salen marcadores sueltos sin decir de qué partido son.
 */
(() => {
  'use strict';
  const SCOPES = {
    nfl: {section: '#nflRankings', lists: ['#rankingTrack', '#nflRankOneList', '#rankingList'], staticList: '#rankingList', label: 'NFL'},
    ucl: {section: '#championsRankings', lists: ['#championsTrack', '#championsRankOneList', '#championsList'], staticList: '#championsList', label: 'Champions'}
  };
  // Otros nombres con los que las publicaciones pueden referirse a un equipo.
  const ALIASES = {
    'paris saint germain': ['psg', 'paris', 'paris sg'],
    'bayern munchen': ['bayern', 'bayern munich', 'bayern de munich'],
    'inter': ['inter de milan', 'inter milan', 'internazionale'],
    'leipzig': ['rb leipzig'],
    'bodo glimt': ['bodo', 'bodoe glimt'],
    'sporting cp': ['sporting', 'sporting lisboa', 'sporting de lisboa'],
    'atletico de madrid': ['atletico', 'atletico madrid', 'atleti'],
    'club brugge': ['brujas', 'club brujas', 'brugge'],
    'slavia praha': ['slavia praga', 'slavia'],
    'shakhtar donetsk': ['shakhtar'],
    'manchester city': ['city', 'man city'],
    'manchester united': ['united', 'man united', 'man utd'],
    'san francisco 49ers': ['niners', 'sf'],
    'new england patriots': ['pats'],
    'kansas city chiefs': ['kc'],
    'tampa bay buccaneers': ['bucs']
  };
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ø/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim();
  const words = s => norm(s).split(' ').filter(Boolean);

  function teamKeys(teams) {
    // Nombre completo, alias, y ciudad o apodo solo si no se repiten entre los diez.
    const keys = new Map(), count = new Map();
    const partial = teams.map(t => {
      const w = words(t.name), out = [];
      if (w.length >= 2) { out.push(w.slice(0, -1).join(' '), w.at(-1)); }
      if (w.length >= 3) out.push(w.slice(0, 2).join(' '), w.slice(-2).join(' '));
      return [...new Set(out)];
    });
    partial.flat().forEach(k => count.set(k, (count.get(k) || 0) + 1));
    teams.forEach((t, i) => {
      const own = [norm(t.name), norm(t.id), ...(ALIASES[norm(t.name)] || [])];
      partial[i].forEach(k => { if (count.get(k) === 1 && k.length >= 3) own.push(k); });
      own.filter(Boolean).forEach(k => { if (!keys.has(k)) keys.set(k, t.id); });
    });
    return keys;
  }
  // Un encabezado de equipo: línea corta, sin punto final. Admite «1. Chiefs» o «Chiefs (5-1)».
  const headingText = t => t.replace(/^\s*(?:#|n\.?º)?\s*\d{1,2}\s*[.)\-–—:]?\s*/i, '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  const looksHeading = t => t.length <= 60 && words(t).length <= 7 && !/[.!?;:,]$/.test(t.trim());

  // 18 nov 2026: las publicaciones hechas con las 10 cajas de «NFL · Power Rankings» marcan
  // cada equipo con data-cam-rank-team: se conectan por su id, sin adivinar nombres.
  function parseMarked(root) {
    const marks = [...root.querySelectorAll('[data-cam-rank-team]')];
    if (!marks.length) return null;
    const notes = new Map();
    for (const mark of marks) {
      const id = mark.getAttribute('data-cam-rank-team'), list = [];
      for (let n = mark.nextElementSibling; n && !n.hasAttribute('data-cam-rank-team') && !/^H[1-5]$/.test(n.tagName); n = n.nextElementSibling) {
        const text = n.textContent.replace(/\s+/g, ' ').trim();
        if (text) list.push(text);
      }
      if (id && list.length && !notes.has(id)) notes.set(id, list);
    }
    return notes;
  }
  // Texto suelto fuera de un párrafo (p. ej. «<b>San Francisco 49ers</b>» directamente en el
  // cuerpo, como la Semana 10): se agrupa en un párrafo para que el nombre abra su apartado.
  const INLINE = /^(?:#text|A|ABBR|B|BR|CITE|CODE|EM|I|MARK|Q|S|SMALL|SPAN|STRONG|SUB|SUP|TIME|U)$/;
  function wrapLoose(root) {
    let run = [];
    const flush = () => {
      if (run.some(n => n.textContent.trim())) { const p = document.createElement('p'); run[0].before(p); p.append(...run); }
      run = [];
    };
    for (const n of [...root.childNodes]) {
      if (n.nodeType === 8) continue;
      if (INLINE.test(n.nodeName)) {
        // Un <br> suelto separa líneas: corta el grupo (como un cambio de párrafo).
        if (n.nodeName === 'BR') { flush(); continue; }
        run.push(n);
      } else flush();
    }
    flush();
  }

  function parse(html, teams) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    const marked = parseMarked(tpl.content);
    if (marked) return marked;
    wrapLoose(tpl.content);
    const blocks = [...tpl.content.querySelectorAll('h1,h2,h3,h4,h5,p,li,blockquote')]
      .filter(el => !el.querySelector('p,li,h1,h2,h3,h4,h5'))
      .flatMap(el => {
        // El editor también guarda «equipo<br>análisis» dentro de un párrafo.
        // Conservar ese límite antes de normalizar espacios evita perder el título.
        const copy = el.cloneNode(true);
        copy.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
        return copy.textContent.split(/\n+/).map(line => line.replace(/\s+/g, ' ').trim());
      }).filter(Boolean);
    const keys = teamKeys(teams), notes = new Map();
    let current = null;
    for (const text of blocks) {
      if (looksHeading(text)) {
        const id = keys.get(norm(headingText(text)));
        if (id !== undefined) { current = id; if (!notes.has(id)) notes.set(id, []); continue; }
        if (words(text).length <= 6) { current = null; continue; }
      }
      if (current !== null) notes.get(current).push(text);
    }
    for (const [id, list] of notes) if (!list.length) notes.delete(id);
    return notes;
  }

  function articleFor(scope) {
    const list = typeof articles === 'undefined' || !Array.isArray(articles) ? [] : articles;
    const isRanking = a => /power\s*-?\s*rank/i.test((a.title || '') + ' ' + (a.summary || '')) || /data-cam-rank-team=/.test(a.body || '');
    const sport = a => norm(a.category);
    const match = scope === 'nfl'
      ? a => sport(a) === 'nfl'
      : a => sport(a) === 'futbol';
    return list.filter(a => a && a.remote !== false && a.body && isRanking(a) && match(a))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0] || null;
  }

  const cache = new Map();
  function notesFor(scope) {
    const items = [...document.querySelectorAll(`[data-rank-sport="${scope}"]`)];
    const teams = [...new Map(items.map(li => [li.dataset.teamId, {id: li.dataset.teamId, name: li.dataset.teamName}])).values()];
    const article = articleFor(scope);
    if (!article || !teams.length) return {article: null, notes: new Map()};
    const key = scope + '|' + article.id + '|' + article.body.length + '|' + teams.map(t => t.id).join(',');
    if (!cache.has(key)) cache.set(key, parse(article.body, teams));
    return {article, notes: cache.get(key)};
  }

  // Lectores de pantalla: la explicación también queda dentro de la lista accesible.
  function decorate() {
    for (const [scope, cfg] of Object.entries(SCOPES)) {
      const {notes} = notesFor(scope);
      document.querySelectorAll(cfg.staticList + ' > li[data-rank-sport]').forEach(li => {
        li.querySelector('.ae-rank-note-sr')?.remove();
        const text = notes.get(li.dataset.teamId);
        if (text) { const p = document.createElement('p'); p.className = 'ae-rank-note-sr'; p.textContent = text.join(' '); li.append(p); }
      });
      // El número uno destacado es enfocable para abrir su explicación con el teclado.
      document.querySelectorAll(cfg.lists[1] + ' > li[data-rank-sport]').forEach(li => {
        li.tabIndex = 0; li.setAttribute('aria-haspopup', 'dialog');
        li.setAttribute('aria-label', 'N.º ' + li.dataset.rank + ', ' + li.dataset.teamName + '. Ver por qué está en esta posición');
      });
    }
  }

  let card = null, veil = null, anchor = null, pinned = false, hideTimer = 0, showTimer = 0;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  // Todo sale tal cual de la publicación y en su orden: aquí solo se reparte en párrafos.
  // «vs.», «St. Louis» o «D.J. Moore» no acaban una frase.
  const ABBR = /(?:\b(?:vs|Vs|Sra?|Dra?|Jr|St|Ej|ej|aprox)|(?:^|[\s.(«"“])[A-ZÁÉÍÓÚÑ]|\bNo)\.$/;
  const noteSentences = value => {
    const source = String(value || '').trim(), result = [];
    const boundary = /[.!?…][”"»’')]*\s+(?=[«"“(¿¡]*[A-ZÁÉÍÓÚÜÑ0-9])/g;
    let from = 0, match;
    while ((match = boundary.exec(source))) {
      const end = match.index + match[0].length, fragment = source.slice(from, end).trim();
      if (ABBR.test(fragment)) continue;
      result.push(fragment); from = end;
    }
    if (source.slice(from).trim()) result.push(source.slice(from).trim());
    return result;
  };
  // Párrafos de unas seis líneas en el teléfono; una frase suelta muy corta no se queda sola al final.
  const analysisChunks = sentences => {
    const chunks = [];
    sentences.forEach((sentence, i) => {
      const last = chunks.at(-1);
      if (last && (last.length + sentence.length < 240 || (i === sentences.length - 1 && sentence.length < 60))) chunks[chunks.length - 1] = last + ' ' + sentence;
      else chunks.push(sentence);
    });
    return chunks;
  };
  // Un marcador no se parte entre dos líneas («1-» / «2»).
  const prose = (target, text) => {
    text.split(/(\d+[-–]\d+)/).forEach((part, i) => { if (part) target.append(i % 2 ? el('span', 'ae-rank-note-score', part) : part); });
    return target;
  };
  const LEAD_MAX = 140;   // una primera frase más larga no es un titular: se lee como el resto
  function editorialBody(blocks) {
    const body = el('div', 'ae-rank-note-body');
    blocks.filter(Boolean).forEach((block, i) => {
      const sentences = noteSentences(block);
      if (i === 0 && sentences[0]?.length <= LEAD_MAX) body.append(prose(el('p', 'ae-rank-note-lead'), sentences.shift()));
      analysisChunks(sentences).forEach((chunk, j) => {
        const p = el('p', 'ae-rank-note-paragraph');
        // «Lo mejor: …»: etiqueta solo si el autor abre así su párrafo.
        const label = i > 0 && j === 0 && /^([^:.]{3,36}:)(\s[\s\S]+)$/.exec(chunk);
        if (label && label[1].split(/\s+/).length <= 4) p.append(el('strong', 'ae-rank-note-inline-label', label[1]));
        prose(p, label ? label[2] : chunk);
        body.append(p);
      });
    });
    return body;
  }

  function build(li) {
    const scope = li.dataset.rankSport, cfg = SCOPES[scope];
    const {article, notes} = notesFor(scope);
    const text = notes.get(li.dataset.teamId);
    const box = el('div', 'ae-rank-note');
    box.id = 'aeRankNote'; box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Por qué ' + li.dataset.teamName + ' está en el puesto ' + li.dataset.rank);
    // Arriba, la misma fila que se ha tocado: puesto, escudo, equipo y movimiento.
    const head = el('div', 'ae-rank-note-head');
    const logo = el('span', 'ae-rank-note-logo');
    const crest = li.querySelector('.ae-team-emblem img');
    const src = crest?.getAttribute('src');
    logo.append(el('span', 'ae-rank-note-initials', li.querySelector('.ae-logo-initials')?.textContent || ''));
    if (src) { const img = el('img'); if (crest.dataset.crestDay) img.dataset.crestDay = crest.dataset.crestDay;
      img.src = src; img.alt = ''; img.width = 44; img.height = 44; img.decoding = 'async';
      img.onload = () => logo.classList.add('is-loaded'); img.onerror = () => img.remove(); logo.append(img); }
    const titles = el('div', 'ae-rank-note-titles');
    titles.append(el('strong', 'ae-rank-note-name', li.dataset.teamName));
    const meta = el('span', 'ae-rank-note-meta');
    meta.append(el('span', null, cfg.label + (li.dataset.edition ? ' · ' + li.dataset.edition : '')));
    const trend = li.querySelector('.ae-rank-trend');
    if (trend && trend.textContent.trim() && trend.textContent.trim() !== '–') {
      const t = el('span', trend.className + ' ae-rank-note-trend', trend.textContent.trim()); t.setAttribute('aria-label', trend.getAttribute('aria-label') || ''); meta.append(t);
    }
    titles.append(meta);
    const close = el('button', 'ae-rank-note-close', '×');
    close.type = 'button'; close.setAttribute('aria-label', 'Cerrar');
    close.addEventListener('click', () => { const a = anchor; hide(true); a?.focus?.({preventScroll: true}); });
    head.append(el('span', 'ae-rank-note-pos', li.dataset.rank), logo, titles, close);
    const body = text ? editorialBody(text) : el('div', 'ae-rank-note-body');
    body.addEventListener('scroll', fade, {passive: true});
    if (!text) body.append(el('p', 'ae-rank-note-empty', article
      ? 'La última publicación de Power Rankings aún no explica esta posición.'
      : 'El análisis de esta posición llegará con la próxima publicación de Power Rankings.'));
    box.append(head, body);
    if (article && text && typeof openArticleModal === 'function') {
      const read = el('button', 'ae-rank-note-read', 'Leer la publicación completa');
      read.type = 'button';
      read.addEventListener('click', () => { const id = article.id; hide(true); openArticleModal(id); });
      box.append(read);
    }
    box.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    box.addEventListener('pointerleave', e => { if (!pinned && e.pointerType === 'mouse') scheduleHide(); });
    return box;
  }

  // Si el texto no cabe entero, se desvanece abajo en vez de cortarse a media línea.
  function fade() {
    const body = card?.querySelector('.ae-rank-note-body');
    if (!body) return;
    const left = body.scrollHeight - body.clientHeight;
    body.classList.toggle('has-more', left - body.scrollTop > 4);
    if (left > 4) body.tabIndex = 0; else body.removeAttribute('tabindex');
  }
  const SHEET = window.matchMedia('(max-width:760px), (orientation:landscape) and (max-height:500px) and (hover:none) and (pointer:coarse)');
  function place() {
    if (!card || !anchor) return;
    const sheet = SHEET.matches;
    card.classList.toggle('is-sheet', sheet); veil.hidden = !sheet;
    if (sheet) { card.style.cssText = ''; card.setAttribute('aria-modal', 'true'); fade(); return; }
    card.removeAttribute('aria-modal');
    const vw = document.documentElement.clientWidth, vh = window.innerHeight, gap = 12, m = 12;
    const width = Math.min(440, vw - m * 2);
    card.style.width = width + 'px';
    const r = anchor.getBoundingClientRect(), box = (anchor.closest('.cam-ag-ticket') || anchor).getBoundingClientRect(), h = card.offsetHeight;
    // Al lado de la lista, a la altura del equipo, para no tapar a los demás. Si no cabe, debajo o encima.
    const beside = box.left - gap - width >= m ? box.left - gap - width : box.right + gap + width <= vw - m ? box.right + gap : null;
    const below = r.bottom + gap + h <= vh - m || r.top - gap - h < m;
    const left = beside ?? Math.max(m, Math.min(vw - width - m, r.left + r.width / 2 - width / 2));
    const top = beside !== null ? r.top - 8 : below ? r.bottom + gap : r.top - gap - h;
    card.style.left = left + 'px';
    card.style.top = Math.max(m, Math.min(top, vh - h - m)) + 'px';
    fade();
  }
  function holdTrack(on) {
    document.querySelectorAll('#rankingTrack, #championsTrack').forEach(t => t.classList.toggle('ae-note-hold', on));
  }
  function show(li, pin) {
    clearTimeout(hideTimer); clearTimeout(showTimer);
    if (anchor === li && card) { pinned = pinned || pin; return; }
    hide(true);
    anchor = li; pinned = pin;
    card = build(li); card.tabIndex = -1;
    veil = el('div', 'ae-rank-note-veil'); veil.hidden = true;   // tocar fuera cierra, como en las demás hojas
    document.body.append(veil, card);
    li.classList.add('ae-rank-note-anchor'); li.setAttribute('aria-expanded', 'true');
    holdTrack(true); place();
    if (pin) card.focus({preventScroll: true});
    requestAnimationFrame(() => { card?.classList.add('is-open'); veil?.classList.add('is-open'); });
  }
  function hide(now) {
    clearTimeout(showTimer); clearTimeout(hideTimer);
    if (!card) return;
    anchor?.classList.remove('ae-rank-note-anchor'); anchor?.setAttribute('aria-expanded', 'false');
    card.remove(); veil?.remove(); card = veil = anchor = null; pinned = false; holdTrack(false);
  }
  const scheduleHide = () => { clearTimeout(hideTimer); hideTimer = setTimeout(() => hide(true), 220); };
  const teamFrom = target => {
    const li = target?.closest?.('li[data-rank-sport]');
    if (!li) return null;
    const cfg = SCOPES[li.dataset.rankSport];
    if (li.closest('#camHoyRankList')) return li;
    return cfg && li.closest(cfg.section) && cfg.lists.some(sel => li.closest(sel)) ? li : null;
  };

  // Hand an animated strip to native touch scrolling at its current position.
  // Let touch scrolling settle, then resume autoplay at the same visible position.
  const resumeTimers = new WeakMap();
  const trackDurations = new WeakMap();
  const touching = new Set();
  function resumeLater(viewport) {
    clearTimeout(resumeTimers.get(viewport));
    resumeTimers.set(viewport, setTimeout(() => {
      if (touching.has(viewport)) return;
      const track = viewport.querySelector('.rcm-track');
      if (!track?.classList.contains('ae-ranking-manual')) return;
      const width = track.querySelector('.rcm-track-group')?.getBoundingClientRect().width || 0;
      const duration = trackDurations.get(track) || 40;
      const offset = width ? ((viewport.scrollLeft % width) + width) % width : 0;
      track.style.setProperty('animation-delay', -(offset / (width || 1)) * duration + 's');
      track.classList.remove('ae-ranking-manual');
      viewport.scrollLeft = 0;
    }, 6000));
  }
  document.addEventListener('pointerup', () => {
    for (const viewport of touching) resumeLater(viewport);
    touching.clear();
  }, {passive:true});
  document.addEventListener('pointercancel', () => {
    for (const viewport of touching) resumeLater(viewport);
    touching.clear();
  }, {passive:true});
  // Scroll includes momentum after the finger is released.
  document.addEventListener('scroll', e => {
    if (e.target?.matches?.('#rankingViewport, #championsViewport')) resumeLater(e.target);
  }, {passive:true, capture:true});
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const viewport = e.target?.closest?.('#rankingViewport, #championsViewport');
    if (!viewport || !window.matchMedia('(max-width:760px), (orientation:landscape) and (max-height:500px) and (hover:none) and (pointer:coarse)').matches) return;
    touching.add(viewport);
    clearTimeout(resumeTimers.get(viewport));
    const track = viewport.querySelector('.rcm-track');
    if (!track || track.classList.contains('ae-ranking-manual')) return;
    const group = track.querySelector('.rcm-track-group');
    const width = group?.getBoundingClientRect().width || 0;
    const trackStyle = getComputedStyle(track);
    // 22 dic 2026: la cinta ya no se mueve sola; el dedo la desliza y se queda donde la dejas.
    if (trackStyle.animationName === 'none') return;
    trackDurations.set(track, parseFloat(trackStyle.animationDuration) || 40);
    const transform = trackStyle.transform;
    const offset = transform === 'none' ? 0 : -new DOMMatrixReadOnly(transform).m41;
    const position = viewport.scrollLeft + (width ? ((offset % width) + width) % width : 0);
    track.classList.add('ae-ranking-manual');
    viewport.scrollLeft = position;
  }, {passive:true});

  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || SHEET.matches) return;
    const li = teamFrom(e.target);
    if (!li) return;
    clearTimeout(hideTimer);
    if (pinned && anchor !== li) return;
    clearTimeout(showTimer); showTimer = setTimeout(() => show(li, false), anchor ? 0 : 140);
  });
  document.addEventListener('pointerout', e => {
    if (e.pointerType !== 'mouse' || pinned) return;
    const li = teamFrom(e.target);
    if (!li || li.contains(e.relatedTarget)) return;
    clearTimeout(showTimer);
    if (!card?.contains(e.relatedTarget)) scheduleHide();
  });
  // Tocar (o hacer clic) fija la tarjeta; tocar fuera la cierra.
  document.addEventListener('click', e => {
    if (card?.contains(e.target)) return;
    const li = teamFrom(e.target);
    if (li) { if (anchor === li && pinned) hide(true); else show(li, true); return; }
    if (card) hide(true);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && card) { const a = anchor; hide(true); a?.focus?.(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target?.matches?.('li[data-rank-sport][tabindex]')) { e.preventDefault(); show(e.target, true); }
  });
  window.addEventListener('resize', () => place());
  window.addEventListener('scroll', () => { if (card && !pinned) hide(true); else place(); }, {passive: true});

  // Al llegar noticias nuevas la lista se vuelve a pintar: la ficha abierta sigue en su equipo y en su línea.
  const sameTeam = a => a.isConnected ? a : [...document.querySelectorAll('#camHoyRankList > li[data-rank-sport]')].find(li => li.dataset.rankSport === a.dataset.rankSport && li.dataset.teamId === a.dataset.teamId);
  function refresh() {
    cache.clear(); decorate();
    if (!anchor || !card) return;
    const li = sameTeam(anchor), p = pinned, at = card.querySelector('.ae-rank-note-body')?.scrollTop || 0;
    hide(true);
    if (li) { show(li, p); const body = card?.querySelector('.ae-rank-note-body'); if (body) { body.scrollTop = at; fade(); } }
  }
  window.aeRankingNotes = {refresh, decorate, parse, notesFor};
  document.addEventListener('DOMContentLoaded', decorate);
})();
