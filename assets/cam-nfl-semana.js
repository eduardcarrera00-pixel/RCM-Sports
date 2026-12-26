/* CAM SPORTS · NFL «La semana» (4 nov 2026). Teléfono.
   Primera pestaña de NFL (La semana · Takes · Noticias), como la portada de un
   periódico de domingo:
     · Duelo de la semana: el partido entre los dos mejores del Power Ranking
       (sin ranking, el más parejo), para elegir ahí mismo;
     · La quiniela completa sigue directamente al duelo;
     · ¿Le ganas al editor? (cuando la base de datos tiene la migración 20261104090000);
     · El marcador (o La crónica, lunes y martes): resultados con sorpresas y caídas
       del Top 10;
     · Power Rankings conserva su módulo completo y su diseño en Noticias.
   El marcador y la crónica cierran la pestaña, después de la quiniela.

   Cuota: no hace consultas propias salvo el marcador «tú contra el editor» (una
   llamada por jornada). Los partidos, tus elecciones y las del editor salen de
   La Quiniela (window.camNflQuiniela); el ranking, de community.js.
   Escritorio (8 nov 2026): la misma pestaña, compuesta en columnas por
   cam-escritorio.css.
   22 dic 2026: en Quiniela y en escritorio, «¿Quién gana?» es un templo (cam-templo.js): los días en el friso, los dos
   equipos sobre columnas y un toque para guardar. Sin el título «La semana» ni «Tu jornada»:
   lo que llevas de cada día lo dice el friso. En Hoy (teléfono), el boleto de cam-duelo-boleto.js.
   12 nov 2026 (noche): «Tu Take» ya no va en el duelo: abre la pestaña Takes
   (#camNflTakePrompt, primer hijo de #freeTakes); el ejemplo sigue usando el
   duelo de la semana. «Demuestra tu conocimiento» cierra Takes.
   13 nov 2026: El marcador pasa a ser un menú vertical (El marcador ·
   Clasificación NFL · Mejores anotadores) que construye cam-sport-tables.js. */
