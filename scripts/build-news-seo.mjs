/* CAM SPORTS · La tarjeta que sale al compartir una nota (WhatsApp, X, iMessage, Facebook…).
 *
 * Esos programas no ejecutan la web: leen una página fija por nota, compartir/noticias/<id>/ (y …/en/).
 * Este archivo las escribe con las notas publicadas y las deja en el repositorio («CAM SPORTS public
 * news metadata»). GitHub lo lanza cada varias horas, no cada quince minutos como pide su horario; por
 * eso deja además RESERVAS: direcciones ya publicadas que la Redacción da a cada nota nueva, para que
 * la tarjeta salga bien desde el primer minuto. Cómo funciona todo: docs/compartir-notas.md. */
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import seo from '../assets/cam-article-seo.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REST = 'https://zahuhmvmqvxaunqebqaa.supabase.co/rest/v1/';
// This is the site's public publishable key. RLS permits only published articles.
const PUBLIC_KEY = 'sb_publishable_QK4qV6totowE4KjolNANrQ_O46olHYg';
export const RESERVAS = 24;
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json = value => JSON.stringify(value).replace(/</g,'\\u003c');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const exists = file => fs.access(file).then(() => true, () => false);

export async function fetchArticles(fetcher = fetch) {
  const articles = [];
  for (let offset = 0; ; offset += 1000) {
    const url = new URL(REST + 'articles');
    url.search = new URLSearchParams({
      select:'id,title,summary,body,image,author,created_at,is_public',
      is_public:'eq.true', order:'id.asc', limit:'1000', offset:String(offset)
    });
    const response = await fetcher(url, {headers:{apikey:PUBLIC_KEY}, signal:AbortSignal.timeout(30000)});
    if (!response.ok) throw Error('Cannot read published news: HTTP ' + response.status);
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.some(row => !row || row.is_public !== true || !UUID.test(String(row.id)) || typeof row.title !== 'string')) {
      throw Error('Unexpected published news response; existing pages were preserved.');
    }
    articles.push(...rows);
    if (rows.length < 1000) break;
  }
  if (new Set(articles.map(a => a.id)).size !== articles.length) throw Error('Duplicate public article IDs');
  return articles;
}

