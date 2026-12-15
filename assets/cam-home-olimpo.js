/* CAM SPORTS · El Ágora. Inicio comparte los botones y los datos del resto del sitio. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('camHomeJornada');
  if (!root || root.querySelector('.cam-ag-intro')) return;
  const takes = root.querySelector('[data-row="takes"]');
  if (!takes) return;

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = 'cam-ag-' + cls;
    if (text) el.textContent = text;
    return el;
  }
  function button(cls, text, fn, path) {
    const b = node('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    if (path) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const icon = document.createElementNS(svg.namespaceURI, 'path');
      icon.setAttribute('d', path);
      svg.append(icon);
      b.prepend(svg);
    }
    return b;
  }
  const openTake = () => window.aeOpenTakeComposer?.();
  const intro = node('section', 'intro');
  const title = node('h2', 'title', 'Tu predicción');
  const description = node('p', 'description', 'Un take es lo que crees que va a pasar.');
  title.id = 'camAgoraTitle';
  intro.setAttribute('aria-labelledby', title.id);
  $('aeHomeTakePublish')?.addEventListener('click', openTake);
  const hint = node('p', 'hint', 'Tu mejor rango en quinielas o picks aparece en cada take.');
  hint.id = 'camAgoraInfo';
  hint.hidden = true;
  const info = button('info', '', () => {
    hint.hidden = !hint.hidden;
    info.setAttribute('aria-expanded', String(!hint.hidden));
  }, 'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 11v5m0-9v.5');
  info.setAttribute('aria-label', 'Cómo se gana el rango');
  info.setAttribute('aria-controls', hint.id);
  info.setAttribute('aria-expanded', 'false');
  const publish = button('publish', 'Publicar mi take', openTake,
    'M4 16 17 3a2.5 2.5 0 0 1 3.5 0l.5.5a2.5 2.5 0 0 1 0 3.5L8 20l-5 1 1-5ZM15 5l4 4m-8 12h10');
  publish.setAttribute('aria-haspopup', 'dialog');
  const example = node('p', 'example');
  example.append(node('strong', 'label', 'Ejemplo:'), ' ', node('em', 'quote', '“Buffalo le gana a Miami por dos touchdowns.”'));
  intro.append(title, description, publish, example);
  const compete = node('section', 'compete');
  const copy = node('div', 'copy');
  copy.append(node('h3', 'lead', 'Sube de rango'), info);
  const actions = node('div', 'actions');
  const play = button('play', 'Jugar quiniela', () => {
    if (window.camHomeJornada?.playQuiniela) window.camHomeJornada.playQuiniela();
    else window.camGoQuiniela?.('nfl');
  }, 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7l5 3.6-2 5.4H9l-2-5.4L12 7Zm0 0V2M7 10.6l-4-1.2M17 10.6l4-1.2M9 16l-2.5 4.2M15 16l2.5 4.2');
  actions.append(play, button('pick', 'Subir un pick', () => {
    if (window.aeOpenPickComposer) window.aeOpenPickComposer();
    else window.filterByCategory?.('Picks');
  }, 'M20 10a9 9 0 1 1-6-6M16 12a5 5 0 1 1-5-5m0 6L21 3m-5 5V4l3-3v4h4l-3 3Z'));
  compete.append(copy, hint, actions);
  const news = root.querySelector('[data-row="news"]');
  root.append(intro, takes, compete);
  const record = $('aeHomeTakeHistoric');
  if (record) root.append(record);
  if (news) {
    news.querySelector('.cam-hj-heading').textContent = 'Actualidad';
    root.append(news);
  }
  root.setAttribute('aria-labelledby', title.id);
  const active = () => document.body.classList.contains('cam-home-jornada');
  function sync() {
    document.body.classList.toggle('cam-agora', active());
  }
  new MutationObserver(sync).observe(document.body, {attributes:true, attributeFilter:['class']});
  sync();
  window.camHomeOlimpo = Object.freeze({sync, active});
})();
