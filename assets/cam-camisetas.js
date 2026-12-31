/* CAM SPORTS · Las camisetas de los equipos (31 dic 2026).
 *
 * Pedido de Eduard: que en las notas del partido se vea de golpe quién juega contra quién,
 * «pon las camisas de los equipos». Cada equipo lleva su camiseta de siempre, la de casa:
 * es la que se reconoce, aunque ese día jugara con otra. Plana, como las de las notas, y sin
 * escudos, marcas ni publicidad.
 *
 * · pair(partido, uniformes, deporte) → [local, visitante]. Si las dos se parecen, la que cambia es la
 *   del visitante: la que usó ese día según ESPN o, si no se sabe, otra de sus colores.
 * · number(camiseta) → el color de una nota escrita encima, como un dorsal.
 * · draw(c, cx, y, ancho, camiseta) la pinta; mide lo mismo que la camiseta de las notas.
 * · Un equipo que no está en la lista sale con los colores que da ESPN. Sin eso, en crema.
 *
 * La lista: nombre/otros nombres = dibujo, color, segundo color, cuello y puños, mangas.
 * Dibujos: lisa, rayas, aros, mitades, diagonal, banda (cruza el pecho), centro (franja
 * vertical), franja (cruzada), cruz y cuadros.
 *
 * NFL (31 dic, «tanto fútbol como NFL»): NFL_LIST, los 32 con su jersey de casa de 2026: color, las
 * dos franjas de la manga y el número. Si dos se parecen, el visitante va de blanco, como en la liga. */
