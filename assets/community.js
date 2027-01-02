/* Shared community features. Supabase is the source of truth; no local vote cache. */
let authSubmitting = false, authPreviousFocus = null;
function setAuthBusy(busy) {
    authSubmitting = busy;
    document.querySelectorAll('#userAuthModal form button').forEach(b => { b.disabled = busy; });
}
let editingArticleId = null, editingBodyText = '', editingBodyHTML = '';
let commentsRequest = 0, communityRequest = 0, refreshInFlight = false;
let rankingPublished = null, rankingDraft = Array(10).fill(''), rankingPaused = false;
let rankingPreviousTeamIds = null;
let rankingEditingBase = null, rankingBusy = false;
const votePending = new Set();
const commentRows = new Map();
let commentOrder = 'recent';

function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (className) el.className = className;
    return el;
}
function notifyCommunity(text, error = false) {
    let el = document.getElementById('communityNotice');
    if (!el) {
        el = node('div', '', 'rcm-notice'); el.id = 'communityNotice';
        el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
        document.body.append(el);
    }
    el.textContent = text; el.classList.toggle('rcm-error', error); el.hidden = false;
    clearTimeout(notifyCommunity.timer);
    notifyCommunity.timer = setTimeout(() => { el.hidden = true; }, error ? 10000 : 4500);
}
function renderSessionHeader() {
    const readers = document.getElementById('readerSession');
    if (!readers) return;
    readers.replaceChildren();
    const recovery = document.getElementById('accountRecoveryButton');
    if (recovery) recovery.textContent = currentUser ? 'Renovar mi código' : 'Recuperar mi cuenta';
    readers.classList.toggle('hidden', !currentUser || Boolean(currentAdmin));
    // El nombre se muestra en el botón Mi perfil, no duplicado junto al tema.
    const profileButton = document.getElementById('aeMyTakesButton');
    if (profileButton) {
        profileButton.hidden = !currentUser || Boolean(currentAdmin);
        const displayName = String(currentAdmin?.name || currentUser?.username || '').trim();
        const caption = profileButton.querySelector('.ae-auth-caption');
        if (caption) caption.textContent = displayName || 'Mi perfil';
        profileButton.title = displayName ? 'Abrir perfil de ' + displayName : 'Mi perfil';
        profileButton.setAttribute('aria-label',
            displayName ? 'Abrir mi perfil de ' + displayName + ': consultar mis Takes' : 'Mi perfil: consultar mis Takes');
    }
    if (currentUser && !currentAdmin) {
        const out = node('button', null, 'ae-classical-auth-button ae-classical-logout');
        out.type = 'button';
        out.setAttribute('aria-label', 'Cerrar sesión');
        out.title = 'Cerrar sesión';
        out.onclick = handleUserLogout;
        const illustration = node('img', null, 'ae-classical-auth-art');
        illustration.src = 'assets/ui/ae-logout-mark.png?v=20261016-3';
        illustration.width = 96;
        illustration.height = 96;
        illustration.alt = '';
        illustration.setAttribute('aria-hidden', 'true');
        illustration.decoding = 'async';
        out.append(illustration);
        readers.append(out);
    }
    document.getElementById('guestAdminContainer').classList.toggle('hidden', Boolean(currentUser || currentAdmin));
    document.getElementById('rankingEditButton')?.classList.toggle('hidden', !currentAdmin);
    document.getElementById('championsEditButton')?.classList.toggle('hidden', !currentAdmin);
    updateArticleEditorButton();
}
function updateArticleEditorButton(article) {
    article ||= articles.find(a => String(a.id) === String(activeModalArticleId));
    for (const id of ['editArticleButton','editArticlePhotoButton']) {
        document.getElementById(id)?.classList.toggle('hidden', !(currentAdmin && article?.remote));
    }
}
function openArticleEditor() {
    const article = articles.find(a => String(a.id) === String(activeModalArticleId));
    if (!currentAdmin || !article?.remote) return;
    const ready = openPublishModal(); editingArticleId = article.id;
    document.getElementById('pubModalTitle').textContent = 'Editar publicación';
    document.getElementById('pubSubmitButton').textContent = 'Guardar cambios';
    for (const [id, value] of Object.entries({pubTitle: article.title, pubAuthor: article.author,
        pubCategory: article.category, pubImage: article.image, pubSummary: article.summary})) {
        document.getElementById(id).value = value || '';
    }
    if (article.category === 'NBA') document.getElementById('pubCategory').value = 'Básquetbol';
    document.getElementById('pubTeam').value = article.team || '';
    updateTeamField();
    window.aeImageFraming?.set('news',article.image_focus_x ?? 50,article.image_focus_y ?? 50,article.image_zoom_pct ?? 100);
    const body = document.createElement('div'); body.innerHTML = cleanBody(article.body);
    editingBodyText = [...body.childNodes].map(n => n.textContent).join('\n').trim();
    editingBodyHTML = article.body;
    window.aeNewsEditor?.set(cleanBody(article.body));
    document.getElementById('pubBody').value = editingBodyText;
    document.getElementById('pubTitle').focus();
    // Una publicación hecha con las 10 cajas de Power Rankings se edita en sus cajas.
    Promise.resolve(ready).then(() => window.camPowerRankingsPublish?.sync?.(article));
}

