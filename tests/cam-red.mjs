// assets/cam-red.js: una sola petición para lo repetido, portada de un viaje, copia de emergencia
// y nunca una escritura repetida. Sin dependencias: node tests/cam-red.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../assets/cam-red.js', import.meta.url), 'utf8');
const ORIGIN = 'https://zahuhmvmqvxaunqebqaa.supabase.co', KEY = code.match(/sb_publishable_\w+/)[0];
const TEXTS = 'GET cam_site_texts?select=key,content', TEXTS_URL = ORIGIN + '/rest/v1/cam_site_texts?select=key%2Ccontent';
const anon = {method: 'GET', headers: {authorization: 'Bearer ' + KEY}}, user = {method: 'GET', headers: {authorization: 'Bearer persona'}};
const rpc = (name, body = {}, headers = anon.headers) => [ORIGIN + '/rest/v1/rpc/' + name, {method: 'POST', headers, body: JSON.stringify(body)}];

function world({session = false, portada = null, server, respaldo = null} = {}) {
  const calls = [], stores = new Map();
  const reply = (data, status = 200) => new Response(JSON.stringify(data), {status});
  const window = {fetch: async (url, init = {}) => {
    url = String(url); calls.push([init.method || 'GET', url.replace(ORIGIN, '').replace(/^https:\/\/web/, ''), init.body]);
    if (url.includes('/respaldo/')) return respaldo ? reply(respaldo) : reply(null, 404);
    if (url.endsWith('/rpc/cam_portada')) return portada ? portada(JSON.parse(init.body).p_parte, reply) : reply(null);
    return server ? server(url, init, reply, calls) : reply([calls.length]);
  }};
  const context = vm.createContext({window, console, URL, Headers, Response, AbortController, DOMException, Intl, Map, Set, JSON, Date, Math, Promise, Object, Boolean, String, Number,
    clearTimeout, setTimeout: (fn, ms) => setTimeout(fn, ms > 400 && ms < 2100 ? 1 : ms), // la espera del reintento, sin esperar
    navigator: {onLine: true}, location: {href: 'https://web/'}, document: {currentScript: {src: 'https://web/assets/cam-red.js'}},
    localStorage: {getItem: () => session ? '{}' : null},
    caches: {open: async () => ({put: async (k, v) => void stores.set(k, v), match: async k => stores.get(k)?.clone()})}});
  vm.runInContext(code, context);
  return {red: window.camRed, calls, context, data: () => calls.filter(c => !c[1].includes('respaldo') && !c[1].endsWith('cam_portada'))};
}
const json = async p => (await p).json();
const portada = datos => (parte, reply) => reply({hoy: 'x', revisiones: {takes: '7'}, datos: parte === 'inicio' ? datos : {}});

