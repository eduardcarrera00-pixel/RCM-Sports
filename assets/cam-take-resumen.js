/* CAM SPORTS · La explicación de un Take, en corto (23 dic 2026, pedido de Eduard).
   window.camTakeResumen(take) → un párrafo (vacío si quien lo escribió no explica nada). Lo usa «Jala la cuerda».
   · ESCRITOS: resúmenes a mano de los Takes que ya estaban. El número es el largo del texto original:
     si el autor lo cambia, el resumen escrito deja de valer y se saca del texto nuevo.
   · Los demás son sus propias frases: si el texto es corto, entero. Los de la redacción llevan cinco párrafos
     (tesis, dato, razón, objeción y cómo se comprueba): se usan el tercero y el cuarto. */
(() => {
  'use strict';
  if (window.camTakeResumen) return;
  const ESCRITOS = {
    /* NFL */
    'c730648e': [864, 'Por el centro puede cortar hacia los dos lados y obliga al primer defensor a adivinar. El reto es repetirlo durante meses: un linebacker que espere el pase corto acaba con esas carreras.'],
    '12775012': [876, 'Gana tan pronto el choque con el tackle que luego puede salir por fuera. Lo que puede frenarlo es que Buffalo reparta mucho los turnos y la captura se la lleve un compañero.'],
    '10519f4b': [976, 'Allen le confía cambiar la ruta sobre la marcha, y con dos pases así adelanta a quien viva de los cortos. El gran peligro es Khalil Shakir, que suma muchas yardas tras la recepción.'],
    'bcd21478': [966, 'El coordinador quiere darle más espacio, y así Buffalo guarda piernas frescas para los terceros downs. La vuelta de Greg Rousseau puede quitarle el hueco.'],
    'fcb79c63': [598, 'Un ala cerrada le gana al linebacker con el cambio de dirección y al defensivo pequeño con el cuerpo. Puede sumar ocho o nueve recepciones, salvo que le toque quedarse a bloquear.'],
    'eab091d5': [581, 'Con ventaja corta, las carreras de Allen agotan el reloj y no hace falta lanzar tanto. Si Buffalo empieza dos anotaciones abajo, seguramente se pasará de 250 yardas.'],
    'e70a453b': [591, 'Si un ataque se desarma en cuanto pierde a su tackle izquierdo, el argumento está a la vista. El problema es que los votantes comparan touchdowns y yardas, y su trabajo pasa inadvertido.'],
    'e21e3ce1': [574, 'Cerca de la zona de anotación, la amenaza de que corra deja libre al ala cerrada. En su contra juega que a Baltimore le resulta muy fácil terminar esas series por tierra.'],
    '8a622c1d': [580, 'Uno puede quedarse con las rutas intermedias y el otro con los pases profundos, sin quitarse envíos. Si el ataque corre demasiado cuando va ganando, se quedan cortos los dos.'],
    '76cabc8b': [618, 'Saber leer el bloqueo es más difícil de medir en el draft que la velocidad, y un buen corredor puede caer hasta el final. El riesgo es que no proteja bien y se quede en el banquillo.'],
    '49e4c0f6': [598, 'En cuarta y corta obliga al rival a juntarse por dentro, y una finta deja libre a un receptor. Lo que más preocupa es que Buffalo se adelante.'],
    '322b674f': [588, 'Un quarterback joven puede llegar a enero jugando mucho mejor de lo que dice su récord. Lo difícil viene después, cuando toca volver a viajar y preparar otro rival en pocos días.'],
    '20a5a117': [618, 'La defensa guarda sus ayudas para la estrella, y al novato le pueden bastar cinco pases cortos. El problema es que en tercer down suele pesar más la confianza de años.'],
    'f34c7c4d': [720, 'Jayden Daniels es el favorito: obliga a la defensa a guardar a alguien para vigilarlo, y eso le da tiempo para lanzar. Si aprenden a encerrarlo, el premio vuelve a los de siempre.'],
    'c09a4e0e': [652, 'El día que le cierren el centro y gane lanzando por fuera, Purdy se quita la etiqueta de pasajero. La objeción es que el mérito se reparte entre el entrenador y el ataque.'],
    'a883bbab': [708, 'Philadelphia ya enseñó el camino con Nick Foles. Hace falta un suplente en quien confíe el entrenador y una plantilla campeona que no se desarme al cambiar de quarterback.'],
    '070a88e8': [717, 'Ya le pasó en 2023: ganó la NFC Este y Green Bay lo eliminó 48-32 en casa. Una línea que proteja bien a Dak Prescott podría cambiar la historia.'],
    '7097a08a': [266, 'Cuando se escribió, Cincinnati llevaba siete triunfos en nueve partidos y necesitaba cuatro más en ocho. Hay margen, pero una mala racha cambia la cuenta.'],
    '096ef075': [409, 'Llegó a la semana 10 como líder de la liga en yardas, con doce pases completos de cuarenta o más. El riesgo son los partidos en los que Green Bay pueda correr y lance menos.'],
    'eb533489': [315, 'La victoria en Minnesota enseñó que puede sacar partidos sin un festival de puntos. Con más ataque sin reunión, la defensa rival tendría menos margen para hacer cambios.'],
    'fad260e2': [280, 'Si Buffalo sigue ganando y Allen alterna jugadas grandes con decisiones sencillas, su candidatura crece. El riesgo es que otro quarterback cierre el año con mejores números.'],
    'de419e60': [279, 'Walker le da al ataque otra forma de decidir partidos, y Mahomes puede llegar más acompañado. La duda es la continuidad: un buen domingo no borra las semanas anteriores.'],
    'a35b77e4': [291, 'Con el ataque por pase que mostró en New England le puede ganar una eliminatoria a cualquiera. La duda es qué hará cuando el rival le corte los pases largos.'],
    /* Fútbol */
    '817c0363': [865, 'Bruno llega al área desde atrás mientras el medio que debe seguirlo mira hacia la banda. Si el equipo necesita que baje a iniciar cada ataque, perderá esas llegadas.'],
    '0717a1bb': [875, 'Pegado a la banda deja que el interior reciba de frente y da una salida larga cuando el rival se adelanta. El técnico podría preferir guardarlo para castigar defensas cansadas.'],
    'c426eee7': [121, ''],
    'e94d772e': [924, 'Arranca justo cuando su equipo roba el balón y obliga al central a correr hacia su portería. Con Emegha y João Pedro disponibles, podría quedarse para los últimos veinte minutos.'],
    '19fa91e0': [908, 'Alysson llega al área antes de que salga el centro, y Manzambi ya lo encontró dos veces en Londres. La conexión se rompe si un central cierra el segundo palo.'],
    '9103b6d4': [579, 'Dos puntas y un carrilero por el lado débil castigan a quien presiona demasiado arriba. La duda es si algún italiano tendrá banquillo para repetir el esfuerzo en la final.'],
    '83ebd184': [568, 'Cuando le llega un segundo defensor, su pase atrás es más peligroso que su disparo. El problema son los penales: unos cuantos pueden bastar para que acabe con más goles.'],
    '6ea9afd6': [584, 'Si sube con un ataque que ya funciona y se atreve a presionar, suma puntos por sorpresa. Lo decidirá febrero, cuando los rivales ya sepan salir de esa presión.'],
    '6ea30e5d': [550, 'Rodri ya abrió la puerta en 2024, y una gran semifinal de un centrocampista puede cambiar la votación. La dificultad es que un goleador de su equipo se quede con el crédito.'],
    '65a091a0': [527, 'Cuando los centrales lo pierden de vista, Bellingham entra de frente al área. El riesgo es que le toque iniciar la jugada demasiado lejos.'],
    '3bf3c033': [593, 'Un portero que saca al equipo jugando con los pies es muy difícil de quitar en una final. Pero una mala noche en semifinales puede bastar para que vuelva el veterano.'],
    '355ff63d': [560, 'Cuando el gol se reparte entre varios, perder a uno durante un mes duele menos. La duda es quién rescata al Atleti cuando tampoco aparece el balón parado.'],
    '336ca9c0': [606, 'Haaland se lleva las marcas y otro aparece para decidir, como Rodri en la final de 2023. Un solo penal convertido en esas rondas tumbaría la apuesta.'],
    '25aca136': [552, 'Ya suma cien partidos con el club y tiene tiempo para ganarse la autoridad de la defensa. La antigüedad de otros canteranos le puede cerrar el paso.'],
    'd2a1f268': [682, 'Si el central sale a taparlo, queda libre el delantero; si espera, Lamine busca el palo largo. La dificultad es que en una final le pueden poner dos marcas.'],
    '91079a42': [682, 'El salto está en ganar por la mínima las tardes en que el ataque se atasca. El riesgo de cerrar más el equipo es dejar aislado al nueve.'],
    '8c424c7d': [702, 'Con extremos que pisan el área, el gol puede llegar sin una estrella en el nueve. Contra un rival encerrado sí se puede echar de menos a un rematador dominante.'],
    '77eb4534': [666, 'Lamine atrae las marcas por la derecha y Raphinha aparece en el segundo palo. Mbappé tiene una ventaja enorme si concentra las ocasiones y los penales.'],
    '90f2ef12': [318, 'Llevaba diez puntos en cuatro partidos, y esa base le permite no perseguir cada resultado. Un par de tropiezos puede apretar mucho la pelea.'],
    '8ec8939b': [333, 'Hizo trece goles en sus cuatro primeros partidos y puede resolver eliminatorias por ataque. El riesgo está atrás: recibió siete y no dejó ninguna portería a cero.'],
    '4c017f35': [272, 'Ganar en Leipzig invita a creer que puede sacar adelante una eliminatoria incómoda. Si concede otro partido tan abierto como ante el PSG, la predicción se cae rápido.'],
    'd00f18c7': [281, 'En una eliminatoria vale más un equipo que cierre bien los espacios y no necesite un intercambio de golpes. Tener más balón no siempre es tener el control.'],
    '0fb1ee11': [599, 'Al Barça le puede volver a faltar gol en Champions, y la situación legal del City ayudaría a su salida. Llegaría para superar ese tope, al revés que Mbappé en el Madrid.']
  };
  const MAX = 150, ENTERO = 200, LARGO = 250;
  const ARGUMENTO = /(^|[^\p{L}])(si|cuando|cada vez|pued[eo]n?|podr[ií]an?|if|when|every time|can|could|may|might)(?=[^\p{L}])|^(con|with) /iu;
  const RIESGO = /(^|[^\p{L}])(si|pued[eo]n?|podr[ií]an?|exige|falta|dif[ií]cil|peligro|riesgo|problema|(?:mi|la) duda|objeci[oó]n|dificultad|amenaza|barrera|if|could|may|risk|hard|problem|doubt|objection|threat|barrier)(?=[^\p{L}])/iu;
  const OBJECION = /(^|[^\p{L}])((?:mi|la|una) duda|(?:el|un) riesgo|(?:el|un) problema|la objeci[oó]n|la dificultad|la amenaza|la barrera|lo dif[ií]cil|en contra|me preocupa|me hace dudar|(?:my|the|one) (?:doubt|risk|problem|objection|threat|barrier|hard part)|what worries me)(?=[^\p{L}])/iu;
  const frases = text => (String(text || '').replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) || []).map(s => s.trim()).filter(s => /\p{L}/u.test(s));
  const corta = (s, max = MAX) => s.length <= max ? s : s.slice(0, max - 1).replace(/[\s,;:]+\S*$/, '') + '…';
  // La primera frase que dice algo por sí sola; si ninguna, la primera del párrafo.
  const elige = (párrafo, señal) => { const all = frases(párrafo); return corta(all.find(s => s.length >= 40 && s.length <= MAX && señal.test(s)) || all[0] || ''); };
  const junta = (razón, contra) => contra && razón.length + contra.length < LARGO ? razón + ' ' + contra : razón;
  function delTexto(t) {
    const text = String(t.body || '').replace(/\r\n/g, '\n').replace(/^NFL(?: · [^\n]*)?\n\n/, '').replace(/\s*(?:Editorial CAM SPORTS|CAM SPORTS Editorial)\.?\s*$/i, '').trim();
    if (text.length <= ENTERO) return text.replace(/\s+/g, ' ');
    const parts = text.split(/\n\s*\n/).filter(Boolean);
    if (parts.length === 5) return junta(elige(parts[2], ARGUMENTO), elige(parts[3], RIESGO));
    const all = parts.flatMap(frases), at = all.findIndex((s, i) => i && OBJECION.test(s));
    const contra = at > 0 ? (all[at].length < 45 && all[at + 1]) || all[at] : '';   // «La objeción es obvia.» no dice nada sola
    // La primera frase suele repetir el título («Veo a Love terminando entre los tres primeros»).
    const palabras = s => new Set(s.toLowerCase().match(/\p{L}{4,}|\d+/gu) || []), título = palabras(String(t.title || '')), primera = palabras(all[0] || '');
    const repite = all.length > 1 && all[1] !== contra && [...título].filter(w => primera.has(w)).length >= título.size * .5;
    let razón = '';
    for (const s of repite ? all.slice(1) : all) { if (s === contra || (razón && (razón.length > 60 || razón.length + s.length > LARGO))) break; razón += (razón ? ' ' : '') + s; }
    return junta(corta(razón, LARGO), corta(contra));
  }
  window.camTakeResumen = t => {
    const own = ESCRITOS[String(t?.id || '').slice(0, 8)];
    return own && own[0] === String(t.body_es ?? t.body ?? '').length ? own[1] : delTexto(t || {});
  };
})();
