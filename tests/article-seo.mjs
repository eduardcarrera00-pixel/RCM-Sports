import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {Window} from 'happy-dom';
import seo from '../assets/cam-article-seo.js';
import {build,cardImage,fetchArticles,huella,previewHTML,reserveHTML,RESERVAS} from '../scripts/build-news-seo.mjs';

const id='00000000-0000-0000-0000-000000000001';
const article={id,is_public:true,title:'Final & "remontada" <img src=x onerror=alert(1)>',summary:'Un <b>gran</b> partido &amp; otra victoria.',image:'javascript:alert(1)',author:'CAM SPORTS',created_at:'2026-10-25T12:00:00Z'};
const index=await fs.readFile('index.html','utf8');
for (const tag of ['name="description"','rel="canonical"','property="og:title"','property="og:description"','property="og:image"','name="twitter:card"'])assert(index.includes(tag),tag+' must be present before JavaScript');
assert.match(index,/camArticleSeo\?\.setArticle\(article\)/);
assert.match(index,/camArticleSeo\?\.reset\(\)/);
const community=await fs.readFile('assets/community.js','utf8');
assert.match(community,/camArticleSeo\?\.shareURL/);
assert.match(community,/camArticleSeo\?\.unavailable/);
assert.equal(seo.imageURL('data:image/png;base64,x'),seo.defaults.image);
assert.equal(seo.imageURL('https://user:password@example.org/a.png'),seo.defaults.image);
assert.equal(seo.imageURL('assets/test.png'),'https://camsports.github.io/assets/test.png');
// 24 dic: al compartir una nota de la Redacción sale la foto con el logo y el título.
const stored='https://zahuhmvmqvxaunqebqaa.supabase.co/storage/v1/object/public/article-images/redaccion/'+id+'/';
assert.equal(seo.describe({...article,image:stored+'nota.jpg'}).image,stored+'compartir.jpg');
assert.equal(seo.describe({...article,image:stored+'web.jpg'}).image,stored+'web.jpg');
assert.equal(seo.shareImage('https://example.org/redaccion/'+id+'/nota.jpg'),'https://example.org/redaccion/'+id+'/nota.jpg');
assert.equal(seo.describe({...article,summary:'',body:'<p>Texto del artículo.</p>'}).description,'Texto del artículo.');
assert.equal(seo.previewPath('../oops'),null);
// 2 ene 2027: nada sale cortado a media palabra ni con un párrafo entero.
const wall='Hoy se tenía que ganar, y se ganó. El Barça se llevó el 1-2 del Metropolitano y conserva el liderato, aunque volvió a dejar la sensación de que cualquier pérdida podía acabar en un susto. Fermín sostuvo al equipo.';
for(const limit of [40,80,120,160,200]){const cut=seo.clip(wall,limit);assert(cut.length<=limit&&/[.…]$/.test(cut)&&wall.startsWith(cut.replace(/…$/,''))&&/^[\s.,]/.test(wall.slice(cut.replace(/…$/,'').length)),cut);}
assert.equal(seo.clip('Ganaron 27-20. Después vs. Chiefs con J. Allen todo cambió de golpe',34),'Ganaron 27-20. Después vs. Chiefs…','Una abreviatura no acaba la frase');
assert.equal(seo.clip('Corto.',160),'Corto.');
assert(seo.clip('x'.repeat(400),50).length<=50);
assert.deepEqual(seo.photo(stored+'compartir.jpg'),{type:'image/jpeg',width:'1600',height:'900'});
assert.deepEqual(seo.photo('https://example.org/a.jpg'),{},'La medida solo se dice cuando se sabe');
assert.equal(seo.describe(article).published,'2026-10-25T12:00:00.000Z');