async function fetchAll(query) {
    const all = [];
    for (let offset = 0; ; offset += 200) {
        const {data, error} = await query().range(offset, offset + 199);
        if (error) throw error;
        all.push(...data); if (data.length < 200) return all;
    }
}
async function loadCommentsFromSupabase(articleId, quiet = false) {
    if (!db || articleId == null) return;
    const finishEntrance = window.camPageLoader?.begin?.();
    const request = ++commentsRequest;
    const target = document.getElementById('modalCommentsList');
    if (!quiet && String(activeModalArticleId) === String(articleId)) target.textContent = 'Cargando comentarios…';
    try {
        const rows = await fetchAll(() => db.from('rcm_comment_totals').select('*')
            .eq('article_id', String(articleId)).order('created_at', {ascending: false}).order('id'));
        if (request !== commentsRequest || String(activeModalArticleId) !== String(articleId)) return;
        const article = articles.find(a => String(a.id) === String(articleId));
        if (!article) return;
        commentRows.clear(); rows.forEach(row => commentRows.set(String(row.id), row));
        // Keep the old article model compatible without writing these counts to storage.
        article.comments = rows.filter(c => !c.parent_id).map(c => ({id: c.id, text: c.body,
            author: c.author, upvotes: Number(c.upvotes), downvotes: Number(c.downvotes),
            myVote: Number(c.my_vote), date: c.created_at, replies: []}));
        article.commentCount = rows.length;
        syncArticleInteractions();
        // Avoid destroying a reader's unfinished reply during background refreshes.
        const signature = JSON.stringify(rows);
        if (!quiet || target.dataset.signature !== signature) {
            const pendingForms = [...target.querySelectorAll('form[data-reply]')].map(f => ({
                id: f.dataset.reply, value: f.querySelector('textarea').value, hidden: f.hidden
            }));
            renderCommentRows(rows, article);
            for (const saved of pendingForms) {
                const form = [...target.querySelectorAll('form[data-reply]')].find(f => f.dataset.reply === saved.id);
                if (form) { form.hidden = saved.hidden; form.querySelector('textarea').value = saved.value; }
            }
            target.dataset.signature = signature;
        }
        const anchor = new URL(location.href).searchParams.get('comment');
        if (anchor && !quiet) focusComment(anchor);
    } catch {
        if (request !== commentsRequest || String(activeModalArticleId) !== String(articleId)) return;
        if (!quiet) {
            target.replaceChildren(node('p', 'No pudimos cargar los comentarios y sus votos.'));
            const retry = node('button', 'Volver a intentar'); retry.onclick = () => loadCommentsFromSupabase(articleId);
            target.append(retry);
        } else notifyCommunity('No pudimos actualizar los comentarios. Los datos mostrados pueden estar desactualizados.', true);
    } finally { finishEntrance?.(); }
}
function renderModalComments(article) {
    if (String(article.id) === String(activeModalArticleId)) loadCommentsFromSupabase(article.id);
}
function renderCommentRows(rows, article) {
    const target = document.getElementById('modalCommentsList'); target.replaceChildren();
    updateCommentAuthUI();
    const count = document.getElementById('modalCommentCount'); if (count) { count.textContent = rows.length; count.hidden = !rows.length; }
    if (!rows.length) { target.append(node('p', window.camNotaCierre?.empty() || 'Todavía no hay comentarios. El primero puede ser el tuyo.')); return; }
    // Una sola conversación, de lo más nuevo a lo más antiguo (23 dic 2026). Con diez o más
    // comentarios se puede elegir entre los recientes y los más apoyados.
    const roots = rows.filter(c => !c.parent_id || !rows.some(parent => String(parent.id) === String(c.parent_id)));
    const recent = (a,b) => new Date(b.created_at) - new Date(a.created_at) || String(b.id).localeCompare(String(a.id));
    const balance = row => Number(row.upvotes) - Number(row.downvotes);
    const canSort = roots.length >= 10;
    roots.sort(canSort && commentOrder === 'supported' ? (a,b) => balance(b) - balance(a) || recent(a,b) : recent);
    if (canSort) {
        const order = node('div', null, 'cam-nc-order'); order.setAttribute('role', 'group'); order.setAttribute('aria-label', 'Orden de los comentarios');
        for (const [key,text] of [['recent','Recientes'],['supported','Más apoyados']]) {
            const button = node('button', text); button.type = 'button'; button.dataset.commentOrder = key;
            button.setAttribute('aria-pressed', String(commentOrder === key));
            button.onclick = () => {
                if (commentOrder === key) return;
                commentOrder = key; renderCommentRows(rows, article);
                target.querySelector('[data-comment-order="' + key + '"]')?.focus({preventScroll: true});
            };
            order.append(button);
        }
        target.append(order);
    }
    const list = node('div', null, 'cam-nc-comments'); target.append(list);
    const rendered = new Set();
    function card(row, depth = 0) {
        if (rendered.has(String(row.id))) return node('span');
        rendered.add(String(row.id));
        const el = node('article', null, 'rcm-comment'); el.id = 'comment-' + row.id; el.tabIndex = -1;
        const header = node('div', null, 'rcm-row');
        header.append(node('strong', row.author || 'Usuario'), commentDate(row.created_at));
        const body = node('p', row.body, 'rcm-comment-body');
        const controls = node('div', null, 'rcm-row');
        for (const direction of [1,-1]) {
            const label = direction === 1 ? '▲ ' + row.upvotes : '▼ ' + row.downvotes;
            const vote = node('button', label); vote.type = 'button';
            vote.setAttribute('aria-label', (direction === 1 ? 'Votar a favor: ' : 'Votar en contra: ') + (direction === 1 ? row.upvotes : row.downvotes));
            vote.setAttribute('aria-pressed', String(Number(row.my_vote) === direction));
            vote.dataset.voteComment = String(row.id); vote.disabled = votePending.has(String(row.id));
            vote.onclick = () => voteComment(article.id, row.id, direction);
            controls.append(vote);
        }
        const reply = node('button', 'Responder'); reply.type = 'button'; reply.setAttribute('aria-expanded', 'false'); controls.append(reply);
        const form = node('form'); form.hidden = true; form.dataset.reply = String(row.id);
        const input = node('textarea'); input.required = true; input.maxLength = 2000; input.rows = 3;
        input.placeholder = 'Escribe tu respuesta…'; input.setAttribute('aria-label', 'Respuesta a ' + (row.author || 'Usuario'));
        const submit = node('button', 'Publicar respuesta'); submit.type = 'submit'; form.append(input, submit);
        reply.onclick = () => {
            if (!currentUser) { openUserAuthModal(); return; }
            form.hidden = !form.hidden; reply.setAttribute('aria-expanded', String(!form.hidden));
            if (!form.hidden) input.focus();
        };
        form.onsubmit = async event => {
            event.preventDefault(); if (!currentUser) { openUserAuthModal(); return; }
            const text = input.value.trim(); if (!text || submit.disabled) return;
            submit.disabled = true;
            try {
                const {error} = await db.from('comments').insert({article_id: String(article.id), parent_id: row.id,
                    user_id: currentUser.id, author: currentUser.username, body: text});
                if (error) throw error;
                input.value = ''; form.hidden = true;
                await loadCommentsFromSupabase(article.id, true); await refreshCommunity(); await refreshArticleStats();
                notifyCommunity('Respuesta publicada.');
            } catch { notifyCommunity('No se pudo publicar tu respuesta. Conservamos el texto para reintentar.', true); }
            finally { submit.disabled = false; }
        };
        el.append(header, body, controls, form);
        const children = rows.filter(c => String(c.parent_id) === String(row.id));
        for (const child of children) {
            const childCard = card(child, depth + 1);
            // Indent only one level, so long threads remain readable on mobile.
            if (depth === 0) childCard.classList.add('rcm-reply');
            el.append(childCard);
        }
        return el;
    }
    roots.forEach(c => list.append(card(c)));
}
// «22 dic»; con el año solo si no es el actual.
function commentDate(value) {
    const date = new Date(value), options = {day: 'numeric', month: 'short'};
    if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric';
    const time = node('time', Number.isFinite(date.getTime()) ? date.toLocaleDateString('es', options) : '');
    if (Number.isFinite(date.getTime())) time.dateTime = date.toISOString();
    return time;
}
async function voteComment(articleId, commentId, direction) {
    if (!currentUser) { openUserAuthModal(); return; }
    const key = String(commentId), row = commentRows.get(key);
    if (!row || votePending.has(key) || ![1,-1].includes(direction)) return;
    votePending.add(key);
    const buttons = [...document.querySelectorAll('[data-vote-comment]')].filter(b => b.dataset.voteComment === key);
    buttons.forEach(b => { b.disabled = true; });
    try {
        // Set an explicit target state, so retries cannot inadvertently toggle twice.
        const desired = Number(row.my_vote) === direction ? 0 : direction;
        const {error} = await db.rpc('rcm_set_comment_vote', {p_comment_id: key, p_vote: desired});
        if (error) throw error;
        await Promise.all([loadCommentsFromSupabase(articleId, true), refreshCommunity(), refreshArticleStats()]);
    } catch {
        notifyCommunity('No pudimos confirmar el voto. No cambiamos el contador; vuelve a cargar para comprobarlo.', true);
    } finally {
        votePending.delete(key);
        document.querySelectorAll('[data-vote-comment]').forEach(b => { if (b.dataset.voteComment === key) b.disabled = false; });
    }
}
async function refreshCommunity() {
    window.refreshAeNflLatestComments?.(true);
    if (!db) return;
    const request = ++communityRequest;
    const target = document.getElementById('communityLeaders');
    const finishEntrance = window.camPageLoader?.begin?.();
    try {
        const {data,error} = await db.rpc('rcm_community_leaders');
        if (error) throw error;
        if (request !== communityRequest) return;
        target.replaceChildren();
        for (const [key,title] of [['supported','Más apoyado'],['questioned','Más cuestionado']]) {
            const panel=node('div',null,'rcm-leader ae-reference-leader '+(key==='questioned'?'is-questioned':'is-supported'));
            panel.append(node('h3',title));
            const row=data?.[key];
            if (!row) {
                panel.append(node('p','Todavía no hay comentarios con votos de este tipo.'));
            } else {
                const link=node('a',null,'rcm-leader-link');
                const url=articleURL(row.article_id,row.id);
                link.href=url;
                link.append(node('blockquote',row.body.length>190?row.body.slice(0,190)+'…':row.body));
                const meta=node('div',null,'ae-reference-leader-meta');
                meta.append(node('span',row.author||'Usuario','ae-reference-leader-author'));
                if(row.created_at) {
                    const d=new Date(row.created_at);
                    if(Number.isFinite(d.getTime()))meta.append(node('span','· '+new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',year:'numeric'}).format(d).replace(/\./g,''),'ae-reference-leader-date'));
                }
                link.append(meta);
                const foot=node('div',null,'ae-reference-leader-footer');
                const counts=node('div',null,'ae-reference-leader-counts');
                counts.append(node('span','▲ '+Number(row.upvotes||0),'ae-reference-count-up'),
                    node('span','▼ '+Number(row.downvotes||0),'ae-reference-count-down'));
                foot.append(counts);
                const article=node('span',null,'ae-reference-leader-article');
                article.append(node('strong',row.article_title||'Ver artículo'),node('span','→','ae-reference-link-arrow'));
                foot.append(article);
                link.append(foot);
                link.onclick=async event=>{
                    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
                    event.preventDefault();
                    history.pushState({},'',url);
                    await openArticleFromShareLink();
                };
                panel.append(link);
            }
            target.append(panel);
        }
    }catch{
        if(request===communityRequest)target.replaceChildren(node('p','No pudimos cargar los comentarios destacados. Volveremos a intentarlo.'));
    } finally { finishEntrance?.(); }
}
function articleURL(articleId, commentId = null) {
    const url = new URL(location.href); url.searchParams.set('article', String(articleId));
    url.hash = ''; url.searchParams.delete('comment');
    if (commentId != null) url.searchParams.set('comment', String(commentId));
    return url.toString();
}
async function openArticleFromShareLink() {
    const articleId = new URL(location.href).searchParams.get('article');
    document.getElementById('articleMissing').classList.add('hidden');
    if (!articleId) {
        activeModalArticleId = null; ++commentsRequest;
        window.camArticleSeo?.reset();
        document.getElementById('articleModal').classList.add('hidden'); syncModalScrollLock(); return;
    }
    let article = articles.find(a => String(a.id) === String(articleId) || a.legacyId === articleId);
    if (!article && db) {
        const field = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(articleId) ? 'id' : 'legacy_id';
        const {data, error} = await db.from('articles').select('*').eq(field, articleId).eq('is_public', true).maybeSingle();
        if (new URL(location.href).searchParams.get('article') !== articleId) return;
        if (error) {
            notifyCommunity('No pudimos consultar esta publicación. Comprueba la conexión y vuelve a intentarlo.', true);
            return;
        }
        if (data) { article = fromDatabase(data); articles.push(article); }
    }
    if (!article) {
        window.camArticleSeo?.unavailable();
        document.getElementById('articleModal').classList.add('hidden'); activeModalArticleId = null;
        document.getElementById('articleMissing').classList.remove('hidden');
        document.getElementById('articleMissing').scrollIntoView(); syncModalScrollLock(); return;
    }
    openArticleModal(article.id, {updateUrl: false});
}
function focusComment(id) {
    const el = document.getElementById('comment-' + id);
    if (el) { el.scrollIntoView({block: 'center', behavior: 'auto'}); el.focus({preventScroll: true}); }
    else notifyCommunity('Este comentario ya no está disponible.');
}
window.addEventListener('popstate', openArticleFromShareLink);
async function copyShareLink() {
    if (activeModalArticleId == null) return;
    // Enlace limpio: sin lo que traiga la barra de direcciones (?s=, ?fbclid=…), que alargaba el mensaje.
    const link = window.camArticleSeo?.shareURL(activeModalArticleId) || articleURL(activeModalArticleId);
    try {
        await navigator.clipboard.writeText(link); notifyCommunity('Enlace copiado.');
    } catch {
        // Accessible fallback: selected, visible text rather than a silent failed copy.
        const dialog = document.createElement('dialog'); dialog.className = 'rcm-dialog';
        const input = node('input'); input.value = link; input.readOnly = true; input.setAttribute('aria-label', 'Enlace de la publicación');
        const close = node('button', 'Cerrar'); close.onclick = () => dialog.close();
        dialog.append(node('p', 'Copia este enlace:'), input, close); document.body.append(dialog);
        dialog.addEventListener('close', () => dialog.remove()); dialog.showModal(); input.select();
    }
}
async function shareArticle() {
    const article = articles.find(a => String(a.id) === String(activeModalArticleId)); if (!article) return;
    if (!navigator.share) return copyShareLink();
    try { await navigator.share(window.camArticleSeo?.share(article) || {title: article.title, text: article.title, url: articleURL(article.id)}); }
    catch (error) { if (error.name !== 'AbortError') await copyShareLink(); }
}

function teamNode(id, position, priorTeamIds = null) {
    const team = NFL_TEAMS.find(t => t.id === id);
    const item = node('li', null, 'rcm-team');
    item.append(node('strong', String(position)));
    if (team) {
        // Datos para la vista previa «por qué está aquí» (assets/ae-ranking-notes.js).
        Object.assign(item.dataset, {rankSport: 'nfl', teamId: team.id, teamName: team.name, rank: String(position), edition: rankingPublished?.edition || ''});
        const emblem = node('span', null, 'ae-team-emblem');
        emblem.append(node('span', team.id, 'ae-logo-initials'));
        const image = node('img'); image.src = team.logo; image.alt = team.name;
        image.width = 56; image.height = 56; image.decoding = 'async'; image.loading = 'eager';
        image.onload = () => emblem.classList.add('ae-logo-loaded');
        image.onerror = () => image.remove();
        emblem.append(image);
        item.append(emblem, node('span', team.name, 'ae-team-name'));
        const trend = rankingTrendNode(id, position, priorTeamIds);
        if (trend) item.append(trend);
    } else item.append(node('span', id || 'Equipo no disponible'));
    return item;
}
// Compare against the previous *published* order only. No simulated movement.
function rankingTrendNode(teamId, position, priorTeamIds) {
    if (!Array.isArray(priorTeamIds) || priorTeamIds.length !== 10) {
        const first = node('span', '–', 'ae-rank-trend ae-rank-flat');
        first.setAttribute('aria-label','No existe todavía una edición anterior para comparar');
        return first;
    }
    const previousIndex = priorTeamIds.indexOf(teamId);
    if (previousIndex < 0) {
        const badge = node('span', 'Nuevo', 'ae-rank-trend ae-rank-new');
        badge.setAttribute('aria-label','Equipo nuevo en el Top 10');
        return badge;
    }
    const delta = previousIndex + 1 - position;
    if (delta === 0) {
        const flat = node('span', '–', 'ae-rank-trend ae-rank-flat');
        flat.setAttribute('aria-label','Sin cambios respecto a la edición anterior');
        return flat;
    }
    const badge = node('span', (delta > 0 ? '▲ ' : '▼ ') + Math.abs(delta),
        'ae-rank-trend ' + (delta > 0 ? 'ae-rank-up' : 'ae-rank-down'));
    badge.setAttribute('aria-label',(delta > 0 ? 'Subió ' : 'Bajó ') + Math.abs(delta) + ' posiciones desde la edición anterior');
    return badge;
}
// La edición anterior es la última versión que estuvo publicada al menos 12 horas:
// guardar dos veces seguidas (una corrección) no borra las flechas de la semana.
function rankingPreviousEdition(rows, current) {
    const list = (Array.isArray(rows) ? rows : []).filter(Boolean).slice()
        .sort((a, b) => (Date.parse(a.superseded_at) || 0) - (Date.parse(b.superseded_at) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0));
    const sameAsCurrent = ids => Array.isArray(current) && ids.join(',') === current.join(',');
    for (let i = list.length - 1; i >= 0; i--) {
        const ids = list[i].team_ids;
        if (!Array.isArray(ids) || ids.length !== 10 || sameAsCurrent(ids)) continue;
        const end = Date.parse(list[i].superseded_at), start = i > 0 ? Date.parse(list[i - 1].superseded_at) : NaN;
        if (!Number.isFinite(end) || !Number.isFinite(start) || end - start >= 12 * 36e5) return ids;
    }
    return null;
}
async function loadRankingPrevious(client = db) {
    rankingPreviousTeamIds = null;
    try {
        const {data, error} = await client.from('nfl_ranking_history')
            .select('id,team_ids,superseded_at').order('id',{ascending:false}).limit(40);
        if (!error) rankingPreviousTeamIds = rankingPreviousEdition(data, rankingPublished?.team_ids);
    } catch { /* Optional migration is not installed yet. Keep displaying current ranking. */ }
    renderRanking();
}
async function loadRanking(quiet = false, strict = false, client = db) {
    if (!client) return;
    const finishEntrance = window.camPageLoader?.begin?.();
    try {
        const {data, error} = await client.from('nfl_rankings').select('*').eq('id',1).maybeSingle();
        if (error) throw error;
        if (quiet && JSON.stringify(data) === JSON.stringify(rankingPublished)) return;
        rankingPublished = data; renderRanking();
        await loadRankingPrevious(client);
        return data;
    } catch (error) {
        document.getElementById('rankingStatus').textContent = 'No pudimos cargar el ranking: ' + (error.message || 'error de conexión');
        const homeStatus=document.getElementById('homeRankingStatus');
        if(homeStatus) homeStatus.textContent = 'No pudimos cargar el ranking. Inténtalo de nuevo más tarde.';
        if (strict) throw error;
    } finally { finishEntrance?.(); }
}
function renderRanking() {
    const list = document.getElementById('rankingList'), track = document.getElementById('rankingTrack');
    list.replaceChildren(); track.replaceChildren();
    document.getElementById('rankingPause').classList.toggle('hidden', !rankingPublished);
    document.getElementById('rankingStatic').classList.toggle('hidden', !rankingPublished);
    document.getElementById('rankingEdition').textContent = rankingPublished ? rankingPublished.edition : '';
    document.getElementById('rankingStatus').textContent = rankingPublished ? '' : 'Aún no hay un ranking publicado. Nuestro equipo está preparando la primera edición.';
    const preview = document.getElementById('homeRankingList');
    preview?.replaceChildren();
    const leader=document.getElementById('nflRankOne');
    const leaderList=document.getElementById('nflRankOneList');
    if(leaderList)leaderList.replaceChildren();
    const topId=Array.isArray(rankingPublished?.team_ids)?rankingPublished.team_ids[0]:null;
    if(leader)leader.hidden=!topId;
    if(topId&&leaderList)leaderList.append(teamNode(topId,1,rankingPreviousTeamIds));
    const previewEdition = document.getElementById('homeRankingEdition');
    const previewStatus = document.getElementById('homeRankingStatus');
    if(previewEdition) previewEdition.textContent = rankingPublished?.edition ? ' · ' + rankingPublished.edition : '';
    if(previewStatus) previewStatus.textContent = document.getElementById('rankingStatus').textContent;
    if (!rankingPublished) return;
    if(preview) rankingPublished.team_ids.slice(0,3).forEach((id,i) => preview.append(teamNode(id,i+1,rankingPreviousTeamIds)));
    rankingPublished.team_ids.forEach((id,i) => list.append(teamNode(id,i+1,rankingPreviousTeamIds)));
    for (let copy=0; copy<2; copy++) {
        const group = node('ol', null, 'rcm-track-group');
        rankingPublished.team_ids.forEach((id,i) => group.append(teamNode(id,i+1,rankingPreviousTeamIds))); track.append(group);
    }
    applyRankingMotion();
    window.aeRankingNotes?.decorate();
    // «La columna» de NFL · La semana (teléfono) se pinta con estos mismos datos.
    document.dispatchEvent(new CustomEvent('cam:nfl-ranking'));
}
function applyRankingMotion() {
    document.getElementById('rankingTrack').classList.toggle('paused', rankingPaused);
    const button = document.getElementById('rankingPause');
    button.textContent = rankingPaused ? 'Reanudar movimiento' : 'Pausar movimiento';
    button.setAttribute('aria-pressed', String(rankingPaused));
}
function toggleRankingMotion() { rankingPaused = !rankingPaused; applyRankingMotion(); }
async function openRankingEditor() {
    if (!currentAdmin || rankingBusy || !db) return;
    let dialog = document.getElementById('rankingDialog'); if (dialog) return;
    dialog = node('dialog', null, 'rcm-dialog'); dialog.id = 'rankingDialog';
    dialog.setAttribute('aria-labelledby','rankingEditorTitle');
    const title = node('h2', 'Editar NFL Power Rankings'); title.id = 'rankingEditorTitle';
    const status = node('p', 'Cargando borrador…'); status.id = 'rankingEditorStatus'; status.setAttribute('role','status');
    const close = node('button','Cerrar'); close.type='button'; close.onclick=()=>dialog.close();
    // Aquí solo va el orden; el texto de cada equipo se pega o se escribe en la Redacción.
    const write = node('button','Pegar o escribir el texto de los diez'); write.type='button'; write.id='rankingWriteText';
    write.onclick=()=>{ window.location.href='redaccion/#power-rankings-nfl'; };
    dialog.append(title, status, write, close); dialog.addEventListener('close',()=>dialog.remove());
    document.body.append(dialog); dialog.showModal();
    try {
        const [draftResult,publishedResult] = await Promise.all([
            db.from('nfl_ranking_drafts').select('*').eq('user_id',currentAdmin.id).maybeSingle(),
            db.from('nfl_rankings').select('*').eq('id',1).maybeSingle()
        ]);
        if (draftResult.error || publishedResult.error) throw (draftResult.error || publishedResult.error);
        const source = draftResult.data || publishedResult.data;
        rankingDraft = source?.team_ids ? [...source.team_ids] : Array(10).fill('');
        rankingEditingBase = publishedResult.data?.updated_at || null;
        const label=node('label','Semana o edición'); label.htmlFor='rankingEditionInput';
        const edition=node('input'); edition.id='rankingEditionInput'; edition.maxLength=100; edition.value=source?.edition||''; edition.placeholder='Ej.: Semana 7 · 2026';
        const rows=node('div'); rows.id='rankingEditorRows';
        const save=node('button','Guardar borrador'); save.type='button'; save.onclick=()=>saveRanking(false);
        const publish=node('button','Publicar las diez posiciones'); publish.type='button'; publish.onclick=()=>saveRanking(true);
        dialog.append(label,edition,rows,save,publish);
        status.textContent=(publishedResult.data ? 'Edición pública: ' + publishedResult.data.edition + '. ' : 'Aún no hay una edición pública. ') + 'El borrador es privado. Guardar borrador no publica: pulsa Publicar las diez posiciones para hacerlo visible.';
        renderRankingEditorRows();
    } catch(error) { status.textContent=error.message; }
}
function renderRankingEditorRows() {
    const parent=document.getElementById('rankingEditorRows'); if (!parent) return; parent.replaceChildren();
    rankingDraft.forEach((id,i)=>{
        const row=node('div',null,'rcm-ranking-edit-row');
        const label=node('label',String(i+1)); label.htmlFor='rank-'+i;
        const select=node('select'); select.id='rank-'+i; select.setAttribute('aria-label','Equipo en posición '+(i+1));
        select.append(new Option('Seleccionar equipo',''));
        NFL_TEAMS.forEach(team=>{const option=new Option(team.name,team.id); option.disabled=rankingDraft.includes(team.id)&&team.id!==id; select.append(option);});
        select.value=id; select.onchange=()=>{rankingDraft[i]=select.value;renderRankingEditorRows();document.getElementById('rank-'+i).focus();};
        row.append(label,select);
        for (const [delta,text] of [[-1,'↑'],[1,'↓']]) {
            const button=node('button',text); button.type='button'; button.disabled=i+delta<0||i+delta>=10;
            button.setAttribute('aria-label',(delta===-1?'Subir':'Bajar')+' equipo en posición '+(i+1));
            button.onclick=()=>{[rankingDraft[i],rankingDraft[i+delta]]=[rankingDraft[i+delta],rankingDraft[i]];renderRankingEditorRows();document.getElementById('rank-'+(i+delta)).focus();}; row.append(button);
        }
        parent.append(row);
    });
}
async function saveRanking(publish) {
    if (!currentAdmin||rankingBusy) return;
    const status=document.getElementById('rankingEditorStatus');
    const edition=document.getElementById('rankingEditionInput').value.trim();
    if (!edition) {status.textContent='Escribe una semana o edición.';return;}
    if (publish&&(rankingDraft.length!==10||rankingDraft.some(id=>!NFL_TEAMS.some(t=>t.id===id))||new Set(rankingDraft).size!==10)) {
        status.textContent='Selecciona diez equipos distintos antes de publicar.';return;
    }
    rankingBusy=true; document.querySelectorAll('#rankingDialog button, #rankingDialog select, #rankingDialog input').forEach(e=>e.disabled=true);
    status.textContent=publish?'Publicando…':'Guardando borrador…';
    try {
        const result=publish?await db.rpc('rcm_publish_ranking',{p_edition:edition,p_team_ids:[...rankingDraft],p_expected_updated_at:rankingEditingBase})
            :await db.from('nfl_ranking_drafts').upsert({user_id:currentAdmin.id,edition,team_ids:[...rankingDraft]},{onConflict:'user_id'});
        if(result.error) throw result.error;
        if(publish){
            // A separate non-persistent client verifies what an unsigned visitor can read.
            const publicClient = window.supabase.createClient(db.supabaseUrl, db.supabaseKey,
                {auth:{storageKey:'rcm-public-ranking-check',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
            const published = await loadRanking(false, true, publicClient);
            if (!published || published.edition !== edition || JSON.stringify(published.team_ids) !== JSON.stringify(rankingDraft))
                throw new Error('La solicitud terminó, pero la lectura pública no devuelve esta edición. Reabre el editor y comprueba los permisos antes de reintentar.');
            rankingEditingBase=published.updated_at;
        }
        status.textContent=publish?'Ranking publicado. Las diez posiciones se guardaron juntas.':'Borrador guardado. El ranking público no ha cambiado.';
    } catch(error) {
        status.textContent=error.message?.includes('RCM_CONFLICT')?'Otro administrador publicó cambios. Cierra y vuelve a abrir el editor para revisar la versión actual.':'No se pudo confirmar el guardado: ' + (error.message || 'error de conexión') + (error.code ? ' (' + error.code + ')' : '') + '. Conservamos tus cambios.';
    } finally {
        rankingBusy=false;document.querySelectorAll('#rankingDialog button, #rankingDialog input').forEach(e=>e.disabled=false);renderRankingEditorRows();
    }
}
async function refreshVisibleCommunity() {
    if (document.hidden||refreshInFlight||!db) return;
    refreshInFlight=true;
    try { await Promise.all([refreshCommunity(),refreshArticleStats(),['NFL','Todos'].includes(currentCategory)?loadRanking(true):Promise.resolve(),
        activeModalArticleId!=null?loadCommentsFromSupabase(activeModalArticleId,true):Promise.resolve()]); }
    finally {refreshInFlight=false;}
}
window.addEventListener('DOMContentLoaded',()=>{
    refreshCommunity();loadRanking();
    // Share one revision check with takes, picks and scores; unchanged data costs no full reload.
    document.addEventListener('cam:live-community',refreshVisibleCommunity);
    document.addEventListener('visibilitychange',refreshVisibleCommunity);
    if(db)db.auth.onAuthStateChange(()=>setTimeout(async()=>{
        await Promise.all([loadUserSession(),loadAdminSession()]);
        if(activeModalArticleId!=null)await loadCommentsFromSupabase(activeModalArticleId,true);
        await refreshArticleStats();
        renderSessionHeader();
        if(!currentAdmin)document.getElementById('rankingDialog')?.close();
    },0));
});

// Keep keyboard focus inside the login dialog, including when an article is open.
document.addEventListener('keydown', event => {
    const modal = document.getElementById('userAuthModal');
    if (modal.classList.contains('hidden')) return;
    if (event.key === 'Escape') { closeUserAuthModal(); event.preventDefault(); return; }
    if (event.key !== 'Tab') return;
    const controls = [...modal.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { last.focus(); event.preventDefault(); }
    else if (!event.shiftKey && document.activeElement === last) { first.focus(); event.preventDefault(); }
});

// Shared article likes and card comments are read from Supabase, never localStorage.
let articleStatsRequest = 0;
const articleLikePending = new Set();
async function refreshArticleStats() {
    const client = currentUser ? db : (publicArticlesDb || db);
    if (!client) return false;
    const request = ++articleStatsRequest;
    try {
        const articleIds = articles.filter(article => article.remote).map(article => String(article.id));
        const [likesResult, commentsResult] = await Promise.allSettled([
            fetchAll(() => client.from('rcm_article_totals').select('*').order('article_id')),
            articleIds.length ? fetchAll(() => client.from('comments').select('id,article_id')
                .in('article_id', articleIds).order('id')) : Promise.resolve([])
        ]);
        if (request !== articleStatsRequest) return false;
        const byId = likesResult.status === 'fulfilled'
            ? new Map(likesResult.value.map(r => [String(r.article_id), r])) : null;
        const commentsById = new Map();
        if (commentsResult.status === 'fulfilled') {
            for (const row of commentsResult.value) {
                const id = String(row.article_id);
                commentsById.set(id, (commentsById.get(id) || 0) + 1);
            }
        }
        for (const article of articles) {
            if (byId) {
                const row = byId.get(String(article.id));
                article.likes = row ? Number(row.likes) : null;
                article.userLiked = Boolean(row?.my_like);
                article.topComment = row?.top_comment || '';
            }
            if (article.remote && commentsResult.status === 'fulfilled') {
                article.commentCount = commentsById.get(String(article.id)) || 0;
            }
        }
        // Keep card nodes, keyboard focus and the carousel position during refreshes.
        syncArticleInteractions(); renderTrending();
        const active = articles.find(a => String(a.id) === String(activeModalArticleId));
        if (active) updateModalLikeBtn(active);
        if (!byId) throw likesResult.reason;
        return true;
    } catch {
        notifyCommunity('No pudimos cargar los likes compartidos. Vuelve a intentarlo más tarde.', true);
        return false;
    }
}
async function setArticleLike(id) {
    if (!currentUser) { openUserAuthModal(); return; }
    const article = articles.find(a => String(a.id) === String(id));
    if (!article || articleLikePending.has(String(id))) return;
    articleLikePending.add(String(id));
    syncArticleInteractions();
    try {
        if (article.likes == null) { await refreshArticleStats(); if (article.likes == null) return; }
        const {error} = await db.rpc('rcm_set_article_like', {p_article_id:String(id),p_liked:!article.userLiked});
        if (error) throw error;
        if (!await refreshArticleStats()) throw new Error('No se pudo comprobar el conteo actualizado');
    } catch (error) {
        notifyCommunity('No pudimos confirmar el like: ' + (error.message || 'error de conexión') + '. Recarga para comprobar su estado.', true);
    } finally { articleLikePending.delete(String(id)); syncArticleInteractions(); }
}
