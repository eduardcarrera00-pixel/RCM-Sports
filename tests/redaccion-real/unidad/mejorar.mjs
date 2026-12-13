globalThis.Deno = { env: { get: () => "" }, serve: () => {} };
const m = await import(process.env.CAM_FN);
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
let n = 0;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.includes('cam_redaccion_secret')) return reply(200, JSON.parse(init.body).p_name === 'cam_cloudflare_ai' ? 'a'.repeat(32) + ':tok' : null);
  n++;
  if (n === 1) return reply(500, { success: false, errors: [{ message: 'upstream' }] });
  return reply(200, { success: true, result: { choices: [{ message: { content: 'Texto pulido.' } }] } });
};
console.error = () => {};
const r = await m.mejorar({ para: 'nota', texto: 'texto feo' });
console.log(r.ok && r.texto === 'Texto pulido.' && n === 2 ? 'ok mejorar con respaldo de modelo' : 'FALLA ' + JSON.stringify(r));
