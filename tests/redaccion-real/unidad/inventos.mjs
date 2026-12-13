globalThis.Deno = { env: { get: () => "" }, serve: () => {} };
const m = await import(process.env.CAM_FN);
const ok = (c, msg) => { console.log(c ? 'ok' : 'FALLA', msg); if (!c) process.exitCode = 1; };
const fs = await import('node:fs');
const casos = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('../casos.json', import.meta.url), 'utf8')).casos.map(c => [c.id, c]));
const NFL = fs.readFileSync(new URL('../equipos-nfl.txt', import.meta.url), 'utf8').trim();
const CH = "50129 = AEK Athens; 52280 = Arsenal; 52683 = Aston Villa; 50124 = Atlético de Madrid; 50080 = Barcelona; 50037 = Bayern München; 59333 = Bodø/Glimt; 52758 = Borussia Dortmund; 50043 = Club Brugge; 79946 = Como; 52692 = Fenerbahçe; 52749 = Feyenoord; 50067 = Galatasaray; 50138 = Inter; 63405 = LASK; 2603790 = Leipzig; 52277 = Lens; 75797 = Lille; 7889 = Liverpool; 52919 = Manchester City; 52682 = Manchester United; 50136 = Napoli; 52747 = Paris Saint-Germain; 50064 = Porto; 50062 = PSV; 52265 = Real Betis; 50051 = Real Madrid; 50137 = Roma; 2609356 = Sabah; 52707 = Shakhtar Donetsk; 52498 = Slavia Praha; 52797 = Slovan Bratislava; 50149 = Sporting CP; 50107 = Stuttgart; 52319 = Viking; 70691 = Villarreal";
const allow = [...m.teamList(NFL), ...m.teamList(CH)].map(t => t.name);
// Salidas reales del 13 dic (batería), con lo inventado.
const corto2 = { title: 'Patrick Mahomes está solo: la línea ofensiva es el problema', body: [
  { tipo: 'parrafo', texto: 'Patrick Mahomes está pasando por una temporada complicada. Y no es por su talento o por el sistema ofensivo de Andy Reid, sino por la falta de protección que recibe de su línea ofensiva.' },
  { tipo: 'parrafo', texto: 'El quarterback de los Chiefs ha sido derribado 47 veces esta temporada, una cifra alarmante que refleja la debilidad de la línea ofensiva de Kansas City. Mahomes ha tenido que improvisar en muchas ocasiones.' },
  { tipo: 'parrafo', texto: 'La lesión de Eric Fisher, el tackle izquierdo titular, ha sido un golpe duro para la línea.' }], puntos: ['Mahomes, derribado 47 veces'] };
let bad = m.inventos(corto2, casos.corto.texto, allow, false);
ok(bad.includes('47') && bad.some(b => /Eric Fisher/.test(b)), 'corto: detecta «47» y «Eric Fisher» → ' + JSON.stringify(bad));
m.quitarInventos(corto2, bad, casos.corto.texto);
const all = JSON.stringify(corto2);
ok(!/47|Fisher/.test(all) && corto2.body.length >= 1, 'corto: se quitan esas frases y queda nota → ' + corto2.body.map(b => b.texto).join(' / '));
const liga = { title: 'Toluca vence 2-0 a Tigres en la ida de la final', body: [{ tipo: 'parrafo', texto: 'Toluca se llevó una gran ventaja en la ida de la final del torneo. Los Diablos Rojos vencieron 2-0 a Tigres en el Nemesio Diez gracias a los goles de Paulinho al minuto 23 y Alexis Vega al 71.' }], x: 'Toluca 2-0 Tigres', instagram: 'Toluca pega primero.\n\n#LigaMX #CAMSports' };
bad = m.inventos(liga, casos.noticia_ligamx.texto, allow, false);
ok(bad.some(b => /Diablos Rojos/.test(b)) && !bad.some(b => /Paulinho|Nemesio|Alexis|Tigres|Toluca|^2$|^0$|23|71/.test(b)), 'liga mx: solo «Diablos Rojos» → ' + JSON.stringify(bad));
// Salidas buenas: nada que quitar.
const chiefs = { title: 'Los Chiefs ya no son los mismos: Mahomes está solo', summary: 'Los Chiefs perdieron ante los Broncos y su futuro en playoffs se complica.', body: [
  { tipo: 'parrafo', texto: 'Los Kansas City Chiefs ya no son el equipo dominante de antaño. Patrick Mahomes está solo, la línea ofensiva no lo protege y Andy Reid no ha encontrado cómo arreglar el juego terrestre.' },
  { tipo: 'parrafo', texto: 'Para mí, el problema es la directiva, que no fichó receptores en la agencia libre. Si no cambian algo en el Draft, tardarán en volver a pelear el Super Bowl.' }],
  puntos: ['Mahomes está solo', 'La directiva no fichó receptores'], x: 'Los Chiefs ya no son los de antes. ¿Podrán volver al Super Bowl?', instagram: '🏈 Los Chiefs no son el equipo de antes. Entra a CAM Sports y opina.\n\n#Chiefs #NFL #CAMSports', tiktok: 'Mahomes está solo #NFL #CAMSports' };
