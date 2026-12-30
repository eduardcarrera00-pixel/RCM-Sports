/* CAM SPORTS · Los Takes que ya se dijeron y «La Hemeroteca» (21 dic 2026, pedido de Eduard).
   23 dic 2026 (pedido de Eduard, lienzo «Sección Takes»): el mismo boleto que el resto de la web, y la
   Hemeroteca pasa de un templo a un estante («que esta no tenga ticket»).

   · Laureles (nadie lo firmó y pasó) y Columnas caídas (todos lo firmaron y no pasó): dos filas de
     tarjetas que se deslizan, como el 21 dic (pedido de Eduard, 23 dic): escudos y marcador con el sello
     en la esquina, el Take y los votos en puntos (uno por persona; llenos = le creyeron). Admin, en «⋯».
   · El estante: cada Take con fecha o de temporada es un libro, con su protagonista en el lomo. De pie
     y dorado, se cumplió; tumbado y rojo, no; azul (NFL) o crema (Fútbol), en juego. El alto sale de los
     votos y del largo del nombre. Al tocarlo, el Take se lee debajo; las etiquetas filtran.
   · Se está debatiendo: un debate a la vez, con lo último que se dijo.
   · La Hemeroteca: el estante arriba, buscador, deporte, tipo de Take, la lista por páginas y el Salón
     (laurel del mes y Takes históricos).
   · Dentro de un Take (ventana de conversación): marcador sellado arriba y, en cada comentario,
     con quién iba quien lo escribe (ae_take_comment_sides).

   Los escudos salen de los mismos catálogos que la quiniela: NFL_TEAMS (nfl-teams.js) y
   cam_football_teams. Si un escudo no carga, queda la abreviatura del equipo. */
