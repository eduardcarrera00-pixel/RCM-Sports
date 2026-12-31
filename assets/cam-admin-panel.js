/* CAM SPORTS · Panel de admin (23 dic 2026, pedido de Eduard).
   Los admins ven la página como cualquier usuario, con un botón más en la cabecera (la llave).
   El botón abre este panel: cambiar entre vista de usuario y de admin, publicar, editar la
   página y ver las estadísticas.
   index.html carga este archivo solo cuando Supabase confirma que la cuenta está en `editors`;
   para el público no existe. La vista elegida no da permisos: solo enseña u oculta controles. */
(() => {
  'use strict';
  if (window.camAdminPanel) return;

  const EDIT_KEY = 'cam_admin_edit';      // «Editar la página» desde la vista de usuario
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const store = {
    get(key) { try { return sessionStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { sessionStorage.setItem(key, value); return true; } catch { return false; } },
    drop(key) { try { sessionStorage.removeItem(key); } catch {} }
  };
  const inAdminView = () => Boolean(currentAdmin);
  const editing = () => window.camGlobalEditMode?.isActive() === true;

  const css = el('link');
  css.rel = 'stylesheet';
  css.href = 'assets/cam-admin-panel.css?v=20261231-letra-1';

  const ICONS = {
    key: '<circle cx="8" cy="8" r="4.7" fill="currentColor" fill-opacity=".2"/><path d="m11.4 11.4 9.1 9.1M17 17l2.4-2.4M13.9 13.9l1.9-1.9"/>',
    publish: '<path d="M12 4v16M4 12h16"/>',
    edit: '<path d="m4 20 .9-4.2L16 4.7a1.9 1.9 0 0 1 2.7 0l.6.6a1.9 1.9 0 0 1 0 2.7L8.2 19.1 4 20Zm10.2-13.4 3.2 3.2"/>',
    stats: '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>',
    bracket: '<path d="M3 5h5v6H3M3 13h5v6H3M8 8h4v8H8M12 12h4"/><path d="M16 9h5v3a2.5 2.5 0 0 1-5 0Z" fill="currentColor" fill-opacity=".2"/><path d="M18.5 14.5V18M16.5 18h4"/>'
  };
  const icon = (name, cls) => {
    const span = el('span', null, cls || 'cam-ap-icon');
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<svg class="cam-ui-symbol" viewBox="' + (name === 'key' ? '2.6 2.6 18.8 18.8' : '1.75 1.75 20.5 20.5') + '" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ICONS[name] + '</svg>';
    return span;
  };

  // ---------- Botón de la cabecera ----------
  const trigger = el('button');
  trigger.type = 'button';
  trigger.id = 'camAdminButton';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.append(icon('key', 'cam-control-icon'));
  trigger.addEventListener('click', () => open());

  function place() {
    const actions = document.querySelector('body > header .ae-header-actions');
    if (!actions || trigger.isConnected) return;
    actions.insertBefore(trigger, document.getElementById('loggedAdminContainer'));
  }

  // ---------- Cambiar de vista ----------
  // Se recarga la página en la misma sección: así nada se queda con controles de la otra vista.
  function setView(admin, edit = false) {
    if (!verifiedAdmin || admin === inAdminView()) return;
    if (admin) {
      if (!store.set(ADMIN_VIEW_KEY, verifiedAdmin.id)) {
        notifyCommunity('Este navegador no deja guardar la vista. Permite las cookies de esta página e inténtalo otra vez.', true);
        return;
      }
      if (edit) store.set(EDIT_KEY, '1');
    } else {
      store.drop(ADMIN_VIEW_KEY);
      store.drop(EDIT_KEY);
    }
    location.reload();
  }

  async function toggleEdit() {
    if (!inAdminView()) { setView(true, true); return; }
    await window.camGlobalEditMode?.toggle();
    if (dialog?.open) dialog.close();
    paint();
  }

  // El cuadro se abre desde NFL › Cuadro, en vista de admin.
  function openBracket() {
    if (dialog?.open) dialog.close();
    if (!inAdminView()) {
      try { const url = new URL(location.href); url.search = '?s=nfl&v=cuadro'; history.replaceState(history.state, '', url.href); } catch {}
      setView(true);
      return;
    }
    if (document.body.dataset.camSection !== 'nfl') window.filterByCategory?.('NFL');
    window.camSectionTabs?.select?.('cuadro');
  }

  // ---------- Panel ----------
  let dialog = null, hint, editState, segments = [];
  function build() {
    dialog = el('dialog', null, 'cam-admin-panel');
    dialog.id = 'camAdminPanel';
    dialog.setAttribute('aria-labelledby', 'camAdminPanelTitle');
    const shell = el('div', null, 'cam-ap-shell');
    const head = el('div', null, 'cam-ap-head');
    const title = el('h2', 'Ver la página como');
    title.id = 'camAdminPanelTitle';
    const close = el('button', '×', 'cam-ap-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Cerrar');
    close.addEventListener('click', () => dialog.close());
    head.append(title, close);

    const group = el('div', null, 'cam-ap-views');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-labelledby', 'camAdminPanelTitle');
    segments = [[false, 'Usuario'], [true, 'Admin']].map(([admin, text]) => {
      const b = el('button', text, 'cam-ap-view');
      b.type = 'button';
      b.dataset.view = admin ? 'admin' : 'user';
      b.addEventListener('click', () => setView(admin));
      group.append(b);
      return b;
    });
    hint = el('p', null, 'cam-ap-hint');

    const list = el('div', null, 'cam-ap-list');
    const row = (name, text, detail, act) => {
      const b = el('button', null, 'cam-ap-row');
      b.type = 'button';
      const words = el('span', null, 'cam-ap-words');
      words.append(el('strong', text), el('small', detail));
      b.append(icon(name), words);
      b.addEventListener('click', act);
      list.append(b);
      return b;
    };
    row('publish', 'Publicar', 'Notas, Power Rankings y quiniela', () => openRedaccion()).dataset.action = 'publish';
    const edit = row('edit', 'Editar la página', 'Textos e imágenes', toggleEdit);
    edit.dataset.action = 'edit';
    // Solo en temporada de playoffs: cam-playoffs-carga.js no existe el resto del año.
    if (window.camPlayoffsCarga) row('bracket', 'Cuadro de playoffs', 'Abrirlo y poner resultados', openBracket).dataset.action = 'bracket';
    editState = edit.querySelector('small');
    row('stats', 'Estadísticas', 'Visitas de CAM SPORTS', () => { dialog.close(); void window.camAnalytics?.open(); }).dataset.action = 'stats';

    shell.append(head, group, hint, list);
    dialog.append(shell);
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
  }

  // Aviso fijo mientras se edita, para poder salir sin volver a abrir el panel.
  const editBar = el('div', null, 'cam-ap-editbar');
  editBar.hidden = true;
  editBar.setAttribute('role', 'status');
  const done = el('button', 'Terminar');
  done.type = 'button';
  done.addEventListener('click', () => { window.camGlobalEditMode?.deactivate(); paint(); });
  editBar.append(el('span', 'Editando la página'), done);

  function paint() {
    const allowed = Boolean(verifiedAdmin), admin = inAdminView();
    trigger.hidden = !allowed;
    trigger.classList.toggle('is-admin-view', admin);
    const label = 'Panel de admin. ' + (admin ? 'Estás en vista de admin' : 'Estás en vista de usuario');
    trigger.setAttribute('aria-label', label);
    trigger.title = 'Panel de admin';
    document.documentElement.classList.toggle('cam-admin-view', admin);
    editBar.hidden = !editing();
    if (!allowed && dialog?.open) dialog.close();
    if (!dialog) return;
    for (const b of segments) b.setAttribute('aria-pressed', String((b.dataset.view === 'admin') === admin));
    hint.textContent = admin
      ? 'Se ven los controles de admin en Takes, Picks, quinielas y noticias.'
      : 'La ves como cualquier usuario. La llave solo la ven los admins.';
    editState.textContent = editing() ? 'Activado. Toca para terminar' : 'Textos e imágenes';
  }

  function open() {
    if (!verifiedAdmin) return;
    if (!dialog) build();
    paint();
    if (!dialog.open) dialog.showModal();
  }

  async function start() {
    document.body.append(editBar);
    place();
    paint();
    window.addEventListener('cam:admin-state-change', () => queueMicrotask(paint));
    // Los Takes pueden haberse pintado antes de que Supabase confirmara la cuenta: se repasan
    // una vez para que salgan sus controles. Lo demás ya escucha cam:admin-state-change.
    if (inAdminView()) document.dispatchEvent(new CustomEvent('ae:takes-updated', { detail: { source: 'live' } }));
    if (store.get(EDIT_KEY)) {
      store.drop(EDIT_KEY);
      if (inAdminView() && !editing()) await window.camGlobalEditMode?.toggle();
      paint();
    }
  }

  window.camAdminPanel = Object.freeze({ open, setView });
  css.onload = css.onerror = () => { css.onload = css.onerror = null; void start(); };
  document.head.append(css);
})();
