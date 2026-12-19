/* CAM SPORTS · «Publicar mi Take» más simple (14 dic 2026).
   Pedido de Eduard: que se vea más moderno y que sea fácil (deporte, título y Take),
   que además de dictar se pueda mejorar el texto (o subirlo como cada quien quiera)
   y que haya más deportes que Fútbol y NFL.
   · Deporte: Fútbol y NFL (sus Takes cuentan en sus secciones, como siempre) y
     «Otros»: Fórmula 1, Ciclismo, Política… Se guardan con sport «general» (y
     «colegial» para el fútbol americano colegial) y el nombre del deporte como
     competición, que es lo que ya enseñan Inicio, Actualidad y el perfil.
   · Liga o competición: opcional y plegada (solo Fútbol y NFL).
   · Mejorar: la función cam-take-mejorar (modelos gratis de Cloudflare) propone una
     versión más clara del título y del Take; se enseña antes de usarla («Usar esta
     versión», «Otra versión», «Dejar el mío») y se puede deshacer. Pide cuenta.
   · Guía rápida: «Qué pasará · Cuándo · Por qué» se marcan solas mientras escribes.
   El dictado (cam-take-dictado.js) se coloca en la barra de herramientas del Take.
   · Sin máximo de caracteres (14 dic, Eduard: «Quita el máximo de caracteres en el
     take»): ya no hay contador ni tope de 1800. Solo queda un tope de seguridad muy alto
     (SAFETY, el mismo que pone la base de datos) para que nadie llene la web pegando
     textos enormes. «Mejorar» con IA trabaja hasta MODEL_MAX caracteres; un Take más
     largo se ordena aquí mismo, sin gastar mejoras.
   · Ejemplos que se creen (18 dic 2026, Eduard: los Takes de la página «no son lo que
     esperamos»): arriba, «¿Qué ves venir que los demás no?»; el título y el Take traen
     cada vez un ejemplo atrevido en voz de aficionado (según el deporte elegido), y si
     lo que se escribe suena a apuesta (una cifra exacta de puntos o goles, momio,
     hándicap) sale un aviso amable con «Subirlo como Pick». */