bad = m.inventos(chiefs, casos.op_chiefs.texto, allow, false);
ok(bad.length === 0, 'chiefs bueno: nada inventado → ' + JSON.stringify(bad));
const america = { title: 'El América dice adiós a la liguilla', body: [{ tipo: 'parrafo', texto: 'El América quedó eliminado de la Liguilla ante Toluca en el Estadio Azteca: perdió 2-1 en la vuelta y 3-2 en el global. André Jardine metió a cinco defensas y el primer cambio llegó al minuto 70.' }, { tipo: 'parrafo', texto: 'Paulinho anotó los dos goles. Jardine ganó tres títulos, pero el ciclo parece terminado.' }] };
bad = m.inventos(america, casos.noticia_america.texto, allow, false);
ok(bad.length === 0, 'américa bueno (cifras dichas en letra): nada inventado → ' + JSON.stringify(bad));
const pr = { kind: 'power_rankings', title: 'Power Rankings NFL Semana 15', teams: [{ id: 'SF', frase: 'Los 49ers siguen arriba', texto: 'Los Niners ganaron otra vez y la defensa está imparable.' }, { id: 'PIT', frase: 'Los Steelers entran al Top 10', texto: 'Ganaron el clásico contra Baltimore.' }] };
bad = m.inventos(pr, casos.pr_nfl_dictado.texto, allow, true);
ok(bad.length === 0, 'ranking bueno: nada inventado → ' + JSON.stringify(bad));
// Champions: nombre bien, id mal → se corrige.
const champ = { teams: [{ id: '50043', nombre: 'Atlético de Madrid' }, { id: '52747', nombre: 'Paris Saint-Germain' }, { id: 'Barcelona' }, { id: '99999', nombre: 'Inter' }] };
m.fixTeams(champ, m.teamList(CH));
ok(champ.teams.map(t => t.id).join(',') === '50124,52747,50080,50138', 'champions: ids por nombre → ' + champ.teams.map(t => t.id).join(','));
const nfl = { teams: [{ id: 'kc' }, { id: 'XXX', nombre: 'Pittsburgh Steelers' }, { id: 'SF', nombre: '' }] };
m.fixTeams(nfl, m.teamList(NFL));
ok(nfl.teams.map(t => t.id).join(',') === 'KC,PIT,SF', 'nfl: ids → ' + nfl.teams.map(t => t.id).join(','));
// Ranking incompleto: dijo 6 y el modelo completó 4 → se quitan.
const L = m.teamList(NFL);
const inc = { teams: ['SF','CHI','DEN','BUF','DET','PHI','KC','JAX','CIN','MIN'].map(id => ({ id })) };
m.trimUnsaid(inc, L, casos.pr_incompleto.texto);
ok(inc.teams.map(t => t.id).join(',') === 'SF,CHI,DEN,BUF,DET,PHI', 'incompleto: se queda con los 6 que dijo → ' + inc.teams.map(t => t.id).join(','));
const ig = { teams: ['SF','CHI','DEN','BUF','DET','KC','JAX','CIN','MIN','PHI'].map(id => ({ id })) };
m.trimUnsaid(ig, L, casos.pr_igual.texto);
ok(ig.teams.length === 10, '«igual que la semana pasada»: no se toca');
for (const id of ['pr_nfl_dictado', 'pr_nfl_lista']) {
  const want = casos[id].espera.teams; const o = { teams: want.map(id => ({ id })) };
  m.trimUnsaid(o, L, casos[id].texto);
  ok(o.teams.length === 10, id + ': los 10 dichos se quedan');
}
const LC = m.teamList(CH); const ch = { teams: casos.pr_champions.espera.teams.map(id => ({ id })) };
m.trimUnsaid(ch, LC, casos.pr_champions.texto);
ok(ch.teams.length === 10, 'champions: los 10 dichos se quedan (PSG, Barça, Atlético…)');
const gb = { teams: [{ id: 'GB' }, { id: 'NYJ' }, { id: 'LV' }, { id: 'TB' }] };
m.trimUnsaid(gb, L, 'power rankings: uno Green Bay, dos los Jets, tres Las Vegas, cuatro Tampa');
ok(gb.teams.length === 4, 'ciudades o apodos (Green Bay, Jets, Las Vegas, Tampa) cuentan como dichos');
// Nota corta: como mucho unas 60 palabras; un cuerpo largo se recorta a los primeros párrafos.
ok(m.maxWords(casos.corto.texto) === 60 && m.maxWords(casos.largo.texto) > 500, 'límite de palabras: ' + m.maxWords(casos.corto.texto) + ' / ' + m.maxWords(casos.largo.texto));
const larga = { body: [1,2,3,4].map(i => ({ tipo: 'parrafo', texto: ('palabra ' .repeat(40)) + i })) };
m.trimBody(larga, casos.corto.texto);
ok(larga.body.length === 1, 'nota corta: queda 1 párrafo de 4');
const normal = { body: [1,2,3].map(i => ({ tipo: 'parrafo', texto: ('palabra ' .repeat(50)) + i })) };
m.trimBody(normal, casos.op_chiefs.texto);
ok(normal.body.length === 3, 'nota normal: no se recorta');
ok(m.freePrompt({ hoy: 'x', autor: 'y', modo: 'nota', texto: casos.corto.texto }, false, false).includes('como mucho 60 palabras'), 'el prompt dice el límite');
// «Caleb Williams» cuando dijo «Caleb»: vale. «Los Diablos Rojos»: no.
ok(m.inventos({ title: 't', teams: [{ id: 'CHI', frase: 'Caleb Williams ya juega como franquicia', texto: 'Caleb Williams ya juega como franquicia.' }] }, casos.pr_nfl_lista.texto, allow, true).length === 0, 'apellido añadido a un nombre dicho: vale');
ok(m.inventos({ title: 't', body: [{ texto: 'Los Diablos Rojos vencieron 2-0 a Tigres.' }] }, casos.noticia_ligamx.texto, allow, false).some(b => /Diablos Rojos/.test(b)), 'apodo no dicho al inicio de frase: se detecta');
// Equipo por equipo (salidas reales del 13 dic).
const champ2 = { teams: [
  { id: '52747', frase: 'El PSG sigue invicto en la Champions', texto: 'El equipo francés ha mostrado una solidez impresionante. Su delantero Lamine ha sido clave en las victorias.' },
  { id: '50080', frase: 'Lamine es imparable', texto: 'El Barcelona ha encontrado en Lamine a su hombre clave.' },
  { id: '50051', frase: 'El Real Madrid en el podio', texto: 'El Real Madrid ha demostrado una vez más su calidad.' },
  { id: '50124', frase: 'El Atlético cierra el top 10', texto: 'El Atlético de Madrid ha tenido un rendimiento irregular.' }] };