const w=new Window({url:'https://camsports.github.io/?article='+id});
const reserved='00000000-0000-4000-8000-0000000000aa';
w.fetch=async()=>new w.Response(JSON.stringify({version:1,ids:[id,'../bad'],reservas:[reserved,'../bad']}),{status:200});
w.eval(await fs.readFile('assets/cam-article-seo.js','utf8'));
assert.equal(w.camArticleSeo.shareURL(id,'legacy'),'legacy','Do not share missing previews before the manifest loads');
await w.camArticleSeo.ready;
w.camArticleSeo.setArticle(article);
assert.equal(w.document.title,'Final & "remontada" | CAM SPORTS');
assert.equal(w.document.querySelector('meta[name="description"]').content,'Un gran partido & otra victoria.');
assert.equal(w.document.querySelector('link[rel="canonical"]').href,seo.articleURL(id));
assert.equal(w.document.querySelector('meta[property="og:image"]').content,seo.defaults.image);
assert.equal(w.document.querySelector('meta[property="article:published_time"]').content,'2026-10-25T12:00:00.000Z');
assert.equal(w.document.querySelectorAll('meta[property="og:title"]').length,1);
assert.equal(w.document.querySelector('img'),null,'Metadata must never interpret article HTML');
assert.equal(w.camArticleSeo.shareURL(id),'https://camsports.github.io/compartir/noticias/'+id+'/');
assert.equal(w.camArticleSeo.shareURL('not-generated','legacy'),'legacy');
assert.equal(w.camArticleSeo.shareURL(reserved),'https://camsports.github.io/compartir/noticias/'+reserved+'/','Una nota recién publicada en una dirección reservada ya tiene su tarjeta');
assert.deepEqual({...w.camArticleSeo.share({...article,summary:wall})},{title:'Final & "remontada"',text:'Final & "remontada"\n',url:'https://camsports.github.io/compartir/noticias/'+id+'/'});
assert.equal(w.document.querySelector('meta[property="og:title"]').content,'Final & "remontada"');
w.camArticleSeo.unavailable();
assert.equal(w.document.querySelector('meta[name="robots"]').content,'noindex,follow');
w.camArticleSeo.reset();
assert.equal(w.document.title,seo.defaults.title);
assert.equal(w.document.querySelector('link[rel="canonical"]').href,seo.defaults.url);
assert.equal(w.document.querySelector('meta[property="article:published_time"]'),null);
assert.equal(w.document.querySelector('meta[name="robots"]'),null);
await w.happyDOM.close();