// 1. Lo mismo a la vez = una petición; cada uno recibe su propia respuesta.
{
  const w = world({session: true});
  const all = await Promise.all([1, 2, 3].map(() => json(w.red.fetch(TEXTS_URL, user))));
  assert.equal(w.data().length, 1); assert.deepEqual(all[0], all[2]);
  await json(w.red.fetch(TEXTS_URL, anon)); // otra identidad: nunca comparte respuesta
  assert.equal(w.data().length, 2);
  assert.ok(!w.calls.some(c => c[1].endsWith('cam_portada')), 'con cuenta no se pide la portada');
}
// 2. Portada: lo que trae no se vuelve a pedir; lo que no trae sale directo.
{
  const w = world({portada: portada({[TEXTS]: '[{"key":"a"}]', '#respuestas': '{"t1":4,"t2":0}'})});
  assert.deepEqual(await json(w.red.fetch(TEXTS_URL, anon)), [{key: 'a'}]);
  assert.deepEqual(await json(w.red.fetch(...rpc('ae_public_take_reply_counts', {p_take_ids: ['t2', 't1']}))), [{take_id: 't2', reply_count: 0}, {take_id: 't1', reply_count: 4}]);
  assert.equal(w.data().length, 0);
  assert.equal((await w.red.revisions()).takes, '7');
  await json(w.red.fetch(...rpc('ae_public_take_reply_counts', {p_take_ids: ['nuevo']})));
  await json(w.red.fetch(TEXTS_URL, user)); // con cuenta, siempre en directo
  await w.red.fetch(TEXTS_URL, {...anon, headers: {...anon.headers, accept: 'application/vnd.pgrst.object+json'}});
  assert.equal(w.data().length, 3);
}
// 3. Escribir: sale una sola vez, tal cual, y lo leído antes ya no vale (tampoco lo que estaba en camino).
{
  let n = 0, release;
  const w = world({session: true, server: (url, init, reply) => init.method === 'POST' ? reply({ok: 1})
    : ++n === 1 ? new Promise(done => { release = () => done(reply(['viejo'])); }) : reply(['nuevo'])});
  const early = json(w.red.fetch(TEXTS_URL, user));
  await w.red.fetch(...rpc('ae_vote_free_take', {p: 1}, user.headers));
  release(); assert.deepEqual(await early, ['viejo']);
  assert.deepEqual(await json(w.red.fetch(TEXTS_URL, user)), ['nuevo']);
  assert.equal(w.calls.filter(c => c[1].endsWith('ae_vote_free_take')).length, 1);
}
{
  const w = world({session: true, server: (url, init, reply) => reply({message: 'saturado'}, 503)});
  const vote = await w.red.fetch(...rpc('ae_vote_free_take', {}, user.headers));
  assert.equal(vote.status, 503); assert.equal(w.data().length, 1, 'un voto fallido no se repite solo');
  const read = await w.red.fetch(TEXTS_URL, user);
  assert.equal(read.status, 503); assert.equal(w.data().length, 3, 'una lectura se reintenta una vez');
}
// 4. Servidor saturado: copia de emergencia y descanso, sin insistir. Con cuenta no se enseña la copia.
{
  const down = (parte, reply) => reply({}, 503);
  const w = world({portada: down, server: (url, init, reply) => reply({}, 503), respaldo: {datos: {[TEXTS]: '["copia"]'}, revisiones: {takes: '1'}}});
  await new Promise(done => setTimeout(done, 5));
  const answer = await w.red.fetch(TEXTS_URL, anon);
  assert.equal(answer.headers.get('x-cam-red'), 'copia'); assert.deepEqual(await answer.json(), ['copia']);
  assert.equal(w.data().length, 0); assert.equal((await w.red.revisions()).takes, '1');
  assert.equal((await w.red.fetch(TEXTS_URL, user)).status, 503);
}
// 5. Se corta tras haber ido bien: queda lo último bueno de esta visita.
{
  let ok = true; const w = world({session: true, server: (url, init, reply) => ok ? reply(['bien']) : reply({}, 500)});
  await json(w.red.fetch(TEXTS_URL, user)); ok = false;
  const later = Date.now() + 60000; vm.runInContext('Date.now = () => ' + later, w.context);
  assert.deepEqual(await json(w.red.fetch(TEXTS_URL, user)), ['bien']);
}
// 6. Un módulo que se cansa no corta a los demás. Avisos y visitas pasan siempre, sin compartir.
{
  let release; const w = world({session: true, server: (url, init, reply) => url.includes('texts') ? new Promise(done => { release = () => done(reply([1])); }) : reply([])});
  const stop = new AbortController();
  const tired = w.red.fetch(TEXTS_URL, {...user, signal: stop.signal}), patient = json(w.red.fetch(TEXTS_URL, user));
  stop.abort(); await assert.rejects(tired); release(); assert.deepEqual(await patient, [1]);
  await Promise.all([1, 2].map(() => w.red.fetch(ORIGIN + '/rest/v1/ae_notifications?select=id', user)));
  await Promise.all([1, 2].map(() => w.red.fetch(...rpc('cam_track_site_visit'))));
  assert.equal(w.data().length, 5);
}
// 7. Tras un aviso de cambio se lee en directo, no de la portada.
{
  const w = world({portada: portada({[TEXTS]: '["portada"]'}), server: (url, init, reply) => reply(['directo'])});
  assert.deepEqual(await json(w.red.fetch(TEXTS_URL, anon)), ['portada']);
  w.red.invalidate('live');
  assert.deepEqual(await json(w.red.fetch(TEXTS_URL, anon)), ['directo']);
}
// 8. «¿Quién soy?» se pregunta una vez; al cerrar sesión se olvida.
{
  const w = world({session: true}), me = ORIGIN + '/auth/v1/user';
  await Promise.all([1, 2, 3].map(() => w.red.fetch(me, user))); assert.equal(w.data().length, 1);
  await w.red.fetch(ORIGIN + '/auth/v1/logout', {method: 'POST', headers: user.headers});
  await w.red.fetch(me, user); assert.equal(w.data().length, 3);
}
console.log('cam-red: bien');
process.exit(0);
