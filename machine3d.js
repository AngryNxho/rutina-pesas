/* La máquina en 3D: BH G152X (Global Gym Plus), construida con sus fotos (2026-12-21)
   y el manual oficial (figuras 13, 24, 25, 26 y 29; mide 174 × 200 × 225 cm).
   No sabe nada de ejercicios: solo dibuja la máquina, mueve sus piezas y dice dónde están.

   Ejes de la máquina, en metros: y = arriba · +z = hacia donde mira quien se sienta de espaldas al
   respaldo · x = 0 es el centro del asiento · la torre de abdominales está en +x · la prensa de piernas en −x.

   Machine3D.build() → { group, set(estado), highlight(piezas), focus(pieza) }
   estado: { sel, fold, seatOut, seatH, chain, pinOut, pin, lift, press, fly } (ver REST) */

const Machine3D = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const COLORS = { frame: 0x8d9298, dark: 0x3a3d43, black: 0x17181b, red: 0xa81f33, trim: 0xb9bcc2, chrome: 0xc4c8cf, blue: 0x2456d6, plate: 0x24262b, accent: 0xb8f03c };

  // Pesos de la torre (los mismos de Logic.STACK), para rotular las placas.
  const STACK = [8, 16, 25, 33, 42, 50, 59, 67, 75, 85, 100];

  const HIGH = [0, 2.1, 0.2];              // bola azul de arriba
  const LOW = [0, 0.13, -0.02];            // bola azul de abajo
  const SWING = V(0, 2.1, -0.05);          // eje del que cuelga el bloque BH
  const BLOCK_Y = 1.72;
  const ARM_X = 0.15;                      // eje vertical de cada brazo
  const HANDLE = V(0.29, 0.9, 0.11);       // manilla horizontal, brazos en reposo
  const PAD = V(0.37, 1.2, 0.11);          // centro del cojín vertical, brazos en reposo
  const HINGE = V(0, 0.42, -0.16);         // bisagra del asiento
  const FOLD_ANGLE = 1.3;
  const PLATE_H = 0.046;
  const REST = { sel: 1, fold: 0, seatOut: 0, seatH: 0, chain: 1, pinOut: 0, pin: 2, lift: 0, press: 0, fly: 0 };

  /* ---------- posiciones de lo que se agarra (coordenadas de la máquina) ---------- */

  const X_AXIS = () => V(1, 0, 0);
  // Manilla del press con el conjunto girado phi radianes hacia adelante.
  const pressHandle = (side, phi) => V(HANDLE.x * side, HANDLE.y, HANDLE.z).sub(SWING).applyAxisAngle(X_AXIS(), -phi).add(SWING);
  // Cojín de la mariposa: gira a radianes hacia adentro alrededor del eje vertical del brazo.
  function flyPad(side, a) {
    const axis = V(ARM_X, 0, SWING.z);
    const p = V(PAD.x, PAD.y, PAD.z).sub(axis).applyAxisAngle(V(0, 1, 0), -a).add(axis);
    p.x *= side;
    return p;
  }
  // Hacia dónde avanza el cojín al cerrar (para poner la mano por detrás).
  function flyDir(side, a) {
    const d = flyPad(side, a + 0.01).sub(flyPad(side, a));
    return d.normalize();
  }

  /* ---------- construcción ---------- */

  function build({ legPress = false } = {}) {
    const group = new THREE.Group();
    const parts = {};                      // nombre → mallas, para iluminarlas
    const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.15, ...o });
    const MAT = {
      frame: () => mat(COLORS.frame, { roughness: 0.4, metalness: 0.45 }), dark: () => mat(COLORS.dark), black: () => mat(COLORS.black, { roughness: 0.85 }),
      red: () => mat(COLORS.red, { roughness: 0.6 }), trim: () => mat(COLORS.trim), chrome: () => mat(COLORS.chrome, { roughness: 0.2, metalness: 0.85 }),
      blue: () => mat(COLORS.blue, { roughness: 0.3 }), plate: () => mat(COLORS.plate, { roughness: 0.75 }),
    };
    function add(parent, geo, m, names, pos, rot) {
      const mesh = new THREE.Mesh(geo, MAT[m]());
      if (pos) mesh.position.set(...pos);
      if (rot) mesh.rotation.set(...rot);
      parent.add(mesh);
      for (const n of [].concat(names || [])) (parts[n] = parts[n] || []).push(mesh);
      return mesh;
    }
    const tube = (parent, pts, r, m, names, closedEnds = true) => {
      const curve = pts.length === 2 ? new THREE.LineCurve3(V(...pts[0]), V(...pts[1])) : new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', 0.25);
      const mesh = add(parent, new THREE.TubeGeometry(curve, pts.length === 2 ? 1 : pts.length * 8, r, 14), m, names);
      if (closedEnds) for (const p of [pts[0], pts[pts.length - 1]]) add(parent, new THREE.SphereGeometry(r, 12, 8), m, names, p);
      return mesh;
    };
    const box = (parent, size, pos, m, names, rot) => add(parent, new THREE.BoxGeometry(...size), m, names, pos, rot);
    const cyl = (parent, r, h, pos, m, names, rot) => add(parent, new THREE.CylinderGeometry(r, r, h, 20), m, names, pos, rot);
    const ball = (parent, r, pos, m, names) => add(parent, new THREE.SphereGeometry(r, 20, 14), m, names, pos);
    const wheel = (parent, pos, r, names) => { cyl(parent, r, 0.026, pos, 'black', names, [0, 0, Math.PI / 2]); cyl(parent, r * 0.3, 0.032, pos, 'chrome', names, [0, 0, Math.PI / 2]); };
    // Tapiz: contorno [x, y] con esquinas redondeadas, borde gris y centro rojo.
    function cushion(parent, outline, depth, pos, rot, names) {
      const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g);
      const shape = k => new THREE.Shape(new THREE.CatmullRomCurve3(outline.map(([x, y]) => V(x * k, y * k, 0)), true, 'catmullrom', 0.18).getPoints(60).map(p => new THREE.Vector2(p.x, p.y)));
      add(g, new THREE.ExtrudeGeometry(shape(1), { depth, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 3 }), 'trim', names, [0, 0, 0]);
      add(g, new THREE.ExtrudeGeometry(shape(0.93), { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), 'red', names, [0, 0, depth + 0.004]);
      return g;
    }

    // Base y patas.
    tube(group, [[0, 0.05, -0.95], [0, 0.05, 0.0]], 0.036, 'frame', 'base');
    tube(group, [[-0.36, 0.045, 0], [0.36, 0.045, 0]], 0.036, 'frame', 'base');
    for (const s of [-1, 1]) tube(group, [[0, 0.05, -0.8], [s * 0.24, 0.05, -0.74], [s * 0.42, 0.045, -0.52]], 0.034, 'frame', 'base');

    // Poste inclinado del asiento y brazo de la polea alta.
    tube(group, [[0, 0.06, -0.1], [0, 2.08, -0.56]], 0.036, 'frame', 'mast');
    tube(group, [[0, 2.0, -0.95], [0, 2.2, 0.16]], 0.046, 'frame', 'boom');
    tube(group, [[0, 2.185, 0.08], [0, 2.215, 0.25]], 0.056, 'dark', 'boom');
    wheel(group, [0, 2.262, 0.1], 0.045, 'boom');
    wheel(group, [0, 2.17, -0.6], 0.045, 'boom');
    tube(group, [[0, 2.305, 0.1], [0, 2.213, -0.6]], 0.004, 'black', 'boom', false);
    for (const s of [-1, 1]) tube(group, [[s * 0.03, 2.16, 0.24], [s * 0.05, 2.09, 0.27], [s * 0.06, 2.08, 0.32], [s * 0.065, 2.12, 0.34]], 0.007, 'chrome', 'hooks');
    ball(group, 0.026, HIGH, 'blue', 'high');

    // Columna con las placas. Los paneles dejan ver el frente, donde va el pasador.
    for (const s of [-1, 1]) box(group, [0.1, 1.86, 0.26], [s * 0.21, 1.06, -0.86], 'frame', 'column');
    box(group, [0.54, 0.05, 0.34], [0, 2.01, -0.84], 'black', 'column');
    box(group, [0.34, 1.86, 0.02], [0, 1.06, -0.985], 'dark', 'column');
    for (const s of [-1, 1]) tube(group, [[s * 0.09, 0.1, -0.8], [s * 0.09, 1.98, -0.8]], 0.011, 'chrome', 'column', false);
    const plates = STACK.map((kg, i) => {
      const g = new THREE.Group();
      g.userData.y = 0.13 + (STACK.length - 1 - i) * (PLATE_H + 0.004) + PLATE_H / 2;
      g.position.set(0, g.userData.y, -0.79);
      box(g, [0.29, PLATE_H, 0.2], [0, 0, 0], 'plate', 'stack');
      const label = plateLabel(kg);
      if (label) { label.position.set(-0.085, 0, 0.102); g.add(label); }
      cyl(g, 0.008, 0.008, [0.03, 0, 0.1], 'chrome', null, [Math.PI / 2, 0, 0]);
      group.add(g);
      return g;
    });
    const stackCable = add(group, new THREE.CylinderGeometry(0.004, 0.004, 1, 8), 'black', null);
    // Pasador de pesas: entra de frente y su manija queda hacia abajo al trabarlo.
    const pin = new THREE.Group();
    tube(pin, [[0, 0, -0.1], [0, 0, 0.05]], 0.007, 'chrome', 'pin');
    const pinHandle = new THREE.Group(); pinHandle.position.z = 0.05; pin.add(pinHandle);
    tube(pinHandle, [[0, 0, 0], [0, -0.075, 0]], 0.009, 'chrome', 'pin');
    group.add(pin);

    // Bloque BH y brazos: el conjunto cuelga del brazo superior y se balancea (press).
    // Cada brazo además gira en su eje vertical (mariposa).
    const swing = new THREE.Group(); swing.position.copy(SWING); group.add(swing);
    const inSwing = p => [p[0] - SWING.x, p[1] - SWING.y, p[2] - SWING.z];
    for (const s of [-1, 1]) {
      box(swing, [0.012, 0.36, 0.045], inSwing([s * 0.062, 1.95, -0.05]), 'frame', 'block');
      cyl(swing, 0.016, 0.03, inSwing([s * 0.078, 2.1, -0.05]), 'black', 'block', [0, 0, Math.PI / 2]);
    }
    box(swing, [0.3, 0.1, 0.07], inSwing([0, BLOCK_Y, -0.05]), 'frame', 'block');
    const logo = textPlane('BH', 0.1, 0.05, '#17181b', 'italic 800');
    if (logo) { logo.position.set(...inSwing([0, BLOCK_Y, -0.013])); swing.add(logo); }
    // Lengüeta por donde pasa el selector: sale del bloque hacia atrás, encima del tubo fijo.
    box(swing, [0.05, 0.012, 0.09], inSwing([0, BLOCK_Y + 0.045, -0.125]), 'frame', ['block', 'sel']);
    const arms = {};
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(...inSwing([s * ARM_X, 0, SWING.z])); swing.add(arm);
      const at = p => [s * p[0] - s * ARM_X, p[1], p[2] - SWING.z];
      cyl(arm, 0.042, 0.13, at([ARM_X, BLOCK_Y, SWING.z]), 'frame', 'arms');
      tube(arm, [at([0.1, 1.655, -0.03]), at([0.2, 1.645, -0.02]), at([0.3, 1.58, 0.02]), at([0.355, 1.45, 0.07]), at([0.37, 1.3, 0.1]), at([0.37, 0.86, 0.11])], 0.021, 'frame', 'arms');
      cyl(arm, 0.044, 0.27, at([PAD.x, PAD.y, PAD.z]), 'black', 'pads');
      tube(arm, [at([0.35, HANDLE.y, HANDLE.z]), at([0.225, HANDLE.y, HANDLE.z])], 0.015, 'black', 'handles');
      arms[s] = arm;
    }
    // Tubo fijo del poste y selector de mariposa (pasador curvo, pieza 70 del manual).
    tube(group, [[0, BLOCK_Y, -0.47], [0, BLOCK_Y, -0.11]], 0.026, 'frame', 'sel');
    const holes = { lock: -0.145, stored: -0.27 };
    for (const z of Object.values(holes)) cyl(group, 0.009, 0.004, [0, BLOCK_Y + 0.026, z], 'black', null);
    const sel = new THREE.Group();
    tube(sel, [[0, -0.07, 0], [0, 0.07, 0], [0.012, 0.1, 0], [0.05, 0.105, 0], [0.066, 0.07, 0], [0.075, 0, 0], [0.11, -0.045, 0]], 0.0075, 'chrome', ['sel', 'selpin']);
    group.add(sel);

    // Respaldo (paralelo al poste) y asiento plegable con la estación de piernas.
    cushion(group, [[-0.145, -0.38], [0.145, -0.38], [0.15, -0.1], [0.115, 0.25], [0.07, 0.4], [-0.07, 0.4], [-0.115, 0.25], [-0.15, -0.1]], 0.045, [0, 1.0, -0.27], [-0.13, 0, 0], 'back');
    for (const s of [-1, 1]) box(group, [0.008, 0.13, 0.12], [s * 0.045, 0.49, -0.2], 'frame', 'hinge');
    const knob = cyl(group, 0.026, 0.035, [0.07, 0.52, -0.21], 'black', 'knob', [0, 0, Math.PI / 2]);
    const seatPin = new THREE.Group();
    tube(seatPin, [[-0.07, 0, 0], [0.07, 0, 0], [0.085, -0.03, 0.01], [0.075, -0.06, 0.02]], 0.006, 'chrome', 'seatpin');
    group.add(seatPin);
    const seat = new THREE.Group(); group.add(seat);
    const inSeat = p => [p[0], p[1] - HINGE.y, p[2] - HINGE.z];
    tube(seat, [inSeat([0, 0.385, -0.16]), inSeat([0, 0.385, 0.36])], 0.024, 'frame', 'seat');
    cushion(seat, [[-0.15, -0.21], [0.15, -0.21], [0.165, -0.02], [0.09, 0.2], [-0.09, 0.2], [-0.165, -0.02]], 0.035, inSeat([0, 0.41, 0.08]), [-Math.PI / 2, 0, Math.PI], 'seat');
    for (const s of [-1, 1]) {
      tube(seat, [inSeat([s * 0.03, 0.38, -0.02]), inSeat([s * 0.22, 0.38, -0.02]), inSeat([s * 0.27, 0.35, 0.03]), inSeat([s * 0.28, 0.29, 0.13])], 0.013, 'frame', 'grips');
      cyl(seat, 0.018, 0.11, inSeat([s * 0.28, 0.27, 0.16]), 'black', 'grips', [1.05, 0, 0]);
    }
    const lever = new THREE.Group(); lever.position.set(...inSeat([0, 0.385, 0.36])); seat.add(lever);
    const LEVER_HOOK = V(0, -0.2, -0.03);
    tube(lever, [[0, 0, 0], [0, -0.26, 0.02]], 0.021, 'frame', 'legs');
    for (const s of [-1, 1]) {
      cyl(lever, 0.046, 0.2, [s * 0.15, 0.015, 0], 'black', 'legs', [0, 0, Math.PI / 2]);
      cyl(lever, 0.042, 0.15, [s * 0.11, -0.25, 0.02], 'black', 'legs', [0, 0, Math.PI / 2]);
    }

    // Polea baja: bola azul al pie del poste, y cadena hasta los rodillos de piernas.
    ball(group, 0.026, LOW, 'blue', 'low');
    wheel(group, [0, 0.13, -0.16], 0.04, 'low');
    const links = Array.from({ length: 16 }, () => add(group, new THREE.TorusGeometry(0.013, 0.0035, 6, 12), 'chrome', 'chain'));

    buildTower(group, { tube, box, cyl, cushion });
    if (legPress) buildLegPress(group, { tube, box, cyl, wheel, cushion });

    /* ---------- estado ---------- */

    const state = { ...REST };
    const tmp = V(0, 0, 0);
    function set(next) {
      Object.assign(state, next);
      swing.rotation.x = -state.press;
      for (const s of [-1, 1]) arms[s].rotation.y = -s * state.fly;
      // Selector: 1 = puesto en la lengüeta (mariposa) · 0 = guardado en el agujero de atrás (press).
      const k = state.sel;
      sel.position.set(0, BLOCK_Y + 0.02 + Math.sin(Math.PI * k) * 0.13, holes.stored + (holes.lock - holes.stored) * k);
      const dy = state.seatH * 0.05;
      seat.position.set(HINGE.x, HINGE.y + dy, HINGE.z);
      seat.rotation.x = -state.fold * FOLD_ANGLE;
      lever.rotation.x = state.fold * FOLD_ANGLE;
      knob.position.x = 0.07 + Math.sin(Math.PI * state.seatH) * 0.05;
      seatPin.position.set(state.seatOut * 0.18, 0.47 + dy, -0.17);
      // Placas: suben las que quedan sobre el pasador, incluida la elegida.
      plates.forEach((p, i) => { p.position.y = p.userData.y + (i <= state.pin ? state.lift : 0); });
      pin.position.set(0.03, plates[state.pin].position.y, -0.69 + state.pinOut * 0.16);
      pinHandle.rotation.z = Math.min(1, state.pinOut * 2.5) * 1.4;
      const top = plates[0].position.y + PLATE_H / 2;
      stackCable.position.set(0, (top + 1.98) / 2, -0.79);
      stackCable.scale.y = 1.98 - top;
      drawChain();
    }
    function drawChain() {
      group.updateMatrixWorld(true);
      const hook = group.worldToLocal(lever.localToWorld(tmp.copy(LEVER_HOOK)));
      const end = V(hook.x, Math.max(hook.y - 0.36, 0.02), hook.z).lerp(V(...LOW), state.chain);
      links.forEach((l, i) => {
        const t = (i + 0.5) / links.length;
        l.position.lerpVectors(hook, end, t);
        l.position.y -= Math.sin(Math.PI * t) * 0.025 * state.chain;
        l.lookAt(group.localToWorld(l.position.clone().add(end).sub(hook)));
        l.rotateY(Math.PI / 2);
        l.rotateX(i % 2 ? Math.PI / 2 : 0);
      });
    }
    // Ilumina las piezas dadas; amount va de 0 a 1 para que lata.
    let lit = [];
    function highlight(names, amount = 1) {
      const want = [].concat(names || []).flatMap(n => parts[n] || []);
      for (const m of lit) if (!want.includes(m)) m.material.emissive.setHex(0);
      for (const m of want) { m.material.emissive.setHex(COLORS.accent); m.material.emissiveIntensity = 0.15 + amount * 0.6; }
      lit = want;
    }
    group.traverse(o => { o.userData.noFit = true; });
    set({});
    return { group, parts, set, highlight, state };
  }

  // Torre de abdominales y fondos, a la derecha. Se arma mirando a +z y se gira para mirar a +x.
  const TOWER = { pos: [0.5, 0, -0.78], gripY: 1.3, gripZ: 0.36, dipY: 1.17, dipZ: 0.48, x: 0.27 };
  function buildTower(group, { tube, box, cyl, cushion }) {
    const g = new THREE.Group(); g.position.set(...TOWER.pos); g.rotation.y = Math.PI / 2; group.add(g);
    tube(g, [[0, 1.5, -0.22], [0, 0.2, -0.22], [0, 0.06, -0.14], [0, 0.045, 0.1]], 0.028, 'frame', 'tower');
    cushion(g, [[-0.12, -0.24], [0.12, -0.24], [0.13, 0.05], [0.08, 0.26], [-0.08, 0.26], [-0.13, 0.05]], 0.04, [0, 1.3, -0.2], [0, 0, 0], 'tower');
    for (const s of [-1, 1]) {
      const x = s * TOWER.x;
      tube(g, [[0, TOWER.dipY, -0.22], [x * 0.8, TOWER.dipY, -0.2], [x, TOWER.dipY, -0.1], [x, TOWER.dipY, 0.4]], 0.02, 'frame', 'tower');
      tube(g, [[0, 0.6, -0.22], [x, TOWER.dipY - 0.02, 0.28]], 0.014, 'frame', 'tower');
      box(g, [0.085, 0.04, 0.32], [x, TOWER.dipY + 0.045, 0.12], 'dark', ['tower', 'armrests']);
      cyl(g, 0.017, 0.14, [x, TOWER.gripY - 0.02, TOWER.gripZ], 'black', ['tower', 'towergrips']);
      cyl(g, 0.017, 0.14, [x, TOWER.dipY, TOWER.dipZ], 'black', ['tower', 'dipgrips'], [Math.PI / 2, 0, 0]);
    }
  }

  // Prensa de piernas, a la izquierda (solo en la vista de la máquina completa).
  function buildLegPress(group, { tube, box, wheel, cushion }) {
    const x = -0.82, P = 'legpress';
    box(group, [0.06, 0.06, 1.35], [x, 0.05, 0.0], 'frame', P);
    tube(group, [[x, 0.05, -0.3], [0, 0.05, -0.7]], 0.03, 'frame', P);
    tube(group, [[x, 0.05, 0.4], [-0.3, 0.05, 0.05]], 0.03, 'frame', P);
    box(group, [0.05, 0.4, 0.05], [x, 0.24, -0.35], 'frame', P);
    cushion(group, [[-0.17, -0.18], [0.17, -0.18], [0.17, 0.18], [-0.17, 0.18]], 0.035, [x, 0.44, -0.35], [-Math.PI / 2, 0, 0], P);
    cushion(group, [[-0.15, -0.25], [0.15, -0.25], [0.16, 0.0], [0.09, 0.28], [-0.09, 0.28], [-0.16, 0.0]], 0.04, [x, 0.8, -0.6], [-0.2, 0, 0], P);
    for (const s of [-1, 1]) {
      box(group, [0.03, 0.62, 0.05], [x + s * 0.05, 0.36, 0.52], 'frame', P, [-0.12, 0, 0]);
      tube(group, [[x + s * 0.1, 0.42, -0.5], [x + s * 0.25, 0.4, -0.45], [x + s * 0.27, 0.42, -0.25]], 0.013, 'black', P);
    }
    box(group, [0.4, 0.36, 0.02], [x, 0.74, 0.42], 'frame', P, [-0.12, 0, 0]);
    wheel(group, [x, 0.2, -0.05], 0.04, P); wheel(group, [x, 0.2, 0.42], 0.04, P);
    tube(group, [[x, 0.24, -0.05], [x, 0.24, 0.42]], 0.004, 'black', P, false);
  }

  /* ---------- textos (en canvas; sin DOM no se dibujan) ---------- */

  function textPlane(text, w, h, color, weight = '700') {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = 128; c.height = Math.round(128 * h / w);
    const ctx = c.getContext('2d');
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${weight} ${Math.round(c.height * 0.95)}px sans-serif`;
    ctx.fillText(text, 64, c.height / 2 + 2, 124);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true }));
  }
  const plateLabel = kg => textPlane(String(kg), 0.09, 0.036, '#ffffff');

  /* Dónde mirar cada pieza: punto, distancia y ángulos de cámara (yaw < 0 = desde la derecha de la máquina). */
  const FOCUS = {
    all: { at: [0, 1.08, -0.2], dist: 4.7, yaw: -0.65, pitch: 0.14 },
    sel: { at: [0, 1.74, -0.17], dist: 1.35, yaw: -1.75, pitch: 0.5 },
    knob: { at: [0, 0.5, -0.12], dist: 1.7, yaw: -1.25, pitch: 0.2 },
    seat: { at: [0, 0.6, 0.05], dist: 2.6, yaw: -1.1, pitch: 0.18 },
    chain: { at: [0, 0.22, 0.12], dist: 1.6, yaw: -1.15, pitch: 0.2 },
    low: { at: [0, 0.2, 0.02], dist: 1.3, yaw: -0.8, pitch: 0.3 },
    high: { at: [0, 2.05, 0.15], dist: 1.9, yaw: -0.8, pitch: -0.05 },
    pin: { at: [0, 0.42, -0.72], dist: 1.5, yaw: -0.5, pitch: 0.25 },
    arms: { at: [0, 1.35, 0], dist: 3, yaw: -0.5, pitch: 0.1 },
    tower: { at: [0.75, 1.1, -0.78], dist: 3.2, yaw: -1.1, pitch: 0.14 },
    legpress: { at: [-0.82, 0.5, 0], dist: 3, yaw: 0.6, pitch: 0.25 },
  };

  return { build, pressHandle, flyPad, flyDir, HIGH, LOW, TOWER, FOCUS, STACK, REST };
})();