const html=previewHTML(article);
assert(!html.includes('onerror='));
assert(!html.includes('javascript:alert'));
assert.match(html,/property="og:title" content="Final &amp; &quot;remontada&quot;"/);
assert.match(html,/name="robots" content="noindex,follow"/);
assert(html.includes('location.replace('+JSON.stringify(seo.articleURL(id))+')'));
assert(html.includes('<title>Final &amp; &quot;remontada&quot; | CAM SPORTS</title>'));
for(const tag of ['og:image:width" content="1200','og:image:height" content="630','og:image:secure_url','og:image:alt','twitter:image:alt'])assert(html.includes(tag),tag);
const english=previewHTML(article,{lang:'en',translate:t=>t===article.title?'Final & comeback':t});
assert(english.startsWith('<!doctype html>\n<html lang="en">')&&english.includes('og:title" content="Final &amp; comeback"')&&english.includes('og:locale" content="en_US"')&&english.includes('/'+id+'/en/"')&&english.includes('?article='+id+'&lang=en");'));
const waiting=reserveHTML(reserved);
assert(waiting.includes('redaccion/'+reserved+'/compartir.jpg')&&waiting.includes('?article='+reserved)&&waiting.includes('og:image:width" content="1600')&&waiting.includes('noindex')&&!/undefined|null/.test(waiting));
assert.throws(()=>reserveHTML('../x'));
// La huella tiene que ser la de la web, o el inglés no encontraría sus traducciones.
const idioma=await fs.readFile('assets/cam-idioma.js','utf8'),body=/function print\(s\) \{([\s\S]*?)\n  \}/.exec(idioma)[1];
for(const t of [article.title,wall,'Ñandú · 49ers'])assert.equal(huella(t),new Function('s',body)(t));
// La foto de la tarjeta: la del título; si falta, la de la nota; si tampoco, el logo. Un fallo del servidor no cambia nada.
const photo={...article,image:stored+'nota.jpg'},head=codes=>async u=>({ok:true,status:codes[String(u).split('/').pop()]});
assert.equal(await cardImage(photo,{fetcher:head({'compartir.jpg':200,'nota.jpg':200})}),stored+'compartir.jpg');
assert.equal(await cardImage(photo,{fetcher:head({'compartir.jpg':400,'nota.jpg':200})}),stored+'nota.jpg');
assert.equal(await cardImage(photo,{fetcher:head({'compartir.jpg':404,'nota.jpg':404})}),seo.defaults.image);
assert.equal(await cardImage(photo,{fetcher:async()=>{throw Error('sin red');}}),stored+'compartir.jpg');
assert.equal(await cardImage({...article,image:'https://camsports.github.io/assets/notas/no-existe/nota.jpg'}),seo.defaults.image);
assert.throws(()=>previewHTML({...article,is_public:false}));
assert.throws(()=>previewHTML({...article,id:'../../x'}));
const root=await fs.mkdtemp(path.join(os.tmpdir(),'cam-seo-test-'));
try {
  let requested;
  const pictures=new Set();
  const good=async(url,o={})=>{
    if(o.method==='HEAD')return {ok:true,status:pictures.has(String(url))?200:400};
    if(o.method==='POST')return {ok:true,json:async()=>Object.fromEntries(JSON.parse(o.body).p_huellas.map(h=>[h,h===huella(article.title)?'Comeback':'A great game']))};
    requested=String(url);return {ok:true,json:async()=>[article]};
  };
  await build({root,fetcher:good});
  assert.match(requested,/is_public=eq.true/);
  assert.match(requested,/select=id%2Ctitle/);
  const file=path.join(root,'compartir/noticias',id,'index.html');
  assert.equal(await fs.readFile(file,'utf8'),html);
  const catalog=async()=>JSON.parse(await fs.readFile(path.join(root,'assets/cam-article-previews.json'),'utf8'));
  const enFile=path.join(root,'compartir/noticias',id,'en/index.html');
  assert((await fs.readFile(enFile,'utf8')).includes('og:title" content="Comeback"'));
  const first=(await catalog()).reservas;
  assert(first.length===RESERVAS&&new Set(first).size===RESERVAS);
  for(const r of first)for(const f of ['index.html','en/index.html'])assert((await fs.readFile(path.join(root,'compartir/noticias',r,f),'utf8')).includes(r+'/compartir.jpg'));
  await build({root,fetcher:good});
  assert.deepEqual((await catalog()).reservas,first,'Sin notas nuevas no cambia nada: ni archivos ni publicación');
  // Una reserva que ya es nota y otra con foto de una nota que se quitó: se reponen, y la nota estrena su tarjeta entera.
  const born={...article,id:first[0],title:'La nota nueva',image:seo.reservedImage(first[0])};pictures.add(born.image);pictures.add(seo.reservedImage(first[1]));
  await build({root,fetcher:async(u,o)=>o?.method?good(u,o):{ok:true,json:async()=>[article,born]}});
  const next=await catalog();
  assert(next.ids.includes(first[0])&&!next.reservas.includes(first[0])&&!next.reservas.includes(first[1])&&next.reservas.length===RESERVAS&&first.slice(2).every(r=>next.reservas.includes(r)));
  assert((await fs.readFile(path.join(root,'compartir/noticias',first[0],'index.html'),'utf8')).includes('og:title" content="La nota nueva"'));
  await assert.rejects(fs.stat(path.join(root,'compartir/noticias',first[1])));
  // Si la base no da las traducciones, la tarjeta en inglés se queda como estaba.
  await build({root,fetcher:async(u,o)=>{if(o?.method==='POST')throw Error('sin red');return good(u,o);}});
  assert((await fs.readFile(enFile,'utf8')).includes('og:title" content="Comeback"'));
  const before=await fs.readFile(path.join(root,'assets/cam-article-previews.json'),'utf8');
  await assert.rejects(build({root,fetcher:async()=>({ok:false,status:503})}));
  await assert.rejects(build({root,fetcher:async()=>({ok:true,json:async()=>[{...article,is_public:false}]})}));
  assert.equal(await fs.readFile(file,'utf8'),html,'API failures must preserve existing previews');
  assert.equal(await fs.readFile(path.join(root,'assets/cam-article-previews.json'),'utf8'),before);
  await assert.rejects(fetchArticles(async()=>({ok:true,json:async()=>[article,article]})));
  await fs.mkdir(path.join(root,'compartir/noticias','manual'),{recursive:true});
  await fs.writeFile(path.join(root,'compartir/noticias','manual','index.html'),'preserve');
  await build({root,fetcher:async()=>({ok:true,json:async()=>[]})});
  await assert.rejects(fs.stat(file));
  assert.equal(await fs.readFile(path.join(root,'compartir/noticias','manual','index.html'),'utf8'),'preserve');
} finally {await fs.rm(root,{recursive:true,force:true});}
console.log('PASS: article metadata/reset, real share URLs, HTML escaping, public-only generation, safe API failures and stale preview cleanup.');
