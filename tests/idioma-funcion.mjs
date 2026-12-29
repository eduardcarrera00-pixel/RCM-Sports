// cam-traducir y su migración, sin red ni modelo: node tests/idioma-funcion.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const root = new URL('../', import.meta.url), read = p => fs.readFileSync(new URL(p, root), 'utf8');
const need = name => { for (const base of [import.meta.url, new URL('scripts/publicacion/', root), 'file:///home/claude/trabajo/', 'file:///opt/npm-tools/']) try { return createRequire(base)(name); } catch {} throw Error('Falta ' + name); };
const {code} = need('esbuild').transformSync(read('supabase/functions/cam-traducir/index.ts'), {loader: 'ts', format: 'esm'});
globalThis.Deno = {env: {get: () => ''}};
const f = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

// La huella es la misma en la web y en la función.
const web = read('assets/cam-idioma.js').match(/function print\(s\) \{[\s\S]*?\n  \}/)[0];
const print = new Function(web + '; return print;')();
for (const s of ['Buffalo ganará la AFC', 'Año «ñ» 🏈 ¿sí?', '']) assert.equal(f.huella(s), print(s));

// Cifras: ni una de más ni una de menos.
assert.equal(f.sane('Ganó 34-28 el 9 de diciembre', 'They won 34-28 on December 9'), '');
assert.match(f.sane('Ganó 34-28', 'They won 34-29'), /\+29.*-28/);
assert.match(f.sane('Lleva doce', 'He has 12'), /\+12/);
assert.equal(f.sane('', ' '), 'vacío');
assert.deepEqual(f.readList('```json\n{"1": "a", "2": "b"}\n```', 2), ['a', 'b']);
assert.deepEqual(f.readList('{"1": "a", "2": "se cor', 2), ['a', undefined], 'una respuesta cortada vale hasta donde llegó');
assert.equal(f.readList('No puedo', 2), null);

// Una nota: el modelo no ve etiquetas y vuelven en su sitio. Un texto malo se intenta con el otro modelo y queda apuntado.
const calls = [];
let quota = false, tries = 0;
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body), list = Object.values(JSON.parse(body.messages[1].content));
  calls.push({model: /mistral/.test(url) ? 0 : 1, list, system: body.messages[0].content});
  if (quota) return new Response(JSON.stringify({success: false, errors: [{message: 'you have used up your daily free allocation of 10,000 neurons'}]}), {status: 429});
  const out = Object.fromEntries(list.map((s, i) => [i + 1, /MALO/.test(s) || /TERCO/.test(s) && ++tries < 3 ? s.replace('39', '') + ' 999' : 'EN ' + s.trim()]).filter(x => !/PERDIDO/.test(x[1]) || list.length === 1));
  return new Response(JSON.stringify({result: {response: JSON.stringify(out), usage: {prompt_tokens: 100, completion_tokens: 100}}}));
};
const item = (texto, queda = 4500) => ({texto, origen: 'nota', intentos: 0, queda});
const note = '<h3>1. Rams</h3><p>Van <strong>bien</strong> y ganan 24-10.</p>';
let r = await f.work({account: 'a', token: 't'}, [item(note), item('Hola a todos'), item('Esto sale MALO'), item('Ya hecho a mano')], {[print('Ya hecho a mano')]: 'Done by hand'}, Date.now() + 90000);
const by = Object.fromEntries(r.done.map(d => [d.texto, d]));
assert.equal(by[note].en, '<h3>EN 1. Rams</h3><p>EN Van <strong>EN bien</strong> EN y ganan 24-10.</p>');
assert.equal(by['Hola a todos'].en, 'EN Hola a todos');
assert.equal(by['Ya hecho a mano'].en, 'Done by hand'); assert.equal(by['Ya hecho a mano'].coste, 0);
assert.equal(by['Esto sale MALO'].en, null); assert.match(by['Esto sale MALO'].aviso, /999/);
// Mistral, luego gpt-oss solo con lo que falló y, si sigue mal, una vez más por separado.
assert.deepEqual(calls.map(c => c.model), [0, 1, 0]); assert.deepEqual(calls[1].list, ['Esto sale MALO']);
assert.ok(!JSON.stringify(calls).includes('<p>'));
// Un párrafo terco no tira la nota: se repite solo ese, y se le recuerdan sus cifras.
calls.length = 0;
r = await f.work({account: 'a', token: 't'}, [item('<p>Uno va bien.</p><p>Este TERCO dice 39.</p><p>Y este PERDIDO llega tarde.</p>')], {}, Date.now() + 90000);
assert.equal(r.done[0].en, '<p>EN Uno va bien.</p><p>EN Este TERCO dice 39.</p><p>EN Y este PERDIDO llega tarde.</p>'); assert.equal(r.done[0].aviso, '');
assert.deepEqual(calls.map(c => c.list.length), [3, 2, 1, 1]); assert.match(calls[1].system, /digits: 39\./); assert.ok(!/digits: 39/.test(calls[0].system));
// Los códigos de una nota no son cifras, y vuelven a serlo al guardarla.
calls.length = 0;
r = await f.work({account: 'a', token: 't'}, [item('<p>Ja&#39;Marr &amp; Joe van 10 de 12</p>&nbsp;')], {}, Date.now() + 90000);
assert.equal(calls[0].list[0], "Ja'Marr & Joe van 10 de 12"); assert.equal(r.done[0].en, "<p>EN Ja'Marr &amp; Joe van 10 de 12</p>&nbsp;");
// Sin cupo: para, y lo que no salió no cuenta como intento.
quota = true;
r = await f.work({account: 'a', token: 't'}, [item('Uno más'), item('Otro')], {}, Date.now() + 90000);
assert.equal(r.done.length, 0); assert.match(r.stopped, /cupo/);
r = await f.work({account: 'a', token: 't'}, [item('Uno más', 0)], {}, Date.now() + 90000);
assert.match(r.stopped, /tope/);

