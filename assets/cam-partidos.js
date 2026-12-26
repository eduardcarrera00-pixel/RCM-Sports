/* CAM SPORTS · Los partidos abiertos, para quien no está en NFL ni en Fútbol (26 dic 2026, pedido de Eduard).
   La quiniela solo se carga en su sección. Los Takes (el puente «¿Quién gana?») y los Picks (firmar un
   partido sin captura) necesitan solo esto: qué partidos se pueden elegir, con su momio, y guardar uno.
     · Sin cuenta se piden las mismas lecturas que ya trae preparadas la portada «deportes»
       (docs/carga-rapida.md); con cuenta, solo los partidos abiertos y lo que ya elegiste.
     · Guardar usa la quiniela si ya está en la página, y si no, su misma función del servidor. Sin
       cuenta se queda en el teléfono (cam-sin-cuenta.js). */
(() => {
  'use strict';
  if (window.camPartidos) return;
  const TZ = window.camZona || 'America/Toronto';
  const FRESH = 5 * 60000, MOST = 80;
  const LEAGUES = { nfl: 'NFL', premier: 'Premier League', laliga: 'LaLiga', ligamx: 'Liga MX', champions: 'Champions' };
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const catalog = () => { try { return typeof NFL_TEAMS !== 'undefined' ? NFL_TEAMS : []; } catch { return []; } };
  const quiniela = kind => (kind === 'nfl' ? window.camNflQuiniela : window.camFootballQuiniela) || null;

  /* ---------- Lo que conoce casi todo el mundo ----------
     Sirve para poner delante lo que se entiende sin contexto: en los Takes y al elegir el partido. */
  const CLUBS = ['real madrid', 'barcelona', 'barca', 'atletico', 'manchester city', 'man city', 'city', 'manchester united', 'man utd', 'united', 'arsenal',
    'liverpool', 'chelsea', 'tottenham', 'spurs', 'bayern', 'psg', 'juventus', 'inter', 'milan', 'napoli', 'dortmund', 'america', 'chivas', 'guadalajara',
    'cruz azul', 'tigres', 'pumas', 'monterrey', 'toluca'];
  const NFL = ['arizona', 'cardinals', 'atlanta', 'falcons', 'baltimore', 'ravens', 'buffalo', 'bills', 'carolina', 'panthers', 'chicago', 'bears', 'cincinnati',
    'bengals', 'cleveland', 'browns', 'dallas', 'cowboys', 'denver', 'broncos', 'detroit', 'lions', 'green bay', 'packers', 'houston', 'texans', 'indianapolis',
    'colts', 'jacksonville', 'jaguars', 'kansas city', 'chiefs', 'chargers', 'rams', 'raiders', 'miami', 'dolphins', 'minnesota', 'vikings', 'new england',
    'patriots', 'patriotas', 'saints', 'giants', 'jets', 'philadelphia', 'eagles', 'pittsburgh', 'steelers', 'seattle', 'seahawks', 'san francisco', '49ers',
    'tampa bay', 'buccaneers', 'tennessee', 'titans', 'washington', 'commanders'];
  const PEOPLE = ['messi', 'cristiano', 'mbappe', 'vinicius', 'bellingham', 'lamine', 'yamal', 'haaland', 'raphinha', 'lewandowski', 'pedri', 'saka', 'salah', 'kane',
    'bruno', 'rashford', 'neymar', 'suarez', 'guardiola', 'ancelotti', 'mourinho', 'gilberto mora', 'raul jimenez', 'santi gimenez', 'mahomes', 'kelce', 'josh allen',
    'allen', 'lamar', 'burrow', 'hurts', 'jordan love', 'caleb', 'stroud', 'herbert', 'purdy', 'mccaffrey', 'barkley', 'justin jefferson', 'chase', 'aaron rodgers', 'brady'];
  const FAMOUS = new Set([...CLUBS, ...NFL, ...PEOPLE]), BIG = new Set(CLUBS);
  const plain = text => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  function holds(set, text) {
    const words = plain(text).split(' ');
    for (let i = 0; i < words.length; i++) for (let n = 1; n <= 2 && i + n <= words.length; n++) if (set.has(words.slice(i, i + n).join(' '))) return true;
    return false;
  }
  const known = text => holds(FAMOUS, text);

  /* ---------- Los partidos ---------- */
  const nickname = name => String(name || '').trim().split(/\s+/).pop();
  const odds = value => Number.isFinite(Number(value)) && Math.abs(Number(value)) >= 100 ? Number(value) : null;
  const isOpen = g => g.status === 'scheduled' && g.picks_open === true && g.odds_locked_at != null && Date.parse(g.kickoff) > Date.now();
  const stillOpen = g => g.kickoff > Date.now();
  function shape(kind, g, teams) {
    const side = id => {
      const t = teams.get(String(id)) || {}, full = t.name || String(id);
      return { id: String(id), name: full, short: kind === 'nfl' ? nickname(full) : t.short_name || full,
        abbr: kind === 'nfl' ? String(id) : t.abbreviation || full.slice(0, 3).toUpperCase(), logo: /^https:\/\//i.test(String(t.logo || '')) ? t.logo : '' };
    };
    const home = side(g.home_id), away = side(g.away_id);
    const option = (pick, team, price) => ({ pick, value: kind === 'nfl' ? team.id : pick, label: team ? team.short : 'Empate', name: team ? team.name : 'Empate', odds: odds(price) });
    // Se leen como en su sección: en la NFL, visitante primero; en fútbol, local, empate y visitante.
    const options = kind === 'nfl' ? [option('away', away, g.odds_away), option('home', home, g.odds_home)]
      : [option('home', home, g.odds_home), option('draw', null, g.odds_draw), option('away', away, g.odds_away)];
    return Object.freeze({ key: kind + ':' + g.id, id: String(g.id), kind, sport: kind === 'nfl' ? 'NFL' : 'Fútbol', league: LEAGUES[kind === 'nfl' ? 'nfl' : g.competition] || 'Fútbol',
      at: g.kickoff, kickoff: Date.parse(g.kickoff), home, away, sides: kind === 'nfl' ? [away, home] : [home, away], options, priced: options.every(o => o.odds != null) });
  }

  let cache = null, waiting = null;
  const run = async query => { const r = await query; if (r.error) throw r.error; return r.data || []; };
  const session = async c => { try { return (await c.auth.getSession())?.data?.session?.user || null; } catch { return null; } };
  async function read() {
    const c = client();
    if (!c) throw Error('Sin conexión');
    const user = await session(c);
    const games = (table, limit) => {
      const all = c.from(table).select('*');
      return run(user ? all.eq('status', 'scheduled').eq('picks_open', true).not('odds_locked_at', 'is', null).gt('kickoff', new Date().toISOString()).order('kickoff', { ascending: true }).limit(MOST)
        : all.order('kickoff', { ascending: true }).limit(limit));
    };
    const [nfl, football, clubs] = await Promise.all([games('cam_nfl_games', 500), games('cam_football_games', 1000), run(c.from('cam_football_teams').select('*').limit(500))]);
    const teams = { nfl: new Map(catalog().map(t => [String(t.id), t])), football: new Map(clubs.map(t => [String(t.id), t])) };
    const list = [...nfl.filter(isOpen).map(g => shape('nfl', g, teams.nfl)), ...football.filter(isOpen).map(g => shape('football', g, teams.football))].sort((a, b) => a.kickoff - b.kickoff);
    const mine = new Map();
    if (user) {
      await window.camSinCuenta?.synced?.();
      const own = (kind, column) => {
        const ids = list.filter(g => g.kind === kind).map(g => g.id);
        return ids.length ? run(c.from('cam_' + kind + '_picks').select('game_id,' + column).eq('user_id', user.id).in('game_id', ids).limit(500)) : [];
      };
      const [a, b] = await Promise.all([own('nfl', 'team_id'), own('football', 'pick')]);
      for (const row of a) mine.set('nfl:' + row.game_id, String(row.team_id));
      for (const row of b) mine.set('football:' + row.game_id, row.pick);
    }
    return { at: Date.now(), user: user?.id || null, list, mine };
  }
  // Los partidos abiertos, del más cercano al más lejano. Si no se pudo leer, una lista vacía.
  async function load(force) {
    if (!force && cache && Date.now() - cache.at < FRESH) return cache.list.filter(stillOpen);
    waiting ||= read().then(data => { cache = data; }).finally(() => { waiting = null; });
    try { await waiting; } catch { return cache ? cache.list.filter(stillOpen) : []; }
    return cache.list.filter(stillOpen);
  }
  // Lo que ya elegiste en la quiniela: 'home', 'draw', 'away' o null.
  function chosen(g) {
    const value = (cache?.user ? cache.mine.get(g.key) : null) ?? window.camSinCuenta?.picks?.(g.kind).get(g.id);
    return value == null ? null : g.options.find(o => String(o.value) === String(value))?.pick || null;
  }
  // El partido del día: hoy, o el primer día con partidos, el que más gente conoce.
  const day = value => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
  const fame = g => g.kind === 'nfl' ? 1 : [g.home, g.away].filter(t => holds(BIG, t.short) || holds(BIG, t.name)).length;
  function best(list) {
    const open = list.filter(stillOpen);
    if (!open.length) return null;
    const today = open.filter(g => day(g.kickoff) === day(open[0].kickoff));
    return today.sort((a, b) => fame(b) - fame(a) || a.kickoff - b.kickoff)[0];
  }
  async function save(g, pick) {
    const option = g.options.find(o => o.pick === pick);
    if (!option || !stillOpen(g)) throw Error('Este partido ya empezó.');
    const q = quiniela(g.kind), shown = q?.snapshot?.(), user = await session(client());
    if (shown?.loaded && !!shown.user === !!user && await q.save(g.id, option.value)) {
      // La quiniela ya estaba en la página: lo guardó ella y lo enseña al volver.
    } else if (user) {
      const r = g.kind === 'nfl' ? await client().rpc('cam_nfl_save_pick', { p_game_id: g.id, p_team_id: option.value })
        : await client().rpc('cam_football_save_pick', { p_game_id: g.id, p_pick: option.value });
      if (r.error) throw r.error;
      document.dispatchEvent(new CustomEvent('cam:' + g.kind + '-picks-updated'));
    } else if (!window.camSinCuenta?.on || !window.camSinCuenta.pick(g.kind, { id: g.id, kickoff: g.at }, option.value)) {
      window.openUserAuthModal?.();
      return false;
    }
    if (user && cache) cache.mine.set(g.key, String(option.value));
    return true;
  }
  // Al entrar o salir de la cuenta, lo elegido es de otra persona.
  client()?.auth?.onAuthStateChange?.((event, now) => { if (cache && (now?.user?.id || null) !== cache.user) cache = null; });

  /* ---------- Dibujo ---------- */
  const momio = value => (Number(value) > 0 ? '+' : '−') + Math.abs(Number(value));
  // Lo que suma si aciertas: +285 suma 2.85; −150, 0.67.
  const gain = value => (Number(value) > 0 ? Number(value) / 100 : 100 / Math.abs(Number(value))).toFixed(2);
  function crest(team, cls) {
    const box = document.createElement('span');
    box.className = 'cam-pt-crest' + (cls ? ' ' + cls : '');
    box.setAttribute('aria-hidden', 'true');
    box.append(document.createTextNode(team.abbr));
    if (team.logo) {
      const img = document.createElement('img');
      img.alt = ''; img.width = img.height = 64; img.decoding = 'async';
      img.addEventListener('load', () => box.classList.add('is-loaded'));
      img.addEventListener('error', () => img.remove());
      img.src = team.logo;
      box.append(img);
    }
    return box;
  }
  const moment = g => window.camDueloBoleto?.moment?.({ status: 'scheduled', kickoff: g.at }) || '';
  // La quiniela, arriba del todo y en el día de ese partido.
  function open(g) {
    if (window.camHomeJornada?.openGame) window.camHomeJornada.openGame({ id: g.id }, g.kind);
    else window.filterByCategory?.(g.sport);
  }
  window.camPartidos = Object.freeze({ load, best, chosen, save, crest, moment, momio, gain, known, day, open });
})();