// Huella corta de un texto: la misma cuenta que assets/cam-idioma.js y la base (docs/idiomas.md).
export function huella(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
// Título y entradilla en inglés: lo traducido a mano y lo que ya tradujo la base. Si no contesta, null.
export async function fetchEnglish(articles, fetcher = fetch) {
  const sandbox = {window:{}};
  vm.runInNewContext(await fs.readFile(path.join(ROOT,'assets/cam-idioma-en-notas.js'),'utf8'), sandbox);
  const known = new Map(Object.entries(sandbox.window.camIdiomaEnNotas || {}));
  const prints = [...new Set(articles.flatMap(a => [a.title,a.summary]).filter(Boolean).map(t => huella(t.trim())))].filter(p => !known.has(p));
  try {
    for (let i = 0; i < prints.length; i += 500) {
      const response = await fetcher(new URL(REST + 'rpc/cam_textos_en'), {method:'POST', signal:AbortSignal.timeout(30000),
        headers:{apikey:PUBLIC_KEY,'Content-Type':'application/json'}, body:JSON.stringify({p_huellas:prints.slice(i,i + 500)})});
      const found = response.ok ? await response.json() : null;
      if (!found || typeof found !== 'object' || Array.isArray(found)) return null;
      for (const [k, v] of Object.entries(found)) known.set(k, v);
    }
  } catch { return null; }
  return text => known.get(huella(String(text || '').trim())) || text;
}

// 200, 404… o 0 si no se pudo preguntar. Las fotos del propio repositorio se miran en el disco.
async function status(url, root, fetcher) {
  if (url.startsWith(seo.defaults.url)) return await exists(path.join(root, decodeURIComponent(new URL(url).pathname))) ? 200 : 404;
  try { return (await fetcher(new URL(url), {method:'HEAD', signal:AbortSignal.timeout(15000)})).status || 0; } catch { return 0; }
}
// La foto con el logo y el título; si falta, la de la nota; si tampoco está, el logo. Nunca una tarjeta vacía.
export async function cardImage(article, {root = ROOT, fetcher = fetch} = {}) {
  for (const url of [...new Set([seo.shareImage(article.image), seo.imageURL(article.image)])]) {
    if (url === seo.defaults.image) break;
    const code = await status(url, root, fetcher);
    if (code < 400 || code === 408 || code === 429 || code >= 500) return url; // si el servidor no contesta, no se cambia nada
  }
  return seo.defaults.image;
}

const WORDS = {
  es: {locale:'es_ES', read:title => 'Leer ' + title + ' en CAM SPORTS', title:'Nueva nota en CAM Sports', description:'Ábrela para leerla entera y decir qué opinas.'},
  en: {locale:'en_US', read:title => 'Read ' + title + ' on CAM SPORTS', title:'New story on CAM Sports', description:'Open it to read the whole thing and have your say.'}
};
function page({id, lang, data}) {
  const words = WORDS[lang], english = lang === 'en';
  const url = new URL(seo.previewPath(id) + (english ? 'en/' : ''), seo.defaults.url).href;
  const target = new URL(data.url); if (english) target.searchParams.set('lang','en');
  const size = seo.photo(data.image);
  const meta = (name, value, property = false) => '    <meta ' + (property ? 'property' : 'name') + '="' + name + '" content="' + escape(value) + '">';
  return '<!doctype html>\n<html lang="' + lang + '">\n<head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width,initial-scale=1">\n'
    + '    <title>' + escape(data.title) + '</title>\n'
    + '    <link rel="canonical" href="' + escape(data.url) + '">\n'
    + [meta('description',data.description),meta('robots','noindex,follow'),
      meta('og:type','article',true),meta('og:site_name','CAM SPORTS',true),meta('og:locale',words.locale,true),
      meta('og:title',data.headline,true),meta('og:description',data.description,true),meta('og:url',url,true),
      meta('og:image',data.image,true),meta('og:image:secure_url',data.image,true),
      ...['type','width','height'].filter(key => size[key]).map(key => meta('og:image:' + key,size[key],true)),
      meta('og:image:alt',data.headline,true),
      meta('twitter:card','summary_large_image'),meta('twitter:title',data.headline),meta('twitter:description',data.description),
      meta('twitter:image',data.image),meta('twitter:image:alt',data.headline),
      ...(data.published ? [meta('article:published_time',data.published,true)] : []),
      ...(data.author ? [meta('article:author',data.author,true)] : [])].join('\n')
    + '\n    <script>location.replace(' + json(target.href) + ');</script>\n</head>\n<body>\n    <p><a href="' + escape(target.href) + '">' + escape(words.read(data.headline)) + '</a></p>\n</body>\n</html>\n';
}
// «image» es la foto ya comprobada; «translate» devuelve el texto en inglés o el mismo si aún no está.
export function previewHTML(article, {lang = 'es', image, translate = text => text} = {}) {
  if (article.is_public !== true || !UUID.test(String(article.id))) throw Error('Only public article UUIDs can have previews');
  const shown = lang === 'en' ? {...article, title:translate(article.title), summary:translate(article.summary)} : article;
  const data = seo.describe(shown);
  return page({id:article.id, lang, data:image ? {...data, image} : data});
}
// La página de una nota que todavía no existe: su foto ya lleva el logo y el título.
export function reserveHTML(id, lang = 'es') {
  if (!UUID.test(String(id))) throw Error('Invalid reserved address');
  const {title, description} = WORDS[lang];
  return page({id, lang, data:{title:title + ' | CAM SPORTS', headline:title, description, url:seo.articleURL(id), image:seo.reservedImage(id)}});
}

export async function build({root = ROOT, fetcher = fetch} = {}) {
  // Read and validate the complete result before touching any generated files.
  const articles = await fetchArticles(fetcher);
  const translate = await fetchEnglish(articles, fetcher);
  const pages = [];
  for (const article of articles) {
    const image = await cardImage(article, {root, fetcher});
    pages.push({id:article.id.toLowerCase(), es:previewHTML(article,{image}), en:previewHTML(article,{lang:'en',image,translate:translate || undefined})});
  }
  const ids = pages.map(p => p.id).sort();
  const directory = path.join(root,'compartir/noticias'), catalog = path.join(root,'assets/cam-article-previews.json');
  const before = await fs.readFile(catalog,'utf8').then(JSON.parse).catch(() => null);
  // Las reservas sin usar se quedan como están; las gastadas (ya son una nota, o tienen foto de una que se quitó) se reponen.
  const reservas = [];
  for (const id of Array.isArray(before?.reservas) ? before.reservas : [])
    if (UUID.test(String(id)) && !ids.includes(id) && reservas.length < RESERVAS && await status(seo.reservedImage(id),root,fetcher) !== 200) reservas.push(id);
  while (reservas.length < RESERVAS) reservas.push(randomUUID());
  for (const id of reservas) pages.push({id, es:reserveHTML(id), en:reserveHTML(id,'en')});

  await fs.mkdir(directory,{recursive:true});
  await fs.mkdir(path.join(root,'assets'),{recursive:true});
  for (const {id, es, en} of pages) {
    const target = path.join(directory,id), english = path.join(target,'en/index.html');
    await fs.mkdir(path.join(target,'en'),{recursive:true});
    await fs.writeFile(path.join(target,'index.html'),es);
    // Sin traducciones a mano (la base no contestó), la tarjeta en inglés de antes vale más que una en español.
    if (translate || !await exists(english)) await fs.writeFile(english,en);
  }
  // Remove only stale pages owned by this generator, never other site content.
  const current = new Set(pages.map(p => p.id));
  for (const entry of await fs.readdir(directory,{withFileTypes:true})) {
    if (entry.isDirectory() && UUID.test(entry.name) && !current.has(entry.name)) await fs.rm(path.join(directory,entry.name),{recursive:true});
  }
  await fs.writeFile(catalog,JSON.stringify({version:1,ids,reservas},null,2)+'\n');
  const urls = [seo.defaults.url,...articles.map(a => seo.articleURL(a.id))].sort();
  await fs.writeFile(path.join(root,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map(url => '  <url><loc>' + escape(url) + '</loc></url>').join('\n') + '\n</urlset>\n');
  await fs.writeFile(path.join(root,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: https://camsports.github.io/sitemap.xml\n');
  return ids;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ids = await build();
  console.log('Generated metadata, sharing previews and sitemap for ' + ids.length + ' published articles, plus ' + RESERVAS + ' reserved addresses.');
}
