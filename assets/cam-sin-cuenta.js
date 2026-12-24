/* CAM SPORTS · Jugar sin cuenta (23 dic 2026, pedido de Eduard).
   Quien entra por primera vez puede votar un Take y elegir en las quinielas sin registrarse:
     · Lo que toca se queda en su teléfono (localStorage, KEY). No se manda nada al servidor y no
       suma para los demás: los porcentajes que ve son los de siempre más el suyo.
     · Después se le ofrece guardarlo con su nombre (offer). Al crear la cuenta o entrar, sync()
       lo guarda con las mismas funciones de siempre y lo borra de aquí. Los partidos que ya
       empezaron no se guardan: el servidor tampoco los acepta.
   Los Takes no necesitan nada más en cada pantalla: aquí se envuelve db.rpc, así que votar
   (ae_vote_free_take) y leer (FEEDS) dan lo mismo con cuenta que sin ella. Las quinielas leen y
   guardan con picks() y pick(). Publicar, comentar, los Picks y los grupos siguen pidiendo cuenta. */
(() => {
  'use strict';
  if (window.camSinCuenta) return;
  const KEY = 'cam_sin_cuenta_v1', KNOWN = 'cam_tuvo_cuenta_v1', LIMIT = 400;
  const VOTE = 'ae_vote_free_take', FEEDS = new Set(['ae_public_take_feed', 'ae_public_take_profile']);
  const SAVE = { nfl: ['cam_nfl_save_pick', 'p_team_id'], football: ['cam_football_save_pick', 'p_pick'] };
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const viewer = () => { try { return typeof currentUser !== 'undefined' ? currentUser : null; } catch { return null; } };
  const here = window.matchMedia?.('(pointer: coarse)').matches ? 'este teléfono' : 'este navegador';

  /* ---------- Lo guardado: {takes:{id:{v,at}}, nfl:{partido:{v,k,at}}, football:{…}} ---------- */
  const group = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  function read() {
    let all = null;
    try { all = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
    return { takes: group(all?.takes), nfl: group(all?.nfl), football: group(all?.football) };
  }
  function write(all) {
    try {
      for (const name of ['takes', 'nfl', 'football']) {
        const rows = Object.entries(all[name]);
        if (rows.length > LIMIT) all[name] = Object.fromEntries(rows.sort((a, b) => b[1].at - a[1].at).slice(0, LIMIT));
      }
      if (['takes', 'nfl', 'football'].some(name => Object.keys(all[name]).length)) localStorage.setItem(KEY, JSON.stringify(all));
      else localStorage.removeItem(KEY);
      return true;
    } catch { return false; }
  }
  // Sin localStorage (algunas ventanas privadas) no hay dónde guardarlo: se pide la cuenta, como antes.
  let on = false;
  try { localStorage.setItem(KEY + '_prueba', '1'); localStorage.removeItem(KEY + '_prueba'); on = Boolean(client()?.rpc); } catch {}

  const c = client(), real = c?.rpc ? c.rpc.bind(c) : null;
  const session = async () => { try { return (await c.auth.getSession())?.data?.session?.user || null; } catch { return null; } };

  /* ---------- Takes ---------- */
  // Tocar otra vez lo mismo quita el voto, igual que en el servidor, que devuelve el voto que queda.
  async function vote(args) {
    if (await session()) return real(VOTE, args);
    const id = String(args?.p_take_id || ''), value = Number(args?.p_value), all = read();
    const same = all.takes[id]?.v === value;
    if (same) delete all.takes[id]; else all.takes[id] = { v: value, at: Date.now() };
    return id && [1, -1].includes(value) && write(all) ? { data: same ? 0 : value, error: null }
      : { data: null, error: { message: 'Crea tu cuenta para votar.' } };
  }
  // También con sesión, mientras sync() termina: así el voto no desaparece un momento al entrar.
  function merge(result) {
    if (!Array.isArray(result?.data)) return result;
    const { takes } = read(), me = viewer()?.id;
    return { ...result, data: result.data.map(t => {
      const mine = takes[String(t?.id)]?.v;
      if (!mine || Number(t.my_vote) || (me && String(t.author_id) === String(me))) return t;
      const key = mine === 1 ? 'upvotes' : 'downvotes';
      return { ...t, my_vote: mine, [key]: (Number(t[key]) || 0) + 1 };
    }) };
  }
  if (on) c.rpc = (name, args, options) => name === VOTE ? vote(args)
    : FEEDS.has(name) && Object.keys(read().takes).length ? real(name, args, options).then(merge)
    : real(name, args, options);
  const has = id => on && !viewer() && Boolean(read().takes[String(id)]);
  // «Contigo, 3 de 4 lo firman.» El voto propio ya va contado en upvotes o downvotes.
  function tally(t) {
    const up = Math.max(0, Number(t.upvotes) || 0), down = Math.max(0, Number(t.downvotes) || 0), total = up + down;
    const yes = Number(t.my_vote) === 1, side = yes ? up : down;
    if (total <= 1) return 'Eres el primero en votar.';
    if (side <= 1) return 'Por ahora nadie más lo ve así.';
    return 'Contigo, ' + side + ' de ' + total + (yes ? ' lo firman.' : ' lo ven burrada.');
  }

  /* ---------- Quinielas ---------- */
  const picks = kind => on ? new Map(Object.entries(read()[kind]).map(([id, row]) => [id, row.v])) : new Map();
  function pick(kind, game, value) {
    if (!on || !SAVE[kind] || !game?.id) return false;
    const all = read();
    all[kind][String(game.id)] = { v: value, k: Date.parse(game.kickoff) || 0, at: Date.now() };
    return write(all);
  }

  /* ---------- Guardarlo con su nombre ---------- */
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  function summary(votes, games) {
    return [votes ? plural(votes, 'voto', 'votos') : '', games ? plural(games, 'partido', 'partidos') : ''].filter(Boolean).join(' y ');
  }
  // Los partidos que ya empezaron no se prometen.
  function pending() {
    const all = read(), open = [...Object.values(all.nfl), ...Object.values(all.football)].filter(row => row.k > Date.now()).length;
    return { votes: Object.keys(all.takes).length, games: open };
  }
  function hint() {
    if (!on) return '';
    const { votes, games } = pending(), text = summary(votes, games);
    return text ? 'Tienes ' + text + ' en ' + here + '. Al entrar se ' + (votes + games === 1 ? 'guarda' : 'guardan') + ' con tu nombre.' : '';
  }
  function enter() { window.openUserAuthModal?.(); }
  /* La oferta, siempre dentro de lo que se acaba de tocar: ni ventanas ni barras que tapen.
     kind: 'voto' o 'partido'. */
  function offer(kind) {
    const box = document.createElement('div'), text = document.createElement('span'), go = document.createElement('button');
    box.className = 'cam-sc';
    text.textContent = kind === 'partido' ? 'Para sumar puntos,' : 'Tu voto está solo en ' + here + '.';
    go.type = 'button'; go.className = 'cam-sc-go';
    go.textContent = kind === 'partido' ? 'crea tu cuenta antes ›' : 'Guárdalo con tu nombre ›';
    if (kind === 'partido') go.setAttribute('aria-label', 'Crea tu cuenta antes del partido');
    go.addEventListener('click', enter);
    box.append(text, ' ', go);
    return box;
  }

  // Un error con código lo dio el servidor (Take sellado, partido cerrado): no sirve repetirlo.
  const refused = error => Boolean(error?.code);
  const drop = (name, id) => { const all = read(); delete all[name][id]; write(all); };
  async function inGroups(rows, run) { for (let i = 0; i < rows.length; i += 4) await Promise.all(rows.slice(i, i + 4).map(run)); }
  async function sync(user) {
    const all = read(), takes = Object.entries(all.takes);
    let votes = 0, games = 0, late = 0;
    if (takes.length) {
      const feed = await real('ae_public_take_feed', { p_sport: 'all' });
      const rows = new Map((feed?.data || []).map(t => [String(t.id), t]));
      if (!feed?.error) await inGroups(takes, async ([id, { v }]) => {
        const t = rows.get(id);
        // Votar lo mismo dos veces quitaría el voto: si la cuenta ya lo tenía, no se toca.
        if (String(t?.author_id || '') === String(user.id) || Number(t?.my_vote) === v) { drop('takes', id); return; }
        let r = await real(VOTE, { p_take_id: id, p_value: v });
        if (!r?.error && Number(r?.data) === 0) r = await real(VOTE, { p_take_id: id, p_value: v });
        if (!r?.error) votes++;
        if (!r?.error || refused(r.error)) drop('takes', id);
      });
    }
    for (const kind of Object.keys(SAVE)) await inGroups(Object.entries(all[kind]), async ([id, row]) => {
      if (row.k <= Date.now()) { if (row.k > Date.now() - 6048e5) late++; drop(kind, id); return; }
      const [name, key] = SAVE[kind], r = await real(name, { p_game_id: id, [key]: row.v });
      if (!r?.error) games++; else if (refused(r.error)) late++;
      if (!r?.error || refused(r.error)) drop(kind, id);
    });
    // También si la cuenta ya lo había votado: el número que se veía contaba los dos.
    if (takes.length) document.dispatchEvent(new Event('ae:takes-updated'));
    const saved = summary(votes, games);
    const lost = late ? (late === 1 ? 'Un partido ya estaba cerrado y no cuenta.' : late + ' partidos ya estaban cerrados y no cuentan.') : '';
    if (saved || lost) announce([saved ? (votes + games === 1 ? 'Guardado' : 'Guardados') + ' con tu nombre: ' + saved + '.' : '', lost].filter(Boolean).join(' '));
  }
  // El aviso espera a que se cierre la ventana de la cuenta (después de crearla enseña el código).
  function announce(text) {
    const modal = document.getElementById('userAuthModal');
    if (modal && !modal.classList.contains('hidden')) { setTimeout(announce, 500, text); return; }
    if (typeof notifyCommunity === 'function') notifyCommunity(text);
  }
  let running = null;
  // Quien lee los pronósticos de la cuenta espera a esto: así no sale vacío lo que se está guardando.
  function synced() {
    if (!on || !localStorage.getItem(KEY)) return Promise.resolve();
    return running ||= session().then(user => user ? sync(user) : null).catch(() => null).finally(() => { running = null; });
  }
  if (on) c.auth?.onAuthStateChange?.((event, current) => {
    if (!current?.user) return;
    try { localStorage.setItem(KNOWN, '1'); } catch {}
    setTimeout(synced, 0);
  });

  // Quien nunca ha entrado en este teléfono ve «Crear cuenta»; los demás, «Iniciar sesión».
  const known = () => { try { return localStorage.getItem(KNOWN) === '1'; } catch { return true; } };
  window.camSinCuenta = Object.freeze({ on, here, has, tally, picks, pick, hint, offer, enter, synced, known });
})();
