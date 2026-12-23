/* Dibujos de "Cómo armar": una pieza, qué hacerle y hacia dónde (flecha naranja).
   Hechos según el manual de la BH G152X (figuras 13, 26, 27 y 29). Verde = la pieza que mueves.
   Draw.svg('seat_up') devuelve el SVG. Cada nombre se usa en el campo draw de los pasos (logic.js). */
const Draw = (() => {
  const C = { frame: '#8d939c', dark: '#5b6068', red: '#a8323e', black: '#24262b', move: '#b8f03c', arrow: '#ffb547', text: '#f1f2f4' };

  const label = (x, y, text, { anchor = 'middle', color = C.text } = {}) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}">${text}</text>`;
  const arrow = d => `<path d="${d}" fill="none" stroke="${C.arrow}" stroke-width="5" stroke-linecap="round" marker-end="url(#draw-tip)"/>`;
  const lead = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${C.text}" stroke-width="1.5" opacity=".6"/>`;
  const line = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

  /* ---------- asiento visto de lado ---------- */
  // Pasador del asiento: varilla recta con una vuelta de alambre (pieza 71).
  const seatPin = (x, y) => `<g transform="translate(${x} ${y})">${line('M0 0L-34 16C-42 20 -42 32 -32 32L-8 22', C.move, 5)}</g>`;
  function seatScene({ up = false, pin, extra = '' }) {
    return `
      ${line('M122 205L96 -5', C.frame, 20)}
      <path d="M118 66L108 -5H134L140 58Q140 68 130 68Z" fill="${C.red}"/>
      <path d="M98 78L142 82L146 128L104 128Z" fill="${C.dark}"/>
      <circle cx="113" cy="92" r="9" fill="${C.black}" stroke="${C.frame}" stroke-width="1.5"/>
      <g transform="rotate(${up ? -57 : 0} 138 108)">
        ${line('M138 108H282', C.frame, 13)}
        <rect x="160" y="80" width="108" height="20" rx="8" fill="${C.red}"/>
        <circle cx="286" cy="108" r="14" fill="${C.black}" stroke="${C.frame}" stroke-width="1.5"/>
      </g>
      <circle cx="122" cy="116" r="5" fill="${C.black}" stroke="${C.move}" stroke-width="2"/>
      ${pin === 'in' ? seatPin(122, 116) : pin === 'out' ? seatPin(84, 134) : ''}${extra}`;
  }

  /* ---------- gancho (mosquetón) ---------- */
  function hook({ open, extra = '' }) {
    return `
      <circle cx="160" cy="26" r="20" fill="#2f55c9"/>
      ${line('M160 46V58', C.frame, 6)}
      ${line('M176 76C172 54 146 54 142 78L132 148C130 178 186 178 184 148', C.frame, 9)}
      ${line(open ? 'M184 148L158 92' : 'M184 148L177 80', C.move, 8)}${extra}`;
  }

  /* ---------- torre de pesas de frente ---------- */
  function stack({ handle, extra = '' }) {
    const plates = [0, 1, 2, 3, 4].map(i => `<rect x="70" y="${16 + i * 36}" width="150" height="31" rx="4" fill="${C.dark}"/><circle cx="145" cy="${31 + i * 36}" r="5" fill="${C.black}"/>`).join('');
    return `${plates}${line(handle === 'side' ? 'M145 103H100' : 'M145 103V146', C.move, 9)}<circle cx="145" cy="103" r="8" fill="${C.move}"/>${extra}`;
  }

  /* ---------- perilla negra del asiento ---------- */
  function knob({ out, extra = '' }) {
    const x = out ? 196 : 146;
    return `
      ${line('M96 205V-5', C.frame, 44)}
      <rect x="118" y="30" width="12" height="150" rx="3" fill="${C.dark}"/>
      <rect x="116" y="64" width="16" height="12" fill="${C.black}"/><rect x="116" y="124" width="16" height="12" fill="${C.black}"/>
      ${line(`M${x - 48} 70H${x}`, C.move, 8)}
      <rect x="${x}" y="46" width="26" height="48" rx="7" fill="${C.black}" stroke="${C.move}" stroke-width="3"/>${extra}`;
  }

  /* ---------- pasador curvo del press / mariposa ---------- */
  function selector({ out, extra = '' }) {
    const dy = out ? -56 : 0;
    return `
      <rect x="20" y="40" width="70" height="150" rx="6" fill="${C.dark}"/>${label(55, 122, 'BH')}
      <rect x="90" y="98" width="84" height="12" fill="${C.frame}"/>
      ${line('M118 146H300', C.frame, 38)}
      <circle cx="150" cy="104" r="6" fill="${C.black}"/>
      <g transform="translate(0 ${dy})">${line('M150 150V76C150 50 186 50 188 80L196 112', C.move, 9)}</g>${extra}`;
  }

  /* ---------- jalón de rodillas, visto de lado: lejos de los brazos del press ---------- */
  function kneelPull() {
    return `
      ${line('M40 200L62 14H112', C.frame, 11)}
      ${line('M54 120H128', C.frame, 8)}<rect x="66" y="104" width="50" height="12" rx="5" fill="${C.red}"/>
      <circle cx="132" cy="120" r="9" fill="${C.black}" stroke="${C.frame}" stroke-width="1.5"/>
      ${line('M82 30V92', C.frame, 6)}${line('M82 50V78', C.black, 13)}
      <circle cx="112" cy="24" r="8" fill="#2f55c9"/>
      ${line('M112 32L176 98', C.text, 2)}<circle cx="177" cy="99" r="6" fill="${C.move}"/>
      <rect x="164" y="194" width="112" height="7" rx="3" fill="#30407e"/>
      <circle cx="204" cy="66" r="13" fill="${C.text}"/>
      ${line('M208 88L212 142', C.text, 15)}${line('M212 142L204 188', C.text, 11)}${line('M204 188H254', C.text, 9)}
      ${line('M208 92L206 122L180 101', C.text, 7)}
      ${label(95, 76, 'Brazos', { anchor: 'start' })}${label(95, 92, 'del press', { anchor: 'start' })}
      ${label(236, 40, 'Mira hacia', { anchor: 'start', color: C.arrow })}${label(236, 57, 'la máquina', { anchor: 'start', color: C.arrow })}
      ${label(238, 122, 'Rodillas en', { anchor: 'start', color: C.arrow })}${label(238, 139, 'colchoneta', { anchor: 'start', color: C.arrow })}
      ${arrow('M160 104V138')}`;
  }

  const SCENES = {
    kneel_pull: kneelPull,
    seatpin_find: () => seatScene({ pin: 'in', extra: `${lead(68, 80, 102, 90)}${label(38, 82, 'Perilla:')}${label(38, 98, 'no es esta')}${lead(150, 172, 98, 146)}${label(154, 170, 'Pasador del asiento:', { anchor: 'start', color: C.move })}${label(154, 187, 'varilla de metal doblada', { anchor: 'start', color: C.move })}` }),
    seatpin_out: () => seatScene({ pin: 'out', extra: `${arrow('M70 176L36 192')}${label(154, 170, 'Tira de la varilla', { anchor: 'start', color: C.arrow })}${label(154, 187, 'hasta que salga', { anchor: 'start', color: C.arrow })}` }),
    seat_up: () => seatScene({ up: true, extra: `${arrow('M292 104C288 62 264 34 228 16')}${label(236, 128, 'Levanta desde', { color: C.arrow })}${label(236, 145, 'la punta, 2 manos', { color: C.arrow })}` }),
    seat_lock: () => seatScene({ up: true, pin: 'in', extra: `${arrow('M34 186L66 168')}${label(154, 150, 'Mete la varilla', { anchor: 'start', color: C.arrow })}${label(154, 167, 'con el asiento arriba', { anchor: 'start', color: C.arrow })}` }),
    seat_down: () => seatScene({ pin: 'out', extra: `${arrow('M228 16C262 28 282 50 290 82')}${label(154, 170, 'Varilla afuera:', { anchor: 'start', color: C.arrow })}${label(154, 187, 'baja con las 2 manos', { anchor: 'start', color: C.arrow })}` }),
    seatpin_in: () => seatScene({ pin: 'in', extra: `${arrow('M34 186L66 168')}${label(154, 170, 'Varilla metida', { anchor: 'start', color: C.arrow })}${label(154, 187, 'hasta el fondo', { anchor: 'start', color: C.arrow })}` }),
    hook_open: () => hook({ open: true, extra: `${arrow('M252 104L190 112')}${label(256, 92, 'Aprieta', { color: C.arrow })}${label(66, 104, 'Queda')}${label(66, 121, 'abierto')}` }),
    hook_on: () => hook({ open: false, extra: `<circle cx="158" cy="166" r="15" fill="none" stroke="${C.move}" stroke-width="8"/>${line('M70 194H246', C.move, 12)}${label(62, 150, 'Agujero')}${label(62, 167, 'o argolla')}${label(252, 104, 'Cerrado')}` }),
    pin_out: () => stack({ handle: 'side', extra: `${arrow('M128 152C104 148 92 136 94 120')}${label(268, 92, '1. Gira', { color: C.arrow })}${label(268, 109, 'hacia arriba', { color: C.arrow })}${label(268, 136, '2. Tira', { color: C.arrow })}${label(268, 153, 'hacia ti', { color: C.arrow })}` }),
    pin_turn: () => stack({ handle: 'down', extra: `${arrow('M96 96C94 122 106 140 128 146')}${label(268, 100, 'Gira hasta', { color: C.arrow })}${label(268, 117, 'que cuelgue', { color: C.arrow })}` }),
    knob_out: () => knob({ out: true, extra: `${arrow('M236 46C262 58 262 84 236 96')}${label(236, 128, 'Gírala hacia', { color: C.arrow })}${label(236, 145, 'la izquierda', { color: C.arrow })}${label(44, 134, '2 agujeros')}` }),
    knob_in: () => knob({ out: false, extra: `${arrow('M190 96C216 84 216 58 190 46')}${label(236, 128, 'Gírala hacia', { color: C.arrow })}${label(236, 145, 'la derecha', { color: C.arrow })}` }),
    sel_out: () => selector({ out: true, extra: `${arrow('M226 92V34')}${label(272, 60, 'Tira hacia', { color: C.arrow })}${label(272, 77, 'arriba', { color: C.arrow })}` }),
    sel_in: () => selector({ out: false, extra: `${arrow('M226 34V92')}${label(272, 60, 'Mete hacia', { color: C.arrow })}${label(272, 77, 'abajo', { color: C.arrow })}` }),
  };

  function svg(name) {
    if (!SCENES[name]) throw new Error(`Dibujo desconocido: ${name}`);
    return `<svg class="asm-draw" viewBox="0 0 320 205" role="img" aria-label="Dibujo de la pieza y hacia dónde moverla">
      <defs><marker id="draw-tip" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="${C.arrow}"/></marker></defs>
      ${SCENES[name]()}</svg>`;
  }
  return { svg, names: Object.keys(SCENES) };
})();
