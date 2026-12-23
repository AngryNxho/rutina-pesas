/* Pilates, en colchoneta y con implementos: datos y lógica. No comparte nada con los niveles, pesos ni descansos de la rutina.
   tool: implemento que usa (mat = solo colchoneta). pos: cómo está el cuerpo (orden de la clase: de pie → suelo).
   En la colchoneta todo se hace con la cabeza apoyada o mirando al suelo: es la versión para principiantes.
   Los dibujos 3D están en exercise3d.js (PILATES_DEFS), con el mismo id.
   dose: { reps, note } o { seconds } (con cuenta regresiva). suave: también va en la clase corta.
   min: minutos aproximados con la preparación. */
const Pilates = (() => {
  const EXERCISES = [
    { id: 'pil_breath', suave: true, name: 'Respiración', area: 'Abdomen', primary: ['abs'], secondary: [], dose: { seconds: 60 }, min: 1.5,
      steps: ['Acuéstate boca arriba. Rodillas dobladas, pies apoyados al ancho de la cadera.', 'Pon las manos sobre las costillas.', 'Toma aire por la nariz: las costillas se abren hacia los lados. Bota el aire por la boca y aprieta suave el abdomen.'],
      breath: '4 segundos para tomar aire, 6 para botarlo.', easier: 'Si te incomoda el cuello, pon una toalla doblada bajo la cabeza.' },
    { id: 'pil_bridge', suave: true, name: 'Puente', area: 'Glúteos y parte de atrás de los muslos', primary: [], secondary: ['abs'], dose: { reps: 10 }, min: 1.5,
      steps: ['Boca arriba, rodillas dobladas, pies apoyados cerca de los glúteos. Brazos a los lados.', 'Aprieta los glúteos y sube la cadera hasta que hombros, cadera y rodillas queden en línea recta.', 'Baja lento, en 3 segundos.'],
      breath: 'Bota el aire al subir. Toma aire al bajar.', easier: 'Sube solo la mitad.' },
    { id: 'pil_toetap', suave: true, name: 'Toque de pies', area: 'Abdomen, parte de abajo', primary: ['abs'], secondary: [], dose: { reps: 8, note: 'con cada pie, alternando' }, min: 1.5,
      steps: ['Boca arriba. Sube las dos piernas con las rodillas dobladas en 90°, las rodillas sobre la cadera.', 'Baja un pie hasta tocar el suelo con la punta. La rodilla sigue doblada.', 'Súbelo y cambia de pie. La espalda baja no se despega de la colchoneta.'],
      breath: 'Bota el aire al bajar el pie. Toma aire al subirlo.', easier: 'Deja un pie apoyado en el suelo y mueve solo el otro.' },
    { id: 'pil_hundred', suave: false, name: 'El cien', area: 'Abdomen', primary: ['abs'], secondary: ['front_delts'], dose: { reps: 100, note: 'movimientos cortos de brazos (10 respiraciones)' }, min: 2,
      steps: ['Boca arriba, piernas arriba con las rodillas dobladas en 90°. Cabeza apoyada.', 'Brazos estirados a los lados, a unos 10 cm del suelo.', 'Mueve los brazos arriba y abajo, corto y rápido, sin tocar el suelo.'],
      breath: '5 movimientos tomando aire, 5 botándolo. Eso es 1 respiración.', easier: 'Haz 50 movimientos, o deja los pies apoyados en el suelo.' },
    { id: 'pil_circles', suave: false, name: 'Círculos con la pierna', area: 'Cadera y abdomen', primary: ['abs'], secondary: [], dose: { reps: 5, note: 'para cada lado, con cada pierna' }, min: 2,
      steps: ['Boca arriba. Una rodilla doblada con el pie apoyado; la otra pierna estirada hacia el techo.', 'Dibuja en el aire un círculo del tamaño de un plato con el pie de arriba.', 'La cadera queda quieta: solo se mueve la pierna.'],
      breath: 'Toma aire en la primera mitad del círculo. Bótalo en la segunda.', easier: 'Dobla un poco la rodilla de la pierna de arriba.' },
    { id: 'pil_stretch', suave: false, name: 'Estirar una pierna', area: 'Abdomen', primary: ['abs'], secondary: [], dose: { reps: 8, note: 'con cada pierna, alternando' }, min: 1.5,
      steps: ['Boca arriba, cabeza apoyada. Lleva una rodilla al pecho y tómala con las dos manos.', 'Estira la otra pierna hacia adelante, en diagonal hacia el techo.', 'Cambia de pierna. La espalda baja no se despega de la colchoneta.'],
      breath: 'Bota el aire al estirar la pierna. Toma aire al cambiar.', easier: 'Estira la pierna más arriba, hacia el techo.' },
    { id: 'pil_clam', suave: true, name: 'Almeja', area: 'Costado de los glúteos', primary: [], secondary: ['abs'], dose: { reps: 10, note: 'por lado' }, min: 2,
      steps: ['Acuéstate de lado, cabeza sobre el brazo de abajo. Rodillas dobladas, una sobre la otra.', 'Con los pies juntos, sube la rodilla de arriba.', 'Bájala lento. La cadera no se va hacia atrás.'],
      breath: 'Bota el aire al subir la rodilla. Toma aire al bajarla.', easier: 'Sube la rodilla solo unos 10 cm.' },
    { id: 'pil_sideleg', suave: true, name: 'Subir la pierna de lado', area: 'Costado de la cadera', primary: [], secondary: ['abs'], dose: { reps: 10, note: 'por lado' }, min: 2,
      steps: ['Acuéstate de lado, cabeza sobre el brazo de abajo. Dobla la pierna de abajo y estira la de arriba.', 'Apoya la otra mano en el suelo, delante del pecho.', 'Sube la pierna estirada unos 40 cm y bájala lento. La punta del pie mira hacia adelante.'],
      breath: 'Bota el aire al subir la pierna. Toma aire al bajarla.', easier: 'Súbela solo unos 20 cm.' },
    { id: 'pil_birddog', suave: true, name: 'Brazo y pierna contrarios', area: 'Espalda baja, glúteos y abdomen', primary: ['abs'], secondary: ['mid_back', 'rear_delts'], dose: { reps: 6, note: 'por lado, alternando' }, min: 2,
      steps: ['Apoya manos y rodillas. Manos bajo los hombros, rodillas bajo la cadera.', 'Estira un brazo hacia adelante y la pierna contraria hacia atrás, hasta la altura de la espalda.', 'Quédate 2 segundos, vuelve y cambia de lado.'],
      breath: 'Bota el aire al estirar. Toma aire al volver.', easier: 'Estira solo la pierna y deja las dos manos apoyadas. Si duelen las rodillas, pon una toalla debajo.' },
    { id: 'pil_swim', suave: false, name: 'Natación', area: 'Espalda y glúteos', primary: ['mid_back'], secondary: ['rear_delts', 'traps'], dose: { reps: 10, note: 'por lado, alternando' }, min: 1.5,
      steps: ['Acuéstate boca abajo, brazos y piernas estirados. Mira al suelo.', 'Sube un brazo y la pierna contraria unos 10 cm.', 'Bájalos y cambia de lado, sin pausa.'],
      breath: 'Respira parejo, sin aguantar el aire.', easier: 'Mueve solo las piernas y apoya la frente en las manos.' },
    { id: 'pil_swan', suave: false, name: 'Cisne', area: 'Espalda', primary: ['mid_back'], secondary: ['triceps', 'traps'], dose: { reps: 6 }, min: 1.5,
      steps: ['Boca abajo, manos apoyadas al lado del pecho. Codos pegados al cuerpo.', 'Empuja suave y despega el pecho del suelo. La cadera queda apoyada.', 'Baja lento hasta apoyar el pecho.'],
      breath: 'Toma aire al subir. Bótalo al bajar.', easier: 'Sube apoyando los antebrazos en vez de las manos. Si molesta la espalda baja, sáltalo.' },
    { id: 'pil_plank', suave: false, name: 'Plancha con rodillas', area: 'Abdomen y brazos', primary: ['abs'], secondary: ['chest', 'triceps', 'front_delts'], dose: { seconds: 20 }, min: 1,
      steps: ['Apoya manos y rodillas. Manos bajo los hombros.', 'Lleva las rodillas más atrás hasta que hombros, cadera y rodillas queden en línea recta.', 'Aprieta abdomen y glúteos, y quédate ahí.'],
      breath: 'Respira parejo, sin aguantar el aire.', easier: 'Haz 10 segundos, o apoya los antebrazos si duelen las muñecas.' },
    { id: 'pil_child', suave: true, name: 'Postura del niño', area: 'Descansa la espalda', primary: [], secondary: ['lats'], dose: { seconds: 40 }, min: 1,
      steps: ['Apoya manos y rodillas.', 'Lleva la cadera hacia los talones, con los brazos estirados adelante.', 'Baja la frente hacia el suelo y suelta los hombros.'],
      breath: 'Lento por la nariz.', easier: 'Si molestan las rodillas, pon un cojín entre los talones y los glúteos.' },

    // ---------- con implementos ----------
    { tool: 'bar', pos: 'stand', id: 'pil_bar_press', name: "Barra sobre la cabeza", area: "Hombros", primary: ["front_delts"], secondary: ["triceps", "traps", "abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Toma la barra con las palmas hacia adelante, a la altura de los hombros.", "Sube la barra hasta estirar los brazos sobre la cabeza.", "Bájala lento hasta los hombros. La espalda baja no se arquea."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Hazlo sentada en una silla, o sube solo hasta la altura de la frente." },
    { tool: 'bar', pos: 'stand', id: 'pil_bar_squat', name: "Sentadilla con la barra al frente", area: "Muslos y glúteos", primary: [], secondary: ["front_delts", "abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Barra al frente con los brazos estirados, a la altura del pecho.", "Lleva la cadera atrás y dobla las rodillas, como para sentarte en una silla.", "Sube apretando los glúteos. Los talones no se levantan."],
      breath: "Toma aire al bajar. Bota el aire al subir.", easier: "Pon una silla detrás y baja hasta tocarla." },
    { tool: 'bar', pos: 'stand', id: 'pil_bar_curl', name: "Bíceps con barra", area: "Bíceps", primary: ["biceps"], secondary: ["forearms"], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Barra en los muslos, palmas hacia adelante.", "Dobla los codos y sube la barra hasta el pecho.", "Baja lento. Los codos quedan pegados al cuerpo."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Usa una barra sin peso." },
    { tool: 'bar', pos: 'stand', id: 'pil_bar_row', name: "Remo con barra", area: "Espalda", primary: ["mid_back", "lats"], secondary: ["biceps", "rear_delts"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Dobla un poco las rodillas e inclina el tronco adelante con la espalda recta.", "Lleva la barra hacia el ombligo, con los codos hacia atrás.", "Baja lento hasta estirar los brazos."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Inclina menos el tronco." },
    { tool: 'bar', pos: 'sit', id: 'pil_bar_reach', name: "Estirar la espalda con barra", area: "Espalda y parte de atrás de las piernas", primary: [], secondary: ["lats"], dose: {"reps": 6}, min: 1.5,
      steps: ["Siéntate en la colchoneta con las piernas estiradas. Barra al frente, a la altura del pecho.", "Inclina el tronco adelante desde la cadera y lleva la barra hacia los pies.", "Vuelve a sentarte derecha."],
      breath: "Bota el aire al ir adelante. Toma aire al volver.", easier: "Dobla las rodillas, o siéntate sobre un cojín." },
    { tool: 'bar', pos: 'floor', id: 'pil_bar_bridge', name: "Puente con barra", area: "Glúteos", primary: [], secondary: ["abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["Boca arriba, rodillas dobladas, pies apoyados. Pon la barra sobre los huesos de la cadera y sujétala con las dos manos.", "Aprieta los glúteos y sube la cadera hasta que hombros, cadera y rodillas queden en línea recta.", "Baja lento, en 3 segundos."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Hazlo sin barra. Si la barra molesta, pon una toalla doblada debajo." },
    { tool: 'bar', pos: 'floor', id: 'pil_bar_pullover', name: "Barra hacia atrás acostada", area: "Espalda y abdomen", primary: ["lats"], secondary: ["abs", "triceps"], dose: {"reps": 10}, min: 1.5,
      steps: ["Boca arriba, rodillas dobladas, pies apoyados. Barra sobre el pecho, brazos estirados.", "Lleva la barra hacia atrás, por encima de la cabeza, con los brazos casi rectos.", "Vuelve a dejarla sobre el pecho. La espalda baja no se despega de la colchoneta."],
      breath: "Toma aire al llevarla atrás. Bota el aire al volver.", easier: "Llévala solo hasta la mitad." },
    { tool: 'elastic', pos: 'stand', id: 'pil_eb_curl', name: "Bíceps con elásticos", area: "Bíceps", primary: ["biceps"], secondary: ["forearms"], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie, un pie en cada elástico. Barra en los muslos, palmas hacia adelante.", "Dobla los codos y sube la barra hasta el pecho.", "Baja lento: el elástico no te gana. Codos pegados al cuerpo."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Junta los pies o alarga los elásticos: así tiran menos." },
    { tool: 'elastic', pos: 'stand', id: 'pil_eb_press', name: "Subir la barra con elásticos", area: "Hombros", primary: ["front_delts"], secondary: ["triceps", "abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, un pie en cada elástico. Barra a la altura de los hombros, palmas hacia adelante.", "Sube la barra hasta estirar los brazos.", "Baja lento hasta los hombros."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Sube solo hasta la frente." },
    { tool: 'elastic', pos: 'stand', id: 'pil_eb_squat', name: "Sentadilla con elásticos", area: "Muslos y glúteos", primary: [], secondary: ["abs"], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie, un pie en cada elástico. Barra a la altura de los hombros.", "Baja llevando la cadera atrás, como para sentarte en una silla.", "Sube empujando el suelo con los talones. Ahí el elástico tira más."],
      breath: "Toma aire al bajar. Bota el aire al subir.", easier: "Baja solo la mitad." },
    { tool: 'elastic', pos: 'sit', id: 'pil_eb_row', name: "Remo sentada con elásticos", area: "Espalda", primary: ["mid_back"], secondary: ["lats", "biceps"], dose: {"reps": 12}, min: 1.5,
      steps: ["Siéntate con las piernas estiradas y un pie en cada elástico. Toma la barra con los brazos estirados.", "Tira la barra hacia el ombligo, codos hacia atrás.", "Vuelve lento. El tronco queda derecho y quieto."],
      breath: "Bota el aire al tirar. Toma aire al volver.", easier: "Dobla las rodillas." },
    { tool: 'elastic', pos: 'floor', id: 'pil_eb_legs', name: "Estirar las piernas con elásticos", area: "Muslos y abdomen", primary: ["abs"], secondary: [], dose: {"reps": 10}, min: 1.5,
      steps: ["Boca arriba, un pie en cada elástico. Barra sobre el pecho, sujeta con las dos manos. Rodillas dobladas en 90°.", "Estira las dos piernas en diagonal hacia el techo.", "Vuelve a doblarlas lento. La espalda baja no se despega de la colchoneta."],
      breath: "Bota el aire al empujar. Toma aire al volver.", easier: "Estira las piernas más arriba, hacia el techo." },
    { tool: 'barre', pos: 'stand', id: 'pil_br_heel', name: "Subir talones", area: "Pantorrillas", primary: [], secondary: [], dose: {"reps": 15}, min: 1.5,
      steps: ["De pie frente a la barra, a un antebrazo de distancia. Manos apoyadas sobre la barra.", "Sube los talones lo más alto que puedas.", "Quédate 1 segundo arriba y baja lento."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Sube solo la mitad." },
    { tool: 'barre', pos: 'stand', id: 'pil_br_plie', name: "Plié", area: "Muslos por dentro y glúteos", primary: [], secondary: [], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie frente a la barra, a un antebrazo de distancia. Manos apoyadas sobre la barra. Pies más abiertos que la cadera, puntas hacia afuera.", "Dobla las rodillas y baja con la espalda recta. Las rodillas van hacia donde miran las puntas de los pies.", "Sube apretando los glúteos."],
      breath: "Toma aire al bajar. Bota el aire al subir.", easier: "Baja solo unos 10 cm." },
    { tool: 'barre', pos: 'stand', id: 'pil_br_back', name: "Pierna atrás en la barra", area: "Glúteos", primary: [], secondary: ["abs"], dose: {"reps": 10, "note": "con cada pierna"}, min: 2,
      steps: ["De pie frente a la barra, a un antebrazo de distancia. Manos apoyadas sobre la barra.", "Lleva una pierna estirada hacia atrás, unos 40 cm del suelo.", "Bájala lento. La espalda baja no se arquea."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Levanta el pie solo unos 15 cm." },
    { tool: 'barre', pos: 'stand', id: 'pil_br_side', name: "Pierna al lado en la barra", area: "Costado de la cadera", primary: [], secondary: ["abs"], dose: {"reps": 10, "note": "con cada pierna"}, min: 2,
      steps: ["De pie frente a la barra, a un antebrazo de distancia. Manos apoyadas sobre la barra.", "Sube una pierna estirada hacia el lado, unos 30 cm.", "Bájala lento. El tronco no se va hacia el otro lado."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Súbela solo unos 15 cm." },
    { tool: 'barre', pos: 'stand', id: 'pil_br_squat', name: "Sentadilla con apoyo", area: "Muslos y glúteos", primary: [], secondary: [], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie frente a la barra, a un antebrazo de distancia. Manos apoyadas sobre la barra.", "Lleva la cadera atrás y dobla las rodillas, como para sentarte. Los brazos se estiran.", "Sube apretando los glúteos. La barra solo ayuda a mantener el equilibrio: no te cuelgues."],
      breath: "Toma aire al bajar. Bota el aire al subir.", easier: "Baja solo la mitad." },
    { tool: 'barre', pos: 'stand', id: 'pil_br_stretch', name: "Estirar la espalda en la barra", area: "Espalda y hombros", primary: [], secondary: ["lats"], dose: {"seconds": 30}, min: 1,
      steps: ["De pie frente a la barra, a 2 pasos cortos. Manos apoyadas en ella.", "Lleva la cadera hacia atrás hasta que los brazos queden estirados.", "Baja el pecho hasta que la espalda quede casi horizontal y quédate ahí."],
      breath: "Lento por la nariz.", easier: "Dobla las rodillas o baja menos el pecho." },
    { tool: 'band', pos: 'stand', id: 'pil_bd_pull', name: "Separar la banda", area: "Espalda alta", primary: ["rear_delts", "mid_back"], secondary: ["traps"], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Toma la banda con las dos manos, brazos estirados al frente a la altura del pecho.", "Separa las manos hacia los lados hasta que la banda llegue cerca del pecho.", "Vuelve lento. Los hombros no suben hacia las orejas."],
      breath: "Bota el aire al separar. Toma aire al volver.", easier: "Toma la banda con las manos más separadas: así tira menos." },
    { tool: 'band', pos: 'stand', id: 'pil_bd_side', name: "Paso al lado con banda", area: "Costado de los glúteos", primary: [], secondary: [], dose: {"reps": 10, "note": "pasos hacia cada lado"}, min: 1.5,
      steps: ["De pie, elástico cerrado alrededor de las piernas, justo sobre los pies. Rodillas un poco dobladas.", "Da un paso al lado contra el elástico.", "Acerca el otro pie lento, sin que el elástico quede suelto."],
      breath: "Respira parejo, sin aguantar el aire.", easier: "Pon el elástico sobre las rodillas." },
    { tool: 'band', pos: 'sit', id: 'pil_bd_row', name: "Remo sentada con banda", area: "Espalda", primary: ["mid_back"], secondary: ["lats", "biceps"], dose: {"reps": 12}, min: 1.5,
      steps: ["Siéntate con las piernas estiradas. Pasa la banda por la planta de los pies y toma una punta con cada mano.", "Lleva los codos hacia atrás, pegados al cuerpo.", "Vuelve lento. El tronco queda derecho."],
      breath: "Bota el aire al tirar. Toma aire al volver.", easier: "Dobla las rodillas." },
    { tool: 'band', pos: 'floor', id: 'pil_bd_bridge', name: "Puente con banda", area: "Glúteos", primary: [], secondary: ["abs"], dose: {"reps": 12}, min: 1.5,
      steps: ["Boca arriba, rodillas dobladas, pies apoyados. Elástico cerrado sobre las rodillas.", "Sube la cadera y empuja las rodillas hacia afuera contra el elástico.", "Baja lento sin que las rodillas se junten."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Sube solo la mitad." },
    { tool: 'band', pos: 'floor', id: 'pil_bd_clam', name: "Almeja con banda", area: "Costado de los glúteos", primary: [], secondary: ["abs"], dose: {"reps": 10, "note": "por lado"}, min: 2,
      steps: ["De lado, rodillas dobladas una sobre la otra. Elástico cerrado sobre las rodillas.", "Con los pies juntos, sube la rodilla de arriba contra el elástico.", "Bájala lento. La cadera no se va hacia atrás."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Hazlo sin elástico." },
    { tool: 'band', pos: 'floor', id: 'pil_bd_leg', name: "Estirar la pierna con banda", area: "Parte de atrás del muslo", primary: [], secondary: [], dose: {"seconds": 30}, min: 2,
      steps: ["Boca arriba, una rodilla doblada con el pie apoyado. Pasa la banda por la planta del otro pie y toma las dos puntas.", "Estira esa pierna hacia el techo.", "Tira suave de la banda hacia ti y quédate ahí. Después cambia de pierna."],
      breath: "Lento por la nariz.", easier: "Dobla un poco la rodilla de la pierna de arriba." },
    { tool: 'ball', pos: 'stand', id: 'pil_bs_chest', name: "Apretar la pelota con las manos", area: "Pecho", primary: ["chest"], secondary: ["front_delts"], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Pelota entre las palmas, delante del pecho, codos hacia los lados.", "Aprieta la pelota 2 segundos.", "Suelta lento sin que se caiga."],
      breath: "Bota el aire al apretar. Toma aire al soltar.", easier: "Aprieta más suave." },
    { tool: 'ball', pos: 'stand', id: 'pil_bs_squat', name: "Sentadilla con pelota", area: "Muslos por dentro y glúteos", primary: [], secondary: ["abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pelota entre las rodillas.", "Baja llevando la cadera atrás, sin soltar la pelota.", "Sube apretando la pelota y los glúteos."],
      breath: "Toma aire al bajar. Bota el aire al subir.", easier: "Baja solo la mitad." },
    { tool: 'ball', pos: 'floor', id: 'pil_bs_bridge', name: "Puente con pelota", area: "Glúteos y muslos por dentro", primary: [], secondary: ["abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["Boca arriba, rodillas dobladas, pies apoyados. Pelota entre las rodillas.", "Aprieta la pelota y sube la cadera.", "Baja lento sin soltar la pelota."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Sube solo la mitad." },
    { tool: 'ball', pos: 'floor', id: 'pil_bs_hundred', name: "El cien con pelota", area: "Abdomen", primary: ["abs"], secondary: ["front_delts"], dose: {"reps": 100, "note": "movimientos cortos de brazos (10 respiraciones)"}, min: 2,
      steps: ["Boca arriba, piernas arriba con las rodillas dobladas en 90° y la pelota entre ellas. Cabeza apoyada.", "Brazos estirados a los lados, a unos 10 cm del suelo.", "Mueve los brazos arriba y abajo, corto y rápido, sin soltar la pelota."],
      breath: "5 movimientos tomando aire, 5 botándolo. Eso es 1 respiración.", easier: "Haz 50 movimientos, o deja los pies apoyados en el suelo." },
    { tool: 'bigball', pos: 'stand', id: 'pil_bb_squat', name: "Sentadilla con pelota al frente", area: "Muslos y glúteos", primary: [], secondary: ["front_delts", "abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Pelota grande entre las manos, delante del pecho.", "Baja llevando la cadera atrás.", "Sube apretando los glúteos."],
      breath: "Toma aire al bajar. Bota el aire al subir.", easier: "Baja solo la mitad." },
    { tool: 'bigball', pos: 'sit', id: 'pil_bb_march', name: "Marcha sentada en la pelota", area: "Abdomen y equilibrio", primary: ["abs"], secondary: [], dose: {"reps": 10, "note": "con cada pie, alternando"}, min: 1.5,
      steps: ["Siéntate en el centro de la pelota, espalda derecha, pies apoyados al ancho de la cadera. Que alguien esté cerca la primera vez.", "Levanta un pie unos 15 cm.", "Bájalo lento y cambia. El tronco queda quieto."],
      breath: "Respira parejo, sin aguantar el aire.", easier: "Levanta solo el talón, o pon la pelota contra una pared." },
    { tool: 'bigball', pos: 'kneel', id: 'pil_bb_reach', name: "Rodar la pelota adelante", area: "Espalda y hombros", primary: [], secondary: ["lats", "abs"], dose: {"reps": 8}, min: 1.5,
      steps: ["De rodillas en la colchoneta, manos sobre la pelota.", "Rueda la pelota adelante hasta estirar los brazos. La cadera va un poco hacia atrás.", "Vuelve lento."],
      breath: "Bota el aire al ir adelante. Toma aire al volver.", easier: "Rueda la pelota solo unos 15 cm." },
    { tool: 'bigball', pos: 'floor', id: 'pil_bb_bridge', name: "Puente con los pies en la pelota", area: "Glúteos y parte de atrás de los muslos", primary: [], secondary: ["abs"], dose: {"reps": 8}, min: 1.5,
      steps: ["Boca arriba, talones sobre la pelota, brazos apoyados a los lados.", "Aprieta los glúteos y sube la cadera.", "Baja lento. La pelota casi no se mueve."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Apoya las pantorrillas completas en la pelota." },
    { tool: 'ring', pos: 'stand', id: 'pil_rg_chest', name: "Apretar el aro al frente", area: "Pecho y brazos", primary: ["chest"], secondary: ["front_delts"], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Aro entre las palmas, a la altura del pecho, codos un poco doblados.", "Aprieta el aro 2 segundos.", "Suelta lento. Los hombros no suben hacia las orejas."],
      breath: "Bota el aire al apretar. Toma aire al soltar.", easier: "Aprieta más suave." },
    { tool: 'ring', pos: 'stand', id: 'pil_rg_over', name: "Apretar el aro arriba", area: "Hombros y brazos", primary: ["front_delts"], secondary: ["chest", "triceps"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Aro entre las palmas, brazos arriba de la cabeza y un poco adelante.", "Aprieta el aro 2 segundos.", "Suelta lento. La espalda baja no se arquea."],
      breath: "Bota el aire al apretar. Toma aire al soltar.", easier: "Pon el aro a la altura de la frente." },
    { tool: 'ring', pos: 'floor', id: 'pil_rg_bridge', name: "Puente con aro", area: "Glúteos y muslos por dentro", primary: [], secondary: ["abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["Boca arriba, rodillas dobladas, pies apoyados. Aro entre las rodillas.", "Sube la cadera y aprieta el aro.", "Baja lento sin que el aro se caiga."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Aprieta el aro sin subir la cadera." },
    { tool: 'ring', pos: 'floor', id: 'pil_rg_legs', name: "Aro entre las piernas", area: "Muslos por dentro y abdomen", primary: ["abs"], secondary: [], dose: {"reps": 10}, min: 1.5,
      steps: ["Boca arriba, piernas estiradas hacia el techo, aro entre las piernas, justo bajo los pies.", "Aprieta el aro 2 segundos.", "Suelta lento. La espalda baja no se despega de la colchoneta."],
      breath: "Bota el aire al apretar. Toma aire al soltar.", easier: "Dobla las rodillas y pon el aro entre ellas." },
    { tool: 'weights', pos: 'stand', id: 'pil_wt_lateral', name: "Brazos al lado con mancuernas", area: "Hombros", primary: ["front_delts", "rear_delts"], secondary: ["traps"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Una mancuerna en cada mano, brazos al lado del cuerpo.", "Sube los brazos hacia los lados hasta la altura de los hombros.", "Baja lento."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Sube solo hasta la mitad, o sin peso." },
    { tool: 'weights', pos: 'stand', id: 'pil_wt_curl', name: "Bíceps con mancuernas", area: "Bíceps", primary: ["biceps"], secondary: ["forearms"], dose: {"reps": 12}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Una mancuerna en cada mano, palmas hacia adelante.", "Dobla los codos y sube las mancuernas hasta los hombros.", "Baja lento. Los codos quedan pegados al cuerpo."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Sube un brazo a la vez." },
    { tool: 'weights', pos: 'stand', id: 'pil_wt_squat', name: "Sentadilla subiendo los brazos", area: "Muslos, glúteos y hombros", primary: ["front_delts"], secondary: ["abs"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Una mancuerna en cada mano, brazos al lado del cuerpo.", "Baja llevando la cadera atrás y sube los brazos al frente hasta la altura de los hombros.", "Sube el cuerpo y baja los brazos."],
      breath: "Toma aire al bajar. Bota el aire al subir.", easier: "Deja los brazos abajo." },
    { tool: 'weights', pos: 'stand', id: 'pil_wt_row', name: "Remo con mancuernas", area: "Espalda", primary: ["mid_back", "lats"], secondary: ["biceps", "rear_delts"], dose: {"reps": 10}, min: 1.5,
      steps: ["De pie, pies al ancho de la cadera. Dobla un poco las rodillas e inclina el tronco adelante con la espalda recta.", "Lleva los codos hacia atrás, pegados al cuerpo.", "Baja lento hasta estirar los brazos."],
      breath: "Bota el aire al subir. Toma aire al bajar.", easier: "Inclina menos el tronco." },
    { tool: 'weights', pos: 'floor', id: 'pil_wt_fly', name: "Abrir los brazos acostada", area: "Pecho", primary: ["chest"], secondary: ["front_delts"], dose: {"reps": 10}, min: 1.5,
      steps: ["Boca arriba, rodillas dobladas, pies apoyados. Mancuernas sobre el pecho, codos apenas doblados.", "Abre los brazos hacia los lados hasta que casi toquen el suelo.", "Vuelve a juntarlas sobre el pecho."],
      breath: "Toma aire al abrir. Bota el aire al cerrar.", easier: "Abre solo hasta la mitad." },
  ].map(ex => ({ tool: 'mat', ...ex, img: `img/pilates/${ex.id}`, bodyweight: true }));
  const BY_ID = Object.fromEntries(EXERCISES.map(e => [e.id, e]));

  // Implementos: se marcan los que hay ese día y la clase se arma con ellos. check: qué revisar antes de usarlo.
  const TOOLS = {
    bar: { name: 'Barra suelta', what: 'Barra o palo de 1 a 4 kg.', check: 'Revisa que tengas espacio libre arriba y a los lados.' },
    elastic: { name: 'Barra con elásticos', what: 'Barra con 2 elásticos para los pies.', check: 'Revisa que los elásticos no tengan grietas y que los enganches estén cerrados.' },
    barre: { name: 'Barra en la pared', what: 'Barra fija a la altura de la cadera.', check: 'Tira de la barra antes de apoyarte: no debe moverse.' },
    band: { name: 'Banda elástica', what: 'Cinta larga o elástico cerrado.', check: 'Revisa que no tenga grietas ni cortes.' },
    ball: { name: 'Pelota chica', what: 'Unos 25 cm.', check: 'Tiene que quedar un poco blanda.' },
    bigball: { name: 'Pelota grande', what: 'Unos 65 cm, para sentarse.', check: 'Úsala sobre la colchoneta o un piso que no resbale, lejos de muebles.' },
    ring: { name: 'Aro', what: 'Aro flexible de unos 38 cm.', check: 'Las almohadillas van contra las palmas o las piernas.' },
    weights: { name: 'Mancuernas', what: 'De 0,5 a 2 kg cada una.', check: 'Empieza con las más livianas.' },
  };
  const CLASSES = {
    suave: { name: 'Clase corta', goal: 'Para empezar.', withTools: 6 },
    completa: { name: 'Clase completa', goal: 'Cuando la corta ya salga cómoda.', withTools: 12 },
  };
  const POS = ['stand', 'sit', 'kneel', 'floor'];
  const byTool = tool => EXERCISES.filter(e => e.tool === tool).map(e => e.id);

  /* Ejercicios de una clase. Sin implementos: los de colchoneta. Con implementos: respiración, luego los
     elegidos (uno de cada implemento por vuelta) y al final la postura del niño.
     turn = clases ya hechas: cada clase parte de otro ejercicio, para que no salgan siempre los mismos. */
  function build(key, tools, turn = 0) {
    const mat = EXERCISES.filter(e => e.tool === 'mat' && (key === 'completa' || e.suave)).map(e => e.id);
    if (!tools.length) return mat;
    const lists = tools.map(t => { const ids = byTool(t), k = turn % ids.length; return [...ids.slice(k), ...ids.slice(0, k)]; });
    const picked = [];
    const longest = Math.max(...lists.map(l => l.length));
    for (let i = 0; i < longest; i++) for (const l of lists) if (l[i] && picked.length < CLASSES[key].withTools) picked.push(l[i]);
    // Con pocos ejercicios del implemento, la clase completa se rellena con colchoneta.
    const fill = mat.filter(id => !['pil_breath', 'pil_child'].includes(id));
    while (picked.length < CLASSES[key].withTools && fill.length) picked.push(fill.shift());
    const rank = id => { const e = BY_ID[id]; return e.tool === 'mat' ? POS.length : POS.indexOf(e.pos); };
    return ['pil_breath', ...picked.sort((a, b) => rank(a) - rank(b)), 'pil_child'];
  }

  const find = id => BY_ID[id] || null;
  const minutes = ids => Math.round(ids.reduce((sum, id) => sum + BY_ID[id].min, 0));

  /* Estado guardado: active = { key, ids, i, date } o null · history = [{ key, date, minutes }] · tools = implementos marcados */
  const empty = () => ({ active: null, history: [], tools: [] });
  const validDate = d => !Number.isNaN(Date.parse(d));
  function clean(raw) {
    if (!raw || typeof raw !== 'object') return empty();
    const a = raw.active;
    // Las clases a medias guardadas con la 3.13 no traen ids: eran las de colchoneta.
    const ids = a && CLASSES[a.key] ? (Array.isArray(a.ids) ? a.ids : build(a.key, [])) : [];
    const ok = ids.length > 0 && ids.every(id => BY_ID[id]) && Number.isInteger(a.i) && a.i >= 0 && a.i < ids.length && validDate(a.date);
    return {
      active: ok ? { key: a.key, ids, i: a.i, date: a.date } : null,
      history: Array.isArray(raw.history) ? raw.history.filter(h => h && CLASSES[h.key] && validDate(h.date)).map(({ key, date, minutes: m }) => ({ key, date, minutes: Number(m) || 0 })) : [],
      tools: Array.isArray(raw.tools) ? Object.keys(TOOLS).filter(t => raw.tools.includes(t)) : [],
    };
  }

  function toggleTool(p, tool) {
    if (!TOOLS[tool]) throw new Error(`Implemento desconocido: ${tool}`);
    p.tools = Object.keys(TOOLS).filter(t => (t === tool) !== p.tools.includes(t));
  }
  const planned = (p, key) => build(key, p.tools, p.history.length);
  function start(p, key, now = Date.now()) {
    if (!CLASSES[key]) throw new Error(`Clase de pilates desconocida: ${key}`);
    p.active = { key, ids: planned(p, key), i: 0, date: new Date(now).toISOString() };
  }
  const current = p => p.active && BY_ID[p.active.ids[p.active.i]];
  // Avanza (1) o retrocede (-1). Después del último queda guardada. Devuelve true si terminó.
  function move(p, n, now = Date.now()) {
    const { key, ids, i, date } = p.active;
    if (i + n < ids.length) { p.active.i = Math.max(0, i + n); return false; }
    p.history.push({ key, date: new Date(now).toISOString(), minutes: Math.max(1, Math.round((now - Date.parse(date)) / 60000)) });
    p.active = null;
    return true;
  }
  const doseText = ex => ex.dose.seconds ? `${ex.dose.seconds} segundos` : `${ex.dose.reps} ${ex.dose.reps === 1 ? 'vez' : ex.dose.reps === 100 ? '' : 'veces'}`.trim() + (ex.dose.note ? ` ${ex.dose.note}` : '');

  return { EXERCISES, CLASSES, TOOLS, byTool, build, planned, toggleTool, find, minutes, empty, clean, start, current, move, doseText };
})();