(() => {
  'use strict';
  if (window.camTakesVitrina) return;

  // Laurel y columna rota: van de fondo en el marcador sellado, dentro de un Take.
  const ART_WREATH = '<path d="M60 108C30 104 8 78 16 26" fill="none" stroke="currentColor" stroke-width="2"></path><ellipse cx="52.8" cy="100.9" rx="7.5" ry="2.9" transform="rotate(-125 52.8 100.9)"></ellipse><ellipse cx="49.7" cy="111.4" rx="7.5" ry="2.9" transform="rotate(-201 49.7 111.4)"></ellipse><ellipse cx="45.6" cy="98.0" rx="7.5" ry="2.9" transform="rotate(-115 45.6 98.0)"></ellipse><ellipse cx="40.7" cy="107.8" rx="7.5" ry="2.9" transform="rotate(-191 40.7 107.8)"></ellipse><ellipse cx="39.1" cy="94.0" rx="7.5" ry="2.9" transform="rotate(-105 39.1 94.0)"></ellipse><ellipse cx="32.4" cy="102.7" rx="7.5" ry="2.9" transform="rotate(-181 32.4 102.7)"></ellipse><ellipse cx="33.3" cy="88.7" rx="7.5" ry="2.9" transform="rotate(-94 33.3 88.7)"></ellipse><ellipse cx="25.2" cy="96.1" rx="7.5" ry="2.9" transform="rotate(-170 25.2 96.1)"></ellipse><ellipse cx="28.4" cy="82.1" rx="7.5" ry="2.9" transform="rotate(-83 28.4 82.1)"></ellipse><ellipse cx="19.1" cy="87.9" rx="7.5" ry="2.9" transform="rotate(-159 19.1 87.9)"></ellipse><ellipse cx="24.5" cy="74.2" rx="7.5" ry="2.9" transform="rotate(-73 24.5 74.2)"></ellipse><ellipse cx="14.3" cy="78.2" rx="7.5" ry="2.9" transform="rotate(-149 14.3 78.2)"></ellipse><ellipse cx="21.7" cy="64.7" rx="7.5" ry="2.9" transform="rotate(-64 21.7 64.7)"></ellipse><ellipse cx="10.9" cy="67.1" rx="7.5" ry="2.9" transform="rotate(-140 10.9 67.1)"></ellipse><ellipse cx="20.1" cy="53.7" rx="7.5" ry="2.9" transform="rotate(-56 20.1 53.7)"></ellipse><ellipse cx="9.1" cy="54.5" rx="7.5" ry="2.9" transform="rotate(-132 9.1 54.5)"></ellipse><ellipse cx="20.0" cy="41.1" rx="7.5" ry="2.9" transform="rotate(-49 20.0 41.1)"></ellipse><ellipse cx="9.0" cy="40.6" rx="7.5" ry="2.9" transform="rotate(-125 9.0 40.6)"></ellipse><ellipse cx="16.0" cy="21.0" rx="2.8" ry="7" transform="rotate(18 16.0 21.0)"></ellipse><path d="M60 108C90 104 112 78 104 26" fill="none" stroke="currentColor" stroke-width="2"></path><ellipse cx="70.3" cy="111.4" rx="7.5" ry="2.9" transform="rotate(21 70.3 111.4)"></ellipse><ellipse cx="67.2" cy="100.9" rx="7.5" ry="2.9" transform="rotate(-55 67.2 100.9)"></ellipse><ellipse cx="79.3" cy="107.8" rx="7.5" ry="2.9" transform="rotate(11 79.3 107.8)"></ellipse><ellipse cx="74.4" cy="98.0" rx="7.5" ry="2.9" transform="rotate(-65 74.4 98.0)"></ellipse><ellipse cx="87.6" cy="102.7" rx="7.5" ry="2.9" transform="rotate(1 87.6 102.7)"></ellipse><ellipse cx="80.9" cy="94.0" rx="7.5" ry="2.9" transform="rotate(-75 80.9 94.0)"></ellipse><ellipse cx="94.8" cy="96.1" rx="7.5" ry="2.9" transform="rotate(-10 94.8 96.1)"></ellipse><ellipse cx="86.7" cy="88.7" rx="7.5" ry="2.9" transform="rotate(-86 86.7 88.7)"></ellipse><ellipse cx="100.9" cy="87.9" rx="7.5" ry="2.9" transform="rotate(-21 100.9 87.9)"></ellipse><ellipse cx="91.6" cy="82.1" rx="7.5" ry="2.9" transform="rotate(-97 91.6 82.1)"></ellipse><ellipse cx="105.7" cy="78.2" rx="7.5" ry="2.9" transform="rotate(-31 105.7 78.2)"></ellipse><ellipse cx="95.5" cy="74.2" rx="7.5" ry="2.9" transform="rotate(-107 95.5 74.2)"></ellipse><ellipse cx="109.1" cy="67.1" rx="7.5" ry="2.9" transform="rotate(-40 109.1 67.1)"></ellipse><ellipse cx="98.3" cy="64.7" rx="7.5" ry="2.9" transform="rotate(-116 98.3 64.7)"></ellipse><ellipse cx="110.9" cy="54.5" rx="7.5" ry="2.9" transform="rotate(-48 110.9 54.5)"></ellipse><ellipse cx="99.9" cy="53.7" rx="7.5" ry="2.9" transform="rotate(-124 99.9 53.7)"></ellipse><ellipse cx="111.0" cy="40.6" rx="7.5" ry="2.9" transform="rotate(-55 111.0 40.6)"></ellipse><ellipse cx="100.0" cy="41.1" rx="7.5" ry="2.9" transform="rotate(-131 100.0 41.1)"></ellipse><ellipse cx="104.0" cy="21.0" rx="2.8" ry="7" transform="rotate(-18 104.0 21.0)"></ellipse>';
  const ART_COLUMN = '<path d="M34 14h52v8H34zM40 22h40v6H40z"></path><path d="M44 28v24l7 5 6-5 6 6 7-4 6 3V28"></path><path d="M52 32v18M60 32v16M68 32v18"></path><path d="M43 70l7-3 6 5 7-6 6 4 7-3v37H43z" transform="rotate(4 60 88)"></path><path d="M52 76v26M60 74v28M68 76v26" transform="rotate(4 60 88)"></path><path d="M30 106h60v7H30z"></path><path d="M92 96l11-3 3 10-11 3z"></path>';

  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const isAdmin = () => { try { return typeof currentAdmin !== 'undefined' && Boolean(currentAdmin); } catch { return false; } };
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  };
  // Dibujos fijos del propio código (sin datos de usuarios): se pintan con innerHTML.
  function art(markup, viewBox, cls, opts = {}) {
    const box = make('span', cls);
    box.setAttribute('aria-hidden', 'true');
    const stroke = opts.fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="' + (opts.sw || 1.7) + '" stroke-linecap="round" stroke-linejoin="round"';
    box.innerHTML = '<svg viewBox="' + viewBox + '" ' + stroke + ' focusable="false">' + markup + '</svg>';
    return box;
  }
  const I = {
    comment: '<path d="M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 21l1.4-4.4A8.5 8.5 0 1 1 20.5 12z"/>',
    debate: '<path d="M15 9.5a6 6 0 0 1-8.7 5.4L3 16l1-3.2A6 6 0 1 1 15 9.5z"/><path d="M17.5 8.6A5.5 5.5 0 0 1 20 17.4l.9 2.9-3-1A5.5 5.5 0 0 1 10 18.3"/>',
    laurel: '<path d="M7 20c-3-3-4-8-2-12M17 20c3-3 4-8 2-12M5.5 14c1.5 0 2.5 1 3 2M4.6 10c1.5 0 2.6.8 3 2M18.5 14c-1.5 0-2.5 1-3 2M19.4 10c-1.5 0-2.6.8-3 2"/>',
    column: '<path d="M6 4h12M7 7h10M8 7v5l3 1.5-3 1.5v4M16 7v12M6 21h12"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3.5 4M16 6h3a3 3 0 0 1-3.5 4M12 13v4M8 20h8M9.5 17h5"/>',
    goal: '<path d="M3 18V7h18v11M3 7l3 3h12l3-3M6 10v8M18 10v8M10 10v8M14 10v8M6 14h12"/>',
    shirt: '<path d="M8.5 4L4 6.5l2 4 2-1V20h8V9.5l2 1 2-4L15.5 4c-.5 1.6-1.8 2.5-3.5 2.5S9 5.6 8.5 4z"/>',
    calendar: '<path d="M4.5 6h15v14h-15zM4.5 10h15M9 4v4M15 4v4"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    dots: '<circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
next: '<path d="M9 5l7 7-7 7"/>',
    nfl: '<path d="M4.5 19.5C3 13 5 8 8.5 5.5S17 3 19.5 4.5C21 11 19 16 15.5 18.5S7 21 4.5 19.5zM9 15l6-6M10 11.5l2.5 2.5M12 9.5l2.5 2.5"/>',
    ball: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.3l3.5 2.6-1.3 4.1H9.8l-1.3-4.1zM12 8.3V3.6M15.5 10.9l4.5-1.5M14.2 15l2.8 3.8M9.8 15L7 18.8M8.5 10.9L4 9.4"/>'
  };
  const icon = (name, cls, size) => { const n = art(I[name], '0 0 24 24', cls || 'cam-tkv-icon'); if (size) n.style.setProperty('--icon', size + 'px'); return n; };

  // ---------- Equipos y escudos ----------
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const AMBIGUOUS_CITY = new Set(['los angeles', 'new york']);
  // Nombres en español o cortos que usan los Takes y los marcadores.
  const FOOTBALL_ALIASES = {
    'bayern': 'bayern munich', 'bayern munich': 'bayern munich', 'slavia': 'slavia prague', 'slavia praga': 'slavia prague',
    'porto': 'fc porto', 'roma': 'as roma', 'chivas': 'guadalajara', 'el city': 'manchester city', 'el united': 'manchester united',
    'man city': 'manchester city', 'man utd': 'manchester united', 'spurs': 'tottenham hotspur', 'tottenham': 'tottenham hotspur',
    'barca': 'barcelona', 'atletico': 'atletico madrid', 'atletico de madrid': 'atletico madrid', 'inter': 'internazionale', 'psg': 'paris saint germain'
  };
  // Solo dentro de un marcador («City 3–3 Chelsea»): en un título serían ambiguos.
  const SCORE_ALIASES = { 'city': 'manchester city', 'united': 'manchester united' };
  const catalogs = { nfl: null, football: null, footballRows: null, loading: null, waiting: new Set() };

  function nflRows() { try { return typeof NFL_TEAMS !== 'undefined' && Array.isArray(NFL_TEAMS) ? NFL_TEAMS : []; } catch { return []; } }
  function buildIndex(entries) {
    const exact = new Map();
    for (const [key, team] of entries) if (key && !exact.has(key)) exact.set(key, team);
    const keys = [...exact.entries()].sort((a, b) => b[0].length - a[0].length);
    return { exact, keys };
  }
  function nflIndex() {
    if (catalogs.nfl) return catalogs.nfl;
    const rows = nflRows();
    if (!rows.length) return null;
    const entries = [];
    for (const r of rows) {
      const name = String(r.name || '');
      const words = name.split(' ');
      const nick = words[words.length - 1];
      const city = words.slice(0, -1).join(' ');
      const team = { abbr: String(r.id || '').toUpperCase(), name: nick || name, full: name, logo: r.logo || '' };
      entries.push([norm(name), team], [norm(nick), team]);
      if (city && !AMBIGUOUS_CITY.has(norm(city))) entries.push([norm(city), team]);
    }
    catalogs.nfl = buildIndex(entries);
    return catalogs.nfl;
  }
  function footballIndex() {
    if (catalogs.football || !catalogs.footballRows) return catalogs.football;
    const entries = [];
    const byName = new Map();
    for (const r of catalogs.footballRows) {
      const team = { abbr: String(r.abbreviation || r.short_name || r.name || '').slice(0, 4).toUpperCase(), name: r.short_name || r.name, full: r.name, logo: r.logo || '' };
      byName.set(norm(r.name), team);
      entries.push([norm(r.name), team], [norm(r.short_name), team]);
    }
    for (const [alias, target] of Object.entries(FOOTBALL_ALIASES)) if (byName.has(target)) entries.push([alias, byName.get(target)]);
    const index = buildIndex(entries);
    index.scoreOnly = new Map(Object.entries(SCORE_ALIASES).filter(([, t]) => byName.has(t)).map(([a, t]) => [a, byName.get(t)]));
    catalogs.football = index;
    return index;
  }
  // Carga el catálogo de fútbol una vez; al llegar, vuelve a pintar quien lo pidió.
  function ensureTeams(onReady) {
    if (catalogs.footballRows) return true;
    if (onReady) catalogs.waiting.add(onReady);
    if (catalogs.loading) return false;
    const c = client();
    if (!c?.from) return false;
    catalogs.loading = Promise.resolve(c.from('cam_football_teams').select('id,name,short_name,abbreviation,logo').limit(800))
      .then(r => { catalogs.footballRows = r && !r.error && Array.isArray(r.data) ? r.data : []; })
      .catch(() => { catalogs.footballRows = []; })
      .finally(() => { catalogs.football = null; const w = [...catalogs.waiting]; catalogs.waiting.clear(); w.forEach(fn => { try { fn(); } catch {} }); });
    return false;
  }
  const FOOTBALL_SPORTS = new Set(['football', 'futbol', 'fútbol', 'premier', 'laliga', 'ligamx', 'champions']);
  const indexFor = t => String(t?.sport || '').toLowerCase() === 'nfl' ? nflIndex() : FOOTBALL_SPORTS.has(String(t?.sport || '').toLowerCase()) ? footballIndex() : null;

  function scan(text, index) {
    if (!index) return [];
    const s = ' ' + norm(text) + ' ';
    const taken = [], found = [];
    for (const [key, team] of index.keys) {
      if (key.length < 3) continue;
      const needle = ' ' + key + ' ';
      let from = 0, at;
      while ((at = s.indexOf(needle, from)) !== -1) {
        const a = at + 1, b = a + key.length;
        if (!taken.some(([x, y]) => a < y && b > x)) {
          taken.push([a, b]);
          if (!found.some(f => f.team === team)) found.push({ at: a, team });
        }
        from = at + 1;
      }
    }
    return found.sort((x, y) => x.at - y.at).map(f => f.team);
  }
  const loose = name => ({ abbr: norm(name).replace(/\s+/g, '').slice(0, 3).toUpperCase() || '?', name: String(name).trim(), full: String(name).trim(), logo: '' });
  function parseScore(score, index) {
    const m = /^\s*(.+?)\s+(\d{1,3})\s*[–—-]\s*(\d{1,3})\s+(.+?)\s*$/.exec(String(score || ''));
    if (!m) return null;
    const find = name => {
      const k = norm(name);
      return index?.exact.get(k) || index?.scoreOnly?.get(k) || scan(name, index)[0] || loose(name);
    };
    return { home: find(m[1]), away: find(m[4]), hs: m[2], as: m[3] };
  }
  // El partido de un Take: del marcador del sello o, si aún no hay, de su título.
  function matchup(t, verdict) {
    const index = indexFor(t);
    if (verdict?.score) { const p = parseScore(verdict.score, index); if (p) return p; }
    const teams = scan(t.title, index);
    return { home: teams[0] || null, away: teams[1] || null, hs: null, as: null };
  }
  function crest(team, size, cls) {
    const box = make('span', 'cam-tkv-crest' + (cls ? ' ' + cls : ''));
    box.style.setProperty('--crest', size + 'px');
    box.title = team.full || team.name || '';
    box.append(make('span', 'cam-tkv-crest-abbr', team.abbr || '?'));
    if (team.logo) {
      const img = make('img');
      img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.width = img.height = size; img.referrerPolicy = 'no-referrer';
      img.addEventListener('load', () => box.classList.add('has-logo'));
      img.addEventListener('error', () => img.remove());
      img.src = team.logo;
      // Ya en caché (al pasar de ficha o repintar): escudo al momento, sin parpadeo de la abreviatura.
      if (img.complete && img.naturalWidth) box.classList.add('has-logo');
      box.append(img);
    }
    return box;
  }

  // ---------- Textos ----------
  const DATE_TAIL = /\s+(?:el|del)\s+\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+\d{4})?\s*\.?\s*$/i;
  const DATE_TAIL_EN = /\s+on\s+(?:\w+day,\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,?\s+\d{4})?\s*\.?\s*$/;
  // En inglés, primero se traduce el titular entero (cam-idioma.js lo conoce con su fecha) y después se quita la
  // fecha; al revés, «Carolina vencerá a Pittsburgh» se quedaba en español (30 dic 2026).
  function shortTitle(t) {
    const title = String(t.title || 'Take'), full = window.camIdioma?.t?.(title) ?? title;
    return full.replace(DATE_TAIL, '').replace(DATE_TAIL_EN, '').trim() || title;
  }
  function excerpt(t) {
    let text = String(t.body || '').replace(/\r\n/g, '\n').replace(/^NFL(?: · [^\n]*)?\n\n/, '').trim();
    text = text.split(/\n+/)[0] || '';
    const m = /^(.{20,220}?[.!?])(\s|$)/.exec(text);
    const out = (m ? m[1] : text.slice(0, 200)).trim();
    return out && norm(out) !== norm(t.title) ? out : '';
  }
  const DAYS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
  const MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
  const MONTH_NAMES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  // Tipo de Take (21 dic 2026): Quién gana, Goles y puntos, Jugador, Temporada o Debate.
  // «temporada», «campeón» o «ganará» se buscan en el español: en inglés, title llega traducido y el original va en
  // title_es (docs/idiomas.md). Con el traducido, nueve Takes en juego pasaban por debate y no tenían libro.
  const spanish = t => String(t?.title_es ?? t?.title ?? '');
  const SEASON = /temporada|super ?bowl|\bmvp\b|\bafc\b|\bnfc\b|\b\d{4}\/\d{2}\b|m[aá]s lejos|pr[oó]ximos \d+|pr[oó]ximos (?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)|campe[oó]n|descender|el t[ií]tulo/i;
  // (\b no sirve con «á»: los límites de palabra se miran con letras Unicode.)
  const WINNER = /(?:^|[^\p{L}])(?:ganar[aá]n?|vencer[aá]n?|derrotar[aá]n?|empatar[aá]n|ganan|gana|vence)(?=[^\p{L}]|$)/iu;
  function kindOf(t, decides) {
    if (t._kind) return t._kind;
    const title = spanish(t);
    let kind;
    if (!decides) kind = SEASON.test(title) ? 'temporada' : 'debate';
    else {
      const verb = /^(.*?)\s+\S+?r[aá]n?(?=[^\p{L}]|$)/iu.exec(title);
      const subject = verb ? verb[1].replace(/\s+(no|se)$/i, '') : '';
      const words = subject.split(/\s+/).filter(Boolean);
      const person = words.length >= 2 && words.length <= 4 && words.every(w => /^[A-ZÁÉÍÓÚÑ][\p{L}.'’-]+$/u.test(w)) && !/^(El|La|Los|Las)$/.test(words[0]) && !scan(subject, indexFor(t)).length;
      kind = person ? 'jugador' : WINNER.test(title) ? 'quien' : 'goles';
    }
    t._kind = kind;
    return kind;
  }

  // ---------- Comentarios por Take ----------
  const asked = new Set();
  function countFor(takes, ctx) {
    if (typeof window.camTakeReplyCounts !== 'function') return;
    const c = client();
    const ids = takes.map(t => String(t.id)).filter(id => !ctx.replies.has(id) && !asked.has(id));
    if (!c || !ids.length) return;
    ids.forEach(id => asked.add(id));
    Promise.resolve(window.camTakeReplyCounts(c, ids)).then(r => {
      if (!r || r.error || !r.data) return;
      let changed = false;
      for (const [id, n] of r.data) if (ctx.replies.get(String(id)) !== n) { ctx.replies.set(String(id), n); changed = true; }
      for (const id of ids) if (!ctx.replies.has(id)) ctx.replies.set(id, 0);
      if (changed) ctx.rerender();
    }).catch(() => {});
  }

  // ---------- Admin (⋯) ----------
  let openMenu = null;
  function closeMenu(focusButton) {
    if (!openMenu) return;
    const { menu, button } = openMenu;
    menu.hidden = true; button.setAttribute('aria-expanded', 'false');
    openMenu = null;
    if (focusButton) button.focus();
  }
  document.addEventListener('click', e => { if (openMenu && !openMenu.menu.contains(e.target) && !openMenu.button.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openMenu) closeMenu(true); });
  function adminMenu(t, sealed, ctx) {
    const wrap = make('div', 'cam-tkv-admin');
    const button = make('button', 'cam-tkv-more');
    button.type = 'button';
    button.setAttribute('aria-label', 'Opciones de admin');
    button.setAttribute('aria-expanded', 'false');
    button.append(icon('dots'));
    const menu = make('div', 'cam-tkv-menu');
    menu.hidden = true;
    menu.append(make('p', 'cam-tkv-menu-kicker', 'Solo admins'));
    const item = (label, fn, danger) => {
      const b = make('button', 'cam-tkv-menu-item' + (danger ? ' is-danger' : ''), label);
      b.type = 'button';
      b.addEventListener('click', () => { closeMenu(); fn(b); });
      menu.append(b);
    };
    if (sealed) item('Quitar sello', b => ctx.seal(t, null, null, b));
    const sport = t.sport === 'nfl' ? 'nfl' : FOOTBALL_SPORTS.has(String(t.sport || '').toLowerCase()) ? 'football' : '';
    if (sport) item('Hacer Take histórico', async () => {
      if (!window.confirm('¿Hacer este Take el histórico de ' + (sport === 'nfl' ? 'NFL' : 'Fútbol') + '?\n\n' + (t.title || ''))) return;
      try {
        const r = await client().rpc('ae_set_sport_take_historic', { p_sport: sport, p_take_id: t.id });
        if (r.error) throw r.error;
        historic.loaded = false;
        document.dispatchEvent(new CustomEvent('ae:take-historic-changed', { detail: { sport, id: String(t.id) } }));
        ctx.rerender();
      } catch (e) { window.alert(e?.message || 'No se pudo elegir el Take histórico.'); }
    });
    item('Ocultar Take', async () => {
      if (!window.confirm('¿Ocultar este Take para todos?\n\n' + (t.title || ''))) return;
      try {
        const r = await client().rpc('ae_hide_free_take', { p_take_id: t.id });
        if (r.error) throw r.error;
        ctx.reload();
      } catch (e) { window.alert(e?.message || 'No se pudo ocultar.'); }
    }, true);
    button.addEventListener('click', e => {
      e.stopPropagation();
      if (openMenu && openMenu.menu === menu) { closeMenu(); return; }
      closeMenu();
      menu.hidden = false; button.setAttribute('aria-expanded', 'true');
      openMenu = { menu, button };
      menu.querySelector('.cam-tkv-menu-item')?.focus({ preventScroll: true });
    });
    wrap.append(button, menu);
    return wrap;
  }

  // ---------- Piezas ----------
  function voteDots(up, total, cls) {
    if (!total) return null;
    if (total > 30) {
      const bar = make('span', 'cam-tkv-bar ' + (cls || ''));
      bar.setAttribute('aria-hidden', 'true');
      const fill = make('span');
      fill.style.width = Math.round(100 * up / total) + '%';
      bar.append(fill);
      return bar;
    }
    const dots = make('span', 'cam-tkv-dots ' + (cls || ''));
    dots.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < total; i++) dots.append(make('span', i < up ? 'is-on' : null));
    return dots;
  }
  function plaque(t, kind, ctx, big, crestSize) {
    const v = ctx.verdictOf(t);
    const m = matchup(t, v);
    const box = make('div', 'cam-tkv-plaque is-' + kind + (big ? ' is-big' : ''));
    if (kind === 'hit') box.append(art(ART_WREATH, '0 0 120 120', 'cam-tkv-mark', { fill: true }));
    else if (kind === 'miss') box.append(art(ART_COLUMN, '0 0 120 120', 'cam-tkv-mark', { sw: 2.4 }));
    else box.append(art(I.debate, '0 0 24 24', 'cam-tkv-mark is-debate', { sw: 1.2 }));
    const size = crestSize || (big ? 60 : 46);
    const side = team => {
      const s = make('div', 'cam-tkv-side');
      s.append(crest(team, size), make('span', 'cam-tkv-team', team.name));
      return s;
    };
    const d = ctx.decides(t);
    const center = make('div', 'cam-tkv-center');
    if (m.hs != null) {
      const score = make('span', 'cam-tkv-score');
      score.append(m.hs, make('span', 'cam-tkv-dash', '–'), m.as);
      score.setAttribute('aria-label', (m.home?.name || '') + ' ' + m.hs + ', ' + (m.away?.name || '') + ' ' + m.as);
      center.append(score);
    } else if (m.home && m.away) {
      center.append(make('span', 'cam-tkv-vs', 'VS'));
      if (d) center.append(make('span', 'cam-tkv-date', DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]));
    }
    if (m.home && m.away) box.append(side(m.home), center, side(m.away));
    else {
      // Sin dos equipos reconocibles (un jugador, una temporada): la competición y, si hay, su escudo.
      const solo = make('div', 'cam-tkv-solo');
      if (m.home) solo.append(crest(m.home, size));
      else solo.append(icon(t.sport === 'nfl' ? 'nfl' : FOOTBALL_SPORTS.has(String(t.sport || '').toLowerCase()) ? 'ball' : 'debate', 'cam-tkv-solo-icon'));
      const words = make('div', 'cam-tkv-solo-text');
      words.append(make('span', 'cam-tkv-solo-league', ctx.league(t)));
      if (v?.score && m.hs == null) words.append(make('span', 'cam-tkv-solo-score', v.score));
      else if (d) words.append(make('span', 'cam-tkv-solo-score', DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]));
      solo.append(words);
      box.append(solo);
    }
    return box;
  }
  // ---------- Piezas de la página ----------
  const pctText = (up, total) => Math.round(100 * up / total) + ' %';
  const authorOf = t => '@' + (t.author || 'aficionado');
  function votesText(t, kind, ctx) {
    const { up, down } = ctx.votes(t), total = up + down;
    if (kind === 'hit') return total ? (up * 2 <= total ? 'solo ' : '') + up + ' de ' + total + (up === 1 ? ' lo firmó' : ' lo firmaron') : 'nadie votó';
    if (kind === 'miss') return total ? up + ' de ' + total + (up === 1 ? ' lo firmó' : ' lo firmaron') : 'nadie votó';
    return total ? pctText(up, total) + ' lo firma' : 'sin votos';
  }
  // Escudo · marcador · escudo. Sin marcador de dos equipos, el texto del sello.
  function scoreRow(t, ctx) {
    const v = ctx.verdictOf(t), m = matchup(t, v);
    if (m.hs == null || !m.home || !m.away) return v?.score ? make('p', 'cam-tkv-result is-text', v.score) : null;
    const side = team => { const s = make('span', 'cam-tkv-side'); s.append(crest(team, 48), make('span', 'cam-tkv-team', team.name)); return s; };
    const row = make('div', 'cam-tkv-result');
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', m.home.name + ' ' + m.hs + ', ' + m.away.name + ' ' + m.as);
    row.append(side(m.home), make('strong', 'cam-tkv-score', m.hs + ' – ' + m.as), side(m.away));
    return row;
  }
  function openButton(t, cls, text, ctx, options) {
    const b = make('button', cls, text);
    b.type = 'button';
    b.setAttribute('aria-label', 'Abrir Take y conversación: ' + (t.title || 'Take'));
    b.addEventListener('click', () => ctx.openTake(t, options));
    return b;
  }
  // Pestañas sobre la banda azul.
  function tabs(label, items, current, onPick) {
    const row = make('div', 'cam-tk-tabs');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    for (const [key, text] of items) {
      const b = make('button', null, text);
      b.type = 'button';
      b.dataset.key = key;
      b.setAttribute('aria-pressed', String(key === current));
      b.addEventListener('click', () => { if (key !== current) onPick(key); });
      row.append(b);
    }
    return row;
  }
  // Cambia un bloque por su versión nueva sin repintar la página; el foco vuelve al mismo control.
  function swap(old, fresh, focus) {
    if (!old.isConnected) return;
    if (fresh) old.replaceWith(fresh); else old.remove();
    if (focus) fresh?.querySelector(focus)?.focus({ preventScroll: true });
  }

  // ---------- Laureles y Columnas caídas: dos filas de tarjetas ----------
  // La forma es la del 21 dic 2026 (el 23 dic Eduard descartó un boleto con pestañas y pidió volver a ella).
  // Desde el 24 dic llevan los colores, las letras y la cabecera del resto de la página.
  const ROWS = { hit: ['Laureles', 'Casi nadie lo firmó, y pasó'], miss: ['Columnas caídas', 'Casi todos lo firmaron, y no pasó'] };
  const rowX = { hit: 0, miss: 0 };
  // Tarjeta: escudos de 40 px y marcador con el sello en la esquina, autor, Take sin la fecha, votos en
  // puntos y «Leer y comentar ›». La liga va junto al autor solo si la cabeza no la dice ya.
  function sealedCard(t, kind, ctx) {
    const card = make('article', 'cam-tkl-card is-' + kind);
    const head = plaque(t, kind, ctx, false, 40);
    const body = make('div', 'cam-tkl-body');
    const by = make('div', 'cam-tkl-by');
    by.append(make('span', 'cam-tkl-author', authorOf(t)));
    if (!head.querySelector('.cam-tkv-solo')) by.append(make('span', 'cam-tkl-league', '· ' + ctx.league(t)));
    const { up, down } = ctx.votes(t);
    const votes = make('div', 'cam-tkl-votes');
    const dots = voteDots(up, up + down);
    if (dots) votes.append(dots);
    const text = votesText(t, kind, ctx);
    votes.append(make('span', 'cam-tkl-votes-text', text.charAt(0).toUpperCase() + text.slice(1)));
    const foot = make('div', 'cam-tkl-foot');
    const n = ctx.replies.get(String(t.id)) || 0;
    const count = make('span', 'cam-tkl-count');
    count.append(icon('comment', null, 18));
    if (n) count.append(make('span', null, n));
    count.setAttribute('role', 'img');
    count.setAttribute('aria-label', n + (n === 1 ? ' comentario' : ' comentarios'));
    const cta = make('button', 'cam-tkl-cta', n ? 'Leer y comentar ›' : '¿Lo viste venir? Comenta ›');
    cta.type = 'button';
    cta.addEventListener('click', () => ctx.openTake(t, { focusComposer: !n }));
    foot.append(count, cta);
    if (isAdmin()) foot.append(adminMenu(t, true, ctx));
    body.append(by, openButton(t, 'cam-tkl-title', shortTitle(t), ctx), make('span', 'cam-tkl-grow'), votes, foot);
    card.append(make('span', 'cam-tkl-stamp', STATE_LABEL[kind]), head, body);
    return card;
  }
  function sealedRow(kind, items, ctx) {
    if (!items.length) return null;
    const [title, sub] = ROWS[kind];
    const box = make('section', 'cam-tkl-row is-' + kind);
    box.setAttribute('aria-labelledby', 'camTkl-' + kind);
    // La misma cabecera que el resto de la sección: título, su enlace a la derecha y una línea debajo.
    const head = ctx.heading(title, 'camTkl-' + kind, 'Ver todos', () => ctx.openHemeroteca({ st: kind }));
    const all = head.querySelector('.cam-tk-link');
    all.classList.add('cam-tkl-all');
    all.setAttribute('aria-label', 'Ver todos en la Hemeroteca: ' + title);
    const track = make('div', 'cam-tkl-track');
    track.setAttribute('role', 'list');
    for (const t of items) {
      const slot = make('div', 'cam-tkl-slot');
      slot.setAttribute('role', 'listitem');
      slot.append(sealedCard(t, kind, ctx));
      track.append(slot);
    }
    // Al repintar la página (llegan los comentarios o los escudos) la fila sigue donde estaba.
    track.addEventListener('scroll', () => { rowX[kind] = track.scrollLeft; }, { passive: true });
    if (rowX[kind]) queueMicrotask(() => track.scrollTo({ left: rowX[kind], behavior: 'instant' }));
    box.append(head, make('p', 'cam-tkv-sub cam-tkl-banner-sub', sub), track);
    return box;
  }
  function rows(ctx) {
    ensureTeams(ctx.rerender);
    const sealed = ctx.takes.filter(t => ctx.inSport(t) && ctx.status(t) === 'sealed');
    const pct = t => { const { up, down } = ctx.votes(t); return up + down ? up / (up + down) : null; };
    const hit = sealed.filter(t => ctx.verdictOf(t).outcome === 'hit' && (pct(t) ?? 0) < .5).sort((a, b) => (pct(a) ?? .5) - (pct(b) ?? .5)).slice(0, 6);
    const miss = sealed.filter(t => ctx.verdictOf(t).outcome === 'miss' && (pct(t) ?? 0) >= .5).sort((a, b) => (pct(b) ?? .5) - (pct(a) ?? .5)).slice(0, 6);
    countFor([...hit, ...miss], ctx);
    return [sealedRow('hit', hit, ctx), sealedRow('miss', miss, ctx)];
  }

  // ---------- El estante de la Hemeroteca (23 dic 2026) ----------
  // Cada libro es un Take que se puede cumplir o no. Los de debate (sin fecha ni temporada) no tienen
  // libro: están en la lista. El orden mezcla lo decidido con lo que se juega, para que se vea todo.
  const shelf = { id: null, st: '', x: 0 };
  const SHELF_MAX = 48;
  // «Rulli le ganará…»: los pronombres van con el verbo, no con el nombre.
  const FUTURE_VERB = /^(.+?)\s+(?:no\s+)?(?:(?:se|me|te|nos|le|les|lo|la|los|las)\s+){0,2}(?:(?:va|van)\s+a\s+\p{L}+|\p{L}+r(?:á|án))(?=[^\p{L}]|$)/u;
  // Sin la tilde («Haaland llegara al Barca») solo si delante hay un nombre propio. En inglés, lo que va antes de «will».
  const PLAIN_VERB = /^((?:(?:El|La|Los|Las)\s+)?\p{Lu}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}.'’-]*)*)\s+(?:no\s+)?(?:(?:se|le|les)\s+)?\p{Ll}{2,}[aei]ran?(?=[^\p{L}]|$)/u;
  const WILL = /^(.+?)\s+(?:will|won['’]t|would|(?:is|are)\s+(?:not\s+)?going\s+to)(?=[^\p{L}]|$)/u;
  // El nombre del lomo: de quién habla el Take («Un portero mexicano de 23 años o menos» → «Portero mexicano»).
  function spineName(t) {
    const title = shortTitle(t);
    const found = FUTURE_VERB.exec(title) || WILL.exec(title) || PLAIN_VERB.exec(title);
    let name = found ? found[1].split(',').pop().trim() : '';
    if (!name) {
      if (title.length <= 18) name = title;
      else name = scan(title, indexFor(t))[0]?.name || /^\p{Lu}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}.'’-]*)*/u.exec(title)?.[0] || title;
    }
    name = name.replace(/^(?:el|la|los|las|un|una|the|an?)\s+/i, '').replace(/(.)\s+Bal[oó]n(?:\s+de\s+Oro.*)?$/i, '$1');
    if (name.length > 18) name = name.split(/\s+(?:de|del|que|con|sin|en|para|por|y|o|from|of|who|that|with|in|on|for|and)\s+/i)[0];
    while (name.length > 18 && name.includes(' ')) name = name.slice(0, name.lastIndexOf(' '));
    if (name.length > 18) name = name.slice(0, 17) + '…';
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  function shelfOrder(rows, ctx) {
    const total = t => { const { up, down } = ctx.votes(t); return up + down; };
    const time = t => ctx.decides(t)?.getTime() ?? null;
    const of = key => rows.filter(([, s]) => s === key);
    const latest = (a, b) => (time(b[0]) ?? 0) - (time(a[0]) ?? 0);
    const hits = of('hit').sort(latest), misses = of('miss').sort(latest), waits = of('wait').sort(latest);
    // Lo que se juega: primero lo que tiene fecha, después lo más votado; un deporte y otro, por turnos.
    const soon = (a, b) => (time(a[0]) == null) - (time(b[0]) == null) || (time(a[0]) ?? 0) - (time(b[0]) ?? 0) || total(b[0]) - total(a[0]);
    const lanes = new Map();
    for (const row of of('play').sort(soon)) { const k = sportKey(row[0]); if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(row); }
    const plays = [...waits];
    for (let i = 0; [...lanes.values()].some(l => i < l.length); i++) for (const lane of lanes.values()) if (lane[i]) plays.push(lane[i]);
    const out = [];
    let books = 0;
    while (books < SHELF_MAX && hits.length + misses.length + plays.length) {
      const group = [hits.splice(0, 2).map(r => [r]), misses.length ? [misses.splice(0, 3)] : [], plays.splice(0, 6).map(r => [r])].flat();
      out.push(...group);
      books += group.reduce((n, g) => n + g.length, 0);
    }
    return out;   // cada entrada es un libro de pie o una pila de libros tumbados
  }
  const sportKey = t => { const s = String(t.sport || '').toLowerCase(); return s === 'nfl' ? 'nfl' : FOOTBALL_SPORTS.has(s) ? 'futbol' : 'otros'; };
  const SPORT_ICON = { nfl: 'nfl', futbol: 'ball', otros: 'trophy' };
  function book(t, st, { up, down }, onPick) {
    const name = spineName(t), sport = sportKey(t);
    const b = make('button', 'cam-tkv-book is-' + st + ' is-' + sport);
    b.type = 'button';
    b.dataset.take = String(t.id);
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', STATE_LABEL[st] + ': ' + (t.title || 'Take'));
    if (name.length > 14) b.classList.add('is-long');
    if (st !== 'miss') {
      const letter = name.length > 14 ? 15 : 17;
      b.style.setProperty('--book-h', Math.min(212, Math.max(156 + Math.min(up + down, 13) * 4, Math.round(76 + name.length * letter * .54))) + 'px');
      b.style.setProperty('--book-w', 46 + (name.length % 3) * 4 + 'px');
    } else b.style.setProperty('--book-l', Math.max(128, Math.round(66 + name.length * 9.2)) + 'px');
    b.append(make('span', 'cam-tkv-book-name', name), icon(SPORT_ICON[sport], 'cam-tkv-icon', 18));
    b.addEventListener('click', () => onPick(t));
    return b;
  }
  function shelfDetail(box, t, st, ctx) {
    box.className = 'cam-tkv-shelf-read is-' + st;
    const m = matchup(t, ctx.verdictOf(t)), d = ctx.decides(t);
    const until = st === 'play' && d ? ' hasta el ' + d.getDate() + ' ' + MONTHS[d.getMonth()].toLowerCase() : '';
    const foot = make('div', 'cam-tkv-foot');
    foot.append(make('span', 'cam-tkv-by', [authorOf(t), ctx.league(t), m.hs != null ? 'terminó ' + m.hs + '–' + m.as : ''].filter(Boolean).join(' · ')), openButton(t, 'cam-tk-link', 'Leer ›', ctx));
    box.replaceChildren(make('h3', 'cam-tkv-shelf-title', shortTitle(t)), make('p', 'cam-tkv-shelf-state', STATE_LABEL[st] + until + ' · ' + votesText(t, st, ctx)), foot);
  }
  // rows: [Take, estado]. st: el filtro puesto ('' = todos). onFilter cambia el filtro. first: qué libro sale abierto.
  function shelfBlock(ctx, rows, st, onFilter, first) {
    const box = make('div', 'cam-tkv-shelf');
    const all = rows.filter(([, s]) => s !== 'debate');
    const count = key => all.filter(([, s]) => s === key).length;
    const groups = shelfOrder(st ? all.filter(([, s]) => s === st) : all, ctx);
    const flat = groups.flat();
    const track = make('div', 'cam-tkv-shelf-track');
    track.setAttribute('role', 'group');
    track.setAttribute('aria-label', 'El estante: cada libro es un Take');
    track.setAttribute('data-cam-no-swipe', '');
    const read = make('div', 'cam-tkv-shelf-read');
    const pick = t => {
      const row = flat.find(([x]) => x === t);
      if (!row) return;
      shelf.id = String(t.id);
      track.querySelectorAll('.cam-tkv-book').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.take === shelf.id)));
      shelfDetail(read, t, row[1], ctx);
    };
    for (const group of groups) {
      if (group[0][1] !== 'miss') { track.append(book(group[0][0], group[0][1], ctx.votes(group[0][0]), pick)); continue; }
      const pile = make('div', 'cam-tkv-pile');
      for (const [t, s] of group) pile.append(book(t, s, ctx.votes(t), pick));
      track.append(pile);
    }
    track.addEventListener('scroll', () => { shelf.x = track.scrollLeft; }, { passive: true });
    if (shelf.x) queueMicrotask(() => { track.scrollLeft = shelf.x; });
    const plank = make('div', 'cam-tkv-plank');
    plank.setAttribute('aria-hidden', 'true');
    const keys = make('div', 'cam-tkv-keys');
    keys.setAttribute('role', 'group');
    keys.setAttribute('aria-label', 'Cómo terminó: toca para filtrar');
    const hits = count('hit');
    for (const [key, text] of [['hit', hits === 1 ? 'se cumplió' : 'se cumplieron'], ['miss', 'no'], ['play', 'en juego'], ['wait', 'sin veredicto']]) {
      const n = count(key);
      if (key === 'wait' && !n) continue;
      const b = make('button', 'cam-tkv-key is-' + key);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(st === key));
      const mark = make('span', 'cam-tkv-key-mark');
      mark.setAttribute('aria-hidden', 'true');
      b.append(mark, make('span', null, n + ' ' + text));
      b.addEventListener('click', () => { shelf.id = null; shelf.x = 0; onFilter(st === key ? '' : key); });
      keys.append(b);
    }
    const arrows = make('div', 'cam-tkv-shelf-go');
    for (const [step, label, name] of [[-1, 'Libros anteriores', 'back'], [1, 'Más libros', 'next']]) {
      const b = make('button', 'cam-tkv-arrow');
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.append(icon(name, 'cam-tkv-icon', 18));
      b.addEventListener('click', () => { track.scrollLeft += step * track.clientWidth * .7; });
      arrows.append(b);
    }
    keys.append(arrows);
    box.append(track, plank, keys);
    if (flat.length) {
      box.append(read);
      pick((flat.find(([t]) => String(t.id) === shelf.id) || flat.find(([, s]) => s === first) || flat[0])[0]);
    } else {
      track.classList.add('is-empty');
      track.append(make('p', 'cam-tkv-shelf-empty', 'Aquí todavía no hay ningún Take.'));
    }
    return box;
  }
  const withStates = (takes, ctx) => takes.map(t => [t, stateOf(t, ctx)]);
  // La entrada en la página de Takes.
  function entry(ctx) {
    const rows = withStates(ctx.takes.filter(ctx.inSport), ctx);
    if (!rows.some(([, s]) => s !== 'debate')) return null;
    const box = make('section', 'cam-tkv-entry');
    box.setAttribute('aria-labelledby', 'camTkvEntryTitle');
    box.append(ctx.heading('La Hemeroteca', 'camTkvEntryTitle', 'Ver todos', () => ctx.openHemeroteca({})), make('p', 'cam-tkv-sub', 'Todo lo que se dijo, y cómo terminó'),
      shelfBlock(ctx, rows, shelf.st, key => { shelf.st = key; swap(box, entry(ctx), key ? '.cam-tkv-key.is-' + key : '.cam-tkv-key'); }, 'play'));
    return box;
  }

  // ---------- «Se está debatiendo»: lo último que se dijo en la conversación ----------
  // El comentario más reciente de cada Take, quién lo dijo y con quién iba
  // (ae_take_comment_thread y ae_take_comment_sides, las mismas de la conversación).
  const talks = new Map();
  function loadTalks(items, ctx) {
    const c = client();
    const todo = items.filter(t => !talks.has(String(t.id)));
    if (!c?.rpc || !todo.length) return;
    todo.forEach(t => talks.set(String(t.id), { loading: true }));
    Promise.all(todo.map(async t => {
      const id = String(t.id);
      try {
        const [thread, sides] = await Promise.all([
          c.rpc('ae_take_comment_thread', { p_take_id: t.id }),
          Promise.resolve(c.rpc('ae_take_comment_sides', { p_take_id: t.id })).catch(() => null)
        ]);
        const rows = !thread?.error && Array.isArray(thread?.data) ? thread.data : [];
        const last = rows.filter(r => String(r.body || '').trim()).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0] || null;
        const side = last && sides && !sides.error && Array.isArray(sides.data)
          ? Number(sides.data.find(x => String(x.user_id) === String(last.author_id))?.value) || 0 : 0;
        talks.set(id, { comment: last, side: last && String(last.author_id) === String(t.author_id) ? 0 : side });
      } catch {
        talks.set(id, { comment: null });
      }
    })).then(() => ctx.rerender());
  }
  // Un debate a la vez: el Take, lo último que se dijo, quién y con quién iba.
  let talkAt = 0;
  function debates(ctx) {
    const takes = ctx.takes.filter(ctx.inSport);
    const open = takes.filter(t => ['open', 'memory'].includes(ctx.status(t)));
    countFor(open, ctx);
    const time = t => ctx.decides(t)?.getTime() ?? Infinity;
    const replies = t => ctx.replies.get(String(t.id)) || 0;
    const list = open.filter(t => replies(t) > 0)
      .sort((a, b) => replies(b) - replies(a) || (time(a) === time(b) ? 0 : time(a) - time(b))).slice(0, 4);
    if (!list.length) return null;
    loadTalks(list, ctx);
    if (talkAt >= list.length) talkAt = 0;
    const t = list[talkAt], n = replies(t);
    const box = make('section', 'cam-tkv-talks');
    box.setAttribute('aria-labelledby', 'camTkvTalks');
    const ticket = make('article', 'cam-tk-ticket');
    const body = make('div', 'cam-tkv-talk');
    body.append(openButton(t, 'cam-tkv-talk-take', shortTitle(t), ctx));
    const talk = talks.get(String(t.id)) || { loading: true }, c = talk.comment;
    const say = make('button', 'cam-tkv-talk-say');
    say.type = 'button';
    say.setAttribute('aria-label', 'Leer la conversación');
    say.addEventListener('click', () => ctx.openTake(t));
    if (c) {
      const text = String(c.body).replace(/\s+/g, ' ').trim();
      say.append(make('span', 'cam-tkv-talk-quote', '«' + (text.length > 170 ? text.slice(0, 167).trimEnd() + '…' : text) + '»'));
      const who = make('span', 'cam-tkv-talk-who');
      who.append(make('strong', null, '@' + (c.author || 'aficionado')));
      // Lo que recuerda algo ya visto no lleva «iba con…»: ahí no se apostaba nada.
      if (ctx.status(t) !== 'memory' && (talk.side === 1 || talk.side === -1)) who.append(' ' + (talk.side === 1 ? 'lo firmó' : 'votó «Burrada»'));
      say.append(who);
      say.setAttribute('aria-label', 'Leer la conversación: @' + (c.author || 'aficionado') + ' dijo ' + text.slice(0, 120));
    } else if (talk.loading) {
      say.classList.add('is-loading');
      say.append(make('span', 'cam-tkv-talk-line'), make('span', 'cam-tkv-talk-line is-short'));
    } else say.append(make('span', 'cam-tkv-talk-quote', excerpt(t) ? '«' + excerpt(t) + '»' : 'La conversación está abierta.'));
    body.append(say);
    const foot = make('div', 'cam-tkv-foot is-ruled');
    const go = (step, label, name) => {
      const b = make('button', 'cam-tkv-arrow is-' + name);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.append(icon(name, 'cam-tkv-icon', 18));
      b.addEventListener('click', () => { talkAt = (talkAt + step + list.length) % list.length; swap(box, debates(ctx), '.cam-tkv-arrow.is-' + name); });
      return b;
    };
    const pager = make('span', 'cam-tkv-pager-mini');
    if (list.length > 1) pager.append(make('span', null, (talkAt + 1) + ' de ' + list.length), go(-1, 'Debate anterior', 'back'), go(1, 'Debate siguiente', 'next'));
    foot.append(pager, openButton(t, 'cam-tk-link cam-tkv-cta', 'Responder ›', ctx, { focusComposer: true }));
    if (isAdmin()) foot.append(adminMenu(t, false, ctx));
    body.append(foot);
    ticket.append(ctx.band(ctx.league(t), n === 1 ? '1 comentario' : n + ' comentarios'), body);
    box.append(ctx.heading('Se está debatiendo', 'camTkvTalks', 'Ver todos', () => ctx.openHemeroteca({ or: 'com' })), ticket);
    return box;
  }

  // ---------- La Hemeroteca ----------
  const hem = { st: 'todos', ty: 'todos', or: 'rec', q: '', page: 0, focus: null };
  const PER_PAGE = 8;
  const historic = { loaded: false, loading: false, data: { nfl: null, football: null } };
  function loadHistoric(ctx) {
    const c = client();
    if (historic.loaded || historic.loading || !c) return;
    historic.loading = true;
    Promise.all(['nfl', 'football'].map(sport => Promise.resolve(c.rpc('ae_sport_take_historic', { p_sport: sport })).catch(() => null)))
      .then(([nfl, football]) => {
        const pick = (r, sport) => (r && !r.error && Array.isArray(r.data) ? r.data : []).find(t => t?.id && (sport === 'nfl' ? t.sport === 'nfl' : t.sport !== 'nfl')) || null;
        historic.data = { nfl: pick(nfl, 'nfl'), football: pick(football, 'football') };
        historic.loaded = true;
      })
      .finally(() => { historic.loading = false; ctx.rerender(); });
  }
  function stateOf(t, ctx) {
    const s = ctx.status(t);
    if (s === 'sealed') return ctx.verdictOf(t).outcome === 'hit' ? 'hit' : 'miss';
    if (s === 'open') return ctx.dated(t) || SEASON.test(spanish(t)) ? 'play' : 'debate';
    if (s === 'waiting') return 'wait';
    if (s === 'memory') return 'debate';
    return SEASON.test(spanish(t)) ? 'play' : 'debate';
  }
  const STATE_LABEL = { hit: 'Se cumplió', miss: 'No se cumplió', play: 'En juego', wait: 'Falta veredicto', debate: 'Debate' };
  const PCT_TEXT = { hit: ' lo firmó', miss: ' lo firmó', play: ' lo firma', wait: ' lo firma', debate: ' lo firma' };
  const KINDS = [['quien', 'Quién gana', 'trophy'], ['goles', 'Goles y puntos', 'goal'], ['jugador', 'Jugador', 'shirt'], ['temporada', 'Temporada', 'calendar'], ['debate', 'Debate', 'debate']];
  // Botones de filtro: los mismos cuadros que en el mazo; con icono, los tipos de Take.
  function choices(label, items, isOn, onPick, cls) {
    const row = make('div', cls);
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    for (const [key, text, ic] of items) {
      const b = make('button', ic ? 'cam-tkv-type' : 'cam-tk-chip');
      b.type = 'button';
      b.dataset.key = key;
      b.setAttribute('aria-pressed', String(isOn(key)));
      if (ic) b.append(icon(ic, 'cam-tkv-icon', 22), make('span', null, text));
      else b.textContent = text;
      b.addEventListener('click', () => onPick(key));
      row.append(b);
    }
    return row;
  }
  // El cuadro de cada fila: el marcador, la fecha en que se decide o el tipo de Take.
  function tile(t, st, ctx) {
    const box = make('span', 'cam-tkv-tile');
    box.setAttribute('aria-hidden', 'true');
    const v = ctx.verdictOf(t), d = ctx.decides(t);
    const m = v?.score ? matchup(t, v) : null;
    if (m && m.hs != null) box.append(make('strong', 'cam-tkv-tile-score', m.hs + '–' + m.as), make('span', null, 'final'));
    else if (d) box.append(make('span', null, DAYS[d.getDay()].toLowerCase()), make('strong', 'cam-tkv-tile-day', d.getDate()), make('span', null, MONTHS[d.getMonth()].toLowerCase()));
    else box.append(icon((KINDS.find(([k]) => k === kindOf(t, ctx.dated(t))) || KINDS[4])[2], 'cam-tkv-icon', 26));
    return box;
  }
  function listItem(t, st, ctx) {
    const b = make('button', 'cam-tkv-item is-' + st);
    b.type = 'button';
    b.setAttribute('aria-label', STATE_LABEL[st] + ': ' + (t.title || 'Take') + '. Abrir Take y conversación');
    b.addEventListener('click', () => ctx.openTake(t));
    const { up, down } = ctx.votes(t), total = up + down;
    const main = make('span', 'cam-tkv-item-main');
    const meta = make('span', 'cam-tkv-item-meta');
    meta.append(make('span', 'cam-tkv-item-by', authorOf(t) + ' · ' + ctx.league(t)));
    const n = ctx.replies.get(String(t.id));
    if (n) { const count = make('span', 'cam-tkv-count'); count.append(icon('comment', 'cam-tkv-icon', 15), make('span', null, n)); meta.append(count); }
    main.append(make('span', 'cam-tkv-item-title', shortTitle(t)), make('span', 'cam-tkv-item-state', STATE_LABEL[st] + ' · ' + (total ? pctText(up, total) + PCT_TEXT[st] : 'sin votos')), meta);
    b.append(tile(t, st, ctx), main);
    return b;
  }
  function laurelOfMonth(ctx, takes) {
    const hits = takes.filter(t => ctx.status(t) === 'sealed' && ctx.verdictOf(t).outcome === 'hit');
    if (!hits.length) return null;
    const when = t => { const v = ctx.verdictOf(t); return ctx.decides(t) || (v.decided_at ? new Date(v.decided_at) : new Date(t.created_at)); };
    const latest = hits.reduce((a, t) => Math.max(a, when(t).getTime()), 0);
    const ref = new Date(latest);
    const month = hits.filter(t => { const d = when(t); return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear(); });
    const share = t => { const { up, down } = ctx.votes(t); return up + down ? up / (up + down) : 1; };
    const best = month.sort((a, b) => share(a) - share(b) || ctx.votes(b).down - ctx.votes(a).down)[0];
    return best ? { t: best, month: MONTH_NAMES[ref.getMonth()] } : null;
  }
  function salon(ctx, takes) {
    loadHistoric(ctx);
    const box = make('section', 'cam-tkv-salon');
    box.setAttribute('aria-labelledby', 'camTkvSalon');
    const ticket = make('article', 'cam-tk-ticket');
    const best = laurelOfMonth(ctx, takes);
    ticket.append(best ? ctx.band('Laurel de ' + best.month, 'El más valiente') : ctx.band('Takes históricos'));
    if (best) {
      const t = best.t, laurel = make('div', 'cam-tkv-laurel');
      const score = scoreRow(t, ctx), votes = votesText(t, 'hit', ctx);
      if (score) laurel.append(score);
      laurel.append(openButton(t, 'cam-tkv-title', shortTitle(t), ctx));
      const meta = make('p', 'cam-tkv-laurel-meta');
      meta.append(make('strong', null, votes.charAt(0).toUpperCase() + votes.slice(1)), ' · ' + authorOf(t));
      laurel.append(meta);
      ticket.append(laurel);
    }
    const pair = make('div', 'cam-tkv-historic');
    for (const [sport, label] of [['nfl', 'Take histórico de la NFL'], ['football', 'Take histórico de Fútbol']]) {
      const chosen = historic.data[sport];
      const cell = make(chosen ? 'button' : 'div', 'cam-tkv-historic-row' + (chosen ? ' is-chosen' : ''));
      cell.append(make('strong', null, label), make('span', null, chosen ? shortTitle(chosen) : 'Aún sin elegir'));
      if (chosen) {
        cell.type = 'button';
        cell.addEventListener('click', () => ctx.openTake(ctx.takes.find(x => String(x.id) === String(chosen.id)) || chosen));
      }
      pair.append(cell);
    }
    ticket.append(pair);
    box.append(ctx.heading('El Salón', 'camTkvSalon'), ticket, make('p', 'cam-tkv-note', 'El laurel del mes sale solo: el acierto que menos gente firmó. Los históricos los eligen los admins.'));
    return box;
  }
  function hemeroteca(ctx) {
    ensureTeams(ctx.rerender);
    const change = (patch, focus) => { Object.assign(hem, { page: 0 }, patch); hem.focus = focus || null; ctx.rerender(); };
    const back = make('button', 'cam-tkv-back');
    back.type = 'button';
    back.append(icon('back', 'cam-tkv-icon', 18), make('span', null, 'Takes'));
    back.addEventListener('click', () => ctx.closeHemeroteca());

    const q = norm(hem.q.replace(/^@/, ''));
    const about = t => [t.title, t.author, ctx.league(t), t.competition === 'premier' ? 'premier league' : '', ctx.verdictOf(t)?.score].join(' ');
    const rows = withStates(ctx.takes.filter(ctx.inSport).filter(t => (hem.ty === 'todos' || kindOf(t, ctx.dated(t)) === hem.ty) && (!q || norm(about(t)).includes(q))), ctx);

    const top = make('header', 'cam-tkv-hem');
    top.append(back, ctx.heading('La Hemeroteca', 'camTakesTitle', null, null, 'h1'), make('p', 'cam-tkv-sub', 'Todo lo que se dijo, y cómo terminó'),
      shelfBlock(ctx, rows, hem.st === 'todos' ? '' : hem.st, key => change({ st: key || 'todos' }, key ? '.cam-tkv-key.is-' + key : '.cam-tkv-key'), 'hit'));

    const filters = make('div', 'cam-tkv-filters');
    const search = make('label', 'cam-tkv-search');
    const input = make('input');
    input.type = 'search'; input.id = 'camTkvSearch';
    input.placeholder = 'Busca un equipo, jugador o @usuario';
    input.setAttribute('aria-label', 'Buscar en la Hemeroteca');
    input.autocomplete = 'off';
    input.value = hem.q;
    input.addEventListener('input', () => change({ q: input.value }, '#camTkvSearch'));
    const glass = make('span', 'cam-tkv-search-go');
    glass.append(icon('search', 'cam-tkv-icon', 20));
    search.append(input, glass);
    filters.append(search,
      choices('Deporte', [['todo', 'Todo'], ['nfl', 'NFL'], ['futbol', 'Fútbol'], ['otros', 'Otros']], k => ctx.sport === k, k => { hem.page = 0; hem.focus = '.cam-tk-chip[aria-pressed="true"]'; ctx.setSport(k); }, 'cam-tk-chips'),
      choices('Tipo de Take', KINDS, k => hem.ty === k, k => change({ ty: hem.ty === k ? 'todos' : k }, '.cam-tkv-type[data-key="' + k + '"]'), 'cam-tkv-types'));

    let list = rows.filter(([, s]) => hem.st === 'todos' || s === hem.st);
    const share = t => { const { up, down } = ctx.votes(t); return up + down ? up / (up + down) : 2; };
    if (hem.or === 'com') { countFor(list.map(([t]) => t), ctx); list = list.slice().sort((a, b) => (ctx.replies.get(String(b[0].id)) || 0) - (ctx.replies.get(String(a[0].id)) || 0)); }
    if (hem.or === 'val') list = list.slice().sort((a, b) => share(a[0]) - share(b[0]));
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    hem.page = Math.min(hem.page, pages - 1);
    const shown = list.slice(hem.page * PER_PAGE, hem.page * PER_PAGE + PER_PAGE);
    countFor(shown.map(([t]) => t), ctx);

    const results = make('section', 'cam-tkv-results');
    results.setAttribute('aria-labelledby', 'camTkvCount');
    const head = ctx.heading(list.length + (list.length === 1 ? ' Take' : ' Takes'), 'camTkvCount');
    const hits = list.filter(([, s]) => s === 'hit').length, misses = list.filter(([, s]) => s === 'miss').length;
    if (hem.st === 'todos' && hits + misses) head.append(make('span', 'cam-tkv-results-sub', hits + (hits === 1 ? ' se cumplió' : ' se cumplieron') + ' · ' + misses + ' no'));
    const ticket = make('article', 'cam-tk-ticket');
    ticket.append(tabs('Orden', [['rec', 'Recientes'], ['com', 'Más comentados'], ['val', 'Más valientes']], hem.or, key => change({ or: key }, '.cam-tkv-results .cam-tk-tabs [aria-pressed="true"]')));
    if (!shown.length) {
      const nothing = ctx.sport === 'otros' && !hem.q && hem.ty === 'todos' && hem.st === 'todos';
      const empty = make('div', 'cam-tkv-empty');
      empty.append(make('p', null, nothing ? 'Aquí todavía nadie ha dicho nada. El primero que lo diga se queda con la fecha.' : 'Nada con esos filtros.'));
      const b = make('button', 'cam-tk-link', nothing ? 'Publicar mi Take ›' : 'Quitar filtros ›');
      b.type = 'button';
      b.addEventListener('click', () => {
        if (nothing) { ctx.publish(); return; }
        Object.assign(hem, { st: 'todos', ty: 'todos', q: '', page: 0 });
        ctx.setSport('todo');
      });
      empty.append(b);
      ticket.append(empty);
    } else {
      const ol = make('ol', 'cam-tkv-list');
      for (const [t, st] of shown) { const li = make('li'); li.append(listItem(t, st, ctx)); ol.append(li); }
      ticket.append(ol);
    }
    if (pages > 1) {
      const pager = make('nav', 'cam-tkv-pager');
      pager.setAttribute('aria-label', 'Páginas de la Hemeroteca');
      const go = (step, text, off) => {
        const b = make('button', 'cam-tk-link', text);
        b.type = 'button'; b.disabled = off;
        b.addEventListener('click', () => { hem.page = Math.max(0, Math.min(pages - 1, hem.page + step)); ctx.rerender(); document.getElementById('camTkvCount')?.scrollIntoView({ block: 'start' }); });
        return b;
      };
      pager.append(go(-1, '‹ Anteriores', hem.page === 0), make('span', null, (hem.page + 1) + ' de ' + pages), go(1, 'Siguientes ›', hem.page >= pages - 1));
      ticket.append(pager);
    }
    results.append(head, ticket);
    if (hem.focus) {
      const target = hem.focus;
      hem.focus = null;
      queueMicrotask(() => {
        const el = document.querySelector('#camTakesPage ' + target);
        if (!el) return;
        el.focus({ preventScroll: true });
        if (el.id === 'camTkvSearch') { const n = el.value.length; try { el.setSelectionRange(n, n); } catch {} }
      });
    }
    return [top, filters, results, salon(ctx, ctx.takes.filter(ctx.inSport))];
  }
  function preset(options = {}) {
    Object.assign(hem, { st: options.st || 'todos', ty: 'todos', or: options.or || 'rec', q: '', page: 0 });
    Object.assign(shelf, { id: null, x: 0 });
  }

  // ---------- Dentro de un Take (ventana de conversación) ----------
  let lastCtx = null;
  let verdictCache = null;
  async function verdictFor(take) {
    const known = lastCtx?.verdictOf?.(take);
    if (known) return known;
    if (!verdictCache) {
      const c = client();
      if (!c) return null;
      verdictCache = Promise.resolve(c.rpc('ae_public_take_verdicts')).then(r => new Map((r && !r.error ? r.data || [] : []).map(v => [String(v.take_id), v]))).catch(() => new Map());
    }
    const map = await verdictCache;
    return map.get(String(take.id)) || null;
  }
  function decidesFallback(t) {
    const m = /\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i.exec(spanish(t));
    if (!m) return null;
    const created = new Date(t.created_at);
    const month = MONTH_NAMES.indexOf(m[2].toLowerCase());
    let year = Number.isFinite(created.getTime()) ? created.getFullYear() : new Date().getFullYear();
    if (Number.isFinite(created.getTime()) && month < created.getMonth() - 1) year += 1;
    return new Date(year, month, Number(m[1]));
  }
  // Pone (o quita) arriba de la conversación el marcador sellado del Take.
  async function decorate(dialog, take) {
    if (!dialog || !take?.id) return;
    const clear = () => { for (const n of dialog.querySelectorAll('#camTvSeal, .cam-tv-seal-you')) n.remove(); };
    clear();
    delete dialog.dataset.sealed;
    const v = await verdictFor(take);
    const body = dialog.querySelector('.cam-tv-body'), title = dialog.querySelector('#camTvVerdictTitle');
    if (!v?.outcome || !body || !title || dialog.dataset.takeId !== String(take.id)) return;
    const kind = v.outcome === 'hit' ? 'hit' : 'miss';
    const ctx = {
      verdictOf: () => v, decides: t => lastCtx?.decides?.(t) || decidesFallback(t),
      league: t => lastCtx?.league?.(t) || window.aeTakeReplies?.leagueName?.(t.competition) || (t.sport === 'nfl' ? 'NFL' : 'Fútbol'),
      votes: t => ({ up: Math.max(0, Number(t.upvotes) || 0), down: Math.max(0, Number(t.downvotes) || 0) })
    };
    const render = () => {
      if (dialog.dataset.takeId !== String(take.id)) return;
      clear();
      // El marcador abre el boleto, encima del Take.
      const box = make('div', 'cam-tv-seal is-' + kind);
      box.id = 'camTvSeal';
      const d = ctx.decides(take);
      box.append(make('p', 'cam-tv-seal-state', kind === 'hit' ? '✓ Se cumplió' : '✕ No se cumplió'));
      box.append(make('p', 'cam-tv-seal-kicker', [ctx.league(take), d ? (DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]).toLowerCase() : '', 'Final'].filter(Boolean).join(' · ')));
      const p = plaque(take, kind, ctx, true, 54);
      // Sin dos equipos ni marcador, la línea de arriba ya lo dice todo.
      if (v.score || !p.querySelector('.cam-tkv-solo')) box.append(p);
      body.prepend(box);
      // En el papel, en vez de votar, cómo quedó la votación (la barra es la de siempre).
      const { up, down } = ctx.votes(take);
      const total = up + down;
      const signed = up + ' de ' + total + (up === 1 ? ' lo firmó' : ' lo firmaron');
      if (kind === 'hit' && total && up * 2 <= total) title.textContent = 'Laurel · solo ' + signed;
      else if (kind === 'miss' && total && up * 2 > total) title.textContent = 'Columna caída · ' + signed;
      else title.textContent = total ? signed.charAt(0).toUpperCase() + signed.slice(1) : 'Nadie votó antes del partido';
      // Cómo quedaste tú. Solo lo ve quien votó.
      const you = { hit: { '1': 'Lo firmaste y pasó. Lo viste venir.', '-1': 'Dijiste «Burrada»… y pasó. Te toca ser el burro.' },
        miss: { '1': 'La firmaste tú, y era una burrada.', '-1': 'Dijiste «Burrada» y tenías razón.' } }[kind][String(Number(take.my_vote) || 0)];
      if (you) title.after(make('p', 'cam-tv-seal-you', you));
      dialog.dataset.sealed = kind;
      const text = dialog.querySelector('#aeDiscussionText');
      if (text && !text.value) text.placeholder = '¿Lo viste venir? Cuéntalo…';
    };
    render();
    if (!ensureTeams(render)) { /* al llegar los escudos se vuelve a pintar */ }
  }

  // Tras un voto o un comentario nuevo, «Se está debatiendo» vuelve a leer lo último que se dijo.
  document.addEventListener('ae:takes-updated', () => talks.clear());

  window.camTakesVitrina = Object.freeze({
    shortTitle,
    isSeason: t => SEASON.test(spanish(t)),   // «Jala la cuerda» (cam-cuerda.js)
    rows: ctx => { lastCtx = ctx; return rows(ctx); },
    debates: ctx => { lastCtx = ctx; return debates(ctx); },
    entry: ctx => { lastCtx = ctx; return entry(ctx); },
    hemeroteca: ctx => { lastCtx = ctx; return hemeroteca(ctx); },
    preset, decorate,
    book,   // un libro del estante: también en el perfil (cam-takes-perfil.js)
    _test: { matchup, kindOf, spineName, shortTitle, excerpt, scan, parseScore, footballIndex, nflIndex, hem }
  });
})();
