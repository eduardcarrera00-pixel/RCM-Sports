/* CAM SPORTS · El resumen de un Take en dos frases: por qué sí y por qué no (23 dic 2026, pedido de Eduard).
   window.camTakeResumen(take) → { yes, no } (vacío si el Take no lo dice). Lo usa «Jala la cuerda».
   · ESCRITOS: resúmenes a mano de los Takes que ya estaban. El número es el largo del texto original:
     si el autor lo cambia, el resumen escrito deja de valer y se saca del texto nuevo.
   · Los demás salen de las propias frases del Take. Los de la redacción llevan cinco párrafos
     (tesis, dato, razón, objeción y cómo se comprueba): se usan el tercero y el cuarto. */
(() => {
  'use strict';
  if (window.camTakeResumen) return;
  const ESCRITOS = {
    /* NFL */
    'c730648e': [864, 'Por el centro puede cortar hacia cualquiera de los dos lados, y el primer defensor tiene que adivinar.', 'Hay que repetirlo durante meses, y un linebacker que espere el pase corto acaba con esas carreras.'],
    '12775012': [876, 'Gana tan pronto el choque con el tackle que lo obliga a plantarse, y luego puede salir por fuera.', 'Buffalo reparte mucho los turnos, y a veces la captura se la lleva el compañero del otro lado.'],
    '10519f4b': [976, 'Allen le confía cambiar la ruta sobre la marcha, y dos pases así valen más que una tarde de cortos.', 'Khalil Shakir suma muchas yardas tras la recepción y puede convertir una pantalla en la jugada más larga.'],
    'bcd21478': [966, 'El coordinador quiere darle más espacio, y así Buffalo guarda piernas frescas para los terceros downs.', 'La vuelta de Greg Rousseau puede quitarle el hueco, y ni siquiera es seguro que siga en Buffalo.'],
    'fcb79c63': [598, 'Al linebacker le gana con el cambio de dirección, y al defensivo más pequeño, con el cuerpo.', 'Si falla la protección, le toca quedarse a bloquear y se acaban las recepciones.'],
    'eab091d5': [581, 'Con ventaja corta, sus carreras agotan el reloj y no hace falta lanzar tanto.', 'Si Buffalo empieza dos anotaciones abajo, tendrá que lanzar mucho y se pasará de 250 yardas.'],
    'e70a453b': [591, 'Si un ataque se desarma en cuanto pierde a su tackle izquierdo, el argumento está a la vista.', 'Los votantes comparan touchdowns y yardas, y el mejor trabajo de un liniero pasa inadvertido.'],
    'e21e3ce1': [574, 'Cerca de la zona de anotación, la amenaza de que corra deja libre al ala cerrada.', 'A Baltimore le resulta tan fácil anotar por tierra que Lamar puede quedarse lejos de la cifra.'],
    '8a622c1d': [580, 'Uno puede quedarse con las rutas intermedias y el otro con los pases profundos, sin quitarse envíos.', 'Si el ataque corre demasiado cuando va ganando, se quedan cortos los dos.'],
    '76cabc8b': [618, 'Saber leer el bloqueo es difícil de medir en el draft, y un buen corredor puede caer hasta el final.', 'Si no protege bien al quarterback, se queda en el banquillo en los momentos importantes.'],
    '49e4c0f6': [598, 'En cuarta y corta obliga al rival a juntarse por dentro, y una finta deja libre a un receptor.', 'Ya dejó ir una ventaja grande ante San Francisco, y Buffalo puede adelantarse.'],
    '322b674f': [588, 'Un quarterback joven puede llegar a enero jugando mucho mejor de lo que dice su récord.', 'Después de ganar una vez, toca volver a viajar y preparar otro rival en pocos días.'],
    '20a5a117': [618, 'La defensa guarda sus ayudas para la estrella, y al novato le pueden bastar cinco pases cortos.', 'En tercer down suele pesar más la confianza de años que quién está mejor emparejado.'],
    'f34c7c4d': [720, 'Jayden Daniels obliga a la defensa a guardar a alguien para vigilarlo, y eso le da tiempo para lanzar.', 'Si aprenden a encerrarlo sin perder cobertura, el premio vuelve a los de siempre.'],
    'c09a4e0e': [652, 'Si le cierran el centro y gana lanzando por fuera, se quita la etiqueta de pasajero.', 'El mérito seguirá repartido entre el entrenador y el resto del ataque.'],
    'a883bbab': [708, 'Philadelphia ya enseñó el camino con Nick Foles: hace falta un suplente en quien confíe el entrenador.', 'Hay que juntar una plantilla para ganar el título y un cambio de quarterback que no la desarme.'],
    '070a88e8': [717, 'Ya le pasó en 2023: ganó la NFC Este y Green Bay lo eliminó en casa.', 'Una línea que proteja bien a Dak Prescott puede cambiar la historia.'],
    '7097a08a': [266, 'Cuando se escribió llevaba siete triunfos en nueve partidos: necesitaba cuatro más en ocho.', 'Una mala racha o perder continuidad en ataque cambia toda la cuenta.'],
    '096ef075': [409, 'Llegó a la semana 10 como líder de la liga en yardas y con doce pases de cuarenta o más.', 'Cuando Green Bay puede correr, Love lanza menos.'],
    'eb533489': [315, 'Puede sacar partidos sin necesitar un festival de puntos, como en Minnesota.', 'Si el rival ya tiene en el campo a la gente adecuada, habrá que cambiar de plan.'],
    'fad260e2': [280, 'Si Buffalo sigue ganando y él alterna jugadas grandes con decisiones sencillas, su candidatura crece.', 'Otro quarterback puede cerrar el año con mejores números y una campaña igual de fuerte.'],
    'de419e60': [279, 'Walker le da al ataque otra forma de decidir partidos, y Mahomes llega más acompañado.', 'Un buen domingo no borra los problemas de las semanas anteriores.'],
    'a35b77e4': [291, 'Con el ataque por pase que mostró en New England le puede ganar una eliminatoria a cualquiera.', 'Falta ver qué hace cuando el rival le corte los pases largos.'],
    /* Fútbol */
    '817c0363': [865, 'Llega al área desde atrás, y el medio que debe seguirlo está mirando hacia la banda.', 'Si tiene que bajar a iniciar cada ataque, pierde esas llegadas y un nueve puede pasarlo.'],
    '0717a1bb': [875, 'Pegado a la banda le deja sitio al interior y da una salida larga cuando el rival se adelanta.', 'El técnico puede preferir guardarlo para castigar defensas cansadas.'],
    'c426eee7': [121, '', ''],
    'e94d772e': [924, 'Arranca justo cuando su equipo roba el balón, y obliga al central a correr hacia su portería.', 'Con Emegha y João Pedro disponibles, puede quedarse para los últimos veinte minutos.'],
    '19fa91e0': [908, 'Alysson llega al área antes de que salga el centro, y Manzambi ya lo encontró dos veces en Londres.', 'Basta con que un central cierre el segundo palo, y además tienen que coincidir en el campo.'],
    '9103b6d4': [579, 'Dos puntas y un carrilero por el lado débil castigan a quien presiona demasiado arriba.', 'Les puede faltar banquillo para repetir el esfuerzo en la final.'],
    '83ebd184': [568, 'Cuando le llega un segundo defensor, su pase atrás es más peligroso que su disparo.', 'Con unos cuantos penales puede acabar con más goles que asistencias.'],
    '6ea9afd6': [584, 'Si sube con un ataque que ya funciona y se atreve a presionar, suma puntos por sorpresa.', 'En febrero los rivales ya saben salir de esa presión y empieza a pesar el banquillo.'],
    '6ea30e5d': [550, 'Rodri ya abrió la puerta en 2024, y una gran semifinal de un medio puede cambiar la votación.', 'Un goleador de su mismo equipo puede quedarse con todo el crédito.'],
    '65a091a0': [527, 'Entra de frente al área justo cuando los centrales lo pierden de vista.', 'Puede tocarle iniciar la jugada demasiado lejos del área.'],
    '3bf3c033': [593, 'Un portero que saca al equipo jugando con los pies es muy difícil de quitar en una final.', 'Una mala noche en semifinales puede bastar para que vuelva el veterano.'],
    '355ff63d': [560, 'Cuando el gol se reparte entre varios, perder a uno durante un mes duele menos.', 'Si tampoco aparece el balón parado, no está claro quién lo rescata.'],
    '336ca9c0': [606, 'Se lleva las marcas y otro aparece para decidir, como Rodri en la final de 2023.', 'Un solo penal convertido en esas rondas tumba la apuesta.'],
    '25aca136': [552, 'Ya suma cien partidos con el club y tiene tiempo para ganarse la autoridad de la defensa.', 'La antigüedad de otros canteranos le puede cerrar el paso.'],
    'd2a1f268': [682, 'Si el central sale a taparlo, queda libre el delantero; si espera, Lamine busca el palo largo.', 'En una final le pueden poner dos marcas y dejar que otro tenga el remate.'],
    '91079a42': [682, 'Si convierte en victorias las tardes en que el ataque se atasca, vuelve a pelear la Premier.', 'Cerrar más el equipo puede dejar aislado al nueve.'],
    '8c424c7d': [702, 'Con extremos que pisan el área, el gol puede llegar sin una estrella en el nueve.', 'Contra un rival encerrado se puede echar de menos a un rematador dominante.'],
    '77eb4534': [666, 'Lamine atrae las marcas por la derecha y Raphinha aparece en el segundo palo.', 'Si Mbappé concentra las ocasiones y los penales, su ventaja es enorme.'],
    '90f2ef12': [318, 'Llevaba diez puntos en cuatro partidos, una base para no tener que perseguir cada resultado.', 'Un par de tropiezos puede apretar mucho esa pelea.'],
    '8ec8939b': [333, 'Hizo trece goles en sus cuatro primeros partidos: puede resolver eliminatorias por ataque.', 'Recibió siete goles en esos partidos y no dejó la portería a cero ninguna vez.'],
    '4c017f35': [272, 'Ganar en Leipzig invita a creer que puede sacar adelante una eliminatoria incómoda.', 'Si vuelve a conceder un partido tan abierto como ante el PSG, se cae rápido.'],
    'd00f18c7': [281, 'Cierra bien los espacios y no necesita convertir cada partido en un intercambio de golpes.', ''],
    '0fb1ee11': [599, 'Al Barça le puede volver a faltar gol en Champions, y la situación legal del City ayudaría a su salida.', '']
  };
  const MAX = 150;
  const ARGUMENTO = /(^|[^\p{L}])(si|cuando|cada vez|pued[eo]n?|podr[ií]an?)(?=[^\p{L}])|^con /iu;
  const RIESGO = /(^|[^\p{L}])(si|pued[eo]n?|podr[ií]an?|exige|falta|dif[ií]cil|peligro|riesgo|problema|(?:mi|la) duda|objeci[oó]n|dificultad|amenaza|barrera)(?=[^\p{L}])/iu;
  const OBJECION = /(^|[^\p{L}])((?:mi|la|una) duda|(?:el|un) riesgo|(?:el|un) problema|la objeci[oó]n|la dificultad|la amenaza|la barrera|lo dif[ií]cil|en contra|me preocupa|me hace dudar)(?=[^\p{L}])/iu;
  const frases = text => (String(text || '').replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) || []).map(s => s.trim()).filter(s => /\p{L}/u.test(s));
  const corta = s => s.length <= MAX ? s : s.slice(0, MAX - 1).replace(/[\s,;:]+\S*$/, '') + '…';
  // La primera frase que dice algo por sí sola; si ninguna, la primera del párrafo.
  const elige = (párrafo, señal) => { const all = frases(párrafo); return corta(all.find(s => s.length >= 40 && s.length <= MAX && señal.test(s)) || all[0] || ''); };
  function delTexto(t) {
    const parts = String(t.body || '').replace(/\r\n/g, '\n').replace(/^NFL(?: · [^\n]*)?\n\n/, '').replace(/\s*Editorial CAM SPORTS\.?\s*$/i, '').trim().split(/\n\s*\n/).filter(Boolean);
    if (parts.length === 5) return { yes: elige(parts[2], ARGUMENTO), no: elige(parts[3], RIESGO) };
    const all = parts.flatMap(frases), at = all.findIndex((s, i) => i && OBJECION.test(s));
    const contra = at > 0 ? (all[at].length < 45 && all[at + 1]) || all[at] : '';   // «La objeción es obvia.» no dice nada sola
    // La primera frase suele repetir el título («Veo a Love terminando entre los tres primeros»).
    const palabras = s => new Set(s.toLowerCase().match(/\p{L}{4,}|\d+/gu) || []), título = palabras(String(t.title || '')), primera = palabras(all[0] || '');
    const repite = all.length > 1 && all[1] !== contra && [...título].filter(w => primera.has(w)).length >= título.size * .5;
    let yes = '';
    for (const s of repite ? all.slice(1) : all) { if (s === contra || (yes && (yes.length > 60 || yes.length + s.length > MAX))) break; yes += (yes ? ' ' : '') + s; }
    return { yes: corta(yes), no: corta(contra) };
  }
  window.camTakeResumen = t => {
    const own = ESCRITOS[String(t?.id || '').slice(0, 8)];
    return own && own[0] === String(t.body || '').length ? { yes: own[1], no: own[2] } : delTexto(t || {});
  };
})();
