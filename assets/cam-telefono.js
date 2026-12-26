/* CAM SPORTS · Lo que la web toma del teléfono: su hora y su gesto de atrás.
   25 dic 2026, pedido de Eduard: los cuatro arreglos del audit de experiencia.

   1 · LA HORA. window.camZona es la zona horaria de quien mira. Los partidos (Hoy, quinielas, templo,
       playoffs, liguilla y perfil) se leen en ella. Los meses de las tablas y las imágenes para redes
       siguen en hora de Toronto, que es como los cuenta la base de datos.

   2 · ATRÁS. Con una ventana abierta, el gesto de atrás del teléfono la cierra y no mueve la página.
       · Cada ventana suma un paso al historial, con la misma dirección (state.camVentana = cuántas hay
         abiertas en ese paso). Una nota, un Pick y un perfil ya suman el suyo con su dirección.
       · Si se cerró con la ×, ese paso sobra: lo reutiliza lo siguiente que se abra y atrás se lo salta.
       · Se cierra igual que con su ×. El código de recuperación no se cierra: se perdería.
       · Una ventana que se abre sola al llegar por un enlace no suma paso: atrás vuelve a donde estabas.
   Va antes que los demás scripts: así escucha «atrás» el primero. */
(() => {
  'use strict';

  /* ---------- 1 · La hora ---------- */
  let zone = 'America/Toronto';
  try {
    const own = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (own) { new Intl.DateTimeFormat('es', { timeZone: own }); zone = own; }
  } catch { /* Un teléfono que no dice su zona ve la hora de Toronto. */ }
  window.camZona = zone;

  /* ---------- 2 · Atrás ---------- */
  const H = window.history;
  if (!H?.pushState || typeof MutationObserver !== 'function') return;
  const raw = { push: H.pushState.bind(H), replace: H.replaceState.bind(H) };
  const $ = id => document.getElementById(id);

  // Ventanas con dirección propia: las cierra quien las abre, al ver que su dato ya no está en la barra.
  const OWN = { article: 'articleModal', pick: 'cpDialog', perfil: 'aeProfileDialog' };
  const PARAMS = Object.keys(OWN);
  const windows = [];   // { el, depth, own } en el orden en que se abrieron
  let step = Number(H.state?.camPaso) || 0;
  let here = Number(H.state?.camVentana) || 0;

  const shown = el => !!el?.isConnected && (typeof el.showModal === 'function' ? el.open : !el.classList.contains('hidden'));
  function open() {
    for (let i = windows.length - 1; i >= 0; i--) if (!shown(windows[i].el)) windows.splice(i, 1);
    return windows;
  }
  const deepest = except => Math.max(0, ...open().filter(w => w.el !== except).map(w => w.depth));
  // El paso de una ventana que ya se cerró con la ×.
  const spare = except => here > deepest(except);

  function write(kind, state, url, depth) {
    if (kind === 'push') step++;
    const tagged = { ...(state && typeof state === 'object' ? state : {}), camPaso: step, camVentana: depth };
    if (!depth) delete tagged.camVentana;
    here = depth;
    raw[kind](tagged, '', url ?? undefined);
  }
  H.replaceState = (state, title, url) => write('replace', state, url, here);
  H.pushState = (state, title, url) => {
    let now, next;
    try { now = new URL(location.href); next = new URL(url ?? location.href, location.href); } catch { return write('push', state, url, here); }
    const at = (u, key) => u.searchParams.get(key);
    const opens = PARAMS.find(key => at(next, key) && at(next, key) !== at(now, key));
    // Cerrar una nota con la × no suma un paso (atrás la volvía a abrir): se queda en el suyo.
    if (!opens && PARAMS.some(key => at(now, key) && !at(next, key)) && at(now, 's') === at(next, 's') && at(now, 'v') === at(next, 'v'))
      return write('replace', state, url, here);
    const el = opens ? $(OWN[opens]) : null, reuse = spare(null);
    const depth = deepest(el) + (opens ? 1 : 0);
    write(reuse ? 'replace' : 'push', state, url, depth);
    const same = el && open().find(w => w.el === el);   // de una nota a otra
    if (same) { same.depth = depth; same.own = true; }
  };

  function register(el) {
    if (open().some(w => w.el === el) || !shown(el)) return;
    const key = PARAMS.find(name => OWN[name] === el.id);
    const own = !!key && new URL(location.href).searchParams.has(key);
    const w = { el, own, depth: here };
    // Sin un toque todavía (se abrió sola al llegar por un enlace), o con un paso libre, no se suma otro.
    if (!own && !spare(el) && navigator.userActivation?.hasBeenActive !== false) {
      write('push', H.state, null, here + 1);
      w.depth = here;
    }
    windows.push(w);
  }

  const proto = window.HTMLDialogElement?.prototype, nativeShow = proto?.showModal;
  if (typeof nativeShow === 'function') {
    proto.showModal = function camShowModal() {
      const old = windows.findIndex(w => w.el === this);   // la vez anterior que se abrió
      const result = nativeShow.apply(this, arguments);
      if (old >= 0) windows.splice(old, 1);
      queueMicrotask(() => register(this));   // después de que quien la abre ponga su dirección
      return result;
    };
  }
  function watch() {
    for (const id of ['articleModal', 'userAuthModal']) {
      const el = $(id);
      if (!el) continue;
      new MutationObserver(() => register(el)).observe(el, { attributes: true, attributeFilter: ['class'] });
      register(el);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch, { once: true });
  else watch();

  /* Cómo se cierra cada una. false = no se cierra con atrás. */
  const visible = id => { const el = $(id); return !!el && !el.hidden && el.getClientRects().length > 0; };
  function draft(kind) {
    const kept = window.aeDraftGuard?.leave?.(kind);
    if (kept) window.notifyCommunity?.('Tu borrador quedó guardado.');
  }
  const CLOSE = {
    userAuthModal(el) {
      if (visible('authRecoveryResult')) return false;
      if (visible('authSkipQuestions')) { $('authSkipQuestions').click(); return true; }   // «Ahora no»
      el.querySelector('.cam-access-close')?.click();
      return true;
    },
    aeTakeComposerDialog: () => draft('take'),
    cpComposePanel: () => draft('pick'),
    aeProfileDialog(el) {
      if (el.classList.contains('is-editing')) el.dispatchEvent(new Event('cancel', { cancelable: true }));
      else el.querySelector('.ae-profile-close')?.click();
    }
  };
  function close(w) {
    const custom = CLOSE[w.el.id];
    if (custom) return custom(w.el);
    // Como la tecla Escape: así cada ventana guarda, pregunta o cierra antes su hoja de dentro.
    if (w.el.dispatchEvent(new Event('cancel', { cancelable: true })) && shown(w.el)) w.el.close();
    return true;
  }
  // La que sigue abierta (el código, una hoja de dentro, «Editar perfil») recupera su paso.
  function keep(w) {
    if (!shown(w.el) || w.depth <= here) return;
    write('push', H.state, null, here + 1);
    w.depth = here;
  }

  window.addEventListener('popstate', event => {
    if (!event.isTrusted) return;
    const state = H.state;
    if (state?.camPaso == null) {   // un enlace a una parte de la página (#…)
      step++;
      write('replace', state, null, 0);
      return;
    }
    const left = here, back = state.camPaso < step;
    step = state.camPaso;
    here = Number(state.camVentana) || 0;
    if (!back) return;
    const above = open().filter(w => w.depth > here);
    if (!above.length) {
      // El paso que sobraba de una ventana ya cerrada: atrás sigue hasta el anterior.
      if (left > here) { event.stopImmediatePropagation(); H.back(); }
      return;
    }
    const mine = above.filter(w => !w.own);
    if (mine.length === above.length) event.stopImmediatePropagation();
    else setTimeout(() => { for (const w of above) if (w.own && shown(w.el)) w.depth = Math.min(w.depth, here); }, 0);
    for (const w of mine.reverse()) {
      if (close(w) === false) { keep(w); break; }
      if (shown(w.el)) setTimeout(() => keep(w), 320);   // algunas se van con una animación
    }
  }, true);

  if (H.state?.camPaso == null) write('replace', H.state, null, 0);
})();
