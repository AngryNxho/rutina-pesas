/* Pilates en colchoneta: datos y lógica. No comparte nada con los niveles, pesos ni descansos de la rutina.
   Todo se hace con la cabeza apoyada o mirando al suelo: es la versión para principiantes.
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
  ].map(ex => ({ ...ex, img: `img/pilates/${ex.id}`, bodyweight: true }));
  const BY_ID = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
  const CLASSES = {
    suave: { name: 'Clase corta', goal: 'Para empezar.', ids: EXERCISES.filter(e => e.suave).map(e => e.id) },
    completa: { name: 'Clase completa', goal: 'Cuando la corta ya salga cómoda.', ids: EXERCISES.map(e => e.id) },
  };

  const find = id => BY_ID[id] || null;
  const minutes = key => Math.round(CLASSES[key].ids.reduce((sum, id) => sum + BY_ID[id].min, 0));

  /* Estado guardado: active = { key, i, date } o null · history = [{ key, date, minutes }] */
  const empty = () => ({ active: null, history: [] });
  const validDate = d => !Number.isNaN(Date.parse(d));
  function clean(raw) {
    if (!raw || typeof raw !== 'object') return empty();
    const a = raw.active;
    const ok = a && CLASSES[a.key] && Number.isInteger(a.i) && a.i >= 0 && a.i < CLASSES[a.key].ids.length && validDate(a.date);
    return {
      active: ok ? { key: a.key, i: a.i, date: a.date } : null,
      history: Array.isArray(raw.history) ? raw.history.filter(h => h && CLASSES[h.key] && validDate(h.date)).map(({ key, date, minutes: m }) => ({ key, date, minutes: Number(m) || 0 })) : [],
    };
  }

  function start(p, key, now = Date.now()) {
    if (!CLASSES[key]) throw new Error(`Clase de pilates desconocida: ${key}`);
    p.active = { key, i: 0, date: new Date(now).toISOString() };
  }
  const current = p => p.active && BY_ID[CLASSES[p.active.key].ids[p.active.i]];
  // Avanza (1) o retrocede (-1). Después del último queda guardada. Devuelve true si terminó.
  function move(p, n, now = Date.now()) {
    const { key, i, date } = p.active;
    if (i + n < CLASSES[key].ids.length) { p.active.i = Math.max(0, i + n); return false; }
    p.history.push({ key, date: new Date(now).toISOString(), minutes: Math.max(1, Math.round((now - Date.parse(date)) / 60000)) });
    p.active = null;
    return true;
  }
  const doseText = ex => ex.dose.seconds ? `${ex.dose.seconds} segundos` : `${ex.dose.reps} ${ex.dose.reps === 1 ? 'vez' : ex.id === 'pil_hundred' ? '' : 'veces'}`.trim() + (ex.dose.note ? ` ${ex.dose.note}` : '');

  return { EXERCISES, CLASSES, find, minutes, empty, clean, start, current, move, doseText };
})();
