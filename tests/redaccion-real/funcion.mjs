// Redacción · pruebas de la función cam-redaccion sin red (13 dic 2026).
// Toma supabase/functions/cam-redaccion/index.ts tal cual, lo carga en Node (sin su
// servidor) y prueba la lectura del JSON de los modelos, la cadena de modelos gratis
// (respaldo, cupo, token, red), «Mejorar texto» y los filtros de datos inventados,
// equipos por nombre, puestos que no se dijeron y textos por equipo, con salidas reales
// de Mistral del 13 dic, y el estilo de escritura (instrucciones de los admins).
// Uso: node --experimental-transform-types --no-warnings tests/redaccion-real/funcion.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const src = readFileSync(new URL('../../supabase/functions/cam-redaccion/index.ts', import.meta.url), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'cam-redaccion-'));
const file = join(dir, 'fn.ts');
writeFileSync(file, src.replace(/^Deno\.serve\(/m, 'const __serve = (') +
  '\nexport { looseJson, tidyPackage, tidyTags, cfReply, freePrompt, prepararGratis, mejorar, Problem, inventos, quitarInventos, fixTeams, teamList, norm, trimUnsaid, trimBody, maxWords, fixTeamTexts, namesIn, styleBlock, stylePhrases, cleanStyle, estiloDe, closingsOf, withClosing, applyClosings, ideasFor, ideasRule, tidyIdeas, systemPrompt, sportScene, iconSport, iconPrompt };\n');
let fallos = 0;
for (const name of ['parse', 'flow', 'mejorar', 'inventos', 'estilo', 'iconos']) {
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', new URL(`./unidad/${name}.mjs`, import.meta.url).pathname],
    { env: { ...process.env, CAM_FN: 'file://' + file }, encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const ok = (out.match(/^ok /gm) || []).length, bad = (out.match(/^FALLA/gm) || []).length;
  console.log(`${bad || r.status ? 'FALLA' : 'ok'} ${name}: ${ok} comprobaciones${bad ? `, ${bad} fallan` : ''}`);
  if (bad || r.status) { fallos++; console.log(out); }
}
process.exit(fallos ? 1 : 0);