(() => {
  'use strict';

  const root = document.getElementById('camNflSemana');
  const body = document.getElementById('camNflSemanaBody');
  const scoreRoot = document.getElementById('camNflScoreBody');
  const promptRoot = document.getElementById('camNflTakePrompt');
  if (!root || !body || !window.matchMedia) return;

  const mobile = window.matchMedia('(max-width: 760px), (orientation: landscape) and (max-height: 500px) and (hover: none) and (pointer: coarse)');
  const TZ = window.camZona || 'America/Toronto';   // la hora de quien mira (cam-telefono.js)
  const H = 36e5;
  const ui = { scoreOpen: false, liveOpen: false, liveKey: null, journeyOpen: false, savingGame: null, saveResult: null, focusTeam: null, focusDay: null };
  const duelCache = new Map();   // 'temporada|semana|usuario' → fila de cam_nfl_expert_duel (o null)

  /* ---------- utilidades ---------- */
  function el(tag, text, className, attrs) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
    return node;
  }
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const catalog = () => { try { return typeof NFL_TEAMS !== 'undefined' ? NFL_TEAMS : []; } catch { return []; } };
  const teamOf = id => window.CamNFLQuinielaTeams?.getTeam?.(id) || catalog().find(t => t.id === id) || null;
  const nick = id => { const words = String(teamOf(id)?.name || id).trim().split(/\s+/); return words[words.length - 1] || id; };
  const published = () => { try { return typeof rankingPublished !== 'undefined' ? rankingPublished : null; } catch { return null; } };
  const onPhone = () => document.body.dataset.camTabs === 'sport';
  const nflOn = () => document.body.classList.contains('ae-is-nfl');
  // 8 nov 2026: también en escritorio (cam-escritorio.css la compone en columnas).
  const active = () => nflOn();

  const parts = (value, options) => new Intl.DateTimeFormat('es', { timeZone: TZ, ...options }).format(new Date(value)).replace(/\./g, '');
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const weekday = () => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(new Date());
  const weekName = w => ({ 19: 'Wild Card', 20: 'Divisional', 21: 'Finales de conferencia', 22: 'Super Bowl' })[w] || 'Semana ' + w;
  const started = g => g.status !== 'scheduled' || Date.parse(g.kickoff) <= Date.now();
  const finished = g => g.status === 'final' || g.status === 'tie';
  const hasScore = g => ['live', 'final', 'tie'].includes(g.status) && g.home_score != null && g.away_score != null;

  function crest(id, size = 28) {
    const team = teamOf(id);
    const box = el('span', null, 'cam-ns-crest');
    box.style.setProperty('--crest', size + 'px');
    box.append(el('span', id, 'cam-ns-crest-text', { 'aria-hidden': 'true' }));
    if (/^https:\/\//i.test(String(team?.logo || ''))) {
      const img = el('img', null, null, { alt: '', width: String(size), height: String(size), decoding: 'async', loading: 'lazy' });
      img.addEventListener('load', () => box.classList.add('is-loaded'));
      img.addEventListener('error', () => img.remove());
      img.src = team.logo;
      box.append(img);
    }
    return box;
  }
  function section(key, kicker, aside) {
    const box = el('section', null, 'cam-ns-block', { 'data-block': key });
    const head = el('div', null, 'cam-ns-block-head');
    head.append(el('h3', kicker, 'cam-ns-kicker'));
    if (aside) head.append(typeof aside === 'string' ? el('span', aside, 'cam-ns-aside') : aside);
    box.append(head);
    return box;
  }
  function link(text, action, extra) {
    const b = el('button', text, 'cam-ns-link' + (extra ? ' ' + extra : ''));
    b.type = 'button';
    b.addEventListener('click', action);
    return b;
  }
  const quiniela = () => window.camNflQuiniela || null;

  /* ---------- la semana en datos ---------- */
  function currentWeek(games, season) {
    const inSeason = games.filter(g => Number(g.season) === season);
    const weeks = [...new Set(inSeason.map(g => Number(g.week)))].sort((a, b) => a - b);
    if (!weeks.length) return null;
    const t = Date.now();
    return weeks.find(w => inSeason.some(g => Number(g.week) === w && Date.parse(g.kickoff) + 6 * H >= t)) || weeks[weeks.length - 1];
  }
  function phase(weekGames) {
    const t = Date.now();
    if (weekGames.some(g => g.status === 'live' || (g.status === 'scheduled' && Date.parse(g.kickoff) <= t && Date.parse(g.kickoff) + 4 * H > t))) return 'envivo';
    const day = weekday();
    return day === 'Mon' || day === 'Tue' ? 'cronica' : 'duelos';
  }
  function chooseDuel(weekGames, rankIds) {
    if (!weekGames.length) return null;
    const pos = id => { const i = rankIds.indexOf(id); return i < 0 ? 99 : i + 1; };
    // Desde el 12 nov 2026 todos los aciertos valen 2: lo parejo se mide con las probabilidades congeladas.
    const balance = g => g.probability_home == null ? 10 : Math.abs(Number(g.probability_home) - Number(g.probability_away)) * 10;
    const score = g => {
      const a = pos(g.away_id), h = pos(g.home_id);
      if (a < 99 && h < 99) return a + h;
      if (a < 99 || h < 99) return 100 + 2 * Math.min(a, h) + balance(g);
      return 300 + balance(g);
    };
    return weekGames.slice().sort((a, b) => score(a) - score(b) || Date.parse(a.kickoff) - Date.parse(b.kickoff))[0];
  }
  /* ---------- «¿Quién gana?» · el templo (22 dic 2026) ----------
     Lo dibuja cam-templo.js, igual que en Fútbol. Aquí el friso son los días de la jornada: tocar
     uno cambia el partido de las columnas y la lista de la quiniela, y dice cuántos llevas de ese
     día (antes, «Tu jornada» y la barra de días). Sin puntos a la vista. «Tu Take» es otro bloque. */
  const ICONS = {
    pick: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
    take: '<path d="M4 5h16v11H10l-6 4V5z"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
  };
  function icon(name) {
    const box = el('span', null, 'cam-ns-ico', { 'aria-hidden': 'true' });
    box.innerHTML = '<svg viewBox="0 0 24 24" focusable="false">' + ICONS[name] + '</svg>';
    return box;
  }
  function stepLabel(kind, text) {
    const label = el('p', null, 'cam-ns-step-label');
    label.append(icon(kind), el('span', text));
    return label;
  }
  function action(text, fn, className, attrs) {
    const b = el('button', text, className, attrs);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function openTake(title) {
    if (typeof window.aeOpenTakeComposer !== 'function') return;
    window.aeOpenTakeComposer('NFL', title ? { competition: 'NFL', title } : { competition: 'NFL' });
  }

  const T = window.CamTemplo;
  const TITLE = 'camNflSemanaTitle';
  async function savePick(g, id, snap) {
    const q = quiniela();
    if (!q || ui.savingGame != null || snap.mine.get(g.id) === id) return;
    ui.savingGame = g.id;
    ui.saveResult = null;
    try {
      const saved = await q.save(g.id, id);
      if (saved) { ui.saveResult = { game: g.id, ok: true }; ui.focusTeam = id; }
      else if (snap.user) ui.saveResult = { game: g.id, ok: false, text: document.getElementById('camNflStatus')?.textContent || 'No se pudo guardar. Inténtalo de nuevo.' };
    } finally { ui.savingGame = null; schedule(); }
  }
  // Una columna. Terminado el partido, el oro es solo para el acierto.
  function side(g, id, snap, open) {
    const home = id === g.home_id, mine = snap.mine.get(g.id) === id;
    const over = finished(g) && !!g.winner_id, won = over && g.winner_id === id;
    const name = teamOf(id)?.name || id, score = hasScore(g) ? (home ? g.home_score : g.away_score) : null;
    const said = [name];
    if (score != null) said.push(score + ' puntos');
    if (won) said.push('ganó');
    if (mine) said.push('tu pick');
    return T.column({
      attrs: { 'data-side': home ? 'home' : 'away', 'data-team': id }, open, busy: ui.savingGame != null, won,
      chosen: mine && (!over || won), dim: over ? !won : snap.mine.has(g.id) && !mine && g.status !== 'live',
      crest: crest(id, 92), name: nick(id), score, sub: over && mine && !won ? 'Tu pick' : home ? 'Local' : 'Visitante',
      label: open ? (mine ? 'Tu pick: ' : 'Elegir a ') + name : said.join(', '),
      choose: node => {
        if (ui.savingGame != null || snap.mine.get(g.id) === id) return;
        for (const button of node.closest('.cam-tp-body')?.querySelectorAll('button') || []) button.disabled = true;
        void savePick(g, id, snap);
      }
    });
  }

  function hintLine(snap, g, open) {
    const mine = snap.mine.get(g.id) || null;
    const result = ui.saveResult?.game === g.id ? ui.saveResult : null;
    if (result && !result.ok) return T.hint(result.text, 'error');
    if (finished(g)) return mine && mine === g.winner_id ? T.hint('Acertaste: ' + nick(mine) + '.', 'saved') : T.hint(mine ? 'Elegiste ' + nick(mine) + '.' : 'No elegiste en este partido.');
    if (g.status === 'live') return mine ? T.hint('Tu pick: ' + nick(mine)) : null;
    if (started(g)) return T.hint(mine ? 'Tu pick: ' + nick(mine) + ' · pronósticos cerrados' : 'Pronósticos cerrados');
    if (!open) return T.hint('Se abre cuando lleguen las cuotas.');
    return mine ? T.hint(snap.guest ? 'Guardado en ' + window.camSinCuenta.here : 'Guardado', 'saved') : null;
  }

  /* Los días del friso y el que se está viendo: el siguiente con partidos (el mismo que la lista de la
     quiniela) o el que toque la persona. */
  function weekDays(snap, weekGames) {
    const list = [];
    for (const g of weekGames) {
      if (g.status === 'cancelled' || g.status === 'postponed') continue;
      const key = T.dayKey(g.kickoff);
      let day = list.find(d => d.key === key);
      if (!day) list.push(day = { key, date: g.kickoff, total: 0, mine: 0, games: [] });
      day.games.push(g); day.total++;
      if (snap.mine.has(g.id)) day.mine++;
    }
    return list;
  }
  function currentDay(snap, list, duel) {
    const inWeek = key => list.some(d => d.key === key) ? key : null;
    const duelDay = duel ? inWeek(T.dayKey(duel.kickoff)) : null;
    return inWeek(snap.day) || duelDay;
  }
  function temple(snap, g, frieze, week) {
    const open = !started(g) && !!quiniela()?.isOpen?.(g), over = finished(g);
    const away = teamOf(g.away_id)?.name || g.away_id, home = teamOf(g.home_id)?.name || g.home_id;
    const share = snap.split?.get(g.id), notes = [hintLine(snap, g, open), open && snap.guest && snap.mine.has(g.id) ? window.camSinCuenta.offer('partido') : null];
    if (share && Number(share.total) >= 5) {
      const pct = Math.round(100 * Number(share.away_picks) / Number(share.total));
      notes.push(el('p', 'La comunidad: ' + pct + ' % ' + nick(g.away_id) + ' · ' + (100 - pct) + ' % ' + nick(g.home_id), 'cam-tp-note'));
    }
    return T.build({
      titleId: TITLE, title: over ? '¿Quién ganó?' : '¿Quién gana?', frieze,
      state: over ? 'final' : g.status === 'live' ? 'live' : open ? 'open' : 'closed',
      sr: hasScore(g) ? (over ? 'Final: ' : 'En juego: ') + away + ' ' + g.away_score + ', ' + home + ' ' + g.home_score : away + ' en casa de ' + home,
      sides: [side(g, g.away_id, snap, open), side(g, g.home_id, snap, open)],
      live: over ? 'Final' : g.status === 'live' ? 'En juego' : null,
      mid: over || g.status === 'live' ? [] : [T.hour(g.kickoff)],
      base: week <= 18 ? { label: 'Semana', value: week } : { label: weekName(week) },
      notes
    });
  }
  const notice = (frieze, ...message) => T.build({ titleId: TITLE, title: '¿Quién gana?', frieze, state: 'empty', message });

  /* ---------- Hoy (teléfono) · el boleto ----------
     Eduard, 22 dic 2026: el templo, solo en las quinielas; en Hoy sigue el boleto del Inicio. */
  const ticketOn = () => !!window.camDueloBoleto?.on();
  const dayLong = iso => parts(iso, { weekday: 'long' });
  const dayMonth = iso => parts(iso, { day: 'numeric', month: 'short' });
  const byKickoff = (a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff);
  function focusGame(id) {
    release();
    window.camSectionTabs?.select?.('quiniela', { scroll: false });
    const q = quiniela();
    if (q) q.focus(id);
    else document.getElementById('camNflQuiniela')?.scrollIntoView({ block: 'start' });
  }
  // Color de cada equipo: solo para la franja del boleto de Hoy.
  const ACCENTS = { ARI:'#97233f', ATL:'#a71930', BAL:'#7562a3', BUF:'#3181ca', CAR:'#0085ca', CHI:'#c95627', CIN:'#fb4f14', CLE:'#d56a24', DAL:'#869cae', DEN:'#fb4f14', DET:'#0076b6', GB:'#b59a45', HOU:'#b52b40', IND:'#497cbd', JAX:'#279b9d', KC:'#e31837', LAC:'#0080c6', LAR:'#4586d3', LV:'#a5acaf', MIA:'#008e97', MIN:'#8e69b8', NE:'#c6364c', NO:'#d3bc8d', NYG:'#4178b8', NYJ:'#35896d', PHI:'#388b84', PIT:'#ffb612', SEA:'#69be28', SF:'#c7464b', TB:'#d50a0a', TEN:'#4b92db', WAS:'#ba8e4b' };
  function ticketHint(snap, duel, open) {
    const mine = snap.mine.get(duel.id) || null;
    const result = ui.saveResult?.game === duel.id ? ui.saveResult : null;
    const hint = el('p', null, 'cam-ns-hint', { role: 'status' });
    if (result && !result.ok) {
      hint.classList.add('is-error');
      hint.textContent = result.text;
    } else if (finished(duel)) {
      if (mine && mine === duel.winner_id) { hint.classList.add('is-saved'); hint.append(icon('check'), el('span', 'Acertaste: ' + nick(mine) + '.')); }
      else hint.textContent = mine ? 'Elegiste ' + nick(mine) + '.' : 'No elegiste en este duelo.';
    } else if (started(duel)) {
      hint.textContent = mine ? 'Tu pick: ' + nick(mine) + ' · pronósticos cerrados' : 'Pronósticos cerrados';
    } else if (!open) {
      hint.textContent = 'Se abre cuando lleguen las cuotas.';
    } else if (mine) {
      hint.classList.add('is-saved');
      hint.append(icon('check'), el('span', snap.guest ? 'Guardado en ' + window.camSinCuenta.here : 'Guardado'));
    }
    return hint;
  }

  /* «Tu jornada» (25 dic 2026, pedido de Eduard): cerrada, una barra con los partidos que te faltan por
     elegir y lo que ya llevas; al tocarla salen los días pendientes con su contador. */
  function journeyBlock(snap, weekGames) {
    const q = quiniela();
    const today = T.dayKey(Date.now());
    const games = weekGames.filter(g => g.status !== 'cancelled' && g.status !== 'postponed');
    const has = g => snap.mine.has(g.id);
    const days = [];
    for (const g of games.slice().sort(byKickoff)) {
      const key = T.dayKey(g.kickoff);
      if (key < today) continue;
      let day = days.find(d => d.key === key);
      if (!day) days.push(day = { key, games: [] });
      day.games.push(g);
    }
    const remaining = days.filter(day => day.games.some(g => !finished(g)));
    if (!remaining.length) return null;

    // Lo que falta: lo que aún se puede elegir. Un partido que empezó sin tu elección ya no cuenta.
    const all = remaining.flatMap(day => day.games), picked = all.filter(has).length;
    const left = all.filter(g => !has(g) && !started(g)).length;
    const box = el('details', null, 'cam-ns-next');
    box.open = ui.journeyOpen;
    const bar = el('summary', null, 'cam-ns-next-bar');
    bar.style.setProperty('--done', Math.round(100 * picked / (picked + left || 1)) + '%');
    bar.append(el('span', 'Tu jornada: ', 'cam-ns-sr'),
      el('span', left ? (left === 1 ? 'Te falta 1 partido' : 'Te faltan ' + left + ' partidos') : picked === all.length ? 'Jornada completa ✓' : 'No quedan partidos por elegir', 'cam-ns-next-left'));
    box.addEventListener('toggle', () => { if (box.isConnected) ui.journeyOpen = box.open; });
    const row = el('div', null, 'cam-ns-days');
    for (const day of remaining) {
      const first = day.games[0];
      const done = day.games.filter(has).length;
      const open = day.games.filter(g => !!q?.isOpen?.(g) && !has(g));
      const state = done === day.games.length ? 'done' : open.length ? 'open' : 'later';
      const target = open[0] || day.games.find(g => !finished(g) && !has(g)) || first;
      const count = done + ' de ' + day.games.length;
      const label = cap(dayLong(first.kickoff)) + ' ' + dayMonth(first.kickoff) + ': ' + count + ' elegidos';
      const chip = action(null, () => focusGame(target.id), 'cam-ns-day is-' + state, { 'aria-label': label });
      chip.append(el('strong', cap(dayLong(first.kickoff))), el('span', count, 'cam-ns-day-status', { 'aria-hidden': 'true' }));
      row.append(chip);
    }
    box.append(bar, row);
    return box;
  }

  function splitLine(snap, duel) {
    const share = snap.split?.get(duel.id);
    if (!share || Number(share.total) < 5) return null;
    const away = Math.round(100 * Number(share.away_picks) / Number(share.total));
    return el('p', 'La comunidad: ' + away + ' % ' + nick(duel.away_id) + ' · ' + (100 - away) + ' % ' + nick(duel.home_id), 'cam-ns-note');
  }
  // En Hoy (teléfono) el duelo es un boleto: cam-duelo-boleto.js. En Quiniela y en escritorio, el templo.
  function duelTicket(snap, duel, weekGames) {
    const open = !started(duel) && !!quiniela()?.isOpen?.(duel), over = finished(duel);
    const scored = started(duel) && duel.away_score != null && duel.home_score != null;
    const full = id => teamOf(id)?.name || id, ids = [duel.away_id, duel.home_id];
    return window.camDueloBoleto.build({
      title: over ? '¿Quién ganó?' : '¿Quién gana?', titleId: 'camNsPickTitle',
      summary: full(duel.away_id) + ' en casa de ' + full(duel.home_id) + (scored ? ': ' + duel.away_score + ' a ' + duel.home_score : ''),
      band: [weekName(Number(duel.week)), window.camDueloBoleto.moment(duel)],
      sides: ids.map(id => ({ key: id === duel.home_id ? 'home' : 'away', team: id, name: nick(id), sub: id === duel.home_id ? 'Local' : 'Visitante',
        color: ACCENTS[id], crest: crest(id, 92), score: scored ? (id === duel.home_id ? duel.home_score : duel.away_score) : null,
        result: over && duel.winner_id ? (duel.winner_id === id ? 'winner' : 'loser') : '' })),
      options: open ? ids.map(id => ({ key: id, team: id, label: nick(id), name: 'a ' + full(id), chosen: snap.mine.get(duel.id) === id, saved: snap.mine.get(duel.id) === id, check: true })) : null,
      saving: ui.savingGame != null, pick: id => void savePick(duel, id, snap),
      hint: ticketHint(snap, duel, open), extras: [open && snap.guest && snap.mine.has(duel.id) ? window.camSinCuenta.offer('partido') : null, splitLine(snap, duel), snap.mine.has(duel.id) ? journeyBlock(snap, weekGames) : null]
    });
  }

  /* «Tu Take» abre la pestaña Takes. El ejemplo sale del duelo de la semana (o del
     n.º 1 del Power Ranking mientras cargan los partidos). Lejos del duelo, el título
     es siempre «¿Qué crees que va a pasar?»; si ya elegiste equipo, salen las ideas. */
  function takeBlock(snap, duel, fallbackId) {
    const mine = (duel && snap?.mine?.get(duel.id)) || null;
    const invited = !!mine && !started(duel);
    const pickedNick = mine ? nick(mine) : null;
    const box = el('div', null, 'cam-ns-take' + (invited ? ' is-invited' : ''), { role: 'group', 'aria-labelledby': 'camNsTakeTitle' });
    box.append(stepLabel('take', 'Cómo hacer tu take'),
      el('h2', '¿Qué crees que va a pasar?', 'cam-ns-step-title', { id: 'camNsTakeTitle' }),
      el('p', '¿Has dicho algo que no quedó para la historia? Con tu take se podrá quedar para la historia.', 'cam-ns-take-text'));
    if (invited) {
      const ideas = el('div', null, 'cam-ns-ideas');
      const list = el('div', null, 'cam-ns-ideas-row');
      // 18 dic 2026: ideas con opinión (no líneas de apuesta, que son de Picks).
      for (const idea of ['Los ' + pickedNick + ' son mejores de lo que dice el ranking', 'Nadie va a querer cruzarse con los ' + pickedNick + ' en enero'])
        list.append(action(idea, () => openTake(idea), 'cam-ns-idea', { 'aria-haspopup': 'dialog', 'aria-controls': 'aeTakeComposerDialog' }));
      ideas.append(el('p', 'Ideas para empezar', 'cam-ns-ideas-label'), list);
      box.append(ideas);
    }
    const field = action(null, () => openTake(), 'cam-ns-take-field', { 'aria-label': 'Escribir mi Take', 'aria-haspopup': 'dialog', 'aria-controls': 'aeTakeComposerDialog' });
    const pen = el('span', null, 'cam-ns-take-pen', { 'aria-hidden': 'true' });
    pen.append(icon('pen'));
    field.append(el('span', '«Dak se va a retirar sin ningún anillo»', 'cam-ns-take-placeholder', { 'aria-hidden': 'true' }), pen);
    const scale = el('p', null, 'cam-ns-take-scale');
    const bars = el('span', null, 'cam-ns-bars', { 'aria-hidden': 'true' });
    bars.append(el('span'), el('span'), el('span'));
    scale.append(bars, el('span', 'Cuanto más atrevido, más se recuerda si aciertas'));
    box.append(field, scale);
    return box;
  }

  function liveBlock(weekGames, featured) {
    const live = weekGames.filter(g => g.status === 'live' || (g.status === 'scheduled' && started(g) && Date.parse(g.kickoff) + 6 * H > Date.now()))
      .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
    // Si el único es el que está arriba (el templo o el boleto de Hoy), su marcador ya está ahí.
    ui.duelLive = live.some(g => g.id === featured);
    if (!live.length || (ui.duelLive && live.length === 1 && (ticketOn() || hasScore(live[0])))) { ui.liveOpen = false; return null; }
    const box = el('details', null, 'cam-ns-block cam-ns-live', { 'data-block': 'envivo' });
    box.open = ui.liveOpen;
    const toggle = el('summary', null, 'cam-ns-live-toggle');
    toggle.append(el('span', 'En juego', 'cam-ns-kicker'), el('span', live.length + (live.length === 1 ? ' partido' : ' partidos'), 'cam-ns-aside'));
    box.append(toggle);
    box.addEventListener('toggle', () => {
      if (!box.isConnected || ui.liveOpen === box.open) return;
      ui.liveOpen = box.open;
      if (ui.liveOpen) refreshLive();
    });
    const list = el('ul', null, 'cam-ns-results');
    for (const g of live) {
      const row = el('li', null, 'cam-ns-result');
      const score = g.home_score != null && g.away_score != null ? g.away_id + ' ' + g.away_score + ' – ' + g.home_score + ' ' + g.home_id : g.away_id + ' @ ' + g.home_id;
      row.append(el('span', score, 'cam-ns-result-score'), el('span', 'Desde ' + (/^1:/.test(T.hour(g.kickoff)) ? 'la ' : 'las ') + T.hour(g.kickoff), 'cam-ns-result-tag is-quiet'));
      list.append(row);
    }
    box.append(list);
    return box;
  }

  function scoreBlock(snap, games, season, week, rankIds, mode) {
    const has = w => games.some(g => Number(g.season) === season && Number(g.week) === w && finished(g));
    const target = has(week) ? week : (week > 1 && has(week - 1) ? week - 1 : null);
    const title = mode === 'cronica' ? 'La crónica' : 'El marcador';
    let content = null, teaser = '', more = null;
    if (target != null) {
      const results = games.filter(g => Number(g.season) === season && Number(g.week) === target && finished(g));
      const pos = id => { const i = rankIds.indexOf(id); return i < 0 ? null : i + 1; };
      const scored = results.map(g => {
        const loser = g.winner_id ? (g.winner_id === g.home_id ? g.away_id : g.home_id) : null;
        const chance = g.winner_id ? (g.winner_id === g.home_id ? g.probability_home : g.probability_away) : null;
        const fall = loser ? pos(loser) : null;
        let tag = null, weight = 0;
        if (chance != null && Number(chance) <= 1 / 3) { tag = 'Sorpresa'; weight = 100 + Math.round((1 - Number(chance)) * 10); }
        else if (g.is_bonus) { tag = 'Partido bonus'; weight = 90; }
        else if (fall) { tag = 'Cae el n.º ' + fall; weight = 50 - fall; }
        return { g, tag, weight };
      }).sort((a, b) => b.weight - a.weight || Date.parse(a.g.kickoff) - Date.parse(b.g.kickoff));
      const phone = onPhone();
      content = el('div', null, 'cam-st-score');
      const list = el('ul', null, 'cam-ns-results');
      const shown = ui.scoreOpen ? scored : scored.slice(0, 3);
      for (const { g, tag } of shown) {
        const row = el('li', null, 'cam-ns-result');
        const score = el('span', null, 'cam-ns-result-score');
        const team = (text, id) => el('span', text, g.winner_id === id ? 'is-winner' : null);
        // En el teléfono, con el apodo y los puntos por dentro: «Patriots 23 – 20 Chiefs».
        score.append(team((phone ? nick(g.away_id) : g.away_id) + ' ' + g.away_score, g.away_id), el('span', ' – ', 'cam-ns-dash'),
          team(phone ? g.home_score + ' ' + nick(g.home_id) : g.home_id + ' ' + g.home_score, g.home_id));
        score.setAttribute('aria-label', (teamOf(g.away_id)?.name || g.away_id) + ' ' + g.away_score + ', ' + (teamOf(g.home_id)?.name || g.home_id) + ' ' + g.home_score);
        row.append(score);
        if (tag) row.append(el('span', tag, 'cam-ns-result-tag' + (tag.startsWith('Sorpresa') ? ' is-surprise' : '')));
        const mine = snap.mine.get(g.id);
        if (mine && g.winner_id) row.append(el('span', mine === g.winner_id ? 'Acertaste' : 'Fallaste', 'cam-ns-result-mine' + (mine === g.winner_id ? ' is-hit' : ' is-miss')));
        list.append(row);
      }
      content.append(list);
      if (scored.length > 3) {
        more = link(ui.scoreOpen ? 'Ver menos' : 'Ver los ' + scored.length + (phone ? ' ›' : ' resultados ›'), () => { ui.scoreOpen = !ui.scoreOpen; render(); });
        more.setAttribute('aria-expanded', String(ui.scoreOpen));
        if (!phone) content.append(more);
      }
      teaser = weekName(target) + ' · ' + scored.length + (scored.length === 1 ? ' resultado' : ' resultados');
    }
    // 13 nov 2026: el marcador es la primera fila de un menú vertical con la
    // clasificación y los mejores anotadores (cam-sport-tables.js).
    const tables = window.camSportTables;
    if (!tables) {
      if (!content) return null;
      const box = section('marcador', title + ' · ' + weekName(target));
      box.append(...content.childNodes);
      box.dataset.week = String(target);
      return box;
    }
    const box = tables.menu({
      sport: 'nfl', competition: 'nfl', league: 'NFL', label: 'NFL',
      score: content ? { title, teaser, content, more } : null,
      team: id => { const t = teamOf(id); return t ? { name: t.name, nick: nick(id), logo: t.logo } : null; },
      rebuild: schedule
    });
    if (box && target != null) box.dataset.week = String(target);
    return box;
  }

  /* ---------- tú contra el editor (una llamada por jornada) ---------- */
  async function loadDuel(season, week, user) {
    const key = season + '|' + week + '|' + (user?.id || '-');
    if (duelCache.has(key)) return;
    duelCache.set(key, null);
    const c = client();
    if (!c) return;
    try {
      const { data, error } = await c.rpc('cam_nfl_expert_duel', { p_season: season, p_week: week });
      if (!error) duelCache.set(key, Array.isArray(data) ? data[0] || null : data || null);
    } catch {}
    schedule();
  }

  /* ---------- pintar ---------- */
  // Repintar «Tu Take» sin perder el foco de quien lo está usando con el teclado.
  function paintPrompt(snap, duel, fallbackId) {
    if (!promptRoot) return;
    const focused = promptRoot.contains(document.activeElement) ? (document.activeElement.textContent || document.activeElement.className) : null;
    promptRoot.replaceChildren(takeBlock(snap, duel, fallbackId));
    if (focused == null) return;
    const again = [...promptRoot.querySelectorAll('button')].find(b => (b.textContent || b.className) === focused) || promptRoot.querySelector('.cam-ns-take-field');
    again?.focus({ preventScroll: true });
  }

  function render() {
    if (!active()) return;
    const q = quiniela();
    const snap = q?.snapshot?.() || null;
    const games = snap?.games || [];
    const fragment = document.createDocumentFragment();
    const rankIds = Array.isArray(published()?.team_ids) ? published().team_ids : [];
    if (!snap || !snap.loaded) {
      paintPrompt(null, null, rankIds[0]);
      const loading = el('p', 'Cargando la semana…', 'cam-ns-loading');
      fragment.append(ticketOn() ? window.camDueloBoleto.wait(2) : notice(null, loading));
      T.swap(body, fragment);
      scoreRoot?.replaceChildren();
      root.dataset.phase = 'cargando';
      return;
    }
    const season = Number(snap.season);
    const week = currentWeek(games, season) ?? Number(snap.week);
    const liveKey = season + '|' + week;
    if (ui.liveKey !== liveKey) { ui.liveKey = liveKey; ui.liveOpen = ui.journeyOpen = false; }
    const weekGames = games.filter(g => Number(g.season) === season && Number(g.week) === week)
      .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
    const mode = phase(weekGames);
    root.dataset.phase = mode;
    // 22 dic 2026: mientras quede algún partido por elegir, el duelo es uno de esos (no uno ya cerrado).
    const best = list => { const open = list.filter(g => q.isOpen?.(g)); return chooseDuel(open.length ? open : list, rankIds); };
    const duel = best(weekGames);
    paintPrompt(snap, duel, rankIds[0]);
    const score = scoreBlock(snap, games, season, week, rankIds, mode);
    const scoreWeek = score?.dataset.week ? Number(score.dataset.week) : null;
    if (scoreWeek != null && snap.expert) void loadDuel(season, scoreWeek, snap.user);
    // El partido del templo: el duelo de la semana en su día; en los demás, el mejor de ese día.
    const days = weekDays(snap, weekGames), day = currentDay(snap, days, duel);
    const shown = duel && T.dayKey(duel.kickoff) === day ? duel : best(days.find(d => d.key === day)?.games || []) || duel;
    const hoy = ticketOn(), top = hoy ? duel : shown;
    const live = liveBlock(snap.liveGames || weekGames, top?.id);
    const none = el('p', 'Todavía no hay partidos de esta semana. Vuelve cuando se publique el calendario.', 'cam-ns-text');
    if (hoy) {
      const head = el('header', null, 'cam-ns-head');
      head.append(el('h2', 'Hoy', 'cam-ns-title', { id: TITLE }));
      fragment.append(...[head, live, duel ? duelTicket(snap, duel, weekGames) : none].filter(Boolean));
    } else {
      const frieze = days.length ? T.days(days, day, key => { ui.focusDay = key; q.selectDay?.(key); }) : null;
      fragment.append(...[shown ? temple(snap, shown, frieze, week) : notice(null, none), live].filter(Boolean));
    }
    // La quiniela precede al editor y al marcador en todos los días de la semana.
    scoreRoot?.replaceChildren(...[score].filter(Boolean));
    const folded = ['.cam-ns-live-toggle', '.cam-ns-next-bar'].find(s => body.querySelector(s) === document.activeElement);
    T.swap(body, fragment);
    // El partido del templo no se repite en la lista de la quiniela.
    q.feature?.(shown?.id || null);
    if (folded) body.querySelector(folded)?.focus({ preventScroll: true });
    // El templo se repinta entero: el foco vuelve al equipo que se acaba de guardar o al día tocado.
    if (ui.focusTeam) {
      body.querySelector('[data-block="duelo"] button[data-team="' + CSS.escape(ui.focusTeam) + '"]')?.focus({ preventScroll: true });
      ui.focusTeam = null;
    }
    if (ui.focusDay) {
      body.querySelector('.cam-tp-day[data-day="' + ui.focusDay + '"]')?.focus({ preventScroll: true });
      ui.focusDay = null;
    }
    keepAnchor();
  }

  /* ---------- Ir a la quiniela o al Top 10 (Inicio, perfil) ----------
     La semana se pinta encima cuando llegan los datos: quien pidió la quiniela o los
     Power Rankings los sigue teniendo a la vista, salvo que ya esté moviendo la pantalla. */
  let anchorUntil = 0, anchorId = null;
  const release = () => { anchorUntil = 0; };
  for (const type of ['touchmove', 'wheel', 'keydown']) window.addEventListener(type, release, { passive: true, capture: true });
  function anchor(id) { anchorId = id; anchorUntil = Date.now() + 6000; }
  function keepAnchor() {
    if (!anchorUntil) return;
    if (Date.now() > anchorUntil || !active()) { anchorUntil = 0; return; }
    const target = document.getElementById(anchorId);
    if (target && target.getClientRects().length) { try { target.scrollIntoView({ block: 'start' }); } catch {} }
  }
  const originalGo = typeof window.camGoQuiniela === 'function' ? window.camGoQuiniela : null;
  window.camGoQuiniela = function camSemanaGoQuiniela(sport, options) {
    if (sport !== 'football') { if (options?.gameId && !options.top) anchorUntil = 0; else anchor('camNflSemana'); }
    if (originalGo) return originalGo.apply(this, arguments);
    if (typeof window.filterByCategory === 'function') window.filterByCategory(sport === 'football' ? 'Fútbol' : 'NFL');
    window.camSectionTabs?.select?.('quiniela');
    requestAnimationFrame(() => document.getElementById(sport === 'football' ? 'camFootballSemana' : 'camNflSemana')?.scrollIntoView({ block: 'start' }));
  };
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  }

  /* ---------- «Ver Top 10»: la lista de Hoy en el teléfono; el módulo completo en escritorio ---------- */
  window.openNflTopTen = function camSemanaTopTen() {
    if (typeof window.filterByCategory === 'function') window.filterByCategory('NFL');
    if (window.camSportHoy?.openRanking?.()) { anchor('camHoyRank'); return; }
    anchor('nflRankings');
    requestAnimationFrame(() => {
      const rankings = document.getElementById('nflRankings');
      rankings?.focus({ preventScroll: true });
      rankings?.scrollIntoView({ block: 'start' });
    });
  };

  document.addEventListener('cam:nfl-quiniela-data', schedule);
  document.addEventListener('cam:nfl-ranking', schedule);
  // La clasificación y los anotadores llegan después (una llamada, al acercarse al marcador).
  document.addEventListener('cam:sport-tables', event => { if (event.detail?.competition === 'nfl') schedule(); });
  document.addEventListener('cam:section-tab', event => {
    if (event.detail?.section !== 'nfl') return;
    // A delayed data repaint must not undo the visitor's next tab choice.
    if ((anchorId === 'camHoyRank' && event.detail.tab !== 'hoy') ||
        (anchorId === 'camNflSemana' && event.detail.tab !== 'semana')) release();
    schedule();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
  if (typeof mobile.addEventListener === 'function') mobile.addEventListener('change', schedule);
  new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  schedule();

  window.camNflSemana = Object.freeze({ render, _ui: ui, _choose: chooseDuel, _phase: phase });
  function refreshLive() {
    if (active() && !document.hidden && ['hoy','semana'].includes(document.body.dataset.camTab) && (ui.liveOpen || ui.duelLive))
      void quiniela()?.refreshLive?.();
  }
  setInterval(refreshLive, 60000);
  window.addEventListener('focus', refreshLive);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshLive(); });
})();

