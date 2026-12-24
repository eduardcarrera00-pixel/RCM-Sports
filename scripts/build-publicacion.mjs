/* CAM SPORTS · Aligera lo que se publica, sin tocar el código fuente (24 dic 2026).
 *
 *   node scripts/build-publicacion.mjs <carpeta con la web ya copiada>
 *
 * Lo ejecuta «Publish CAM Sports» sobre una copia; si algo falla, se publica la versión normal.
 *  1. JavaScript sin comentarios ni espacios, archivo por archivo: mismo orden y mismos nombres.
 *  2. Estilos sin reglas imposibles (scripts/css-podar.mjs).
 *  3. cam-red.js dentro del HTML, para pedir los datos sin esperar a otro archivo.
 *  4. Cada archivo del HTML lleva la huella de su contenido: nadie se queda con uno viejo.
 *  5. Copia de emergencia de los datos públicos, por si la base no contesta.
 *  6. Fuera de la web lo que solo sirve para desarrollar (pruebas, SQL, documentos). */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {nameOracle, pruneCss} from './css-podar.mjs';

const site = path.resolve(process.argv[2] || '');
if (!process.argv[2] || fs.existsSync(path.join(site, '.git'))) throw Error('Indica una copia de la web, nunca el repositorio.');
const at = (...p) => path.join(site, ...p), read = p => fs.readFileSync(at(p), 'utf8');
const esbuild = (() => {
  for (const base of [new URL('./publicacion/', import.meta.url), import.meta.url, 'file:///opt/npm-tools/'])
    try { return createRequire(base)('esbuild'); } catch {}
  throw Error('Falta esbuild (npm ci --prefix scripts/publicacion).');
})();
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 10);
const size = text => gzipSync(text, {level: 9}).length;
const total = {jsBefore: 0, jsAfter: 0, cssBefore: 0, cssAfter: 0};

// Sin «format», esbuild respeta los nombres globales: los usan otros archivos y los onclick del HTML.
function script(code, name) {
  const out = esbuild.transformSync(code, {minify: true, target: 'es2022', charset: 'utf8', legalComments: 'none', sourcefile: name}).code;
  new vm.Script(out, {filename: name});
  total.jsBefore += size(code); total.jsAfter += size(out);
  return out;
}

const pages = ['index.html', 'redaccion/index.html'].filter(p => fs.existsSync(at(p)));
const scripts = fs.readdirSync(at('assets')).filter(f => f.endsWith('.js'));
let html = read('index.html');
const withoutStyles = page => read(page).replace(/<style[\s\S]*?<\/style>/g, '');
// El nombre de una clase puede venir también de una nota ya publicada: la escribe la Redacción (en assets/*.js).
const exists = nameOracle([...pages.map(withoutStyles), ...scripts.map(f => read('assets/' + f))].join('\n'));

for (const file of scripts) fs.writeFileSync(at('assets', file), script(read('assets/' + file), file));

const styles = [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="(assets\/[^"?]+)/g)].map(m => m[1]);
let rules = 0;
const prune = css => {
  const result = pruneCss(css, exists);
  if (pruneCss(result.css, exists).removed) throw Error('La poda de estilos no es estable.');
  if ((result.css.match(/{/g) || []).length !== (result.css.match(/}/g) || []).length) throw Error('Llaves descuadradas.');
  total.cssBefore += size(css); total.cssAfter += size(result.css); rules += result.removed;
  return result.css;
};
for (const file of new Set(styles)) fs.writeFileSync(at(file), prune(read(file)));

html = html.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (all, open, css, close) => open + prune(css) + close);
html = html.replace(/<script src="(assets\/cam-red\.js)[^"]*"><\/script>/, (all, file) => '<script>' + read(file).trim() + '</script>');
if (html.includes('src="assets/cam-red.js')) throw Error('cam-red.js no quedó dentro del HTML.');
html = html.replace(/(<script(?![^>]*\b(?:src|type)=)[^>]*>)([\s\S]*?)(<\/script>)/g, (all, open, code, close) => {
  const out = script(code, 'index.html');
  if (/<\/script/i.test(out)) throw Error('Un script del HTML se cortaría.');
  return open + out.trim() + close;
});
html = html.replace(/(\b(?:src|href)=")(assets\/[^"?]+\.(?:js|css))\?v=[^"]*"/g, (all, head, file) =>
  fs.existsSync(at(file)) ? `${head}${file}?v=${hash(fs.readFileSync(at(file)))}"` : all);
fs.writeFileSync(at('index.html'), html);

// Datos públicos de ahora mismo; solo se usan si la base no contesta a quien entra por primera vez.
const red = read('assets/cam-red.js'), origin = red.match(/https:\/\/\w+\.supabase\.co/)[0], key = red.match(/sb_publishable_\w+/)[0];
let copies = 0;
for (const parte of process.env.CAM_SIN_RED ? [] : ['inicio', 'deportes']) try {
  const answer = await fetch(origin + '/rest/v1/rpc/cam_portada', {method: 'POST', signal: AbortSignal.timeout(15000),
    headers: {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'}, body: JSON.stringify({p_parte: parte})});
  const text = await answer.text();
  if (!answer.ok || !Object.keys(JSON.parse(text)?.datos || {}).length) throw Error('respuesta ' + answer.status);
  fs.mkdirSync(at('assets/respaldo'), {recursive: true});
  fs.writeFileSync(at('assets/respaldo', parte + '.json'), text); copies++;
} catch (error) { console.warn('Sin copia de emergencia de ' + parte + ': ' + error.message); }

for (const extra of ['tests', 'docs', 'sql', 'supabase', 'scripts', 'Comentarios', 'AGENTS.md', 'README.md', 'package.json', 'package-lock.json', 'tailwind.config.cjs'])
  fs.rmSync(at(extra), {recursive: true, force: true});

const kb = n => Math.round(n / 1024) + ' KB';
console.log(`JavaScript ${kb(total.jsBefore)} → ${kb(total.jsAfter)} · Estilos ${kb(total.cssBefore)} → ${kb(total.cssAfter)} (${rules} reglas imposibles) · HTML ${kb(size(html))} · copias de emergencia: ${copies}`);