// La base: qué se manda a traducir, qué no, y qué puede leer un visitante.
const {PGlite} = need('@electric-sql/pglite');
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role; create schema net;
  create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int) returns bigint language sql as 'select 7::bigint';
  create table articles (title text, summary text, body text, is_public boolean, created_at timestamptz default now(), id uuid default gen_random_uuid(), legacy_id text);
  create table ae_free_takes (title text, body text, hidden boolean default false, created_at timestamptz default now());
  create table ae_community_picks (title text, explanation text, moderation_status text, hidden boolean default false, created_at timestamptz default now());
  create table ae_editorial_weekly_picks (title text, analysis text, is_published boolean, created_at timestamptz default now());
  create table ae_take_replies (body text, hidden boolean default false, created_at timestamptz default now());
  create table ae_pick_comments (body text, hidden boolean default false, created_at timestamptz default now());
  create table comments (body text, created_at timestamptz default now(), article_id text);
  insert into articles (title, summary, body, is_public, legacy_id) values ('Titular', 'Entrada', '<p>Cuerpo</p>', true, 'a'), ('Borrador', 'x', 'secreto', false, 'b');
  insert into ae_free_takes (title, body, hidden) values ('Take visible', 'Porque sí', false), ('Take oculto', 'nada', true);
  insert into ae_community_picks (title, explanation, moderation_status) values ('Pick bueno', null, 'approved'), ('Pick malo', 'no', 'rejected');
  insert into comments (body, article_id) values ('Titular', 'a'), ('👏👏', 'a'), ('Comentario en un borrador', 'b');`);
const sql = read('supabase/migrations/20261229200000_cam_idioma.sql');
await db.exec(sql); await db.exec(sql);   // repetible
const q = async (text, params) => (await db.query(text, params)).rows;
const texts = async () => (await q('select texto from public.cam_idioma_pendientes(50)')).map(x => x.texto);
assert.deepEqual((await texts()).sort(), ['<p>Cuerpo</p>', 'Entrada', 'Pick bueno', 'Porque sí', 'Take visible', 'Titular'].sort());
assert.equal((await q('select cam_idioma.avisar() a'))[0].a, 7);
await q('select public.cam_idioma_guardar($1)', [JSON.stringify([{texto: 'Titular', huella: 'h1', en: 'Headline', origen: 'nota', coste: 10}, {texto: 'Entrada', huella: 'h2', en: null, origen: 'nota', coste: 1, aviso: 'cifras'}])]);
assert.ok(!(await texts()).includes('Titular')); assert.ok((await texts()).includes('Entrada'));
for (let i = 0; i < 2; i++) await q('select public.cam_idioma_guardar($1)', [JSON.stringify([{texto: 'Entrada', huella: 'h2', en: null, coste: 1}])]);
assert.ok(!(await texts()).includes('Entrada'), 'al tercer intento no se insiste');
await db.exec('set role anon');
assert.deepEqual((await q(`select public.cam_textos_en(array['h1','h2','nada']) j`))[0].j, {h1: 'Headline'});
for (const forbidden of ['select * from cam_idioma.textos', 'select * from public.cam_idioma_pendientes(1)', `select public.cam_idioma_guardar('[]')`, 'select cam_idioma.avisar()'])
  await assert.rejects(db.query(forbidden), /permission denied/);
await db.exec('reset role');
await q('update cam_idioma.ajustes set tope_diario = 5');
assert.deepEqual(await texts(), [], 'gastado el tope del día, no se pide más');
assert.equal((await q('select cam_idioma.avisar() a'))[0].a, null);
console.log('PASA: traducción automática y su base.');
