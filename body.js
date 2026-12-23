/* Mapa del cuerpo (frente y espalda) en SVG.
   Body.svg(primary, secondary) devuelve el SVG con los músculos pintados:
   primary = trabaja fuerte, secondary = ayuda.
   Cada forma se dibuja solo en la mitad derecha (x > 100) y se refleja. */

const Body = (() => {
  const MUSCLES = {
    // does: qué movimiento hace ese músculo (lo que sientes cuando trabaja).
    chest:       { label: 'Pecho',            view: 'front', does: 'Empuja los brazos hacia adelante y los junta frente al pecho.' },
    front_delts: { label: 'Hombro (frente)',  view: 'front', does: 'Sube el brazo hacia adelante y por encima de la cabeza.' },
    biceps:      { label: 'Bíceps',           view: 'front', does: 'Dobla el codo y gira la palma hacia arriba.' },
    forearms:    { label: 'Antebrazo',        view: 'both',  does: 'Cierra la mano (el agarre) y dobla la muñeca.' },
    abs:         { label: 'Abdomen',          view: 'front', does: 'Dobla el tronco y sube las rodillas hacia el pecho. Mantiene firme el cuerpo.' },
    traps:       { label: 'Trapecio',         view: 'back',  does: 'Sube los hombros hacia las orejas y los lleva hacia atrás.' },
    rear_delts:  { label: 'Hombro (atrás)',   view: 'back',  does: 'Lleva el brazo hacia atrás, como al abrir los brazos.' },
    mid_back:    { label: 'Espalda media',    view: 'back',  does: 'Junta los omóplatos (las paletas de la espalda).' },
    lats:        { label: 'Dorsal',           view: 'back',  does: 'Baja el brazo desde arriba y lo lleva hacia atrás, pegado al cuerpo.' },
    triceps:     { label: 'Tríceps',          view: 'back',  does: 'Estira el codo.' },
  };

  // Silueta (mitad derecha). Piernas incluidas pero apagadas: no se entrenan acá.
  const SILHOUETTE = 'M100,58 L111,58 L112,70 C122,78 140,80 156,86 C172,92 178,106 178,124 L182,170 L190,226 C191,236 184,240 178,236 L172,228 L166,178 L162,140 L158,148 C157,170 152,196 150,212 C154,228 156,246 154,262 L150,330 L148,384 L124,386 L120,330 L112,262 L104,236 L100,236 Z';

  const FRONT = {
    traps_front: { muscle: 'traps', d: 'M112,72 C122,80 138,84 150,88 C138,90 124,90 114,86 Z' },
    chest:       { muscle: 'chest', d: 'M102,92 C118,86 140,88 150,98 C153,110 146,124 130,128 C116,130 106,126 102,120 Z' },
    front_delts: { muscle: 'front_delts', d: 'M152,90 C164,90 173,100 173,114 C168,120 160,120 154,114 C151,106 150,98 152,90 Z' },
    biceps:      { muscle: 'biceps', d: 'M158,122 C168,120 176,132 176,148 C176,160 171,168 165,168 C159,164 157,150 157,136 Z' },
    forearms:    { muscle: 'forearms', d: 'M166,174 C174,172 182,186 184,204 C185,216 184,224 180,226 C174,222 170,206 168,190 Z' },
    abs1:        { muscle: 'abs', d: 'M103,134 h18 a3,3 0 0 1 3,3 v14 a3,3 0 0 1 -3,3 h-18 Z' },
    abs2:        { muscle: 'abs', d: 'M103,158 h18 a3,3 0 0 1 3,3 v14 a3,3 0 0 1 -3,3 h-18 Z' },
    abs3:        { muscle: 'abs', d: 'M103,182 h17 a3,3 0 0 1 3,3 v18 a6,6 0 0 1 -6,6 h-14 Z' },
  };

  const BACK = {
    traps:      { muscle: 'traps', d: 'M100,62 L111,62 C116,74 136,82 152,88 C136,94 118,100 100,108 Z' },
    rear_delts: { muscle: 'rear_delts', d: 'M152,90 C164,90 173,100 173,114 C168,120 160,120 154,114 C151,106 150,98 152,90 Z' },
    mid_back:   { muscle: 'mid_back', d: 'M102,112 C116,104 132,98 146,100 C146,114 134,128 102,140 Z' },
    lats:       { muscle: 'lats', d: 'M110,148 C126,138 141,124 150,108 C156,130 152,160 138,184 C129,196 118,202 111,204 C113,184 113,164 110,148 Z' },
    triceps:    { muscle: 'triceps', d: 'M158,120 C168,118 177,130 177,148 C177,160 172,168 165,168 C159,164 156,150 157,134 Z' },
    forearms:   { muscle: 'forearms', d: 'M166,174 C174,172 182,186 184,204 C185,216 184,224 180,226 C174,222 170,206 168,190 Z' },
    lower_back: { muscle: null, d: 'M103,210 C114,208 128,204 140,196 C144,206 146,214 146,222 L103,228 Z' },
  };

  // tap: cada músculo es tocable (data-action="muscle"), para el mapa de la pestaña Cuerpo.
  function shapes(set, primary, secondary, tap) {
    return Object.values(set).map(({ muscle, d }) => {
      const cls = primary.includes(muscle) ? 'm-primary' : secondary.includes(muscle) ? 'm-secondary' : 'm-idle';
      const attrs = tap && muscle ? ` data-action="muscle" data-muscle="${muscle}"` : '';
      return `<path class="${cls}"${attrs} d="${d}"/><path class="${cls}"${attrs} d="${d}" transform="translate(200,0) scale(-1,1)"/>`;
    }).join('');
  }

  function figure(set, label, primary, secondary, offsetX, tap) {
    return `
      <g transform="translate(${offsetX},0)">
        <path class="m-body" d="${SILHOUETTE}"/><path class="m-body" d="${SILHOUETTE}" transform="translate(200,0) scale(-1,1)"/>
        <ellipse class="m-body" cx="100" cy="34" rx="17" ry="21"/>
        ${shapes(set, primary, secondary, tap)}
        <text class="m-label" x="100" y="404" text-anchor="middle">${label}</text>
      </g>`;
  }

  // Si solo se trabajan músculos de un lado (ej. solo espalda), igual se muestran los dos lados:
  // así se ve el cuerpo completo y queda claro qué NO se trabaja.
  function svg(primary = [], secondary = [], { tap = false } = {}) {
    return `
      <svg class="bodymap ${tap ? 'tappable' : ''}" viewBox="0 0 400 412" role="img" aria-label="Músculos que trabaja">
        ${figure(FRONT, 'FRENTE', primary, secondary, 0, tap)}
        ${figure(BACK, 'ESPALDA', primary, secondary, 200, tap)}
      </svg>`;
  }

  return { MUSCLES, svg };
})();
