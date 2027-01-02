/* Article metadata and published share previews. No editor/authentication changes. */
(function (root) {
  'use strict';
  const ORIGIN = 'https://camsports.github.io/';
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const defaults = {
    title: 'CAM SPORTS | Publica tu Take',
    description: 'Demuestra tu conocimiento. Publica tu take en CAM SPORTS.',
    url: ORIGIN,
    image: ORIGIN + 'assets/cam-sports-compartir.jpg?v=20270102-azul-noche-1',
    type: 'website'
  };
  function text(value, limit = 200) {
    const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
    return String(value ?? '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, key) => {
        if (key[0] !== '#') return entities[key.toLowerCase()] || all;
        const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2),16) : Number(key.slice(1));
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
      }).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0,limit);
  }
  // Un texto más corto, sin partir palabras: acaba en una frase entera o, si no cabe ninguna, en «…».
  function clip(value, limit) {
    const all = text(value, Infinity);
    if (all.length <= limit) return all;
    const head = all.slice(0, limit), ends = [...(head + ' ').matchAll(/[.!?…][»”")]?(?=\s)/g)]
      .filter(m => m[0][0] !== '.' || !/(?:^|[\s(«“"])(?:vs|st|jr|sr|dr|no|n[uú]m|\p{L}|\d+)$/iu.test(head.slice(0, m.index))) // «vs. Chiefs», «J. Allen» y «10. Steelers» no acaban frase
      .map(m => m.index + m[0].length);
    const end = ends.filter(at => at >= limit / 2 && /\s/.test(all[at])).pop();
    if (end) return all.slice(0, end);
    const words = /\s/.test(all[limit - 1]) ? head : head.slice(0, limit - 1).replace(/\s+\S*$/, '');
    return words.replace(/(?:\s+\p{L}{1,3})+$/u, '').replace(/[\s,;:·.–—-]+$/, '') + '…'; // ni «…y el…»
  }
  function imageURL(value) {
    if (!String(value ?? '').trim()) return defaults.image;
    try {
      const u = new URL(String(value), ORIGIN);
      return u.protocol === 'https:' && !u.username && !u.password ? u.href : defaults.image;
    } catch { return defaults.image; }
  }
  // Las notas de la Redacción (24 dic) guardan dos fotos juntas: nota.jpg, la de la web, y
  // compartir.jpg, con el logo y el título, que es la que se ve al compartir el enlace.
  function shareImage(value) {
    return imageURL(value).replace(/^(https:\/\/zahuhmvmqvxaunqebqaa\.supabase\.co\/storage\/v1\/object\/public\/article-images\/redaccion\/[0-9a-f-]{36}|https:\/\/camsports\.github\.io\/assets\/notas\/[a-z0-9-]+)\/nota\.jpg$/, '$1/compartir.jpg');
  }
  // Las fotos que dibuja la Redacción miden siempre lo mismo: con la medida puesta, la tarjeta sale
  // grande desde la primera vez que alguien comparte el enlace.
  const DRAWN = /^(?:https:\/\/zahuhmvmqvxaunqebqaa\.supabase\.co\/storage\/v1\/object\/public\/article-images\/redaccion\/[0-9a-f-]{36}|https:\/\/camsports\.github\.io\/assets\/notas\/[a-z0-9-]+)\/(?:compartir|nota|web|web-notas)\.jpg$/;
  function photo(url) {
    if (url === defaults.image) return {type: 'image/jpeg', width: '1200', height: '630'};
    return DRAWN.test(url) ? {type: 'image/jpeg', width: '1600', height: '900'} : {};
  }
  // Dónde está la foto con el logo y el título de una nota que nace con su dirección ya publicada.
  function reservedImage(id) {
    return 'https://zahuhmvmqvxaunqebqaa.supabase.co/storage/v1/object/public/article-images/redaccion/' + String(id).toLowerCase() + '/compartir.jpg';
  }
  function articleURL(id) {
    const u = new URL(ORIGIN);
    u.searchParams.set('article', String(id));
    return u.href;
  }
  function describe(article) {
    const title = clip(article.title, 180) || 'Noticias';
    const date = article.createdAt || article.created_at;
    const published = date && Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : '';
    return {
      title: title + ' | CAM SPORTS',
      headline: title, // en la tarjeta va solo el título: la marca ya sale en la foto y en la dirección
      description: clip(article.summary || article.body, 160) || defaults.description,
      url: articleURL(article.id),
      image: shareImage(article.image),
      type: 'article',
      author: text(article.author || 'CAM SPORTS', 100),
      published
    };
  }
  function previewPath(id) {
    return UUID.test(String(id)) ? 'compartir/noticias/' + String(id).toLowerCase() + '/' : null;
  }
  const api = {defaults, text, clip, imageURL, shareImage, photo, reservedImage, articleURL, describe, previewPath};
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (!root.document) return;
  const document = root.document;
  const previews = new Set();
  function meta(name, content, property = false) {
    const key = property ? 'property' : 'name';
    let element = document.head.querySelector('meta[' + key + '="' + name + '"]');
    if (!content) { element?.remove(); return; }
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(key, name);
      document.head.append(element);
    }
    element.content = content;
  }
  /* La misma página tiene dos direcciones, una por idioma; la de siempre es la española (docs/idiomas.md). */
  const english = () => root.camIdioma?.actual === 'en';
  const inLanguage = (href, lang) => { const u = new URL(href); u.searchParams.set('lang', lang); return u.href; };
  function apply(data, unavailable = false) {
    const page = data.url;
    if (english()) data = {...data, title: root.camIdioma.t(data.title), ...(data.headline ? {headline: root.camIdioma.t(data.headline)} : {}), description: root.camIdioma.t(data.description), url: inLanguage(page, 'en')};
    for (const link of document.head.querySelectorAll('link[rel="alternate"][hreflang]'))
      link.href = link.hreflang === 'x-default' ? page : inLanguage(page, link.hreflang);
    document.title = data.title;
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.append(canonical); }
    canonical.href = data.url;
    meta('description', data.description);
    meta('robots', unavailable ? 'noindex,follow' : null);
    const card = {...data, title: data.headline || data.title};
    for (const key of ['title','description','url','image','type']) meta('og:' + key, card[key], true);
    const brandImage = data.image === defaults.image, size = photo(data.image);
    const imageAlt = brandImage ? 'Logotipo de CAM SPORTS sobre azul noche, con una greca dorada' : card.title;
    meta('og:image:secure_url', data.image, true);
    for (const key of ['type','width','height']) meta('og:image:' + key, size[key] || null, true);
    meta('og:image:alt', imageAlt, true);
    meta('og:site_name', 'CAM SPORTS', true);
    meta('og:locale', english() ? 'en_US' : 'es_ES', true);
    meta('twitter:card', 'summary_large_image');
    for (const key of ['title','description','image']) meta('twitter:' + key, card[key]);
    meta('twitter:image:alt', imageAlt);
    meta('article:published_time', data.published, true);
    meta('article:author', data.author, true);
  }
  api.setArticle = article => apply(describe(article));
  api.reset = () => apply(defaults);
  api.unavailable = () => apply({...defaults, title:'Publicación no disponible | CAM SPORTS'}, true);
  // Only share static URLs that have actually been generated and published.
  // New articles still work through their existing URL while the catalog refreshes.
  api.shareURL = (id, fallback) => {
    const path = previewPath(id);
    return path && previews.has(String(id).toLowerCase()) ? new URL(path, ORIGIN).href : (fallback || articleURL(id));
  };
  // Lo que recibe el menú de compartir del teléfono: el título y el enlace limpio. La entradilla no va
  // en el mensaje (algunas eran un párrafo entero): ya sale en la tarjeta del enlace.
  api.share = article => {
    const title = clip(article.title, 180) || 'CAM SPORTS';
    return {title, text: title + '\n', url: api.shareURL(article.id)};
  };
  const scriptURL = document.currentScript?.src || new URL('assets/cam-article-seo.js', root.location.href).href;
  api.ready = Promise.resolve().then(() => root.fetch(new URL('cam-article-previews.json',scriptURL), {cache:'no-cache'}))
    .then(response => response.ok ? response.json() : null)
    .then(catalog => {
      if (catalog?.version !== 1 || !Array.isArray(catalog.ids)) return;
      // «reservas»: direcciones ya publicadas que esperan su nota (scripts/build-news-seo.mjs).
      for (const id of [...catalog.ids, ...(Array.isArray(catalog.reservas) ? catalog.reservas : [])]) if (UUID.test(String(id))) previews.add(String(id).toLowerCase());
    }).catch(() => {});
  root.camArticleSeo = api;
})(typeof window === 'object' ? window : globalThis);