(() => {
  'use strict';

  const FUNCTION_URL = 'https://zahuhmvmqvxaunqebqaa.supabase.co/functions/v1/cam-take-mejorar';
  const PUBLIC_KEY = 'sb_publishable_QK4qV6totowE4KjolNANrQ_O46olHYg';
  const SAFETY = 50000;    // tope de seguridad (igual que ae_post_free_take)
  const MODEL_MAX = 6000;  // lo más largo que se manda a «Mejorar» con IA
  // [lo que dice el botón, sport que se guarda, competición que se guarda]
  const OTHERS = [
    ['Fórmula 1', 'general', 'Fórmula 1'], ['Básquetbol', 'general', 'Básquetbol'], ['Béisbol', 'general', 'Béisbol'],
    ['Tenis', 'general', 'Tenis'], ['Boxeo', 'general', 'Boxeo'], ['UFC', 'general', 'UFC'],
    ['Ciclismo', 'general', 'Ciclismo'], ['Golf', 'general', 'Golf'], ['Hockey', 'general', 'Hockey'],
    ['Colegial', 'colegial', 'Fútbol americano colegial'], ['Política', 'general', 'Política']
  ];
  const OTHER_SPORTS = new Set(['general', 'colegial']);
  const SPARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" fill="currentColor" fill-opacity=".18"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>';
  const GRID = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="7" cy="7" r="2.6"/><circle cx="17" cy="7" r="2.6"/><circle cx="7" cy="17" r="2.6"/><circle cx="17" cy="17" r="2.6"/></svg>';

  let form = null, dialog = null, ui = null, custom = false, busy = false, lastVersion = null, undo = null, choosing = false;
  const $ = id => document.getElementById(id);
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const otros = () => form?.querySelector('input[data-cam-otros]');
  const field = name => form?.elements?.[name] || null;
  const checked = () => form?.querySelector('input[name="sport"]:checked') || null;
  function setValue(input, value) {
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const byStored = comp => OTHERS.find(o => norm(o[2]) === norm(comp) || norm(o[0]) === norm(comp)) || null;
  const isOther = () => OTHER_SPORTS.has(checked()?.value || '');

  // Icono de la barra de navegación (los mismos dibujos de Fútbol y NFL).
  function navIcon(category) {
    const svg = document.querySelector('button.category-btn[data-category="' + category + '"] svg');
    const box = el('span', 'cam-tc-ico');
    box.setAttribute('aria-hidden', 'true');
    if (svg) {
      const copy = svg.cloneNode(true);
      copy.removeAttribute('class'); copy.removeAttribute('id');
      copy.setAttribute('aria-hidden', 'true'); copy.setAttribute('focusable', 'false');
      box.append(copy);
    }
    return box;
  }
  function decorate() {
    for (const [value, category] of [['football', 'Fútbol'], ['nfl', 'NFL']]) {
      const span = form.querySelector('input[name="sport"][value="' + value + '"] + span');
      if (span && !span.querySelector('.cam-tc-ico')) span.prepend(navIcon(category));
    }
    const span = otros()?.nextElementSibling;
    if (span && !span.querySelector('.cam-tc-name')) {
      const ico = el('span', 'cam-tc-ico'); ico.setAttribute('aria-hidden', 'true'); ico.innerHTML = GRID;
      const name = el('span', 'cam-tc-name', 'Otros');
      const caret = el('span', 'cam-tc-caret'); caret.setAttribute('aria-hidden', 'true');
      span.replaceChildren(ico, name, caret);
    }
  }

  /* ---------- Deporte ---------- */
  function buildOthers() {
    const box = $('camTcOthers');
    if (!box || box.childElementCount) return;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Otros deportes');
    box.append(el('p', 'cam-tc-others-title', '¿De qué deporte?'));
    for (const [label] of OTHERS) {
      const b = el('button', 'cam-tc-other', label);
      b.type = 'button'; b.dataset.other = label; b.setAttribute('aria-pressed', 'false');
      box.append(b);
    }
    const own = el('button', 'cam-tc-other', 'Otro…');
    own.type = 'button'; own.dataset.other = ''; own.setAttribute('aria-pressed', 'false');
    box.append(own);
    const wrap = el('label', 'cam-tc-other-name');
    wrap.hidden = true;
    const input = el('input');
    input.type = 'text'; input.maxLength = 80; input.autocomplete = 'off';
    input.placeholder = 'Escribe el deporte (ej.: Lucha libre)';
    input.setAttribute('aria-label', 'Otro deporte');
    wrap.append(input);
    box.append(wrap);
    box.addEventListener('click', event => {
      const b = event.target.closest('.cam-tc-other');
      if (!b) return;
      chooseOther(b.dataset.other);
    });
    input.addEventListener('input', () => {
      custom = true;
      setValue(field('competition'), input.value.trim().slice(0, 80));
      paint();
    });
  }
  function chooseOther(label) {
    const radio = otros(), comp = field('competition');
    if (!radio || !comp) return;
    const pick = label ? OTHERS.find(o => o[0] === label) : null;
    radio.value = pick ? pick[1] : 'general';
    radio.checked = true;
    if (pick) {
      custom = false;
      setValue(comp, pick[2]);
      ui.others.hidden = true;
      if (!field('title').value.trim()) window.setTimeout(() => field('title').focus(), 30);
    } else {
      custom = true;
      const input = ui.others.querySelector('.cam-tc-other-name input');
      const typed = byStored(comp.value) ? '' : comp.value;
      input.value = typed;
      setValue(comp, typed);
      window.setTimeout(() => input.focus(), 30);
    }
    choosing = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
    choosing = false;
    paint(true);
  }
  // Al pasar de «Otros» a Fútbol o NFL se quita el deporte que se había puesto; al
  // pasar a «Otros», la liga escrita para Fútbol o NFL no cuenta como deporte.
  function onSportChange(event) {
    const radio = event.target;
    if (!radio || radio.name !== 'sport' || choosing) return;
    const comp = field('competition');
    if (OTHER_SPORTS.has(radio.value)) {
      if (comp && !custom && !byStored(comp.value) && comp.value) setValue(comp, '');
      ui.others.hidden = Boolean(byStored(comp?.value)) && !custom;
    } else if (comp && (custom || byStored(comp.value))) {
      custom = false;
      setValue(comp, '');
    }
    paint();
  }

  // Lee el formulario (borrador recuperado, ideas del duelo, reinicio) y lo pinta.
  function sync() {
    if (!form || !ui) return;
    const radio = otros(), comp = field('competition');
    const stored = byStored(comp?.value);
    if (!checked() && radio && stored) { radio.value = stored[1]; radio.checked = true; }
    if (radio?.checked) {
      if (stored) { radio.value = stored[1]; custom = false; }
      else if (comp?.value.trim()) custom = true;
    } else if (radio) {
      radio.value = 'general';
      if (!stored) custom = false;
    }
    if (radio?.checked && !stored && !comp?.value.trim()) ui.others.hidden = false;
    else if (radio?.checked) ui.others.hidden = !custom;
    else ui.others.hidden = true;
    paint();
  }
  function paint(keepPanel) {
    if (!ui) return;
    const radio = otros(), comp = field('competition');
    const other = Boolean(radio?.checked);
    const stored = other ? byStored(comp?.value) : null;
    const name = ui.otherName;
    if (name) name.textContent = other && (stored || (custom && comp?.value.trim())) ? (stored ? stored[0] : comp.value.trim()) : 'Otros';
    for (const b of ui.others.querySelectorAll('.cam-tc-other')) {
      const on = other && (b.dataset.other ? stored?.[0] === b.dataset.other : custom);
      b.setAttribute('aria-pressed', String(Boolean(on)));
    }
    const own = ui.others.querySelector('.cam-tc-other-name');
    if (own) {
      own.hidden = !(other && custom);
      const input = own.querySelector('input');
      if (other && custom && document.activeElement !== input) input.value = comp?.value || '';
    }
    if (!other && !keepPanel) ui.others.hidden = true;
    // Liga o competición: solo con Fútbol o NFL; abierta si ya tiene algo.
    const sport = checked()?.value || '';
    const sportOk = sport === 'football' || sport === 'nfl';
    ui.league.hidden = !sportOk;
    if (sportOk && comp?.value.trim()) openLeague(false);
    if (!sportOk || (!comp?.value.trim() && !ui.leagueOpen)) closeLeague();
    if (comp) comp.placeholder = sport === 'nfl' ? 'Ej.: Playoffs, Super Bowl, AFC Norte…' : 'Ej.: LaLiga, Champions, Liga MX…';
  }
  function openLeague(focus) {
    ui.leagueOpen = true;
    ui.leagueToggle.setAttribute('aria-expanded', 'true');
    ui.leagueField.hidden = false;
    if (focus) window.setTimeout(() => field('competition')?.focus(), 20);
  }
  function closeLeague() {
    ui.leagueOpen = false;
    ui.leagueToggle.setAttribute('aria-expanded', 'false');
    ui.leagueField.hidden = true;
  }

  /* ---------- Guía rápida ---------- */
  // Palabras completas, con acentos (\b de JavaScript no entiende «á» ni «ñ»).
  const words = list => new RegExp('(?:^|[^\\p{L}])(?:' + list + ')(?![\\p{L}])', 'iu');
  const GUIDE = [
    ['que', 'Qué pasará', words('\\p{L}+(?:rá|rán|ré|remos)|(?:ganar|perder|llegar|ser|meter|anotar|terminar|quedar|bajar|subir|clasificar|descender|ascender|fichar|renovar|retirar|empatar|golear|remontar|jugar|lograr|conseguir|caer|volver)(?:a|an|e|emos)|(?:hara|tendra|saldra|podra|habra|vendra|dira)n?|van? a \\p{L}+|gana|ganan|pierde|pierden|campeón|campeon|campeones|clasifica|desciende|asciende|llega|termina|anota|mete|firma|renueva|se retira|no pasa|empate|empatan|golea|remonta|sube|baja')],
    ['cuando', 'Cuándo', words('(?:19|20)\\d\\d|hoy|mañana|jornada|semana|temporada|torneo|mundial|final|semifinal|playoffs?|super ?bowl|draft|clausura|apertura|liguilla|gran premio|este (?:fin|domingo|sábado|sabado|lunes|jueves|año|mes|partido)|próxim[oa]s?|proxim[oa]s?|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|antes de|después de|despues de|en \\d+ (?:años|meses|semanas|días)')],
    ['porque', 'Por qué', words('porque|porqué|por que|ya que|gracias a|debido a|dado que|puesto que|por (?:su|sus|el|la|los|las|lo|culpa)|sin (?:su|sus|el|la)|con (?:su|sus|el|la|esa|ese|este|esta)')]
  ];
  function buildGuide() {
    const box = form.querySelector('.cam-tc-guide');
    if (!box || box.childElementCount) return;
    box.append(el('span', 'cam-tc-guide-title', 'Guía rápida'));
    for (const [key, label] of GUIDE) {
      const step = el('span', 'cam-tc-step');
      step.dataset.step = key;
      const dot = el('i', null, '✓'); dot.setAttribute('aria-hidden', 'true');
      step.append(dot, el('span', null, label));
      box.append(step);
    }
  }
  function guide() {
    const text = (field('title')?.value || '') + ' \n' + (field('body')?.value || '');
    for (const [key, label, re] of GUIDE) {
      const step = form.querySelector('.cam-tc-step[data-step="' + key + '"]');
      if (!step) continue;
      const done = re.test(text);
      step.classList.toggle('is-done', done);
      step.setAttribute('aria-label', label + (done ? ': listo' : ': falta'));
    }
  }

  /* ---------- Ejemplos y aviso de apuesta ---------- */
  // Un Take es una opinión que alguien pueda discutir, con su porqué; no una línea de apuesta.
  const EXAMPLES = {
    football: [
      ['Este Arsenal empata demasiado para ser campeón', 'Juega bien, pero deja ir partidos que un campeón gana. El City lo va a pasar antes de marzo.'],
      ['El Bayern no pasa de octavos', 'El 3–5 del Slavia no fue casualidad: en cuanto le corren a la espalda, se parte.'],
      ['Gilberto Mora será Balón de Oro en 2030', 'Con 18 años ya juega como si llevara diez. En cuatro años nadie va a estar a su nivel.'],
      ['Este Madrid gana partidos feos como nadie', 'Y eso también es saber jugar: por eso gana fuera cuando todos lo daban por muerto.'],
      ['Cruz Azul también gana el Clausura y hace el tricampeonato', 'Es el plantel más completo de México y ya sabe ganar finales. Nadie le quita la corona.']
    ],
    nfl: [
      ['Los Bears llegan al Super Bowl', 'Le meten puntos a cualquiera, y en enero nadie quiere ir a jugar a Soldier Field.'],
      ['Dak se va a retirar sin ningún anillo', 'Números de sobra en temporada regular, pero en enero siempre le pesa el partido.'],
      ['Este año el campeón no está en el top 5 del ranking', 'Enero se juega con defensa y con el equipo que llega sano, no con el que ganó en octubre.'],
      ['El mejor QB de la temporada no va a ganar el MVP', 'El premio se lo lleva el que tiene el mejor récord, no el que mejor juega.']
    ],
    general: [
      ['El campeón de F1 se decide en la última carrera', 'Nadie se va a escapar: van a llegar tres pilotos con opciones al último Gran Premio.'],
      ['El próximo ganador del Tour sale de Latinoamérica', 'Hay una generación que sube como nadie. En cinco años uno de ellos gana en París.']
    ]
  };
  let exampleTurn = Math.floor(Math.random() * 5);
  function setExample() {
    const sport = checked()?.value;
    const list = EXAMPLES[sport === 'nfl' ? 'nfl' : sport === 'football' ? 'football' : OTHER_SPORTS.has(sport) ? 'general' : (exampleTurn % 2 ? 'nfl' : 'football')];
    const [title, body] = list[exampleTurn % list.length];
    const t = field('title'), b = field('body');
    if (t) t.placeholder = 'Ej.: ' + title;
    if (b) b.placeholder = 'Ej.: ' + body;
  }
  // Una cifra exacta de puntos, goles, yardas… o palabras de apuesta: eso es un Pick.
  const BET = /(?:al menos|como m[ií]nimo|como m[aá]ximo|m[aá]s de|menos de|over|under)\s+\d+(?:[.,]5)?\s*(?:puntos|pts|goles|yardas|touchdowns?|tds?|recepciones|capturas|tiros|c[oó]rners|tarjetas|carreras)|h[aá]ndicap|\bmomios?\b|\bcuotas?\b|\bparlay\b|\b[+-]\d{3}\b|\b\d+[.,]5\s*(?:puntos|goles|yardas)/i;
  function betHint() {
    const box = form.querySelector('.cam-tc-pickhint');
    if (!box) return;
    const text = (field('title')?.value || '') + ' \n' + (field('body')?.value || '');
    const bet = BET.test(text);
    if (bet === !box.hidden) return;
    box.hidden = !bet;
    box.replaceChildren();
    if (!bet) return;
    box.append(el('span', null, 'Esto suena a apuesta. Las apuestas van en Picks; un Take es tu opinión, algo que alguien pueda discutir.'));
    if (typeof window.aeOpenPickComposer === 'function') {
      const go = el('button', 'cam-tc-pickhint-btn', 'Subirlo como Pick');
      go.type = 'button';
      go.addEventListener('click', () => {
        try { dialog?.close(); } catch {}
        window.aeOpenPickComposer();
      });
      box.append(go);
    }
  }

  /* ---------- Ordenar en el navegador (sin cuenta o si la mejora no responde) ---------- */
  // Arreglos seguros que no cambian lo que se dijo: muletillas del dictado, palabras
  // repetidas, mayúsculas, espacios y puntuación, acentos que no admiten duda y nombres
  // propios de equipos y competiciones.
  const PROPER = [
    ['real madrid', 'Real Madrid'], ['barcelona', 'Barcelona'], ['barca', 'Barça'], ['barça', 'Barça'], ['atletico', 'Atlético'], ['atlético', 'Atlético'],
    ['cruz azul', 'Cruz Azul'], ['chivas', 'Chivas'], ['pumas', 'Pumas'], ['tigres', 'Tigres'], ['rayados', 'Rayados'], ['monterrey', 'Monterrey'],
    ['toluca', 'Toluca'], ['santos', 'Santos'], ['pachuca', 'Pachuca'], ['león', 'León'], ['necaxa', 'Necaxa'], ['liga mx', 'Liga MX'],
    ['laliga', 'LaLiga'], ['la liga', 'LaLiga'], ['champions league', 'Champions League'], ['champions', 'Champions'], ['premier league', 'Premier League'],
    ['europa league', 'Europa League'], ['concachampions', 'Concachampions'], ['copa del rey', 'Copa del Rey'], ['balón de oro', 'Balón de Oro'],
    ['balon de oro', 'Balón de Oro'], ['mundial', 'Mundial'], ['liguilla', 'Liguilla'], ['nfl', 'NFL'], ['nba', 'NBA'], ['mlb', 'MLB'], ['nhl', 'NHL'],
    ['ufc', 'UFC'], ['f1', 'F1'], ['fórmula 1', 'Fórmula 1'], ['formula 1', 'Fórmula 1'], ['super bowl', 'Super Bowl'], ['superbowl', 'Super Bowl'],
    ['tour de francia', 'Tour de Francia'], ['messi', 'Messi'], ['cristiano', 'Cristiano'], ['lamine', 'Lamine'], ['yamal', 'Yamal'],
    ['mbappe', 'Mbappé'], ['mbappé', 'Mbappé'], ['vinicius', 'Vinícius'], ['flick', 'Flick'], ['ancelotti', 'Ancelotti'], ['checo', 'Checo'],
    ['verstappen', 'Verstappen'], ['mahomes', 'Mahomes'], ['chiefs', 'Chiefs'], ['eagles', 'Eagles'], ['lions', 'Lions'], ['cowboys', 'Cowboys'],
    ['bills', 'Bills'], ['ravens', 'Ravens'], ['packers', 'Packers'], ['steelers', 'Steelers'], ['bears', 'Bears'], ['49ers', '49ers'],
    ['vikings', 'Vikings'], ['rams', 'Rams'], ['dolphins', 'Dolphins'], ['patriots', 'Patriots'], ['bengals', 'Bengals'], ['texans', 'Texans'],
    ['futbol', 'fútbol'], ['campeon', 'campeón'], ['tambien', 'también'], ['despues', 'después'], ['ultimo', 'último'], ['ultima', 'última'],
    ['titulo', 'título'], ['proximo', 'próximo'], ['proxima', 'próxima'], ['dificil', 'difícil'], ['facil', 'fácil'], ['aqui', 'aquí'], ['asi', 'así'],
    ['tecnico', 'técnico'], ['aficion', 'afición'], ['clasificacion', 'clasificación'], ['eliminacion', 'eliminación'], ['posesion', 'posesión'],
    ['seran', 'serán'], ['jamas', 'jamás'], ['ademas', 'además'], ['quizas', 'quizás'], ['segun', 'según'], ['año', 'año']
  ];
  const wordRe = w => new RegExp('(^|[^\\p{L}\\p{N}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'giu');
  const PROPER_RE = PROPER.map(([from, to]) => [wordRe(from), to]);
  function tidyText(text) {
    let t = String(text || '').replace(/\r/g, '');
    t = t.replace(/(^|[\s,.;:¿¡])(?:eh+|em+|mm+|este eh|o sea|osea|digamos)(?=[\s,.;:!?]|$)[,]?/giu, '$1');
    for (let i = 0; i < 3; i++) t = t.replace(/(^|[.!?¿¡]\s*|\n\s*)(?:bueno|pues|entonces)\s*,?\s+/giu, '$1');
    t = t.replace(/(^|[^\p{L}])(\p{L}+)(\s+\2)+(?![\p{L}])/giu, '$1$2');
    for (const [re, to] of PROPER_RE) t = t.replace(re, (m, pre) => pre + to);
    t = t.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n')
      .replace(/\s+([,.;:!?…])/g, '$1').replace(/([,;:])(?=[^\s\d])/g, '$1 ').replace(/([.!?])(?=[^\s\d.!?»”")])/g, '$1 ')
      .replace(/,{2,}/g, ',').replace(/^[\s,;:]+/, '').trim();
    t = t.replace(/(^|[.!?…]\s+|\n\s*|[¿¡])(\p{Ll})/gu, (m, pre, ch) => pre + ch.toLocaleUpperCase('es'));
    if (t && !/[.!?…»”")]$/.test(t)) t += '.';
    return t;
  }
  function tidyTitle(title, body) {
    let t = String(title || '').replace(/\s+/g, ' ').trim();
    if (!t) t = (window.camTakeDictation?._titleFrom?.(body) || body.split(/(?<=[.!?])\s/)[0] || '');
    t = tidyText(t).replace(/[.]+$/, '');
    if (t.length > 110) { t = t.slice(0, 110); const cut = t.lastIndexOf(' '); if (cut > 40) t = t.slice(0, cut); }
    return t;
  }
  function localVersion() {
    const body = tidyText(field('body')?.value || '');
    return { titulo: tidyTitle(field('title')?.value || '', body), texto: body, local: true };
  }

  /* ---------- Mejorar ---------- */
  function better(...nodes) {
    ui.better.replaceChildren(...nodes);
    ui.better.hidden = !nodes.length;
  }
  function action(label, fn, cls) {
    const b = el('button', cls || '', label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function loading() {
    better(el('p', 'cam-tc-better-kicker', 'Mejorando tu Take…'),
      el('span', 'cam-tc-shimmer is-title'), el('span', 'cam-tc-shimmer'), el('span', 'cam-tc-shimmer'), el('span', 'cam-tc-shimmer is-short'));
  }
  function message(text) {
    const actions = el('div', 'cam-tc-better-actions');
    actions.append(action('Entendido', () => better(), 'is-quiet'));
    better(el('p', 'cam-tc-better-msg', text), actions);
  }
  function showVersion(v, note) {
    const same = v.texto === (field('body')?.value || '').trim() && v.titulo === (field('title')?.value || '').trim();
    if (same) { message(note || 'Tu Take ya se lee bien. Puedes publicarlo así.'); return; }
    if (!v.local) lastVersion = v;
    const actions = el('div', 'cam-tc-better-actions');
    actions.append(action('Usar esta versión', () => useVersion(v), 'is-primary'));
    if (!v.local) actions.append(action('Otra versión', () => improve(true)));
    actions.append(action('Dejar el mío', () => { better(); ui.improve.focus(); }, 'is-quiet'));
    const nodes = [el('p', 'cam-tc-better-kicker', 'Así quedaría'), el('p', 'cam-tc-better-title', v.titulo), el('p', 'cam-tc-better-text', v.texto)];
    if (note) nodes.push(el('p', 'cam-tc-better-note', note));
    better(...nodes, actions);
    ui.better.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }
  function useVersion(v) {
    undo = { title: field('title').value, body: field('body').value };
    setValue(field('title'), v.titulo);
    setValue(field('body'), v.texto);
    const actions = el('div', 'cam-tc-better-actions');
    actions.append(action('Deshacer', () => {
      if (undo) { setValue(field('title'), undo.title); setValue(field('body'), undo.body); undo = null; }
      better();
    }, 'is-quiet'));
    better(el('p', 'cam-tc-better-msg', 'Listo: ya está en tu Take. Puedes cambiar lo que quieras antes de publicar.'), actions);
    guide();
  }
  async function token() {
    try {
      const client = typeof db !== 'undefined' ? db : window.db;
      const r = await client?.auth?.getSession?.();
      const s = r?.data?.session;
      if (!s?.user || s.user.is_anonymous) return null;
      return s.access_token || null;
    } catch { return null; }
  }
  async function improve(another) {
    if (busy) return;
    const body = field('body')?.value.trim() || '';
    if (body.length < 15) {
      message('Escribe o dicta un poco más (al menos una frase) y te ayudo a dejarlo más claro.');
      field('body')?.focus();
      return;
    }
    // Sin cuenta no se pide entrar a mitad del Take: se ordena aquí mismo.
    const key = await token();
    if (!key) { showVersion(localVersion()); return; }
    if (body.length > MODEL_MAX) { showVersion(localVersion(), 'Tu Take es muy largo para la mejora completa; esta es una versión ordenada.'); return; }
    busy = true;
    ui.improve.disabled = true;
    ui.improve.setAttribute('aria-busy', 'true');
    ui.improveLabel.textContent = 'Mejorando…';
    loading();
    const sport = checked();
    const sportName = !sport ? '' : sport.value === 'nfl' ? 'NFL' : sport.value === 'football' ? 'Fútbol' : (field('competition')?.value || 'Deportes');
    const league = sport && !OTHER_SPORTS.has(sport.value) ? (field('competition')?.value || '') : '';
    const stop = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = stop ? window.setTimeout(() => stop.abort(), 90000) : 0;
    try {
      const res = await fetch(FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: PUBLIC_KEY, Authorization: 'Bearer ' + key },
        body: JSON.stringify({ titulo: field('title')?.value.trim() || '', texto: body, deporte: [sportName, league].filter(Boolean).join(' · '),
          otra: Boolean(another), anterior: another && lastVersion ? lastVersion.texto : '' }),
        signal: stop?.signal
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || typeof data.texto !== 'string') {
        throw Object.assign(Error(data?.error || ''), { status: res.status });
      }
      showVersion({ titulo: String(data.titulo || field('title').value || '').trim(), texto: data.texto.trim() });
    } catch (e) {
      // Si la mejora no responde (o se acabó el cupo), se ordena aquí mismo y se avisa.
      const status = e?.status;
      const why = e?.name === 'AbortError' ? 'La mejora completa tardó demasiado; esta es una versión ordenada.'
        : status === 429 && e?.message ? e.message.replace(/;? ?mientras, puedes publicarlo tal cual\.?|o publícalo tal cual\.?/i, '').trim() + ' Esta es una versión ordenada.'
        : status === 401 ? 'Tu sesión caducó; esta es una versión ordenada. Vuelve a entrar para la mejora completa.'
        : '';
      showVersion(localVersion(), why);
    } finally {
      window.clearTimeout(timer);
      busy = false;
      ui.improve.disabled = false;
      ui.improve.removeAttribute('aria-busy');
      ui.improveLabel.textContent = 'Mejorar';
    }
  }

  /* ---------- Montaje ---------- */
  function mount() {
    form = $('freeTakesForm');
    dialog = $('aeTakeComposerDialog');
    if (!form || !dialog || ui) return;
    decorate();
    buildOthers();
    buildGuide();
    const tools = form.querySelector('.cam-tc-tools');
    const improveBtn = el('button', 'cam-tc-improve');
    improveBtn.type = 'button';
    improveBtn.setAttribute('aria-describedby', 'aeTakeBody');
    const spark = el('span'); spark.innerHTML = SPARK; spark.style.display = 'contents';
    const improveLabel = el('span', null, 'Mejorar');
    improveBtn.append(spark, improveLabel);
    improveBtn.addEventListener('click', () => improve(false));
    tools?.append(improveBtn);
    ui = {
      others: $('camTcOthers'), otherName: otros()?.nextElementSibling?.querySelector('.cam-tc-name'),
      league: form.querySelector('.cam-tc-league'), leagueToggle: form.querySelector('.cam-tc-league-toggle'),
      leagueField: $('camTcLeague'), leagueOpen: false, better: form.querySelector('.cam-tc-better'),
      improve: improveBtn, improveLabel
    };
    ui.leagueToggle?.addEventListener('click', () => openLeague(true));
    // Tocar «Otros» (aunque ya esté elegido) abre o cierra la lista.
    otros()?.addEventListener('click', () => {
      if (ui.othersWasChecked) { ui.others.hidden = !ui.others.hidden; paint(true); }
    });
    otros()?.parentElement?.addEventListener('pointerdown', () => { ui.othersWasChecked = Boolean(otros()?.checked); });
    otros()?.addEventListener('keydown', () => { ui.othersWasChecked = Boolean(otros()?.checked); });
    form.addEventListener('change', onSportChange);
    form.addEventListener('input', event => {
      if (event.target === field('competition') && !isOther()) paint();
      guide(); betHint();
    });
    form.addEventListener('change', event => { if (event.target?.name === 'sport') setExample(); });
    form.addEventListener('reset', () => window.setTimeout(() => {
      custom = false; lastVersion = null; undo = null; better();
      const radio = otros(); if (radio) radio.value = 'general';
      sync(); guide();
    }, 0));
    form.addEventListener('focusin', () => { if (!ui.syncedOnce) { ui.syncedOnce = true; sync(); } });
    // Cada vez que se abre: lee lo que traiga (borrador, deporte de la sección, idea del duelo).
    new MutationObserver(() => {
      if (!dialog.open) { ui.syncedOnce = false; return; }
      exampleTurn += 1;
      sync(); guide(); setExample(); betHint();
    }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
    sync(); guide(); setExample();
  }

  // Validación propia (el formulario es novalidate): mensajes claros y el foco al campo.
  function check() {
    if (!form) return '';
    const sport = checked();
    const comp = (field('competition')?.value || '').trim();
    const focus = node => window.setTimeout(() => node?.focus(), 20);
    if (!sport) { focus(form.querySelector('input[name="sport"]')); return 'Elige el deporte: Fútbol, NFL u Otros.'; }
    if (OTHER_SPORTS.has(sport.value) && comp.length < 2) {
      ui.others.hidden = false; paint(true);
      focus(custom ? ui.others.querySelector('.cam-tc-other-name input') : ui.others.querySelector('.cam-tc-other'));
      return 'En «Otros», elige de qué deporte es tu Take.';
    }
    if (comp.length === 1) { openLeague(true); return 'La liga o competición necesita al menos 2 letras (o déjala vacía).'; }
    const title = (field('title')?.value || '').trim();
    if (title.length < 5) { focus(field('title')); return 'Ponle un título de al menos 5 letras.'; }
    const body = (field('body')?.value || '').trim();
    if (body.length < 15) { focus(field('body')); return 'Escribe tu Take (al menos una frase).'; }
    if (body.length > SAFETY) { focus(field('body')); return 'Tu Take es demasiado largo para publicarlo de una vez.'; }
    return '';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();

  window.camTakeComposer = Object.freeze({ sync: () => { mount(); sync(); guide(); }, check, improve, OTHERS });
})();
