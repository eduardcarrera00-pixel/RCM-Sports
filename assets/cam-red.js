/* CAM SPORTS · Una sola puerta de red para toda la página (24 dic 2026).
 *
 * Los módulos siguen pidiendo sus datos como siempre; todas las peticiones pasan por aquí:
 *  1. Portada de un viaje: quien entra sin cuenta recibe en una llamada (cam_portada) lo que
 *     antes eran unas 45. La base la prepara una vez por minuto para todos.
 *  2. Sin repetidos: si varios módulos piden lo mismo a la vez, sale una sola petición.
 *  3. Si el servidor se satura, se reintenta una vez y, si no, se enseña lo último que se supo
 *     mientras se le da un respiro.
 * Guardar, votar o publicar nunca se junta, se repite ni se guarda aquí. Al escribir algo se
 * olvida lo leído, así que la siguiente lectura siempre es nueva. Guía: docs/carga-rapida.md
 */
(() => {
  'use strict';
  const ORIGIN = 'https://zahuhmvmqvxaunqebqaa.supabase.co';
  const KEY = 'sb_publishable_QK4qV6totowE4KjolNANrQ_O46olHYg';
  const REST = ORIGIN + '/rest/v1/', AUTH = ORIGIN + '/auth/v1/';
  const SHARE_MS = 4000;        // Dos módulos que piden lo mismo en este rato comparten respuesta.
  const USER_MS = 10000;        // Igual para «¿quién soy?», que se preguntaba 9 veces al abrir.
  const FRESH_MS = 45000;       // Tiempo que vale una portada ya recibida.
  const WAIT_MS = 4000;         // Si la base no empieza a contestar en este rato, cada módulo pide lo suyo.
  const LIMIT_MS = 15000;
  const REST_MS = 10000;        // Descanso al servidor si no contesta y hay copia que enseñar.
  const KEEP_MS = 3 * 86400000; // Copia de emergencia guardada en el navegador.
  const STORE = 'cam-respaldo-v1';

  // Lecturas que se pueden compartir. Una función que no esté en ninguna de estas dos listas
  // se trata como si guardara algo: pasa tal cual y borra lo leído.
  const READS = new Set(`ae_home_take_point_extremes ae_home_take_rank_movements ae_home_take_showcase
    ae_pick_comment_vote_totals ae_pick_top_choices ae_public_take_feed ae_public_take_profile
    ae_public_take_reply_counts ae_public_take_verdicts ae_sport_take_historic ae_take_comment_sides
    ae_take_comment_thread ae_take_leaderboard ae_take_legendary ae_take_participation_yesterday
    ae_take_prestige ae_take_reply_vote_totals ae_take_result_ranking_details ae_take_result_ranking_rookies
    cam_chef_table cam_clasificados_state cam_league_board cam_league_form cam_league_identities cam_league_profile
    cam_liguilla_candidates cam_liguilla_leaderboard cam_liguilla_state cam_nfl_expert_duel
    cam_nfl_expert_picks cam_nfl_pick_split cam_playoffs_leaderboard cam_playoffs_state cam_profile_overview cam_profile_party cam_public_profile_card
    cam_quiniela_table cam_sport_tables_get cam_temporada_state cam_top10_state cam_weekly_pick_result rcm_community_leaders`.split(/\s+/));
  // Ni se comparten ni cambian lo que se ve: visitas, avisos y consultas de grupos.
  const QUIET = new Set(`ae_bump_opinion_view ae_record_article_view ae_user_champion_picks cam_mark_hits_seen
    cam_my_hits cam_party_activity cam_party_mine cam_party_preview cam_party_ranking cam_party_take
    cam_party_takes cam_party_week_board cam_portada cam_read_live_revisions cam_top10_party cam_track_intro
    cam_track_site_visit cam_username_available cam_username_status`.split(/\s+/));
  const PRIVATE_TABLES = new Set(['ae_notifications']); // Siempre en directo.
  // Lo de NFL, Fútbol y Takes viene en una segunda entrega, solo si se entra en esas secciones.
  const SPORTS = /^(?:GET (?:cam_nfl_games\?select=\*|cam_football_games\?select=\*|cam_football_teams|nfl_teams|ae_take_questions|ae_take_options)|RPC (?:cam_clasificados_state|ae_sport_take_historic|ae_take_participation_yesterday|cam_nfl_expert_duel|cam_nfl_expert_picks|cam_nfl_pick_split|cam_quiniela_table|cam_sport_tables_get)|RPC ae_public_take_feed \{"p_sport":"nfl"\})/;

  const native = (...args) => window.fetch(...args);
  const shared = new Map();   // Peticiones en curso y recién contestadas.
  const lastGood = new Map(); // Última respuesta buena de esta visita.
  const parts = new Map();    // Portadas de esta visita.
  const BASE = new URL('.', document.currentScript?.src || new URL('assets/', location.href));
  let generation = 0, saved = null, directUntil = 0, restUntil = 0, failures = 0;

  const pause = ms => new Promise(done => setTimeout(done, ms));
  const signedIn = () => {
    try { return Boolean(localStorage.getItem('sb-zahuhmvmqvxaunqebqaa-auth-token')); } catch { return false; }
  };
  const today = () => {
    try { return new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Toronto'}).format(new Date()); } catch { return ''; }
  };
  const response = (record, note) => new Response(record.text, {status: record.status || 200,
    headers: {'content-type': 'application/json; charset=utf-8', ...(record.range ? {'content-range': record.range} : {}), 'x-cam-red': note}});
  const overloaded = status => status === 429 || status >= 500;
  const rest = () => { failures = 0; restUntil = Date.now() + REST_MS; };

  /* Nombre único de una lectura. «Desde hoy» y «partidos que aún no empiezan» llevan la fecha o
   * la hora exacta de cada visita: aquí se llaman igual para todos. */
  function nameOf(url, method, body) {
    const path = url.slice(REST.length);
    if (path.startsWith('rpc/')) return 'RPC ' + path.slice(4) + ' ' + (body || '{}');
    let decoded = path;
    try { decoded = decodeURIComponent(path.replace(/\+/g, ' ')); } catch {}
    return method + ' ' + decoded
      .replace(/(kickoff=gt\.)(\d{4}-\d\d-\d\dT[\d:.]+Z)/, (all, head, at) =>
        Math.abs(Date.now() - Date.parse(at)) < 120000 ? head + 'ahora' : all)
      .replace(/(event_date=gte\.)(\d{4}-\d\d-\d\d)/, (all, head, day) => day === today() ? head + 'hoy' : all);
  }

  /* ---- Portada de un viaje ---- */
  function take(raw) {
    const data = JSON.parse(raw);
    return data?.datos && typeof data.datos === 'object' ? data : null;
  }
  function askPart(part) {
    const known = parts.get(part);
    if (known && (!known.at || Date.now() - known.at < FRESH_MS)) return known.ready;
    const entry = {at: 0, ready: null, begun: null};
    let begin; entry.begun = new Promise(done => { begin = done; });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    entry.ready = native(REST + 'rpc/cam_portada', {method: 'POST', signal: controller.signal, body: JSON.stringify({p_parte: part}),
      headers: {apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json'}})
      .then(async answer => {
        begin(); // Ya viene de camino: con mala cobertura, esperarla es más rápido que pedir todo suelto.
        if (!answer.ok) { if (overloaded(answer.status)) rest(); return null; }
        const raw = await answer.text(), data = take(raw);
        if (data) void keep(part, raw);
        return data;
      }).catch(() => { rest(); return null; })
      .finally(() => { clearTimeout(timer); entry.at = Date.now(); });
    parts.set(part, entry);
    return entry.ready;
  }
  const arrive = async entry =>
    await Promise.race([entry.begun.then(() => true), entry.ready.then(() => true), pause(WAIT_MS)]) ? entry.ready : null;
  async function fromPart(name) {
    if (Date.now() < directUntil) return null;
    const part = SPORTS.test(name) ? 'deportes' : 'inicio';
    // La portada de Inicio solo se pide al abrir la página (al final de este archivo).
    if (part === 'inicio' && !parts.has(part)) return null;
    const entry = parts.get(part);
    if (part === 'inicio' && entry.at && Date.now() - entry.at > FRESH_MS) return null;
    void askPart(part);
    const data = await arrive(parts.get(part));
    if (!data || (name.includes('event_date=gte.hoy') && data.hoy !== today())) return null;
    const text = answer(data, name);
    return text === null ? null : {text, status: 200};
  }

  /* Listas que cada módulo arma a su manera: se contestan con lo que ya trajo la portada. */
  function answer(data, name) {
    if (typeof data.datos[name] === 'string') return data.datos[name];
    const table = key => (data.leido ||= {})[key] ||= JSON.parse(data.datos[key] || 'null');
    try {
      if (name.startsWith('RPC ae_public_take_reply_counts ')) {
        const counts = table('#respuestas');
        const ids = [...new Set(JSON.parse(name.slice(32)).p_take_ids)].slice(0, 30);
        if (counts && ids.every(id => counts[id] !== undefined))
          return JSON.stringify(ids.map(id => ({take_id: id, reply_count: counts[id]})));
      }
      const games = /^GET (cam_(?:nfl|football)_games)\?select=id,home_score,away_score,home:\w+!home_id\(name\),away:\w+!away_id\(name\)&id=in\.\(([^)]+)\)$/.exec(name);
      if (games) {
        const known = new Map((table('#marcadores ' + games[1]) || []).map(game => [game.id, game]));
        const ids = games[2].split(',');
        if (ids.every(id => known.has(id))) return JSON.stringify(ids.map(id => known.get(id)));
      }
    } catch {}
    return null;
  }

  /* ---- Copia de emergencia: solo se lee si el servidor no contesta ---- */
  async function keep(part, raw) {
    try { await (await caches.open(STORE)).put('/' + part, new Response(raw, {headers: {'x-at': String(Date.now())}})); } catch {}
  }
  function emergency() {
    return saved ||= (async () => {
      const found = {datos: {}};
      for (const part of ['deportes', 'inicio']) {
        let data = null;
        try {
          const copy = await (await caches.open(STORE)).match('/' + part);
          if (copy && Date.now() - Number(copy.headers.get('x-at')) < KEEP_MS) data = take(await copy.text());
        } catch {}
        // Quien entra por primera vez no tiene copia propia: se usa la que se publicó con la web.
        if (!data) try {
          const copy = await native(new URL('respaldo/' + part + '.json', BASE).href);
          if (copy.ok) data = take(await copy.text());
        } catch {}
        Object.assign(found.datos, data?.datos);
        if (data?.revisiones) found.revisiones = data.revisiones;
      }
      return found;
    })();
  }

  /* ---- Lecturas ---- */
  async function read(url, init, name, anonymous) {
    const attempt = async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), LIMIT_MS);
      try {
        const answer = await native(url, {...init, signal: controller.signal});
        return {text: await answer.text(), status: answer.status, range: answer.headers.get('content-range') || ''};
      } catch (error) { return {error}; }
      finally { clearTimeout(timer); }
    };
    if (anonymous) {
      const ready = await fromPart(name);
      if (ready) return ready;
    }
    const copy = async () => {
      const text = anonymous ? answer(await emergency(), name) : null;
      return text === null ? null : {text, status: 200, old: true};
    };
    if (Date.now() < restUntil) { const known = await copy(); if (known) return known; }
    let result = await attempt();
    if (!result.error && !overloaded(result.status)) { failures = 0; return result; }
    if (++failures > 2) rest();
    else if (navigator.onLine !== false) {
      // Espera distinta en cada teléfono, para que no vuelvan todos a la vez.
      await pause(500 + Math.random() * 1500);
      result = await attempt();
      if (!result.error && !overloaded(result.status)) return result;
    }
    return await copy() || result;
  }
  function join(url, init, name, share, anonymous) {
    const headers = new Headers(init.headers);
    const id = [name, headers.get('authorization'), headers.get('accept'), headers.get('prefer')].join('\n');
    let entry = shared.get(id);
    if (!entry || (entry.until && entry.until < Date.now())) {
      const born = generation;
      entry = {until: 0, work: null};
      const mine = entry;
      mine.work = read(url, init, name, anonymous).then(result => {
        const good = !result.error && result.status >= 200 && result.status < 300;
        if (good && !result.old && born === generation) lastGood.set(id, result);
        // Lo que se pidió antes de guardar algo no sirve para quien pregunte después.
        if (!good || born !== generation) { if (shared.get(id) === mine) shared.delete(id); }
        else mine.until = Date.now() + share;
        return good ? result : lastGood.has(id) && (result.error || overloaded(result.status))
          ? {...lastGood.get(id), old: true} : result;
      });
      shared.set(id, mine);
    }
    const signal = init.signal;
    return new Promise((resolve, reject) => {
      // Si un módulo se cansa de esperar, no corta a los demás.
      const quit = () => reject(signal.reason || new DOMException('Aborted', 'AbortError'));
      if (signal?.aborted) return quit();
      signal?.addEventListener('abort', quit, {once: true});
      entry.work.then(result => result.error ? reject(result.error)
        : resolve(response(result, result.old ? 'copia' : 'red')), reject)
        .finally(() => signal?.removeEventListener('abort', quit));
    });
  }
  function invalidate(source) {
    generation++;
    // Algo acaba de cambiar: durante minuto y medio se lee en directo, hasta que la portada lo tenga.
    if (source === 'live') directUntil = Date.now() + 90000;
    shared.clear();
    lastGood.clear();
    parts.clear();
  }

  function camFetch(input, init = {}) {
    const url = typeof input === 'string' ? input : input?.url || String(input);
    if (typeof input !== 'string' && !(input instanceof URL)) return native(input, init);
    const method = (init.method || 'GET').toUpperCase();
    if (url.startsWith(AUTH)) {
      if (method === 'GET' && /\/user$/.test(url)) return join(url, init, 'GET auth/user', USER_MS, false);
      invalidate();
      return native(input, init).finally(() => invalidate());
    }
    if (!url.startsWith(REST)) {
      if (method === 'GET' || method === 'HEAD') return native(input, init);
      return native(input, init).finally(() => invalidate());
    }
    const target = url.slice(REST.length).split('?')[0];
    const rpc = target.startsWith('rpc/') ? target.slice(4) : '';
    const plain = init.body === undefined || init.body === null || typeof init.body === 'string';
    if (rpc ? QUIET.has(rpc) : PRIVATE_TABLES.has(target)) return native(input, init);
    if (plain && (rpc ? READS.has(rpc) && method === 'POST' : method === 'GET' || method === 'HEAD')) {
      const headers = new Headers(init.headers);
      const anonymous = method !== 'HEAD' && headers.get('authorization') === 'Bearer ' + KEY
        && !/pgrst\.object/.test(headers.get('accept') || '') && !/count=/.test(headers.get('prefer') || '');
      return join(url, init, nameOf(url, method, init.body), SHARE_MS, anonymous);
    }
    // Todo lo demás guarda algo: sale tal cual, una sola vez, y lo leído antes ya no vale.
    invalidate();
    return native(input, init).finally(() => invalidate());
  }

  // En qué punto estaba todo cuando se preparó la portada (lo usa cam-live-updates).
  const revisions = async () => {
    const data = parts.has('inicio') ? await arrive(parts.get('inicio')) : null;
    return (data || (Date.now() < restUntil && !signedIn() ? await emergency() : null))?.revisiones || null;
  };
  // En inglés, las notas, los Takes y las respuestas llegan ya traducidos (cam-idioma.js).
  const translate = window.camIdioma?.datos;
  const door = translate ? (input, init) => translate(camFetch(input, init), input?.url || input, (init?.method || 'GET').toUpperCase()) : camFetch;
  window.camRed = Object.freeze({fetch: door, invalidate, revisions, clave: KEY, options: {global: {fetch: door}}});
  // Se pide ya, mientras se descarga el resto. Con cuenta no: sus votos y elecciones son propios.
  if (!signedIn()) void askPart('inicio');
})();
