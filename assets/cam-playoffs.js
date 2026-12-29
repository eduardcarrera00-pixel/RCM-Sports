/* CAM SPORTS · El cuadro de playoffs de la NFL (24 dic 2026, pedido de Eduard).
   Lo trae cam-playoffs-carga.js solo si hay cuadro (o a un admin, en vista de admin). Pinta tres cosas:
     1. La pestaña «Cuadro» de NFL (#camPlayoffs): AFC y NFC con sus llaves, el Super Bowl en el templo de
        la quiniela (cam-templo.js) y, al final, el campeón en su trofeo. Se toca quién pasa y avanza solo.
     2. La tarjeta de Inicio y de NFL › Hoy (.cam-po-card), que lleva a la pestaña.
     3. En vista de admin: abrir el cuadro con los 14 de ESPN y poner a mano un resultado que falte.
   Reglas de la NFL: el 1.º descansa en la Wild Card y luego juega contra el peor que siga vivo. Por eso,
   al elegir los tres partidos, el del peor sube junto al 1.º: las llaves siempre dicen la verdad.
   Elegir es guardar. Sin cuenta se queda en el aparato y se guarda solo al entrar. El cierre lo decide el
   servidor: el primer partido de la Wild Card. Los puntos y los aciertos también vienen calculados. */