(() => {
'use strict';
if (window.CamCamisetas) return;
const W = '#FFFFFF', INK = '#F3EBDD', NAVY = '#021B43', BLACK = '#1C1C1E';
const LIST = `
Barça/barcelona/fc barcelona = rayas #0B4EA2 #A50044 #F2C230 #0B4EA2
Real Madrid/real madrid cf = lisa #FFFFFF - #C9A24A
Atlético de Madrid/atletico madrid/atletico/atleti = rayas #CB3524 #FFFFFF #27348B
Athletic Club/athletic/athletic bilbao = rayas #EE2523 #FFFFFF #1C1C1E
Real Sociedad = rayas #0B5CB0 #FFFFFF #0B5CB0
Betis/real betis = rayas #0A9550 #FFFFFF #0A9550
Villarreal/villarreal cf = lisa #FFE14A - #0A5A9C
Sevilla/sevilla fc = lisa #FFFFFF - #D81E2A
Valencia/valencia cf = lisa #FFFFFF - #1C1C1E
Espanyol/rcd espanyol = rayas #1580C8 #FFFFFF #1580C8
Osasuna/ca osasuna = lisa #D0202A - #12305F
Celta/celta de vigo/celta vigo/rc celta = lisa #8AC3EE - #FFFFFF
Rayo Vallecano/rayo = franja #FFFFFF #E53027 #E53027
Getafe/getafe cf = lisa #1A5CB0 - #FFFFFF
Alavés/deportivo alaves = rayas #1A5FB4 #FFFFFF #1A5FB4
Elche/elche cf = banda #FFFFFF #0F8A44 #0F8A44
Levante/levante ud = rayas #0F4C9C #B4053F #F2C230
Málaga/malaga cf = rayas #3AA6E0 #FFFFFF #3AA6E0
Racing/racing santander/racing de santander = lisa #FFFFFF - #0E8A4A
Deportivo/deportivo la coruña/deportivo de la coruña/depor = rayas #2374C6 #FFFFFF #2374C6
Girona/girona fc = rayas #CD2534 #FFFFFF #CD2534
Mallorca/rcd mallorca = lisa #D7142A - #1C1C1E
Valladolid/real valladolid = rayas #6B3FA0 #FFFFFF #6B3FA0
Las Palmas/ud las palmas = lisa #FFE000 - #1457A8
Cádiz/cadiz cf = lisa #FFE000 - #1457A8
Leganés/cd leganes = rayas #1F5FB8 #FFFFFF #1F5FB8
Oviedo/real oviedo = lisa #1F58B0 - #FFFFFF
Zaragoza/real zaragoza = lisa #FFFFFF - #1F55A8
Sporting de Gijón/sporting gijon = rayas #D8202C #FFFFFF #1F4F9C
Almería/ud almeria = rayas #D8202C #FFFFFF #D8202C
Manchester United/man united/man utd = lisa #D3101E - #FFFFFF
Manchester City/man city = lisa #6CABDD - #FFFFFF
Liverpool/liverpool fc = lisa #C8102E - #FFFFFF
Arsenal/arsenal fc = lisa #E30A17 - #FFFFFF #FFFFFF
Chelsea/chelsea fc = lisa #1650B5 - #FFFFFF
Tottenham/tottenham hotspur/spurs = lisa #FFFFFF - #16255C
Newcastle/newcastle united = rayas #1C1C1E #FFFFFF #1C1C1E
Aston Villa = lisa #7D1740 - #95BFE5 #95BFE5
Brighton/brighton & hove albion = rayas #1560BD #FFFFFF #1560BD
Bournemouth/afc bournemouth = rayas #DA291C #1C1C1E #1C1C1E
Brentford = rayas #E30613 #FFFFFF #1C1C1E
Crystal Palace = rayas #1F55A8 #C4122E #FFFFFF
Everton = lisa #1846B0 - #FFFFFF
Fulham = lisa #FFFFFF - #1C1C1E
Leeds/leeds united = lisa #FFFFFF - #1D55A8
Nottingham Forest/nottm forest = lisa #D8101C - #FFFFFF
Sunderland/sunderland afc = rayas #EB172B #FFFFFF #1C1C1E
Coventry/coventry city = lisa #6CC5EC - #FFFFFF
Hull City/hull = rayas #F5A12D #1C1C1E #1C1C1E
Ipswich/ipswich town = lisa #2A55B0 - #FFFFFF #FFFFFF
West Ham/west ham united = lisa #7A263A - #6CB4E4 #6CB4E4
Wolves/wolverhampton/wolverhampton wanderers = lisa #FDB913 - #1C1C1E
Burnley = lisa #7A1F45 - #99D6EA #99D6EA
Leicester/leicester city = lisa #1F4FB0 - #FFFFFF
Southampton = rayas #D71920 #FFFFFF #1C1C1E
Middlesbrough = banda #DA1A21 #FFFFFF #FFFFFF
Sheffield United = rayas #EC2227 #FFFFFF #1C1C1E
Norwich/norwich city = lisa #FFF200 - #0A8A47
Wrexham = lisa #D2122E - #FFFFFF
Cruz Azul = lisa #1D4FB0 - #FFFFFF
América/club america = lisa #FBE122 - #14306B
Chivas/guadalajara/chivas guadalajara = rayas #CD1F2D #FFFFFF #14306B
Pumas/pumas unam/unam = lisa #15306E - #D9A93C
Tigres/tigres uanl/uanl = lisa #FBB800 - #1457A8
Monterrey/rayados = rayas #17397F #FFFFFF #17397F
Toluca = lisa #D0021B - #FFFFFF
Pachuca = rayas #1A4FA0 #FFFFFF #1A4FA0
Santos/santos laguna = aros #0B8F4C #FFFFFF #0B8F4C
León/club leon = lisa #108A46 - #FFFFFF
Atlas = rayas #C8102E #1C1C1E #1C1C1E
Atlante = rayas #1F4FA3 #A5173A #FFFFFF
Necaxa = rayas #D8202C #FFFFFF #D8202C
Puebla = franja #FFFFFF #1F55A8 #1F55A8
Querétaro = rayas #1F55B0 #1C1C1E #FFFFFF
Tijuana/xolos = lisa #C8102E - #1C1C1E #1C1C1E
Juárez/fc juarez/bravos = lisa #1FA34A - #D8202C
San Luis/atletico de san luis/atl. san luis = rayas #D0102E #FFFFFF #14306B
Mazatlán/mazatlan fc = lisa #6B2C91 - #FFFFFF
Inter/inter milan/internazionale = rayas #1257B0 #1C1C1E #1C1C1E
Milan/ac milan = rayas #DD1420 #1C1C1E #1C1C1E
Juventus = rayas #1C1C1E #FFFFFF #1C1C1E
Napoli/ssc napoli = lisa #23A3DC - #FFFFFF
Roma/as roma = lisa #96202F - #F0BC42
Lazio/ss lazio = lisa #87CDEF - #FFFFFF
Atalanta = rayas #1E66B4 #1C1C1E #1C1C1E
Como/como 1907 = lisa #1553B0 - #FFFFFF
Fiorentina = lisa #6A35A0 - #FFFFFF
Bolonia/bologna = rayas #B01E30 #1D3F78 #FFFFFF
Torino = lisa #8E2430 - #FFFFFF
Udinese = rayas #FFFFFF #1C1C1E #1C1C1E
Genoa = mitades #B5122B #14356E #FFFFFF
Cagliari = mitades #B5122B #14356E #FFFFFF
Parma = cruz #FFFFFF #1C1C1E #1C1C1E
Lecce = rayas #FFD91A #D8202C #1F4F9C
Sassuolo = rayas #14A45A #1C1C1E #1C1C1E
Monza = lisa #D8101C - #FFFFFF
Venezia = lisa #1C1C1E - #F0782A
Frosinone = lisa #FFDD1A - #1457A8
Bayern/bayern munich/bayern münchen = lisa #DC052D - #FFFFFF
Borussia Dortmund/dortmund = lisa #FDE100 - #1C1C1E
Leverkusen/bayer leverkusen = lisa #E32221 - #1C1C1E
Leipzig/rb leipzig = lisa #FFFFFF - #DD0741
Eintracht Frankfurt/frankfurt = rayas #E1000F #1C1C1E #FFFFFF
Stuttgart/vfb stuttgart = banda #FFFFFF #E32219 #E32219
Friburgo/freiburg/sc freiburg = lisa #D5101F - #1C1C1E
Werder Bremen/bremen = lisa #189A58 - #FFFFFF
Mönchengladbach/gladbach/borussia mönchengladbach = lisa #FFFFFF - #12A050
Mainz/mainz 05 = lisa #C8142A - #FFFFFF
Hoffenheim/tsg hoffenheim = lisa #1C63B7 - #FFFFFF
Union Berlin = lisa #E01A22 - #FFD91A
Schalke 04/schalke = lisa #1A55B5 - #FFFFFF
Hamburgo/hamburg sv/hamburg = lisa #FFFFFF - #1457A8
Colonia/köln/fc cologne/fc köln = lisa #FFFFFF - #E1000F
Augsburgo/augsburg/fc augsburg = lisa #FFFFFF - #BA3733
Paderborn/sc paderborn = lisa #1A5AB0 - #1C1C1E
Elversberg/sv elversberg = lisa #FFFFFF - #1C1C1E
PSG/paris saint-germain/paris saint germain = centro #15397A #DA291C #FFFFFF
Marsella/marseille/olympique de marseille = lisa #FFFFFF - #2FAEE0
Lyon/olympique lyonnais = lisa #FFFFFF - #1D4FA0
Mónaco/monaco/as monaco = diagonal #E51B22 #FFFFFF #E51B22
Lille/losc lille = lisa #E01E2B - #1B2F63
Lens/rc lens = rayas #E2101E #FFD600 #1C1C1E
Niza/nice/ogc nice = rayas #D8202C #1C1C1E #1C1C1E
Rennes/stade rennais = lisa #E13327 - #1C1C1E #1C1C1E
Estrasburgo/strasbourg/rc strasbourg = lisa #1E95D8 - #FFFFFF
Toulouse = lisa #6B3FA0 - #FFFFFF
Brest/stade brestois = lisa #E2202C - #FFFFFF
Paris FC = lisa #17336E - #7DC1EA
Angers = rayas #FFFFFF #1C1C1E #1C1C1E
Auxerre/aj auxerre = lisa #FFFFFF - #1A5FB0
Le Havre/le havre ac = lisa #8CC6EC - #15305F #15305F
Le Mans = rayas #D8202C #FFD91A #D8202C
Lorient/fc lorient = lisa #F58220 - #1C1C1E
Troyes/estac troyes = lisa #1A5FB4 - #FFFFFF
Porto/fc porto = rayas #1A5FB4 #FFFFFF #1A5FB4
Sporting de Lisboa/sporting cp/sporting = aros #0E8F50 #FFFFFF #0E8F50
Benfica/sl benfica = lisa #E2202C - #FFFFFF
PSV/psv eindhoven = rayas #E2101E #FFFFFF #E2101E
Feyenoord = mitades #E2101E #FFFFFF #1C1C1E
Ajax = centro #FFFFFF #D2122E #D2122E
Brujas/club brugge = rayas #1A5FB4 #1C1C1E #1C1C1E
Galatasaray = mitades #FDB912 #A90432 #A90432
Fenerbahçe = rayas #1B3A80 #FFE000 #FFE000
AEK Atenas/aek athens = lisa #FFDD1A - #1C1C1E
Olympiacos = rayas #E2101E #FFFFFF #E2101E
Celtic = aros #0E8F50 #FFFFFF #0E8F50
Rangers = lisa #1A4FB0 - #FFFFFF
Bodø Glimt/bodo/glimt/bodø/glimt = lisa #FFDD1A - #1C1C1E
Shakhtar Donetsk/shakhtar = rayas #F37021 #1C1C1E #1C1C1E
Slavia Praga/slavia prague = mitades #D8202C #FFFFFF #D8202C
Slovan Bratislava = lisa #57B6E6 - #FFFFFF
Viking/viking fk = lisa #17336E - #FFFFFF
LASK/lask linz = lisa #1C1C1E - #FFFFFF
Inter Miami = lisa #F7B5CD - #1C1C1E
México/mexico = lisa #0B7A4B - #D8202C
España/spain = lisa #C8102E - #FFC400
Argentina = rayas #75AADB #FFFFFF #1C1C1E
Brasil/brazil = lisa #FFDC02 - #0B9A48
Francia/france = lisa #1F3F8F - #E2202C
Inglaterra/england = lisa #FFFFFF - #1B2F63
Portugal = lisa #C8102E - #0B7A3F
Alemania/germany = lisa #FFFFFF - #1C1C1E
Países Bajos/holanda/netherlands = lisa #F5731E - #1C1C1E
Estados Unidos/united states/usa = lisa #FFFFFF - #1B3A80
Canadá/canada = lisa #D8202C - #FFFFFF
Colombia = lisa #FCD116 - #1457A8
Uruguay = lisa #5CB8E6 - #1C1C1E
Ecuador = lisa #FFDD00 - #1457A8
Marruecos/morocco = lisa #C1272D - #0B7A3F
Japón/japan = lisa #1A3FA0 - #FFFFFF
Croacia/croatia = cuadros #FFFFFF #E2202C #1F4F9C
Bélgica/belgium = lisa #D8202C - #1C1C1E`;

const NFL_LIST = `
ARI/Cardinals/Arizona Cardinals = #A3173F #FFFFFF #1C1C1E #FFFFFF
ATL/Falcons/Atlanta Falcons = #C41230 #1C1C1E #FFFFFF #FFFFFF
BAL/Ravens/Baltimore Ravens = #3A2A8C #C9A227 #1C1C1E #FFFFFF
BUF/Bills/Buffalo Bills = #1550B8 #FFFFFF #D8202C #FFFFFF
CAR/Panthers/Carolina Panthers = #1C1C1E #1C9AD6 #FFFFFF #FFFFFF
CHI/Bears/Chicago Bears = #1B3363 #E0551B #FFFFFF #FFFFFF
CIN/Bengals/Cincinnati Bengals = #1C1C1E #F4581C #F4581C #FFFFFF
CLE/Browns/Cleveland Browns = #4B2A17 #F4581C #FFFFFF #FFFFFF
DAL/Cowboys/Dallas Cowboys = #FFFFFF #1B3F8F #1B3F8F #1B3F8F
DEN/Broncos/Denver Broncos = #F4581C #12305F #FFFFFF #FFFFFF
DET/Lions/Detroit Lions = #0F7CC0 #C5CBD0 #FFFFFF #FFFFFF
GB/Packers/Green Bay Packers = #1E6844 #FFB612 #FFFFFF #FFFFFF
HOU/Texans/Houston Texans = #12305A #C8202F #FFFFFF #FFFFFF
IND/Colts/Indianapolis Colts = #1C4FB0 #FFFFFF #FFFFFF #FFFFFF
JAX/Jaguars/Jacksonville Jaguars = #0A7F8C #1C1C1E #D7A22A #FFFFFF
KC/Chiefs/Kansas City Chiefs = #E0142F #FFB81C #FFFFFF #FFFFFF
LAC/Chargers/Los Angeles Chargers = #2F9FE0 #FFC20E #FFFFFF #FFFFFF
LAR/Rams/Los Angeles Rams = #1D4FC0 #FFD100 #FFFFFF #FFD100
LV/Raiders/Las Vegas Raiders = #1C1C1E #B4BBC0 #B4BBC0 #DDE1E4
MIA/Dolphins/Miami Dolphins = #0A97A0 #F4661C #FFFFFF #FFFFFF
MIN/Vikings/Minnesota Vikings = #5A2C94 #FFC62F #FFFFFF #FFFFFF
NE/Patriots/New England Patriots = #14315F #D0142C #C5CBD0 #FFFFFF
NO/Saints/New Orleans Saints = #1C1C1E #D3BC8D #D3BC8D #D3BC8D
NYG/Giants/New York Giants = #1B3F9C #D0142C #FFFFFF #FFFFFF
NYJ/Jets/New York Jets = #156B4D #FFFFFF #FFFFFF #FFFFFF
PHI/Eagles/Philadelphia Eagles = #0B5E66 #1C1C1E #C5CBD0 #FFFFFF
PIT/Steelers/Pittsburgh Steelers = #1C1C1E #FFB612 #FFB612 #FFFFFF
SEA/Seahawks/Seattle Seahawks = #17325F #69BE28 #69BE28 #FFFFFF
SF/49ers/San Francisco 49ers = #B3101C #FFFFFF #FFFFFF #FFFFFF
TB/Buccaneers/Tampa Bay Buccaneers = #C8141E #F4822C #1C1C1E #FFFFFF
TEN/Titans/Tennessee Titans = #5AA5E0 #FFFFFF #D0142C #FFFFFF
WAS/Commanders/Washington Commanders = #6E1A26 #FFB612 #FFFFFF #FFB612`;

const flat = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim();
const KITS = new Map();
for (const row of LIST.trim().split('\n')) {
  const [names, look] = row.split(' = '), [dibujo, uno, dos, borde, manga] = look.split(' ');
  const kit = Object.freeze({dibujo, uno, dos: dos === '-' ? '' : dos, borde, manga: manga || ''});
  KITS.set(flat(names.replace(/\//g, ' ')), kit); // «Bodø/Glimt» entero
  for (const n of names.split('/')) if (!KITS.has(flat(n))) KITS.set(flat(n), kit);
}
const NFL = new Map(NFL_LIST.trim().split('\n').flatMap(row => {
  const [names, look] = row.split(' = '), [uno, borde, raya, num] = look.split(' ');
  const kit = Object.freeze({dibujo: 'nfl', uno, dos: '', borde, raya, num, manga: ''});
  return names.split('/').map(n => [flat(n), kit]);
}));
const known = (name, sport) => (sport === 'nfl' ? NFL : KITS).get(flat(name)) || null;

/* ---------- colores ---------- */
const hex = v => { const m = String(v || '').trim().match(/^#?([0-9a-f]{6})$/i); return m ? '#' + m[1].toUpperCase() : ''; };
const rgb = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16));
// Distancia a ojo entre dos colores: 0 iguales, más de 150 ya no se confunden.
function far(a, b) {
  const [r, g, u] = rgb(a), [R, G, U] = rgb(b), m = (r + R) / 2;
  return Math.sqrt((2 + m / 256) * (r - R) ** 2 + 4 * (g - G) ** 2 + (2 + (255 - m) / 256) * (u - U) ** 2);
}
const plain = (uno, borde) => ({dibujo: 'lisa', uno, dos: '', borde: borde && far(uno, borde) > 90 ? borde : far(uno, W) > 150 ? W : NAVY, manga: ''});
// Lo que se ve de lejos: el color y con qué va (la raya, la mitad o la manga).
const seen = k => [k.uno, k.dibujo === 'franja' || k.dibujo === 'banda' || k.dibujo === 'cruz' ? k.uno : k.dos || k.manga || k.uno];
function alike(a, b) {
  // En la NFL casi todas son de un color: solo cuentan los que de verdad se confunden (Chiefs y 49ers).
  const [p, q] = seen(a), [r, s] = seen(b), limit = a.dibujo === 'nfl' ? 93 : 150, near = (x, y) => far(x, y) < limit;
  return near(p, r) && near(q, s) || near(p, s) && near(q, r);
}
// info: lo que dice ESPN de ese partido, {type: 'home' | 'away' | 'third', color, alt}.
function kitOf(name, info) {
  const uno = hex(info?.color);
  return known(name) || (uno ? plain(uno, hex(info.alt)) : {dibujo: 'lisa', uno: INK, dos: '', borde: NAVY, manga: ''});
}
function pair(match, uniforms, sport) {
  if (sport === 'nfl') {
    const [home, away] = [match.home, match.away].map(n => known(n, 'nfl') || {dibujo: 'nfl', uno: INK, dos: '', borde: NAVY, raya: NAVY, num: NAVY, manga: ''});
    return [home, alike(home, away) ? {...away, uno: W, borde: away.uno, raya: away.borde === W ? away.uno : away.borde, num: away.uno} : away];
  }
  const home = kitOf(match.home, uniforms?.home), away = kitOf(match.away, uniforms?.away);
  if (!alike(home, away)) return [home, away];
  const used = uniforms?.away, uno = hex(used?.color), first = uno && used.type !== 'home' ? [plain(uno, hex(used.alt))] : [];
  const other = [...first, ...[away.borde, away.dos, W, BLACK].filter(Boolean).map(v => plain(v, away.uno))];
  return [home, other.find(k => !alike(home, k)) || away];
}

/* ---------- dibujo: una caja de 120, como la camiseta de las notas ---------- */
const TEE = new Path2D('M41 5L13 16L0 43L19 53L25 46V99H95V46L101 53L120 43L107 16L79 5C74 18 46 18 41 5Z');
const ARMS = new Path2D('M-4 0H32L25 46V60H-4ZM124 0H88L95 46V60H124Z');
const NECK = new Path2D('M41 5C46 18 74 18 79 5');
const CUFFS = new Path2D('M-1 42.5L20 53.5M121 42.5L100 53.5');
// El jersey de fútbol americano: hombreras anchas, cuello en pico y dos franjas en la manga.
const JERSEY = new Path2D('M43 6L16 13C7 17 1 27 0 41L21 48.5L25 45V99H95V45L99 48.5L120 41C119 27 113 17 104 13L77 6L60 20Z');
const VEE = new Path2D('M43 6L60 20L77 6');
const band = d => new Path2D(`M-2 ${41 - d}L25 ${50 - d}M122 ${41 - d}L95 ${50 - d}`), BANDS = [band(8), band(16)];
function drawJersey(c, kit) {
  c.lineWidth = 5; c.strokeStyle = INK; c.stroke(JERSEY); c.save(); c.clip(JERSEY);
  c.fillStyle = kit.uno; c.fillRect(-4, 0, 128, 104);
  c.lineWidth = 5.5; c.strokeStyle = kit.borde; c.stroke(BANDS[0]); c.strokeStyle = kit.raya; c.stroke(BANDS[1]);
  // El costado tapa donde la franja se mete en el cuerpo.
  c.fillStyle = kit.uno; c.fillRect(24.5, 20, 71, 84);
  c.lineWidth = 8; c.strokeStyle = kit.borde; c.stroke(VEE); c.restore();
}
const PAINT = {
  lisa() {},
  rayas(c) { for (const x of [11, 39, 67, 95]) c.fillRect(x, 0, 14, 104); },
  aros(c) { for (let y = 20; y < 104; y += 28) c.fillRect(-4, y, 128, 14); },
  mitades(c) { c.fillRect(60, 0, 64, 104); },
  diagonal(c) { c.beginPath(); c.moveTo(124, 0); c.lineTo(124, 104); c.lineTo(10, 104); c.lineTo(100, 0); c.fill(); },
  banda(c) { c.fillRect(25, 46, 70, 17); },
  centro(c, k) { if (far(k.uno, k.borde) > 150 && k.borde !== k.dos) { c.fillStyle = k.borde; c.fillRect(42, 0, 36, 104); } c.fillStyle = k.dos; c.fillRect(46, 0, 28, 104); },
  franja(c) { c.beginPath(); c.moveTo(94, 12); c.lineTo(76, 5); c.lineTo(23, 84); c.lineTo(23, 104); c.lineTo(34, 104); c.fill(); },
  cruz(c) { c.fillRect(53, 0, 14, 104); c.fillRect(-4, 38, 128, 14); },
  cuadros(c) { for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) c.fillRect(-3 + x * 14, 1 + y * 14, 14, 14); }
};
function draw(c, cx, y, w, kit) {
  const s = w / 120;
  c.save(); c.translate(cx - w / 2, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'butt';
  if (kit.dibujo === 'nfl') { drawJersey(c, kit); c.restore(); return; }
  // Un filo crema: el azul marino y el negro se ven sobre el fondo de la casa.
  c.strokeStyle = INK; c.lineWidth = 5; c.stroke(TEE);
  c.save(); c.clip(TEE);
  c.fillStyle = kit.uno; c.fillRect(-4, 0, 128, 104);
  c.fillStyle = kit.dos || kit.uno; PAINT[kit.dibujo]?.(c, kit);
  if (kit.manga) { c.fillStyle = kit.manga; c.fill(ARMS); }
  c.strokeStyle = kit.borde; c.lineWidth = 9; c.stroke(NECK); c.lineWidth = 11; c.stroke(CUFFS);
  c.restore(); c.restore();
}

// Color del número: el que se lee sobre la tela; si hay dibujo detrás, blanco con contorno.
const light = v => { const [r, g, u] = rgb(v); return r * .299 + g * .587 + u * .114 > 150; };
const number = k => k.num ? {fill: k.num, edge: ''} : k.dos ? {fill: W, edge: NAVY} : {fill: light(k.uno) ? NAVY : W, edge: ''};

window.CamCamisetas = Object.freeze({pair, kitOf, known, alike, number, draw, HIGH: 104 / 120});
})();
