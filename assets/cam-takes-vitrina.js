/* CAM SPORTS · Takes más visuales y «La Hemeroteca» (21 dic 2026, pedido de Eduard).
   Diseño aprobado en el lienzo «Takes: tarjeta nueva y La Hemeroteca».

   · Tarjeta: arriba el partido (escudos de la quiniela y marcador grande, o «VS» y la
     fecha si aún se juega) con el sello estampado en la esquina; después el autor, el
     Take sin la fecha del título, dos líneas de su argumento, los votos en puntos (uno
     por persona; llenos = le creyeron) y «Leer y comentar ›». Lo de admin va en «⋯».
   · Filas en carrusel con estandarte: Laureles y Columnas caídas; «Se está debatiendo» al final.
   · La Hemeroteca: todos los Takes con buscador, cuatro cifras que filtran (se
     cumplieron, no, en juego, falta veredicto), deporte, tipo de Take y orden; el
     Salón (laurel del mes y Takes históricos) y la lista por páginas.
   · Dentro de un Take (ventana de conversación): marcador sellado arriba y, en cada
     comentario, con quién iba quien lo escribe (ae_take_comment_sides).

   Los escudos salen de los mismos catálogos que la quiniela: NFL_TEAMS (nfl-teams.js)
   y cam_football_teams. Si un escudo no carga, queda la abreviatura del equipo. */
