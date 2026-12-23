/* Sport-specific conversations at the end of NFL/Fútbol Takes. Public reads reuse the
   existing comment totals and Take RPCs; votes keep their original records. */
(() => {
  'use strict';
  const root = document.getElementById('camSportNewsCommunity');
  if (!root) return;
  const sports = {
    nfl: { category: 'NFL', takes: ['nfl'] },
    futbol: { category: 'Fútbol', takes: ['football', 'laliga', 'premier', 'ligamx', 'champions'] }
  };
  const cache = new Map(), pending = new Set();
  const client = () => typeof db !== 'undefined' ? db : window.db;
  const sportNow = () => document.body.classList.contains('ae-is-nfl') ? 'nfl'
    : document.body.classList.contains('ae-is-football') ? 'futbol' : '';
  const active = () => sportNow() && (!document.body.dataset.camTabs || document.body.dataset.camTab === 'takes');
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = String(text);
    if (cls) n.className = cls;
    return n;
  };
  const chunks = (rows, size) => Array.from({length: Math.ceil(rows.length / size)}, (_, i) => rows.slice(i * size, (i + 1) * size));
  const latest = (a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || String(b.id).localeCompare(String(a.id));
  const firstInitial = value => (String(value || 'Aficionado').match(/[\p{L}\p{N}]/u)?.[0] || 'A').toLocaleUpperCase('es');
  async function dataOf(query) {
    const result = await query;
    if (result.error) throw result.error;
    return result.data || [];
  }
  async function leaders(sport) {
    const reader = typeof publicArticlesDb !== 'undefined' ? publicArticlesDb : client();
    const ids = [];
    for (let offset = 0; ; offset += 200) {
      const rows = await dataOf(reader.from('articles').select('id').eq('is_public', true)
        .eq('category', sports[sport].category).order('id').range(offset, offset + 199));
      ids.push(...rows.map(row => String(row.id)));
      if (rows.length < 200) break;
    }
    const margin = row => Number(row.downvotes) - Number(row.upvotes);
    const top = async column => {
      const negative = column === 'downvotes';
      const score = negative ? margin : row => Number(row.upvotes);
      const compare = (a, b) => score(b) - score(a) || Number(b[column]) - Number(a[column]) || latest(a, b);
      const groups = await Promise.all(chunks(ids, 50).map(async part => {
        const pageSize = 20;
        let best = [];
        for (let offset = 0; ; offset += pageSize) {
          const rows = await dataOf(client().from('rcm_comment_totals')
            .select('id,article_id,author,body,created_at,article_title,upvotes,downvotes,my_vote')
            .in('article_id', part).gt(column, 0).order(column, {ascending: false})
            .order('created_at', {ascending: false}).order('id', {ascending: false})
            .range(offset, offset + pageSize - 1));
          const eligible = rows.filter(row => negative ? margin(row) > 0 : margin(row) < 0);
          best = best.concat(eligible).sort(compare).slice(0, 5);
          // Raw votes bound the score of any unseen row. Ties use the query order.
          if (rows.length < pageSize || (best.length === 5 && score(best[4]) >= Number(rows.at(-1)[column]))) break;
        }
        return best;
      }));
      return groups.flat().sort(compare).slice(0, 5);
    };
    const [supported, questioned] = await Promise.all([top('upvotes'), top('downvotes')]);
    const commentIds = [...new Set([...supported, ...questioned].map(row => row.id))];
    // Public author IDs preserve profile links without matching people by name.
    if (commentIds.length) {
      const authors = await dataOf(client().from('comments').select('id,user_id').in('id', commentIds));
      const byId = new Map(authors.map(row => [String(row.id), row.user_id]));
      for (const row of [...supported, ...questioned]) row.author_id = byId.get(String(row.id));
    }
    return {supported, questioned};
  }
  async function debates(sport) {
    const groups = await Promise.all(sports[sport].takes.map(key => dataOf(client().rpc('ae_public_take_feed', {p_sport: key}))));
    const rows = [...new Map(groups.flat().filter(t => t?.id && sports[sport].takes.includes(t.sport))
      .map(t => [String(t.id), t])).values()];
    const replies = new Map();
    await Promise.all(chunks(rows, 30).map(async group => {
      const counts = await dataOf(client().rpc('ae_public_take_reply_counts', {p_take_ids: group.map(t => t.id)}));
      for (const row of counts) replies.set(String(row.take_id), Math.max(0, Number(row.reply_count) || 0));
    }));
    return rows.filter(t => replies.get(String(t.id)) > 0).sort((a, b) =>
      replies.get(String(b.id)) - replies.get(String(a.id)) ||
      (Number(b.upvotes) + Number(b.downvotes)) - (Number(a.upvotes) + Number(a.downvotes)) || latest(a, b))
      .slice(0, 3).map(row => ({...row, reply_count: replies.get(String(row.id))}));
  }
  function message(target, text, retry) {
    target.append(el('p', text, 'cam-snc-empty'));
    if (retry) {
      const button = el('button', 'Volver a intentar', 'cam-snc-more'); button.type = 'button';
      button.onclick = () => refresh(true);
      target.append(button);
    }
  }
  async function vote(row, type, direction) {
    const viewer = typeof currentUser !== 'undefined' ? currentUser : null;
    if (!viewer) { window.openUserAuthModal?.(); return; }
    if (type === 'take' && String(viewer.id) === String(row.author_id)) return;
    const key = type + ':' + row.id;
    if (pending.has(key)) return;
    pending.add(key); render();
    try {
      const r = type === 'take'
        ? await client().rpc('ae_vote_free_take', {p_take_id: row.id, p_value: direction})
        : await client().rpc('rcm_set_comment_vote', {p_comment_id: String(row.id), p_vote: Number(row.my_vote) === direction ? 0 : direction});
      if (r.error) throw r.error;
      // Other sport caches may include this user's old vote state.
      for (const state of cache.values()) state.time = 0;
      if (type === 'take') document.dispatchEvent(new Event('ae:takes-updated'));
      else void refreshCommunity();
      await refresh(true);
    } catch {
      const notice = document.getElementById('camSportCommunityStatus');
      notice.textContent = 'No pudimos confirmar el voto. Vuelve a intentarlo.';
    } finally { pending.delete(key); render(); }
  }
  function card(row, type, rank) {
    const item = el('article', null, 'cam-snc-card cam-snc-' + type);
    item.dataset.recordId = row.id;
    const open = () => {
      if (type === 'take') { window.aeTakeReplies?.open(row); return; }
      history.pushState({}, '', articleURL(row.article_id, row.id));
      void openArticleFromShareLink();
    };
    const content = el('div', null, 'cam-snc-content');
    const head = el(type === 'take' ? 'h3' : 'p', null, type === 'take' ? 'cam-snc-title' : 'cam-snc-context');
    const title = el(type === 'take' ? 'button' : 'a', type === 'take' ? row.title : 'En ' + (row.article_title || 'Ver artículo'), 'cam-snc-open');
    if (type === 'comment') title.href = articleURL(row.article_id, row.id);
    else title.type = 'button';
    title.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); open();
    };
    if (type === 'comment') {
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrow.setAttribute('class', 'cam-snc-context-arrow');
      arrow.setAttribute('viewBox', '0 0 24 24');
      arrow.setAttribute('fill', 'none');
      arrow.setAttribute('stroke', 'currentColor');
      arrow.setAttribute('stroke-width', '1.5');
      arrow.setAttribute('stroke-linecap', 'round');
      arrow.setAttribute('stroke-linejoin', 'round');
      const path = document.createElementNS(arrow.namespaceURI, 'path');
      path.setAttribute('d', 'M14 3h7v7M21 3 10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5');
      arrow.append(path);
      arrow.setAttribute('aria-hidden', 'true'); title.append(arrow);
      if (row.body) content.append(el('blockquote', row.body, 'cam-snc-excerpt'));
    }
    head.append(title); content.append(head);
    if (rank && type === 'take') {
      const position = el('span', rank, 'cam-snc-rank');
      position.setAttribute('aria-label', 'Posición ' + rank); item.append(position);
    }
    const author = el(row.author_id ? 'button' : 'span', (type === 'take' ? '@' : '') + (row.author || 'Aficionado').replace(/^@+/, ''), 'cam-snc-author');
    if (row.author_id) { author.type = 'button'; author.dataset.camAuthorId = String(row.author_id); author.onclick = () => window.openAePublicProfile?.(row.author_id); }
    if (type === 'comment') {
      author.textContent = '';
      author.setAttribute('aria-label', 'Ver perfil de ' + (row.author || 'Aficionado'));
      const face = el('span', null, 'cam-snc-profile-rank');
      face.dataset.rankLetter = firstInitial(row.author);
      face.dataset.rankFace = row.author_id || '';
      face.setAttribute('aria-hidden', 'true');
      author.append(face);
      const header = el('div', null, 'cam-snc-comment-head');
      header.append(el('span', '#' + rank, 'cam-snc-comment-position'), author);
      author.append(el('span', '@' + (row.author || 'Aficionado').replace(/^@+/, ''), 'cam-snc-comment-name'));
      item.append(header);
      window.CamLeagues?.avatar(face, row.author_id);
    } else if (type === 'take') {
      // The same identity cache and highest rank used by the public profile.
      author.textContent = '';
      author.classList.add('cam-snc-profile-rank');
      author.setAttribute('aria-label', 'Ver perfil de ' + (row.author || 'Aficionado'));
      author.title = 'Ver perfil de ' + (row.author || 'Aficionado');
      const face = el('span', null, 'cam-snc-rank-face');
      face.dataset.rankLetter = firstInitial(row.author);
      face.dataset.rankFace = row.author_id || '';
      author.append(face);
      window.CamLeagues?.avatar(face, row.author_id);
      item.append(author);
    } else content.append(author);
    item.append(content);
    const actions = el('div', null, 'cam-snc-actions');
    const votes = el('div', null, 'cam-snc-votes');
    const up = Math.max(0, Number(row.upvotes) || 0), down = Math.max(0, Number(row.downvotes) || 0);
    const meter = el('span', null, 'cam-snc-meter');
    meter.setAttribute('role', 'img'); meter.setAttribute('aria-label', up + ' a favor y ' + down + ' en contra');
    const share = el('span'); share.style.width = (up + down ? up / (up + down) * 100 : 50) + '%';
    meter.append(share);
    for (const direction of [1, -1]) {
      const count = direction === 1 ? up : down;
      const button = el('button');
      const glyph = el('span', direction === 1 ? '▲' : '▼', 'cam-snc-vote-glyph');
      glyph.setAttribute('aria-hidden', 'true'); button.append(glyph, el('strong', count));
      button.type = 'button'; button.dataset.direction = direction;
      button.setAttribute('aria-label', (direction === 1 ? 'Votar a favor: ' : 'Votar en contra: ') + count);
      button.setAttribute('aria-pressed', String(Number(row.my_vote) === direction));
      button.disabled = pending.has(type + ':' + row.id);
      button.onclick = () => vote(row, type, direction);
      votes.append(button);
      if (direction === 1) votes.append(meter);
    }
    const reply = el('button', null, 'cam-snc-reply');
    const bubble = el('i', null, 'fa-regular fa-comment'); bubble.setAttribute('aria-hidden', 'true');
    reply.append(bubble, el('span', type === 'take' ? row.reply_count + (row.reply_count === 1 ? ' respuesta' : ' respuestas') : 'Responder'));
    if (type === 'comment') reply.setAttribute('aria-label', 'Responder al comentario de ' + (row.author || 'Aficionado'));
    reply.type = 'button'; reply.onclick = open;
    actions.append(votes, reply); item.append(actions);
    return item;
  }
  // Teléfono: un boleto con dos pestañas; en escritorio, los dos grupos a la vez.
  function leaderTabs(target) {
    const tabs = el('div', null, 'cam-tv-tabs');
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Qué opinadores ver');
    if (!target.dataset.tv) target.dataset.tv = 'supported';
    for (const [key, label] of [['supported', 'Más apoyados'], ['questioned', 'Más cuestionados']]) {
      const button = el('button', label); button.type = 'button';
      button.setAttribute('aria-pressed', String(target.dataset.tv === key));
      button.onclick = () => {
        target.dataset.tv = key;
        for (const other of tabs.children) other.setAttribute('aria-pressed', String(other === button));
      };
      tabs.append(button);
    }
    return tabs;
  }
  function render() {
    const sport = sportNow(), state = cache.get(sport);
    if (!sport || !state) return;
    const debated = document.getElementById('camSportDebatedList');
    const distinguished = document.getElementById('camSportLeadersList');
    const scrollPositions = new Map([...distinguished.querySelectorAll('.cam-snc-track')]
      .map(track => [track.dataset.group, track.scrollLeft]));
    debated.replaceChildren(); distinguished.replaceChildren();
    document.getElementById('camSportDebatedTitle').textContent='Takes más debatidos • '+sports[sport].category;
    const phone = document.body.dataset.camTabs === 'sport';
    document.getElementById('camSportLeadersTitle').textContent='Opinadores distinguidos'+(phone ? '' : ' · '+sports[sport].category);
    for (const [kind, target] of [['debates', debated], ['leaders', distinguished]]) {
      target.setAttribute('aria-busy', String(Boolean(state.loading && !state[kind])));
      if (state.errors[kind]) message(target, 'No pudimos cargar ' + (kind === 'debates' ? 'los debates.' : 'los opinadores.'), true);
      if (!state[kind]) {
        if (!state.errors[kind]) message(target, 'Cargando…');
        if (kind === 'debates') window.aeSportTakeRows?.([], state.errors[kind] ? 'No pudimos cargar los debates.' : 'Cargando…');
        continue;
      }
      if (kind === 'debates') {
        // En el teléfono son una pestaña de «Los más votados» (ae-sport-top-takes.js).
        window.aeSportTakeRows?.(state.debates);
        if (!state.debates.length) message(target, 'Aún no hay debates con respuestas en ' + sports[sport].category + '.');
        state.debates.forEach((row, i) => target.append(card(row, 'take', i + 1)));
      } else {
        if (phone) target.append(leaderTabs(target));
        for (const [key, label] of [['supported', 'Más apoyados'], ['questioned', 'Más cuestionados']]) {
          const group = el('section', null, 'cam-snc-leaders-group is-' + key);
          group.append(el('h3', (key === 'supported' ? '▲ ' : '▼ ') + label, 'cam-snc-group-title'));
          const rows = state.leaders[key];
          if (!rows.length) message(group, 'Todavía no hay comentarios con estos votos.');
          if (rows.length) {
            const track = el('div', null, 'cam-snc-track');
            track.dataset.group = key;
            track.setAttribute('role', 'region');
            track.setAttribute('aria-label', label + ': desliza para ver los comentarios');
            track.tabIndex = 0;
            rows.forEach((row, i) => track.append(card(row, 'comment', i + 1)));
            group.append(track);
            const nav = el('div', null, 'cam-snc-carousel-nav');
            const count = el('span', '1 de ' + rows.length, 'cam-snc-carousel-count');
            count.setAttribute('aria-live', 'polite');
            const arrows = el('div', null, 'cam-snc-carousel-arrows');
            const controls = [];
            const position = () => {
              const first = track.firstElementChild, second = first?.nextElementSibling;
              const step = second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
              return {step, index: Math.max(0, Math.min(rows.length - 1, Math.round(track.scrollLeft / (step || 1))))};
            };
            const update = () => {
              const {index} = position();
              count.textContent = (index + 1) + ' de ' + rows.length;
              controls.forEach((button, i) => { button.disabled = i === 0 ? index === 0 : index === rows.length - 1; });
            };
            if (rows.length > 1) for (const direction of [-1, 1]) {
              const button = el('button', direction === -1 ? '‹' : '›', 'cam-snc-carousel-arrow');
              button.type = 'button';
              button.setAttribute('aria-label', (direction === -1 ? 'Anterior: ' : 'Siguiente: ') + label);
              button.onclick = () => {
                const {index, step} = position();
                track.scrollTo({left: Math.max(0, Math.min(rows.length - 1, index + direction)) * step,
                  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
              };
              controls.push(button); arrows.append(button);
            }
            nav.append(count, arrows); group.append(nav);
            track.addEventListener('scroll', update, {passive: true});
            requestAnimationFrame(() => { track.scrollLeft = scrollPositions.get(key) || 0; update(); });
          }
          target.append(group);
        }
      }
    }
  }
  async function refresh(force = false) {
    const sport = sportNow();
    root.hidden = !sport;
    if (!sport || !active()) return;
    root.dataset.sport = sport;
    let state = cache.get(sport);
    if (!state) { state = {time: 0, errors: {}}; cache.set(sport, state); }
    if (state.loading) { render(); return state.loading; }
    if (!force && Date.now() - state.time < 60000) { render(); return; }
    if (!client()) { state.errors = {debates: true, leaders: true}; render(); return; }
    state.errors = {};
    state.loading = Promise.allSettled([debates(sport), leaders(sport)]).then(results => {
      ['debates', 'leaders'].forEach((kind, i) => {
        if (results[i].status === 'fulfilled') state[kind] = results[i].value;
        else state.errors[kind] = true;
      });
      state.time = Date.now();
    }).finally(() => { state.loading = null; if (sportNow() === sport) render(); });
    render();
    return state.loading;
  }
  let frame = 0;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; void refresh(); });
  };
  new MutationObserver(schedule).observe(document.body, {attributes: true, attributeFilter: ['class', 'data-cam-tab', 'data-cam-tabs']});
  document.addEventListener('cam:sport-layout', schedule);
  document.addEventListener('ae:takes-updated', () => { for (const state of cache.values()) state.time = 0; schedule(); });
  document.addEventListener('cam:community-updated', () => { for (const state of cache.values()) state.time = 0; schedule(); });
  // Invalidate personalized vote state after signing in or out. Avoid requests
  // inside the Supabase auth callback while its session lock is held.
  client()?.auth?.onAuthStateChange?.(event => {
    if (['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) { cache.clear(); schedule(); }
  });
  window.camSportNewsCommunity = Object.freeze({refresh});
  schedule();
})();