m.fixTeamTexts(champ2, LC, casos.pr_champions.texto);
ok(!/Lamine/.test(champ2.teams[0].texto) && /solidez/.test(champ2.teams[0].texto), 'PSG: se quita «Lamine» (era del Barça) → ' + champ2.teams[0].texto);
ok(/Lamine/.test(champ2.teams[1].texto), 'Barça: «Lamine» se queda');
ok(champ2.teams[2].texto === '' && champ2.teams[2].frase === '' && champ2.teams[3].texto === '', 'Real Madrid y Atlético (solo el nombre): sin texto inventado');
const inc2 = { teams: [{ id: 'SF', frase: 'Los 49ers lideran con autoridad', texto: 'Su defensa sigue siendo una de las mejores.' }, { id: 'PHI', frase: 'Los Eagles entran al top 6', texto: 'Ofensiva que ha encontrado su ritmo.' }] };
m.fixTeamTexts(inc2, L, casos.pr_incompleto.texto);
ok(inc2.teams[0].texto === '', 'incompleto: 49ers sin descripción inventada');
const dict = { teams: casos.pr_nfl_dictado.espera.teams.map((id) => ({ id, frase: 'x', texto: 'Texto del modelo.' })) };
m.fixTeamTexts(dict, L, casos.pr_nfl_dictado.texto);
ok(dict.teams.map(t => t.texto ? 'T' : '-').join('') === 'TTTT-T-T-T', 'dictado: con texto solo los que tienen algo dicho → ' + dict.teams.map(t => t.texto ? 'T' : '-').join(''));
const lista = { teams: casos.pr_nfl_lista.espera.teams.map((id) => ({ id, frase: 'x', texto: 'Texto.' })) };
m.fixTeamTexts(lista, L, casos.pr_nfl_lista.texto);
ok(lista.teams.every(t => t.texto), 'lista (todos con su frase): nadie se queda vacío → ' + lista.teams.map(t => t.texto ? 'T' : '-').join(''));
const pit = { teams: [{ id: 'CIN', frase: 'Bengals', texto: 'Noveno.' }, { id: 'PIT', frase: 'Steelers ganan el clásico', texto: 'Los Steelers ganaron el clásico contra Baltimore.' }] };
m.fixTeamTexts(pit, L, casos.pr_nfl_dictado.texto);
ok(/Baltimore/.test(pit.teams[1].texto), 'nombrar a otro equipo («contra Baltimore») vale');
const inc3 = { teams: ['SF','CHI','DEN','BUF','DET','PHI'].map(id => ({ id, frase: 'x', texto: 'Inventado.' })) };
m.fixTeamTexts(inc3, L, casos.pr_incompleto.texto);
ok(inc3.teams.every(t => !t.texto), 'incompleto (solo nombres, 6 equipos): todos sin texto inventado');