(() => {
  'use strict';
  if (window.camPlayoffs) return;
  const CONFS = ['AFC', 'NFC'], FULL = { AFC: 'Conferencia Americana', NFC: 'Conferencia Nacional' };
  const WC = [[2, 7], [3, 6], [4, 5]], TOTAL = 13, DONE_DAYS = 7;
  const WEEK = { wc: 19, div: 20, conf: 21, sb: 22 }, ROUND = { wc: 'Wild Card', div: 'Divisional', conf: 'Finales de conferencia', sb: 'Super Bowl' };
  const T = window.CamTemplo;
  const el = (tag, cls, text, attrs) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) n.setAttribute(k, String(v));
    return n;
  };
  const button = (cls, text, run, attrs) => { const b = el('button', cls, text, attrs); b.type = 'button'; b.addEventListener('click', run); return b; };
  const drawing = (cls, svg) => { const s = el('span', cls, null, { 'aria-hidden': 'true' }); s.innerHTML = svg; return s; };
  const client = () => { try { return typeof db !== 'undefined' ? db : null; } catch { return null; } };
  const viewer = () => { try { return typeof currentUser !== 'undefined' ? currentUser : null; } catch { return null; } };
  const isAdmin = () => { try { return typeof currentAdmin !== 'undefined' && !!currentAdmin; } catch { return false; } };
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const nb = '\u00a0';

  /* ---------- Equipos y fechas ---------- */
  const catalog = () => { try { return typeof NFL_TEAMS !== 'undefined' ? NFL_TEAMS : []; } catch { return []; } };
  const teamOf = id => catalog().find(t => t.id === id) || null;
  const full = id => teamOf(id)?.name || id;
  const nick = id => full(id).trim().split(/\s+/).pop();
  // El escudo no se anuncia: el nombre siempre va al lado. Si no carga, las siglas. Sobre azul o teja también de día
  // (la tarjeta, un fallo) va el de fondo oscuro: el azul marino de Giants o Patriots se perdería.
  function crest(id, onDark) {
    const box = el('span', 'cam-po-crest'), logo = teamOf(id)?.logo, night = onDark && window.camEscudos?.nightOf(logo || '') || '';
    box.append(el('span', 'cam-po-crest-text', id, { 'aria-hidden': 'true' }));
    if (/^https:\/\//.test(logo || '')) {
      const img = el('img', null, null, { alt: '', decoding: 'async', width: 64, height: 64 });
      img.addEventListener('load', () => box.classList.add('is-loaded'));
      img.addEventListener('error', () => { if (night && img.getAttribute('src') === night) img.src = logo; else img.remove(); });
      img.src = night || logo;
      box.append(img);
    }
    return box;
  }
  const parts = (value, options) => new Intl.DateTimeFormat('es', { timeZone: window.camZona || 'America/Toronto', ...options }).format(new Date(value)).replace(/\./g, '');
  const day = value => T.relativeDay(value) || parts(value, { weekday: 'short' }) + ' ' + parts(value, { day: 'numeric', month: 'short' });
  function left(value) {
    const m = Math.max(1, Math.round((Date.parse(value) - Date.now()) / 6e4)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    if (d) return d + nb + 'd' + (h ? nb + h + nb + 'h' : '');
    return h ? h + nb + 'h' : m + nb + 'min';
  }
  function roman(n) {
    let out = '';
    for (const [value, text] of [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= value) { out += text; n -= value; }
    return out;
  }

  /* ---------- Estado ---------- */
  let state = null, draft = null, draftFor = '', saving = false, saveAgain = false, failed = '', view = null, fresh = null, crowned = false;
  let board = null, boardOpen = false, table = null, adminNote = '', adminBusy = false;
  const P = () => state?.playoffs || null;
  const superBowl = () => 'Super Bowl ' + roman((P()?.season || new Date().getFullYear()) - 1965);
  const isOpen = () => !!P()?.open && Date.parse(P().closes_at) > Date.now();
  const seeds = conf => state.seeds.filter(s => s.conf === conf);
  const seedRow = id => state.seeds.find(s => s.team_id === id) || null;
  const seedOf = id => seedRow(id)?.seed || 0;
  const bySeed = (c, seed) => seeds(CONFS[c]).find(s => s.seed === seed)?.team_id || null;
  const points = stage => state.points?.[stage] || 0;
  const empty = () => ({ wc: Array(6).fill(null), div: Array(4).fill(null), conf: [null, null], sb: null });
  const count = b => [...b.wc, ...b.div, ...b.conf, b.sb].filter(Boolean).length;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // Los dos cruces de la Divisional: [1.º contra el peor que pasó] y [los otros dos]. Nulo si falta alguno.
  function divPairs(b, c) {
    const won = b.wc.slice(c * 3, c * 3 + 3);
    if (won.some(id => !id)) return null;
    won.sort((x, y) => seedOf(x) - seedOf(y));
    return [[bySeed(c, 1), won[2]], [won[0], won[1]]];
  }
  const confPair = (b, c) => { const pair = b.div.slice(c * 2, c * 2 + 2); return pair.every(Boolean) ? pair.sort((x, y) => seedOf(x) - seedOf(y)) : null; };
  // Al cambiar algo atrás, lo de delante se conserva mientras siga siendo posible.
  function clean(b) {
    for (const c of [0, 1]) {
      const pairs = divPairs(b, c), before = b.div.slice(c * 2, c * 2 + 2).filter(Boolean);
      for (const k of [0, 1]) {
        const keep = pairs ? pairs[k].filter(id => before.includes(id)) : [];
        b.div[c * 2 + k] = keep.length === 1 ? keep[0] : null;
      }
      if (!confPair(b, c)?.includes(b.conf[c])) b.conf[c] = null;
    }
    if (!b.conf.every(Boolean) || !b.conf.includes(b.sb)) b.sb = null;
    return b;
  }
  function saved() {
    const b = empty();
    for (const p of state.mine || []) if (p.stage === 'sb') b.sb = p.team_id; else b[p.stage][p.slot] = p.team_id;
    return b;
  }
  // El cuadro de verdad, con lo que ya se jugó.
  function real() {
    const b = empty(), won = stage => state.results.filter(r => r.stage === stage).map(r => r.winner_id);
    for (const id of won('wc')) { const row = seedRow(id); if (row) b.wc[CONFS.indexOf(row.conf) * 3 + Math.min(row.seed, 9 - row.seed) - 2] = id; }
    for (const c of [0, 1]) {
      const pairs = divPairs(b, c), div = won('div');
      if (pairs) for (const k of [0, 1]) b.div[c * 2 + k] = pairs[k].find(id => div.includes(id)) || null;
      b.conf[c] = won('conf').find(id => seedRow(id)?.conf === CONFS[c]) || null;
    }
    b.sb = won('sb')[0] || null;
    return b;
  }
  const outcome = (stage, slot) => { const p = (state.mine || []).find(x => x.stage === stage && x.slot === slot); return p ? p.won === true ? 'hit' : p.won === false ? 'miss' : 'live' : null; };
  const champion = () => state.results.find(r => r.stage === 'sb') || null;
  const gone = id => state.results.some(r => r.loser_id === id);
  const game = (stage, a, b) => state.games.find(g => g.week === WEEK[stage] && [g.home_id, g.away_id].includes(a) && [g.home_id, g.away_id].includes(b)) || null;
  const scoreOf = (g, id) => g && ['final', 'live'].includes(g.status) && g.home_score != null ? (g.home_id === id ? g.home_score : g.away_score) : null;
  const tally = () => (state.mine || []).reduce((n, p) => p.won ? { points: n.points + points(p.stage), hits: n.hits + 1 } : n, { points: 0, hits: 0 });
  // La ronda que se está jugando (o la que sigue).
  function round() {
    const played = stage => state.results.filter(r => r.stage === stage).length;
    return played('wc') < 6 ? 'wc' : played('div') < 4 ? 'div' : played('conf') < 2 ? 'conf' : 'sb';
  }

  /* ---------- Lo elegido: en el aparato mientras no esté en la cuenta ---------- */
  const key = who => 'cam:playoffs:' + (who || 'anon') + ':' + P().id;
  const valid = raw => raw && Array.isArray(raw.wc) && raw.wc.length === 6 && Array.isArray(raw.div) && raw.div.length === 4 && Array.isArray(raw.conf) && raw.conf.length === 2
    && raw.wc.every((id, i) => !id || (seedRow(id)?.conf === CONFS[i < 3 ? 0 : 1] && WC[i % 3].includes(seedOf(id))));
  function stored(who) { try { const raw = JSON.parse(localStorage.getItem(key(who)) || 'null'); return valid(raw) ? clean({ wc: raw.wc, div: raw.div, conf: raw.conf, sb: raw.sb || null }) : null; } catch { return null; } }
  function keep() { try { localStorage.setItem(key(viewer()?.id), JSON.stringify(draft)); } catch {} }
  const forget = who => { try { localStorage.removeItem(key(who)); } catch {} };
  function recover() {
    const who = viewer()?.id || null;
    draft = stored(who) || saved();
    // Quien lo armó sin cuenta y entra no lo pierde, pero nunca pisa uno que ya tuviera guardado.
    if (who && !count(saved())) { const guest = stored(null); if (guest && count(guest)) { draft = guest; keep(); forget(null); } }
    draftFor = who + ':' + P().id;
  }

  async function save() {
    if (!viewer() || !isOpen() || same(draft, saved())) return;
    if (saving) { saveAgain = true; return; }
    saving = true; failed = ''; hints();
    const sent = JSON.parse(JSON.stringify(draft));
    try {
      const { error } = await client().rpc('cam_playoffs_save', { p_playoffs: P().id, p_picks: sent });
      if (error) throw error;
      state.mine = ['wc', 'div', 'conf'].flatMap(stage => sent[stage].map((team_id, slot) => ({ stage, slot, team_id, won: null })).filter(p => p.team_id));
      if (sent.sb) state.mine.push({ stage: 'sb', slot: 0, team_id: sent.sb, won: null });
      if (same(draft, sent)) forget(viewer().id);
    } catch (error) { failed = error?.code && error.message ? error.message + '.' : 'No se pudo guardar.'; }
    finally {
      saving = false;
      if (saveAgain) { saveAgain = false; if (!failed) { void save(); return; } }
      hints(); cards();
    }
  }
  function pick(stage, slot, id) {
    if (!isOpen()) { render(); return; }
    const before = stage === 'sb' ? draft.sb : draft[stage][slot], next = before === id ? null : id;
    if (stage === 'sb') draft.sb = next; else draft[stage][slot] = next;
    clean(draft); keep();
    fresh = next; crowned = stage === 'sb' && !!next;
    render({ stage, id });
    cards();
    void save();
  }

  /* ---------- Una casilla ---------- */
  const CHECK = '<svg viewBox="0 0 24 24" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', CROSS = '<svg viewBox="0 0 24 24" focusable="false"><path d="M7 7l10 10M17 7 7 17"/></svg>';
  const SAYS = { wc: 'pasa a la Divisional', div: 'llega a la final de conferencia', conf: 'llega al Super Bowl', sb: 'gana el Super Bowl' };
  function cell(id, o) {
    if (!id) return el('span', 'cam-po-team is-empty', o.waiting || 'Por definir');
    const on = o.chosen === id, open = o.mode === 'open' && o.ready;
    const result = on && o.mode === 'mine' ? outcome(o.stage, o.slot) : null, won = o.mode === 'real' && on;
    const cls = 'cam-po-team' + (on && result !== 'live' && result !== 'miss' ? ' is-gold' : '') + (result ? ' is-' + result : '') + (o.chosen && !on ? ' is-out' : '') + (fresh === id && o.entering ? ' is-new' : '');
    const n = el(open ? 'button' : 'span', cls, null, { 'data-team': id, 'data-stage': o.stage });
    const name = el('span', 'cam-po-name' + (nick(id).length > 8 ? ' is-long' : ''));
    name.append(el('span', 'cam-po-abbr', id, { 'aria-hidden': 'true' }), el('span', 'cam-po-nick', nick(id), { 'aria-hidden': 'true' }));
    n.append(el('span', 'cam-po-seed', seedOf(id), { 'aria-hidden': 'true' }), crest(id, result === 'miss'), name);
    const score = o.mode === 'real' ? scoreOf(o.game, id) : null;
    if (score != null) n.append(el('span', 'cam-po-score', score, { 'aria-hidden': 'true' }));
    else if (on && result !== 'live') n.append(drawing('cam-po-mark', result === 'miss' ? CROSS : CHECK));
    const said = full(id) + ', ' + seedOf(id) + '.º de la ' + seedRow(id).conf;
    if (open) {
      n.type = 'button';
      n.setAttribute('aria-pressed', String(on));
      n.setAttribute('aria-label', said + ': ' + SAYS[o.stage]);
      n.addEventListener('click', () => pick(o.stage, o.slot, id));
    } else n.append(el('span', 'cam-po-sr', said + (score != null ? ', ' + score + ' puntos' : '') + (result === 'hit' ? ', acertaste' : result === 'miss' ? ', fallaste' : on && !won ? ', lo elegiste' : won ? ', ganó' : '')));
    return n;
  }
  function match(ids, o) {
    const m = el('div', 'cam-po-match' + (o.ready ? '' : ' is-waiting'), null, { role: 'group', 'aria-label': o.label, 'data-key': o.key });
    for (const id of ids) m.append(cell(id, o));
    return m;
  }

  /* ---------- Una conferencia ---------- */
  function conference(c, b, mode) {
    const conf = CONFS[c], box = el('section', 'cam-po-conf', null, { 'data-conf': conf, 'aria-labelledby': 'camPo' + conf });
    const band = el('div', 'cam-po-band');
    band.append(el('h3', 'cam-po-conf-name', conf, { id: 'camPo' + conf }), el('span', null, FULL[conf]));
    const heads = el('div', 'cam-po-heads', null, { 'aria-hidden': 'true' });
    for (const [stage, text] of [['wc', 'Wild Card'], ['div', 'Divisional'], ['conf', 'Final ' + conf]]) {
      const h = el('span', null, text); h.append(el('small', null, points(stage) + ' pts')); heads.append(h);
    }
    const tree = el('div', 'cam-po-tree');
    const col = name => { const n = el('div', 'cam-po-col is-' + name); tree.append(n); return n; };
    const pairs = divPairs(b, c), final = confPair(b, c), one = bySeed(c, 1);

    // Wild Card: arriba descansa el 1.º; justo debajo, el partido del que le toca.
    const first = col('wc'), bye = el('div', 'cam-po-bye', null, { role: 'group', 'aria-label': full(one) + ' descansa en la Wild Card' });
    const rest = el('span', 'cam-po-team is-bye'), name = el('span', 'cam-po-name');
    name.append(el('span', 'cam-po-abbr', one), el('span', 'cam-po-nick', nick(one)), el('small', null, 'Descansa', { 'data-short': 'Libre' }));
    rest.append(el('span', 'cam-po-seed', 1), crest(one), name);
    bye.append(rest); first.append(bye);
    const lowest = pairs ? b.wc.slice(c * 3, c * 3 + 3).indexOf(pairs[0][1]) : 2;
    const order = [lowest, ...[2, 1, 0].filter(i => i !== lowest)];
    for (const i of order) {
      const slot = c * 3 + i, ids = WC[i].map(seed => bySeed(c, seed));
      first.append(match(ids, { mode, stage: 'wc', slot, ready: true, chosen: b.wc[slot], key: conf + 'wc' + i, game: game('wc', ...ids), label: 'Wild Card: ' + full(ids[0]) + ' contra ' + full(ids[1]) }));
    }
    const second = col('div');
    for (const k of [0, 1]) {
      // Mientras falten partidos se ve quién va pasando, sin poder tocarlo.
      const ids = pairs ? pairs[k] : k ? [order[1], order[2]].map(i => b.wc[c * 3 + i]) : [one, b.wc[c * 3 + order[0]]], slot = c * 2 + k;
      second.append(match(ids, { mode, stage: 'div', slot, ready: !!pairs, chosen: b.div[slot], entering: true, key: conf + 'div' + k, game: game('div', ...ids), label: 'Divisional: ' + ids.map(id => id ? full(id) : 'por definir').join(' contra ') }));
    }
    const ids = final || b.div.slice(c * 2, c * 2 + 2);
    col('conf').append(match(ids, { mode, stage: 'conf', slot: c, ready: !!final, chosen: b.conf[c], entering: true, key: conf + 'conf', game: game('conf', ...ids), label: 'Final de la ' + conf + ': ' + ids.map(id => id ? full(id) : 'por definir').join(' contra ') }));
    for (const line of ['a', 'b', 'c']) tree.append(el('i', 'cam-po-line is-' + line, null, { 'aria-hidden': 'true' }));
    box.append(band, heads, tree);
    return box;
  }

  /* ---------- El Super Bowl: el templo de «¿Quién gana?» ---------- */
  function finalTemple(b, mode) {
    const [afc, nfc] = b.conf, g = afc && nfc ? game('sb', afc, nfc) : state.games.find(x => x.week === 22) || null;
    const ready = !!(afc && nfc), open = mode === 'open' && ready, result = mode === 'mine' && b.sb ? outcome('sb', 0) : null;
    const side = (id, conf) => {
      if (!id) return T.column({ attrs: { 'data-conf': conf }, open: false, dim: true, crest: el('span', 'cam-po-crest is-ghost', conf, { 'aria-hidden': 'true' }), name: 'Por definir', sub: 'Campeón ' + conf });
      const on = b.sb === id;
      const node = T.column({ attrs: { 'data-team': id, 'data-stage': 'sb' }, open, chosen: on && result !== 'miss', won: mode === 'real' && on, dim: !!b.sb && !on || result === 'miss' && on,
        crest: crest(id), name: nick(id), score: mode === 'real' ? scoreOf(g, id) : null, sub: result === 'miss' && on ? 'Tu campeón' : 'Campeón ' + conf,
        label: open ? full(id) + ' ' + SAYS.sb : full(id) + ', campeón de la ' + conf + (on ? mode === 'real' ? ', ganó' : ', tu campeón' : ''), choose: () => pick('sb', 0, id) });
      if (fresh === id && !b.sb) node.classList.add('is-new');
      return node;
    };
    return T.build({ titleId: 'camPoFinal', title: superBowl(), state: open ? 'open' : 'closed', sides: [side(afc, 'AFC'), side(nfc, 'NFC')],
      mid: g && Date.parse(g.kickoff) > Date.now() ? [parts(g.kickoff, { day: 'numeric', month: 'short' })] : [], base: { label: 'Vale', value: points('sb') + ' pts' } });
  }

  /* ---------- El campeón, en su trofeo ----------
     Una crátera griega con el escudo en el centro, entre laureles y sobre los escalones del templo; mientras
     no hay campeón lleva un balón. Dibujo propio: no es el trofeo de la liga. */
  const leaves = Array.from({ length: 9 }, (_, i) => { const deg = 122 + i * 12.5, a = deg * Math.PI / 180, x = 132 + 112 * Math.cos(a), y = 104 + 92 * Math.sin(a), size = 1.12 - i * .045;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(deg + 90).toFixed(1)}) scale(${size.toFixed(2)})"><path d="M0 0C2-9 12-14 22-12 18-3 9 3 0 0Z"/><path d="M0 0C4 8 13 11 22 8 16 0 8-4 0 0Z"/></g>`; }).join('');
  const TROPHY = '<svg viewBox="0 0 264 214" focusable="false">'
    + `<g class="is-laurel"><g>${leaves}</g><g transform="translate(264 0) scale(-1 1)">${leaves}</g></g>`
    + '<path class="is-handle" d="M84 52C58 44 48 66 58 86c7 14 20 20 34 19M180 52c26-8 36 14 26 34-7 14-20 20-34 19"/>'
    + '<path class="is-cup" d="M76 34h112v9h-6c1 44-8 78-38 88v14h20v10h-64v-10h20v-14c-30-10-39-44-38-88h-6Z"/>'
    + '<path class="is-step" d="M92 160h80v12H92ZM80 174h104v12H80ZM66 188h132v14H66Z"/>'
    + '<path class="is-yard" d="M98 160v5M110 160v5M122 160v5M142 160v5M154 160v5M166 160v5M88 174v5M103 174v5M118 174v5M146 174v5M161 174v5M176 174v5M76 188v6M94 188v6M112 188v6M152 188v6M170 188v6M188 188v6"/>'
    + '<circle class="is-disc" cx="132" cy="84" r="33"/>'
    + '<g class="is-ball" transform="translate(132 84) rotate(-28)"><path d="M-23 0C-14-17 14-17 23 0 14 17-14 17-23 0Z"/><path class="is-lace" d="M-9 0H9M-6-3.5v7M0-3.5v7M6-3.5v7"/></g></svg>';
  function trophy(id, cls) {
    const box = el('span', 'cam-po-cup' + (id ? ' has-champ' : '') + (cls ? ' ' + cls : ''), null, { 'aria-hidden': 'true' });
    box.innerHTML = TROPHY;
    if (id) box.append(crest(id));
    return box;
  }
  function championBlock(id, o) {
    const box = el('div', 'cam-po-champ' + (id ? ' is-lit' : '') + (o.enter ? ' is-crowned' : '') + (o.lost ? ' is-lost' : ''), null, { 'aria-live': 'polite' });
    box.append(trophy(id), el('p', 'cam-po-champ-label', o.label));
    if (id) box.append(el('strong', 'cam-po-champ-name', full(id)));
    if (o.note) box.append(el('p', 'cam-po-champ-note', o.note));
    return box;
  }

  /* ---------- La línea que dice si está guardado ---------- */
  let hintBox = null, meter = null;
  function hints() {
    if (meter?.isConnected) meter.textContent = count(draft) + ' de ' + TOTAL;
    if (!hintBox?.isConnected || !isOpen()) return;
    const n = count(draft), who = viewer(), missing = TOTAL - n, until = 'Se cierra ' + day(P().closes_at) + ', ' + T.hour(P().closes_at).replace(/\.$/, '');
    const next = missing === 1 && draft.conf.every(Boolean) ? 'Te falta el campeón' : 'Te ' + (missing === 1 ? 'falta ' : 'faltan ') + missing;
    if (failed) { const again = button('cam-po-link', 'Reintentar', () => void save()); const p = T.hint(failed, 'error'); p.append(' ', again); hintBox.replaceChildren(p); return; }
    const list = [];
    if (!n) list.push(el('p', 'cam-po-note', until + '.'));
    else if (saving) list.push(T.hint('Guardando…'));
    else {
      list.push(T.hint((who ? 'Guardado' : 'Guardado en ' + (window.camSinCuenta?.here || 'este aparato')) + (missing ? '. ' + next : ''), 'saved'), el('p', 'cam-po-note', until + '. Hasta entonces puedes cambiarlo.'));
      if (!who && window.camSinCuenta) list.push(window.camSinCuenta.offer('partido'));
    }
    hintBox.replaceChildren(...list);
  }

  /* ---------- Cómo van los demás (cuando ya se cerró) ---------- */
  async function loadBoard() {
    try { const { data, error } = await client().rpc('cam_playoffs_leaderboard', { p_playoffs: P().id }); if (error) throw error; board = Array.isArray(data) ? data : []; } catch { board = []; }
    render();
  }
  function boardBlock() {
    const box = el('section', 'cam-po-board');
    box.append(button('cam-po-link', boardOpen ? 'Ocultar cómo van los demás' : 'Cómo van los demás ›', () => { boardOpen = !boardOpen; render(); if (boardOpen) void loadBoard(); }, { 'aria-expanded': boardOpen }));
    if (!boardOpen) return box;
    if (!board) { box.append(el('p', 'cam-po-note', 'Cargando…')); return box; }
    if (!board.length) { box.append(el('p', 'cam-po-note', 'Nadie armó su cuadro esta vez.')); return box; }
    const list = el('ol', 'cam-po-list');
    for (const r of board.slice(0, 20)) {
      const row = el('li', r.user_id === viewer()?.id ? 'is-me' : null), who = el('span', 'cam-po-who', '@' + String(r.username || 'Aficionado').replace(/^@+/, ''));
      const champ = el('span', 'cam-po-his' + (r.champion_id && gone(r.champion_id) ? ' is-gone' : ''));
      if (r.champion_id) champ.append(crest(r.champion_id), el('span', 'cam-po-sr', 'su campeón: ' + full(r.champion_id)));
      row.append(el('span', 'cam-po-rank', r.rank_position), who, champ, el('strong', null, plural(Number(r.points), 'pt', 'pts')));
      list.append(row);
    }
    box.append(list);
    return box;
  }
  function rules() {
    const d = el('details', 'cam-po-rules');
    d.append(el('summary', null, '¿Cómo funciona?'));
    for (const text of ['El primero de cada conferencia descansa en la Wild Card. Después juega contra el peor que siga vivo, así que los cruces cambian según lo que elijas.',
      'Cada acierto suma en la quiniela NFL: ' + points('wc') + ' puntos en la Wild Card, ' + points('div') + ' en la Divisional, ' + points('conf') + ' en las finales de conferencia y ' + points('sb') + ' por el campeón. Fallar no resta.',
      'Cuenta que el equipo pase, aunque el rival no sea el que pusiste.']) d.append(el('p', null, text));
    return d;
  }

  /* ---------- La pestaña ---------- */
  const root = el('section', 'cam-po', null, { id: 'camPlayoffs', 'aria-label': 'Cuadro de playoffs de la NFL' });
  const main = document.getElementById('mainContent');
  root.hidden = true;
  main?.append(root);
  const onTab = () => document.body.dataset.camSection === 'nfl' && document.body.dataset.camTab === 'cuadro';
  function title(text, aside) { const head = el('header', 'cam-po-head'); head.append(el('h2', 'cam-po-title', text)); if (aside) head.append(aside); return head; }

  function openView() {
    meter = el('span', 'cam-po-meter');
    hintBox = el('div', 'cam-po-hints');
    const list = [title('Arma tu cuadro', meter), el('p', 'cam-po-lead', 'Toca quién pasa en cada partido, hasta el campeón.')];
    const trees = el('div', 'cam-po-board-grid');
    trees.append(conference(0, draft, 'open'), conference(1, draft, 'open'));
    const end = el('div', 'cam-po-end');
    end.append(finalTemple(draft, 'open'), championBlock(draft.sb, { label: draft.sb ? 'Tu campeón' : 'Aquí sale tu campeón', enter: crowned }));
    trees.append(end);
    list.push(trees, hintBox, rules());
    return list;
  }
  function closedView() {
    const mine = saved(), has = count(mine) > 0, end = champion(), sum = tally();
    const shown = has && view !== 'real' ? 'mine' : 'real', b = shown === 'mine' ? mine : real(), list = [];
    if (end) list.push(championBlock(end.winner_id, { label: 'Campeón del ' + superBowl() }));
    list.push(title(end ? 'El cuadro' : has ? 'Tu cuadro' : 'Así va el cuadro', has ? el('span', 'cam-po-meter', plural(sum.points, 'punto', 'puntos') + ' · ' + sum.hits + ' de ' + count(mine)) : null));
    if (has) {
      const tabs = el('div', 'cam-po-switch', null, { role: 'group', 'aria-label': 'Qué cuadro ver' });
      for (const [name, text] of [['mine', 'El mío'], ['real', 'El de verdad']]) tabs.append(button(null, text, () => { view = name; render(); root.querySelector('.cam-po-switch [aria-pressed="true"]')?.focus({ preventScroll: true }); }, { 'aria-pressed': shown === name }));
      list.push(tabs);
    } else if (!end) list.push(el('p', 'cam-po-lead', 'El cuadro se cerró al empezar la Wild Card. Los partidos se eligen en Quiniela.'));
    const trees = el('div', 'cam-po-board-grid'), last = el('div', 'cam-po-end');
    trees.append(conference(0, b, shown), conference(1, b, shown));
    last.append(finalTemple(b, shown));
    if (shown === 'mine' && b.sb) {
      const how = outcome('sb', 0);
      if (!(how === 'hit' && end)) last.append(championBlock(b.sb, { lost: how === 'miss', label: 'Tu campeón', note: how === 'miss' ? 'Se quedó en el camino' : points('sb') + ' puntos si gana el Super Bowl' }));
      else last.append(T.hint('Acertaste el campeón: ' + points('sb') + ' puntos', 'saved'));
    }
    trees.append(last);
    list.push(trees, boardBlock(), rules());
    return list;
  }

  /* ---------- Administración ---------- */
  function adminOpen() {
    const box = el('section', 'cam-po-admin'), ready = table && CONFS.every(conf => table.filter(t => t.conf === conf).length >= 7);
    box.append(el('h3', null, P() ? 'Admin · Corregir los equipos' : 'Admin · Abrir el cuadro de playoffs'),
      el('p', null, 'Cuando termine la semana 18, trae los clasificados de ESPN, revísalos y abre el cuadro. Se cierra solo en el primer partido de la Wild Card. Con el primer cuadro guardado, los equipos ya no se pueden cambiar.'));
    const bring = button('cam-po-btn' + (ready ? ' is-quiet' : ''), ready ? 'Volver a traerlos' : 'Traer clasificados de ESPN', async () => {
      if (adminBusy) return; adminBusy = true; adminNote = 'Preguntando a ESPN…'; render();
      try {
        const { data, error } = await client().rpc('cam_playoffs_admin_table'); if (error) throw error;
        table = Array.isArray(data) ? data : [];
        const sure = table.filter(t => t.seed <= 7 && t.in).length;
        adminNote = sure === 14 ? 'Los 14 están confirmados.' : 'Ojo: ' + sure + ' de 14 tienen su sitio asegurado. Los demás pueden cambiar todavía.';
      } catch (error) { adminNote = error?.message || 'ESPN no contestó. Inténtalo otra vez.'; }
      adminBusy = false; render();
    });
    box.append(bring);
    const status = el('p', 'cam-po-admin-note', adminNote, { role: 'status' });
    if (!ready) { box.append(status); return box; }
    const form = el('form', 'cam-po-form', null, { novalidate: '' }), confirm = el('div', 'cam-po-confirm');
    for (const conf of CONFS) {
      const group = el('fieldset'); group.append(el('legend', null, conf));
      const teams = table.filter(t => t.conf === conf).sort((a, b) => a.seed - b.seed);
      for (let seed = 1; seed <= 7; seed++) {
        const label = el('label'), select = el('select', null, null, { name: conf + seed, 'aria-label': conf + ', puesto ' + seed });
        for (const t of teams) { const option = el('option', null, full(t.team_id) + ' · ' + t.record + (t.in ? ' ✓' : ''), { value: t.team_id }); option.selected = t.seed === seed; select.append(option); }
        label.append(el('span', null, seed), select); group.append(label);
      }
      form.append(group);
    }
    const submit = button('cam-po-btn', 'Abrir el cuadro', () => {}); submit.type = 'submit';
    confirm.append(submit);
    let sure = false;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const teams = CONFS.flatMap(conf => Array.from({ length: 7 }, (_, i) => { const team_id = form.elements.namedItem(conf + (i + 1)).value; return { conf, seed: i + 1, team_id, record: table.find(t => t.team_id === team_id)?.record || '' }; }));
      if (new Set(teams.map(t => t.team_id)).size !== 14) { status.textContent = 'Hay un equipo repetido. Revisa la lista.'; return; }
      if (!sure) { sure = true; submit.textContent = 'Sí, abrirlo con estos 14'; status.textContent = 'La gente lo verá al momento en Inicio y en NFL.'; return; }
      submit.disabled = true; status.textContent = 'Abriendo…';
      try {
        const { error } = await client().rpc('cam_playoffs_admin_open', { p_season: window.camPlayoffsCarga.season, p_teams: teams }); if (error) throw error;
        table = null; adminNote = 'El cuadro está abierto.';
        await window.camPlayoffsCarga.refresh();
      } catch (error) { sure = false; submit.disabled = false; submit.textContent = 'Abrir el cuadro'; status.textContent = error?.message || 'No se pudo abrir. Inténtalo otra vez.'; }
    });
    form.append(confirm);
    box.append(form, status);
    return box;
  }
  // Los partidos de la ronda que ya debían tener resultado y no lo tienen, y los que se pusieron a mano.
  function adminResults() {
    const b = real(), now = Date.now(), list = [];
    const quiet = now - Math.max(Date.parse(P().closes_at), ...state.results.map(r => Date.parse(r.happened)));
    const add = (stage, ids) => {
      if (!ids?.every(Boolean)) return;
      const g = game(stage, ...ids), done = state.results.find(r => r.stage === stage && ids.includes(r.winner_id));
      // Sin partido en ESPN cuatro días después de la ronda anterior: tampoco va a llegar el resultado.
      if (done ? done.by_hand : g ? Date.parse(g.kickoff) + 5 * 36e5 < now : quiet > 4 * 864e5) list.push({ stage, ids, done });
    };
    for (const c of [0, 1]) {
      WC.forEach(pair => add('wc', pair.map(seed => bySeed(c, seed))));
      (divPairs(b, c) || []).forEach(pair => add('div', pair));
      add('conf', confPair(b, c));
    }
    add('sb', b.conf);
    if (!list.length) return null;
    const box = el('section', 'cam-po-admin');
    box.append(el('h3', null, 'Admin · Resultados que ESPN no ha traído'), el('p', null, 'Normalmente llegan solos. Si uno falta, toca quién pasó; si luego llega el de ESPN, manda ese.'));
    for (const { stage, ids, done } of list) {
      const row = el('div', 'cam-po-admin-row'); row.append(el('span', null, ROUND[stage]));
      for (const id of ids) row.append(button('cam-po-btn is-quiet', nick(id), async () => {
        const undo = done?.winner_id === id, other = ids.find(x => x !== id);
        const { error } = await client().rpc('cam_playoffs_admin_result', { p_playoffs: P().id, p_stage: stage, p_winner: undo ? null : id, p_loser: other });
        adminNote = error ? error.message : undo ? 'Resultado quitado.' : 'Pasa ' + full(id) + '.';
        await window.camPlayoffsCarga.refresh();
      }, { 'aria-pressed': done?.winner_id === id }));
      box.append(row);
    }
    box.append(el('p', 'cam-po-admin-note', adminNote, { role: 'status' }));
    return box;
  }

  /* ---------- Pintar ---------- */
  function render(focus) {
    root.hidden = !onTab();
    if (root.hidden) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = new Map([...root.querySelectorAll('.cam-po-match[data-key]')].map(n => [n.dataset.key, n.getBoundingClientRect().top]));
    const parts = [];
    if (P()) parts.push(...(isOpen() ? openView() : closedView()));
    if (isAdmin()) parts.push(...[!P() || (isOpen() && !Number(state.players) && !count(draft)) ? adminOpen() : null, P() && !isOpen() ? adminResults() : null].filter(Boolean));
    root.replaceChildren(...parts);
    if (P()) hints();
    if (focus) {
      const chosen = root.querySelector('button[data-stage="' + focus.stage + '"][data-team="' + CSS.escape(focus.id) + '"]');
      chosen?.focus({ preventScroll: true });
      // Al completar la Wild Card, los partidos se recolocan a la vista.
      if (!still) for (const n of root.querySelectorAll('.cam-po-match[data-key]')) {
        const move = before.has(n.dataset.key) ? before.get(n.dataset.key) - n.getBoundingClientRect().top : 0;
        if (Math.abs(move) > 1) n.animate([{ transform: 'translateY(' + move + 'px)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
    }
    fresh = null; crowned = false;
  }

  /* ---------- La tarjeta de Inicio y de Hoy ---------- */
  const finished = () => { const end = champion(); return end ? Date.now() - Date.parse(end.happened) : null; };
  function words() {
    if (isOpen()) {
      const n = count(draft), closes = 'cierra en ' + left(P().closes_at);
      return n === TOTAL ? { title: 'Tu campeón: ' + nick(draft.sb), note: 'Puedes cambiarlo · ' + closes }
        : n ? { title: 'Termina tu cuadro', note: n + ' de ' + TOTAL + ' · ' + closes } : { title: '¿Quién gana el Super Bowl?', note: 'Arma tu cuadro · ' + closes };
    }
    const mine = saved(), sum = tally(), end = champion();
    if (end) return { title: nick(end.winner_id) + ', campeones', note: count(mine) ? 'Tu cuadro: ' + plural(sum.points, 'punto', 'puntos') : 'Mira cómo quedó el cuadro' };
    if (count(mine)) return { title: 'Tu cuadro lleva ' + plural(sum.points, 'punto', 'puntos'), note: ROUND[round()] + (mine.sb ? ' · ' + nick(mine.sb) + (gone(mine.sb) ? ', eliminados' : ' siguen vivos') : '') };
    return { title: 'Así van los playoffs', note: ROUND[round()] };
  }
  function goBracket() {
    if (typeof window.filterByCategory === 'function' && document.body.dataset.camSection !== 'nfl') window.filterByCategory('NFL');
    window.camSectionTabs?.select?.('cuadro');
  }
  const GO = '<svg viewBox="0 0 24 24" focusable="false"><path d="m9 5 7 7-7 7"/></svg>';
  function card(where) {
    const text = words(), end = champion(), champ = isOpen() ? draft.sb : end ? end.winner_id : saved().sb;
    const b = button('cam-po-card', null, goBracket, { 'data-where': where });
    const art = el('span', 'cam-po-art', null, { 'aria-hidden': 'true' });
    const side = conf => { const n = el('span', 'cam-po-seven'); for (const s of seeds(conf)) { const c = crest(s.team_id, true); if (gone(s.team_id)) c.classList.add('is-gone'); n.append(c); } return n; };
    art.append(side('AFC'), trophy(champ, 'is-small'), side('NFC'));
    const foot = el('span', 'cam-po-card-foot'), copy = el('span', 'cam-po-card-copy');
    copy.append(el('strong', null, text.title), el('span', null, text.note));
    foot.append(copy, drawing('cam-po-go', GO));
    b.append(art, foot);
    return b;
  }
  const slots = {};
  function cards() {
    const over = P() ? finished() : null, on = !!P() && (over == null || over < DONE_DAYS * 864e5);
    // En Inicio va en «De temporada» (cam-temporada.js): grande mientras quede por armar o se juegue; si hay
    // otro evento por hacer que cierra antes, en una línea.
    const season = window.camTemporada;
    if (season) {
      if (!on) season.drop('playoffs');
      else {
        const slot = slots.inicio ||= el('div', 'cam-po-slot', null, { 'data-where': 'inicio' }), focused = slot.contains(document.activeElement), text = words();
        slot.replaceChildren(card('inicio')); if (focused) slot.firstElementChild.focus({ preventScroll: true });
        const n = isOpen() ? count(draft) : 0, art = el('span', 'cam-tm-medal cam-po-slot'), inner = el('span', 'cam-po-card'); inner.append(trophy(null, 'is-small')); art.append(inner);
        season.set('playoffs', { closes: isOpen() ? Date.parse(P().closes_at) : null, todo: isOpen() && n < TOTAL, big: () => slot,
          ...(isOpen() ? { line: () => season.piece('line', { art, title: text.title, note: 'Cierra en ' + left(P().closes_at), go: goBracket }) } : {}) });
      }
    }
    for (const [where, place] of [...(season ? [] : [['inicio', slot => document.querySelector('#camHomeJornada > .cam-ag-intro')?.after(slot)]]), ['hoy', slot => document.getElementById('camHoy')?.prepend(slot)]]) {
      const slot = slots[where] ||= el('div', 'cam-po-slot', null, { 'data-where': where });
      if (!on) { slot.remove(); continue; }
      if (!slot.isConnected) place(slot);
      const focused = slot.contains(document.activeElement);
      slot.hidden = where === 'hoy' && document.body.dataset.camSection !== 'nfl';
      slot.replaceChildren(card(where));
      if (focused) slot.firstElementChild.focus({ preventScroll: true });
    }
  }

  function paint(next) {
    state = next;
    if (P()) {
      const who = (viewer()?.id || null) + ':' + P().id;
      if (draftFor !== who || !draft) { recover(); view = null; board = null; }
      // Lo guardado manda en cuanto no hay nada a medias en este aparato.
      else if (!saving && !stored(viewer()?.id)) draft = saved();
    } else { draft = null; draftFor = ''; }
    window.camSectionTabs?.seasonal?.('NFL', 'cuadro', 'Cuadro', !!P() || isAdmin());
    render(); cards();
    if (P() && viewer() && count(draft) && !same(draft, saved())) void save();
  }
  new MutationObserver(() => { render(); const slot = slots.hoy; if (slot) slot.hidden = document.body.dataset.camSection !== 'nfl'; })
    .observe(document.body, { attributes: true, attributeFilter: ['data-cam-tab', 'data-cam-section'] });
  // La cuenta atrás y el cierre, sin preguntar a la base.
  setInterval(() => { if (!document.hidden && P()) { if (root.isConnected && !root.hidden && hintBox && !isOpen() && hintBox.isConnected) render(); cards(); } }, 60000);
  window.camPlayoffs = Object.freeze({ paint, _words: () => words(), _draft: () => draft });
})();