(() => {
  'use strict';
  if (window.camTakesVitrina) return;

  // Laurel (Laureles), columna rota (Columnas caídas) y templo (La Hemeroteca): dibujos de la casa.
  const ART_WREATH = '<path d="M60 108C30 104 8 78 16 26" fill="none" stroke="currentColor" stroke-width="2"></path><ellipse cx="52.8" cy="100.9" rx="7.5" ry="2.9" transform="rotate(-125 52.8 100.9)"></ellipse><ellipse cx="49.7" cy="111.4" rx="7.5" ry="2.9" transform="rotate(-201 49.7 111.4)"></ellipse><ellipse cx="45.6" cy="98.0" rx="7.5" ry="2.9" transform="rotate(-115 45.6 98.0)"></ellipse><ellipse cx="40.7" cy="107.8" rx="7.5" ry="2.9" transform="rotate(-191 40.7 107.8)"></ellipse><ellipse cx="39.1" cy="94.0" rx="7.5" ry="2.9" transform="rotate(-105 39.1 94.0)"></ellipse><ellipse cx="32.4" cy="102.7" rx="7.5" ry="2.9" transform="rotate(-181 32.4 102.7)"></ellipse><ellipse cx="33.3" cy="88.7" rx="7.5" ry="2.9" transform="rotate(-94 33.3 88.7)"></ellipse><ellipse cx="25.2" cy="96.1" rx="7.5" ry="2.9" transform="rotate(-170 25.2 96.1)"></ellipse><ellipse cx="28.4" cy="82.1" rx="7.5" ry="2.9" transform="rotate(-83 28.4 82.1)"></ellipse><ellipse cx="19.1" cy="87.9" rx="7.5" ry="2.9" transform="rotate(-159 19.1 87.9)"></ellipse><ellipse cx="24.5" cy="74.2" rx="7.5" ry="2.9" transform="rotate(-73 24.5 74.2)"></ellipse><ellipse cx="14.3" cy="78.2" rx="7.5" ry="2.9" transform="rotate(-149 14.3 78.2)"></ellipse><ellipse cx="21.7" cy="64.7" rx="7.5" ry="2.9" transform="rotate(-64 21.7 64.7)"></ellipse><ellipse cx="10.9" cy="67.1" rx="7.5" ry="2.9" transform="rotate(-140 10.9 67.1)"></ellipse><ellipse cx="20.1" cy="53.7" rx="7.5" ry="2.9" transform="rotate(-56 20.1 53.7)"></ellipse><ellipse cx="9.1" cy="54.5" rx="7.5" ry="2.9" transform="rotate(-132 9.1 54.5)"></ellipse><ellipse cx="20.0" cy="41.1" rx="7.5" ry="2.9" transform="rotate(-49 20.0 41.1)"></ellipse><ellipse cx="9.0" cy="40.6" rx="7.5" ry="2.9" transform="rotate(-125 9.0 40.6)"></ellipse><ellipse cx="16.0" cy="21.0" rx="2.8" ry="7" transform="rotate(18 16.0 21.0)"></ellipse><path d="M60 108C90 104 112 78 104 26" fill="none" stroke="currentColor" stroke-width="2"></path><ellipse cx="70.3" cy="111.4" rx="7.5" ry="2.9" transform="rotate(21 70.3 111.4)"></ellipse><ellipse cx="67.2" cy="100.9" rx="7.5" ry="2.9" transform="rotate(-55 67.2 100.9)"></ellipse><ellipse cx="79.3" cy="107.8" rx="7.5" ry="2.9" transform="rotate(11 79.3 107.8)"></ellipse><ellipse cx="74.4" cy="98.0" rx="7.5" ry="2.9" transform="rotate(-65 74.4 98.0)"></ellipse><ellipse cx="87.6" cy="102.7" rx="7.5" ry="2.9" transform="rotate(1 87.6 102.7)"></ellipse><ellipse cx="80.9" cy="94.0" rx="7.5" ry="2.9" transform="rotate(-75 80.9 94.0)"></ellipse><ellipse cx="94.8" cy="96.1" rx="7.5" ry="2.9" transform="rotate(-10 94.8 96.1)"></ellipse><ellipse cx="86.7" cy="88.7" rx="7.5" ry="2.9" transform="rotate(-86 86.7 88.7)"></ellipse><ellipse cx="100.9" cy="87.9" rx="7.5" ry="2.9" transform="rotate(-21 100.9 87.9)"></ellipse><ellipse cx="91.6" cy="82.1" rx="7.5" ry="2.9" transform="rotate(-97 91.6 82.1)"></ellipse><ellipse cx="105.7" cy="78.2" rx="7.5" ry="2.9" transform="rotate(-31 105.7 78.2)"></ellipse><ellipse cx="95.5" cy="74.2" rx="7.5" ry="2.9" transform="rotate(-107 95.5 74.2)"></ellipse><ellipse cx="109.1" cy="67.1" rx="7.5" ry="2.9" transform="rotate(-40 109.1 67.1)"></ellipse><ellipse cx="98.3" cy="64.7" rx="7.5" ry="2.9" transform="rotate(-116 98.3 64.7)"></ellipse><ellipse cx="110.9" cy="54.5" rx="7.5" ry="2.9" transform="rotate(-48 110.9 54.5)"></ellipse><ellipse cx="99.9" cy="53.7" rx="7.5" ry="2.9" transform="rotate(-124 99.9 53.7)"></ellipse><ellipse cx="111.0" cy="40.6" rx="7.5" ry="2.9" transform="rotate(-55 111.0 40.6)"></ellipse><ellipse cx="100.0" cy="41.1" rx="7.5" ry="2.9" transform="rotate(-131 100.0 41.1)"></ellipse><ellipse cx="104.0" cy="21.0" rx="2.8" ry="7" transform="rotate(-18 104.0 21.0)"></ellipse>';
  const ART_COLUMN = '<path d="M34 14h52v8H34zM40 22h40v6H40z"></path><path d="M44 28v24l7 5 6-5 6 6 7-4 6 3V28"></path><path d="M52 32v18M60 32v16M68 32v18"></path><path d="M43 70l7-3 6 5 7-6 6 4 7-3v37H43z" transform="rotate(4 60 88)"></path><path d="M52 76v26M60 74v28M68 76v26" transform="rotate(4 60 88)"></path><path d="M30 106h60v7H30z"></path><path d="M92 96l11-3 3 10-11 3z"></path>';
  const ART_TEMPLE = '<path d="M20 38L100 8l80 30z"></path><path d="M88 28h24"></path><path d="M24 38h152v12H24z"></path><path d="M34 50h18v44H34z"></path><path d="M40 54v36M46 54v36"></path><path d="M70 50h18v44H70z"></path><path d="M76 54v36M82 54v36"></path><path d="M106 50h18v44H106z"></path><path d="M112 54v36M118 54v36"></path><path d="M142 50h18v44H142z"></path><path d="M148 54v36M154 54v36"></path><path d="M22 94h156v7H22zM14 101h172v7H14z"></path>';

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
    hourglass: '<path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9"/>',
    scale: '<path d="M12 4v16M7 20h10M4 7h16M7 7l-3 6a3 3 0 0 0 6 0zM17 7l-3 6a3 3 0 0 0 6 0z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3.5 4M16 6h3a3 3 0 0 1-3.5 4M12 13v4M8 20h8M9.5 17h5"/>',
    goal: '<path d="M3 18V7h18v11M3 7l3 3h12l3-3M6 10v8M18 10v8M10 10v8M14 10v8M6 14h12"/>',
    shirt: '<path d="M8.5 4L4 6.5l2 4 2-1V20h8V9.5l2 1 2-4L15.5 4c-.5 1.6-1.8 2.5-3.5 2.5S9 5.6 8.5 4z"/>',
    calendar: '<path d="M4.5 6h15v14h-15zM4.5 10h15M9 4v4M15 4v4"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    dots: '<circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
    nfl: '<ellipse cx="12" cy="12" rx="9.5" ry="5.6" transform="rotate(-40 12 12)"/><path d="M9.6 14.4l4.8-4.8M10.4 11.2l2.4 2.4M11.8 9.8l2.4 2.4"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7.6l3.6 2.6-1.4 4.2H9.8l-1.4-4.2z"/>'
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
  const shortTitle = t => String(t.title || 'Take').replace(DATE_TAIL, '').trim() || String(t.title || 'Take');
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
  const SEASON = /temporada|super ?bowl|\bmvp\b|\bafc\b|\bnfc\b|\b\d{4}\/\d{2}\b|m[aá]s lejos|pr[oó]ximos \d+|pr[oó]ximos (?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)|campe[oó]n|descender|el t[ií]tulo/i;
  // (\b no sirve con «á»: los límites de palabra se miran con letras Unicode.)
  const WINNER = /(?:^|[^\p{L}])(?:ganar[aá]n?|vencer[aá]n?|derrotar[aá]n?|empatar[aá]n|ganan|gana|vence)(?=[^\p{L}]|$)/iu;
  function kindOf(t, decides) {
    if (t._kind) return t._kind;
    const title = String(t.title || '');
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
  function stampFor(kind, t, ctx) {
    if (kind === 'hit') return make('span', 'cam-tkv-stamp is-hit', 'Se cumplió');
    if (kind === 'miss') return make('span', 'cam-tkv-stamp is-miss', 'No se cumplió');
    const d = ctx.decides(t);
    if (kind === 'open' && d) return make('span', 'cam-tkv-stamp is-open', 'Se decide el ' + DAYS[d.getDay()].toLowerCase() + ' ' + d.getDate());
    if (kind === 'waiting') return make('span', 'cam-tkv-stamp is-wait', 'Falta veredicto');
    return null;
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
  function voteLine(t, kind, ctx) {
    const { up, down } = ctx.votes(t);
    const total = up + down;
    const pct = total ? Math.round(100 * up / total) : null;
    let text;
    if (!total) text = 'Sin votos aún';
    else if (kind === 'hit') text = (up * 2 <= total ? 'Solo ' : '') + up + ' de ' + total + (up === 1 ? ' le creyó' : ' le creyeron');
    else if (kind === 'miss') text = up + ' de ' + total + (up === 1 ? ' lo creía' : ' lo creían');
    else text = 'El ' + pct + ' % cree que pasa';
    const wrap = make('div', 'cam-tkv-votes');
    const dots = voteDots(up, total);
    if (dots) wrap.append(dots);
    wrap.append(make('span', 'cam-tkv-votes-text', text));
    return wrap;
  }
  // Tarjeta de las filas (21 dic 2026, más baja): escudos de 40 px, título en 2 líneas, sin el
  // extracto y la liga junto al autor solo si la cabeza no la dice ya.
  function card(t, kind, ctx) {
    const card = make('article', 'cam-tkv-card is-' + kind);
    const stamp = stampFor(kind, t, ctx);
    if (stamp) card.append(stamp);
    const head = plaque(t, kind, ctx, false, 40);
    card.append(head);
    const body = make('div', 'cam-tkv-body');
    const by = make('div', 'cam-tkv-by');
    const avatar = make('span', 'cam-tkv-avatar', (t.author || '?').charAt(0).toUpperCase());
    avatar.setAttribute('aria-hidden', 'true');
    by.append(avatar, make('span', 'cam-tkv-author', '@' + (t.author || 'aficionado')));
    if (!head.querySelector('.cam-tkv-solo')) by.append(make('span', 'cam-tkv-league', '· ' + ctx.league(t)));
    const title = make('button', 'cam-tkv-title');
    title.type = 'button';
    title.append(make('span', 'cam-tkv-title-text', shortTitle(t)));
    title.setAttribute('aria-label', 'Abrir Take y conversación: ' + (t.title || 'Take'));
    title.addEventListener('click', () => ctx.openTake(t));
    body.append(by, title, make('span', 'cam-tkv-grow'), voteLine(t, kind, ctx));
    const foot = make('div', 'cam-tkv-foot');
    const n = ctx.replies.get(String(t.id)) || 0;
    const count = make('span', 'cam-tkv-count');
    count.append(icon('comment'));
    if (n) count.append(make('span', null, n));
    count.setAttribute('aria-label', n + (n === 1 ? ' comentario' : ' comentarios'));
    const sealed = kind === 'hit' || kind === 'miss';
    const cta = make('button', 'cam-tkv-cta', n ? 'Leer y comentar ›' : sealed ? '¿Lo viste venir? Comenta ›' : 'Sé el primero en comentar ›');
    cta.type = 'button';
    cta.addEventListener('click', () => ctx.openTake(t, { focusComposer: !n }));
    foot.append(count, cta);
    if (isAdmin()) foot.append(adminMenu(t, sealed, ctx));
    body.append(foot);
    card.append(body);
    return card;
  }

  // ---------- «Se está debatiendo»: lo último que se dijo en la conversación ----------
  // Cada tarjeta enseña el comentario más reciente, quién lo dijo y con quién iba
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
  function miniMatch(t, ctx) {
    const m = matchup(t, ctx.verdictOf(t));
    const box = make('span', 'cam-tkv-mini');
    box.setAttribute('aria-hidden', 'true');
    if (m.home && m.away) box.append(crest(m.home, 30, 'is-mini'), crest(m.away, 30, 'is-mini'));
    else if (m.home) box.append(crest(m.home, 30, 'is-mini'));
    else box.append(icon(t.sport === 'nfl' ? 'nfl' : FOOTBALL_SPORTS.has(String(t.sport || '').toLowerCase()) ? 'ball' : 'debate', 'cam-tkv-mini-icon'));
    return box;
  }
  function talkCard(t, ctx) {
    const id = String(t.id);
    const talk = talks.get(id) || { loading: true };
    const card = make('article', 'cam-tkv-card is-talk');
    const about = make('button', 'cam-tkv-talk-about');
    about.type = 'button';
    about.setAttribute('aria-label', 'Abrir Take y conversación: ' + (t.title || 'Take'));
    about.append(miniMatch(t, ctx), make('span', 'cam-tkv-talk-take', shortTitle(t)));
    about.addEventListener('click', () => ctx.openTake(t));
    card.append(about);
    const say = make('button', 'cam-tkv-talk-say');
    say.type = 'button';
    say.addEventListener('click', () => ctx.openTake(t));
    const c = talk.comment;
    if (c) {
      const text = String(c.body).replace(/\s+/g, ' ').trim();
      say.append(make('span', 'cam-tkv-talk-quote', '«' + (text.length > 170 ? text.slice(0, 167).trimEnd() + '…' : text) + '»'));
      const who = make('span', 'cam-tkv-talk-who');
      const avatar = make('span', 'cam-tkv-avatar', String(c.author || '?').charAt(0).toUpperCase());
      avatar.setAttribute('aria-hidden', 'true');
      who.append(avatar, make('span', 'cam-tkv-author', '@' + (c.author || 'aficionado')));
      // Lo que recuerda algo ya visto no lleva «iba con…»: ahí no se apostaba nada.
      if (ctx.status(t) !== 'memory' && (talk.side === 1 || talk.side === -1)) who.append(make('span', 'cam-tkv-sidepill ' + (talk.side === 1 ? 'is-yes' : 'is-no'), talk.side === 1 ? 'iba con Va a pasar' : 'iba con No va a pasar'));
      say.append(who);
      say.setAttribute('aria-label', 'Leer la conversación: @' + (c.author || 'aficionado') + ' dijo ' + text.slice(0, 120));
    } else if (talk.loading) {
      say.classList.add('is-loading');
      say.setAttribute('aria-label', 'Leer la conversación');
      say.append(make('span', 'cam-tkv-talk-line'), make('span', 'cam-tkv-talk-line is-short'));
    } else {
      say.append(make('span', 'cam-tkv-talk-quote', excerpt(t) ? '«' + excerpt(t) + '»' : 'La conversación está abierta.'));
    }
    card.append(say, make('span', 'cam-tkv-grow'));
    const foot = make('div', 'cam-tkv-foot');
    const n = ctx.replies.get(id) || 0;
    const count = make('span', 'cam-tkv-count');
    count.append(icon('comment'));
    if (n) count.append(make('span', null, n === 1 ? '1 comentario' : n + ' comentarios'));
    const cta = make('button', 'cam-tkv-cta', 'Responder ›');
    cta.type = 'button';
    cta.addEventListener('click', () => ctx.openTake(t, { focusComposer: true }));
    foot.append(count, cta);
    if (isAdmin()) foot.append(adminMenu(t, false, ctx));
    card.append(foot);
    return card;
  }
  function banner(kind, title, sub, ctx) {
    const head = make('div', 'cam-tkv-banner is-' + kind);
    const badge = icon(kind === 'hit' ? 'laurel' : kind === 'miss' ? 'column' : 'debate', 'cam-tkv-badge');
    const words = make('div', 'cam-tkv-banner-text');
    const h = make('h2', 'cam-tkv-banner-title', title);
    h.id = 'camTkv-' + kind;
    words.append(h, make('span', 'cam-tkv-banner-sub', sub));
    const all = make('button', 'cam-tkv-all', 'Ver todos ›');
    all.type = 'button';
    all.setAttribute('aria-label', 'Ver todos en la Hemeroteca: ' + title);
    all.addEventListener('click', () => ctx.openHemeroteca({ st: kind === 'open' ? 'play' : kind }));
    head.append(badge, words, all);
    return head;
  }
  function row(kind, title, sub, items, ctx) {
    if (!items.length) return null;
    const box = make('section', 'cam-tkv-row is-' + kind);
    box.setAttribute('aria-labelledby', 'camTkv-' + kind);
    const track = make('div', 'cam-tkv-track');
    track.setAttribute('role', 'list');
    for (const t of items) {
      const item = make('div', 'cam-tkv-slot');
      item.setAttribute('role', 'listitem');
      item.append(kind === 'open' ? talkCard(t, ctx) : card(t, kind, ctx));
      track.append(item);
    }
    box.append(banner(kind, title, sub, ctx), track);
    return box;
  }

  // ---------- Página Takes: filas y entrada a la Hemeroteca ----------
  function rows(ctx) {
    ensureTeams(ctx.rerender);
    const takes = ctx.takes.filter(ctx.inSport);
    const sealed = takes.filter(t => ctx.status(t) === 'sealed');
    const pct = t => { const { up, down } = ctx.votes(t); return up + down ? up / (up + down) : null; };
    const laurels = sealed.filter(t => ctx.verdictOf(t).outcome === 'hit' && (pct(t) ?? 0) < .5).sort((a, b) => (pct(a) ?? .5) - (pct(b) ?? .5)).slice(0, 6);
    const fallen = sealed.filter(t => ctx.verdictOf(t).outcome === 'miss' && (pct(t) ?? 0) >= .5).sort((a, b) => (pct(b) ?? .5) - (pct(a) ?? .5)).slice(0, 6);
    const open = takes.filter(t => ctx.status(t) === 'open');
    countFor([...open, ...laurels, ...fallen], ctx);
    return [
      row('hit', 'Laureles', 'nadie le creyó y pasó', laurels, ctx),
      row('miss', 'Columnas caídas', 'todos lo creían y no pasó', fallen, ctx)
    ].filter(Boolean);
  }
  // «Se está debatiendo» va al final de la página de Takes (21 dic 2026, pedido de Eduard).
  function debates(ctx) {
    const takes = ctx.takes.filter(ctx.inSport);
    const open = takes.filter(t => ['open', 'memory'].includes(ctx.status(t)));
    countFor(open, ctx);
    const time = t => ctx.decides(t)?.getTime() ?? Infinity;
    const debate = open.filter(t => (ctx.replies.get(String(t.id)) || 0) > 0)
      .sort((a, b) => (ctx.replies.get(String(b.id)) || 0) - (ctx.replies.get(String(a.id)) || 0) || time(a) - time(b)).slice(0, 4);
    loadTalks(debate, ctx);
    return row('open', 'Se está debatiendo', 'los más comentados', debate, ctx);
  }
  function entry(ctx) {
    const takes = ctx.takes.filter(ctx.inSport);
    let hit = 0, miss = 0, play = 0;
    // Las mismas cuentas que las cifras de la Hemeroteca.
    for (const t of takes) {
      const s = stateOf(t, ctx);
      if (s === 'hit') hit++; else if (s === 'miss') miss++; else if (s === 'play') play++;
    }
    const box = make('section', 'cam-tkv-entry');
    box.setAttribute('aria-labelledby', 'camTkvEntryTitle');
    box.append(art(ART_TEMPLE, '0 0 200 120', 'cam-tkv-temple', { sw: 2.2 }));
    box.append(make('p', 'cam-tkv-kicker', 'La Hemeroteca'));
    const h = make('h2', 'cam-tkv-entry-title', 'Todo lo que se dijo, y cómo terminó.');
    h.id = 'camTkvEntryTitle';
    box.append(h);
    const stats = make('div', 'cam-tkv-entry-stats');
    for (const [n, label, cls] of [[hit, hit === 1 ? 'se cumplió' : 'se cumplieron', 'is-hit'], [miss, 'no', 'is-miss'], [play, 'en juego', 'is-open']]) {
      const s = make('div', 'cam-tkv-entry-stat ' + cls);
      s.append(make('strong', null, n), make('span', null, label));
      stats.append(s);
    }
    // El veredicto (antes un bloque suelto bajo el mazo): cuántas veces acertó la mayoría.
    const counted = takes.filter(t => {
      if (ctx.status(t) !== 'sealed') return false;
      const { up, down } = ctx.votes(t);
      return up !== down;
    });
    const right = counted.filter(t => { const { up, down } = ctx.votes(t); return (up > down) === (ctx.verdictOf(t).outcome === 'hit'); }).length;
    const note = counted.length ? make('p', 'cam-tkv-entry-note') : null;
    if (note) note.append('La mayoría acertó ', make('b', null, right + ' de ' + counted.length), right === counted.length ? '. ¿Te atreves a llevarle la contraria?' : '. Por eso vale la pena decirlo antes que nadie.');
    const go = make('button', 'cam-tkv-entry-go', 'Abrir la Hemeroteca ›');
    go.type = 'button';
    go.addEventListener('click', () => ctx.openHemeroteca({}));
    box.append(stats);
    if (note) box.append(note);
    box.append(go);
    return box;
  }

  // ---------- La Hemeroteca ----------
  const hem = { st: 'todos', ty: 'todos', or: 'rec', q: '', page: 0, focusSearch: false };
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
    if (s === 'open') return ctx.decides(t) || SEASON.test(String(t.title || '')) ? 'play' : 'debate';
    if (s === 'waiting') return 'wait';
    if (s === 'memory') return 'debate';
    return SEASON.test(String(t.title || '')) ? 'play' : 'debate';
  }
  const STATE_LABEL = { hit: 'Se cumplió', miss: 'No se cumplió', play: 'En juego', wait: 'Falta veredicto', debate: 'Debate' };
  function chip(label, on, onClick, iconName) {
    const b = make('button', 'cam-tkv-chip');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(on));
    if (iconName) b.append(icon(iconName));
    b.append(make('span', null, label));
    b.addEventListener('click', onClick);
    return b;
  }
  function group(label, children, cls) {
    const g = make('div', 'cam-tkv-group' + (cls ? ' ' + cls : ''));
    const l = make('p', 'cam-tkv-group-label', label);
    const id = 'camTkvG' + Math.random().toString(36).slice(2, 8);
    l.id = id;
    const list = make('div', 'cam-tkv-group-items');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-labelledby', id);
    list.append(...children);
    g.append(l, list);
    return g;
  }
  function tile(t, st, ctx) {
    const box = make('span', 'cam-tkv-tile is-' + st);
    box.setAttribute('aria-hidden', 'true');
    const v = ctx.verdictOf(t);
    const d = ctx.decides(t);
    const m = v?.score ? matchup(t, v) : null;
    if (m && m.hs != null) {
      for (const [team, goals] of [[m.home, m.hs], [m.away, m.as]]) {
        const line = make('span', 'cam-tkv-tile-line');
        line.append(crest(team, 18, 'is-mini'), make('span', 'cam-tkv-tile-abbr', team.abbr), make('b', null, goals));
        box.append(line);
      }
    } else if (d) {
      box.append(make('span', 'cam-tkv-tile-small', DAYS[d.getDay()]), make('strong', 'cam-tkv-tile-day', d.getDate()), make('span', 'cam-tkv-tile-small', MONTHS[d.getMonth()]));
    } else if (st === 'play') {
      box.append(icon('trophy', 'cam-tkv-tile-icon'), make('span', 'cam-tkv-tile-small', 'Temporada'));
    } else {
      box.append(icon('debate', 'cam-tkv-tile-icon'), make('span', 'cam-tkv-tile-small', 'Debate'));
    }
    return box;
  }
  const PCT_TEXT = { hit: ' % le creyó', miss: ' % lo creía', play: ' % cree que pasa', wait: ' % cree que pasó', debate: ' % de acuerdo' };
  function listItem(t, st, ctx) {
    const b = make('button', 'cam-tkv-item is-' + st);
    b.type = 'button';
    b.setAttribute('aria-label', STATE_LABEL[st] + ': ' + (t.title || 'Take') + '. Abrir Take y conversación');
    b.addEventListener('click', () => ctx.openTake(t));
    const main = make('span', 'cam-tkv-item-main');
    const top = make('span', 'cam-tkv-item-top');
    top.append(make('span', 'cam-tkv-pill is-' + st, STATE_LABEL[st]), make('span', 'cam-tkv-item-league', ctx.league(t)));
    const { up, down } = ctx.votes(t);
    const total = up + down;
    const meta = make('span', 'cam-tkv-item-meta');
    const words = make('span', 'cam-tkv-item-words', (total ? Math.round(100 * up / total) + PCT_TEXT[st] : 'sin votos') + ' · @' + (t.author || 'aficionado'));
    const n = ctx.replies.get(String(t.id));
    const count = make('span', 'cam-tkv-count');
    count.append(icon('comment'));
    if (n) count.append(make('span', null, n));
    meta.append(words, count);
    main.append(top, make('span', 'cam-tkv-item-title', shortTitle(t)), meta);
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
    const head = make('div', 'cam-tkv-salon-head');
    head.append(icon('laurel'));
    const h = make('h2', 'cam-tkv-kicker', 'El Salón');
    h.id = 'camTkvSalon';
    head.append(h);
    box.append(head);
    const best = laurelOfMonth(ctx, takes);
    if (best) {
      const t = best.t;
      const b = make('button', 'cam-tkv-laurel');
      b.type = 'button';
      b.setAttribute('aria-label', 'Laurel de ' + best.month + ': ' + (t.title || 'Take') + '. Abrir Take');
      b.addEventListener('click', () => ctx.openTake(t));
      b.append(make('span', 'cam-tkv-laurel-kicker', 'Laurel de ' + best.month + ' · el más valiente'));
      const p = plaque(t, 'hit', ctx);
      p.classList.add('is-flat');
      b.append(p, make('span', 'cam-tkv-laurel-title', shortTitle(t)));
      const { up, down } = ctx.votes(t);
      b.append(make('span', 'cam-tkv-laurel-meta', (up + down ? 'Solo ' + up + ' de ' + (up + down) + (up === 1 ? ' le creyó' : ' le creyeron') : 'Nadie votó') + ' · @' + (t.author || 'aficionado')));
      box.append(b);
    }
    const pair = make('div', 'cam-tkv-historic');
    for (const [sport, label] of [['nfl', 'NFL'], ['football', 'Fútbol']]) {
      const chosen = historic.data[sport];
      const cell = chosen ? make('button', 'cam-tkv-historic-cell is-chosen') : make('div', 'cam-tkv-historic-cell');
      if (chosen) {
        cell.type = 'button';
        const full = ctx.takes.find(x => String(x.id) === String(chosen.id)) || chosen;
        cell.addEventListener('click', () => ctx.openTake(full));
      }
      cell.append(icon('column'), make('span', 'cam-tkv-historic-label', 'Take histórico · ' + label),
        make('span', 'cam-tkv-historic-title', chosen ? shortTitle(chosen) : 'Aún sin elegir'));
      pair.append(cell);
    }
    box.append(pair, make('p', 'cam-tkv-note', 'El laurel del mes sale solo: el acierto que menos gente creía. Los históricos los eligen los admins.'));
    return box;
  }
  function hemeroteca(ctx) {
    ensureTeams(ctx.rerender);
    const nodes = [];
    const top = make('div', 'cam-tkv-hem-top');
    const back = make('button', 'cam-tkv-back');
    back.type = 'button';
    back.append(icon('back'), make('span', null, 'Takes'));
    back.addEventListener('click', () => ctx.closeHemeroteca());
    top.append(back);
    nodes.push(top);

    const hero = make('header', 'cam-tkv-hero');
    hero.append(art(ART_TEMPLE, '0 0 200 120', 'cam-tkv-temple', { sw: 2.2 }), make('p', 'cam-tkv-kicker', 'Takes históricos'));
    const h1 = make('h1', 'cam-tkv-hero-title', 'La Hemeroteca');
    h1.id = 'camTakesTitle';
    hero.append(h1, make('p', 'cam-tkv-hero-sub', 'Todo lo que se dijo en CAM Sports, y cómo terminó.'));
    nodes.push(hero);

    const search = make('label', 'cam-tkv-search');
    search.append(icon('search'));
    const input = make('input');
    input.type = 'search'; input.id = 'camTkvSearch';
    input.placeholder = 'Busca un equipo, jugador o @usuario';
    input.setAttribute('aria-label', 'Buscar en la Hemeroteca');
    input.autocomplete = 'off';
    input.value = hem.q;
    input.addEventListener('input', () => { hem.q = input.value; hem.page = 0; hem.focusSearch = true; ctx.rerender(); });
    search.append(input);
    nodes.push(search);

    const q = norm(hem.q.replace(/^@/, ''));
    const base = ctx.takes.filter(ctx.inSport).filter(t => (hem.ty === 'todos' || kindOf(t, ctx.decides(t)) === hem.ty)
      && (!q || norm([t.title, t.author, ctx.league(t), ctx.verdictOf(t)?.score].join(' ')).includes(q)));
    const withState = base.map(t => [t, stateOf(t, ctx)]);

    const stats = make('div', 'cam-tkv-stats');
    for (const [key, label, ic] of [['hit', 'Se cumplieron', 'laurel'], ['miss', 'No se cumplieron', 'column'], ['play', 'En juego', 'hourglass'], ['wait', 'Falta veredicto', 'scale']]) {
      const n = withState.filter(([, s]) => s === key).length;
      const b = make('button', 'cam-tkv-stat is-' + key);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(hem.st === key));
      const line = make('span', 'cam-tkv-stat-top');
      line.append(icon(ic), make('strong', null, n));
      b.append(line, make('span', 'cam-tkv-stat-label', label));
      b.addEventListener('click', () => { hem.st = hem.st === key ? 'todos' : key; hem.page = 0; ctx.rerender(); });
      stats.append(b);
    }
    nodes.push(group('Cómo terminó · toca para filtrar', [stats], 'is-stats'));

    nodes.push(group('Deporte', [['todo', 'Todo', null], ['nfl', 'NFL', 'nfl'], ['futbol', 'Fútbol', 'ball'], ['otros', 'Otros', null]].map(([k, l, ic]) =>
      chip(l, ctx.sport === k, () => { hem.page = 0; ctx.setSport(k); }, ic)), 'is-chips'));
    nodes.push(group('Tipo de Take', [['quien', 'Quién gana', 'trophy'], ['goles', 'Goles y puntos', 'goal'], ['jugador', 'Jugador', 'shirt'], ['temporada', 'Temporada', 'calendar'], ['debate', 'Debate', 'debate']].map(([k, l, ic]) => {
      const b = make('button', 'cam-tkv-type');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(hem.ty === k));
      b.append(icon(ic), make('span', null, l));
      b.addEventListener('click', () => { hem.ty = hem.ty === k ? 'todos' : k; hem.page = 0; ctx.rerender(); });
      return b;
    }), 'is-types'));
    nodes.push(group('Ordenar', [['rec', 'Recientes'], ['com', 'Más comentados'], ['val', 'Más valientes']].map(([k, l]) =>
      chip(l, hem.or === k, () => { hem.or = k; hem.page = 0; ctx.rerender(); })), 'is-chips'));

    nodes.push(salon(ctx, ctx.takes.filter(ctx.inSport)));

    let list = withState.filter(([, s]) => hem.st === 'todos' || s === hem.st);
    const share = t => { const { up, down } = ctx.votes(t); return up + down ? up / (up + down) : 2; };
    if (hem.or === 'com') { countFor(list.map(([t]) => t), ctx); list = list.slice().sort((a, b) => (ctx.replies.get(String(b[0].id)) || 0) - (ctx.replies.get(String(a[0].id)) || 0)); }
    if (hem.or === 'val') list = list.slice().sort((a, b) => share(a[0]) - share(b[0]));
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    hem.page = Math.min(hem.page, pages - 1);
    const shown = list.slice(hem.page * PER_PAGE, hem.page * PER_PAGE + PER_PAGE);
    countFor(shown.map(([t]) => t), ctx);

    const results = make('section', 'cam-tkv-results');
    results.setAttribute('aria-labelledby', 'camTkvCount');
    const head = make('div', 'cam-tkv-results-head');
    const h2 = make('h2', 'cam-tkv-results-title', list.length + (list.length === 1 ? ' Take' : ' Takes'));
    h2.id = 'camTkvCount';
    const hits = list.filter(([, s]) => s === 'hit').length, misses = list.filter(([, s]) => s === 'miss').length;
    head.append(h2);
    if (hits + misses) head.append(make('span', 'cam-tkv-results-sub', hits + (hits === 1 ? ' se cumplió' : ' se cumplieron') + ' · ' + misses + ' no'));
    results.append(head);
    if (!shown.length) {
      const empty = make('div', 'cam-tkv-empty');
      const nothing = ctx.sport === 'otros' && !hem.q && hem.ty === 'todos' && hem.st === 'todos';
      empty.append(make('p', 'cam-tkv-empty-text', nothing ? 'Aquí todavía nadie ha dicho nada. El primero que lo diga se queda con la fecha.' : 'Nada con esos filtros.'));
      const b = make('button', 'cam-tkv-entry-go', nothing ? 'Publicar mi Take' : 'Quitar filtros');
      b.type = 'button';
      b.addEventListener('click', () => {
        if (nothing) { ctx.publish(); return; }
        Object.assign(hem, { st: 'todos', ty: 'todos', q: '', page: 0 });
        ctx.setSport('todo');
      });
      empty.append(b);
      results.append(empty);
    } else {
      const ol = make('ol', 'cam-tkv-list');
      for (const [t, st] of shown) { const li = make('li'); li.append(listItem(t, st, ctx)); ol.append(li); }
      results.append(ol);
    }
    if (pages > 1) {
      const pager = make('nav', 'cam-tkv-pager');
      pager.setAttribute('aria-label', 'Páginas de la Hemeroteca');
      const prev = make('button', 'cam-tkv-page', '‹ Anteriores');
      const next = make('button', 'cam-tkv-page', 'Siguientes ›');
      prev.type = next.type = 'button';
      prev.disabled = hem.page === 0; next.disabled = hem.page >= pages - 1;
      const go = d => { hem.page = Math.max(0, Math.min(pages - 1, hem.page + d)); ctx.rerender(); document.getElementById('camTkvCount')?.scrollIntoView({ block: 'start' }); };
      prev.addEventListener('click', () => go(-1));
      next.addEventListener('click', () => go(1));
      pager.append(prev, make('span', 'cam-tkv-page-text', (hem.page + 1) + ' de ' + pages), next);
      results.append(pager);
    }
    nodes.push(results);
    if (hem.focusSearch) {
      hem.focusSearch = false;
      setTimeout(() => {
        const el = document.getElementById('camTkvSearch');
        if (el) { el.focus({ preventScroll: true }); const n = el.value.length; try { el.setSelectionRange(n, n); } catch {} }
      }, 0);
    }
    return nodes;
  }
  function preset(options = {}) {
    Object.assign(hem, { st: options.st && options.st !== 'open' ? options.st : options.st === 'open' ? 'play' : 'todos', ty: 'todos', q: '', page: 0 });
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
    const m = /\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i.exec(t.title || '');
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
    const scroll = dialog.querySelector('.cam-tv-scroll');
    dialog.querySelector('#camTvSeal')?.remove();
    delete dialog.dataset.sealed;
    const v = await verdictFor(take);
    if (!v?.outcome || !scroll || dialog.dataset.takeId !== String(take.id)) return;
    const kind = v.outcome === 'hit' ? 'hit' : 'miss';
    const ctx = {
      verdictOf: () => v, decides: t => lastCtx?.decides?.(t) || decidesFallback(t),
      league: t => lastCtx?.league?.(t) || String(t.competition || '') || (t.sport === 'nfl' ? 'NFL' : 'Fútbol'),
      votes: t => ({ up: Math.max(0, Number(t.upvotes) || 0), down: Math.max(0, Number(t.downvotes) || 0) })
    };
    const render = () => {
      if (dialog.dataset.takeId !== String(take.id)) return;
      dialog.querySelector('#camTvSeal')?.remove();
      const box = make('section', 'cam-tv-seal is-' + kind);
      box.id = 'camTvSeal';
      box.setAttribute('aria-label', kind === 'hit' ? 'Se cumplió' : 'No se cumplió');
      box.append(make('span', 'cam-tkv-stamp is-' + kind, kind === 'hit' ? 'Se cumplió' : 'No se cumplió'));
      const p = plaque(take, kind, ctx, true);
      const d = ctx.decides(take);
      p.prepend(make('span', 'cam-tv-seal-kicker', [ctx.league(take), d ? DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] : '', 'Final'].filter(Boolean).join(' · ')));
      box.append(p);
      const { up, down } = ctx.votes(take);
      const total = up + down;
      const line = make('div', 'cam-tv-seal-votes');
      const label = make('p', 'cam-tv-seal-label');
      if (kind === 'hit' && total && up * 2 <= total) label.append(icon('laurel'), make('span', null, 'Laurel · solo ' + up + ' de ' + total + (up === 1 ? ' le creyó' : ' le creyeron')));
      else if (kind === 'miss' && total && up * 2 > total) label.append(icon('column'), make('span', null, 'Columna caída · ' + up + ' de ' + total + (up === 1 ? ' lo creía' : ' lo creían')));
      else label.append(make('span', null, total ? up + ' de ' + total + ' creían que pasaba' : 'Nadie votó antes del partido'));
      line.append(label);
      const dots = voteDots(up, total);
      if (dots) line.append(dots);
      if (total) {
        const legend = make('p', 'cam-tv-seal-legend');
        legend.append(make('span', 'is-yes', 'Va a pasar · ' + up), make('span', 'is-no', 'No va a pasar · ' + down));
        line.append(legend);
      }
      box.append(line);
      scroll.prepend(box);
      dialog.dataset.sealed = kind;
      const text = dialog.querySelector('#aeDiscussionText');
      if (text && !text.value) text.placeholder = '¿Lo viste venir? Cuéntalo…';
    };
    render();
    if (!ensureTeams(render)) { /* al llegar los escudos se vuelve a pintar */ }
  }

  // En la entrada del mazo, el partido comparte la línea de las comillas.
  function deckMatch(t, ctx) {
    lastCtx = ctx;
    ensureTeams(ctx.rerender);
    const { home, away, hs, as } = matchup(t, ctx.verdictOf(t));
    const d = ctx.decides(t);
    if (!home && !d) return null;
    const row = make('span', 'cam-tk-match');
    const badge = team => {
      const mark = crest(team, 29, 'is-mini');
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', team.full || team.name);
      return mark;
    };
    if (home) row.append(badge(home));
    if (away) row.append(make('span', null, hs == null ? 'VS' : hs + '–' + as), badge(away));
    if (d) row.append(make('span', 'cam-tk-when', DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]));
    return row;
  }

  // Tras un voto o un comentario nuevo, «Se está debatiendo» vuelve a leer lo último que se dijo.
  document.addEventListener('ae:takes-updated', () => talks.clear());

  window.camTakesVitrina = Object.freeze({
    deckMatch, shortTitle, miniMatch,
    rows: ctx => { lastCtx = ctx; return rows(ctx); },
    debates: ctx => { lastCtx = ctx; return debates(ctx); },
    entry: ctx => { lastCtx = ctx; return entry(ctx); },
    hemeroteca: ctx => { lastCtx = ctx; return hemeroteca(ctx); },
    preset, decorate,
    _test: { matchup, kindOf, shortTitle, excerpt, scan, parseScore, footballIndex, nflIndex, hem }
  });
})();
