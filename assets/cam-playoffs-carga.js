/* CAM SPORTS · El cuadro de playoffs de la NFL, solo en su temporada (24 dic 2026, pedido de Eduard).
   Este archivo es lo único que se carga siempre. De diciembre a febrero pregunta si hay cuadro
   (cam_playoffs_state, incluida en la portada sin cuenta) y, solo si lo hay, trae cam-playoffs.js y su
   estilo: la pestaña «Cuadro» de NFL y la tarjeta de Inicio y de Hoy. El resto del año no hace nada.
   Los admins, en vista de admin, tienen la pestaña antes: ahí se abre.
   Antes del cuadro, en diciembre y enero, trae también «¿Quiénes llegan a los playoffs?» al entrar en
   NFL › Takes (cam-clasificados.js, 31 dic 2026), que pregunta por su cuenta si toca enseñarlo. */
(() => {
  'use strict';
  const today = new Date(), month = today.getMonth();
  if (![11, 0, 1].includes(month) || window.camPlayoffsCarga) return;
  const season = today.getFullYear() - (month < 6 ? 1 : 0);
  const STALE = 5 * 60000;
  const client = () => { try { return typeof db !== 'undefined' && db ? db : null; } catch { return null; } };
  const viewer = () => { try { return typeof currentUser !== 'undefined' ? currentUser?.id || null : null; } catch { return null; } };
  const isAdmin = () => { try { return typeof currentAdmin !== 'undefined' && !!currentAdmin; } catch { return false; } };
  const here = () => ['ae-is-home', 'ae-is-nfl'].some(name => document.body.classList.contains(name));
  let state = null, loadedAt = 0, loadedFor, loading = null, again = false, module = null;

  let race = false;
  function bringRace() {
    const { camSection, camTab } = document.body.dataset;
    if (race || month === 1 || camSection !== 'nfl' || camTab !== 'takes') return;
    race = true;
    const css = document.createElement('link'), js = document.createElement('script');
    css.rel = 'stylesheet'; css.href = 'assets/cam-clasificados.css?v=20261231-letra-1'; js.src = 'assets/cam-clasificados.js?v=20261231-1';
    css.onload = css.onerror = () => document.head.append(js);
    js.onerror = () => { js.remove(); css.remove(); race = false; };
    document.head.append(css);
  }
  new MutationObserver(bringRace).observe(document.body, { attributes: true, attributeFilter: ['data-cam-section', 'data-cam-tab'] });
  bringRace();

  function bring() {
    return module ||= new Promise((resolve, reject) => {
      const css = document.createElement('link'), js = document.createElement('script');
      css.rel = 'stylesheet';
      css.href = 'assets/cam-playoffs.css?v=20261231-letra-1';
      js.src = 'assets/cam-playoffs.js?v=20261230-temporada-1';
      css.onload = css.onerror = () => document.head.append(js);
      js.onload = resolve;
      js.onerror = () => { js.remove(); css.remove(); reject(Error('sin cuadro')); };
      document.head.append(css);
    }).catch(error => { module = null; throw error; });
  }
  async function show() {
    if (!state && !isAdmin()) { window.camPlayoffs?.paint(null); return; }
    try { await bring(); } catch { return; }
    window.camPlayoffs?.paint(state);
  }
  function load(force) {
    const c = client();
    if (!c || (!force && !here())) return Promise.resolve();
    if (!force && loadedFor === viewer() && Date.now() - loadedAt < STALE) return show();
    if (loading) { again ||= !!force; return loading; }
    const who = viewer();
    loading = (async () => {
      try {
        const { data, error } = await c.rpc('cam_playoffs_state', { p_season: season });
        if (error) throw error;
        state = data?.playoffs ? data : null;
        loadedAt = Date.now(); loadedFor = who;
      } catch { if (!loadedAt) return; }
      await show();
    })().finally(() => { loading = null; if (again || loadedFor !== viewer()) { again = false; if (loadedAt) void load(true); } });
    return loading;
  }
  window.camPlayoffsCarga = Object.freeze({ season, refresh: () => load(true), state: () => state });

  new MutationObserver(() => { if (here()) void load(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // cam-live-updates.js avisa cuando cambia un marcador (y al abrir el cuadro).
  document.addEventListener('cam:live-community', () => { if (here()) void load(true); else loadedAt = 0; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
  // index.html avisa así cada vez que sabe quién es la cuenta: al entrar, al salir y al cambiar de vista.
  window.addEventListener('cam:admin-state-change', () => { if (here()) void load(); else loadedAt = 0; });
  void load();
})();
