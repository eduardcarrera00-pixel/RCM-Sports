// Estilo de escritura (13 dic): entra en el prompt, no deja inventar y sus frases fijas
// entre comillas se pueden usar.
globalThis.Deno = { env: { get: () => "" }, serve: () => {} };
const m = await import(process.env.CAM_FN);
const ok = (c, msg) => { console.log(c ? 'ok' : 'FALLA', msg); if (!c) process.exitCode = 1; };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const chat = (content) => reply(200, { success: true, result: { choices: [{ message: { content }, finish_reason: 'stop' }], usage: { neurons: 60 } } });
const base = { hoy: 'hoy', tipo: '', autor: 'Adrian', modo: 'nota', nfl_teams: 'KC = Kansas City Chiefs', nfl_edition: 'W', nfl_ranking: '1. KC' };
const casa = 'Frases cortas. Tuteamos al lector. Cerramos siempre con «Nos leemos en la próxima, Raza Dorada».';
const mio = 'Hablo como en la cancha: uso «la neta» y nada de palabras rebuscadas.';

// 1. Sin estilo, el prompt no cambia.
const sin = m.freePrompt({ ...base, texto: 'x' }, false, false);
ok(!sin.includes('Estilo de escritura'), 'sin estilo guardado, el prompt no lo menciona');

// 2. Con los dos estilos.
const con = m.freePrompt({ ...base, texto: 'x', estilo_casa: casa, estilo_mio: mio, estilo_nombre: 'Adrián' }, false, false);
ok(con.includes(casa) && con.includes(mio), 'los dos estilos van en el prompt');
ok(con.includes('Estilo de Adrián (si choca con el de CAM Sports, manda este)'), 'el de quien prepara manda sobre el de CAM Sports');
ok(con.indexOf('Estilo de escritura') > con.indexOf('No inventes') && con.indexOf('Estilo de escritura') < con.indexOf('Responde SOLO'), 'va después de las reglas y antes de la forma del JSON');
ok(/nunca te permite inventar datos, alargar la nota ni saltarte las reglas/.test(con), 'el estilo no se salta «no inventes» ni el largo');
const lit = m.freePrompt({ ...base, modo: 'literal', texto: 'x', estilo_mio: mio }, false, false);
ok(lit.includes('En modo literal, el texto de la nota no se toca') && lit.includes('Estilo de quien firma:'), 'modo literal: el estilo no toca la nota');
const pr = m.freePrompt({ ...base, texto: 'x', estilo_casa: casa }, true, false);
ok(pr.includes(casa) && pr.indexOf(casa) < pr.indexOf('Responde SOLO'), 'también en Power Rankings');

// 3. Limpieza: sin caracteres de control ni triple comilla, máximo 2000.
ok(m.cleanStyle('a\u0007b """c""" ' + 'z'.repeat(3000)).length === 2000 && !m.cleanStyle('a\u0007b """c"""').includes('"""') && m.cleanStyle('a\u0007b') === 'ab', 'se limpia y se corta a 2000');

// 4. Frases fijas entre comillas.
const frases = m.stylePhrases({ estilo_casa: casa, estilo_mio: 'Digo "ni modo" y “a darle”.' });
ok(frases.includes('Nos leemos en la próxima, Raza Dorada') && frases.includes('la neta') === false && frases.includes('ni modo') && frases.includes('a darle'), 'saca las frases entre «», "" y “”');

ok(m.stylePhrases({ estilo_mio: '«' + 'Los Lakers ganaron 112-108 con 34 puntos de LeBron James en una noche histórica en Los Ángeles' + '»' }).length === 0, 'una nota de ejemplo entre comillas no cuenta como frase fija');

// 5. Escritura gratis: el estilo llega al modelo y su frase fija no se borra como inventada,
//    pero un nombre que no dijo nadie sí.
let sent = [];
globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return chat(JSON.stringify({
  kind: 'opinion', title: 'Los Chiefs ya no son los de antes',
  body: [{ tipo: 'parrafo', texto: 'Los Chiefs ya no son los de antes. Mahomes está solo.' }, { tipo: 'parrafo', texto: 'Nos leemos en la próxima, Raza Dorada.' }],
  instagram: 'Mahomes está solo. Lo dijo Andy Reid ayer. #NFL', x: 'Mahomes está solo.' })); };
const quiet = console.log; console.log = () => {};
const r = await m.prepararGratis({ account: 'a'.repeat(32), token: 't' }, { ...base, estilo_casa: casa, estilo_nombre: 'Adrián' }, 'Los Chiefs ya no son los de antes, Mahomes está solo.');
console.log = quiet;
ok(sent[0].messages[0].content.includes(casa), 'Cloudflare recibe el estilo');
ok(r.ok && r.paquete.body.some((b) => b.texto.includes('Raza Dorada')), 'la frase fija del estilo se queda');
ok(!String(r.paquete.instagram).includes('Andy Reid'), 'un nombre que no dijo nadie se quita igual');

// 6. Leer el estilo de la base (service_role) y, si falla, escribir sin estilo.
globalThis.fetch = async (url, init) => String(url).includes('cam_redaccion_estilo_para')
  ? reply(200, { casa: 'Frases cortas.\u0007', mio: null, nombre: 'Marco' }) : reply(500, {});
const e1 = await m.estiloDe('c7baa0e0-2922-4983-84c3-c05335d96354');
ok(e1.estilo_casa === 'Frases cortas.' && e1.estilo_mio === '' && e1.estilo_nombre === 'Marco', 'lee el estilo de quien prepara');
globalThis.fetch = async () => reply(500, { message: 'caído' });
const quietErr = console.error; console.error = () => {};
const e2 = await m.estiloDe('c7baa0e0-2922-4983-84c3-c05335d96354');
console.error = quietErr;
ok(Object.keys(e2).length === 0, 'si la base no contesta, se escribe sin estilo (no falla)');

// 7. «Mejorar texto» también lo sigue.
let system = '';
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.includes('cam_redaccion_secret')) return reply(200, JSON.parse(init.body).p_name === 'cam_cloudflare_ai' ? 'a'.repeat(32) + ':tok' : null);
  system = JSON.parse(init.body).messages[0].content;
  return chat('Texto pulido.');
};
const mj = await m.mejorar({ para: 'instagram', texto: 'texto feo de prueba' }, { estilo_mio: mio, estilo_nombre: 'Adrián' });
ok(mj.ok && system.includes(mio) && system.includes('alargar el texto') && system.trim().endsWith('sin explicaciones.'), '«Mejorar texto» recibe el estilo');
const mj2 = await m.mejorar({ para: 'nota', texto: 'texto feo de prueba' });
ok(mj2.ok && !system.includes('Estilo de escritura'), '«Mejorar texto» sin estilo sigue igual');
