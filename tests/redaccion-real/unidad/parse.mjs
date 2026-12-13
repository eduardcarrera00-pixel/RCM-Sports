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
assert(pk && pk.instagram.endsWith('#CAMSports') && (pk.instagram.match(/#/g) || []).length <= 6, 'hashtags recortados: ' + pk.instagram);
// 3. Cuerpo como lista de textos (Llama 4 Scout) y «X directo» colado.
o = m.tidyPackage({ kind: 'opinion', title: 'T', body: ['Primero.', 'Segundo.'], x: 'Los Chiefs en crisis. X directo', falta: 'Adrian Mendoza', tiktok: 'a #uno #dos #tres #cuatro #cinco #seis #siete' }, false);
assert(o.body.length === 2 && o.body[1].texto === 'Segundo.' && o.x === 'Los Chiefs en crisis.' && o.falta === null, 'cuerpo en textos, X limpio, falta sin pregunta');
assert((o.tiktok.match(/#/g) || []).length === 5 && o.tiktok.includes('#CAMSports'), 'tiktok 5 hashtags: ' + o.tiktok);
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
