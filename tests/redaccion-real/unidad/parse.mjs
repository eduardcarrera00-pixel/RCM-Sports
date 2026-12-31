globalThis.Deno = { env: { get: () => "" }, serve: () => {} };
const m = await import(process.env.CAM_FN);
const assert = (c, msg) => { if (!c) { console.error('FALLA', msg); process.exitCode = 1; } else console.log('ok', msg); };
// 1. JSON con saltos de línea crudos dentro de los textos y coma de más.
let o = m.looseJson('Aquí está:\n```json\n{"title":"Hola","body":[{"tipo":"parrafo","texto":"uno\ndos"}],"instagram":"gancho\n\n#A #B",}\n```');
assert(o && o.body[0].texto === 'uno\ndos' && o.instagram.includes('#A'), 'saltos crudos y coma final');
// 2. JSON cortado a media cadena (como Llama 3.3 con los hashtags).
o = m.looseJson('{"x":"Nota","body":[{"tipo":"parrafo","texto":"Los Chiefs ya no"}],"kind":"opinion","title":"Los Chiefs","instagram":"#NFL #Chiefs #DeportesEnCan');
assert(o && o.title === 'Los Chiefs' && o.body.length === 1, 'cortado al final');
const pk = m.tidyPackage(o, false);
assert(pk && /#NFL #Chiefs/.test(pk.instagram) && !/#CAMSports/i.test(m.tidyTags('a #CAMSports #NFL', 5)) && (pk.instagram.match(/#/g) || []).length <= 5, 'hashtags recortados: ' + pk.instagram);
// 3. Cuerpo como lista de textos (Llama 4 Scout) y «X directo» colado.
o = m.tidyPackage({ kind: 'opinion', title: 'T', body: ['Primero.', 'Segundo.'], x: 'Los Chiefs en crisis. X directo', falta: 'Adrian Mendoza', tiktok: 'a #uno #dos #tres #cuatro #cinco #seis #siete' }, false);
assert(o.body.length === 2 && o.body[1].texto === 'Segundo.' && o.x === 'Los Chiefs en crisis.' && o.falta === null, 'cuerpo en textos, X limpio, falta sin pregunta');
assert((o.tiktok.match(/#/g) || []).length === 5 && o.tiktok.endsWith('#cinco'), 'tiktok 5 hashtags: ' + o.tiktok);
// 4. Ranking con ids numéricos.
o = m.tidyPackage({ kind: 'power_rankings', title: 'PR', teams: [{ id: 52747, frase: 'a', texto: 'b' }, { id: 'SF', frase: 'c' }] }, true);
assert(o.teams.length === 2 && o.teams[0].id === '52747' && o.teams[1].texto === 'c', 'ranking ids y texto');
// 5. Sin título → nada.
assert(m.tidyPackage({ body: ['x'] }, false) === null, 'sin título no vale');
// 6. Respuesta de gpt-oss en formato «Responses».
assert(m.cfReply({ output: [{ type: 'reasoning', content: [{ type: 'reasoning_text', text: 'pienso' }] }, { type: 'message', content: [{ type: 'output_text', text: '{"title":"A"}' }] }] }) === '{"title":"A"}', 'formato Responses');
// 7. Las respuestas reales del 13 dic (Mistral, gpt-oss, Scout).
o = m.tidyPackage(m.looseJson('{"kind":"opinion","title":"El ciclo","body":[{"tipo":"parrafo","texto":"Uno. \\n\\nDos.\\n\\nTres."},],"puntos":["a","b"],"falta":""}'), false);
assert(o && o.body.length === 3 && o.body[2].texto === 'Tres.' && o.falta === null, 'coma antes de ] y párrafos dentro de un bloque');
// 8. Ideas del carrusel (14 dic): 6 con un texto normal, menos con uno corto; la forma
// del JSON lleva tantas como se piden; limpias, sin repetidas y como mucho 6.
const largo = Array.from({ length: 130 }, (_, i) => 'palabra' + i).join(' ');
assert(m.ideasFor('mahomes está solo, la línea es el problema') === 2 && m.ideasFor(largo) === 6 && m.ideasFor(largo.split(' ').slice(0, 50).join(' ')) === 4, 'cuántas ideas según el largo');
const fp = m.freePrompt({ texto: largo, modo: 'nota', hoy: 'hoy' }, false, false);
assert(fp.includes('exactamente 6') && fp.includes('"puntos":["idea 1","idea 2","idea 3","idea 4","idea 5","idea 6"]'), 'el prompt gratis pide 6 ideas');
assert(m.freePrompt({ texto: 'mahomes está solo, la línea es el problema', modo: 'nota', hoy: 'hoy' }, false, false).includes('"puntos":["idea 1","idea 2"]'), 'texto corto: 2 ideas');
assert(!m.freePrompt({ texto: largo, modo: 'nota', hoy: 'hoy' }, true, false).includes('Ideas del carrusel'), 'en rankings no se piden ideas');
assert(m.systemPrompt({ texto: largo, modo: 'nota', hoy: 'hoy' }).includes('exactamente 6'), 'Claude también pide 6');
const ti = m.tidyIdeas(['1. Uno dos tres.', 'Uno dos tres.', '', { texto: 'Cuatro cinco.' }, 'a', 'b', 'c', 'd', 'e'], 6);
assert(ti.length === 6 && ti[0] === 'Uno dos tres.' && ti[1] === 'Cuatro cinco.', 'ideas limpias: ' + JSON.stringify(ti));
o = m.tidyPackage({ kind: 'opinion', title: 'T', body: ['x'], puntos: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }, false);
assert(o.puntos.length === 6, 'tidyPackage deja hasta 6 ideas');
