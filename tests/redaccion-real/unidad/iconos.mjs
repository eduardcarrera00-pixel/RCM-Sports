// El balón del icono es el del deporte de la publicación (21 dic 2026).
globalThis.Deno = { env: { get: () => '' } };
const { sportScene, iconSport, iconPrompt, freePrompt } = await import(process.env.CAM_FN);
const eq = (name, a, b) => console.log(a === b ? `ok ${name}` : `FALLA ${name}: ${a} ≠ ${b}`);
eq('fútbol: football suelto', sportScene('a calendar with a football and a broken heart', 'futbol'), 'a calendar with a soccer ball and a broken heart');
eq('fútbol: american football', sportScene('an American football on a podium', 'futbol'), 'a soccer ball on a podium');
eq('fútbol: pitch', sportScene('a football pitch and a football ball', 'futbol'), 'a soccer pitch and a soccer ball');
eq('fútbol: soccer ball igual', sportScene('a soccer ball', 'futbol'), 'a soccer ball');
eq('nfl: football', sportScene('a football and a helmet', 'nfl'), 'an American football and a helmet');
eq('nfl: american football igual', sportScene('an American football', 'nfl'), 'an American football');
eq('champions', iconSport('champions'), 'futbol');
eq('colegial', iconSport('colegial'), 'nfl');
eq('tenis', iconSport('tenis'), 'general');
eq('prompt de fútbol', /round soccer ball/.test(iconPrompt('a football', true, 'futbol')) && !/American/.test(iconPrompt('a football', true, 'futbol')), true);
eq('nfl: soccer ball', sportScene('a soccer ball beside a trophy', 'nfl'), 'an American football beside a trophy');
eq('fútbol: casco', sportScene('a football helmet and a football', 'futbol'), 'a soccer boot and a soccer ball');
const prompt = freePrompt({ texto: 'El United es último', nfl_teams: '', champions_clubs: '' }, false, false);
eq('guía de escenas en el prompt', prompt.includes('descending steps') && prompt.includes('no crosses'), true);
