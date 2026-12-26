/* CAM SPORTS · Carruseles de comunidad y clasificación interna de perfiles. */
(() => {
  'use strict';
  const ids = new Set();
  const $ = id => document.getElementById(id);
  const client = () => typeof db !== 'undefined' ? db : window.db;
  let loaded = false, finish;
  const done = new Promise(resolve => { finish = resolve; });   // también si falla: nadie se queda esperando
  document.addEventListener('click', event => {
    const arrow = event.target.closest('[data-cam-take-scroll]');
    if (!arrow) return;
    const track = $(arrow.dataset.camTakeScroll);
    if (!track) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({left: (Number(arrow.dataset.camTakeDirection) || 1) * Math.max(180, Math.floor(track.clientWidth * .9)), behavior: reduced ? 'auto' : 'smooth'});
  });
  async function load() {
    try {
      const source = client();
      if (!source) throw Error('No se pudo conectar');
      const {data,error} = await source.from('cam_demo_accounts').select('user_id');
      if (error) throw error;
      (data || []).forEach(row => { if (row.user_id) ids.add(String(row.user_id)); });
      loaded = true;
    } catch (err) {
      console.warn('Clasificación interna de perfiles no disponible', err);
    } finally { finish(); }
  }
  window.camDemoProfiles = Object.freeze({isDemo: id => loaded && ids.has(String(id)), ready: () => loaded, done});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load, {once:true});
  else void load();
})();
