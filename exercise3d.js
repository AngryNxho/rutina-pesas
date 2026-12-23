/* Maniquí 3D haciendo cada ejercicio en la máquina real (Three.js + machine3d.js).
   Exercise3D.attach(contenedor, clave, ejercicio, opciones) → true si pudo dibujar; false si no hay
   WebGL o el ejercicio no tiene animación (la interfaz usa entonces las fotos y el texto).
   Tres usos: ejercicio en loop · "Cómo armar" paso a paso (opciones.steps) · la máquina sola (attachMachine).

   Cómo se mueve: para cada ejercicio se define dónde están las manos (y el cuerpo) en la
   posición inicial y en la final. Cada cuadro se interpola entre las dos y los codos/rodillas
   se calculan solos (cinemática inversa de 2 huesos: con el largo del brazo y la posición de
   la mano, hay un solo lugar posible para el codo hacia el lado indicado por "pole").

   Unidades en metros. y = arriba, el maniquí mira hacia +z. Valores de mano para x > 0 (su mano
   izquierda); el otro lado se refleja. */

const Exercise3D = (() => {
  const COLORS = { body: 0x3a3e48, idle: 0x565b67, primary: 0xb8f03c, secondary: 0xffb547, metal: 0x8d9298, pad: 0x1c1d22, cable: 0xd5d8de, hand: 0xe3b28f, nail: 0xeec4a5, attach: 0xffb547 };
  const L = { upperArm: 0.29, forearm: 0.26, thigh: 0.42, shin: 0.42, shoulder: [0.2, 0.47, 0], hip: [0.095, -0.03, 0] };
  const CYCLE = 3.4;            // segundos por repetición
  const DEG = Math.PI / 180;

  /* ---------- ejercicios ----------
     at: dónde queda la máquina respecto al maniquí (sin at = ejercicio sin máquina)
         face: out = sentado de espaldas al respaldo · in = mirando la máquina · side = de lado
               towerOut / towerIn = en la torre, de espaldas a ella / mirándola
         d: distancia del maniquí al centro del asiento (o de la torre)
     mode: cómo está el cuerpo (seated, standing, floorSeat, plank, dip, free = pelvis y pies a mano, mat = pilates)
     machine: estado de la máquina durante el ejercicio (sel, fold, chain… ver Machine3D.REST)
     cable: high | low, de qué polea sale el cable
     hand: [inicio, final] muñeca relativa al hombro · grab: press | fly, la mano sigue esa pieza
     (travel = recorrido de la pieza) · grip: punto fijo que agarra la mano (barras de la torre)
     hold: cómo toma: down / up = barra horizontal con palmas abajo / arriba · post = agarre vertical,
           pulgar arriba · along / back = agarre que apunta al frente, pulgar adelante / atrás
           hammer = palmas mirándose, el pulgar gira con el antebrazo · support = apoyado sobre la barra
           flat = mano abierta apoyada · palms = palmas que aprietan algo entre las dos manos · pad = mano abierta empujando el cojín
     handle: long | short | rope | grip (manilla) | dumbbell
     oneArm: solo se mueve un brazo; el otro queda en rest (con restPole)
     pole: hacia dónde apunta el codo · lean: inclinación del torso [inicio, final] (+ = adelante)
     wrist: giro de la muñeca [inicio, final] en radianes · view: ángulo inicial de la cámara */
  const PRESS = { sel: 0 }, LOW_ON = { fold: 1, chain: 0 };
  const BENT = [[0, 0.83, -0.22], [0, 0.83, -0.22]], LYING = [-Math.PI / 2, -Math.PI / 2];
  const DEFS = {
    chest_press: {
      mode: 'seated', at: { face: 'out', d: 0 }, machine: PRESS, grab: 'press', travel: [0, 0.31], hold: 'down', lean: [-0.13, -0.13],
      pole: [1, -0.5, -0.5], view: -0.95,
    },
    shoulder_press: {
      mode: 'seated', at: { face: 'out', d: 0 }, handle: 'dumbbell', hold: 'down', lean: [-0.13, -0.13],
      hand: [[0.08, 0.06, 0.08], [0.0, 0.5, 0.08]], pole: [1, -0.8, 0], view: -0.6,
    },
    pec_deck: {
      mode: 'seated', at: { face: 'out', d: 0 }, machine: { sel: 1 }, grab: 'fly', travel: [-0.25, 1.22], hold: 'pad', lean: [-0.13, -0.13],
      pole: [0.6, -1, -0.1], view: -0.6,
    },
    // "Rowing torso" del adhesivo: sentado al revés, tirando de las manillas del press.
    reverse_pec_deck: {
      mode: 'seated', at: { face: 'in', d: 0.27 }, machine: PRESS, grab: 'press', travel: [0, 0.2], hold: 'down', lean: [-0.2, -0.24],
      stance: [0.27, 0.36], pole: [1, -0.4, -1], view: -2.0,
    },

    // Polea alta, sentado de espaldas al respaldo (dibujo "lat down" del adhesivo)
    lat_pulldown: {
      mode: 'seated', at: { face: 'out', d: 0 }, cable: 'high', handle: 'long', hold: 'down', lean: [-0.1, -0.13],
      hand: [[0.22, 0.42, 0.18], [0.2, 0.05, 0.17]], pole: [1, -1, -0.2], view: -0.75,
    },
    close_pulldown: {
      mode: 'seated', at: { face: 'out', d: 0 }, cable: 'high', handle: 'short', hold: 'down', lean: [-0.1, -0.13],
      hand: [[-0.13, 0.46, 0.2], [-0.11, 0.0, 0.2]], pole: [0.5, -1, -0.2], view: -1.0,
    },
    reverse_grip_pulldown: {
      mode: 'seated', at: { face: 'out', d: 0 }, cable: 'high', handle: 'long', hold: 'up', lean: [-0.1, -0.13],
      hand: [[0.0, 0.47, 0.2], [-0.02, 0.0, 0.18]], pole: [0.3, -1, -0.1], view: -0.9,
    },
    single_arm_pulldown: {
      mode: 'seated', at: { face: 'out', d: 0 }, cable: 'high', handle: 'grip', hold: 'back', oneArm: true, lean: [-0.1, -0.13],
      hand: [[-0.08, 0.46, 0.2], [0.0, 0.0, 0.16]], pole: [0.6, -1, -0.2],
      rest: [-0.06, -0.44, 0.3], restPole: [0.3, 0, -1], view: -0.9,
    },
    // Polea alta, de pie mirando la máquina
    triceps_pushdown: {
      mode: 'standing', at: { face: 'in', d: 0.68 }, cable: 'high', handle: 'short', hold: 'down', lean: [0.12, 0.12],
      hand: [[-0.08, -0.17, 0.24], [-0.08, -0.49, 0.16]], pole: [0, -0.3, -1], view: -1.2,
    },
    straight_arm_pulldown: {
      mode: 'standing', at: { face: 'in', d: 0.92 }, cable: 'high', handle: 'long', hold: 'down', lean: [0.3, 0.3],
      hand: [[0.0, 0.16, 0.5], [0.0, -0.48, 0.22]], pole: [0.3, -0.3, -1], view: -1.35,
    },
    face_pull: {
      mode: 'standing', at: { face: 'in', d: 1.05 }, cable: 'high', handle: 'rope', hold: 'post', lean: [-0.05, -0.1],
      hand: [[-0.13, 0.22, 0.48], [0.04, 0.16, 0.12]], pole: [1, 0.1, -0.4], view: -0.95,
    },

    // Polea baja, asiento plegado. De pie mirando la máquina
    cable_curl: {
      mode: 'standing', at: { face: 'in', d: 0.66 }, machine: LOW_ON, cable: 'low', handle: 'short', hold: 'up', lean: [0, 0],
      hand: [[-0.02, -0.52, 0.09], [-0.03, -0.12, 0.2]], pole: [0, -0.3, -1], view: -1.1,
    },
    single_arm_curl: {
      mode: 'standing', at: { face: 'in', d: 0.66 }, machine: LOW_ON, cable: 'low', handle: 'grip', hold: 'up', oneArm: true, lean: [0, 0],
      hand: [[0.0, -0.52, 0.09], [-0.02, -0.12, 0.2]], pole: [0, -0.3, -1],
      rest: [0.02, -0.53, 0.03], restPole: [0.3, 0, -1], view: -0.95,
    },
    reverse_curl: {
      mode: 'standing', at: { face: 'in', d: 0.66 }, machine: LOW_ON, cable: 'low', handle: 'short', hold: 'down', lean: [0, 0],
      hand: [[-0.02, -0.52, 0.09], [-0.03, -0.14, 0.2]], pole: [0, -0.3, -1], view: -1.1,
    },
    rope_hammer_curl: {
      mode: 'standing', at: { face: 'in', d: 0.66 }, machine: LOW_ON, cable: 'low', handle: 'rope', hold: 'hammer', lean: [0, 0],
      hand: [[-0.1, -0.52, 0.09], [-0.11, -0.13, 0.2]], pole: [0, -0.3, -1], view: -1.1,
    },
    upright_row: {
      mode: 'standing', at: { face: 'in', d: 0.62 }, machine: LOW_ON, cable: 'low', handle: 'short', hold: 'down', lean: [0, 0],
      hand: [[-0.06, -0.51, 0.13], [-0.06, -0.06, 0.16]], pole: [1, 0.35, -0.3], view: -0.8,
    },
    cable_lateral_raise: {
      mode: 'standing', at: { face: 'side', d: 0.55, shift: 0.2 }, machine: LOW_ON, cable: 'low', handle: 'grip', hold: 'along', oneArm: true, lean: [0, 0],
      hand: [[-0.16, -0.48, 0.18], [0.5, -0.02, 0.12]], pole: [0, -0.5, -1],
      rest: [0.06, -0.53, 0.02], restPole: [0.3, 0, -1], view: -0.35,
    },
    overhead_triceps_ext: {
      mode: 'standing', at: { face: 'out', d: 0.55 }, machine: LOW_ON, cable: 'low', handle: 'rope', hold: 'post', lean: [0.3, 0.3],
      hand: [[-0.12, 0.2, -0.1], [-0.1, 0.44, 0.28]], pole: [0, 1, 0.6], view: -1.4,
    },
    wrist_curl: {
      mode: 'seated', at: { face: 'in', d: 1.05 }, machine: LOW_ON, props: ['stool'], cable: 'low', handle: 'short', hold: 'up', lean: [0.45, 0.45],
      hand: [[-0.08, -0.34, 0.22], [-0.08, -0.34, 0.22]], pole: [0, -0.6, -1], wrist: [0.75, -0.75], view: -1.25,
    },
    // Polea baja, sentado en el suelo (dibujo "rower" del adhesivo)
    seated_row: {
      mode: 'floorSeat', at: { face: 'in', d: 0.92 }, machine: LOW_ON, cable: 'low', handle: 'short', hold: 'down', lean: [0.28, -0.08],
      hand: [[-0.08, -0.16, 0.46], [-0.06, -0.24, 0.13]], pole: [0.4, 0, -1], view: -1.3,
    },
    wide_row: {
      mode: 'floorSeat', at: { face: 'in', d: 0.92 }, machine: LOW_ON, cable: 'low', handle: 'long', hold: 'down', lean: [0.25, -0.05],
      hand: [[0.1, -0.14, 0.42], [0.14, -0.1, 0.14]], pole: [1, 0.2, -0.6], view: -1.0,
    },
    single_arm_row: {
      mode: 'floorSeat', at: { face: 'in', d: 0.92 }, machine: LOW_ON, cable: 'low', handle: 'grip', hold: 'post', oneArm: true, lean: [0.25, -0.05],
      hand: [[-0.12, -0.16, 0.46], [-0.01, -0.24, 0.05]], pole: [0.3, 0, -1],
      rest: [-0.02, -0.3, 0.3], restPole: [0.5, 0, -1], view: -1.3,
    },

    // Torre
    knee_raise: {
      mode: 'free', at: { face: 'towerOut' }, grip: [0.27, 1.29, 0.36], hold: 'post', pelvis: [[0, 1.0, -0.02], [0, 1.0, -0.02]], lean: [-0.02, -0.05],
      feet: [[0.1, 0.17, 0.02], [0.12, 0.68, 0.45]], kneePole: [0, 0.6, 1], pole: [0.3, -1, -0.4], view: -0.9,
    },
    dip: {
      mode: 'free', at: { face: 'towerIn', d: 0.54 }, grip: [0.27, 1.17, 0.06], hold: 'support', pelvis: [[0, 1.29, 0], [0, 1.08, -0.04]], lean: [0.08, 0.28],
      feetRel: [[0.08, -0.7, -0.3], [0.08, -0.7, -0.3]], kneePole: [0, 0, 1], pole: [0.2, 0.2, -1], view: -1.35,
    },

    // Sin la máquina
    negative_pullup: {
      mode: 'free', props: ['pullbar'], grip: [0.27, 2.12, 0.05], hold: 'down', pelvis: [[0, 1.4, 0], [0, 1.06, 0]], lean: [0.05, 0],
      feetRel: [[0.08, -0.72, -0.25], [0.08, -0.72, -0.25]], kneePole: [0, 0, 1], pole: [1, -0.5, 0.2], view: -0.7,
    },
    incline_pushup: {
      mode: 'plank', props: ['table'], theta: [38 * DEG, 48 * DEG], handWorld: [0.24, 0.785, 1.15], hold: 'flat', pole: [0.6, 0.5, -1], view: -1.35,
    },
    floor_pushup: {
      mode: 'plank', theta: [68 * DEG, 79 * DEG], handWorld: [0.24, 0.02, 1.36], hold: 'flat', pole: [0.6, 0.6, -1], view: -1.35,
    },
    bench_dip: {
      mode: 'dip', props: ['chair'], pelvis: [[0, 0.54, 0.06], [0, 0.32, 0.06]], handWorld: [0.2, 0.475, -0.24], hold: 'flat', lean: [0.05, 0.12],
      pole: [0.2, 0.2, -1], view: -1.1,
    },

    // Pesos libres. handle: barbell | dumbbell | kettlebell | wheel. pelvis: posición propia (cadera atrás).
    bb_row: {
      mode: 'standing', handle: 'barbell', hold: 'down', pelvis: BENT, lean: [1.15, 1.15],
      hand: [[0.05, -0.5, 0.0], [0.06, -0.22, -0.2]], pole: [0.5, 1, -0.6], view: -0.95,
    },
    bb_press: {
      mode: 'standing', handle: 'barbell', hold: 'down', lean: [0, 0],
      hand: [[0.06, 0.02, 0.17], [0.05, 0.49, 0.04]], pole: [0.3, -1, 0.1], view: -0.7,
    },
    bb_curl: {
      mode: 'standing', handle: 'barbell', hold: 'up', lean: [0, 0],
      hand: [[0.03, -0.52, 0.09], [0.02, -0.12, 0.2]], pole: [0, -0.3, -1], view: -0.8,
    },
    db_floor_press: {
      mode: 'lying', handle: 'dumbbell', props: ['mat'], hold: 'down', lean: LYING,
      hand: [[0.22, 0.16, 0.13], [0.02, 0.5, 0.05]], pole: [1, -1, 0.6], view: -1.1,
    },
    db_lying_triceps: {
      mode: 'lying', handle: 'dumbbell', props: ['mat'], hold: 'hammer', lean: LYING,
      hand: [[0.0, 0.5, 0.0], [0.02, 0.17, -0.22]], pole: [0, 1, 0.5], view: -1.2,
    },
    db_rear_fly: {
      mode: 'standing', handle: 'dumbbell', hold: 'along', pelvis: BENT, lean: [1.15, 1.15],
      hand: [[0.0, -0.5, 0.02], [0.49, -0.06, 0.04]], pole: [0, 1, -0.5], view: -0.6,
    },
    db_lateral_raise: {
      mode: 'standing', handle: 'dumbbell', hold: 'along', lean: [0, 0],
      hand: [[0.07, -0.51, 0.03], [0.5, -0.03, 0.1]], pole: [0, -0.5, -1], view: -0.4,
    },
    db_hammer_curl: {
      mode: 'standing', handle: 'dumbbell', hold: 'hammer', lean: [0, 0],
      hand: [[0.06, -0.52, 0.05], [0.04, -0.13, 0.2]], pole: [0, -0.3, -1], view: -0.9,
    },
    kb_row: {
      mode: 'standing', handle: 'kettlebell', props: ['bench'], hold: 'along', oneArm: true, pelvis: BENT, lean: [1.15, 1.15],
      hand: [[0.0, -0.5, 0.0], [0.03, -0.2, -0.22]], pole: [0.3, 1, -0.8],
      rest: [0.0, -0.44, 0.27], restPole: [0.4, 0.2, -1], view: -1.0,
    },
    ab_wheel: {
      mode: 'kneel', handle: 'wheel', props: ['mat'], hold: 'down', pelvis: [[0, 0.55, 0.05], [0, 0.42, 0.29]], lean: [1.15, 1.42],
      handPath: [[0.12, 0.19, 0.5], [0.12, 0.17, 1.17]], pole: [1, 0.5, -0.3], view: -1.25,
    },
  };
  /* Pilates en colchoneta (ids de pilates.js). mode 'mat': cada parte lleva una lista de posiciones en el
     espacio y se pasa por todas en orden (ida y vuelta). handL/handR, footL/footR: muñeca y pie de cada
     lado; hand/foot: los dos lados iguales (reflejados). lean y head en grados: tronco (-90 = boca arriba,
     90 = boca abajo) y cabeza respecto al tronco. roll: gira el cuerpo acostado (de lado), con lift como altura.
     kneeL/kneeR: hacia dónde apunta cada rodilla. cycle: segundos por vuelta. */
  const flip = list => list.map(([x, y, z]) => [-x, y, z]);
  const back = list => [...list].reverse();
  const UP = [[0, 0.17, 0]], KNEES_UP = [0.1, 0.59, 0.45], TOE_DOWN = [0.1, 0.09, 0.6];
  const SIDES = [[0.27, 0.07, 0.04]], FACE_UP = { pelvis: UP, lean: [-90], hold: 'flat', pole: [1, 0.4, 0], view: -1.2 };
  const ON_SIDE = { pelvis: [[0, 0, 0]], lean: [-90], roll: 90, lift: 0.26, headSide: 20, hold: 'rest', pole: [0.2, 1, 0.3], view: 1.05, handL: [[-0.09, 0.24, -0.3]], handR: [[-0.2, 0.06, -0.97]] };
  const ALL_FOURS = { pelvis: [[0, 0.5, 0]], lean: [82], hold: 'flat', pole: [0.6, 0, -1], knee: [0, -1, 0.6], view: -1.2 };
  const KNEELING = [0.1, 0.07, -0.44];
  const reach = { foot: [KNEELING, [0.1, 0.3, -0.72], [0.1, 0.5, -0.86]], hand: [[0.2, 0.05, 0.47], [0.24, 0.35, 0.86], [0.22, 0.6, 0.98]] };
  // t 0 → 1: un lado estirado, los dos apoyados, el otro lado estirado.
  const still = p => [p, p];
  const circle = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 2 * Math.PI; return [0.12 + 0.13 * Math.sin(a), 0.93, 0.12 + 0.13 * Math.cos(a)]; });
  const STRETCH = { out: [0.1, 0.72, 0.62], in: [0.09, 0.42, 0.15] };
  const PILATES_DEFS = {
    pil_breath: { ...FACE_UP, hand: [[0.13, 0.275, -0.24], [0.17, 0.295, -0.24]], foot: [[0.13, 0.08, 0.48]], pole: [1, -0.2, 0], cycle: 10 },
    pil_bridge: { ...FACE_UP, pelvis: [[0, 0.17, 0], [0, 0.42, -0.07]], lean: [-90, -122], head: [0, 30], hand: SIDES, foot: [[0.13, 0.08, 0.42]], cycle: 6 },
    pil_toetap: { ...FACE_UP, hand: SIDES, footL: [TOE_DOWN, KNEES_UP, KNEES_UP], footR: flip([KNEES_UP, KNEES_UP, TOE_DOWN]), cycle: 8 },
    pil_hundred: { ...FACE_UP, hand: [0, 1, 0, 1, 0, 1, 0, 1].map(k => [0.27, 0.13 + k * 0.12, 0.05]), foot: [KNEES_UP], cycle: 5 },
    pil_circles: { ...FACE_UP, hand: SIDES, footL: circle, footR: [[-0.13, 0.08, 0.48]], view: -1.0, cycle: 9 },
    pil_stretch: { ...FACE_UP, hold: 'rest', knee: [0, 1, -0.5], footL: [STRETCH.in, STRETCH.out], footR: flip([STRETCH.out, STRETCH.in]),
      handL: [[0.18, 0.42, -0.12], [0.0, 0.42, -0.12]], handR: [[0.0, 0.42, -0.12], [-0.18, 0.42, -0.12]], cycle: 6 },
    pil_clam: { ...ON_SIDE, footL: [[0.07, 0.02, 0.48]], footR: [[-0.1, 0.02, 0.48]], kneeL: [[0, 1, 0], [1, 0.75, 0]], cycle: 6 },
    pil_sideleg: { ...ON_SIDE, footL: [[0.08, 0, 0.86], [0.5, 0, 0.74]], footR: [[-0.12, 0.02, 0.6]], cycle: 6 },
    pil_birddog: { ...ALL_FOURS, footL: [...back(reach.foot), ...still(KNEELING)], footR: flip([...still(KNEELING), ...reach.foot]),
      handL: [...still(reach.hand[0]), ...reach.hand], handR: flip([...back(reach.hand), ...still(reach.hand[0])]), cycle: 9 },
    pil_swim: { pelvis: [[0, 0.16, 0]], lean: [87], head: [-4], hold: 'flat', pole: [0.8, 0.5, 0], knee: [0, -1, 0], view: -1.2,
      handL: [[0.22, 0.1, 0.99], [0.22, 0.27, 0.98]], handR: flip([[0.22, 0.27, 0.98], [0.22, 0.1, 0.99]]),
      footL: [[0.1, 0.26, -0.85], [0.1, 0.09, -0.86]], footR: flip([[0.1, 0.09, -0.86], [0.1, 0.26, -0.85]]), cycle: 4 },
    pil_swan: { pelvis: [[0, 0.16, 0], [0, 0.17, 0]], lean: [90, 60], head: [0, -12], hold: 'flat', pole: [0.2, 0.6, -1], knee: [0, -1, 0], hand: [[0.25, 0.07, 0.36]], foot: [[0.1, 0.09, -0.86]], view: -1.2, cycle: 7 },
    pil_plank: { pelvis: [[0, 0.44, 0.24], [0, 0.33, 0.33]], lean: [70, 54], hold: 'flat', pole: [0.6, 0, -1], knee: [0, -1, 0.2], hand: [[0.2, 0.06, 0.72]], foot: [[0.1, 0.08, -0.42]], view: -1.2, cycle: 8 },
    pil_child: { ...ALL_FOURS, pelvis: [[0, 0.5, 0], [0, 0.27, -0.33]], lean: [82, 98], hand: [[0.2, 0.05, 0.58]], foot: [KNEELING], cycle: 9 },
  };
  /* Con implementos. gear: piezas que siguen al cuerpo (ver buildMatGear). De pie no va colchoneta. */
  const FEET = [[0.12, 0.05, 0.02]], TALL = [0, 0.92, 0], LOW = [0, 0.62, -0.3];
  const STAND = { props: [], pelvis: [TALL], lean: [0], foot: FEET, hold: 'down', pole: [0.3, -1, -0.2], knee: [0, 0, 1], view: -0.75, cycle: 5 };
  const SQUAT = { ...STAND, pelvis: [TALL, LOW], lean: [0, 35], head: [0, -20], view: -1.0, cycle: 6 };
  const HINGE = { ...STAND, pelvis: [[0, 0.83, -0.22]], lean: [66], head: [-20], hand: [[0.24, 0.5, 0.22], [0.26, 0.82, 0.06]], pole: [0.5, 1, -0.6], view: -1.0 };
  const CURL = { ...STAND, hand: [[0.22, 0.87, 0.12], [0.22, 1.26, 0.22]], hold: 'up', pole: [0, -0.3, -1] };
  const PRESS_UP = { ...STAND, hand: [[0.27, 1.4, 0.2], [0.24, 1.91, 0.05]] };
  const SITTING = { pelvis: [[0, 0.16, 0]], lean: [0], foot: [[0.12, 0.11, 0.82]], hold: 'down', pole: [0.4, -0.2, -1], knee: [0, 1, 0], view: -1.05, cycle: 5 };
  const BENT_LEGS = [[0.13, 0.08, 0.42]];
  const BRIDGE = PILATES_DEFS.pil_bridge, CLAM = PILATES_DEFS.pil_clam, HUNDRED = PILATES_DEFS.pil_hundred;
  const AT_BARRE = { ...STAND, hand: [[0.2, 1.03, 0.38]], grip: [0.2, 0.985, 0.42], pole: [0.5, -1, -0.4], gear: [{ type: 'barre', y: 0.98, z: 0.42 }], view: -2.0 };
  const HANDS_BAR = { type: 'bar' }, TO_FEET = { type: 'band', to: 'feet' };
  const TOOL_DEFS = {
    pil_bar_press: { ...PRESS_UP, gear: [HANDS_BAR] },
    pil_bar_squat: { ...SQUAT, hand: [[0.22, 1.3, 0.5], [0.22, 1.0, 0.48]], gear: [HANDS_BAR] },
    pil_bar_curl: { ...CURL, gear: [HANDS_BAR] },
    pil_bar_row: { ...HINGE, gear: [HANDS_BAR] },
    pil_bar_reach: { ...SITTING, lean: [0, 36], head: [0, 10], hand: [[0.2, 0.6, 0.52], [0.2, 0.36, 0.76]], gear: [HANDS_BAR] },
    pil_bar_bridge: { ...BRIDGE, hold: 'down', hand: [[0.3, 0.27, -0.06], [0.3, 0.48, -0.13]], gear: [HANDS_BAR] },
    pil_bar_pullover: { ...FACE_UP, hold: 'down', hand: [[0.2, 0.7, -0.45], [0.2, 0.36, -0.95]], foot: BENT_LEGS, pole: [1, 0.2, 0.3], gear: [HANDS_BAR], cycle: 6 },

    pil_eb_curl: { ...CURL, gear: [HANDS_BAR, TO_FEET] },
    pil_eb_press: { ...PRESS_UP, gear: [HANDS_BAR, TO_FEET] },
    pil_eb_squat: { ...SQUAT, hand: [[0.25, 1.36, 0.16], [0.25, 1.0, 0.14]], gear: [HANDS_BAR, TO_FEET] },
    pil_eb_row: { ...SITTING, hand: [[0.2, 0.45, 0.48], [0.22, 0.4, 0.16]], gear: [HANDS_BAR, TO_FEET] },
    pil_eb_legs: { ...FACE_UP, hold: 'down', hand: [[0.22, 0.42, -0.3]], pole: [1, -0.4, 0.3], foot: [KNEES_UP, [0.1, 0.68, 0.66]], gear: [HANDS_BAR, TO_FEET], cycle: 6 },

    pil_br_heel: { ...AT_BARRE, pelvis: [TALL, [0, 0.99, 0.02]], foot: [[0.12, 0.05, 0.02], [0.12, 0.13, 0.02]] },
    pil_br_plie: { ...AT_BARRE, pelvis: [TALL, [0, 0.66, 0]], foot: [[0.27, 0.05, 0.02]], knee: [1, 0, 0.7], view: -2.4 },
    pil_br_back: { ...AT_BARRE, lean: [0, 10], footL: [[0.1, 0.05, 0.02], [0.1, 0.38, -0.66]], footR: flip(FEET), view: -1.6 },
    pil_br_side: { ...AT_BARRE, footL: [[0.12, 0.05, 0.02], [0.6, 0.27, 0.02]], footR: flip(FEET), view: -2.7 },
    pil_br_squat: { ...AT_BARRE, pelvis: [TALL, [0, 0.6, -0.3]], lean: [0, 28], view: -1.6 },
    pil_br_stretch: { ...AT_BARRE, pelvis: [[0, 0.91, -0.45], [0, 0.9, -0.55]], lean: [48, 78], head: [0, 5], foot: [[0.12, 0.05, -0.48]], view: -1.5, cycle: 8 },

    pil_bd_pull: { ...STAND, hand: [[0.13, 1.33, 0.52], [0.52, 1.33, 0.26]], gear: [{ type: 'band', to: 'hands' }], view: -0.5 },
    pil_bd_side: { ...STAND, hold: 'rest', pelvis: [[0, 0.89, 0], [0.13, 0.87, 0]], hand: [[0.27, 0.98, 0.1]], handL: [[0.27, 0.98, 0.1], [0.4, 0.96, 0.1]], handR: [[-0.27, 0.98, 0.1], [-0.14, 0.96, 0.1]],
      pole: [1, 0, -0.5], footL: [[0.12, 0.05, 0.02], [0.42, 0.05, 0.02]], footR: flip(FEET), gear: [{ type: 'loop', at: 'feet' }], view: -0.35 },
    pil_bd_row: { ...SITTING, hold: 'post', hand: [[0.16, 0.42, 0.48], [0.22, 0.4, 0.1]], gear: [TO_FEET] },
    pil_bd_bridge: { ...BRIDGE, knee: [0.35, 1, 0], gear: [{ type: 'loop', at: 'knees' }], view: -0.9 },
    pil_bd_clam: { ...CLAM, gear: [{ type: 'loop', at: 'knees' }] },
    pil_bd_leg: { ...FACE_UP, hold: 'post', hand: [[0.08, 0.6, -0.2], [0.08, 0.58, -0.28]], pole: [1, -0.4, 0], footL: [[0.1, 0.94, 0.3], [0.1, 0.99, 0.02]], footR: [[-0.13, 0.08, 0.48]], gear: [{ type: 'band', to: 'footL' }], cycle: 8 },

    pil_bs_chest: { ...STAND, hold: 'palms', hand: [[0.15, 1.2, 0.24], [0.125, 1.2, 0.24]], pole: [1, -0.2, 0], gear: [{ type: 'ball', at: 'hands', r: 0.12 }], view: -0.6 },
    pil_bs_squat: { ...SQUAT, hold: 'rest', hand: [[0.25, 0.98, 0.24], [0.2, 0.75, 0.3]], pole: [1, -0.3, -0.5], knee: [0.12, 0, 1], gear: [{ type: 'ball', at: 'knees', r: 0.1 }], view: -0.8 },
    pil_bs_bridge: { ...BRIDGE, foot: [[0.17, 0.08, 0.42]], knee: [0.15, 1, 0], gear: [{ type: 'ball', at: 'knees', r: 0.1 }], view: -0.9 },
    pil_bs_hundred: { ...HUNDRED, foot: [[0.16, 0.59, 0.45]], knee: [0.15, 1, -0.3], gear: [{ type: 'ball', at: 'knees', r: 0.1 }], view: -0.9 },

    pil_bb_squat: { ...SQUAT, hold: 'palms', hand: [[0.34, 1.2, 0.34], [0.34, 0.98, 0.34]], pole: [1, -0.4, 0], gear: [{ type: 'ball', at: 'hands', r: 0.3, dz: 0.1 }] },
    pil_bb_march: { ...STAND, pelvis: [[0, 0.76, 0]], hold: 'rest', hand: [[0.22, 0.86, 0.26]], pole: [1, -0.2, -0.6], footL: [[0.15, 0.27, 0.42], [0.15, 0.05, 0.42], [0.15, 0.05, 0.42]], footR: flip([[0.15, 0.05, 0.42], [0.15, 0.05, 0.42], [0.15, 0.27, 0.42]]), gear: [{ type: 'ball', pos: [[0, 0.325, 0]], r: 0.325 }], view: -0.9, cycle: 6 },
    pil_bb_reach: { ...ALL_FOURS, pelvis: [[0, 0.49, -0.2], [0, 0.44, -0.27]], lean: [48, 76], hand: [[0.2, 0.76, 0.42], [0.2, 0.76, 0.6]], foot: [[0.1, 0.07, -0.62]], gear: [{ type: 'ball', pos: [[0, 0.375, 0.5], [0, 0.375, 0.7]], r: 0.325 }], cycle: 7 },
    pil_bb_bridge: { ...BRIDGE, foot: [[0.1, 0.76, 0.58]], gear: [{ type: 'ball', pos: [[0, 0.375, 0.62]], r: 0.325 }] },

    pil_rg_chest: { ...STAND, hold: 'palms', hand: [[0.21, 1.2, 0.36], [0.17, 1.2, 0.36]], pole: [1, -0.4, 0], gear: [{ type: 'ring', at: 'hands', up: [0, 0, 1] }], view: -0.6 },
    pil_rg_over: { ...STAND, hold: 'palms', hand: [[0.21, 1.8, 0.24], [0.17, 1.8, 0.24]], pole: [1, 0, 0.2], gear: [{ type: 'ring', at: 'hands', up: [0, 1, 0.3] }], view: -0.6 },
    pil_rg_bridge: { ...BRIDGE, foot: [[0.2, 0.08, 0.42]], knee: [0.4, 1, 0], gear: [{ type: 'ring', at: 'knees', up: [0, 1, 0.2], inset: 0.06 }], view: -0.7 },
    pil_rg_legs: { ...FACE_UP, hand: SIDES, foot: [[0.24, 0.96, 0.18], [0.19, 0.97, 0.18]], gear: [{ type: 'ring', at: 'feet', up: [0, 1, 0.1], inset: 0.045 }], view: -0.7, cycle: 5 },

    pil_wt_lateral: { ...STAND, hold: 'along', hand: [[0.28, 0.87, 0.03], [0.72, 1.36, 0.1]], pole: [0, -0.5, -1], gear: [{ type: 'weights' }], view: -0.4 },
    pil_wt_curl: { ...CURL, hand: [[0.25, 0.86, 0.06], [0.23, 1.28, 0.2]], gear: [{ type: 'weights' }] },
    pil_wt_squat: { ...SQUAT, hold: 'along', hand: [[0.28, 0.87, 0.03], [0.24, 1.0, 0.48]], gear: [{ type: 'weights' }] },
    pil_wt_row: { ...HINGE, hold: 'along', gear: [{ type: 'weights' }] },
    pil_wt_fly: { ...FACE_UP, hold: 'back', hand: [[0.12, 0.7, -0.45], [0.7, 0.26, -0.45]], pole: [0.3, -1, 0.2], foot: BENT_LEGS, gear: [{ type: 'weights' }], view: -0.7, cycle: 6 },
  };
  for (const [id, def] of Object.entries({ ...PILATES_DEFS, ...TOOL_DEFS })) DEFS[id] = { mode: 'mat', props: ['mat'], ...def };

  // Levantar la barra del suelo (y dejarla, al revés). Solo se usa en "Cómo armar".
  const PICKUP = {
    mode: 'standing', handle: 'barbell', hold: 'down', pelvis: [[0, 0.56, -0.3], [0, 0.92, 0]], lean: [1.05, 0],
    handPath: [[0.27, 0.27, 0.17], [0.25, 0.92, 0.12]], pole: [0.6, 0, -1], view: -1.0,
  };

  /* ---------- utilidades 3D ---------- */

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpArr = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const mirror = (arr, s) => [arr[0] * s, arr[1], arr[2]];

  function ellipsoid(material, pos, scale, rot = [0, 0, 0]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), material);
    m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot);
    return m;
  }

  function box(material, pos, size, rot = [0, 0, 0]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    m.position.set(...pos); m.rotation.set(...rot);
    return m;
  }

  // Cilindro de radio r entre dos puntos (para cables, barras, postes).
  function rod(material, r) {
    return new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 16), material);
  }
  function placeRod(mesh, a, b) {
    const d = b.clone().sub(a);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.scale.set(1, Math.max(d.length(), 0.001), 1);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }

  // Orienta un segmento: eje y del grupo = hueso, eje z = "frente" (lado contrario al codo).
  function orientSegment(group, from, to, front) {
    const y = to.clone().sub(from).normalize();
    const z = front.clone().sub(y.clone().multiplyScalar(front.dot(y)));
    if (z.lengthSq() < 1e-6) z.set(0, 0, 1);
    z.normalize();
    const x = new THREE.Vector3().crossVectors(y, z);
    group.position.copy(from);
    group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }

  // Cinemática inversa de 2 huesos: devuelve la posición del codo (o rodilla).
  function solveJoint(root, target, l1, l2, pole) {
    const toT = target.clone().sub(root);
    const d = Math.min(Math.max(toT.length(), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.002);
    const dir = toT.normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
    const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
    if (p.lengthSq() < 1e-6) p.set(0, 0, -1);
    p.normalize();
    return root.clone().add(dir.multiplyScalar(a)).add(p.multiplyScalar(h));
  }

  /* ---------- maniquí ---------- */

  /* Mano con palma, 4 dedos de 3 falanges y pulgar. Dos versiones: cerrada alrededor de una barra
     y abierta. Ejes: x = hacia el pulgar (mano derecha), y = de la muñeca a los nudillos, z = hacia
     donde mira la palma. Cerrada: el origen es el centro de la barra. Abierta: la muñeca. */
  const GRIP_Y = 0.078, GRIP_Z = 0.022;        // de la muñeca al centro de la barra
  function buildHand(s) {
    const skin = new THREE.MeshStandardMaterial({ color: COLORS.hand, roughness: 0.6 });
    const nail = new THREE.MeshStandardMaterial({ color: COLORS.nail, roughness: 0.6 });
    const side = s === -1 ? 1 : -1;            // s = -1 es la mano derecha del maniquí
    const group = new THREE.Group();
    const closed = new THREE.Group(), open = new THREE.Group();
    group.add(closed, open);
    const bone = (parent, a, b, r, m = skin) => { const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, V(...a).distanceTo(V(...b)), 4, 10), m); placeAlong(c, V(...a), V(...b)); parent.add(c); };
    const chain = (parent, pts, r) => pts.slice(1).forEach((p, i) => bone(parent, pts[i], p, r - i * 0.0007, i === pts.length - 2 ? nail : skin));
    // Cerrada
    closed.add(ellipsoid(skin, [0, -0.034, -0.026], [0.045, 0.047, 0.016]));
    bone(closed, [0, -GRIP_Y - 0.01, -GRIP_Z], [0, -0.05, -0.026], 0.025);
    [-0.033, -0.0115, 0.01, 0.0315].forEach((x, i) => {
      const k = [0.92, 1, 1.04, 1][i];
      chain(closed, [[x * side, 0.006, -0.029], [x * side, 0.031 * k, -0.008], [x * side, 0.023 * k, 0.022], [x * side, -0.008, 0.027]], 0.0105);
    });
    chain(closed, [[0.03 * side, -0.05, -0.018], [0.046 * side, -0.03, 0.008], [0.036 * side, -0.012, 0.03], [0.012 * side, -0.004, 0.038]], 0.0115);
    // Abierta
    open.add(ellipsoid(skin, [0, 0.05, 0], [0.043, 0.05, 0.014]));
    bone(open, [0, -0.01, 0], [0, 0.03, 0], 0.024);
    [-0.033, -0.0115, 0.01, 0.0315].forEach((x, i) => {
      const k = [0.85, 1, 1.05, 0.98][i], fan = x * 0.35;
      chain(open, [[x * side, 0.09, 0], [(x + fan * 0.4) * side, 0.09 + 0.035 * k, 0.002], [(x + fan * 0.7) * side, 0.09 + 0.06 * k, 0.004], [(x + fan) * side, 0.09 + 0.08 * k, 0.008]], 0.0095);
    });
    chain(open, [[0.03 * side, 0.03, 0], [0.056 * side, 0.052, 0.004], [0.068 * side, 0.08, 0.006]], 0.011);
    return { group, closed, open };
  }
  // Cápsula entre dos puntos (sin deformar los extremos).
  function placeAlong(mesh, a, b) {
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  }

  function buildFigure(root) {
    const skin = new THREE.MeshStandardMaterial({ color: COLORS.body, roughness: 0.55, metalness: 0.05 });
    const muscles = [];
    const muscle = (id, parent, pos, scale, rot) => {
      const m = ellipsoid(new THREE.MeshStandardMaterial({ color: COLORS.idle, roughness: 0.4 }), pos, scale, rot);
      m.userData.muscle = id;
      parent.add(m);
      muscles.push(m);
    };

    // Torso: su origen es la cadera (pelvis). Todo lo de acá se inclina junto.
    const torso = new THREE.Group();
    torso.add(ellipsoid(skin, [0, -0.06, 0], [0.175, 0.11, 0.11]));   // cadera
    torso.add(ellipsoid(skin, [0, 0.08, 0], [0.155, 0.17, 0.1]));     // abdomen
    torso.add(ellipsoid(skin, [0, 0.33, 0], [0.19, 0.25, 0.115]));    // tórax
    // Cuello y cabeza giran desde la base del cuello.
    const head = new THREE.Group(); head.position.y = 0.5; torso.add(head);
    const neck = rod(skin, 0.05); placeRod(neck, V(0, 0, 0), V(0, 0.12, 0)); head.add(neck);
    head.add(ellipsoid(skin, [0, 0.21, 0.01], [0.095, 0.12, 0.105]));
    for (const s of [-1, 1]) {
      torso.add(ellipsoid(skin, [s * 0.2, 0.48, 0], [0.068, 0.06, 0.065]));
      muscle('chest', torso, [s * 0.085, 0.41, 0.085], [0.09, 0.07, 0.045], [0, 0, s * -0.15]);
      muscle('front_delts', torso, [s * 0.215, 0.485, 0.03], [0.055, 0.065, 0.045]);
      muscle('rear_delts', torso, [s * 0.215, 0.485, -0.03], [0.055, 0.065, 0.045]);
      muscle('traps', torso, [s * 0.075, 0.53, -0.045], [0.085, 0.04, 0.05], [0, 0, s * -0.35]);
      muscle('mid_back', torso, [s * 0.065, 0.38, -0.085], [0.06, 0.08, 0.04]);
      muscle('lats', torso, [s * 0.125, 0.24, -0.06], [0.065, 0.14, 0.055], [0, 0, s * 0.22]);
      muscle('abs', torso, [s * 0.04, 0.21, 0.096], [0.04, 0.04, 0.018]);
      muscle('abs', torso, [s * 0.04, 0.12, 0.094], [0.04, 0.04, 0.018]);
      muscle('abs', torso, [s * 0.038, 0.03, 0.09], [0.038, 0.042, 0.018]);
    }
    root.add(torso);

    // Segmentos de brazos y piernas: cada uno es un grupo cuyo eje y va a lo largo del hueso.
    const segment = (length, radius) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 8, 20), skin);
      m.position.y = length / 2;
      g.add(m);
      root.add(g);
      return g;
    };
    const limbs = {};
    for (const s of [-1, 1]) {
      const upper = segment(L.upperArm, 0.047);
      muscle('biceps', upper, [0, 0.15, 0.03], [0.036, 0.095, 0.033]);
      muscle('triceps', upper, [0, 0.15, -0.03], [0.038, 0.1, 0.035]);
      const lower = segment(L.forearm, 0.04);
      muscle('forearms', lower, [0, 0.085, 0.01], [0.05, 0.1, 0.05]);
      const hand = buildHand(s);
      root.add(hand.group);
      const thigh = segment(L.thigh, 0.07);
      const shin = segment(L.shin, 0.052);
      const foot = ellipsoid(skin, [0, 0, 0], [0.045, 0.03, 0.1]);
      root.add(foot);
      limbs[s] = { upper, lower, hand, thigh, shin, foot };
    }
    return { torso, head, limbs, muscles };
  }

  /* ---------- máquina, muebles y accesorios ---------- */

  // Matriz que pone la máquina en su lugar alrededor del maniquí (que siempre está en el origen).
  function placement(at) {
    const turn = (rotY, x, z) => new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z);
    if (at.face === 'out') return turn(0, 0, -at.d);
    if (at.face === 'in') return turn(Math.PI, 0, at.d);
    if (at.face === 'side') return turn(Math.PI / 2, -at.d, at.shift || 0);
    const [x, , z] = Machine3D.TOWER.pos;
    const toTower = turn(Math.PI / 2, x, z).invert();
    return at.face === 'towerOut' ? toTower : turn(Math.PI, 0, at.d).multiply(toTower);
  }

  /* ---------- pesos libres ----------
     Medidas aproximadas de las fotos: r = radio, w = grosor. */
  const PLATE3D = { iron: { r: 0.125, w: 0.026, color: 0x25272c }, plastic: { r: 0.11, w: 0.042, color: 0x17181b, holes: true }, small: { r: 0.085, w: 0.02, color: 0x2c2f35 } };
  const BAR = { half: 0.8, stop: 0.55, r: 0.0125, nut: 0xc4c8cf };
  const HANDLE = { half: 0.19, stop: 0.065, r: 0.0135, nut: 0xd2382e };
  const std = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  // Disco de eje x.
  function disc(material, r, w, sides = 40) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, sides), material);
    m.rotation.z = Math.PI / 2;
    return m;
  }

  /* Barra o mango con discos: grupo con el eje en x y el centro en el origen.
     plates / nuts: piezas móviles; userData.x = dónde quedan puestas. */
  function buildLoaded(spec, side, gripColor) {
    const group = new THREE.Group(), plates = [], nuts = [];
    const metal = std(0xc4c8cf, 0.25, 0.7);
    const tube = (a, b, r, m) => { const c = rod(m, r); placeRod(c, V(a, 0, 0), V(b, 0, 0)); group.add(c); };
    tube(-spec.half, spec.half, spec.r, metal);
    tube(-spec.stop, spec.stop, spec.r * 1.2, gripColor ? std(gripColor) : metal);
    for (const s of [-1, 1]) {
      const stop = disc(metal, spec.r * 2, 0.012, 20); stop.position.x = s * spec.stop; group.add(stop);
      let x = spec.stop + 0.006;
      side.forEach(key => {
        const p = PLATE3D[key], g = new THREE.Group();
        g.add(disc(std(p.color), p.r, p.w));
        for (const f of [-1, 1]) { const hub = disc(std(0x34373e), p.r * 0.36, 0.004); hub.position.x = f * (p.w / 2 + 0.001); g.add(hub); }
        if (p.holes) for (let i = 0; i < 6; i++) for (const f of [-1, 1]) {
          const h = disc(std(0x4a4e57), 0.011, 0.003, 14), a = i * Math.PI / 3;
          h.position.set(f * (p.w / 2 + 0.001), Math.cos(a) * p.r * 0.66, Math.sin(a) * p.r * 0.66); g.add(h);
        }
        x += p.w / 2; g.position.x = g.userData.x = s * x; x += p.w / 2 + 0.002;
        g.userData.side = s;
        group.add(g); plates.push(g);
      });
      const nut = new THREE.Group(), nm = std(spec.nut, 0.4, 0.4);
      nut.add(disc(nm, 0.024, 0.022, 20));
      for (let i = 0; i < 3; i++) { const b = box(nm, [0, 0, 0], [0.02, 0.082, 0.016]); b.rotation.x = i * Math.PI / 3; nut.add(b); }
      nut.position.x = nut.userData.x = s * (x + 0.012); nut.userData.side = s;
      group.add(nut); nuts.push(nut);
    }
    return { group, plates, nuts };
  }

  function buildHex() {
    const group = new THREE.Group(), blue = std(0x2b3fc4, 0.6);
    const bar = rod(blue, 0.015); placeRod(bar, V(-0.1, 0, 0), V(0.1, 0, 0)); group.add(bar);
    for (const x of [-0.095, 0.095]) { const w = disc(blue, 0.06, 0.075, 6); w.position.x = x; group.add(w); }
    return { group, plates: [], nuts: [] };
  }
  function buildKettlebell() {
    const group = new THREE.Group(), iron = std(0x2f3239, 0.55, 0.2);
    group.add(ellipsoid(iron, [0, -0.155, 0], [0.095, 0.09, 0.095]));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 28), iron); base.position.y = -0.24; group.add(base);
    const seg = (a, b) => { const c = rod(iron, 0.016); placeRod(c, V(...a), V(...b)); group.add(c); };
    seg([-0.06, 0, 0], [0.06, 0, 0]);
    for (const s of [-1, 1]) { seg([s * 0.06, 0, 0], [s * 0.075, -0.1, 0]); group.add(ellipsoid(iron, [s * 0.06, 0, 0], [0.016, 0.016, 0.016])); }
    return { group, plates: [], nuts: [] };
  }
  function buildWheel() {
    const group = new THREE.Group();
    const bar = rod(std(0x1b1c20, 0.9), 0.016); placeRod(bar, V(-0.19, 0, 0), V(0.19, 0, 0)); group.add(bar);
    for (const x of [-0.03, 0.03]) {
      const tire = disc(std(0x17181b), 0.09, 0.03); tire.position.x = x; group.add(tire);
      for (const f of [-1, 1]) { const rim = disc(std(0x1f9d57), 0.062, 0.004); rim.position.x = x + f * 0.015; group.add(rim); }
    }
    return { group, plates: [], nuts: [] };
  }

  /* Lo que va en las manos: una pieza, o dos si son mancuernas. rest = dónde espera en el piso.
     side: discos por lado (Logic.loadFor); null = mancuernas hexagonales, que no se arman. */
  function buildGear(root, type, side) {
    const lowest = side && side.length ? Math.max(...side.map(k => PLATE3D[k].r)) : 0.045;
    let items, rest;
    if (type === 'barbell') { items = [buildLoaded(BAR, side || [])]; rest = [V(0, lowest + MAT_H, 0.17)]; }
    else if (type === 'dumbbell') {
      items = [-1, 1].map(() => side ? buildLoaded(HANDLE, side, 0xd58a96) : buildHex());
      rest = [-1, 1].map(s => V(s * 0.42, side ? lowest : 0.054, 0.5));
    } else if (type === 'kettlebell') { items = [buildKettlebell()]; rest = [V(0, 0.25, 0.2)]; }
    else { items = [buildWheel()]; rest = [V(0, 0.09, 0.45)]; }
    items.forEach(i => root.add(i.group));
    return { type, gear: true, items: items.map(i => i.group), rest, plates: items.flatMap(i => i.plates), nuts: items.flatMap(i => i.nuts) };
  }
  const alignX = (g, axis) => g.quaternion.setFromUnitVectors(V(1, 0, 0), axis);
  function placeGear(h, def, pose) {
    const left = pose.hands[1], right = pose.hands[-1];
    if (h.items.length === 2) h.items.forEach((g, i) => { g.position.copy(i ? left : right); alignX(g, pose.axis[i ? 1 : -1]); });
    else if (def.oneArm) { h.items[0].position.copy(left); alignX(h.items[0], pose.axis[1]); }
    else { h.items[0].position.copy(left).add(right).multiplyScalar(0.5); h.items[0].quaternion.identity(); }
  }

  const MAT_H = 0.05;
  // Colchoneta azul con esquinas rojas (o la negra).
  function buildMat(size, color, corners) {
    const g = new THREE.Group();
    g.add(box(std(color, 0.9), [0, size[1] / 2, 0], size));
    if (corners) for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(std(0xb3263a, 0.8), [x * (size[0] / 2 - 0.06), size[1] / 2 + 0.001, z * (size[2] / 2 - 0.06)], [0.122, size[1], 0.122]));
    return g;
  }

  function buildProps(root, def, side) {
    const metal = new THREE.MeshStandardMaterial({ color: COLORS.metal, roughness: 0.35, metalness: 0.5 });
    const pad = new THREE.MeshStandardMaterial({ color: COLORS.pad, roughness: 0.8 });
    const g = new THREE.Group();
    const post = (a, b, r = 0.025) => { const m = rod(metal, r); placeRod(m, V(...a), V(...b)); g.add(m); return m; };
    for (const p of def.props || []) {
      if (p === 'stool') { g.add(box(pad, [0, 0.42, -0.02], [0.42, 0.05, 0.4])); for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.14]) post([x, 0, z], [x, 0.4, z], 0.014); }
      if (p === 'mat') { const full = def.mode === 'mat'; const m = buildMat([full ? 0.72 : 0.62, MAT_H, full ? 1.95 : 1.3], 0x25306b, true); m.position.z = full ? 0 : def.mode === 'lying' ? -0.42 : -0.3; g.add(m); g.userData.mat = m; }
      if (p === 'bench') { g.add(box(pad, [-0.2, 0.45, 0.62], [0.42, 0.05, 0.4])); for (const x of [-0.38, -0.02]) for (const z of [0.46, 0.78]) post([x, 0, z], [x, 0.43, z], 0.014); }
      if (p === 'table') {
        g.add(box(pad, [0, 0.74, 1.3], [1.0, 0.05, 0.55]));
        for (const x of [-0.45, 0.45]) for (const z of [1.07, 1.53]) post([x, 0, z], [x, 0.72, z], 0.02);
      }
      if (p === 'pullbar') {
        for (const x of [-0.6, 0.6]) post([x, 0, 0.05], [x, 2.12, 0.05], 0.03).userData.noFit = true;
        post([-0.62, 2.12, 0.05], [0.62, 2.12, 0.05], 0.016);
      }
      if (p === 'chair') {
        g.add(box(pad, [0, 0.43, -0.32], [0.48, 0.05, 0.42]));
        for (const x of [-0.21, 0.21]) for (const z of [-0.14, -0.5]) post([x, 0, z], [x, 0.41, z], 0.018);
        g.add(box(pad, [0, 0.72, -0.52], [0.48, 0.5, 0.04]));
      }
    }
    // Sombra suave en el piso.
    const plank = def.mode === 'plank';
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, 0.001, plank ? 0.7 : 0.1);
    shadow.userData.noFit = true;
    shadow.scale.set(plank ? 0.9 : 0.6, plank ? 1.2 : 0.6, 1);
    g.add(shadow);
    root.add(g);

    let machine = null;
    if (def.at) {
      machine = Machine3D.build();
      machine.place = placement(def.at);
      machine.group.applyMatrix4(machine.place);
      root.add(machine.group);
      machine.set(def.machine || {});
    }
    const free = FREE_HANDLES.includes(def.handle) && !def.at;
    const handle = !def.handle ? null : free ? buildGear(root, def.handle, side) : buildHandle(root, def.handle);
    let cable = null;
    if (def.cable) {
      cable = rod(new THREE.MeshStandardMaterial({ color: COLORS.cable, roughness: 0.5 }), 0.005);
      cable.userData.noFit = true;
      cable.userData.anchor = V(...Machine3D[def.cable === 'high' ? 'HIGH' : 'LOW']).applyMatrix4(machine.place);
      root.add(cable);
    }
    return { group: g, machine, handle, cable };
  }

  /* Accesorios. Cada uno es un grupo con el mosquetón en el origen y el cable saliendo hacia +y;
     drop = distancia del mosquetón a las manos. Naranjos, para distinguirlos de la máquina. */
  const FREE_HANDLES = ['barbell', 'dumbbell', 'kettlebell', 'wheel'];
  const DROP = { long: 0.07, short: 0.07, rope: 0.2, grip: 0.13 };
  function buildHandle(root, type) {
    const metal = new THREE.MeshStandardMaterial({ color: COLORS.attach, roughness: 0.35, metalness: 0.4 });
    const grip = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.9 });
    const group = new THREE.Group(); root.add(group);
    const seg = (a, b, r, m = metal) => { const c = rod(m, r); placeRod(c, V(...a), V(...b)); group.add(c); return c; };
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 16), new THREE.MeshStandardMaterial({ color: 0xc4c8cf, roughness: 0.2, metalness: 0.8 }));
    const h = { type, group, drop: DROP[type] || 0 };
    if (type === 'dumbbell') {
      h.items = [-1, 1].map(() => {
        const d = new THREE.Group();
        const bar = rod(metal, 0.014); placeRod(bar, V(-0.1, 0, 0), V(0.1, 0, 0)); d.add(bar);
        for (const x of [-0.085, 0.085]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0x2456d6, roughness: 0.6 })); w.rotation.z = Math.PI / 2; w.position.x = x; d.add(w); }
        root.add(d);
        return d;
      });
      return h;
    }
    group.add(ring);
    const y = -h.drop;
    if (type === 'long' || type === 'short') {
      const half = type === 'long' ? 0.42 : 0.2;
      seg([0, -0.015, 0], [0, y, 0], 0.008);
      seg([-half, y, 0], [half, y, 0], 0.013);
      for (const s of [-1, 1]) {
        // La barra larga baja en las puntas; la corta es recta.
        if (type === 'long') { seg([s * half, y, 0], [s * 0.62, y - 0.09, 0], 0.013); seg([s * 0.5, y - 0.036, 0], [s * 0.62, y - 0.09, 0], 0.017, grip); }
        else seg([s * 0.09, y, 0], [s * 0.25, y, 0], 0.0165, grip);
      }
    } else if (type === 'rope') {
      h.ropes = [-1, 1].map(() => { const r = rod(metal, 0.013); root.add(r); return r; });
      h.knobs = [-1, 1].map(() => { const k = ellipsoid(grip, [0, 0, 0], [0.024, 0.024, 0.024]); root.add(k); return k; });
    } else if (type === 'grip') {
      for (const s of [-1, 1]) seg([0, -0.015, 0], [s * 0.065, y, 0], 0.006);
      seg([-0.065, y, 0], [0.065, y, 0], 0.015, grip);
    }
    return h;
  }

  /* Pone el accesorio: en las manos (mid = punto medio, axis = dirección de la barra, up = hacia el cable)
     o colgando de su polea, antes de tomarlo. */
  function placeHandle(h, mid, axis, up) {
    const y = up.clone().sub(axis.clone().multiplyScalar(up.dot(axis)));
    if (y.lengthSq() < 1e-6) y.set(0, 1, 0);
    y.normalize();
    const z = new THREE.Vector3().crossVectors(axis, y);
    h.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(axis, y, z));
    h.group.position.copy(mid).add(y.multiplyScalar(h.drop));
  }
  function placeRope(h, ring, ends) {
    ends.forEach((e, i) => { placeRod(h.ropes[i], ring, e); h.knobs[i].position.copy(e); });
  }

  /* Implementos de pilates. Cada uno devuelve { place(pose) }, que lo pone en su lugar en cada cuadro.
     bar: barra entre las manos · band: elástico de las manos a los pies (to: feet), a un pie (footL) o entre
     las manos (hands) · loop: elástico cerrado en rodillas o pies (at) · ball: pelota de radio r entre dos partes
     (at) o en un punto (pos) · ring: aro entre dos partes, en el plano de up · weights: mancuernas livianas ·
     barre: barra fija a la pared. */
  function buildMatGear(parent, g) {
    const color = new THREE.MeshStandardMaterial({ color: COLORS.attach, roughness: 0.5 });
    const add = m => { parent.add(m); return m; };
    const line = r => add(rod(color, r));
    const X = V(1, 0, 0);
    if (g.type === 'bar') {
      const bar = line(0.015);
      return { place: p => { const d = p.hands[1].clone().sub(p.hands[-1]).normalize().multiplyScalar(0.22); placeRod(bar, p.hands[-1].clone().sub(d), p.hands[1].clone().add(d)); } };
    }
    if (g.type === 'band') {
      const a = line(0.008), b = line(0.008);
      if (g.to === 'hands') { b.visible = false; return { place: p => placeRod(a, p.hands[-1], p.hands[1]) }; }
      return { place: p => { placeRod(a, p.hands[1], p.feet[1]); placeRod(b, p.hands[-1], g.to === 'footL' ? p.feet[1] : p.feet[-1]); } };
    }
    if (g.type === 'loop') {
      // Dos tramos, por delante y por detrás de las piernas.
      const front = line(0.013), rear = line(0.013), off = g.at === 'knees' ? 0.07 : 0.055;
      return { place: p => {
        const a = p[g.at][-1].clone(), b = p[g.at][1].clone();
        const along = b.clone().sub(p.hips[1]).normalize(), side = new THREE.Vector3().crossVectors(b.clone().sub(a).normalize(), along).normalize().multiplyScalar(off);
        if (g.at === 'knees') { a.lerp(p.hips[-1], 0.15); b.lerp(p.hips[1], 0.15); } else { a.y += 0.06; b.y += 0.06; }
        placeRod(front, a.clone().add(side), b.clone().add(side)); placeRod(rear, a.sub(side), b.sub(side));
      } };
    }
    if (g.type === 'ball') {
      const ball = add(ellipsoid(color, [0, 0, 0], [g.r, g.r, g.r]));
      return { place: p => { if (g.pos) ball.position.set(...along(g.pos, p.t)); else { ball.position.copy(p[g.at][1]).add(p[g.at][-1]).multiplyScalar(0.5); ball.position.z += g.dz || 0; } } };
    }
    if (g.type === 'ring') {
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.013, 12, 48), color));
      const up = V(...g.up).normalize();
      ring.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, up, new THREE.Vector3().crossVectors(X, up)));
      return { place: p => { const a = p[g.at][1], b = p[g.at][-1]; ring.position.copy(a).add(b).multiplyScalar(0.5); ring.scale.set(Math.max(0.05, a.distanceTo(b) / 2 - (g.inset || 0)) / 0.19, 1, 1); } };
    }
    if (g.type === 'weights') {
      const items = { 1: line(0.012), [-1]: line(0.012) };
      const ends = [1, -1].flatMap(s => [-1, 1].map(k => ({ s, k, m: add(ellipsoid(color, [0, 0, 0], [0.034, 0.034, 0.034])) })));
      return { place: p => {
        for (const s of [1, -1]) { const d = p.axis[s].clone().multiplyScalar(0.075); placeRod(items[s], p.hands[s].clone().sub(d), p.hands[s].clone().add(d)); }
        ends.forEach(({ s, k, m }) => m.position.copy(p.hands[s]).add(p.axis[s].clone().multiplyScalar(k * 0.075)));
      } };
    }
    if (g.type === 'barre') {
      const bar = line(0.02); placeRod(bar, V(-0.7, g.y, g.z), V(0.7, g.y, g.z));
      const metal = new THREE.MeshStandardMaterial({ color: COLORS.metal, roughness: 0.5 });
      for (const x of [-0.6, 0.6]) { const m = add(rod(metal, 0.016)); placeRod(m, V(x, g.y, g.z), V(x, g.y, g.z + 0.16)); }
      return { place: () => {} };
    }
    throw new Error(`Implemento desconocido: ${g.type}`);
  }

  /* ---------- pose de cada cuadro ---------- */

  const isRest = (def, s) => def.oneArm && s === -1;

  // Punto de una lista de posiciones: t = 0 la primera, 1 la última.
  function along(list, t) {
    const x = t * (list.length - 1), i = Math.min(Math.floor(x), list.length - 2);
    return list.length === 1 ? list[0] : Array.isArray(list[0]) ? lerpArr(list[i], list[i + 1], x - i) : lerp(list[i], list[i + 1], x - i);
  }

  function matPose(def, t) {
    const pose = { t, wrist: 0, hands: {}, shoulders: {}, hips: {}, feet: {}, knees: {}, kneePoles: {} };
    pose.pelvis = V(...along(def.pelvis, t));
    pose.torsoRot = along(def.lean, t) * DEG;
    pose.headRot = along(def.head || [0], t) * DEG;
    const rot = new THREE.Euler(pose.torsoRot, 0, 0);
    for (const s of [-1, 1]) {
      const side = s === 1 ? 'L' : 'R';
      const at = part => def[part + side] ? V(...along(def[part + side], t)) : V(...mirror(along(def[part], t), s));
      pose.shoulders[s] = V(...mirror(L.shoulder, s)).applyEuler(rot).add(pose.pelvis);
      pose.hips[s] = V(...mirror(L.hip, s)).applyEuler(rot).add(pose.pelvis);
      pose.hands[s] = at('hand');
      pose.feet[s] = at('foot');
      pose.kneePoles[s] = V(...(def['knee' + side] ? along(def['knee' + side], t) : mirror(def.knee || [0, 1, 0], s)));
    }
    return pose;
  }

  function computePose(def, t) {
    if (def.mode === 'mat') return matPose(def, t);
    const pose = { t, hands: {}, shoulders: {}, hips: {}, feet: {}, knees: {} };
    let pelvis, torsoRot = lerp(...(def.lean || [0, 0]), t), kneePole;

    if (def.mode === 'plank') {
      const theta = lerp(def.theta[0], def.theta[1], t);
      const b = V(0, Math.cos(theta), Math.sin(theta));
      pelvis = V(0, 0.04, 0).add(b.clone().multiplyScalar(0.86));
      torsoRot = theta;
      kneePole = V(0, 1, 0);
    } else if (def.mode === 'dip') {
      pelvis = V(...lerpArr(def.pelvis[0], def.pelvis[1], t));
      kneePole = V(0, 1, 0.3);
    } else if (def.mode === 'free') {
      pelvis = V(...lerpArr(def.pelvis[0], def.pelvis[1], t));
      kneePole = V(...(def.kneePole || [0, 0, 1]));
    } else if (def.mode === 'standing') {
      pelvis = def.pelvis ? V(...lerpArr(...def.pelvis, t)) : V(0, 0.92, 0); kneePole = V(0, 0, 1);
    } else if (def.mode === 'lying') {
      pelvis = V(0, 0.17, 0); kneePole = V(0, 1, 0);
    } else if (def.mode === 'kneel') {
      pelvis = V(...lerpArr(...def.pelvis, t)); kneePole = V(0, -1, 0.6);
    } else if (def.mode === 'floorSeat') {
      pelvis = V(0, 0.12, 0); kneePole = V(0, 1, 0);
    } else {
      pelvis = V(0, 0.54, 0); kneePole = V(0, 0.4, 1);
    }
    pose.pelvis = pelvis;
    pose.torsoRot = torsoRot;
    pose.kneePole = kneePole;
    pose.wrist = def.wrist ? lerp(def.wrist[0], def.wrist[1], t) : 0;

    const rot = new THREE.Euler(torsoRot, 0, 0);
    for (const s of [-1, 1]) {
      pose.shoulders[s] = V(...mirror(L.shoulder, s)).applyEuler(rot).add(pelvis);
      pose.hips[s] = V(...mirror(L.hip, s)).applyEuler(rot).add(pelvis);
      if (def.handPath) pose.hands[s] = V(...mirror(lerpArr(...def.handPath, t), s));
      else if (def.handWorld) pose.hands[s] = V(...mirror(def.handWorld, s));
      else if (isRest(def, s)) pose.hands[s] = V(...mirror(def.rest, s)).add(pose.shoulders[s]);
      else if (def.hand) pose.hands[s] = V(...mirror(lerpArr(def.hand[0], def.hand[1], t), s)).add(pose.shoulders[s]);

      if (def.feet) pose.feet[s] = V(...mirror(lerpArr(def.feet[0], def.feet[1], t), s));
      else if (def.feetRel) pose.feet[s] = V(...mirror(lerpArr(def.feetRel[0], def.feetRel[1], t), s)).add(pelvis);
      else if (def.mode === 'plank') pose.feet[s] = V(s * 0.1, 0.04, 0);
      else if (def.mode === 'dip') pose.feet[s] = V(s * 0.14, 0.04, 0.62);
      else if (def.mode === 'standing') pose.feet[s] = V(s * 0.12, 0.04, 0.03);
      else if (def.mode === 'lying') pose.feet[s] = V(s * 0.15, 0.04, 0.46);
      else if (def.mode === 'kneel') pose.feet[s] = V(s * 0.1, 0.12, -0.42);
      else if (def.mode === 'floorSeat') pose.feet[s] = V(s * 0.15, 0.13, 0.8);
      else { const [x, z] = def.stance || [0.17, 0.5]; pose.feet[s] = V(s * x, 0.04, z); }
    }
    return pose;
  }

  /* Orientación de la mano. dir = hacia dónde apuntan los nudillos, thumb = hacia dónde queda el pulgar,
     palm = hacia dónde mira la palma. La mano izquierda es el espejo de la derecha. */
  function handFrame(hold, s, forearm, pose, motion) {
    const inward = V(-s, 0, 0);                          // hacia el centro del cuerpo
    let thumb, dir = forearm.clone();
    if (hold === 'flat') { thumb = inward; dir = V(0, 0, 1); }
    else if (hold === 'pad') { const palm = motion.clone(); dir = V(0, 1, 0); thumb = new THREE.Vector3().crossVectors(dir, palm).multiplyScalar(-s); }
    else if (hold === 'palms') { thumb = V(0, 1, 0); dir = V(0, 0.3, 1); }
    else if (hold === 'support') { thumb = V(0, 0, 1); dir = V(s, -0.5, 0); }
    else if (hold === 'hammer') thumb = V(0, forearm.z, -forearm.y);
    else thumb = { down: inward, up: inward.clone().negate(), post: V(0, 1, 0), along: V(0, 0, 1), back: V(0, 0, -1), rest: V(0, 0, 1) }[hold];
    if (pose.wrist) dir.applyAxisAngle(V(1, 0, 0), pose.wrist);
    dir.sub(thumb.clone().multiplyScalar(dir.dot(thumb)));
    if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0).sub(thumb.clone().multiplyScalar(thumb.y));
    dir.normalize();
    const palm = new THREE.Vector3().crossVectors(thumb, dir).multiplyScalar(-s);
    return { dir, thumb, palm };
  }
  const isOpen = hold => hold === 'palms' || hold === 'flat' || hold === 'pad' || hold === 'rest';
  // De la muñeca al punto que se agarra, según la orientación de la mano.
  const gripOffset = (hold, f) => isOpen(hold) ? f.dir.clone().multiplyScalar(0.06) : f.dir.clone().multiplyScalar(GRIP_Y).add(f.palm.clone().multiplyScalar(GRIP_Z));

  // Punto que debe agarrar la mano s cuando sigue una pieza de la máquina o una barra fija.
  function grabPoint(rig, def, s, t) {
    if (def.grip) return { point: V(...mirror(def.grip, s)) };
    if (!def.grab) return null;
    const place = rig.props.machine.place;
    const side = def.at.face === 'in' ? -s : s;           // mirando la máquina, izquierda y derecha se cruzan
    const travel = lerp(def.travel[0], def.travel[1], t);
    if (def.grab === 'press') return { point: Machine3D.pressHandle(side, travel).applyMatrix4(place) };
    const motion = Machine3D.flyDir(side, travel).transformDirection(place);
    const point = Machine3D.flyPad(side, travel).applyMatrix4(place);
    return { point: point.sub(motion.clone().multiplyScalar(0.06)).add(V(0, 0.02, 0)), motion };
  }

  function solveArm(def, s, pose, grab) {
    const hold = isRest(def, s) ? 'rest' : def.hold;
    const pole = V(...mirror(isRest(def, s) ? def.restPole : def.pole, s));
    const S = pose.shoulders[s];
    let W = grab ? grab.point.clone() : pose.hands[s].clone();
    let E, f, forearm;
    // Con un punto fijo, la muñeca depende del ángulo del antebrazo y al revés: 3 vueltas bastan.
    for (let i = 0; i < (grab ? 4 : 1); i++) {
      E = solveJoint(S, W, L.upperArm, L.forearm, pole);
      forearm = W.clone().sub(E).normalize();
      f = handFrame(hold, s, forearm, pose, grab && grab.motion);
      if (grab && i < 3) W = grab.point.clone().sub(gripOffset(hold, f));
    }
    // La muñeca real queda donde llega el antebrazo (si el objetivo está fuera de alcance).
    W = E.clone().add(forearm.multiplyScalar(L.forearm));
    return { hold, pole, E, W, f, G: W.clone().add(gripOffset(hold, f)) };
  }

  function applyPose(rig, def, pose) {
    const { machine, handle, cable } = rig.props;
    rig.figure.torso.position.copy(pose.pelvis);
    rig.figure.torso.rotation.set(pose.torsoRot, 0, 0);
    rig.figure.head.rotation.set(pose.headRot || 0, 0, (def.headSide || 0) * DEG);
    pose.axis = {};
    for (const s of [-1, 1]) {
      const limb = rig.figure.limbs[s];
      const arm = solveArm(def, s, pose, isRest(def, s) ? null : grabPoint(rig, def, s, pose.t));
      const front = arm.pole.clone().negate();
      orientSegment(limb.upper, pose.shoulders[s], arm.E, front);
      orientSegment(limb.lower, arm.E, arm.W, front);
      const { group, closed, open } = limb.hand;
      const { dir, thumb, palm } = arm.f;
      group.position.copy(isOpen(arm.hold) ? arm.W : arm.G);
      // Eje x de la malla: el pulgar en la derecha; en la izquierda la malla ya está reflejada.
      group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(thumb.clone().multiplyScalar(-s), dir, palm));
      open.visible = isOpen(arm.hold); closed.visible = !open.visible;
      pose.hands[s] = arm.G;
      pose.axis[s] = thumb;

      const hip = pose.hips[s], foot = pose.feet[s];
      const K = solveJoint(hip, foot, L.thigh, L.shin, pose.kneePoles ? pose.kneePoles[s] : pose.kneePole);
      pose.knees[s] = K;
      orientSegment(limb.thigh, hip, K, V(0, 0, 1));
      orientSegment(limb.shin, K, foot, V(0, 0, 1));
      if (def.mode === 'mat') {
        // Planta apoyada si la rodilla está arriba del pie y el pie en el suelo; si no, punta estirada.
        const d = foot.clone().sub(K).normalize();
        const planted = !def.roll && foot.y < 0.1 && d.y < -0.5;
        if (planted) d.set(0, 0, 1);
        limb.foot.position.copy(foot).add(d.clone().multiplyScalar(0.05));
        limb.foot.quaternion.setFromUnitVectors(V(0, 0, 1), d);
        continue;
      }
      limb.foot.position.set(foot.x, Math.max(foot.y - 0.01, 0.03), foot.z + 0.05);
      limb.foot.rotation.set(def.mode === 'plank' ? -1.0 : def.mode === 'floorSeat' ? -1.2 : def.mode === 'kneel' ? 1.2 : def.mode === 'free' ? 0.7 : 0, 0, 0);
    }
    rig.matGear.forEach(g => g.place(pose));
    const left = pose.hands[1], right = pose.hands[-1];
    if (handle && handle.gear) placeGear(handle, def, pose);
    else if (handle && handle.type === 'dumbbell') handle.items.forEach((d, i) => d.position.copy(i ? left : right));
    else if (handle) {
      const mid = def.oneArm ? left.clone() : left.clone().add(right).multiplyScalar(0.5);
      const axis = def.oneArm ? pose.axis[1].clone() : V(1, 0, 0);
      const up = cable.userData.anchor.clone().sub(mid).normalize();
      if (handle.type === 'rope') {
        const ring = mid.clone().add(up.clone().multiplyScalar(handle.drop));
        handle.group.position.copy(ring);
        // El nudo queda en el lado de la mano más lejano al mosquetón.
        placeRope(handle, ring, [right, left].map((h, i) => {
          const thumb = pose.axis[i ? 1 : -1];
          return h.clone().add(thumb.clone().multiplyScalar(thumb.dot(ring.clone().sub(h)) > 0 ? -0.06 : 0.06));
        }));
      } else placeHandle(handle, mid, axis, up);
      placeRod(cable, handle.group.position, cable.userData.anchor);
    }
    if (machine) {
      const move = def.grab ? { [def.grab]: lerp(def.travel[0], def.travel[1], pose.t) } : {};
      machine.set({ ...move, lift: def.grab || def.cable ? pose.t * 0.3 : 0 });
    }
  }

  // "Cómo armar", antes de tomar el accesorio: cuelga de la polea alta o descansa junto a la baja.
  function hangHandle(rig, def, p) {
    const { handle, cable } = rig.props;
    if (!handle || !cable) return;
    const a = cable.userData.anchor;
    const high = def.cable === 'high';
    const away = V(0, 0, 1).transformDirection(rig.props.machine.place);      // hacia afuera de la máquina
    const axis = new THREE.Vector3().crossVectors(V(0, 1, 0), away);
    const slide = 1 - p;                                                      // 1 = todavía lejos
    const ring = high ? a.clone().add(V(0, -0.05 - slide * 0.35, 0)) : a.clone().add(away.clone().multiplyScalar(0.06 + slide * 0.35)).add(V(0, slide * 0.15, 0));
    const up = high ? V(0, 1, 0) : away.clone().negate();
    if (handle.type === 'rope') {
      handle.group.position.copy(ring);
      placeRope(handle, ring, [-1, 1].map(s => ring.clone().sub(up.clone().multiplyScalar(0.22)).add(axis.clone().multiplyScalar(s * 0.05))));
    } else placeHandle(handle, ring.clone().sub(up.clone().multiplyScalar(handle.drop)), axis, up);
    placeRod(cable, p > 0.98 ? handle.group.position : a.clone().add(up.clone().multiplyScalar(-0.03)), a);
  }
  function showHandle(rig, on) {
    const { handle, cable } = rig.props;
    if (handle) [handle.group, ...(handle.ropes || []), ...(handle.knobs || []), ...(handle.items || [])].forEach(o => { o.visible = on; });
    if (cable) cable.visible = on;
  }

  /* ---------- visor ---------- */

  const viewers = new Map();
  let webglOk = null;

  function hasWebGL() {
    if (webglOk !== null) return webglOk;
    try {
      const c = document.createElement('canvas');
      webglOk = !!(window.THREE && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (err) { webglOk = false; }
    return webglOk;
  }

  function createViewer() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = renderer.domElement;
    canvas.className = 'ex3d-canvas';
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x202228, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1.5, 2.5, 2.5); scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.7); fill.position.set(2.5, 1.5, -2); scene.add(fill);
    const floor = new THREE.GridHelper(6, 24, 0x2a2d35, 0x1a1c21); scene.add(floor);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 30);
    const v = { renderer, canvas, scene, camera, root: null, rig: null, def: null, machine: null, cam: null, turn: 0, tilt: 0, dragging: false, start: performance.now(), size: [0, 0], labels: null, phase: '', mode: 'body', steps: null, step: 0, part: 'all' };
    bindDrag(v);
    return v;
  }

  // Arrastrar gira la cámara respecto a la vista elegida (turn y tilt).
  function bindDrag(v) {
    let sx = 0, sy = 0, sTurn = 0, sTilt = 0;
    v.canvas.addEventListener('pointerdown', e => {
      v.dragging = true; v.canvas.setPointerCapture(e.pointerId);
      sx = e.clientX; sy = e.clientY; sTurn = v.turn; sTilt = v.tilt;
    });
    v.canvas.addEventListener('pointermove', e => {
      if (!v.dragging) return;
      v.turn = sTurn + (e.clientX - sx) * 0.012;
      v.tilt = Math.max(-0.4, Math.min(0.9, sTilt + (e.clientY - sy) * 0.005));
    });
    const end = () => { v.dragging = false; };
    v.canvas.addEventListener('pointerup', end);
    v.canvas.addEventListener('pointercancel', end);
  }

  function clearRoot(v) {
    if (!v.root) return;
    v.scene.remove(v.root);
    v.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  }

  function load(v, ex, side) {
    clearRoot(v);
    const def = DEFS[ex.id];
    const root = new THREE.Group();
    // El cuerpo va en su propio grupo: así se puede acostar de lado completo.
    const person = new THREE.Group();
    person.rotation.z = (def.roll || 0) * DEG; person.position.y = def.lift || 0;
    root.add(person);
    const figure = buildFigure(person);
    const props = buildProps(root, def, side);
    const matGear = (def.gear || []).map(g => buildMatGear(person, g));
    for (const m of figure.muscles) {
      const id = m.userData.muscle;
      const st = ex.primary.includes(id) ? 'primary' : ex.secondary.includes(id) ? 'secondary' : 'idle';
      m.material.color.setHex(COLORS[st]);
      m.material.emissive.setHex(st === 'primary' ? 0x3d5a00 : st === 'secondary' ? 0x4a2a00 : 0);
    }
    v.scene.add(root);
    // Todo lo del cuerpo va junto, para esconderlo mientras se arma la máquina.
    const body = [figure.torso, ...[-1, 1].flatMap(s => { const l = figure.limbs[s]; return [l.upper, l.lower, l.hand.group, l.thigh, l.shin, l.foot]; })];
    Object.assign(v, { root, def, rig: { figure, props, body, matGear }, machine: props.machine, exId: ex.id, mode: 'body', cam: null, turn: 0, tilt: 0, start: performance.now(), marks: [], barMats: null });
    if (v.steps && props.handle && props.handle.type === 'barbell') addBarMats(v);
    v.fit = measure(v);
    if (!v.steps && def.mode !== 'mat') addMarks(v);
  }

  // Las dos colchonetas bajo los discos: solo en "Cómo armar" y solo mientras la barra está en el piso.
  function addBarMats(v) {
    v.barMats = [-1, 1].map(s => {
      const m = buildMat([0.42, MAT_H, 0.5], s > 0 ? 0x25306b : 0x1d1f23, s > 0);
      m.position.set(s * 0.68, 0, 0.17); m.userData.side = s; m.traverse(o => { o.userData.noFit = true; });
      v.root.add(m);
      return m;
    });
  }

  function loadMachine(v) {
    clearRoot(v);
    const root = new THREE.Group();
    const machine = Machine3D.build({ legPress: true });
    machine.place = new THREE.Matrix4();
    root.add(machine.group);
    v.scene.add(root);
    Object.assign(v, { root, machine, exId: 'machine', def: null, rig: null, cam: null, start: performance.now() });
  }

  /* Encuadre automático: caja que cubre el cuerpo, los muebles y la polea que se usa, en la pose
     inicial y final (sin el resto de la máquina). La cámara se aleja lo justo para que quepa. */
  function measure(v) {
    const boxAll = new THREE.Box3();
    for (const t of [0, 1]) {
      applyPose(v.rig, v.def, computePose(v.def, t));
      v.root.updateMatrixWorld(true);
      v.root.traverse(o => { if (o.isMesh && !o.userData.noFit) boxAll.expandByObject(o); });
    }
    if (v.rig.props.cable) boxAll.expandByPoint(v.rig.props.cable.userData.anchor);
    const center = boxAll.getCenter(new THREE.Vector3());
    const size = boxAll.getSize(new THREE.Vector3());
    return { center, halfH: size.y / 2, halfW: Math.hypot(size.x, size.z) / 2 };
  }

  /* Líneas punteadas: dónde debe quedar la parte que se mueve al inicio (blanca) y al final (verde).
     Qué parte se marca: las manos; si las manos están fijas (flexiones, fondos, dominadas), los
     hombros; si se mueven las piernas (elevación de rodillas), las rodillas. Es un rectángulo
     horizontal alrededor de ese punto, para que se lea como "altura" desde cualquier ángulo. */
  const MARK_COLORS = { start: 0xffffff, end: COLORS.primary };
  function markTarget(def, pose) {
    const part = def.handWorld || def.grip ? (def.feet ? 'knees' : 'shoulders') : 'hands';
    const pts = pose[part];
    if (part === 'hands' && def.oneArm) return pts[1].clone();
    return pts[1].clone().add(pts[-1]).multiplyScalar(0.5);
  }
  function dashedRect(center, color, hx = 0.34) {
    const hz = 0.14;
    const c = center;
    const pts = [V(c.x - hx, c.y, c.z - hz), V(c.x + hx, c.y, c.z - hz), V(c.x + hx, c.y, c.z + hz), V(c.x - hx, c.y, c.z + hz), V(c.x - hx, c.y, c.z - hz)];
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineDashedMaterial({ color, dashSize: 0.05, gapSize: 0.035, depthTest: false, transparent: true, opacity: 0.95 }));
    line.computeLineDistances();
    line.renderOrder = 10;
    line.userData.noFit = true;
    return line;
  }
  function addMarks(v) {
    for (const [label, t] of [['start', 0], ['end', 1]]) {
      const pose = computePose(v.def, t);
      applyPose(v.rig, v.def, pose);
      const mark = dashedRect(markTarget(v.def, pose), MARK_COLORS[label], v.def.oneArm ? 0.15 : 0.34);
      v.marks.push(mark);
      v.root.add(mark);
    }
  }

  // Ciclo: sube (0→1), pausa arriba, baja (1→0), pausa abajo. Movimiento suave en los extremos.
  function phaseAt(seconds) {
    const c = (seconds % CYCLE) / CYCLE;
    const ease = x => 0.5 - 0.5 * Math.cos(Math.PI * x);
    if (c < 0.4) return { t: ease(c / 0.4), label: 'start' };
    if (c < 0.5) return { t: 1, label: 'end' };
    if (c < 0.9) return { t: 1 - ease((c - 0.5) / 0.4), label: 'end' };
    return { t: 0, label: 'start' };
  }

  function resize(v) {
    const el = v.canvas.parentElement;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h || (w === v.size[0] && h === v.size[1])) return;
    v.size = [w, h];
    v.renderer.setSize(w, h, false);
    v.camera.aspect = w / h;
    v.camera.updateProjectionMatrix();
  }

  function resize(v) {
    const el = v.canvas.parentElement;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return false;
    if (w !== v.size[0] || h !== v.size[1]) {
      v.size = [w, h];
      v.renderer.setSize(w, h, false);
      v.camera.aspect = w / h;
      v.camera.updateProjectionMatrix();
    }
    const r = v.canvas.getBoundingClientRect();           // fuera de la pantalla no se dibuja
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  /* ---------- cámara ---------- */

  const bodyView = v => {
    const tanV = Math.tan(v.camera.fov * DEG / 2);
    const { center, halfH, halfW } = v.fit;
    const near = v.def.mode !== 'mat' ? 1 : v.def.props.length ? 0.86 : 0.98;   // acostado, la caja sobra por arriba y por los lados
    return { at: center, dist: near * 1.12 * Math.max(halfH / tanV, halfW / (tanV * v.camera.aspect)) + near * halfW * 0.5, yaw: v.def.view, pitch: 0.16 };
  };
  // Acercamiento a la mano izquierda del maniquí (la que queda del lado de la cámara).
  const handsView = (v, pose) => {
    const both = !v.def.oneArm && Math.abs(pose.hands[1].x) < 0.13;
    const at = both ? pose.hands[1].clone().add(pose.hands[-1]).multiplyScalar(0.5) : pose.hands[1].clone();
    return { at, dist: (both ? 1.0 : 0.8) * Math.max(1, 1.2 / v.camera.aspect), yaw: v.def.view * 0.75, pitch: 0.38 };
  };
  // Vista de una pieza: los ángulos de FOCUS son de la máquina; se giran con ella.
  const partView = (v, name) => {
    const f = Machine3D.FOCUS[name] || Machine3D.FOCUS.all;
    const e = v.machine.place.elements;
    return { at: V(...f.at).applyMatrix4(v.machine.place), dist: f.dist * Math.max(1, 1.1 / v.camera.aspect), yaw: f.yaw - Math.atan2(e[8], e[10]), pitch: f.pitch };
  };

  function moveCamera(v, want) {
    if (!v.cam || api.freezeT != null) v.cam = { at: want.at.clone(), dist: want.dist, yaw: want.yaw + v.turn, pitch: want.pitch + v.tilt };
    const c = v.cam, k = 0.12;
    c.at.lerp(want.at, k);
    c.dist = lerp(c.dist, want.dist, k);
    c.yaw += Math.atan2(Math.sin(want.yaw + v.turn - c.yaw), Math.cos(want.yaw + v.turn - c.yaw)) * k;   // por el camino corto
    c.pitch = lerp(c.pitch, want.pitch + v.tilt, k);
    const p = v.camera.position.set(-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)).multiplyScalar(c.dist).add(c.at);
    p.y = Math.max(p.y, 0.05);
    v.camera.lookAt(c.at);
  }

  /* ---------- "Cómo armar" paso a paso ----------
     Cada paso (step.k) mueve una pieza de p = 0 a 1 y la cámara la mira. Los pasos anteriores
     quedan aplicados, así la máquina termina armada para el ejercicio. */
  const STEP3D = {
    sel_out: { focus: 'sel', lit: 'selpin', set: p => ({ sel: 1 - p }) },
    sel_in: { focus: 'sel', lit: 'selpin', set: p => ({ sel: p }) },
    height: { focus: 'knob', lit: 'knob', set: p => ({ seatH: p }), after: 0 },
    chain: { focus: 'chain', lit: ['chain', 'low'], set: p => ({ chain: 1 - p }) },
    spin_out: { focus: 'knob', lit: 'seatpin', set: p => ({ seatOut: p }) },
    fold: { focus: 'seat', lit: 'seat', set: p => ({ fold: p }) },
    spin_in: { focus: 'knob', lit: 'seatpin', set: p => ({ seatOut: 1 - p }) },
    clip: { focus: def => def.cable, lit: def => def.cable, set: () => ({}), clip: true },
    pin: { focus: 'pin', lit: 'pin', set: p => ({ pinOut: 1 - p }) },
    pose: { view: 'body', set: () => ({}), body: true },
    hands: { view: 'hands', set: () => ({}), body: true },
    alt: { focus: 'all', lit: ['handles', 'pads'], set: () => ({}) },
    unfold: { focus: 'seat', lit: 'seat', set: p => ({ fold: 1 - p, seatOut: 1 }) },
    back: { focus: 'chain', lit: ['chain', 'low'], set: p => ({ chain: p }) },
    // Mancuernas en la máquina (press de hombros): se ve el maniquí; la pieza va en la foto.
    load: { view: 'body', set: () => ({}), body: true },
    collar: { view: 'body', set: () => ({}), body: true },
    pick: { view: 'body', set: () => ({}), body: true },
  };
  /* Pasos de los pesos libres. gear: qué se ve de cerca · body: con el maniquí ·
     lift: levantar la barra (1) o dejarla (-1). */
  const FREE_STEP3D = {
    mats: { gear: 'all' }, load: { gear: 'end' }, collar: { gear: 'end' }, pick: { gear: 'all' },
    pickup: { lift: 1 }, putdown: { lift: -1 },
    pose: { body: true, view: 'body' }, hands: { body: true, view: 'hands' },
  };
  const glow = (objects, k) => objects.forEach(o => o.traverse(m => { if (m.material) m.material.emissive.setRGB(0.36 * k, 0.5 * k, 0.08 * k); }));

  function gearView(v, what) {
    const { type, rest } = v.rig.props.handle;
    const wide = Math.max(1, 1.2 / v.camera.aspect);
    if (what === 'end') return type === 'barbell'
      ? { at: V(0.68, rest[0].y, 0.17), dist: 1.35 * wide, yaw: -0.75, pitch: 0.35 }
      : { at: rest[1].clone(), dist: 1.1 * wide, yaw: -0.6, pitch: 0.4 };
    const dist = { barbell: 3.7, dumbbell: 1.7, kettlebell: 1.3, wheel: 1.4 }[type];
    const mat = v.rig.props.group.userData.mat;
    if (mat && v.steps[v.step].k === 'mats') return { at: mat.position.clone(), dist: 3.2 * wide, yaw: -0.8, pitch: 0.5 };
    return { at: rest.length === 2 ? V(0, 0.08, 0.5) : rest[0].clone(), dist: dist * wide, yaw: -0.5, pitch: 0.4 };
  }

  function freeFrame(v, now) {
    const { rig, steps } = v;
    const h = rig.props.handle;
    const seconds = (now - v.start) / 1000;
    const key = steps[v.step].k, step = FREE_STEP3D[key];
    const frozen = api.freezeT;
    const p = stepProgress(steps[v.step], seconds);
    const def = step.lift ? PICKUP : v.def;
    const t = step.lift ? (step.lift > 0 ? p : 1 - p) : step.body ? (steps[v.step].hold ?? (frozen != null ? frozen : phaseAt(seconds).t)) : 0;
    const pose = computePose(def, t);
    applyPose(rig, def, pose);
    const human = !!(step.body || step.lift);
    rig.body.forEach(o => { o.visible = human; });
    if (!human) h.items.forEach((g, i) => { g.position.copy(h.rest[i]); g.quaternion.identity(); });

    // Lo que falta por hacer se ve separado; lo que ya se hizo queda puesto.
    const at = k => { const i = steps.findIndex(s => s.k === k); return i < 0 || v.step < i ? +(i < 0) : key === k ? p : 1; };
    const loaded = at('load'), tight = at('collar');
    h.items.forEach(g => { g.visible = human || key !== 'mats' || h.type === 'barbell'; });
    h.plates.forEach(d => { d.visible = loaded > 0; d.position.x = d.userData.x + d.userData.side * (1 - loaded) * 0.34; });
    h.nuts.forEach(n => { n.visible = tight > 0; n.position.x = n.userData.x + n.userData.side * (1 - tight) * 0.12; n.rotation.x = (1 - tight) * 9; });
    const mats = at('mats');
    const mat = rig.props.group.userData.mat;
    if (mat) mat.position.x = (1 - mats) * -0.9;
    if (v.barMats) v.barMats.forEach(m => { m.visible = !step.body; m.position.x = m.userData.side * (0.68 + (1 - mats) * 0.5); });

    const pulse = 0.5 + 0.5 * Math.sin(seconds * 5);
    glow(h.plates, key === 'load' ? pulse : 0);
    glow(h.nuts, key === 'collar' ? pulse : 0);
    moveCamera(v, step.gear ? gearView(v, step.gear) : step.view === 'hands' ? handsView(v, pose) : step.lift ? { ...bodyView(v), yaw: PICKUP.view, at: V(0, 0.75, 0.05) } : bodyView(v));
  }

  // Avance del movimiento de un paso: se repite cada 3,2 s (1,8 s de movimiento y 1,4 s quieto).
  // step.hold lo deja quieto antes (0) o después (1).
  const stepProgress = (step, seconds) => step.hold ?? (api.freezeT != null ? api.freezeT : 0.5 - 0.5 * Math.cos(Math.PI * Math.min((seconds % 3.2) / 1.8, 1)));
  const val = (x, def) => typeof x === 'function' ? x(def) : x;

  function assemblyFrame(v, now) {
    const { def, rig, machine } = v;
    const seconds = (now - v.start) / 1000;
    const step = STEP3D[v.steps[v.step].k];
    const p = stepProgress(v.steps[v.step], seconds);
    const keys = v.steps.map(s => s.k);
    // Punto de partida: lo contrario de lo que se va a hacer (selector puesto si hay que sacarlo…).
    const st = { ...Machine3D.REST, sel: keys.includes('sel_in') ? 0 : 1, pin: v.pin, pinOut: keys.includes('pin') ? 1 : 0 };
    v.steps.slice(0, v.step).forEach(s => Object.assign(st, STEP3D[s.k].set(STEP3D[s.k].after ?? 1)));
    Object.assign(st, step.set(p));

    const t = step.body ? (v.steps[v.step].hold ?? (api.freezeT != null ? api.freezeT : phaseAt(seconds).t)) : 0;
    const pose = computePose(def, t);
    applyPose(rig, def, pose);
    rig.body.forEach(o => { o.visible = !!step.body; });
    const { press, fly, lift } = machine.state;
    machine.set({ ...st, ...(step.body ? { press, fly, lift } : { press: 0, fly: 0, lift: 0 }) });
    const clipAt = keys.indexOf('clip');
    showHandle(rig, step.body || (clipAt >= 0 && v.step >= clipAt && !['chain', 'unfold', 'spin_in', 'back'].includes(v.steps[v.step].k)));
    if (!step.body && clipAt >= 0) hangHandle(rig, def, step.clip && v.step < keys.indexOf('pin') ? p : 1);
    machine.highlight(val(step.lit, def), 0.5 + 0.5 * Math.sin(seconds * 5));
    moveCamera(v, step.view === 'hands' ? handsView(v, pose) : step.view === 'body' ? bodyView(v) : partView(v, val(step.focus, def)));
  }

  function exerciseFrame(v, now) {
    // api.freezeT: fija la pose (0 = inicio, 1 = final); solo para revisar poses en pruebas.
    const { t, label } = api.freezeT != null ? { t: api.freezeT, label: api.freezeT < 0.5 ? 'start' : 'end' } : phaseAt((now - v.start) / 1000 * CYCLE / (v.def.cycle || CYCLE));
    const pose = computePose(v.def, t);
    applyPose(v.rig, v.def, pose);
    v.marks.forEach(m => { m.visible = v.mode === 'body'; });
    moveCamera(v, v.mode === 'hands' ? handsView(v, pose) : v.mode === 'machine' && v.machine ? partView(v, 'all') : bodyView(v));
    if (v.labels && label !== v.phase) {
      v.phase = label;
      v.labels.start.classList.toggle('on', label === 'start');
      v.labels.end.classList.toggle('on', label === 'end');
    }
  }

  // La máquina sola: gira lento en la vista general; al elegir una pieza, la muestra encendida.
  function machineFrame(v, now) {
    const seconds = (now - v.start) / 1000;
    const all = v.part === 'all';
    v.machine.highlight(all ? null : PART_LIT[v.part] || v.part, 0.5 + 0.5 * Math.sin(seconds * 5));
    const view = partView(v, PART_FOCUS[v.part] || v.part);
    if (all && !v.dragging && api.freezeT == null) view.yaw += Math.sin(seconds * 0.35) * 0.45;
    moveCamera(v, view);
  }
  const PART_FOCUS = { press: 'arms', pecdeck: 'arms' };
  const PART_LIT = { press: 'handles', pecdeck: 'pads', high: ['high', 'boom'], seat: ['seat', 'seatpin', 'knob'], sel: 'selpin' };

  function frame(v, now) {
    if (!resize(v)) return;
    if (v.exId === 'machine') machineFrame(v, now);
    else if (v.steps) (v.machine ? assemblyFrame : freeFrame)(v, now);
    else exerciseFrame(v, now);
    v.renderer.render(v.scene, v.camera);
  }

  function loop(now) {
    for (const v of viewers.values()) if (v.canvas.isConnected) frame(v, now);
    requestAnimationFrame(loop);
  }

  function viewerFor(key) {
    let v = viewers.get(key);
    if (v) return v;
    try { v = createViewer(); } catch (err) {
      console.warn('WebGL no disponible, se usan las fotos:', err);
      webglOk = false;
      return null;
    }
    viewers.set(key, v);
    if (viewers.size === 1) requestAnimationFrame(loop);
    return v;
  }
  function mount(v, container) {
    if (v.canvas.parentElement !== container) container.prepend(v.canvas);
    v.size = [0, 0];
  }

  // kg: peso puesto, para dejar el pasador en su placa. side: discos por lado (pesos libres).
  // steps / step: solo en "Cómo armar".
  function attach(container, key, ex, { steps = null, step = 0, kg = null, side = null } = {}) {
    if (!hasWebGL() || !DEFS[ex.id] || (steps && !canAssemble(ex.id))) return false;
    const v = viewerFor(key);
    if (!v) return false;
    v.steps = steps;
    const gearKey = JSON.stringify(side);
    if (v.exId !== ex.id || v.gearKey !== gearKey) { v.gearKey = gearKey; load(v, ex, side); v.step = step; }
    v.pin = kg ? Machine3D.STACK.reduce((b, w, i) => Math.abs(w - kg) < Math.abs(Machine3D.STACK[b] - kg) ? i : b, 0) : 2;
    if (v.machine) v.machine.set({ pin: v.pin });
    if (steps) setStep(key, step);
    mount(v, container);
    const start = container.querySelector('.ph-start'), end = container.querySelector('.ph-end');
    v.labels = start && end ? { start, end } : null;
    v.phase = '';
    return true;
  }

  // Hay dibujo de "Cómo armar": va en la máquina o usa pesos libres.
  const canAssemble = id => { const d = DEFS[id]; return !!d && (!!d.at || FREE_HANDLES.includes(d.handle)); };

  function attachMachine(container, key) {
    if (!hasWebGL()) return false;
    const v = viewerFor(key);
    if (!v) return false;
    if (v.exId !== 'machine') loadMachine(v);
    mount(v, container);
    return true;
  }

  const aim = (v, change) => { Object.assign(v, change, { turn: 0, tilt: 0 }); };
  function setStep(key, i) {
    const v = viewers.get(key);
    if (v && v.steps && v.step !== i) aim(v, { step: i, start: performance.now() });
  }
  function setPart(key, part) { const v = viewers.get(key); if (v) aim(v, { part, start: performance.now() }); }
  // mode: body (cuerpo entero) · hands (manos de cerca) · machine (máquina completa)
  function setMode(key, mode) { const v = viewers.get(key); if (v) aim(v, { mode }); }
  const modeOf = key => (viewers.get(key) || { mode: 'body' }).mode;

  const api = { attach, attachMachine, setStep, setPart, setMode, modeOf, hasWebGL, DEFS, STEP3D, FREE_STEP3D, freezeT: null };
  return api;
})();
