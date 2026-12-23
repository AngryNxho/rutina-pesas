/* Rutina de pesas — lógica pura (sin DOM).
   Todo lo que decide la app vive acá: biblioteca de ejercicios, niveles, qué sesión toca,
   peso sugerido, evaluación al terminar y cuándo se sube de nivel.
   La interfaz (ui.js) solo llama a estas funciones; al pasar la app al celular, este
   archivo se reutiliza casi tal cual.

   Fotos: img/<id>-0.jpg (inicio) y -1.jpg (final), de free-exercise-db (Unlicense).
   primary / secondary: ids de músculos definidos en body.js. */

const Logic = (() => {
  const STORAGE_KEY = 'rutinaPesas.v1';
  const DAY_MS = 24 * 60 * 60 * 1000;

  /* ---------- equipo de la máquina ----------
     Cada ejercicio dice qué parte usa. En Ajustes se puede apagar una parte si la máquina
     no la tiene; la app cambia ese ejercicio por otro del mismo grupo. */
  const EQUIPMENT = {
    press: 'Brazos del press de pecho',
    shoulderPress: 'Press de hombros',
    pecdeck: 'Mariposa (pec deck)',
    high: 'Polea alta',
    low: 'Polea baja',
    tower: 'Torre (fondos y elevar rodillas)',
    pullbar: 'Barra de dominadas (tu máquina no trae)',
    rope: 'Cuerda (para el cable)',
    handle: 'Manilla de una mano (D)',
    barbell: 'Barra larga con discos',
    dumbbell: 'Mancuernas',
    kettlebell: 'Pesa rusa de 12 kg',
    wheel: 'Rueda abdominal',
  };

  /* ---------- cómo armar la máquina para cada ejercicio ----------
     Fuentes: fotos de la máquina (BH G152X, 2026-12-21), su adhesivo de ejercicios y el
     manual oficial del modelo (piezas 70 selector de mariposa, 71 pasador y 136 perilla del asiento).
     station: dónde se hace · attach: qué se engancha al cable · body: cómo se pone el cuerpo, en orden.
     arms: qué hacen los brazos del press (push = avanzan juntos, selector afuera · fly = se cierran,
     selector puesto). confirm + check: algo que las fuentes no aclaran y hay que mirar en la máquina.
     Alturas pensadas para 1,71 m: se describen respecto al cuerpo. */
  const ATTACH = {
    bar: 'Barra larga', short: 'Barra corta', rope: 'Cuerda', handle: 'Manilla de una mano', none: 'Nada',
  };
  const STATIONS = {
    press: 'Brazos del press', pecdeck: 'Mariposa', high: 'Polea alta', low: 'Polea baja', tower: 'Torre', pullbar: 'Barra de dominadas', floor: 'Sin máquina',
    barbell: 'Barra larga', dumbbell: 'Mancuernas', kettlebell: 'Pesa rusa', wheel: 'Rueda abdominal',
  };
  /* Partes de la máquina, en el orden de "Mi máquina".
     known: visto en las fotos o en el manual · view: qué pieza enfoca el dibujo 3D · photo: recorte de su foto. */
  const MACHINE_PARTS = [
    { key: 'high', station: 'high', name: 'Polea alta', what: 'Bola azul y mosquetón arriba. Ahí se engancha la barra. Los dos ganchos de la punta son para guardar la barra larga.', known: true, view: 'high', photo: 'high' },
    { key: 'low', station: 'low', name: 'Polea baja', what: 'Bola azul al pie del poste. Viene enganchada a la cadena de los rodillos de piernas: suelta la cadena y engancha ahí la barra.', known: true, view: 'low', photo: 'low' },
    { key: 'press', station: 'press', name: 'Brazos del press', what: 'Tomas las manillas horizontales y empujas. El selector va afuera.', known: true, view: 'press', photo: 'arms' },
    { key: 'pecdeck', station: 'pecdeck', name: 'Mariposa', what: 'Los mismos brazos, con el selector puesto: empujas los cojines negros y se cierran al frente.', known: true, view: 'pecdeck', photo: 'arms' },
    { key: 'tower', station: 'tower', name: 'Torre', what: 'Al costado derecho: respaldo, apoyabrazos y manillas. Elevación de rodillas y fondos.', known: true, view: 'tower', photo: 'tower' },
    { key: 'shoulderPress', station: 'press', name: 'Press de hombros', what: 'Ni el manual ni el adhesivo lo traen: los brazos solo empujan hacia adelante. Se puede hacer con las mancuernas, sentado en la máquina.', known: false },
    { key: 'pullbar', station: 'pullbar', name: 'Barra de dominadas', what: 'La BH G152X no trae. No te cuelgues del brazo de la polea alta: no está hecho para eso.', known: false },
    { key: 'rope', attach: 'rope', name: 'Cuerda', what: 'Se engancha al mosquetón. No aparece en tus fotos.', known: false },
    { key: 'handle', attach: 'handle', name: 'Manilla de una mano', what: 'Para tirar con un brazo. No aparece en tus fotos.', known: false },
  ];
  // Piezas que se ajustan (no son estaciones): qué hacen y cómo se mueven.
  const MACHINE_CONTROLS = [
    { key: 'sel', name: 'Selector press / mariposa', what: 'Pasador curvo detrás del logo BH. Puesto: los brazos se cierran (mariposa). Afuera: los brazos avanzan (press).', view: 'sel', photo: 'sel' },
    { key: 'pin', name: 'Pasador de pesas', what: 'Entra de frente en la placa. Gíralo hasta que la manija quede hacia abajo: así queda trabado.', view: 'pin', photo: 'stack' },
    { key: 'knob', name: 'Altura del asiento', what: 'Perilla negra bajo el respaldo: se gira hacia la izquierda para sacarla. El asiento tiene 2 alturas.', view: 'knob', photo: 'knob' },
    { key: 'seat', name: 'Asiento plegable', what: 'Saca la varilla del asiento, levántalo y vuelve a meterla para que no se caiga. Arriba, el cable de abajo queda libre. La varilla sale en el manual; en tus fotos no se alcanza a ver.', view: 'seat', draw: 'seatpin_find' },
  ];
  const REFERENCE_MACHINE = 'BH G152X';
  /* Pesos de la torre de tu máquina (adhesivo de la torre: A = 8 kg … H = 67 kg, y 3 más sin letra).
     No suben de a lo mismo: el pasador solo puede ir en estos pesos. */
  const STACK = [8, 16, 25, 33, 42, 50, 59, 67, 75, 85, 100];
  const STACK_KG = STACK[STACK.length - 1];
  // Letra de la placa en el adhesivo (A = 8 kg … K = 100 kg). null si el peso no está en la torre.
  const plateLetter = kg => { const i = STACK.indexOf(Number(kg)); return i < 0 ? null : 'ABCDEFGHIJK'[i]; };
  // Posición del peso más cercano de una lista de pesos (empate → el más liviano).
  function stackIndex(kg, ladder = STACK) {
    let best = 0;
    ladder.forEach((w, i) => { if (Math.abs(w - kg) < Math.abs(ladder[best] - kg)) best = i; });
    return best;
  }
  /* Mover n pasos en una lista de pesos (la torre o lo que se arma con los discos); n negativo = menos.
     Sin peso: empieza en el primero. Si el peso no está en la lista (dato viejo), el primer paso
     lleva al inmediatamente más pesado (o más liviano). */
  function stackMove(kg, n, ladder = STACK) {
    if (kg == null || kg === '' || !(Number(kg) > 0)) return n > 0 ? ladder[0] : 0;
    const v = Number(kg);
    const last = ladder.length - 1;
    let i;
    if (n > 0) { i = ladder.findIndex(w => w > v); if (i < 0) return ladder[last]; i += n - 1; }
    else if (n < 0) { i = ladder.findLastIndex(w => w < v); if (i < 0) return ladder[0]; i += n + 1; }
    else i = stackIndex(v, ladder);
    return ladder[Math.max(0, Math.min(last, i))];
  }

  /* ---------- pesos libres ----------
     Lo que se ve en las fotos del 2026-12-21. kg null = el peso no se lee en la foto: se anota en
     "Pesos libres" y hasta entonces ese disco no se usa. Para barra y mango vacíos se usa un estimado.
     n = cuántos discos hay de ese tipo. */
  const GEAR_DEFAULT = {
    bar: null, handle: null, hex: 6, kettlebell: 12,
    plates: { iron: { kg: 4, n: 6 }, plastic: { kg: null, n: 8 }, small: { kg: null, n: 3 } },
  };
  const GEAR_ESTIMATE = { bar: 7, handle: 2 };
  const PLATE_NAMES = { iron: 'Fierro grande', plastic: 'Plástico con 6 hoyos', small: 'Fierro chico' };
  const FREE_GEAR = ['barbell', 'dumbbell', 'kettlebell', 'wheel'];
  const MAX_PER_SIDE = { barbell: 4, dumbbell: 3 };
  const round1 = x => Math.round(x * 10) / 10;

  function cleanGear(raw) {
    const g = structuredClone(GEAR_DEFAULT);
    if (!raw || typeof raw !== 'object') return g;
    const num = (v, fallback) => v === null ? null : Number(v) > 0 ? Number(v) : fallback;
    for (const k of ['bar', 'handle', 'hex', 'kettlebell']) if (k in raw) g[k] = num(raw[k], g[k]);
    for (const k of Object.keys(g.plates)) {
      const p = raw.plates && raw.plates[k];
      if (p) g.plates[k] = { kg: num(p.kg, g.plates[k].kg), n: Math.max(0, Math.floor(Number(p.n)) || 0) };
    }
    return g;
  }
  // Cuántos pesos faltan por anotar.
  const gearPending = state => {
    const g = state.settings.gear;
    return ['bar', 'handle'].filter(k => g[k] == null).length + Object.values(g.plates).filter(p => p.n > 0 && p.kg == null).length;
  };

  /* Todo lo que se puede armar para un ejercicio, de menos a más peso: { kg, side, fixed }.
     side = discos de UN lado, del tope hacia afuera (clave de PLATE_NAMES). fixed = pieza que no se arma.
     Los dos lados llevan lo mismo; con dos mancuernas, cada disco se necesita 4 veces.
     kg = barra completa, o cada mancuerna. */
  const gearOf = ex => ex.gear || ex.equip;   // gear: pesas que usa un ejercicio que se hace sentado en la máquina
  function loadsFor(state, exId) {
    const ex = BY_ID[exId], g = state.settings.gear, kind = gearOf(ex);
    if (kind === 'kettlebell') return [{ kg: g.kettlebell || GEAR_DEFAULT.kettlebell, side: [], fixed: true }];
    if (kind !== 'barbell' && kind !== 'dumbbell') return null;
    const base = kind === 'barbell' ? g.bar ?? GEAR_ESTIMATE.bar : g.handle ?? GEAR_ESTIMATE.handle;
    const copies = kind === 'dumbbell' && !ex.oneArm ? 4 : 2;
    const types = Object.keys(g.plates).filter(k => g.plates[k].kg > 0).sort((a, b) => g.plates[b].kg - g.plates[a].kg);
    const best = new Map();
    const keep = option => {
      const old = best.get(option.kg);
      if (!old || option.fixed || (!old.fixed && option.side.length < old.side.length)) best.set(option.kg, option);
    };
    const combine = (i, side, sum) => {
      if (i === types.length) return keep({ kg: round1(base + 2 * sum), side, fixed: false });
      const { kg, n } = g.plates[types[i]];
      for (let c = 0; c <= Math.floor(n / copies) && side.length + c <= MAX_PER_SIDE[kind]; c++) combine(i + 1, [...side, ...Array(c).fill(types[i])], sum + c * kg);
    };
    combine(0, [], 0);
    if (kind === 'dumbbell' && g.hex) keep({ kg: g.hex, side: [], fixed: true });
    return [...best.values()].sort((a, b) => a.kg - b.kg);
  }
  // Pesos posibles de un ejercicio: los de la torre o los que se arman.
  const ladderFor = (state, exId) => { const loads = exId && loadsFor(state, exId); return loads ? loads.map(o => o.kg) : STACK; };
  // Cómo se arma un peso: la opción más cercana. exact = false si con tus discos no da justo.
  function loadFor(state, exId, kg) {
    const loads = loadsFor(state, exId);
    if (!loads) return null;
    const o = kg > 0 ? loads[stackIndex(kg, loads.map(x => x.kg))] : loads[Math.min(1, loads.length - 1)];
    return { ...o, exact: o.kg === Number(kg), kind: gearOf(BY_ID[exId]), sideKg: o.side.map(k => state.settings.gear.plates[k].kg) };
  }
  const sideText = load => load.sideKg.length ? load.sideKg.map(k => `${k} kg`).join(' + ') : 'sin discos';

  // Ejercicios de la biblioteca que usan una parte (estación o accesorio).
  function exercisesUsing(part) {
    return EXERCISES.filter(ex => part.attach ? SETUP[ex.id].attach === part.attach : ex.equip === part.key).map(ex => ex.id);
  }

  // Ejercicios marcados "por confirmar", con lo que hay que revisar.
  const toConfirm = () => Object.entries(SETUP).filter(([, v]) => v.confirm).map(([id, v]) => ({ id, check: v.check }));

  // Accesorios que se pueden apagar en Settings (las barras vienen con la máquina).
  const ATTACH_EQUIP = { rope: 'rope', handle: 'handle' };

  const GRAB_BAR = 'De pie, toma la barra con las dos manos. Siéntate bajándola contigo, de espaldas al respaldo.';
  const CURL_STANCE = 'De pie frente al asiento plegado, pies al ancho de la cadera, a un paso del poste.';
  const ROW_FLOOR = 'Siéntate en el suelo sobre la colchoneta, mirando la máquina. Pies contra el tubo de la base, rodillas un poco dobladas.';
  // nearArms: sentado en la máquina, los codos bajan cerca de los brazos del press.
  const SETUP = {
    chest_press: { station: 'press', arms: 'push', attach: 'none', height: 'Sentado, las manillas deben quedar a la mitad del pecho.', body: ['Espalda y cabeza contra el respaldo. Pies en el suelo, delante de los rodillos.'] },
    incline_pushup: { station: 'floor', attach: 'none', body: ['Busca un borde firme a la altura de tu cadera (mesa o mesón).', 'Comprueba: empuja el borde con las 2 manos y todo tu peso. No debe moverse ni resbalar.', 'Manos un poco más anchas que los hombros.'] },
    floor_pushup: { station: 'floor', attach: 'none', body: ['Manos bajo los hombros, un poco más anchas.', 'Si duele la muñeca: puños cerrados o agarradas a algo.'] },
    lat_pulldown: { station: 'high', nearArms: true, attach: 'bar', body: [GRAB_BAR, 'Pies en el suelo. Cable derecho, delante de tu cara.'] },
    close_pulldown: { station: 'high', nearArms: true, attach: 'short', body: [GRAB_BAR, 'Codos hacia adelante, no hacia los lados.'] },
    reverse_grip_pulldown: { station: 'high', nearArms: true, attach: 'bar', body: [GRAB_BAR] },
    single_arm_pulldown: { station: 'high', nearArms: true, attach: 'handle', body: ['De pie, toma la manilla. Siéntate bajándola contigo, de espaldas al respaldo.', 'La otra mano sobre el muslo.'] },
    straight_arm_pulldown: { station: 'high', attach: 'bar', alt: 'short', body: ['De pie mirando la máquina, a un paso largo de los rodillos.', 'Inclina el tronco un poco hacia adelante.'] },
    negative_pullup: { check: 'Que tengas una barra firme donde colgarte. Tu máquina no trae barra de dominadas.', station: 'pullbar', attach: 'none', confirm: true, body: ['Silla o banco firme bajo la barra de dominadas.', 'Sube con las piernas, baja en 3–5 segundos.'] },
    shoulder_press: { check: 'Que lo hagas con mancuernas: la BH G152X no trae press de hombros. El peso que se anota es el de cada mancuerna. Si antes anotaste otra cosa, corrígelo.', station: 'press', arms: null, attach: 'none', confirm: true, body: ['Siéntate de espaldas al respaldo, con una mancuerna parada en cada muslo.', 'Súbelas de a una hasta la altura del mentón. Empuja cada una con el muslo para ayudarte.'] },
    face_pull: { check: 'Que tengas cuerda. Si no, se hace con la barra larga.', station: 'high', attach: 'rope', alt: 'bar', confirm: true, body: ['De pie mirando la máquina, a dos pasos de los rodillos.', 'Un pie adelante y otro atrás, para que el peso no te tire.'] },
    upright_row: { station: 'low', attach: 'short', body: [CURL_STANCE] },
    cable_lateral_raise: { station: 'low', attach: 'handle', body: ['De pie, de lado al asiento plegado.', 'La manilla va en la mano más lejana: el cable cruza por delante del cuerpo.'] },
    seated_row: { station: 'low', attach: 'short', body: [ROW_FLOOR, 'Con los brazos estirados, el peso no debe tocar abajo. Si toca, siéntate más atrás.'] },
    wide_row: { station: 'low', attach: 'bar', body: [ROW_FLOOR] },
    single_arm_row: { station: 'low', attach: 'handle', body: [ROW_FLOOR, 'La otra mano en la rodilla. El hombro no gira.'] },
    pec_deck: { station: 'pecdeck', arms: 'fly', attach: 'none', height: 'Sentado, el centro de los cojines negros queda a la altura de tus manos con los codos doblados en 90°.', body: ['Espalda contra el respaldo. Codos a la altura del pecho, antebrazos hacia arriba.'] },
    reverse_pec_deck: { station: 'pecdeck', arms: 'push', attach: 'none', height: 'Sentado al revés, las manillas deben quedar a la altura del pecho.', body: ['Siéntate al revés, mirando el respaldo, en la punta del asiento. Una pierna a cada lado.'] },
    cable_curl: { station: 'low', attach: 'short', body: [CURL_STANCE] },
    single_arm_curl: { station: 'low', attach: 'handle', body: [CURL_STANCE] },
    reverse_curl: { station: 'low', attach: 'short', body: [CURL_STANCE] },
    rope_hammer_curl: { station: 'low', attach: 'rope', body: [CURL_STANCE] },
    wrist_curl: { station: 'low', attach: 'short', body: ['Pon una silla a un paso del asiento plegado, mirando la máquina.', 'Antebrazos sobre los muslos, muñecas fuera de las rodillas.'] },
    triceps_pushdown: { station: 'high', attach: 'short', alt: 'rope', body: ['De pie mirando la máquina, justo delante de los rodillos.', 'Codos pegados a las costillas. No se mueven.'] },
    overhead_triceps_ext: { station: 'low', attach: 'rope', body: ['De espaldas a la máquina, a un paso del asiento plegado.', 'Cuerda detrás de la cabeza, codos apuntando hacia arriba.'] },
    bench_dip: { station: 'floor', attach: 'none', body: ['Silla firme contra la pared. El asiento de la máquina no sirve: los rodillos de piernas estorban.', 'Pies en el suelo con las rodillas dobladas.'] },
    dip: { station: 'tower', attach: 'none', body: ['Párate en la punta de la torre, mirándola.', 'Sube con un salto corto hasta quedar con los brazos estirados. Rodillas dobladas hacia atrás.', 'Si no sale ninguna: haz Fondos en banco.'] },
    knee_raise: { station: 'tower', attach: 'none', body: ['Párate de espaldas al respaldo de la torre. Pon los antebrazos sobre los 2 cojines y toma los mangos negros de la punta.', 'Aprieta los antebrazos contra los cojines y levanta los pies del piso. Espalda pegada al respaldo, piernas colgando.'] },

    // Pesos libres (sin soporte ni banco: la barra siempre parte del suelo)
    bb_row: { station: 'barbell', attach: 'none', body: ['De pie con la barra, dobla un poco las rodillas. Lleva la cadera atrás hasta que el tronco quede casi horizontal.', 'Espalda recta. La barra cuelga bajo los hombros, cerca de las piernas.'] },
    bb_press: { station: 'barbell', attach: 'none', body: ['De pie con la barra en los muslos. Súbela a la altura del cuello en un solo movimiento, codos adelante.', 'Aprieta abdomen y glúteos. Techo libre: con los brazos estirados la barra llega a unos 2,1 m.'] },
    bb_curl: { station: 'barbell', attach: 'none', body: ['De pie, pies al ancho de la cadera, barra tocando los muslos.'] },
    db_floor_press: { station: 'dumbbell', attach: 'none', mat: true, body: ['Siéntate en la colchoneta con una mancuerna parada en cada muslo.', 'Acuéstate llevándolas contigo. Rodillas dobladas, pies en el suelo.'] },
    db_rear_fly: { station: 'dumbbell', attach: 'none', body: ['De pie, rodillas un poco dobladas. Lleva la cadera atrás hasta que el tronco quede casi horizontal.'] },
    db_lateral_raise: { station: 'dumbbell', attach: 'none', body: ['De pie, una mancuerna a cada lado del cuerpo.'] },
    db_hammer_curl: { station: 'dumbbell', attach: 'none', body: ['De pie, una mancuerna a cada lado, palmas hacia el cuerpo.'] },
    db_lying_triceps: { station: 'dumbbell', attach: 'none', mat: true, body: ['Acuéstate en la colchoneta con las mancuernas. Rodillas dobladas, pies en el suelo.', 'Brazos estirados hacia el techo, sobre los hombros.'] },
    kb_row: { station: 'kettlebell', attach: 'none', body: ['Pon una silla firme delante. Apoya en ella la mano libre.', 'Cadera atrás, espalda recta. La pesa cuelga bajo el hombro.'] },
    ab_wheel: { station: 'wheel', attach: 'none', mat: true, body: ['Arrodíllate en la colchoneta, mirando una pared. Manos en la rueda, bajo los hombros.', 'Al principio parte con la rueda a 50 cm de la pared: la pared la frena.'] },
  };

  /* ---------- biblioteca ----------
     slot: grupo de movimiento (en cada sesión hay uno de cada grupo)
     kind: compound (varios músculos, más peso) · accessory (un músculo) · core
     bwReps: ejercicios sin peso → rango de repeticiones propio
     sub: reemplazo preferido cuando falta su pieza (el mismo movimiento con otra cosa)
     oneArm: se hace con un brazo y luego el otro (se anota lo de un brazo) */
  const SLOTS = {
    pushH: 'Empuje de pecho', pullV: 'Jalón', pushV: 'Hombros', pullH: 'Remo',
    extra: 'Espalda alta / hombro de atrás', biceps: 'Bíceps', forearms: 'Antebrazos', triceps: 'Tríceps', core: 'Abdomen',
  };

  const EXERCISES = [
    // Empuje al frente (pecho)
    { id: 'chest_press', slot: 'pushH', kind: 'compound', equip: 'press', primary: ['chest'], secondary: ['front_delts', 'triceps'], name: 'Press de pecho', cue: 'Empuja las manillas hacia adelante. Muñeca recta, en línea con el antebrazo.' },
    { id: 'incline_pushup', slot: 'pushH', kind: 'compound', equip: 'none', bodyweight: true, bwReps: [5, 15], harder: 'Flexión en el suelo', primary: ['chest'], secondary: ['front_delts', 'triceps', 'abs'], name: 'Flexión inclinada', cue: 'Manos en el borde de una mesa o mesón firme, cuerpo recto de cabeza a talones. Si duele la muñeca: agarra el borde o usa puños.' },
    { id: 'floor_pushup', slot: 'pushH', kind: 'compound', equip: 'none', bodyweight: true, bwReps: [1, 12], primary: ['chest'], secondary: ['front_delts', 'triceps', 'abs'], name: 'Flexión en el suelo', cue: 'Manos bajo los hombros, cuerpo recto. Haz las que salgan, aunque sea 1. Si no sale ninguna, haz Flexión inclinada y anótalo igual acá.' },
    // Jalón hacia abajo (dorsal)
    { id: 'lat_pulldown', slot: 'pullV', kind: 'compound', equip: 'high', primary: ['lats'], secondary: ['biceps', 'mid_back', 'rear_delts'], name: 'Jalón al pecho', cue: 'Barra alta, agarre ancho. Bájala hasta la clavícula, sin tirar el cuerpo hacia atrás.' },
    { id: 'close_pulldown', slot: 'pullV', kind: 'compound', equip: 'high', primary: ['lats'], secondary: ['biceps', 'mid_back'], name: 'Jalón agarre cerrado', cue: 'Barra corta, manos juntas y palmas hacia adelante. Baja hasta el pecho.' },
    { id: 'reverse_grip_pulldown', slot: 'pullV', kind: 'compound', equip: 'high', primary: ['lats', 'biceps'], secondary: ['mid_back'], name: 'Jalón supino', cue: 'Barra con las palmas mirando hacia ti, manos al ancho de los hombros. Baja hasta el pecho llevando los codos hacia las costillas.' },
    { id: 'single_arm_pulldown', slot: 'pullV', kind: 'compound', equip: 'high', oneArm: true, primary: ['lats'], secondary: ['biceps', 'mid_back'], name: 'Jalón a un brazo', cue: 'Una manilla en la polea alta. Baja el codo hacia la cadera del mismo lado. Haz todas con un brazo y después el otro; anota las de un brazo.' },
    { id: 'straight_arm_pulldown', slot: 'extra', kind: 'accessory', equip: 'high', primary: ['lats'], secondary: ['triceps', 'abs'], name: 'Jalón con brazos rectos', cue: 'De pie, inclinado un poco hacia adelante. Brazos casi rectos: baja la barra desde la altura de la cara hasta los muslos.' },
    { id: 'negative_pullup', slot: 'pullV', kind: 'compound', equip: 'pullbar', bodyweight: true, bwReps: [1, 6], primary: ['lats'], secondary: ['biceps', 'mid_back'], name: 'Dominada negativa', cue: 'Súbete con un salto o un banco hasta tener el mentón sobre la barra. Baja lo más lento que puedas (3 a 5 segundos). Cada bajada cuenta 1.' },
    // Hombros
    { id: 'shoulder_press', slot: 'pushV', kind: 'compound', equip: 'shoulderPress', gear: 'dumbbell', primary: ['front_delts'], secondary: ['triceps', 'traps'], name: 'Press de hombros', cue: 'Empuja hacia arriba sin arquear la espalda.' },
    { id: 'face_pull', slot: 'extra', kind: 'accessory', equip: 'high', primary: ['rear_delts'], secondary: ['traps', 'mid_back'], name: 'Tirón a la cara', cue: 'Polea alta, de pie. Tira la cuerda hacia la frente separando las manos, codos altos.' },
    { id: 'upright_row', slot: 'pushV', kind: 'accessory', equip: 'low', primary: ['front_delts', 'traps'], secondary: ['biceps'], name: 'Remo al mentón', cue: 'Polea baja, barra. Sube la barra pegada al cuerpo hasta el pecho, codos por encima de las manos. No más arriba del pecho.' },
    { id: 'cable_lateral_raise', slot: 'pushV', kind: 'accessory', equip: 'low', oneArm: true, primary: ['front_delts', 'rear_delts'], secondary: ['traps'], name: 'Elevación lateral en polea', cue: 'Polea baja, manilla en la mano contraria a la máquina. Sube el brazo hacia el lado hasta la altura del hombro, codo apenas doblado. Anota las de un brazo.' },
    // Remo (espalda media)
    { id: 'seated_row', slot: 'pullH', kind: 'compound', equip: 'low', primary: ['mid_back'], secondary: ['lats', 'biceps', 'rear_delts'], name: 'Remo sentado', cue: 'Polea baja. Tira hacia el ombligo, espalda recta.' },
    { id: 'wide_row', slot: 'pullH', kind: 'compound', equip: 'low', primary: ['mid_back', 'rear_delts'], secondary: ['lats', 'biceps', 'traps'], name: 'Remo abierto al pecho', cue: 'Polea baja con barra, agarre ancho. Tira hacia el pecho con los codos abiertos hacia los lados.' },
    { id: 'single_arm_row', slot: 'pullH', kind: 'compound', equip: 'low', oneArm: true, primary: ['mid_back', 'lats'], secondary: ['biceps', 'rear_delts'], name: 'Remo a un brazo', cue: 'Sentado, una manilla en la polea baja. Tira el codo hacia atrás pegado al cuerpo, sin girar el tronco. Anota las de un brazo.' },
    // Extra: espalda alta / hombro de atrás (y pecho aislado como reemplazo)
    { id: 'pec_deck', slot: 'extra', kind: 'accessory', equip: 'pecdeck', primary: ['chest'], secondary: ['front_delts'], name: 'Mariposa', cue: 'Antebrazos hacia arriba, manos en los cojines negros. Empuja hasta juntarlos al frente.' },
    // El id viene de cuando era "pájaro" (la máquina no lo permite); se conserva por las sesiones guardadas.
    { id: 'reverse_pec_deck', slot: 'extra', kind: 'accessory', equip: 'pecdeck', primary: ['rear_delts', 'mid_back'], secondary: ['lats', 'biceps', 'traps'], name: 'Remo en los brazos del press', cue: 'Es el "rowing torso" del adhesivo. Sentado al revés, tira las manillas hacia ti con los codos abiertos.' },
    // Bíceps
    { id: 'cable_curl', slot: 'biceps', kind: 'accessory', equip: 'low', primary: ['biceps'], secondary: ['forearms'], name: 'Curl de bíceps en polea', cue: 'Polea baja, barra. Codos pegados al cuerpo: solo se mueve el antebrazo.' },
    { id: 'single_arm_curl', slot: 'biceps', kind: 'accessory', equip: 'low', oneArm: true, primary: ['biceps'], secondary: ['forearms'], name: 'Curl a un brazo', cue: 'Polea baja, una manilla. Gira la palma hacia arriba mientras subes. Codo quieto. Anota las de un brazo.' },
    // Antebrazo
    { id: 'reverse_curl', slot: 'forearms', kind: 'accessory', equip: 'low', primary: ['forearms'], secondary: ['biceps'], name: 'Curl invertido', cue: 'Polea baja, barra agarrada con las palmas hacia abajo. Sube como un curl, codos pegados al cuerpo. Usa menos peso que en el curl normal.' },
    { id: 'rope_hammer_curl', sub: 'db_hammer_curl', slot: 'forearms', kind: 'accessory', equip: 'low', primary: ['forearms', 'biceps'], secondary: [], name: 'Curl martillo con cuerda', cue: 'Polea baja con cuerda (o manilla estrecha), palmas mirándose. Codos quietos al lado del cuerpo.' },
    { id: 'wrist_curl', slot: 'forearms', kind: 'accessory', equip: 'low', primary: ['forearms'], secondary: [], name: 'Curl de muñeca', cue: 'Sentado frente a la polea baja, antebrazos apoyados en los muslos, palmas hacia arriba y muñecas fuera de las rodillas. Solo se mueve la muñeca: baja la barra y súbela.' },
    // Tríceps
    { id: 'triceps_pushdown', slot: 'triceps', kind: 'accessory', equip: 'high', primary: ['triceps'], secondary: [], name: 'Tríceps en polea alta', cue: 'Polea alta. Empuja la cuerda o barra hacia abajo, codos quietos.' },
    { id: 'overhead_triceps_ext', slot: 'triceps', kind: 'accessory', equip: 'low', primary: ['triceps'], secondary: [], name: 'Tríceps sobre la cabeza', cue: 'De espaldas a la polea baja, cuerda detrás de la cabeza. Estira los brazos hacia arriba y adelante; los codos no se mueven.' },
    { id: 'bench_dip', slot: 'triceps', kind: 'accessory', equip: 'none', bodyweight: true, bwReps: [5, 15], harder: 'Fondos en paralelas', primary: ['triceps'], secondary: ['chest', 'front_delts'], name: 'Fondos en banco', cue: 'Manos en el borde de una silla firme, piernas dobladas. Baja hasta que el codo quede en 90°, no más.' },
    { id: 'dip', slot: 'triceps', kind: 'compound', equip: 'tower', bodyweight: true, bwReps: [1, 10], primary: ['triceps', 'chest'], secondary: ['front_delts'], name: 'Fondos en paralelas', cue: 'Manillas de la punta de la torre. Baja hasta que el codo quede en 90° y sube. Si no sale ninguno, sube con un salto y baja lento: cada bajada cuenta 1.' },
    // Abdomen
    { id: 'knee_raise', slot: 'core', kind: 'core', equip: 'tower', bodyweight: true, bwReps: [6, 15], primary: ['abs'], secondary: ['forearms'], name: 'Elevación de rodillas', cue: 'Espalda contra el respaldo de la torre, antebrazos en los apoyos. Sube las rodillas hasta la altura de la cadera y bájalas lento, sin balancearte.' },
    // Pesos libres
    { id: 'bb_row', slot: 'pullH', kind: 'compound', equip: 'barbell', primary: ['mid_back', 'lats'], secondary: ['biceps', 'rear_delts', 'forearms'], name: 'Remo con barra', cue: 'Tronco casi horizontal y quieto. Lleva la barra al ombligo y bájala lento.' },
    { id: 'bb_press', slot: 'pushV', kind: 'compound', equip: 'barbell', primary: ['front_delts'], secondary: ['triceps', 'traps', 'abs'], name: 'Press de hombros con barra', cue: 'De pie. Empuja la barra desde el cuello hasta estirar los brazos. Mueve un poco la cabeza atrás para que pase.' },
    { id: 'bb_curl', slot: 'biceps', kind: 'accessory', equip: 'barbell', primary: ['biceps'], secondary: ['forearms'], name: 'Curl con barra', cue: 'Codos pegados al cuerpo. Sube la barra hasta el pecho sin echarte hacia atrás.' },
    { id: 'db_floor_press', slot: 'pushH', kind: 'compound', equip: 'dumbbell', primary: ['chest'], secondary: ['triceps', 'front_delts'], name: 'Press de pecho en el suelo', cue: 'Acostado en la colchoneta. Baja hasta que la parte de atrás del brazo toque el suelo y empuja hacia el techo.' },
    { id: 'db_rear_fly', slot: 'extra', kind: 'accessory', equip: 'dumbbell', primary: ['rear_delts'], secondary: ['mid_back', 'traps'], name: 'Pájaro con mancuernas', cue: 'Tronco casi horizontal. Abre los brazos hacia los lados con los codos un poco doblados.' },
    { id: 'db_lateral_raise', slot: 'pushV', kind: 'accessory', equip: 'dumbbell', primary: ['front_delts', 'rear_delts'], secondary: ['traps'], name: 'Elevación lateral con mancuernas', cue: 'Sube los brazos hacia los lados hasta la altura de los hombros. Codos apenas doblados.' },
    { id: 'db_hammer_curl', slot: 'forearms', kind: 'accessory', equip: 'dumbbell', primary: ['forearms', 'biceps'], secondary: [], name: 'Curl martillo con mancuernas', cue: 'Palmas mirándose todo el rato. Codos quietos al lado del cuerpo.' },
    { id: 'db_lying_triceps', slot: 'triceps', kind: 'accessory', equip: 'dumbbell', primary: ['triceps'], secondary: [], name: 'Tríceps acostado', cue: 'Dobla solo los codos: las mancuernas bajan a los lados de la cabeza. Vuelve a estirar.' },
    { id: 'kb_row', slot: 'pullH', kind: 'compound', equip: 'kettlebell', oneArm: true, primary: ['lats', 'mid_back'], secondary: ['biceps', 'rear_delts', 'forearms'], name: 'Remo con pesa rusa', cue: 'Una mano en la silla. Lleva la pesa a la cadera, codo pegado al cuerpo. Anota las de un brazo.' },
    { id: 'ab_wheel', slot: 'core', kind: 'core', equip: 'wheel', bodyweight: true, bwReps: [3, 10], primary: ['abs'], secondary: ['lats', 'triceps'], name: 'Rueda abdominal', cue: 'De rodillas. Rueda hacia adelante solo hasta donde la espalda baja no se hunda, y vuelve.' },
  ];
  EXERCISES.forEach(ex => { ex.img = `img/${ex.id}`; });
  const BY_ID = Object.fromEntries(EXERCISES.map(e => [e.id, e]));

  /* ---------- niveles ----------
     Cada nivel trae sus ejercicios (día A y día B se alternan) y su forma de trabajar.
     Prioridad pedida: espalda, bíceps y antebrazo. Cada sesión tiene 2–3 de espalda,
     1 de bíceps y 1 de antebrazo; pecho, hombro, tríceps y abdomen con 1 cada uno.
     Los días A y B no llevan ejercicios sin equipo (flexiones, fondos en banco): esos van en BODYWEIGHT_DAY.
     Se sube cuando se cumple levelStatus(): sesiones mínimas + 75% de los ejercicios dominados
     + sin dolor en las últimas 2 sesiones. */
  const LEVELS = [
    {
      name: 'Base', goal: 'Aprender cada movimiento con un peso cómodo.',
      plan: { compound: { sets: 2, reps: [12, 15], rest: 75 }, accessory: { sets: 2, reps: [12, 15], rest: 60 }, core: { sets: 2, rest: 60 } },
      minSessions: 6,
      days: {
        A: ['chest_press', 'lat_pulldown', 'seated_row', 'shoulder_press', 'cable_curl', 'reverse_curl', 'triceps_pushdown', 'knee_raise'],
        B: ['chest_press', 'close_pulldown', 'wide_row', 'reverse_pec_deck', 'cable_curl', 'rope_hammer_curl', 'triceps_pushdown', 'knee_raise'],
      },
    },
    {
      name: 'Volumen', goal: '3 series por ejercicio y ejercicios nuevos de espalda, bíceps y antebrazo.',
      plan: { compound: { sets: 3, reps: [10, 12], rest: 90 }, accessory: { sets: 3, reps: [12, 15], rest: 60 }, core: { sets: 3, rest: 60 } },
      minSessions: 8,
      days: {
        A: ['chest_press', 'lat_pulldown', 'seated_row', 'shoulder_press', 'cable_curl', 'wrist_curl', 'overhead_triceps_ext', 'knee_raise'],
        B: ['chest_press', 'reverse_grip_pulldown', 'wide_row', 'face_pull', 'single_arm_curl', 'rope_hammer_curl', 'triceps_pushdown', 'knee_raise'],
      },
    },
    {
      name: 'Un brazo', goal: 'Ejercicios a un brazo para emparejar los dos lados.',
      plan: { compound: { sets: 3, reps: [8, 12], rest: 90 }, accessory: { sets: 3, reps: [10, 15], rest: 60 }, core: { sets: 3, rest: 60 } },
      minSessions: 10,
      days: {
        A: ['chest_press', 'single_arm_pulldown', 'single_arm_row', 'cable_lateral_raise', 'cable_curl', 'reverse_curl', 'overhead_triceps_ext', 'knee_raise'],
        B: ['chest_press', 'lat_pulldown', 'seated_row', 'reverse_pec_deck', 'single_arm_curl', 'wrist_curl', 'triceps_pushdown', 'knee_raise'],
      },
    },
    {
      name: 'Fuerza', goal: 'Más peso y menos repeticiones en los ejercicios grandes; fondos y dominadas en la torre.',
      plan: { compound: { sets: 4, reps: [6, 10], rest: 120 }, accessory: { sets: 3, reps: [10, 12], rest: 75 }, core: { sets: 3, rest: 60 } },
      minSessions: 12,
      days: {
        A: ['chest_press', 'lat_pulldown', 'seated_row', 'shoulder_press', 'cable_curl', 'wrist_curl', 'dip', 'knee_raise'],
        B: ['chest_press', 'negative_pullup', 'single_arm_row', 'straight_arm_pulldown', 'single_arm_curl', 'rope_hammer_curl', 'overhead_triceps_ext', 'knee_raise'],
      },
    },
    {
      name: 'Avanzado', goal: 'Series pesadas de 5 a 8 en los ejercicios grandes. Desde acá se sigue subiendo peso.',
      plan: { compound: { sets: 4, reps: [5, 8], rest: 150 }, accessory: { sets: 3, reps: [10, 15], rest: 75 }, core: { sets: 3, rest: 60 } },
      minSessions: null,
      days: {
        A: ['chest_press', 'negative_pullup', 'seated_row', 'upright_row', 'cable_curl', 'reverse_curl', 'dip', 'knee_raise'],
        B: ['chest_press', 'close_pulldown', 'wide_row', 'face_pull', 'single_arm_curl', 'wrist_curl', 'triceps_pushdown', 'knee_raise'],
      },
    },
  ];

  // Rutina sin máquina: fuera de la alternancia A/B y no cuenta para subir de nivel.
  const BODYWEIGHT_DAY = ['incline_pushup', 'floor_pushup', 'bench_dip', 'knee_raise'];
  // Día con las cosas sueltas de la sala. Trabaja los mismos músculos que A y B, así que también pide
  // 48 h de descanso, pero no cambia qué día toca ni cuenta para subir de nivel.
  const FREE_DAY = ['db_floor_press', 'bb_row', 'bb_press', 'kb_row', 'db_rear_fly', 'bb_curl', 'db_hammer_curl', 'db_lying_triceps', 'ab_wheel'];
  const SIDE_DAYS = { BW: { name: 'Sin máquina', ids: BODYWEIGHT_DAY }, FREE: { name: 'Pesos libres', ids: FREE_DAY } };
  // Solo A y B alternan y cuentan para el nivel. Las demás rutinas (sin máquina, pesos libres, propias) no.
  const isMainDay = variant => variant === 'A' || variant === 'B';

  /* Rutinas propias: state.routines = [{ id: 'C:…', name, ids }]. Grupos para elegir por músculo. */
  const CUSTOM_PREFIX = 'C:';
  const isCustom = variant => String(variant).startsWith(CUSTOM_PREFIX);
  const MUSCLE_GROUPS = {
    back: { name: 'Espalda', slots: ['pullV', 'pullH', 'extra'] },
    biceps: { name: 'Bíceps', slots: ['biceps'] },
    forearms: { name: 'Antebrazos', slots: ['forearms'] },
    chest: { name: 'Pecho', slots: ['pushH'] },
    shoulders: { name: 'Hombros', slots: ['pushV'] },
    triceps: { name: 'Tríceps', slots: ['triceps'] },
    core: { name: 'Abdomen', slots: ['core'] },
  };
  const LEGACY_LABELS = { A: 'Día A', B: 'Día B', BW: 'Sin máquina' };

  /* Evaluación al terminar: cuántas repeticiones más salían en la última serie. */
  const RIR_OPTIONS = [
    { value: 0, label: '0', hint: 'no salía ni una más' },
    { value: 2, label: '1–2', hint: 'justo' },
    { value: 4, label: '3–4', hint: 'sobraba' },
    { value: 6, label: '5+', hint: 'muy liviano' },
  ];
  const EFFORT_OPTIONS = ['Fácil', 'Bien', 'Difícil', 'Demasiado'];

  const DEFAULT_SETTINGS = {
    unit: 'kg', bodyweight: null, height: null,
    baseKg: null,   // peso con que parten todos los ejercicios de la máquina (null = el sugerido)
    // Parte de la base: todo menos la barra de dominadas y la cuerda, que en el gimnasio no están.
    equip: Object.fromEntries(Object.keys(EQUIPMENT).map(k => [k, !['pullbar', 'rope'].includes(k)])),
    ropeReviewed: true,   // false o ausente = guardado anterior a la 3.15, cuando la cuerda venía encendida
    gear: GEAR_DEFAULT,
    section: 'pesas',   // qué se ve en Rutinas: pesas | pilates
  };

  /* ---------- guardado ---------- */

  function emptyState() {
    return { version: 2, settings: structuredClone(DEFAULT_SETTINGS), level: 1, levelHistory: [], history: [], active: null, pendingEval: null, deloads: [], deloadSnooze: null, skips: [], lastBackup: null, pinned: {}, routines: [], pullup: { stage: 0, log: [] }, pilates: Pilates.empty() };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      return normalize(JSON.parse(raw));
    } catch (err) {
      console.error('No se pudo leer el guardado, se parte de cero:', err);
      return emptyState();
    }
  }

  function save(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  /* Valida un estado importado o leído y lo lleva al formato actual (v2).
     Sesiones de la v1 (day 'A' | 'B' | 'BW', sin nivel) se conservan: se les agrega
     variant, label y order, y quedan como nivel 1. */
  function normalize(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.history)) {
      throw new Error('El archivo no tiene el formato de esta app (falta "history").');
    }
    const upgrade = s => {
      if (!s) return null;
      const variant = s.variant || s.day;
      return {
        ...s,
        variant,
        level: s.level || 1,
        // Las sesiones guardadas traen la etiqueta vieja (en inglés): se regenera.
        label: variant && !isCustom(variant) ? routineLabel(variant, s.level || 1) + (s.deload ? ' · Descarga' : '') : (s.label || LEGACY_LABELS[variant] || variant),
        order: (s.order || Object.keys(s.exercises)).filter(id => BY_ID[id]),
      };
    };
    const settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
    settings.equip = { ...DEFAULT_SETTINGS.equip, ...((data.settings && data.settings.equip) || {}) };
    // Se apaga una sola vez: si después la enciendes en Ajustes, queda encendida.
    if (!(data.settings && data.settings.ropeReviewed)) { settings.equip.rope = false; settings.ropeReviewed = true; }
    settings.gear = cleanGear(settings.gear);
    settings.baseKg = Number(settings.baseKg) > 0 ? Number(settings.baseKg) : null;
    if (settings.section !== 'pilates') settings.section = 'pesas';
    const level = Math.min(Math.max(Number(data.level) || 1, 1), LEVELS.length);
    return {
      version: 2,
      settings,
      level,
      levelHistory: Array.isArray(data.levelHistory) ? data.levelHistory : [],
      history: data.history.map(upgrade),
      active: upgrade(data.active),
      pendingEval: data.pendingEval || null,
      deloads: Array.isArray(data.deloads) ? data.deloads : [],
      deloadSnooze: data.deloadSnooze || null,
      skips: cleanSkips(data.skips),
      lastBackup: data.lastBackup || null,
      pinned: cleanPinned(data.pinned),
      routines: cleanRoutines(data.routines),
      pullup: cleanPullup(data.pullup),
      pilates: Pilates.clean(data.pilates),
    };
  }

  // Solo números positivos de ejercicios que existen.
  function cleanPinned(raw) {
    const out = {};
    if (raw && typeof raw === 'object') for (const [id, kg] of Object.entries(raw)) if (BY_ID[id] && Number(kg) > 0) out[id] = Number(kg);
    return out;
  }

  /* ---------- peso fijo ----------
     Un peso que dejas guardado para un ejercicio (ej. 25 kg). Cada sesión parte con ese peso
     en todas las series; las reps de cada serie se siguen anotando aparte. kg = null lo quita. */
  function pinKg(state, exId, kg) {
    if (!BY_ID[exId] || BY_ID[exId].bodyweight) return null;
    state.pinned = state.pinned || {};
    if (kg == null || kg === '' || !(Number(kg) > 0)) delete state.pinned[exId];
    else state.pinned[exId] = Number(kg);
    return state.pinned[exId] ?? null;
  }
  const pinnedKg = (state, exId) => (state.pinned && state.pinned[exId]) ?? null;
  /* Peso inicial de toda la rutina: vale para lo que usa la torre de pesas de la máquina.
     Mancuernas, barra y pesa rusa no: tienen sus propios pesos (25 kg serían 25 en cada mano). */
  const onStack = (state, exId) => !BY_ID[exId].bodyweight && !loadsFor(state, exId);
  // Peso con que parte cada serie: el fijo del ejercicio, el inicial de la rutina o el sugerido.
  const startKg = (state, exId, sug) => pinnedKg(state, exId) ?? (onStack(state, exId) ? state.settings.baseKg : null) ?? sug.kg;

  // Cambia el peso inicial. Si hay un entreno abierto, también las series sin hacer de los ejercicios sin peso fijo.
  function setBaseKg(state, kg) {
    const base = Number(kg) > 0 ? Number(kg) : null;
    state.settings.baseKg = base;
    if (base == null || !state.active) return base;
    for (const [id, log] of Object.entries(state.active.exercises)) {
      if (!onStack(state, id) || pinnedKg(state, id) != null) continue;
      log.sets.forEach(s => { if (!s.done) s.kg = base; });
      if (log.warmup && !log.warmup.done) log.warmup.kg = warmUpKg(state, base, id);
    }
    return base;
  }

  /* ---------- rutinas propias ---------- */

  const cleanIds = ids => [...new Set(Array.isArray(ids) ? ids : [])].filter(id => BY_ID[id]);
  const cleanRoutines = raw => (Array.isArray(raw) ? raw : [])
    .filter(r => r && isCustom(r.id) && cleanIds(r.ids).length)
    .map(r => ({ id: r.id, name: String(r.name || 'Mi rutina'), ids: cleanIds(r.ids) }));
  const customRoutine = (state, variant) => state.routines.find(r => r.id === variant) || null;

  // Ejercicios de los grupos elegidos que se pueden hacer con el equipo que hay.
  function exercisesInGroups(state, groups) {
    const slots = groups.flatMap(g => MUSCLE_GROUPS[g].slots);
    return EXERCISES.filter(ex => slots.includes(ex.slot) && available(state, ex)).map(ex => ex.id);
  }

  // Crea una rutina, o reemplaza la que tenga ese id.
  function saveRoutine(state, { id = null, name, ids }) {
    const clean = { id: id || CUSTOM_PREFIX + cryptoId(), name: String(name || '').trim() || 'Mi rutina', ids: cleanIds(ids) };
    if (!clean.ids.length) throw new Error('La rutina necesita al menos un ejercicio.');
    const i = state.routines.findIndex(r => r.id === clean.id);
    if (i < 0) state.routines.push(clean); else state.routines[i] = clean;
    return clean;
  }
  // Los entrenos ya hechos con esa rutina se conservan: guardan su nombre y sus ejercicios.
  function deleteRoutine(state, id) { state.routines = state.routines.filter(r => r.id !== id); }

  // Músculos principales de esos ejercicios que ya se entrenaron en las últimas 48 h.
  function tiredMuscles(state, ids, now = Date.now()) {
    const recent = state.history.filter(s => now - new Date(s.finishedAt || s.date).getTime() < RECOVERY_HOURS * 3600e3);
    const worked = new Set(recent.flatMap(s => musclesOf(doneExercises(s)).primary));
    return musclesOf(ids).primary.filter(m => worked.has(m));
  }

  // Segundos desde que empezó la sesión hasta que terminó (o hasta ahora si sigue abierta).
  function sessionSeconds(session, now = Date.now()) {
    const end = session.finishedAt ? new Date(session.finishedAt).getTime() : now;
    return Math.max(0, Math.round((end - new Date(session.date).getTime()) / 1000));
  }

  /* ---------- consultas ---------- */

  const findExercise = id => BY_ID[id] || null;
  const levelInfo = n => LEVELS[n - 1];
  const hasEquip = (state, key) => state.settings.equip[key] !== false;
  // Un ejercicio se puede hacer si la máquina tiene la parte y el accesorio (o el de reemplazo).
  function available(state, ex) {
    if (ex.equip !== 'none' && !hasEquip(state, ex.equip)) return false;
    const st = SETUP[ex.id];
    const need = st && ATTACH_EQUIP[st.attach];
    if (!need || hasEquip(state, need)) return true;
    return !!st.alt && (!ATTACH_EQUIP[st.alt] || hasEquip(state, ATTACH_EQUIP[st.alt]));
  }

  // Cómo armar la máquina: el accesorio que tienes (el principal o el de reemplazo).
  function setupFor(state, exId) {
    const st = SETUP[exId];
    if (!st) return null;
    const need = ATTACH_EQUIP[st.attach];
    const attach = need && !hasEquip(state, need) && st.alt ? st.alt : st.attach;
    return { ...st, attach, stationName: STATIONS[BY_ID[exId].gear || st.station], attachName: ATTACH[attach], altName: st.alt && attach === st.attach ? ATTACH[st.alt] : null };
  }

  // Series, repeticiones y descanso de un ejercicio en un nivel.
  function planFor(ex, level) {
    const p = LEVELS[level - 1].plan[ex.kind];
    return { sets: p.sets, reps: ex.bodyweight ? ex.bwReps : p.reps, rest: p.rest };
  }

  /* Ejercicios de una sesión. Si la máquina no tiene la parte que usa un ejercicio,
     se cambia por otro del mismo grupo (primero los de la biblioteca en orden).
     En los días A y B el reemplazo nunca es un ejercicio sin equipo. */
  function routine(state, variant, level = state.level) {
    const own = SIDE_DAYS[variant] || customRoutine(state, variant);
    if (isCustom(variant) && !own) return [];   // rutina borrada
    const ids = own ? own.ids : LEVELS[level - 1].days[variant];
    const out = [];
    for (const id of ids) {
      const ex = BY_ID[id];
      if (available(state, ex) && !out.includes(id)) { out.push(id); continue; }
      const fits = e => available(state, e) && !out.includes(e.id) && !ids.includes(e.id);
      if (ex.sub && fits(BY_ID[ex.sub])) { out.push(ex.sub); continue; }
      const alt = EXERCISES.find(e => e.slot === ex.slot && (variant === 'BW' || e.equip !== 'none') && fits(e));
      if (alt) out.push(alt.id);
    }
    return out;
  }

  function routineLabel(variant, level, state = null) {
    if (isCustom(variant)) return (state && customRoutine(state, variant) || { name: 'Mi rutina' }).name;
    return SIDE_DAYS[variant] ? SIDE_DAYS[variant].name : `Nivel ${level} · Día ${variant}`;
  }

  // Músculos de una lista de ejercicios: si es principal en alguno, cuenta como principal.
  function musclesOf(ids) {
    const primary = new Set(), secondary = new Set();
    for (const id of ids) {
      BY_ID[id].primary.forEach(m => primary.add(m));
      BY_ID[id].secondary.forEach(m => secondary.add(m));
    }
    primary.forEach(m => secondary.delete(m));
    return { primary: [...primary], secondary: [...secondary] };
  }

  /* ---------- saltar un día ----------
     skips: [{ date, type }] · type rest = ese día no se entrena, el mismo día A o B pasa para después
     type variant = no se hace el día que tocaba y toca el otro.
     No se cambia ninguna sesión guardada: las fechas y el día que toca se calculan desde acá. */
  const SKIP_TYPES = ['rest', 'variant'];
  function cleanSkips(raw) {
    return Array.isArray(raw) ? raw.filter(s => s && SKIP_TYPES.includes(s.type) && !Number.isNaN(Date.parse(s.date))).map(({ date, type }) => ({ date, type })) : [];
  }
  const sameDay = (a, b) => startOfDay(new Date(a)).getTime() === startOfDay(new Date(b)).getTime();
  const addDays = (ms, n) => { const d = startOfDay(new Date(ms)); d.setDate(d.getDate() + n); return d.getTime(); };
  const restToday = (state, now = Date.now()) => state.skips.some(s => s.type === 'rest' && sameDay(s.date, now));

  function skipDay(state, type, now = Date.now()) {
    if (!SKIP_TYPES.includes(type)) throw new Error(`Tipo de salto desconocido: ${type}`);
    if (type === 'rest' && restToday(state, now)) return;
    state.skips.push({ date: new Date(now).toISOString(), type });
  }
  // Lo último que saltaste, si fue hoy y no entrenaste después: es lo único que se puede deshacer.
  function undoableSkip(state, now = Date.now()) {
    const s = state.skips[state.skips.length - 1];
    const last = state.history[state.history.length - 1];
    return s && sameDay(s.date, now) && !(last && last.date > s.date) ? s : null;
  }
  function undoSkip(state, now = Date.now()) { if (undoableSkip(state, now)) state.skips.pop(); }

  // Día que toca: alterna A/B desde el último hecho; cada "pasar al otro día" posterior lo cambia. Los días aparte no cuentan.
  function nextVariant(state) {
    const last = state.history.findLast(s => s.variant === 'A' || s.variant === 'B');
    const skipped = state.skips.filter(s => s.type === 'variant' && (!last || s.date > last.date)).length;
    const base = last && last.variant === 'A' ? 1 : 0;
    return 'AB'[(base + skipped) % 2];
  }

  /* Próximos entrenos: [{ date (ms, inicio del día), variant }]. El primero es hoy, o el día en que se cumplen
     las 48 h, o mañana si hoy se descansa. Después, uno cada 2 días. */
  function upcoming(state, now = Date.now(), n = 4) {
    const { readyAt } = recovery(state, now);
    let first = startOfDay(new Date(Math.max(now, readyAt || 0))).getTime();
    if (restToday(state, now) && sameDay(first, now)) first = addDays(now, 1);
    const start = 'AB'.indexOf(nextVariant(state));
    return Array.from({ length: n }, (_, i) => ({ date: addDays(first, i * RECOVERY_HOURS / 24), variant: 'AB'[(start + i) % 2] }));
  }

  // Semana 1 = los primeros 7 días desde la primera sesión.
  function weekNumber(state, now = Date.now()) {
    const first = state.history[0] || state.active;
    if (!first) return 1;
    const start = startOfDay(new Date(first.date)).getTime();
    return Math.floor((startOfDay(new Date(now)).getTime() - start) / (7 * DAY_MS)) + 1;
  }

  // Última sesión terminada donde ese ejercicio tuvo al menos una serie hecha.
  function lastLog(state, exId) {
    for (let i = state.history.length - 1; i >= 0; i--) {
      if (state.history[i].deload) continue;
      const log = state.history[i].exercises[exId];
      if (log && !log.skipped && log.sets.some(s => s.done)) return { session: state.history[i], log };
    }
    return null;
  }

  /* ---------- peso sugerido ----------
     Máquina (doble progresión: primero repeticiones, después peso):
     - dolor la vez anterior                         → una placa menos
     - todas las series al máximo del rango          → una placa más (dos si sobraban 5+)
     - alguna serie bajo el mínimo del rango         → una placa menos
     - sobraban 5+ pero no llegó al máximo           → mismo peso, más repeticiones
     - si no                                          → mismo peso */
  // Con 14 días o más sin hacer un ejercicio se pierde algo de fuerza: se vuelve con un peso menos.
  const BREAK_DAYS = 14;

  function suggest(state, exId, level = state.level, now = Date.now()) {
    const ex = BY_ID[exId];
    const plan = planFor(ex, level);
    const [low, top] = plan.reps;
    const prev = lastLog(state, exId);

    if (!prev) {
      if (ex.bodyweight) return { kg: null, reps: low, change: 'new', reason: `Primera vez: meta de ${low} por serie. Si salen más, anota las que hiciste.` };
      return { kg: null, reps: top, change: 'new', reason: `Primera vez: elige un peso con el que llegues a ${top} y te sobren unas 2.` };
    }

    const done = prev.log.sets.filter(s => s.done);
    const rir = prev.log.rir;
    if (ex.bodyweight) return suggestBodyweight(ex, prev.log, done, plan);
    const base = done[0].kg;
    const ladder = ladderFor(state, exId);
    const steps = loadsFor(state, exId) ? ['un paso', 'dos pasos'] : ['una placa', 'dos placas'];
    const down = stackMove(base, -1, ladder);

    if (prev.log.pain) return { kg: down, reps: top, change: 'down', reason: `La vez pasada marcaste dolor → ${down < base ? `${steps[0]} menos (${base} → ${down})` : 'mismo peso, es el menor que hay. Haz menos repeticiones'}.` };
    const daysOff = Math.floor((now - new Date(prev.session.date).getTime()) / DAY_MS);
    if (daysOff >= BREAK_DAYS) return { kg: down, reps: low, change: down < base ? 'down' : 'same', reason: `Llevas ${daysOff} días sin hacerlo → ${down < base ? `${steps[0]} menos para volver (${base} → ${down})` : 'mismo peso, es el menor que hay'}. Meta: ${low} o más.` };
    if (done.length >= plan.sets && done.every(s => s.reps >= top && s.kg >= base)) {
      const plates = rir != null && rir >= 6 ? 2 : 1;
      const next = stackMove(base, plates, ladder);
      const did = `Hiciste ${done.length}×${top} con ${base}${plates === 2 ? ' y sobraban 5 o más' : ''}`;
      if (next <= base) return { kg: base, reps: top, change: 'same', reason: `${did}. No hay más peso: baja en 3 segundos para que cueste más.` };
      return { kg: next, reps: low, change: 'up', reason: `${did} → ${steps[plates - 1]} más (${base} → ${next}). Meta: ${low} o más.` };
    }
    if (done.some(s => s.reps < low)) return { kg: down, reps: low, change: 'down', reason: `Alguna serie quedó bajo ${low} reps → ${down < base ? `${steps[0]} menos (${base} → ${down})` : 'mismo peso, es el menor que hay'}.` };
    if (rir != null && rir >= 6) return { kg: base, reps: top, change: 'same', reason: `Sobraban 5 o más → mismo peso, pero sigue cada serie hasta que te queden 1 o 2. Meta: ${top}.` };
    const target = Math.min(top, Math.min(...done.map(s => s.reps)) + 1);
    return { kg: base, reps: target, change: 'same', reason: `Mismo peso (${base}). Meta: ${target} en todas las series.` };
  }

  /* Sin peso: se progresa por repeticiones.
     - dolor                       → misma meta, versión más fácil
     - todas las series al máximo  → versión más difícil (o bajar más lento)
     - si no                        → meta = serie más baja + 1 (+2 si sobraban 5+) */
  function suggestBodyweight(ex, log, done, plan) {
    const top = plan.reps[1];
    const lowest = Math.min(...done.map(s => s.reps));
    if (log.pain) return { kg: null, reps: lowest, change: 'down', reason: `La vez pasada marcaste dolor → misma meta (${lowest}) con una versión más fácil.` };
    if (done.length >= plan.sets && lowest >= top) {
      const reason = ex.harder ? `Hiciste ${done.length}×${top} → ya puedes pasar a "${ex.harder}".` : `Hiciste ${done.length}×${top} → baja más lento (3 segundos) para que cueste más.`;
      return { kg: null, reps: top, change: 'up', reason };
    }
    const target = Math.min(top, lowest + (log.rir != null && log.rir >= 6 ? 2 : 1));
    return { kg: null, reps: target, change: target > lowest ? 'up' : 'same', reason: `Tu serie más baja fue ${lowest} → meta de ${target} por serie.` };
  }

  /* ---------- sesión activa ---------- */

  // Registro vacío de un ejercicio, con el peso y las repeticiones sugeridas.
  function newLog(state, id, level, { deload = false, warmup = false } = {}) {
    const sug = suggest(state, id, level);
    const kg = startKg(state, id, sug);
    const plan = planFor(BY_ID[id], level);
    // Semana de descarga: la mitad de las series (redondeado hacia arriba), mismo peso.
    const sets = deload ? Math.ceil(plan.sets / 2) : plan.sets;
    const log = {
      pain: false, skipped: false, rir: null,
      sets: Array.from({ length: sets }, () => ({ kg, reps: sug.reps ?? plan.reps[1], done: false, at: null })),
    };
    if (warmup) log.warmup = { kg: warmUpKg(state, kg, id), reps: WARMUP_REPS, done: false };
    return log;
  }

  // Suma un ejercicio al final de la sesión en curso.
  function addExercise(state, id) {
    const s = state.active;
    if (!s || !BY_ID[id] || s.order.includes(id)) throw new Error('No se puede agregar ese ejercicio.');
    s.exercises[id] = newLog(state, id, s.level, { deload: s.deload });
    s.order.push(id);
    return s.exercises[id];
  }
  // Lo que se puede sumar: primero los pesos libres.
  function addable(state) {
    const inSession = state.active ? state.active.order : [];
    const free = ex => FREE_GEAR.includes(ex.equip);
    return EXERCISES.filter(ex => available(state, ex) && !inSession.includes(ex.id)).sort((a, b) => free(b) - free(a)).map(ex => ex.id);
  }

  function startSession(state, variant, now = Date.now()) {
    const level = state.level;
    const order = routine(state, variant, level);
    const deload = !!activeDeload(state, now);
    const warmId = warmUpExercise(order);
    const exercises = Object.fromEntries(order.map(id => [id, newLog(state, id, level, { deload, warmup: id === warmId })]));
    state.active = {
      id: cryptoId(), date: new Date(now).toISOString(), level, variant, label: routineLabel(variant, level, state) + (deload ? ' · Descarga' : ''),
      week: weekNumber(state, now), order, exercises, restEndAt: null, deload,
      bodyweight: state.settings.bodyweight || null,
    };
    return state.active;
  }

  /* ---------- calentamiento ----------
     1 serie de 10 con la mitad del peso, antes del primer ejercicio grande con máquina.
     Prepara codos y muñecas. Va aparte de log.sets: no cuenta para el peso sugerido,
     el avance ni el nivel. */
  const WARMUP_REPS = 10;
  const WARMUP_REST = 45;

  function warmUpExercise(order) {
    return order.find(id => BY_ID[id].kind === 'compound' && !BY_ID[id].bodyweight) || null;
  }

  // Mitad del peso de trabajo, redondeada hacia abajo a un peso que se pueda poner (mínimo el primero).
  function warmUpKg(state, workKg, exId) {
    if (workKg == null || workKg === '') return null;
    const half = Number(workKg) / 2;
    const ladder = ladderFor(state, exId);
    return ladder.findLast(w => w <= half) ?? ladder[0];
  }

  function updateSet(state, exId, index, patch) {
    const set = state.active.exercises[exId].sets[index];
    Object.assign(set, patch);
    if ('done' in patch) set.at = patch.done ? new Date().toISOString() : null;
    // Al cambiar el peso de una serie, las siguientes que no están hechas copian ese peso.
    const log = state.active.exercises[exId];
    if ('kg' in patch) log.sets.slice(index + 1).forEach(s => { if (!s.done) s.kg = patch.kg; });
    if ('kg' in patch && index === 0 && log.warmup && !log.warmup.done) log.warmup.kg = warmUpKg(state, patch.kg, exId);
    return set;
  }

  function updateWarmUp(state, exId, patch) {
    const w = state.active.exercises[exId].warmup;
    if (!w) return null;
    Object.assign(w, patch);
    return w;
  }

  /* Marcar y desmarcar una serie (which = número) o el calentamiento (which = 'warmup'), con su descanso.
     Desmarcar corta el descanso de esa serie. Si se vuelve a marcar en menos de 15 s fue un error:
     sigue el descanso original. Pasado ese tiempo la serie se hizo de nuevo y el descanso parte de cero. */
  const REMARK_MS = 15000;
  const restKey = (exId, which) => `${exId}:${which}`;
  function setDone(state, exId, which, done) {
    return which === 'warmup' ? updateWarmUp(state, exId, { done }) : updateSet(state, exId, which, { done });
  }

  function markDone(state, exId, which, now = Date.now()) {
    const s = state.active, key = restKey(exId, which), undone = s.undone;
    const mistake = !!undone && undone.key === key && now - undone.when <= REMARK_MS;
    const set = setDone(state, exId, which, true);
    if (which !== 'warmup') set.at = mistake ? undone.at : new Date(now).toISOString();
    const seconds = which === 'warmup' ? WARMUP_REST : planFor(BY_ID[exId], s.level).rest;
    s.restEndAt = mistake ? undone.restEndAt : now + seconds * 1000;
    s.restTotal = mistake ? undone.restTotal : seconds;
    s.restFor = key;
    s.undone = null;
    return set;
  }

  function unmarkDone(state, exId, which, now = Date.now()) {
    const s = state.active, key = restKey(exId, which);
    const { at = null } = which === 'warmup' ? {} : s.exercises[exId].sets[which];
    s.undone = null;
    if (s.restFor === key) {
      s.undone = { key, when: now, at, restEndAt: s.restEndAt, restTotal: s.restTotal };
      s.restEndAt = null;
    }
    return setDone(state, exId, which, false);
  }

  function addSet(state, exId) {
    const sets = state.active.exercises[exId].sets;
    const last = sets[sets.length - 1];
    sets.push({ kg: last ? last.kg : null, reps: last ? last.reps : 10, done: false, at: null });
  }

  /* ---------- técnica: cómo saber si lo haces bien ----------
     feel: dónde lo tienes que sentir · errors: [error, corrección] (los 2 más comunes)
     tempo: segundos para subir (fase de fuerza) y para bajar (fase lenta). */
  const TEMPO_DEFAULT = { up: 1, down: 2 };
  const FORM = {
    chest_press: { feel: 'En el pecho. Los tríceps ayudan al final.', errors: [['Los hombros suben hacia las orejas.', 'Bájalos y pega la espalda al respaldo.'], ['Codos abiertos a la altura de los hombros.', 'Llévalos más abajo, en diagonal hacia atrás.']] },
    incline_pushup: { feel: 'Pecho y tríceps, con el abdomen firme.', errors: [['La cadera se cae o queda arriba.', 'Aprieta glúteos y abdomen: línea recta de cabeza a talones.'], ['Bajas solo un poco.', 'Baja hasta que el pecho casi toque el borde.']] },
    floor_pushup: { feel: 'Pecho y tríceps, con el abdomen firme.', errors: [['La cadera se cae.', 'Aprieta glúteos y abdomen: línea recta de cabeza a talones.'], ['Codos abiertos en T.', 'Apúntalos hacia atrás en diagonal.']] },
    lat_pulldown: { feel: 'En los costados de la espalda, bajo las axilas. No en los brazos.', errors: [['Tiras el cuerpo hacia atrás para bajar la barra.', 'Baja el peso. Inclínate solo un poco.'], ['Llevas la barra detrás de la nuca.', 'Siempre por delante, hasta la clavícula.']] },
    close_pulldown: { feel: 'Costados de la espalda, más abajo que en el jalón abierto.', errors: [['Tiras solo con los brazos.', 'Piensa en llevar los codos hacia las costillas.'], ['Los hombros suben al estirar.', 'Primero baja los hombros, después tira.']] },
    reverse_grip_pulldown: { feel: 'Dorsal y bíceps.', errors: [['Las muñecas se doblan hacia atrás.', 'Muñecas rectas, en línea con el antebrazo.'], ['Rebotas arriba.', 'Sube controlado hasta estirar los brazos.']] },
    single_arm_pulldown: { feel: 'Costado de la espalda del lado que tira.', errors: [['Giras el torso para ayudar.', 'Torso quieto, mirando al frente.'], ['El brazo no se estira arriba.', 'Estíralo completo antes de cada repetición.']] },
    straight_arm_pulldown: { feel: 'Dorsal, sin que trabajen los bíceps ni los tríceps.', errors: [['Doblas los codos y empujas.', 'Codos casi rectos y fijos todo el rato.'], ['Te balanceas.', 'Baja el peso. Cuerpo quieto.']] },
    negative_pullup: { tempo: { up: 1, down: 4 }, feel: 'Toda la espalda y los bíceps mientras bajas.', errors: [['Te dejas caer.', 'Cuenta 4 segundos de bajada.'], ['Abajo cuelgas sin tensión.', 'Hombros apretados hacia abajo hasta el final.']] },
    shoulder_press: { feel: 'Hombros, adelante y al lado.', errors: [['Arqueas la espalda baja.', 'Espalda pegada al respaldo, abdomen apretado.'], ['Bajas poco.', 'Baja hasta que las manos queden a la altura del mentón.']] },
    face_pull: { feel: 'Parte de atrás de los hombros y entre los omóplatos.', errors: [['Tiras hacia el pecho con los codos bajos.', 'Codos altos, a la altura de los hombros.'], ['Tiras con la espalda baja.', 'Peso liviano y movimiento lento.']] },
    upright_row: { feel: 'Lado de los hombros y trapecio.', errors: [['Subes la barra hasta el mentón.', 'Solo hasta el pecho: más arriba molesta el hombro.'], ['Las manos suben más que los codos.', 'Los codos siempre más altos que las manos.']] },
    cable_lateral_raise: { feel: 'Lado del hombro.', errors: [['Subes el brazo más alto que el hombro.', 'Para a la altura del hombro.'], ['Te balanceas con el cuerpo.', 'Baja el peso. Torso quieto.']] },
    seated_row: { feel: 'Medio de la espalda, entre los omóplatos.', errors: [['Te tiras hacia atrás con la espalda baja.', 'Torso casi quieto. Tiran los brazos y la espalda alta.'], ['Los hombros suben hacia las orejas.', 'Hombros abajo. Al final junta los omóplatos.']] },
    wide_row: { feel: 'Parte alta de la espalda y atrás de los hombros.', errors: [['Codos pegados al cuerpo.', 'Ábrelos hacia los lados.'], ['Encorvas la espalda al estirar.', 'Pecho arriba todo el rato.']] },
    single_arm_row: { feel: 'Costado y medio de la espalda de ese lado.', errors: [['Giras el torso.', 'Hombros mirando al frente.'], ['Tiras con la mano.', 'Piensa en llevar el codo hacia atrás.']] },
    pec_deck: { feel: 'Pecho, más fuerte al juntar los brazos.', errors: [['Despegas la espalda del respaldo.', 'Espalda pegada todo el rato.'], ['Empujas solo con las manos.', 'Empuja también con los antebrazos, codos a la altura del pecho.']] },
    reverse_pec_deck: { feel: 'Atrás de los hombros y entre los omóplatos.', errors: [['Tiras echando el cuerpo hacia atrás.', 'Tronco quieto. Solo se mueven los brazos.'], ['Subes los hombros hacia las orejas.', 'Hombros abajo antes de tirar.']] },
    cable_curl: { feel: 'Bíceps.', errors: [['Los codos se van hacia adelante.', 'Codos pegados a los costados.'], ['Te balanceas con la espalda.', 'Baja el peso. Cuerpo quieto.']] },
    single_arm_curl: { feel: 'Bíceps del brazo que trabaja.', errors: [['El hombro se va hacia adelante.', 'Hombro atrás, codo pegado.'], ['Bajas a medias.', 'Estira el brazo completo abajo.']] },
    reverse_curl: { feel: 'Parte de arriba del antebrazo y bíceps.', errors: [['Las muñecas se doblan hacia abajo.', 'Muñecas rectas.'], ['Usas el mismo peso que en el curl normal.', 'Usa más o menos dos tercios de ese peso.']] },
    rope_hammer_curl: { feel: 'Bíceps y antebrazo, del lado del pulgar.', errors: [['Los codos se van hacia adelante.', 'Codos pegados a los costados.'], ['Las palmas giran.', 'Palmas mirándose todo el rato.']] },
    wrist_curl: { feel: 'Parte de abajo del antebrazo, del lado de la palma.', errors: [['Levantas el antebrazo del muslo.', 'Antebrazo apoyado: solo se mueve la muñeca.'], ['Recorrido corto.', 'Deja bajar la barra hasta los dedos y sube.']] },
    triceps_pushdown: { feel: 'Parte de atrás del brazo.', errors: [['Los codos se separan o van adelante.', 'Codos pegados al cuerpo.'], ['Te inclinas encima y empujas con el cuerpo.', 'Torso firme. Baja el peso.']] },
    overhead_triceps_ext: { feel: 'Parte de atrás del brazo, estirada.', errors: [['Los codos se abren hacia los lados.', 'Codos apuntando hacia adelante y arriba.'], ['Arqueas la espalda baja.', 'Abdomen apretado, un pie adelante.']] },
    bench_dip: { feel: 'Tríceps. El pecho ayuda.', errors: [['Bajas más que el codo en 90°.', 'Para con el codo en 90°: más abajo molesta el hombro.'], ['Te alejas del asiento.', 'Espalda cerca del borde.']] },
    dip: { feel: 'Tríceps y parte baja del pecho.', errors: [['Bajas demasiado.', 'Hasta que el brazo quede paralelo al suelo.'], ['Los hombros suben hacia las orejas.', 'Hombros abajo todo el rato.']] },
    knee_raise: { feel: 'Abdomen, la parte de abajo.', errors: [['Balanceas las piernas.', 'Sube y baja lento, sin impulso.'], ['Solo subes las rodillas.', 'Al final enrolla la pelvis hacia arriba.']] },
    bb_row: { feel: 'Medio y costados de la espalda. La espalda baja solo sostiene.', errors: [['La espalda se redondea.', 'Pecho afuera. Si no puedes, sube un poco el tronco o baja el peso.'], ['Te levantas en cada repetición.', 'Tronco quieto: solo se mueven los brazos.']] },
    bb_press: { feel: 'Hombros, con el abdomen firme.', errors: [['Arqueas la espalda baja.', 'Aprieta glúteos y abdomen. Baja el peso.'], ['La barra sube hacia adelante.', 'Súbela pegada a la cara, en línea recta.']] },
    bb_curl: { feel: 'Bíceps.', errors: [['Te echas hacia atrás para subirla.', 'Cuerpo quieto. Baja el peso.'], ['Los codos se van hacia adelante.', 'Codos pegados a los costados.']] },
    db_floor_press: { feel: 'Pecho y tríceps.', errors: [['Los codos caen de golpe al suelo.', 'Baja en 2 segundos y toca suave.'], ['Codos abiertos en línea con los hombros.', 'Llévalos en diagonal, más cerca del cuerpo.']] },
    db_rear_fly: { feel: 'Atrás de los hombros.', errors: [['Subes el tronco para ayudar.', 'Tronco quieto. Usa menos peso.'], ['Doblas mucho los codos.', 'Codos un poco doblados y fijos.']] },
    db_lateral_raise: { feel: 'Lado del hombro.', errors: [['Subes más arriba del hombro.', 'Para a la altura del hombro.'], ['Tomas impulso con las piernas.', 'Baja el peso. Cuerpo quieto.']] },
    db_hammer_curl: { feel: 'Bíceps y antebrazo, del lado del pulgar.', errors: [['Las palmas giran.', 'Palmas mirándose todo el rato.'], ['Los codos se van hacia adelante.', 'Codos pegados a los costados.']] },
    db_lying_triceps: { tempo: { up: 1, down: 3 }, feel: 'Parte de atrás del brazo.', errors: [['Se mueve todo el brazo.', 'El codo apunta al techo y no se mueve.'], ['Bajas rápido cerca de la cara.', 'Baja en 3 segundos, a los lados de la cabeza.']] },
    kb_row: { feel: 'Costado de la espalda de ese lado.', errors: [['Giras el tronco para subirla.', 'Los dos hombros a la misma altura.'], ['Tiras con la mano.', 'Lleva el codo hacia la cadera.']] },
    ab_wheel: { tempo: { up: 2, down: 3 }, feel: 'Abdomen. Si lo sientes en la espalda baja, vas muy lejos.', errors: [['La espalda baja se hunde.', 'Avanza menos y aprieta glúteos.'], ['Vuelves tirando con la cadera.', 'Vuelve tirando con el abdomen y los brazos.']] },
  };
  const formFor = id => FORM[id] ? { ...FORM[id], tempo: FORM[id].tempo || TEMPO_DEFAULT } : null;

  /* ---------- agarre y recorrido ----------
     palms: hacia dónde miran las palmas (down = abajo/al frente, up = arriba/hacia ti,
            facing = se miran entre ellas, flat = mano abierta apoyada).
     width: separación de las manos (wide = más que los hombros, shoulder = ancho de hombros,
            narrow = juntas, one = una mano).
     start / end: dónde queda la parte marcada con la línea punteada al inicio y al final.
     line: qué parte del cuerpo sigue la línea punteada en la animación (hands por defecto). */
  const GRIP_PALMS = {
    down: 'Palmas hacia abajo (ves el dorso de la mano)',
    up: 'Palmas hacia arriba (ves la palma)',
    facing: 'Palmas mirándose entre ellas',
    flat: 'Mano abierta y apoyada',
  };
  const GRIP_WIDTH = {
    wide: 'más abiertas que los hombros',
    shoulder: 'al ancho de los hombros',
    narrow: 'juntas, a un palmo',
    one: 'una sola mano',
  };
  const GRIP = {
    chest_press: { palms: 'down', width: 'shoulder', start: 'Manos a la altura del pecho, al lado del cuerpo.', end: 'Brazos estirados al frente, manos a la altura del pecho. Codos sin trabar.' },
    incline_pushup: { palms: 'flat', width: 'shoulder', line: 'shoulders', start: 'Brazos estirados, pecho arriba.', end: 'Pecho a 5 cm del borde.' },
    floor_pushup: { palms: 'flat', width: 'shoulder', line: 'shoulders', start: 'Brazos estirados.', end: 'Pecho a 5 cm del suelo.' },
    lat_pulldown: { palms: 'down', width: 'wide', start: 'Brazos estirados arriba, sin soltar los hombros.', end: 'Barra a la altura de la clavícula (arriba del pecho).' },
    close_pulldown: { palms: 'down', width: 'narrow', start: 'Brazos estirados arriba.', end: 'Barra a la altura del pecho alto, codos hacia abajo.' },
    reverse_grip_pulldown: { palms: 'up', width: 'shoulder', start: 'Brazos estirados arriba.', end: 'Barra a la altura del pecho alto.' },
    single_arm_pulldown: { palms: 'facing', width: 'one', start: 'Brazo estirado arriba.', end: 'Mano al lado del hombro, codo pegado al costado.' },
    straight_arm_pulldown: { palms: 'down', width: 'shoulder', start: 'Barra a la altura de la cabeza, brazos casi rectos.', end: 'Barra a los muslos, brazos casi rectos.' },
    negative_pullup: { palms: 'down', width: 'wide', line: 'shoulders', start: 'Mentón sobre la barra.', end: 'Brazos estirados, colgando con hombros firmes.' },
    shoulder_press: { palms: 'down', width: 'shoulder', start: 'Manos a la altura del mentón.', end: 'Brazos estirados arriba de la cabeza, codos sin trabar.' },
    face_pull: { palms: 'facing', width: 'narrow', start: 'Brazos estirados al frente, a la altura de la cara.', end: 'Manos a los lados de las orejas, codos altos.' },
    upright_row: { palms: 'down', width: 'shoulder', start: 'Barra a los muslos.', end: 'Barra a la altura del pecho. No más arriba.' },
    cable_lateral_raise: { palms: 'down', width: 'one', start: 'Mano al lado de la cadera contraria.', end: 'Mano a la altura del hombro. No más arriba.' },
    seated_row: { palms: 'down', width: 'narrow', start: 'Brazos estirados al frente, espalda recta.', end: 'Manos al ombligo, codos atrás del cuerpo.' },
    wide_row: { palms: 'down', width: 'wide', start: 'Brazos estirados al frente.', end: 'Barra a la parte baja del pecho, codos abiertos.' },
    single_arm_row: { palms: 'facing', width: 'one', start: 'Brazo estirado al frente.', end: 'Mano a la cintura, codo atrás.' },
    pec_deck: { palms: 'flat', width: 'wide', start: 'Cojines abiertos, en línea con el pecho. No más atrás.', end: 'Los dos cojines se juntan delante de la cara.' },
    reverse_pec_deck: { palms: 'down', width: 'wide', start: 'Manos adelante, en las manillas. Codos un poco doblados.', end: 'Manos al lado del pecho, codos atrás y abiertos.' },
    cable_curl: { palms: 'up', width: 'shoulder', start: 'Brazos estirados, barra a los muslos.', end: 'Barra a la altura del pecho, codos quietos.' },
    single_arm_curl: { palms: 'up', width: 'one', start: 'Brazo estirado.', end: 'Mano a la altura del hombro, codo quieto.' },
    reverse_curl: { palms: 'down', width: 'shoulder', start: 'Brazos estirados, barra a los muslos.', end: 'Barra a la altura del pecho, muñecas rectas.' },
    rope_hammer_curl: { palms: 'facing', width: 'narrow', start: 'Brazos estirados.', end: 'Manos a la altura del pecho.' },
    wrist_curl: { palms: 'up', width: 'shoulder', start: 'Barra baja hasta los dedos.', end: 'Muñecas dobladas hacia arriba, antebrazo quieto en el muslo.' },
    triceps_pushdown: { palms: 'down', width: 'narrow', start: 'Barra a la altura del pecho, codos pegados.', end: 'Brazos estirados, barra a los muslos.' },
    overhead_triceps_ext: { palms: 'facing', width: 'narrow', start: 'Manos detrás de la cabeza, codos arriba.', end: 'Brazos estirados arriba y adelante.' },
    bench_dip: { palms: 'flat', width: 'shoulder', line: 'shoulders', start: 'Brazos estirados, dedos hacia adelante.', end: 'Codos en 90°. No más abajo.' },
    dip: { palms: 'facing', width: 'shoulder', line: 'shoulders', start: 'Brazos estirados.', end: 'Brazo paralelo al suelo. No más abajo.' },
    knee_raise: { palms: 'facing', width: 'shoulder', line: 'knees', start: 'Piernas colgando.', end: 'Rodillas a la altura de la cadera o más.' },
    bb_row: { palms: 'down', width: 'shoulder', start: 'Brazos estirados, barra bajo los hombros.', end: 'Barra en el ombligo, codos atrás del cuerpo.' },
    bb_press: { palms: 'down', width: 'shoulder', start: 'Barra a la altura del cuello, antebrazos verticales.', end: 'Brazos estirados, barra sobre la cabeza.' },
    bb_curl: { palms: 'up', width: 'shoulder', start: 'Brazos estirados, barra en los muslos.', end: 'Barra a la altura del pecho, codos quietos.' },
    db_floor_press: { palms: 'down', width: 'wide', start: 'Brazos apoyados en el suelo, antebrazos hacia el techo.', end: 'Brazos estirados hacia el techo, sobre el pecho.' },
    db_rear_fly: { palms: 'facing', width: 'shoulder', start: 'Mancuernas colgando bajo los hombros.', end: 'Brazos abiertos, a la altura de los hombros.' },
    db_lateral_raise: { palms: 'facing', width: 'wide', start: 'Mancuernas al lado de los muslos.', end: 'Manos a la altura de los hombros. No más arriba.' },
    db_hammer_curl: { palms: 'facing', width: 'shoulder', start: 'Brazos estirados al lado del cuerpo.', end: 'Mancuernas a la altura del pecho, codos quietos.' },
    db_lying_triceps: { palms: 'facing', width: 'shoulder', start: 'Brazos estirados hacia el techo.', end: 'Mancuernas a los lados de la cabeza, codos hacia el techo.' },
    kb_row: { palms: 'facing', width: 'one', start: 'Brazo estirado, pesa bajo el hombro.', end: 'Pesa al lado de la cadera, codo atrás.' },
    ab_wheel: { palms: 'down', width: 'narrow', start: 'Rueda bajo los hombros.', end: 'Rueda adelante, brazos estirados y espalda recta.' },
  };
  function gripFor(id) {
    const g = GRIP[id];
    if (!g) return null;
    return { ...g, line: g.line || 'hands', palmsText: GRIP_PALMS[g.palms], widthText: GRIP_WIDTH[g.width] };
  }

  /* ---------- cambiar un ejercicio en pleno entreno ----------
     Para cuando en la máquina algo no se puede hacer: otro ejercicio del mismo grupo
     que la máquina sí permita y que no esté ya en la sesión. */
  function alternatives(state, exId) {
    const s = state.active;
    const slot = BY_ID[exId].slot;
    return EXERCISES.filter(e => e.slot === slot && e.id !== exId && available(state, e) && !(s && s.order.includes(e.id))).map(e => e.id);
  }

  function swapExercise(state, fromId, toId) {
    const s = state.active;
    const i = s.order.indexOf(fromId);
    if (i < 0 || !BY_ID[toId] || s.order.includes(toId)) throw new Error('No se puede cambiar ese ejercicio.');
    const old = s.exercises[fromId];
    const ex = BY_ID[toId];
    // El calentamiento se queda si el nuevo también es grande y con peso.
    const warmup = !!old.warmup && ex.kind === 'compound' && !ex.bodyweight;
    const log = { ...newLog(state, toId, s.level, { deload: s.deload, warmup }), swappedFrom: fromId };
    s.order[i] = toId;
    delete s.exercises[fromId];
    s.exercises[toId] = log;
    return log;
  }

  function removeSet(state, exId) {
    const sets = state.active.exercises[exId].sets;
    if (sets.length > 1 && !sets[sets.length - 1].done) sets.pop();
  }

  function progress(session) {
    let done = 0, total = 0;
    for (const log of Object.values(session.exercises)) {
      if (log.skipped) continue;
      total += log.sets.length;
      done += log.sets.filter(s => s.done).length;
    }
    return { done, total };
  }

  // Primer ejercicio (en orden de la sesión) que aún tiene series pendientes.
  function currentExerciseId(session) {
    return session.order.find(id => {
      const log = session.exercises[id];
      return !log.skipped && log.sets.some(s => !s.done);
    }) || null;
  }

  // Ejercicios con al menos una serie hecha: son los que se evalúan.
  const doneExercises = session => session.order.filter(id => {
    const log = session.exercises[id];
    return !log.skipped && log.sets.some(s => s.done);
  });

  function finishSession(state) {
    const session = state.active;
    session.finishedAt = new Date().toISOString();
    for (const k of ['restEndAt', 'restFor', 'undone']) delete session[k];
    state.history.push(session);
    state.active = null;
    state.pendingEval = session.id;
    return session;
  }

  /* Guarda la evaluación: rir = { exId: 0|2|4|6 }, effort = índice de EFFORT_OPTIONS.
     Devuelve el estado del nivel antes y después, para mostrar qué cambió. */
  function evaluateSession(state, sessionId, { rir = {}, effort = null } = {}) {
    const session = state.history.find(s => s.id === sessionId);
    if (!session) throw new Error('No se encontró la sesión a evaluar.');
    const before = levelStatus(state, { excludeId: sessionId });
    for (const [id, value] of Object.entries(rir)) if (session.exercises[id]) session.exercises[id].rir = value;
    session.effort = effort;
    session.evaluated = true;
    state.pendingEval = null;
    return { session, before, after: levelStatus(state) };
  }

  function skipEvaluation(state) { state.pendingEval = null; }

  /* ---------- nivel ---------- */

  /* Un ejercicio está dominado en un nivel si se hizo al menos 2 veces en ese nivel y:
     - en las 2 últimas llegó al máximo del rango en todas las series, sin dolor y no al fallo
       (le sobraba ≥1; si sube de peso entre medio, cuenta la última con el peso nuevo), o
     - ya subió 2 placas o más desde la primera vez en ese nivel (máquina). */
  function mastery(state, exId, level, sessions) {
    const ex = BY_ID[exId];
    const plan = planFor(ex, level);
    const logs = sessions.map(s => s.exercises[exId]).filter(l => l && !l.skipped && l.sets.some(x => x.done));
    if (!logs.length) return { done: false, tried: false };
    if (logs.length < 2) return { done: false, tried: true };
    const good = log => {
      const sets = log.sets.filter(x => x.done);
      const atTop = sets.length >= plan.sets && sets.every(x => x.reps >= plan.reps[1]);
      return !log.pain && atTop && (log.rir == null || log.rir >= 2);
    };
    const last = logs[logs.length - 1];
    const firstKg = logs[0].sets.find(x => x.done).kg;
    const ladder = ladderFor(state, exId);
    const gained = !ex.bodyweight && stackIndex(last.sets.find(x => x.done).kg, ladder) - stackIndex(firstKg, ladder) >= 2;
    return { done: !last.pain && ((good(last) && good(logs[logs.length - 2])) || gained), tried: true };
  }

  function levelStatus(state, { excludeId = null } = {}) {
    const level = state.level;
    const info = LEVELS[level - 1];
    const since = levelStart(state);
    const sessions = state.history.filter(s => s.level === level && isMainDay(s.variant) && !s.deload && s.id !== excludeId && s.date >= since);
    const ids = [...new Set([...routine(state, 'A', level), ...routine(state, 'B', level)])];
    const exercises = ids.map(id => ({ id, ...mastery(state, id, level, sessions) }));
    const mastered = exercises.filter(e => e.done).length;
    const needMastered = Math.ceil(ids.length * 0.75);
    const recentPain = sessions.slice(-2).some(s => Object.values(s.exercises).some(l => l.pain));
    const isMax = info.minSessions == null;
    const ready = !isMax && sessions.length >= info.minSessions && mastered >= needMastered && !recentPain;
    return {
      level, name: info.name, goal: info.goal, isMax,
      sessions: sessions.length, needSessions: info.minSessions,
      mastered, needMastered, exercises, recentPain, ready,
    };
  }

  // Fecha desde la que cuentan las sesiones del nivel actual (si se bajó y volvió a subir, cuenta desde la última vez).
  function levelStart(state) {
    for (let i = state.levelHistory.length - 1; i >= 0; i--) {
      if (state.levelHistory[i].to === state.level) return state.levelHistory[i].date;
    }
    return '';
  }

  function setLevel(state, to, reason) {
    to = Math.min(Math.max(to, 1), LEVELS.length);
    if (to === state.level) return;
    state.levelHistory.push({ date: new Date().toISOString(), from: state.level, to, reason });
    state.level = to;
  }

  // Ejercicios que aparecen en el siguiente nivel y no en el actual.
  function newInNextLevel(state) {
    if (state.level >= LEVELS.length) return [];
    const now = new Set([...routine(state, 'A'), ...routine(state, 'B')]);
    const next = [...routine(state, 'A', state.level + 1), ...routine(state, 'B', state.level + 1)];
    return [...new Set(next)].filter(id => !now.has(id));
  }

  /* ---------- números para seguir el progreso ---------- */

  function sessionVolume(session) {
    let kg = 0;
    for (const log of Object.values(session.exercises)) {
      for (const s of log.sets) if (s.done && s.kg) kg += s.kg * s.reps;
    }
    return kg;
  }

  /* Fuerza estimada (1 repetición máxima, fórmula de Epley: kg × (1 + reps / 30)).
     Son kg de la máquina: sirven para compararte contigo mismo, no con pesas libres. */
  function estimatedMax(log) {
    const sets = log.sets.filter(s => s.done && s.kg);
    if (!sets.length) return null;
    return Math.round(Math.max(...sets.map(s => s.kg * (1 + s.reps / 30))));
  }

  // Ejercicios principales de cada grupo, para la tabla de fuerza.
  const STRENGTH_LIFTS = ['chest_press', 'lat_pulldown', 'seated_row', 'shoulder_press'];

  function strengthTable(state) {
    return STRENGTH_LIFTS.filter(id => available(state, BY_ID[id])).map(id => {
      const points = state.history.map(s => s.exercises[id]).filter(l => l && !l.skipped).map(estimatedMax).filter(v => v != null);
      return { id, first: points[0] ?? null, last: points[points.length - 1] ?? null, count: points.length };
    });
  }

  // Puntos para el gráfico de un ejercicio: peso de la primera serie hecha por sesión.
  function trend(state, exId) {
    return state.history
      .map(s => ({ date: s.date, log: s.exercises[exId] }))
      .filter(p => p.log && !p.log.skipped && p.log.sets.some(s => s.done))
      .map(p => {
        const done = p.log.sets.filter(s => s.done);
        const reps = done.map(s => s.reps);
        // value = lo que se grafica: kg en máquina, serie más baja en ejercicios sin peso
        return { date: p.date, kg: done[0].kg, reps, value: BY_ID[exId].bodyweight ? Math.min(...reps) : done[0].kg };
      });
  }

  /* ---------- resumen para exportar ---------- */

  const setText = (ex, s) => ex.bodyweight ? `${s.reps}` : `${s.kg ?? '?'}×${s.reps}`;
  const setsText = (ex, log) => log.sets.filter(s => s.done).map(s => setText(ex, s)).join(' · ');

  // Compara dos veces del mismo ejercicio: fuerza estimada, o la serie más baja si es sin peso.
  function compareLogs(ex, before, after) {
    const score = log => ex.bodyweight ? Math.min(...log.sets.filter(s => s.done).map(s => s.reps)) : estimatedMax(log);
    const a = score(before), b = score(after);
    return a == null || b == null ? null : b > a ? 'up' : b < a ? 'down' : 'same';
  }

  /* Primera y última vez de cada ejercicio hecho. change compara la fuerza estimada
     (o la serie más baja, si es sin peso). Con una sola vez no hay comparación: null. */
  function exerciseProgress(state) {
    return EXERCISES.map(ex => {
      const logs = state.history.map(s => s.exercises[ex.id]).filter(l => l && !l.skipped && l.sets.some(x => x.done));
      if (!logs.length) return null;
      const first = logs[0], last = logs[logs.length - 1];
      const change = logs.length < 2 ? null : compareLogs(ex, first, last);
      return { id: ex.id, name: ex.name, count: logs.length, first: setsText(ex, first), last: setsText(ex, last), change };
    }).filter(Boolean);
  }

  /* Análisis de un entreno, comparado con la vez anterior de cada ejercicio.
     rows = [{ key, label, text }], solo las que tienen algo que decir. */
  function sessionAnalysis(state, session) {
    const { unit } = state.settings;
    const index = state.history.findIndex(s => s.id === session.id);
    const earlier = state.history.slice(0, index).reverse();
    const ids = doneExercises(session);
    const { done, total } = progress(session);
    const kg = Math.round(sessionVolume(session));
    const list = items => items.join(', ');
    const names = (keep, note = () => '') => list(ids.filter(keep).map(id => BY_ID[id].name + note(id)));

    const setsIn = slots => ids.filter(id => slots.includes(BY_ID[id].slot)).reduce((n, id) => n + session.exercises[id].sets.filter(s => s.done).length, 0);
    const groups = Object.values(MUSCLE_GROUPS).map(g => ({ name: g.name, sets: setsIn(g.slots) })).filter(g => g.sets).sort((a, b) => b.sets - a.sets);

    const change = { up: [], same: [], down: [], first: [] };
    for (const id of ids) {
      const ex = BY_ID[id], log = session.exercises[id];
      const prev = earlier.map(s => !s.deload && s.exercises[id]).find(l => l && !l.skipped && l.sets.some(s => s.done));
      const result = prev ? compareLogs(ex, prev, log) : 'first';
      if (result) change[result].push(result === 'up' || result === 'down' ? `${ex.name} (${setsText(ex, prev)} → ${setsText(ex, log)})` : ex.name);
    }
    const missed = session.order.filter(id => session.exercises[id] && !ids.includes(id)).map(id => BY_ID[id].name);
    const twin = earlier.find(s => s.variant === session.variant && !s.deload);
    const diff = twin && !session.deload ? kg - Math.round(sessionVolume(twin)) : null;
    // La recomendación es para lo que viene: solo tiene sentido en el último entreno de cada ejercicio.
    const next = ids.filter(id => (lastLog(state, id) || {}).session === session).map(id => ({ id, sug: suggest(state, id) })).filter(n => n.sug.change === 'up' && n.sug.kg != null);

    const rows = [
      ['worked', 'Trabajaste', list(groups.map(g => `${g.name} (${g.sets} serie${g.sets === 1 ? '' : 's'})`))],
      ['total', 'Peso total', kg ? `${kg} ${unit}${diff == null ? '' : diff === 0 ? ', igual que la vez anterior de esta rutina' : `, ${Math.abs(diff)} ${diff > 0 ? 'más' : 'menos'} que la vez anterior de esta rutina`}` : ''],
      ['up', 'Subiste en', list(change.up)],
      ['down', 'Bajaste en', list(change.down)],
      ['same', 'Igual en', list(change.same)],
      ['first', 'Primera vez', change.first.length === ids.length ? 'Todos los ejercicios. Desde el próximo entreno se puede comparar.' : list(change.first)],
      ['missed', 'No hiciste', list(missed)],
      ['easy', 'Te sobró', names(id => session.exercises[id].rir >= 4, id => ` (${RIR_OPTIONS.find(o => o.value === session.exercises[id].rir).label} reps)`)],
      ['limit', 'Al límite', names(id => session.exercises[id].rir === 0)],
      ['pain', 'Con dolor', names(id => session.exercises[id].pain)],
      ['next', 'La próxima vez', next.length ? `Sube el peso en ${list(next.map(n => `${BY_ID[n.id].name} (a ${n.sug.kg} ${unit})`))}` : ''],
    ].filter(r => r[2]).map(([key, label, text]) => ({ key, label, text }));
    return { done, total, exercises: ids.length, muscles: musclesOf(ids), rows };
  }

  function sessionLines(state, session) {
    const { unit } = state.settings;
    const day = new Date(session.date).toLocaleDateString('sv-SE');   // aaaa-mm-dd, en hora local
    const head = [
      day, session.label,
      session.finishedAt && `${Math.round(sessionSeconds(session) / 60)} min`,
      `${Math.round(sessionVolume(session))} ${unit} levantados`,
      session.effort != null && `esfuerzo: ${EFFORT_OPTIONS[session.effort].toLowerCase()}`,
    ].filter(Boolean).join(' | ');
    const rows = session.order.filter(id => session.exercises[id]).map(id => {
      const ex = BY_ID[id], log = session.exercises[id];
      const rir = RIR_OPTIONS.find(o => o.value === log.rir);
      const done = log.sets.filter(s => s.done).length;
      const text = log.skipped ? 'saltado' : !done ? 'no hecho' : [
        setsText(ex, log),
        done < log.sets.length && `${done} de ${log.sets.length} series`,
        rir && `sobraban ${rir.label}`,
        log.pain && 'con dolor',
      ].filter(Boolean).join(' | ');
      const from = BY_ID[log.swappedFrom];
      return `- ${ex.name}${from ? ` (en vez de ${from.name})` : ''}: ${text}`;
    });
    const analysis = sessionAnalysis(state, session).rows.map(r => `${r.label}: ${r.text}`);
    return [head, ...analysis, 'Series:', ...rows].join('\n');
  }

  // Todo el historial en texto, para pegarlo en un chat. El entreno más nuevo va primero.
  function summaryText(state) {
    const { unit } = state.settings;
    const word = { up: 'subió', down: 'bajó', same: 'igual' };
    const progress = exerciseProgress(state).map(p =>
      `- ${p.name}: ${p.count === 1 ? `${p.last} | 1 vez` : `${p.first} → ${p.last} | ${p.count} veces${p.change ? ` | ${word[p.change]}` : ''}`}`);
    return [
      `RESUMEN DE PESAS\nNivel ${state.level} (${levelInfo(state.level).name}) | entrenos: ${state.history.length}\nCada serie es peso en ${unit} × repeticiones. Sin peso: solo repeticiones.`,
      `PROGRESO (primera vez → última vez)\n${progress.join('\n')}`,
      `ENTRENOS\n${state.history.slice().reverse().map(s => sessionLines(state, s)).join('\n\n')}`,
    ].join('\n\n');
  }

  /* ---------- descanso entre sesiones ----------
     El músculo se recupera y crece en las ~48 h después de entrenarlo. A y B trabajan
     los mismos músculos, así que entre dos sesiones cualquiera tienen que pasar 48 h. */
  const RECOVERY_HOURS = 48;

  function recovery(state, now = Date.now()) {
    const last = state.history[state.history.length - 1];
    if (!last) return { lastAt: null, readyAt: null, resting: false, hoursLeft: 0, hoursSince: null };
    const lastAt = new Date(last.finishedAt || last.date).getTime();
    const readyAt = lastAt + RECOVERY_HOURS * 3600e3;
    return {
      lastAt, readyAt, resting: now < readyAt,
      hoursLeft: Math.max(0, Math.ceil((readyAt - now) / 3600e3)),
      hoursSince: Math.floor((now - lastAt) / 3600e3),
    };
  }

  /* Comparación de los días A y B por grupo: qué ejercicio hace cada día.
     same = mismo ejercicio en los dos días. */
  function compareDays(state, level = state.level) {
    const a = routine(state, 'A', level), b = routine(state, 'B', level);
    const bySlot = ids => Object.fromEntries(ids.map(id => [BY_ID[id].slot, id]));
    const ma = bySlot(a), mb = bySlot(b);
    return Object.keys(SLOTS).filter(k => ma[k] || mb[k]).map(slot => ({
      slot, name: SLOTS[slot], a: ma[slot] || null, b: mb[slot] || null, same: ma[slot] === mb[slot],
    }));
  }

  /* ---------- semana de descarga ----------
     Una semana con la mitad de las series y el mismo peso, para que el cuerpo
     se ponga al día. Se sugiere si:
     - pasaron 7 semanas o más desde el inicio o la última descarga (con 12+ sesiones), o
     - rindió menos en 2 sesiones seguidas (la mitad o más de sus ejercicios bajaron
       la fuerza estimada respecto a la vez anterior). */
  const DELOAD_WEEKS = 7;
  const DELOAD_DAYS = 7;

  function activeDeload(state, now = Date.now()) {
    const d = state.deloads[state.deloads.length - 1];
    return d && !d.endedAt && now < new Date(d.end).getTime() ? d : null;
  }

  // ¿Esta sesión rindió menos que la anterior en la mitad o más de los ejercicios comparables?
  function sessionDropped(state, index) {
    const s = state.history[index];
    let compared = 0, down = 0;
    for (const id of s.order) {
      const log = s.exercises[id];
      if (!log || log.skipped || BY_ID[id].bodyweight) continue;
      const now = estimatedMax(log);
      if (now == null) continue;
      let prev = null;
      for (let j = index - 1; j >= 0 && prev == null; j--) {
        const h = state.history[j];
        if (h.deload) continue;
        const l = h.exercises[id];
        if (l && !l.skipped) prev = estimatedMax(l);
      }
      if (prev == null) continue;
      compared++;
      if (now < prev) down++;
    }
    return compared >= 3 && down * 2 >= compared;
  }

  function deloadStatus(state, now = Date.now()) {
    const active = activeDeload(state, now);
    if (active) return { active, suggested: false, reason: null };
    const real = state.history.filter(s => !s.deload && isMainDay(s.variant));
    const lastDeload = state.deloads[state.deloads.length - 1];
    const deloadEnd = lastDeload && (lastDeload.endedAt || lastDeload.end);
    // Una pausa de 7 días o más ya descansó el cuerpo: el conteo parte en la sesión siguiente a la última pausa.
    const isBreak = (from, to) => new Date(to).getTime() - new Date(from).getTime() >= DELOAD_DAYS * DAY_MS;
    const back = real.findLast((s, i) => i > 0 && isBreak(real[i - 1].date, s.date));
    const afterBreak = back && !(deloadEnd && deloadEnd > back.date) ? back.date : null;
    const sinceDate = afterBreak || deloadEnd || (real[0] && real[0].date);
    if (!sinceDate || (real.length && isBreak(real[real.length - 1].date, new Date(now)))) return { active: null, suggested: false, reason: null };
    const snoozed = state.deloadSnooze && now < new Date(state.deloadSnooze).getTime();
    const weeks = Math.floor((now - new Date(sinceDate).getTime()) / (7 * DAY_MS));
    const sessionsSince = real.filter(s => s.date >= sinceDate).length;

    let reason = null;
    const idx = [];
    for (let i = state.history.length - 1; i >= 0 && idx.length < 2; i--) {
      const s = state.history[i];
      if (!s.deload && isMainDay(s.variant)) idx.push(i);
    }
    // Después de una descarga solo cuentan las sesiones posteriores a su fin.
    const after = i => sinceDate === deloadEnd ? state.history[i].date > sinceDate : state.history[i].date >= sinceDate;
    if (idx.length === 2 && idx.every(after) && idx.every(i => sessionDropped(state, i))) reason = 'drop';
    else if (weeks >= DELOAD_WEEKS && sessionsSince >= 12) reason = 'weeks';
    return { active: null, suggested: !!reason && !snoozed, reason, weeks, sessionsSince };
  }

  function startDeload(state, reason, now = Date.now()) {
    state.deloads.push({ start: new Date(now).toISOString(), end: new Date(now + DELOAD_DAYS * DAY_MS).toISOString(), reason });
    state.deloadSnooze = null;
  }

  function endDeload(state, now = Date.now()) {
    const d = activeDeload(state, now);
    if (d) d.endedAt = new Date(now).toISOString();
  }

  // "Not now": no volver a sugerirla por 7 días.
  function snoozeDeload(state, now = Date.now()) {
    state.deloadSnooze = new Date(now + 7 * DAY_MS).toISOString();
  }

  /* ---------- respaldo automático ---------- */
  const BACKUP_EVERY = 5;
  // Toca respaldar cuando hay 5 sesiones más que en el último respaldo.
  const backupDue = state => state.history.length > 0 && state.history.length - ((state.lastBackup && state.lastBackup.sessions) || 0) >= BACKUP_EVERY;

  /* ---------- utilidades ---------- */

  function startOfDay(d) { const c = new Date(d); c.setHours(0, 0, 0, 0); return c; }
  function cryptoId() { return (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()); }

  // Poner los discos en la barra o en las 2 mancuernas (o tomar las que vienen con peso fijo).
  function loadSteps(load, add) {
    const bar = load.kind === 'barbell';
    const loadPhoto = bar ? 'barend' : 'dbload', nutPhoto = bar ? 'nut' : 'dbload';
    const ends = bar ? 'las 2 puntas' : 'las 4 puntas (2 en cada mancuerna)';
    if (!load.fixed) {
      add('load', `Saca la tuerca de ${ends}. Mírala desde la punta y gírala hacia la izquierda hasta que salga. Si ya hay discos puestos, sácalos.`, nutPhoto, 0);
      if (load.side.length) {
        add('load', `Mete en una punta: ${sideText(load)}. ${load.side.length > 1 ? 'En ese orden, el primero queda más adentro. ' : ''}La punta pasa por el agujero del disco. Empújalo hasta que choque con el tope de metal.`, loadPhoto);
        add('load', `Haz lo mismo en ${bar ? 'la otra punta' : 'las otras 3 puntas'}: ${sideText(load)}. Comprueba: los dos lados tienen los mismos discos. Total: ${load.kg} kg${bar ? '' : ' cada mancuerna'}.`, loadPhoto, 1);
        add('collar', 'Pon la tuerca y gírala hacia la derecha hasta que toque el disco. Después apriétala fuerte con la mano.', nutPhoto);
        add('collar', `Comprueba en ${ends}: mueve el disco con la mano. No debe correrse ni sonar. Repite esta revisión antes de cada serie.`, nutPhoto, 1);
      } else add('collar', `Este peso es ${bar ? 'la barra sola' : 'el mango solo'}, sin discos. Vuelve a poner las tuercas y apriétalas para que no se caigan.`, nutPhoto);
    } else add('pick', `Toma las 2 mancuernas azules de ${load.kg} kg. No se arman: vienen con su peso fijo.`, 'hex');
  }

  /* Armar pesos libres. k: mats (colchonetas) · load (discos) · collar (tuercas) · pick (pieza lista)
     pickup (levantar la barra del suelo) · pose · hands · putdown (dejarla). */
  function freeSteps(state, exId, kg, st, add) {
    const load = loadFor(state, exId, kg);
    const bar = st.station === 'barbell';
    const g = gripFor(exId);
    if (bar) {
      add('mats', 'Deja la barra en el piso, con 1 metro libre adelante y atrás. Pon la colchoneta azul bajo una punta y la negra, doblada, bajo la otra. Van donde quedarán los discos.', 'mat');
      add('mats', 'Comprueba: mira la barra de frente. Tiene que quedar horizontal. Si un lado está más bajo, dobla la negra una vez más. El centro queda libre: ahí van tus pies.', 'mat', 1);
    } else if (st.mat) add('mats', 'Pon la colchoneta azul estirada en el piso. Deja 1 metro libre a cada lado para los brazos.', 'mat');

    if (bar || st.station === 'dumbbell') loadSteps(load, add);
    else if (st.station === 'kettlebell') add('pick', `Toma la pesa rusa de ${load.kg} kg. No se arma: viene con su peso fijo.`, 'kettlebell');
    else {
      add('pick', 'Toma la rueda. Tiene un mango a cada lado. Empuja los dos hacia el centro: tienen que estar metidos hasta el fondo.', 'wheel');
      add('pick', 'Comprueba: apóyala en el piso y hazla rodar 30 cm. Tiene que girar derecha y sin trabarse.', 'wheel', 1);
    }

    add.phase('Ponte en posición');
    if (bar) {
      add('pickup', `Párate en el centro, con la barra sobre la mitad de tus pies. Lleva la cadera atrás y dobla las rodillas. Toma la barra por fuera de las rodillas. ${g.palmsText}.`, null, 0);
      add('pickup', 'Espalda recta y mirada al frente. Empuja el piso con los pies y párate. La barra sube pegada a las piernas.');
    }
    for (const x of st.body) add('pose', x);
    add('hands', `${g.palmsText}, ${g.widthText}. ${g.start}`);
    add('pose', `Haz la repetición. Posición final: ${low1(g.end)} Después vuelve lento al inicio.`);

    add.phase('Al terminar');
    if (bar) {
      add('putdown', 'Baja la barra a los muslos. Lleva la cadera atrás, dobla las rodillas y bájala pegada a las piernas, con la espalda recta.');
      add('putdown', 'Apoya los discos en las colchonetas y recién ahí abre las manos. No la sueltes en el aire.', null, 1);
    } else add('pose', st.mat && st.station === 'dumbbell' ? 'Lleva las mancuernas a los muslos, siéntate con ellas y déjalas en el piso, una a la vez. No las sueltes desde arriba.' : 'Déjala en el piso con la espalda recta y las rodillas dobladas. No la sueltes en el aire.', null, 0);
  }

  const low1 = s => s[0].toLowerCase() + s.slice(1);
  /* Qué viene antes y después de un ejercicio en la sesión en curso, para no desarmar lo que se vuelve a usar.
     before: hechos antes, en el orden real · prev: el último · next: el que sigue · later: todos los que faltan. */
  function sessionContext(state, exId) {
    const s = state.active;
    if (!s || !s.exercises[exId]) return { before: [], prev: null, next: null, later: [], prevKg: null };
    const times = id => s.exercises[id].sets.filter(x => x.done && x.at).map(x => new Date(x.at).getTime());
    const started = Math.min(...times(exId), Infinity);
    const others = s.order.filter(id => id !== exId && !s.exercises[id].skipped);
    const last = id => Math.max(...times(id));
    const before = others.filter(id => times(id).length && last(id) < started).sort((a, b) => last(a) - last(b));
    const later = others.filter(id => s.exercises[id].sets.some(x => !x.done) && !before.includes(id));
    const prev = before[before.length - 1] || null;
    return { before, prev, next: later[0] || null, later, prevKg: prev ? s.exercises[prev].sets.findLast(x => x.done).kg : null };
  }

  const usesStack = st => ['low', 'high', 'press', 'pecdeck'].includes(st.station) && st.arms !== null;

  function machineSteps(state, exId, kg, st, add) {
    const ctx = sessionContext(state, exId);
    const setups = ids => ids.map(id => ({ id, ...setupFor(state, id) }));
    const before = setups(ctx.before), later = setups(ctx.later);
    const prev = before[before.length - 1] || null, next = later[0] || null;
    const nameOf = x => BY_ID[x.id].name;
    const chainOff = before.findLast(x => x.station === 'low');          // cadena ya suelta
    const seatUp = prev && prev.station === 'low';                       // asiento ya arriba
    const sameAttach = prev && prev.station === st.station && prev.attach === st.attach;
    const armsSet = before.findLast(x => x.arms);                        // último que movió el selector
    const low = st.station === 'low', high = st.station === 'high';
    const g = gripFor(exId);
    const isBar = st.attach === 'bar' || st.attach === 'short';
    const item = st.attachName.toLowerCase();
    const ball = `la bola azul de ${low ? 'abajo' : 'arriba'}`;
    const ballPhoto = low ? 'low' : 'high';
    const stack = usesStack(st);

    if (seatUp && !low && st.station !== 'tower') add('unfold', `Vienes de ${nameOf(prev)}. Comprueba: el asiento está abajo y con su varilla metida. Tira del asiento hacia arriba: no debe levantarse.`, '~seatpin_in', 1);
    if (gearOf(BY_ID[exId]) === 'dumbbell') loadSteps(loadFor(state, exId, kg), add);

    if (st.arms && armsSet && armsSet.arms === st.arms) {
      add(st.arms === 'push' ? 'sel_out' : 'sel_in', `El pasador curvo ya quedó listo en ${nameOf(armsSet)}. Comprueba: ${st.arms === 'push' ? 'empuja un poco las manillas. Los dos brazos tienen que avanzar juntos.' : 'junta los brazos. Tienen que cerrarse hacia el centro.'}`, 'arms', 1);
    } else if (st.arms === 'push') {
      add('sel_out', 'Empuja un poco las manillas. Si los dos brazos avanzan juntos, el pasador curvo ya está afuera: salta los 3 pasos que siguen.', 'arms', 0);
      add('sel_out', 'Busca un pasador curvo de metal. Está detrás del logo BH, arriba del respaldo, metido en un agujero.', 'sel', 0);
      add('sel_out', 'Tira de él hacia arriba hasta que salga. Guárdalo en el otro agujero del mismo tubo. Si no ves otro agujero, déjalo en el piso, lejos de tus pies.', '~sel_out');
      add('sel_out', 'Comprueba: empuja un poco las manillas. Los dos brazos tienen que avanzar juntos. Si no avanzan, el pasador sigue puesto.', 'arms', 1);
    }
    else if (st.arms === 'fly') {
      add('sel_in', 'Busca el pasador curvo de metal, detrás del logo BH, arriba del respaldo. Si está guardado en el agujero de al lado, sácalo.', 'sel', 0);
      add('sel_in', 'Mételo atravesando la placa y el tubo, hasta el fondo. Si no entra, mueve un poco los brazos hasta que los agujeros calcen.', '~sel_in');
      add('sel_in', 'Comprueba: junta los brazos. Tienen que cerrarse hacia el centro, sin avanzar. Si avanzan, el pasador no entró completo.', 'arms', 1);
    }
    if (st.height) {
      add('height', `Primero revisa la altura. Siéntate con la espalda en el respaldo. ${st.height} Si ya queda así, salta los 2 pasos que siguen.`, 'knob', 0);
      add('height', 'Si no queda así: párate. Sujeta el asiento con una mano. Con la otra gira hacia la izquierda la perilla negra que está bajo el respaldo, hasta que salga. Mueve el asiento al otro agujero: hay 2.', '~knob_out');
      add('height', 'Mete la perilla en el agujero y gírala hacia la derecha hasta que no gire más. Comprueba: empuja el asiento con la mano. No debe moverse.', '~knob_in', 1);
    }
    if (low && chainOff) add('chain', `La cadena de los rodillos ya está suelta desde ${nameOf(chainOff)}. Comprueba: está en el piso, pegada al poste. Si está en el gancho de la bola azul, aprieta el gancho y sácala.`, 'low', 1);
    else if (low) {
      add('chain', 'Agáchate al pie del poste del asiento. Ahí hay una bola azul con un gancho de metal. El gancho sujeta una cadena que va a los rodillos de piernas.', 'low', 0);
      add('chain', 'Un lado del gancho se mueve: apriétalo hacia adentro y el gancho se abre. Saca la cadena y déjala en el piso. El gancho queda en la bola azul.', '~hook_open');
    }
    if (low && seatUp) add('fold', `El asiento ya está arriba desde ${nameOf(prev)}. Comprueba: su varilla está metida y el asiento no se cae. Si está abajo: saca la varilla, levántalo con las 2 manos y vuelve a meterla.`, '~seat_lock', 1);
    else if (low) {
      add('spin_out', 'Busca el pasador del asiento: una varilla de metal doblada que atraviesa la unión del asiento con el poste. Está más abajo que la perilla negra. Mira por los 2 lados.', '~seatpin_find', 0);
      add('spin_out', 'Sujeta el asiento con una mano. Con la otra tira de la varilla hasta que salga. Si el alambre abraza la punta, suéltalo primero.', '~seatpin_out');
      add('fold', 'Levanta el asiento desde la punta de adelante, con las 2 manos. No pongas los dedos en la unión con el poste. Si no sube, no lo fuerces: toca "No puedo hacerlo".', '~seat_up');
      add('spin_in', 'Con el asiento arriba, sujétalo con una mano y vuelve a meter la misma varilla en su agujero. Comprueba: suelta el asiento de a poco. No debe caerse.', '~seat_lock');
    }
    if (sameAttach && st.attach !== 'none') add('clip', `La ${item} ya está puesta desde ${nameOf(prev)}. Comprueba: tira de ella. El gancho tiene que estar cerrado y no soltarse.`, isBar ? (st.attach === 'bar' ? 'longbar' : 'shortbar') : ballPhoto, 1);
    else if (isBar) {
      const barPhoto = st.attach === 'bar' ? 'longbar' : 'shortbar';
      add('clip', `Toma la ${item}. En el medio tiene una lengüeta de metal con un agujero. Ese agujero es para el gancho, no para la mano.`, barPhoto, 0.6);
      add('clip', `Abre el gancho de ${ball}: aprieta hacia adentro el lado que se mueve. Pásalo por el agujero de la barra y suéltalo. Se cierra solo.`, '~hook_on');
      add('clip', `Comprueba: tira de la barra. El gancho tiene que estar cerrado y no soltarse. ${st.attach === 'bar' ? 'Las manos van a los dos lados del agujero, a la misma distancia.' : 'Las manos van en los 2 mangos negros, una a cada lado del agujero.'}`, barPhoto, 1);
    } else if (st.attach !== 'none') {
      add('clip', `Abre el gancho de ${ball}: aprieta hacia adentro el lado que se mueve. Pásalo por la argolla de la ${item} y suéltalo. Se cierra solo.`, '~hook_on');
      add('clip', `Comprueba: tira de la ${item}. El gancho tiene que estar cerrado y no soltarse.`, ballPhoto, 1);
    }
    const letter = plateLetter(kg);
    if (stack && kg && prev && usesStack(prev) && Number(ctx.prevKg) === Number(kg)) {
      add('pin', `Mismo peso que en ${nameOf(prev)}. Comprueba: el pasador está en ${kg} kg${letter ? ` (placa ${letter})` : ''}, hasta el fondo. Tira de él: no debe salir.`, 'stack', 1);
    } else if (stack) {
      add('pin', 'Anda a la torre de pesos. Busca la varilla metida entre las placas. Gira su manija hasta que quede de lado y tira hacia ti. Si no gira, tira directo.', '~pin_out', 0);
      add('pin', kg ? `Mételo en ${kg} kg${letter ? ` (placa ${letter})` : ''}, hasta el fondo. Vas a levantar esa placa y todas las de arriba.` : 'Mételo en el peso que vas a usar, hasta el fondo. Si es tu primera vez, parte con 8 kg (placa A). Vas a levantar esa placa y todas las de arriba.', 'stack');
      add('pin', 'Gira la manija hasta que quede hacia abajo. Eso la traba. Comprueba: tira de ella hacia ti. No debe salir.', '~pin_turn', 1);
    }

    add.phase('Ponte en posición');
    st.body.forEach((x, i) => add('pose', x, st.station === 'tower' && i === 0 ? 'tower' : null));
    add('hands', `${g.palmsText}, ${g.widthText}. ${g.start}`);
    if (st.nearArms) {
      const what = isBar ? 'la barra' : 'la manilla';
      add('pose', `Baja ${what} lento 1 vez y mira tus codos. No deben tocar las manillas ni los cojines negros del press. Apunta los codos hacia adelante, no hacia los lados. Si no tocan, salta el paso que sigue.`, null, 1);
      add('alt', `Si tocan: no te sientes. Arrodíllate en la colchoneta, mirando la máquina, delante de los rodillos. Los brazos del press quedan lejos. Toma ${what} de pie y baja con ella. Si te molesta arrodillarte, siéntate en una silla firme en ese lugar.`, '~kneel_pull');
    }
    if (stack) add('pose', `Prueba con 1 repetición lenta. Posición final: ${low1(g.end)} Las placas tienen que subir${low ? ' y el cable no debe rozar el asiento' : ''}. Si algo suena o se traba, para y revisa los pasos anteriores.`);
    else add('pose', `Haz la repetición. Posición final: ${low1(g.end)}`);

    add.phase('Al terminar');
    const keep = next && next.station === st.station && next.attach === st.attach;   // el que sigue usa lo mismo
    if (low) {
      const lower = `Acompaña la ${item} hasta que las placas queden abajo.`;
      if (keep) add('clip', `${lower} Déjala puesta. Deja también el asiento arriba: ${nameOf(next)} se arma igual.`, 'low', 1);
      else if (next && next.station === 'low') add('clip', `${lower} Abre el gancho y sácala. Deja el asiento arriba y la cadena en el piso: ${nameOf(next)} también usa la polea de abajo.`, 'low', 1);
      else {
        const again = later.find(x => x.station === 'low');
        add('clip', `${lower} Abre el gancho y sácala.`, 'low', 1);
        add('unfold', 'Sujeta el asiento con una mano y saca su varilla con la otra. Después baja el asiento con las 2 manos.', '~seat_down');
        add('spin_in', 'Vuelve a meter la varilla hasta el fondo. Comprueba: tira del asiento hacia arriba. No debe levantarse.', '~seatpin_in');
        if (again) add('chain', `No enganches la cadena todavía. Déjala en el piso, pegada al poste, para no pisarla: ${nameOf(again)} también usa la polea de abajo.`, 'low', 1);
        else add('back', 'Vuelve a poner la cadena de los rodillos en el gancho de la bola azul: aprieta el lado que se mueve, mete la cadena y suelta.', '~hook_open', 1);
      }
    } else if (high) add('clip', `Sube los brazos lento, sin soltar, hasta que las placas queden abajo. Recién ahí suelta. ${keep ? `Deja la ${item} puesta: la usas en ${nameOf(next)}.` : 'Abre el gancho y sácala.'}`, 'high', 1);
    else if (stack) add('pin', 'Vuelve lento hasta que las placas queden abajo y suelta las manillas.', 'stack', 1);
    else add('pose', st.station === 'tower' ? 'Para bajar: apoya un pie a la vez en el piso o en la base de la torre. No saltes.' : 'Baja las mancuernas a los muslos y déjalas en el piso, una a la vez.', null, 0);
  }

  /* ---------- "Cómo armar" paso a paso ----------
     Un paso = una cosa que haces en la máquina. k dice qué pieza se mueve en el 3D (STEP3D en exercise3d.js):
     sel_out / sel_in (selector afuera / puesto) · height (altura del asiento) · chain (soltar la cadena)
     spin_out / spin_in (varilla del asiento) · fold (levantar el asiento) · clip (enganchar el accesorio) · pin (pasador de pesas)
     pose (cómo se pone el cuerpo) · alt (otra posición, si la normal no te sirve) · hands (cómo van las manos) · unfold (bajar el asiento) · back (volver a poner la cadena).
     En un entrenamiento, los pasos parten de cómo quedó la máquina en el ejercicio anterior.
     photo: recorte de la foto real de esa pieza (img/bh/<photo>.jpg) · draw: dibujo con flechas (draw.js).
     Al agregar un paso, '~nombre' pide un dibujo y 'nombre' una foto.
     null si el ejercicio no usa la máquina. */
  function assemblyFor(state, exId, kg = null) {
    const st = setupFor(state, exId);
    if (!st || st.station === 'floor' || st.station === 'pullbar') return null;
    const steps = [];
    let phase = 'Preparar';
    // hold: deja la pieza quieta en ese punto del movimiento (0 = antes, 1 = después), para buscarla o comprobarla.
    const add = (k, text, picture = null, hold = null) => {
      const drawn = !!picture && picture[0] === '~';
      steps.push({ k, t: text, photo: drawn ? null : picture, draw: drawn ? picture.slice(1) : null, phase, hold });
    };
    add.phase = name => { phase = name; };
    if (FREE_GEAR.includes(st.station)) freeSteps(state, exId, kg, st, add);
    else machineSteps(state, exId, kg, st, add);
    return { station: st.station, attach: st.attach, steps };
  }

  /* ---------- mapa del cuerpo: qué trabaja cada músculo ----------
     main: ejercicios donde ese músculo trabaja fuerte · help: donde ayuda
     partners: otros músculos que trabajan en esos mismos ejercicios (de más a menos veces)
     days: en qué día (A/B) de tu nivel actual aparece cada ejercicio. */
  function muscleMap(state, muscle) {
    const usable = EXERCISES.filter(ex => available(state, ex));
    const main = usable.filter(ex => ex.primary.includes(muscle)).map(ex => ex.id);
    const help = usable.filter(ex => !ex.primary.includes(muscle) && ex.secondary.includes(muscle)).map(ex => ex.id);
    const count = {};
    for (const id of main) for (const m of [...BY_ID[id].primary, ...BY_ID[id].secondary]) if (m !== muscle) count[m] = (count[m] || 0) + 1;
    const partners = Object.keys(count).sort((a, b) => count[b] - count[a]);
    const days = {};
    for (const v of ['A', 'B']) for (const id of routine(state, v)) (days[id] = days[id] || []).push(v);
    return { main, help, partners, days };
  }

  /* ---------- catálogo: todos los ejercicios, por grupo ----------
     where: 'machine' (máquina y torre) · 'free' (pesos libres) · 'none' (sin equipo)
     days: en qué días de tu nivel actual sale (A, B, FREE, BW)
     available: false si apagaste ese equipo en Ajustes. */
  function catalog(state) {
    const days = {};
    for (const v of ['A', 'B', ...Object.keys(SIDE_DAYS)]) for (const id of routine(state, v)) (days[id] = days[id] || []).push(v);
    const whereOf = ex => FREE_GEAR.includes(gearOf(ex)) ? 'free' : ['none', 'pullbar'].includes(ex.equip) ? 'none' : 'machine';
    return Object.entries(SLOTS).map(([slot, label]) => ({
      slot, label,
      items: EXERCISES.filter(ex => ex.slot === slot).map(ex => ({ id: ex.id, where: whereOf(ex), days: days[ex.id] || [], available: available(state, ex) })),
    }));
  }

  /* ---------- meta: dominada completa ----------
     muscles: qué fortalecer y con qué ejercicio de la app · grips: agarres del más fácil al más difícil
     stages: etapas en orden. Se anota la serie más débil de las 3: si llega a la meta, pasas a la siguiente. */
  const PULLUP = {
    muscles: [
      { m: 'lats', why: 'Es el que te sube.', ex: 'lat_pulldown' },
      { m: 'biceps', why: 'Dobla el codo.', ex: 'cable_curl' },
      { m: 'forearms', why: 'Te sostiene colgado (el agarre).', how: 'Etapa 1: colgarte de la barra' },
      { m: 'mid_back', why: 'Baja los hombros al empezar a subir.', ex: 'seated_row' },
      { m: 'abs', why: 'Evita que te balancees.', ex: 'knee_raise' },
    ],
    grips: [
      { palms: 'up', width: 'shoulder', name: 'Supino', note: 'Palmas hacia ti. Ayuda mucho el bíceps: es la primera que suele salir.' },
      { palms: 'facing', width: 'narrow', name: 'Neutro', note: 'Palmas mirándose. La que menos carga las muñecas. Necesita una barra con manillas paralelas.' },
      { palms: 'down', width: 'shoulder', name: 'Prono al ancho de hombros', note: 'Palmas hacia adelante. El bíceps ayuda menos.' },
      { palms: 'down', width: 'wide', name: 'Prono ancho', note: 'Manos bien abiertas. La más difícil: casi todo lo hace el dorsal.' },
    ],
    stages: [
      { key: 'hang', name: 'Colgarte', unit: 's', target: 30, how: 'Cuélgate con los brazos estirados y los hombros lejos de las orejas. Si no aguantas, apoya la punta de los pies en una silla.' },
      { key: 'scap', name: 'Colgado activo', unit: 'reps', target: 8, how: 'Colgado y con los codos rectos: baja los hombros (las orejas se alejan de las manos) y vuelve a soltarlos. Eso es 1.' },
      { key: 'neg', name: 'Negativas', unit: 's', target: 5, how: 'Sube con una silla hasta tener el mentón sobre la barra. Baja lo más lento que puedas. Anota los segundos de la bajada más rápida de 5.' },
      { key: 'hold', name: 'Sostenerte arriba', unit: 's', target: 15, how: 'Sube con una silla y quédate con el mentón sobre la barra, codos doblados, sin apoyar los pies.' },
      { key: 'chin', name: 'Dominada supina', unit: 'reps', target: 1, how: 'Palmas hacia ti, manos al ancho de los hombros. Desde brazos estirados hasta el mentón sobre la barra, sin saltar.' },
      { key: 'neutral', name: 'Dominada neutra', unit: 'reps', target: 1, how: 'Palmas mirándose. Si tu barra no tiene manillas paralelas, sáltate esta etapa.' },
      { key: 'pronated', name: 'Dominada prona', unit: 'reps', target: 1, how: 'Palmas hacia adelante, manos al ancho de los hombros.' },
      { key: 'wide', name: 'Dominada ancha', unit: 'reps', target: 1, how: 'Palmas hacia adelante, manos bien abiertas.' },
    ],
    sets: 3,
  };

  function cleanPullup(raw) {
    const stage = Math.min(Math.max(Number(raw && raw.stage) || 0, 0), PULLUP.stages.length);
    const log = raw && Array.isArray(raw.log) ? raw.log.filter(e => e && Number.isFinite(Number(e.value)) && PULLUP.stages[e.stage]) : [];
    return { stage, log };
  }

  // Estado de la meta: etapa actual, mejor marca de cada etapa y el jalón comparado con tu peso.
  function pullupStatus(state) {
    const p = state.pullup || { stage: 0, log: [] };
    const best = PULLUP.stages.map((_, i) => {
      const vals = p.log.filter(e => e.stage === i).map(e => Number(e.value));
      return vals.length ? Math.max(...vals) : null;
    });
    const pts = trend(state, 'lat_pulldown');
    const kg = pts.length ? Number(pts[pts.length - 1].kg) : null;
    const bw = Number(state.settings.bodyweight) || null;
    return {
      stage: p.stage, done: p.stage >= PULLUP.stages.length, current: PULLUP.stages[p.stage] || null, best,
      recent: p.log.filter(e => e.stage === p.stage).slice(-5),
      pulldown: kg && bw ? { kg, bodyweight: bw, pct: Math.round((kg / bw) * 100) } : null,
    };
  }

  // Anota la serie más débil de hoy en la etapa actual. Si llega a la meta, pasa a la siguiente.
  function logPullup(state, value, now = Date.now()) {
    state.pullup = cleanPullup(state.pullup);
    const stage = state.pullup.stage;
    const st = PULLUP.stages[stage];
    if (!st || !(Number(value) >= 0)) return { passed: false };
    state.pullup.log.push({ date: new Date(now).toISOString(), stage, value: Number(value) });
    const passed = Number(value) >= st.target;
    if (passed) state.pullup.stage = stage + 1;
    return { passed, stage: state.pullup.stage };
  }

  function setPullupStage(state, i) {
    state.pullup = cleanPullup(state.pullup);
    state.pullup.stage = Math.min(Math.max(Number(i) || 0, 0), PULLUP.stages.length);
  }

  return {
    STORAGE_KEY, MACHINE_PARTS, MACHINE_CONTROLS, REFERENCE_MACHINE, STACK, STACK_KG, plateLetter, FREE_GEAR, SIDE_DAYS, PLATE_NAMES, GEAR_ESTIMATE, cleanGear, gearPending, loadsFor, ladderFor, loadFor, sideText, stackMove, exercisesUsing, toConfirm, SETUP, ATTACH, STATIONS, setupFor, EXERCISES, LEVELS, SLOTS, EQUIPMENT, RIR_OPTIONS, EFFORT_OPTIONS,
    load, save, normalize, emptyState,
    findExercise, levelInfo, available, planFor, routine, routineLabel, musclesOf, nextVariant, upcoming, skipDay, restToday, undoableSkip, undoSkip, weekNumber, lastLog, suggest,
    startSession, addExercise, addable, updateSet, markDone, unmarkDone, addSet, removeSet, progress, currentExerciseId, doneExercises, finishSession,
    evaluateSession, skipEvaluation, levelStatus, setLevel, newInNextLevel,
    sessionVolume, estimatedMax, strengthTable, trend, exerciseProgress, sessionAnalysis, summaryText,
    WARMUP_REPS, WARMUP_REST, RECOVERY_HOURS, DELOAD_WEEKS, BACKUP_EVERY,
    formFor, gripFor, GRIP, alternatives, swapExercise, warmUpKg, updateWarmUp, recovery, compareDays, activeDeload, deloadStatus, startDeload, endDeload, snoozeDeload, backupDue,
    pinKg, pinnedKg, startKg, onStack, setBaseKg, MUSCLE_GROUPS, isCustom, customRoutine, exercisesInGroups, saveRoutine, deleteRoutine, tiredMuscles, sessionSeconds, assemblyFor, muscleMap, catalog,
    PULLUP, pullupStatus, logPullup, setPullupStage,
  };
})();
