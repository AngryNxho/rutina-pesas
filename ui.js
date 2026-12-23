/* Rutina de pesas — interfaz. Lee y escribe el estado solo a través de Logic.
   Pensada primero para el celular: botones grandes, poco texto, todo visual. */

(() => {
  let state = Logic.load();
  let tab = 'workout';
  let restTimer = null;
  let focusId = null;            // ejercicio que se muestra grande en el entrenamiento
  let evalDraft = null;          // respuestas de la evaluación mientras se llenan
  let result = null;             // resultado de la última evaluación (pantalla "Saved")
  const cueOpen = {};            // "Cómo armar y hacerlo" abierto o cerrado a mano, por ejercicio
  let sheet = null;              // hoja abierta encima: { type: 'detail', id } | { type: 'list' }

  const $top = document.getElementById('top');
  const $view = document.getElementById('view');
  const $tabs = document.getElementById('tabs');
  const $rest = document.getElementById('rest');
  const $sheet = document.getElementById('sheet');
  const $ask = document.getElementById('ask');
  const $import = document.getElementById('importFile');

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = iso => new Date(iso).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' });
  const unit = () => esc(state.settings.unit);
  // 754 s → "12:34"; desde 1 hora → "1:02:34".
  const fmtClock = sec => {
    const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, x = String(sec % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
  };
  // 3120 s → "52 min"; 4500 s → "1 h 15 min".
  const fmtMinutes = sec => {
    const min = Math.round(sec / 60), h = Math.floor(min / 60);
    return h ? `${h} h ${min % 60} min` : `${min} min`;
  };
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // "25×12" en máquina; "12" en ejercicios sin peso.
  const fmtSet = (ex, set) => ex.bodyweight ? `${set.reps}` : `${set.kg ?? '?'}×${set.reps}`;
  const fmtWhen = ms => new Date(ms).toLocaleString('es-CL', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const fmtRange = ([a, b]) => a === b ? `${b}` : `${a}–${b}`;
  const rirLabel = v => (Logic.RIR_OPTIONS.find(o => o.value === v) || {}).label;
  const ARROW = { up: '▲', down: '▼', same: '=', new: '•' };

  function commit() { Logic.save(state); }

  /* ---------- íconos (SVG de trazo, 24×24) ---------- */

  const ICONS = {
    routines: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    catalog: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    workout: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>',
    history: '<path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    body: '<circle cx="12" cy="4.5" r="2.5"/><path d="M5 9l7 1.5L19 9M12 10.5V15M12 15l-3 6M12 15l3 6"/>',
    pin: '<path d="M9 3h6l-1 6 3 3H7l3-3zM12 12v9"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    sessions: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    pain: '<path d="M12 3v10M12 17.5v.5"/><circle cx="12" cy="12" r="10" stroke-opacity=".35"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
    tap: '<path d="M5 12.5l4.5 4.5L19 7.5"/><rect x="2" y="2" width="20" height="20" rx="5" stroke-opacity=".4"/>',
    pulleyHigh: '<path d="M6 3h12M12 3v3"/><circle cx="12" cy="8" r="2"/><path d="M12 10v8M9 18h6"/>',
    pulleyLow: '<path d="M6 21h12M12 21v-3"/><circle cx="12" cy="16" r="2"/><path d="M12 14V6M9 6h6"/>',
    seat: '<path d="M7 4v10h10M7 14l-2 6M17 14l2 6M7 9h6"/>',
    tower: '<path d="M5 21V3M19 21V3M5 5h14M5 13h5M14 13h5"/>',
    floor: '<path d="M3 20h18M7 16h10l-2-5H9z"/>',
    plug: '<path d="M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
    camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8.5 7l1.5-3h4l1.5 3"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5.5 1 1.5 2 2 2 2S12 6 12 3z"/>',
    wave: '<path d="M3 12c3-6 6-6 9 0s6 6 9 0"/>',
    lift: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>',
  };
  const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  // Anillo de progreso (0..1) con texto al centro.
  function ring(pct, center, size = 132) {
    const r = 54, c = 2 * Math.PI * r;
    return `
      <svg class="ring" viewBox="0 0 132 132" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="66" cy="66" r="${r}" class="ring-bg"/>
        <circle cx="66" cy="66" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, pct))}"/>
        <text x="66" y="66" class="ring-text">${center}</text>
      </svg>`;
  }

  /* ---------- cabecera y pestañas ---------- */

  const TAB_NAMES = { routines: 'Rutinas', workout: 'Entreno', body: 'Cuerpo', history: 'Progreso', settings: 'Ajustes', catalog: 'Ejercicios' };

  function renderHeader() {
    const s = state.active;
    const info = Logic.levelInfo(state.level);
    const pil = inPilates();
    let meta = pil ? '' : `Nivel ${state.level} · ${info.name}`;
    let bar = '';
    if (s && !pil) {
      const p = Logic.progress(s);
      meta = `${s.label} · ${p.done}/${p.total}`;
      bar = `<div class="progress-line"><i style="width:${p.total ? (p.done / p.total) * 100 : 0}%"></i></div>`;
    }
    const clock = s && !pil ? `<span class="elapsed num" aria-label="Tiempo de la sesión">${icon('clock')}<b>${fmtClock(Logic.sessionSeconds(s))}</b></span>` : `<button class="version num" data-action="open-version" aria-label="Versión ${esc(APP_VERSION.name)}, ver cambios">v${esc(APP_VERSION.name)}</button>`;
    $top.innerHTML = `<h1>${pil ? 'Pilates' : 'Tren superior'}</h1><span class="meta num">${esc(meta)}</span>${clock}${bar}`;
    $tabs.innerHTML = ['routines', 'workout', 'catalog', 'body', 'history', 'settings'].map(t => `
      <button role="tab" data-action="tab" data-tab="${t}" aria-selected="${tab === t}">
        ${icon(t)}<span>${TAB_NAMES[t]}</span>
        ${t === 'workout' && (s || state.pendingEval) ? '<i class="badge"></i>' : ''}
      </button>`).join('');
  }

  /* ---------- piezas visuales compartidas ---------- */

  const muscleNames = ids => ids.map(id => Body.MUSCLES[id].label).join(', ');
  const thumb = ex => `<img class="thumb" src="${ex.img}-1.jpg" alt="" loading="lazy">`;

  // Vista grande del ejercicio: maniquí 3D en la máquina (mountMedia) o, sin WebGL, las 2 fotos alternando.
  // key: 'focus' (entrenamiento) o 'detail' (ficha); cada una tiene su propio visor 3D.
  const VIEW_MODES = { body: 'Cuerpo', hands: 'Manos', machine: 'Máquina' };
  function media(ex, key = 'focus') {
    if (Pilates.find(ex.id)) return `
      <figure class="media" data-ex3d="${key}" data-ex="${ex.id}">
        <img src="${ex.img}-0.jpg" alt="${esc(ex.name)}: posición inicial">
        <img class="media-end" src="${ex.img}-1.jpg" alt="${esc(ex.name)}: posición final">
      </figure>`;
    const onMachine = !!(Exercise3D.DEFS[ex.id] || {}).at;
    const modes = Object.keys(VIEW_MODES).filter(m => m !== 'machine' || onMachine);
    return `
      <figure class="media" data-ex3d="${key}" data-ex="${ex.id}">
        <img src="${ex.img}-0.jpg" alt="${esc(ex.name)}: posición inicial">
        <img class="media-end" src="${ex.img}-1.jpg" alt="${esc(ex.name)}: posición final">
        <figcaption><span class="ph-start">Inicio</span><span class="ph-end">Final</span></figcaption>
        <div class="media-tools" role="group" aria-label="Qué mirar">${modes.map(m => `<button class="pill" data-action="view-mode" data-key="${key}" data-mode="${m}">${VIEW_MODES[m]}</button>`).join('')}</div>
      </figure>`;
  }

  function markMode(el) {
    const mode = Exercise3D.modeOf(el.dataset.ex3d);
    el.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  }

  // Pone los visores 3D en los huecos que dejó el HTML recién dibujado.
  function mountMedia() {
    document.querySelectorAll('[data-ex3d]').forEach(el => {
      const pil = Pilates.find(el.dataset.ex);
      if (pil) { if (Exercise3D.attach(el, el.dataset.ex3d, pil)) el.classList.add('is3d'); return; }
      const ex = Logic.findExercise(el.dataset.ex);
      if (ex && Exercise3D.attach(el, el.dataset.ex3d, ex, { kg: kgFor(ex.id), side: sideFor(ex.id) })) { el.classList.add('is3d'); markMode(el); }
    });
    document.querySelectorAll('.asm[data-asm]').forEach(el => {
      const id = el.dataset.asm, kg = kgFor(id);
      const { steps } = Logic.assemblyFor(state, id, kg);
      if (Exercise3D.attach(el.querySelector('.asm-3d'), el.dataset.viewer, Logic.findExercise(id), { steps, step: asmState[id].i, kg, side: sideFor(id) })) el.classList.add('is3d');
    });
    const machine = document.querySelector('.machine-3d');
    if (machine && Exercise3D.attachMachine(machine, 'machine')) {
      machine.classList.add('is3d');
      Exercise3D.setPart('machine', machineView());
    }
  }

  // Peso puesto ahora en ese ejercicio: el de la primera serie o el peso fijo.
  const kgFor = id => state.active && state.active.exercises[id] ? state.active.exercises[id].sets[0].kg : Logic.pinnedKg(state, id);

  // Discos por lado que hay que dibujar (null = no se arma: máquina, pesa rusa o mancuerna fija).
  const sideFor = id => { const load = Logic.loadFor(state, id, kgFor(id)); return load && !load.fixed ? load.side : null; };

  function muscles(primary, secondary) {
    return `
      <div class="muscles">
        ${Body.svg(primary, secondary)}
        <ul class="legend">
          ${primary.map(id => `<li><i class="dot primary"></i>${esc(Body.MUSCLES[id].label)}</li>`).join('')}
          ${secondary.map(id => `<li class="sec"><i class="dot secondary"></i>${esc(Body.MUSCLES[id].label)}</li>`).join('')}
        </ul>
      </div>`;
  }

  function stat(iconName, value, goal, label) {
    const full = value >= goal;
    return `
      <div class="stat ${full ? 'full' : ''}">
        ${icon(full ? 'check' : iconName)}
        <b class="num">${value}<small>/${goal}</small></b>
        <span>${esc(label)}</span>
      </div>`;
  }

  /* ---------- nivel ---------- */

  function levelPct(st) {
    if (st.isMax) return 1;
    return (Math.min(1, st.sessions / st.needSessions) + Math.min(1, st.mastered / st.needMastered)) / 2;
  }

  function levelHero(st) {
    const path = Logic.LEVELS.map((l, i) => {
      const n = i + 1;
      return `<li class="${n < st.level ? 'past' : n === st.level ? 'now' : ''}" title="${esc(l.name)}">${n < st.level ? icon('check') : n}</li>`;
    }).join('');
    return `
      <section class="hero">
        ${ring(levelPct(st), `N${st.level}`)}
        <div class="hero-text">
          <span class="eyebrow">Nivel ${st.level}</span>
          <h2>${esc(st.name)}</h2>
          <ol class="level-path">${path}</ol>
        </div>
        ${st.isMax ? '' : `
        <div class="stats">
          ${stat('sessions', st.sessions, st.needSessions, 'entrenos')}
          ${stat('star', st.mastered, st.needMastered, 'dominados')}
        </div>`}
        ${st.recentPain ? `<p class="warn">${icon('pain')} Dolor en los últimos 2 entrenos: subida de nivel en pausa</p>` : ''}
        ${st.ready ? `<button class="btn primary big wide" data-action="level-up">Subir de nivel → ${st.level + 1}</button>` : ''}
      </section>`;
  }

  function strengthCard() {
    const rows = Logic.strengthTable(state).filter(r => r.last != null);
    if (!rows.length) return '';
    const max = Math.max(...rows.map(r => r.last));
    return `
      <section class="card">
        <span class="eyebrow">Fuerza · máx. estimado</span>
        <div class="bars">
          ${rows.map(r => {
            const ex = Logic.findExercise(r.id);
            const diff = r.last - r.first;
            return `
            <div class="bar-row">
              <span>${esc(ex.name)}</span>
              <div class="hbar"><i style="width:${(r.last / max) * 100}%"></i></div>
              <b class="num">${r.last}</b>
              <small class="num ${diff > 0 ? 'change-up' : 'change-same'}">${diff > 0 ? `+${diff}` : ''}</small>
            </div>`;
          }).join('')}
        </div>
      </section>`;
  }

  function comingCard(st) {
    const coming = Logic.newInNextLevel(state).map(id => Logic.findExercise(id));
    if (!coming.length) return '';
    return `
      <section class="card">
        <span class="eyebrow">${icon('lock')} El nivel ${st.level + 1} trae</span>
        <div class="coming">${coming.map(ex => `<figure>${thumb(ex)}<figcaption>${esc(ex.name)}</figcaption></figure>`).join('')}</div>
      </section>`;
  }

  /* ---------- rutinas ---------- */

  // Aviso de descanso: A y B trabajan los mismos músculos, así que entre dos sesiones van 48 h.
  function recoveryCard() {
    const r = Logic.recovery(state);
    if (!r.lastAt || state.active) return '';
    if (!r.resting) return `
      <div class="recovery ok">${icon('check')}<b>Descansado</b><span class="num">último entreno hace ${r.hoursSince < 72 ? `${r.hoursSince} h` : `${Math.floor(r.hoursSince / 24)} días`}</span></div>`;
    const pct = 1 - r.hoursLeft / Logic.RECOVERY_HOURS;
    return `
      <section class="recovery resting">
        ${ring(pct, `${r.hoursLeft}h`, 96)}
        <div>
          <h2>${icon('moon')} Hoy descansa</h2>
          <p class="num">Listo el <b>${esc(fmtWhen(r.readyAt))}</b></p>
          <p class="hint">El músculo crece mientras descansa, no mientras entrenas. Entrenarlo cansado frena el avance.</p>
        </div>
      </section>`;
  }

  /* Versión instalada. La última que se vio se guarda aparte de los datos: es de este celular,
     no debe viajar en el respaldo. */
  const SEEN_KEY = 'rutinaPesas.versionVista';
  const isNewVersion = () => localStorage.getItem(SEEN_KEY) !== APP_VERSION.name;
  /* Aviso de versión nueva, solo en el APK (la web se actualiza sola): compara el número con el publicado.
     Sin internet no se muestra nada: la app funciona igual. */
  const PUBLISHED_VERSION = 'https://angrynxho.github.io/rutina-pesas/version.js';
  const APK_URL = 'https://github.com/AngryNxho/rutina-pesas/releases/latest/download/rutina-pesas.apk';
  let newer = null;   // número de la versión publicada, si es más nueva que esta
  async function checkUpdate() {
    if (!window.AndroidBridge) return;
    try {
      const res = await fetch(PUBLISHED_VERSION, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const code = Number((text.match(/code: (\d+)/) || [])[1]), name = (text.match(/name: '([\d.]+)'/) || [])[1];
      if (!(code > APP_VERSION.code) || !name || newer === name) return;
      newer = name;
      if (tab === 'routines' && !sheet) render();   // en otra pantalla aparece al volver a Rutinas
    } catch (err) {
      console.warn('No se pudo revisar si hay versión nueva:', err);
    }
  }
  function newerCard() {
    if (!newer) return '';
    return `
      <section class="updated">
        <b class="num">Hay una versión nueva: ${esc(newer)}</b>
        <div><button class="pill" data-action="update-app">Actualizar</button></div>
        <p class="hint">Se baja un archivo. Ábrelo desde la notificación y toca Instalar. Tus entrenos se conservan.</p>
      </section>`;
  }

  function updatedCard() {
    if (!isNewVersion()) return '';
    return `
      <section class="updated">
        <b class="num">Versión ${esc(APP_VERSION.name)} instalada</b>
        <div><button class="pill" data-action="open-version">Ver cambios</button><button class="pill" data-action="version-seen">Entendido</button></div>
      </section>`;
  }
  function versionHTML() {
    return `
      <div class="sheet-head"><h2 class="num">Versión ${esc(APP_VERSION.name)}</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      <p class="hint num">Hecha el ${esc(fmtDate(`${APP_VERSION.date}T12:00:00`))}</p>
      <h3>Qué cambió</h3>
      <ul class="changes">${APP_VERSION.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
      <p class="hint">${window.AndroidBridge ? 'Cuando hay una más nueva, en Rutinas aparece el botón Actualizar. Se revisa al abrir la app con internet.' : 'Se actualiza sola: ábrela con internet, ciérrala por completo y vuelve a abrirla.'}</p>`;
  }

  // Próximos entrenos con su fecha. Se recalculan al entrenar o al saltar un día.
  const dayName = ms => {
    const days = Math.round((ms - new Date().setHours(0, 0, 0, 0)) / 864e5);
    return days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : new Date(ms).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric' });
  };
  function planCard() {
    if (state.active) return '';
    const undo = Logic.undoableSkip(state);
    return `
      <section class="plan-card">
        <ol class="plan-days">${Logic.upcoming(state).map((d, i) => `<li class="${i ? '' : 'first'}"><b>${d.variant}</b><span class="num">${esc(dayName(d.date))}</span></li>`).join('')}</ol>
        <div class="plan-actions">
          ${undo ? `<span class="hint">${undo.type === 'rest' ? 'Hoy descansas.' : `Pasaste al día ${Logic.nextVariant(state)}.`}</span><button class="pill" data-action="skip-undo">Deshacer</button>` : ''}
          <button class="pill" data-action="open-skip">Saltar día</button>
        </div>
      </section>`;
  }
  function skipHTML() {
    const [first] = Logic.upcoming(state);
    const now = first.variant, other = now === 'A' ? 'B' : 'A';
    const row = (type, title, text) => `<button class="skip-row" data-action="skip-do" data-type="${type}"><b>${title}</b><span>${text}</span></button>`;
    return `
      <div class="sheet-head"><h2>Saltar día</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      ${Logic.restToday(state) || dayName(first.date) !== 'Hoy'
        ? `<p class="hint">Hoy ya es día de descanso. El próximo entreno es: ${esc(dayName(first.date).toLowerCase())}, día ${now}.</p>`
        : row('rest', 'Hoy no entreno', `El día ${now} pasa a mañana. Los siguientes también se corren 1 día.`)}
      ${row('variant', `No quiero el día ${now}`, `El próximo entreno será el día ${other}. Las fechas no cambian.`)}
      <p class="hint">Tus pesos, tu nivel y tu historial quedan igual. Si pasas 14 días sin hacer un ejercicio, la app te baja un peso para volver.</p>`;
  }

  // Semana de descarga: sugerida o en curso.
  function deloadCard() {
    const d = Logic.deloadStatus(state);
    if (d.active) return `
      <section class="deload on">
        <div>${icon('wave')}<b>Semana de descarga</b><span class="num">hasta el ${esc(fmtDate(d.active.end))}</span></div>
        <p class="hint">Mitad de las series, mismo peso. No cuenta para subir de nivel ni cambia tus pesos.</p>
        <button class="pill" data-action="deload-end">Terminar antes</button>
      </section>`;
    if (!d.suggested) return '';
    const why = d.reason === 'drop'
      ? 'Rendiste menos en las 2 últimas sesiones: señal de cansancio acumulado.'
      : `Llevas ${d.weeks} semanas seguidas: toca bajar 1 semana para seguir subiendo.`;
    return `
      <section class="deload">
        <div>${icon('wave')}<b>¿Semana de descarga?</b></div>
        <p class="hint">${why} 7 días con la mitad de las series y el mismo peso.</p>
        <div class="btn-row">
          <button class="btn primary" data-action="deload-start" data-reason="${d.reason}">Empezar descarga</button>
          <button class="btn ghost" data-action="deload-snooze">Ahora no</button>
        </div>
      </section>`;
  }

  // Por qué hay día A y día B: mismos músculos, otro ejercicio; 48 h entre sesiones.
  function abCard() {
    const rows = Logic.compareDays(state);
    const cell = id => {
      if (!id) return '<span class="ab-none">—</span>';
      const ex = Logic.findExercise(id);
      return `<button class="ab-ex" data-action="detail" data-ex="${id}">${thumb(ex)}<span>${esc(ex.name)}</span></button>`;
    };
    return `
      <details class="ab-card">
        <summary>
          <div class="timeline num">
            <span class="tl-day">A</span><span class="tl-gap">48h</span><span class="tl-day">B</span><span class="tl-gap">48h</span><span class="tl-day">A</span>
          </div>
          <span class="ab-sum">¿Por qué día A y B? ${icon('chevron', 'chev')}</span>
        </summary>
        <ul class="ab-points">
          <li>${icon('check')}<span><b>Mismos músculos</b> los dos días.</span></li>
          <li>${icon('wave')}<span><b>Otro ejercicio</b>: otro ángulo o agarre. El músculo recibe un estímulo nuevo y no se estanca.</span></li>
          <li>${icon('moon')}<span><b>48 h</b> entre cualquier sesión y la siguiente. Ej.: lunes, miércoles y viernes.</span></li>
        </ul>
        <div class="ab-table">
          <div class="ab-head"><span></span><b>A</b><b>B</b></div>
          ${rows.map(r => `
            <div class="ab-row ${r.same ? 'same' : ''}">
              <span class="ab-slot">${esc(r.name)}${r.same ? '<small>igual</small>' : ''}</span>
              ${cell(r.a)}${cell(r.b)}
            </div>`).join('')}
        </div>
        <p class="hint">Piernas: no están en esta rutina.</p>
      </details>`;
  }

  function pullupCard() {
    const st = Logic.pullupStatus(state);
    const n = Logic.PULLUP.stages.length;
    return `<button class="machine-card pullup-card" data-action="open-pullup">
      ${icon('tower')}<span><b>Meta: dominada</b><small>${st.done ? 'Todas las etapas listas' : `Etapa ${st.stage + 1} de ${n}: ${esc(st.current.name)}`}</small></span>
      <span class="pu-mini">${Logic.PULLUP.stages.map((_, i) => `<i class="${i < st.stage ? 'ok' : i === st.stage ? 'now' : ''}"></i>`).join('')}</span>${icon('chevron', 'chev')}
    </button>`;
  }

  /* ---------- meta: dominada (hoja) ---------- */
  let puWatch = null;              // cronómetro de la etapa: { start, timer }

  function stopPuWatch() {
    if (!puWatch) return;
    clearInterval(puWatch.timer);
    puWatch = null;
  }

  function pullupHTML() {
    const P = Logic.PULLUP;
    const st = Logic.pullupStatus(state);
    const cur = st.current;
    const unitTxt = u => (u === 's' ? 's' : 'reps');
    const goal = cur ? `${P.sets} series de ${cur.target} ${unitTxt(cur.unit)}` : '';
    const stages = P.stages.map((x, i) => `
      <li class="${i < st.stage ? 'ok' : i === st.stage ? 'now' : ''}">
        <button data-action="pullup-stage" data-i="${i}">
          <span class="pu-n num">${i < st.stage ? icon('check') : i + 1}</span>
          <span><b>${esc(x.name)}</b><small class="num">Meta: ${P.sets} × ${x.target} ${unitTxt(x.unit)}${st.best[i] != null ? ` · tu mejor: ${st.best[i]}` : ''}</small></span>
        </button>
      </li>`).join('');
    const pd = st.pulldown;
    const bw = Number(state.settings.bodyweight) || null;
    return `
      <div class="sheet-head"><h2>Meta: dominada</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      ${cur ? `<section class="pu-now">
        <span class="eyebrow num">Etapa ${st.stage + 1} de ${P.stages.length}</span>
        <h3>${esc(cur.name)}</h3>
        <p>${esc(cur.how)}</p>
        <p class="pu-goal num">Meta: <b>${goal}</b>. Anota tu serie más débil de las ${P.sets}.</p>
        <div class="pu-entry">
          <div class="stepper">
            <button data-action="pu-" aria-label="Menos">−</button>
            <label><input id="pu-value" class="num" type="number" inputmode="numeric" min="0" step="1" value="${st.recent.length ? st.recent[st.recent.length - 1].value : 0}"><span class="unit">${unitTxt(cur.unit)}</span></label>
            <button data-action="pu+" aria-label="Más">+</button>
          </div>
          ${cur.unit === 's' ? `<button class="btn pu-watch ${puWatch ? 'on' : ''}" data-action="pu-watch">${icon('timer')}<span>${puWatch ? 'Parar' : 'Cronometrar'}</span></button>` : ''}
          <button class="btn primary" data-action="pu-log">Anotar</button>
        </div>
        ${st.recent.length ? `<p class="hint num">Últimas: ${st.recent.map(e => `${e.value}${cur.unit === 's' ? ' s' : ''}`).join(' · ')}</p>` : ''}
      </section>` : `<section class="pu-now"><h3>${icon('star')} Todas las etapas listas</h3><p>Ahora sube repeticiones: 3 series de 5 en cada agarre.</p></section>`}

      <span class="eyebrow">Etapas (toca una si ya la dominas)</span>
      <ol class="pu-stages">${stages}</ol>

      <span class="eyebrow">Qué fortalecer</span>
      <div class="pu-muscles">
        <div class="pu-map">${Body.svg(P.muscles.slice(0, 1).map(x => x.m), P.muscles.slice(1).map(x => x.m))}</div>
        <ul>${P.muscles.map((x, i) => {
          const ex = x.ex && Logic.findExercise(x.ex);
          return `<li><i class="dot ${i === 0 ? 'primary' : 'secondary'}"></i><span><b>${esc(Body.MUSCLES[x.m].label)}</b> ${esc(x.why)}
            ${ex ? `<button class="pill" data-action="detail" data-ex="${ex.id}">${esc(ex.name)}</button>` : `<small>${esc(x.how)}</small>`}</span></li>`;
        }).join('')}</ul>
      </div>
      <p class="hint">Tu peso cuenta directo: en la dominada subes todo tu cuerpo${bw ? ` (${bw} kg)` : ''}. Cada kilo menos es un kilo menos que subir.</p>

      <span class="eyebrow">Jalón al pecho vs tu peso</span>
      ${pd ? `<div class="pu-bar"><div class="pu-track"><i style="width:${Math.min(pd.pct, 100)}%"></i></div>
        <p class="num"><b>${pd.kg} kg</b> = ${pd.pct}% de tu peso (${pd.bodyweight} kg). Referencia aproximada: cerca de 100% por 5–6 reps bien hechas, la dominada suele estar cerca. No es exacto: la polea no es tu cuerpo.</p></div>`
        : `<p class="hint">${bw ? 'Haz jalón al pecho en un entreno para ver esto.' : 'Pon tu peso en Ajustes para ver esto.'}</p>`}

      <span class="eyebrow">Agarres, del más fácil al más difícil</span>
      <div class="pu-grips">${P.grips.map((g, i) => `
        <figure class="grip-fig"><span class="pu-n num">${i + 1}</span>${gripSVG(g)}<figcaption><b>${esc(g.name)}</b><small>${esc(g.note)}</small></figcaption></figure>`).join('')}</div>

      <p class="pu-warn">${icon('pain')}<span><b>Tu máquina no trae barra de dominadas.</b> Necesitas una barra aparte, fija y que aguante tu peso. No te cuelgues del brazo de la polea alta.</span></p>`;
  }

  function machineCard() {
    const n = Logic.toConfirm().length;
    return `<button class="machine-card" data-action="open-machine">
      ${icon('tower')}<span><b>Mi máquina</b><small>Qué es cada parte y qué se hace en ella</small></span>
      ${n ? `<span class="tagx warn num">${n} por confirmar</span>` : ''}${icon('chevron', 'chev')}
    </button>`;
  }

  function gearCard() {
    const n = Logic.gearPending(state);
    return `<button class="machine-card gear-card" data-action="open-gear">
      ${icon('lift')}<span><b>Pesos libres</b><small>Barra, mancuernas, pesa rusa y rueda: cómo armarlas</small></span>
      ${n ? `<span class="tagx warn num">faltan ${n} pesos</span>` : ''}${icon('chevron', 'chev')}
    </button>`;
  }

  /* ---------- pesos libres: qué discos van en cada lado ---------- */
  const PLATE_DRAW = { iron: { h: 62, w: 13 }, plastic: { h: 54, w: 19 }, small: { h: 40, w: 10 } };
  // Dibujo de una punta de la barra (o del mango): tope, discos con su peso y tuerca.
  function sideSVG(load) {
    let x = 62;
    const discs = load.side.map((key, i) => {
      const p = PLATE_DRAW[key], left = x;
      x += p.w + 3;
      return `<rect class="plate ${key}" x="${left}" y="${45 - p.h / 2}" width="${p.w}" height="${p.h}" rx="3"/><text x="${left + p.w / 2}" y="${i % 2 ? 91 : 9}">${load.sideKg[i]}</text>`;
    }).join('');
    return `<svg class="side-svg" viewBox="0 0 190 94" role="img" aria-label="Por lado: ${esc(Logic.sideText(load))}">
      <path class="bar" d="M0 45h180"/><path class="stop" d="M57 36v18"/>${discs}
      <path class="nut" d="M${x + 4} 33v24M${x + 10} 33v24"/></svg>`;
  }
  function loadBlock(id, kg) {
    const load = Logic.loadFor(state, id, kg);
    if (!load) return '';
    if (load.fixed) return `<p class="load-fixed">${load.kind === 'kettlebell' ? `Pesa rusa de ${load.kg} kg` : `Las 2 mancuernas azules de ${load.kg} kg`}. Vienen listas.</p>`;
    const each = load.kind === 'dumbbell' ? 'Cada mancuerna' : 'Barra completa';
    const gear = state.settings.gear, part = load.kind === 'dumbbell' ? 'handle' : 'bar';
    const base = gear[part] ?? Logic.GEAR_ESTIMATE[part];
    return `
    <div class="load-block">
      ${sideSVG(load)}
      <div><b class="num">${each}: ${load.kg} kg</b>
        <span class="num">Por lado: ${esc(Logic.sideText(load))}</span>
        <small class="num">${part === 'bar' ? 'Barra' : 'Mango'} ${base} kg${gear[part] == null ? ' (estimado, pésalo)' : ''}</small>
        ${kg > 0 && !load.exact ? `<small class="warn-text num">Con tus discos no se arma ${kg} kg. Este es el más cercano.</small>` : ''}</div>
    </div>`;
  }

  let gearTry = { id: 'bb_row', kg: null };     // lo que se está probando en "Arma un peso"
  function gearHTML() {
    const gear = state.settings.gear;
    const field = (path, value, label, unitText, step) => `<label><span>${label}</span><input class="num" type="number" inputmode="decimal" min="0" step="${step}" data-gear="${path}" value="${value ?? ''}" placeholder="?"><small>${unitText}</small></label>`;
    const row = (photo, name, note, inputs) => `<li class="gear-row"><img src="img/bh/${photo}.jpg" alt="Foto real: ${esc(name)}"><div><b>${esc(name)}</b>${note ? `<p>${esc(note)}</p>` : ''}<div class="row-inputs">${inputs}</div></div></li>`;
    const plate = (key, photo, note) => row(photo, `Disco: ${Logic.PLATE_NAMES[key].toLowerCase()}`, note, field(`plates.${key}.kg`, gear.plates[key].kg, 'Peso de uno', 'kg', 0.25) + field(`plates.${key}.n`, gear.plates[key].n, 'Cuántos hay', 'discos', 1));
    const load = Logic.loadFor(state, gearTry.id, gearTry.kg);
    const kinds = { bb_row: 'Barra', db_floor_press: '2 mancuernas' };
    return `
      <div class="sheet-head"><h2>Pesos libres</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      <img class="gear-photo" src="img/bh/gear.jpg" alt="La barra, las mancuernas y la rueda de tu sala">
      <section class="box-in">
        <h3>Arma un peso</h3>
        <div class="m-chips">${Object.entries(kinds).map(([id, name]) => `<button class="chip m-chip gear-kind" data-action="gear-kind" data-ex="${id}" aria-pressed="${gearTry.id === id}">${name}</button>`).join('')}</div>
        <div class="stepper gear-step"><button data-action="gear-" aria-label="Menos peso">−</button><b class="num">${load.kg} kg</b><button data-action="gear+" aria-label="Más peso">+</button></div>
        ${loadBlock(gearTry.id, load.kg)}
      </section>
      <section class="box-in">
        <h3>Qué poner debajo</h3>
        <ul class="checks short">
          <li>${icon('check')}<span><b>Barra:</b> una colchoneta bajo los discos de cada punta, las dos a la misma altura. Tus pies van en el piso.</span></li>
          <li>${icon('check')}<span><b>Ejercicios acostado o de rodillas:</b> la colchoneta azul bajo el cuerpo.</span></li>
          <li>${icon('check')}<span><b>Mancuernas y pesa rusa de pie:</b> nada.</span></li>
        </ul>
      </section>
      <section class="box-in">
        <h3>${icon('pain')} Qué no hacer</h3>
        <ul class="checks short">
          <li>${icon('close')}<span><b>Press de pecho acostado con la barra.</b> No tienes soportes: si no sale la última, queda sobre ti. Usa mancuernas.</span></li>
          <li>${icon('close')}<span><b>Usar la barra sin tuercas</b> o con distinto peso en cada lado.</span></li>
          <li>${icon('close')}<span><b>Soltar la barra.</b> El piso se rompe. Bájala con las dos manos.</span></li>
        </ul>
      </section>
      <h3>Ejercicios</h3>
      <div class="part-ex">${Logic.FREE_GEAR.flatMap(k => Logic.exercisesUsing({ key: k })).map(id => { const ex = Logic.findExercise(id); return `<button class="mini-ex" data-action="detail" data-ex="${id}">${thumb(ex)}<span>${esc(ex.name)}</span></button>`; }).join('')}</div>
      <h3>Cuánto pesa cada cosa</h3>
      <p class="hint">Donde sale ? no se lee en tus fotos. Míralo en el disco o pésalo en una balanza. Un disco sin peso anotado no se usa en los cálculos.</p>
      <ul class="gear-list">
        ${row('barend', 'Barra larga', 'Pésala con sus 2 tuercas y sin discos.', field('bar', gear.bar, 'Peso', 'kg', 0.5))}
        ${row('dbload', 'Mango de mancuerna', 'El rosado, con sus 2 tuercas rojas y sin discos.', field('handle', gear.handle, 'Peso de uno', 'kg', 0.25))}
        ${plate('iron', 'barend', 'Dice 4 KG. Es el que va pegado al tope.')}
        ${plate('plastic', 'dbload', 'El de los 6 hoyos.')}
        ${plate('small', 'small', '')}
        ${row('hex', 'Mancuernas azules', 'En la foto parece 6 KG. Confírmalo.', field('hex', gear.hex, 'Peso de una', 'kg', 0.5))}
        ${row('kettlebell', 'Pesa rusa', '', field('kettlebell', gear.kettlebell, 'Peso', 'kg', 0.5))}
      </ul>`;
  }

  // Sumar un ejercicio a la sesión en curso.
  function addHTML() {
    if (!state.active) return '';
    return `
      <div class="sheet-head"><h2>Agregar ejercicio</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      <p class="hint">Queda al final de este entreno. Primero salen los de pesos libres.</p>
      <ul class="swap-list">${Logic.addable(state).map(id => exerciseRow(id, 'data-action="add-do"')).join('')}</ul>`;
  }
  // Fila de un ejercicio para elegir (cambiar o agregar).
  function exerciseRow(id, attrs) {
    const ex = Logic.findExercise(id);
    const p = Logic.planFor(ex, (state.active || state).level);
    return `<li><button class="swap-row" ${attrs} data-ex="${id}">
      ${thumb(ex)}
      <span class="swap-text"><b>${esc(ex.name)}</b><small class="num">${p.sets}×${fmtRange(p.reps)}${ex.oneArm ? ' / brazo' : ''}</small>${setupChips(id)}</span>
      ${icon('chevron', 'chev')}
    </button></li>`;
  }

  /* ---------- crear o editar una rutina propia ---------- */

  let draft = null;   // { id, name, groups, ids } mientras se arma
  const toggled = (list, x) => list.includes(x) ? list.filter(y => y !== x) : [...list, x];
  const defaultName = () => draft.groups.map(g => Logic.MUSCLE_GROUPS[g].name).join(' + ') || 'Mi rutina';
  function openBuilder(next) { draft = next; openSheet({ type: 'builder' }); }

  function builderHTML() {
    const row = (id, on) => `<li><button class="swap-row pick ${on ? 'on' : ''}" data-action="routine-ex" data-ex="${id}" aria-pressed="${on}">
      ${thumb(Logic.findExercise(id))}
      <span class="swap-text"><b>${esc(Logic.findExercise(id).name)}</b>${setupChips(id)}</span>
      <span class="pick-n num">${on ? draft.ids.indexOf(id) + 1 : '+'}</span></button></li>`;
    const groups = Object.entries(Logic.MUSCLE_GROUPS).filter(([g]) => draft.groups.includes(g));
    const shown = Logic.exercisesInGroups(state, draft.groups);
    const hidden = draft.ids.filter(id => !shown.includes(id));   // elegidos de un músculo que ya no está marcado
    return `
      <div class="sheet-head"><h2>${draft.id ? 'Editar rutina' : 'Crear rutina'}</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      <input type="text" id="routine-name" maxlength="40" autocomplete="off" aria-label="Nombre de la rutina" placeholder="${esc(draft.groups.length ? defaultName() : 'Nombre, ej. Espalda')}" value="${esc(draft.name)}">
      <h3>1. ¿Qué músculos?</h3>
      <div class="m-chips">${Object.entries(Logic.MUSCLE_GROUPS).map(([g, { name }]) => `<button class="chip m-chip ${draft.groups.includes(g) ? 'on' : ''}" data-action="routine-group" data-group="${g}" aria-pressed="${draft.groups.includes(g)}">${name}</button>`).join('')}</div>
      <h3>2. Toca los ejercicios, en el orden en que los harás</h3>
      ${groups.length ? '' : '<p class="hint">Marca un músculo y aquí salen solo sus ejercicios.</p>'}
      ${hidden.length ? `<h4>Ya elegidos</h4><ul class="swap-list">${hidden.map(id => row(id, true)).join('')}</ul>` : ''}
      ${groups.map(([g, { name }]) => `<h4>${name}</h4><ul class="swap-list">${Logic.exercisesInGroups(state, [g]).map(id => row(id, draft.ids.includes(id))).join('')}</ul>`).join('')}
      <div class="finish builder-foot">
        ${draft.id ? '<button class="btn danger" data-action="routine-delete">Borrar</button>' : ''}
        <button class="btn primary big" data-action="routine-save" ${draft.ids.length ? '' : 'disabled'}>Guardar <span class="num">(${draft.ids.length})</span></button>
      </div>`;
  }

  /* ---------- pilates ---------- */

  const inPilates = () => tab === 'routines' && state.settings.section === 'pilates';
  const sectionSwitch = () => `
    <div class="section-switch" role="group" aria-label="Qué hacer hoy">
      ${[['pesas', 'Pesas'], ['pilates', 'Pilates']].map(([k, name]) => `<button data-action="section" data-section="${k}" aria-pressed="${state.settings.section === k}">${name}</button>`).join('')}
    </div>`;

  function pilatesText(ex) {
    return `
      <p class="pil-dose num">${esc(Pilates.doseText(ex))}</p>
      <ol class="pil-steps">${ex.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
      <p class="pil-note"><b>Respiración:</b> ${esc(ex.breath)}</p>
      <p class="pil-note"><b>Más fácil:</b> ${esc(ex.easier)}</p>
      <p class="hint">Trabaja: ${esc(ex.area)}${ex.tool === 'mat' ? '' : `. Usa: ${esc(Pilates.TOOLS[ex.tool].name.toLowerCase())}`}</p>`;
  }
  const pilatesDetailHTML = id => {
    const ex = Pilates.find(id);
    return `<div class="sheet-head"><h2>${esc(ex.name)}</h2><button class="btn" data-action="close-sheet">Cerrar</button></div>${media(ex, 'detail')}<div class="pil-info">${pilatesText(ex)}</div>`;
  };

  function renderPilates() {
    const p = state.pilates;
    if (p.active) return renderPilatesPlay();
    const last = p.history[p.history.length - 1];
    const row = id => {
      const ex = Pilates.find(id);
      return `<li><button class="plan-row" data-action="pil-detail" data-ex="${id}">${thumb(ex)}<div class="plan-text"><b>${esc(ex.name)}</b><small class="num">${esc(Pilates.doseText(ex))}</small></div>${icon('chevron', 'chev')}</button></li>`;
    };
    const card = key => {
      const c = Pilates.CLASSES[key], ids = Pilates.planned(p, key);
      return `
        <section class="day-card">
          <div class="day-top">
            <div class="day-title"><h2>${c.name}</h2><span class="hint num">${ids.length} ejercicios · ~${Pilates.minutes(ids)} min. ${c.goal}</span></div>
            <button class="btn primary big" data-action="pil-start" data-key="${key}">Empezar</button>
          </div>
          <ol class="plan">${ids.map(row).join('')}</ol>
        </section>`;
    };
    $view.innerHTML = `${sectionSwitch()}
      <div class="pil-home">
        <div class="pil-care"><p>Si algo duele, para y pasa al siguiente. Con osteoporosis, hernia, embarazo o una operación reciente, pregunta antes a tu médico.</p></div>
        ${last ? `<p class="hint num">Última clase: ${esc(fmtDate(last.date))} · ${last.minutes} min. Clases hechas: ${p.history.length}.</p>` : ''}
        <section class="pil-tools">
          <h2>¿Qué tienes hoy?</h2>
          <p class="hint">Marca lo que haya y la clase se arma con eso. Sin marcar nada: solo colchoneta.</p>
          <div class="pil-chips">${Object.entries(Pilates.TOOLS).map(([k, t]) => `<button data-action="pil-tool" data-tool="${k}" aria-pressed="${p.tools.includes(k)}"><b>${t.name}</b><small>${t.what}</small></button>`).join('')}</div>
          ${p.tools.length ? `<ul class="pil-checks">${p.tools.map(k => `<li><b>${Pilates.TOOLS[k].name}:</b> ${Pilates.TOOLS[k].check}</li>`).join('')}</ul>` : ''}
        </section>
        ${card('suave')}${card('completa')}
        <section class="pil-library">
          <h2>Todos los ejercicios</h2>
          ${[['mat', { name: 'Solo colchoneta' }], ...Object.entries(Pilates.TOOLS)].map(([k, t]) => { const ids = Pilates.byTool(k); return `<details class="cue"><summary>${t.name} (${ids.length})</summary><ol class="plan">${ids.map(row).join('')}</ol></details>`; }).join('')}
        </section>
      </div>`;
  }

  function renderPilatesPlay() {
    const { ids, i } = state.pilates.active;
    const ex = Pilates.find(ids[i]), next = Pilates.find(ids[i + 1]);
    $view.innerHTML = `
      <div class="pil-play">
        ${media(ex)}
        <div class="pil-info">
          <span class="hint num">${i + 1} de ${ids.length}</span>
          <h2>${esc(ex.name)}</h2>
          ${pilatesText(ex)}
          ${ex.dose.seconds ? `<button class="btn big wide num" id="pil-timer" data-action="pil-timer">Contar ${ex.dose.seconds} s</button>` : ''}
          <div class="pil-nav">
            <button class="btn big" data-action="pil-move" data-n="-1" ${i ? '' : 'disabled'}>Atrás</button>
            <button class="btn primary big" data-action="pil-move" data-n="1">${next ? `Sigue: ${esc(next.name)}` : 'Terminar'}</button>
          </div>
          <button class="btn ghost" data-action="pil-quit">Salir de la clase</button>
        </div>
      </div>`;
  }

  // Cuenta regresiva de los ejercicios por tiempo. Al llegar a 0 suena y vibra; no avanza sola.
  let pilTimer = null;
  function stopPilTimer() { clearInterval(pilTimer); pilTimer = null; }
  function togglePilTimer(btn) {
    const total = Pilates.current(state.pilates).dose.seconds;
    if (pilTimer) { stopPilTimer(); btn.textContent = `Contar ${total} s`; return; }
    const endAt = Date.now() + total * 1000;
    const tick = () => {
      const left = Math.ceil((endAt - Date.now()) / 1000);
      if (left > 0) { btn.textContent = `${left} s · tocar para parar`; return; }
      stopPilTimer();
      btn.textContent = `Listo. Contar ${total} s otra vez`;
      alertRestOver();
    };
    pilTimer = setInterval(tick, 250);
    tick();
  }

  function renderRoutines() {
    if (inPilates()) return renderPilates();
    const next = Logic.nextVariant(state);
    const active = state.active;
    const st = Logic.levelStatus(state);

    const startBtn = (variant, primary) => {
      if (active && active.variant === variant && active.level === state.level) return `<button class="btn primary big" data-action="resume">Seguir</button>`;
      return `<button class="btn ${primary && !active ? 'primary' : ''} big" data-action="start" data-variant="${variant}">Empezar</button>`;
    };

    // Minutos: cada serie dura ~40 s más su descanso; más 2 min por ejercicio para armar y 5 al inicio.
    const minutesFor = ids => 5 + ids.reduce((sum, id) => { const p = Logic.planFor(Logic.findExercise(id), state.level); return sum + 2 + p.sets * (40 + p.rest) / 60; }, 0);
    const dayCard = (variant, isNext) => {
      const ids = Logic.routine(state, variant);
      const dm = Logic.musclesOf(ids);
      const own = Logic.customRoutine(state, variant);
      const side = own || Logic.SIDE_DAYS[variant];
      return `
        <section class="day-card ${isNext ? 'next' : ''}">
          <div class="day-top">
            <div class="day-map">${Body.svg(dm.primary, dm.secondary)}</div>
            <div class="day-title">
              ${isNext ? `<span class="tag">Toca ${esc(dayName(Logic.upcoming(state, Date.now(), 1)[0].date).toLowerCase())}</span>` : ''}
              <h2>${side ? esc(side.name) : `Día ${variant}`}</h2>
              <span class="hint num">${variant === 'BW' ? 'solo tu cuerpo' : `${ids.length} ejercicios · ~${Math.round(minutesFor(ids) / 5) * 5} min`}</span>
            </div>
            ${startBtn(variant, isNext)}
          </div>
          ${own ? `<button class="pill own-edit" data-action="routine-edit" data-variant="${esc(variant)}">Editar</button>` : ''}
          <ol class="plan">
            ${ids.map(id => {
              const ex = Logic.findExercise(id);
              const plan = Logic.planFor(ex, state.level);
              const sug = Logic.suggest(state, id);
              // Con peso fijo o peso inicial se muestra ese, que es con el que parte. La flecha es solo del sugerido.
              const kg = ex.bodyweight ? null : Logic.startKg(state, id, sug);
              const change = ex.bodyweight || kg === sug.kg ? sug.change : 'same';
              const right = ex.bodyweight ? `${sug.reps}` : kg == null ? 'nuevo' : `${kg}`;
              return `
              <li><button class="plan-row" data-action="detail" data-ex="${id}">
                ${thumb(ex)}
                <div class="plan-text">
                  <b>${esc(ex.name)}</b>
                  <small class="num">${plan.sets}×${fmtRange(plan.reps)}${ex.oneArm ? ' / brazo' : ''}</small>
                </div>
                <span class="kg num change-${change}">${ex.bodyweight || kg === sug.kg ? sug.change === 'new' ? '' : ARROW[sug.change] : ''} ${right}<small>${kg == null ? '' : unit()}</small></span>
                ${icon('chevron', 'chev')}
              </button></li>`;
            }).join('')}
          </ol>
        </section>`;
    };

    const other = next === 'A' ? 'B' : 'A';
    $view.innerHTML = `${sectionSwitch()}
      ${state.pendingEval ? `<button class="banner" data-action="open-eval"><b>Evalúa tu último entreno</b><span>→</span></button>` : ''}
      ${active ? `<button class="banner" data-action="resume"><b>${esc(active.label)}</b><span class="num">${Logic.progress(active).done}/${Logic.progress(active).total} · Seguir →</span></button>` : ''}
      ${newerCard()}${updatedCard()}${recoveryCard()}${planCard()}${deloadCard()}${baseCard()}
      <div class="routines">
        <div class="col-level">${levelHero(st)}${abCard()}${pullupCard()}${machineCard()}${gearCard()}${strengthCard()}${comingCard(st)}</div>
        <div class="col-days">${dayCard(next, true)}${dayCard(other, false)}${state.routines.map(r => dayCard(r.id, false)).join('')}<button class="btn big wide" data-action="routine-new">+ Crear rutina</button>${dayCard('FREE', false)}${dayCard('BW', false)}</div>
      </div>`;
  }

  /* ---------- entrenamiento en curso ---------- */

  function exerciseStatus(log, isCurrent) {
    if (log.skipped) return 'skipped';
    if (log.sets.every(x => x.done)) return 'complete';
    return isCurrent ? 'current' : '';
  }

  function renderWorkout() {
    const s = state.active;
    const currentId = Logic.currentExerciseId(s);
    if (!focusId || !s.exercises[focusId]) focusId = currentId || s.order[0];

    const index = s.order.indexOf(focusId);
    const ex = Logic.findExercise(focusId);
    const log = s.exercises[ex.id];
    const p = Logic.progress(s);

    const queue = s.order.map((id, i) => {
      const e = Logic.findExercise(id);
      const l = s.exercises[id];
      const done = l.sets.filter(x => x.done).length;
      return `
        <button class="q-item ${exerciseStatus(l, id === currentId)} ${id === focusId ? 'focused' : ''}" data-action="focus" data-ex="${id}" aria-label="${esc(e.name)}">
          ${thumb(e)}
          <span class="q-n num">${l.sets.every(x => x.done) ? icon('check') : i + 1}</span>
          <span class="q-bar"><i style="width:${l.skipped ? 0 : (done / l.sets.length) * 100}%"></i></span>
        </button>`;
    }).join('');

    $view.innerHTML = `
      <div class="queue-wrap">
        <button class="q-list" data-action="open-list" aria-label="Todos los ejercicios">${icon('routines')}<span>Lista</span></button>
        <div class="queue">${queue}</div>
      </div>
      <section class="focus ${exerciseStatus(log, ex.id === currentId)}">
        ${media(ex)}
        ${renderSetsPanel(ex, index, log)}
        ${muscles(ex.primary, ex.secondary)}
      </section>
      <div class="finish">
        <button class="btn danger" data-action="discard">Borrar</button>
        <button class="btn" data-action="open-add">+ Ejercicio</button>
        <button class="btn ${p.done === p.total ? 'primary' : ''} big" data-action="finish">Terminar</button>
      </div>`;
  }

  function renderSetsPanel(ex, index, log) {
    const s = state.active;
    const plan = Logic.planFor(ex, s.level);
    const sug = Logic.suggest(state, ex.id, s.level);
    const prev = Logic.lastLog(state, ex.id);
    const nextId = s.order[index + 1];
    const nextEx = nextId && Logic.findExercise(nextId);

    return `
      <div class="sets-panel">
        <div class="ex-head">
          <span class="n num">${index + 1}/${s.order.length}</span>
          <h2>${esc(ex.name)}</h2>
        </div>
        <div class="chips num">
          <span class="chip">${log.sets.length} × ${fmtRange(plan.reps)}${ex.oneArm ? ' / brazo' : ''}</span>
          <span class="chip">descanso ${plan.rest} s</span>
          ${ex.bodyweight ? '' : pinChip(ex.id)}
          ${Logic.onStack(state, ex.id) ? baseChip(ex.id) : ''}
          ${prev ? `<span class="chip ghost">última ${prev.log.sets.filter(x => x.done).map(x => fmtSet(ex, x)).join(' ')}</span>` : ''}
        </div>
        ${adviceBlock(ex, log, sug)}
        ${setupChips(ex.id)}
        ${loadBlock(ex.id, log.sets.find(x => !x.done)?.kg ?? log.sets[0].kg)}
        ${restSteps(plan.rest)}
        ${tempoBar(ex.id)}
        ${log.warmup ? renderWarmUp(ex, log.warmup) : ''}
        <div class="sets">${log.sets.map((set, i) => renderSet(ex, plan, i, set)).join('')}</div>
        <div class="ex-foot">
          <button class="pill" data-action="add-set" data-ex="${ex.id}">+ Serie</button>
          <button class="pill" data-action="remove-set" data-ex="${ex.id}">− Serie</button>
          <span class="spacer"></span>
          <button class="pill pain" data-action="pain" data-ex="${ex.id}" aria-pressed="${log.pain}">Dolor</button>
          <button class="pill skip" data-action="skip" data-ex="${ex.id}" aria-pressed="${log.skipped}">Saltar</button>
          <button class="pill swap" data-action="swap-open" data-ex="${ex.id}">No puedo hacerlo</button>
        </div>
        ${nextEx ? `<button class="next-ex" data-action="focus" data-ex="${nextEx.id}">${thumb(nextEx)}<span>Sigue: ${esc(nextEx.name)}</span><b>→</b></button>` : ''}
        <details class="cue" data-ex="${ex.id}" ${cueOpen[ex.id] ?? !log.sets.some(x => x.done) ? 'open' : ''}><summary>Cómo armar y hacerlo</summary>${setupBlock(ex.id)}${gripBlock(ex.id)}<p>${esc(ex.cue)}</p>${formBlock(ex.id)}${sug.change === 'new' ? `<p class="why">${esc(sug.reason)}</p>` : ''}</details>
      </div>`;
  }

  // Recomendación para hoy, en palabras: qué hacer, por qué, y un botón para poner ese peso.
  function adviceBlock(ex, log, sug) {
    if (sug.change === 'new') return '';
    const goal = ex.bodyweight ? `${sug.reps} reps` : `${sug.kg} ${unit()}`;
    // Con dolor o en el peso menor "down" puede traer el mismo peso de antes: ahí no se dice "baja".
    const title = { up: `Te recomiendo subir a ${goal}`, down: `Te recomiendo hacerlo con ${goal}`, same: `Te recomiendo seguir con ${goal}` }[sug.change];
    const next = log.sets.findIndex(s => !s.done);
    const canUse = !ex.bodyweight && next >= 0 && Number(log.sets[next].kg) !== sug.kg;
    return `
      <div class="advice ${sug.change}">
        <b class="num change-${sug.change}">${ARROW[sug.change]} ${title}</b>
        <p class="num">${esc(sug.reason)}</p>
        ${canUse ? `<button class="pill" data-action="use-advice" data-ex="${ex.id}" data-i="${next}" data-kg="${sug.kg}">Usar ${goal}</button>` : ''}
      </div>`;
  }

  // Peso fijo: un toque lo deja guardado con el peso de la serie actual; otro toque lo quita.
  function pinChip(exId) {
    const kg = Logic.pinnedKg(state, exId);
    return kg != null
      ? `<button class="chip pin on" data-action="pin" data-ex="${exId}" aria-pressed="true">${icon('pin')}<span class="num">Fijo ${kg} ${unit()}</span></button>`
      : `<button class="chip pin" data-action="pin" data-ex="${exId}" aria-pressed="false">${icon('pin')}<span>Fijar peso</span></button>`;
  }

  // El peso de esta serie, para todos los ejercicios de la máquina. Otro toque lo quita.
  function baseChip(exId) {
    const kg = state.settings.baseKg;
    return `<button class="chip pin ${kg ? 'on' : ''}" data-action="base-all" data-ex="${exId}" aria-pressed="${!!kg}">${icon('lift')}<span class="num">${kg ? `Todos parten en ${kg} ${unit()}` : 'Usar este peso en todos'}</span></button>`;
  }

  // Tarjeta de Rutinas: con qué peso parte toda la rutina.
  function baseCard() {
    const kg = state.settings.baseKg;
    return `
      <section class="card base-card">
        <div><h3>Peso inicial</h3><p class="hint">${kg ? 'Todos los ejercicios de la máquina parten con este peso. Mancuernas y barra no.' : 'Pon un peso y todos los ejercicios de la máquina parten con él.'}</p></div>
        <div class="stepper">
          <button data-action="base-" aria-label="Menos peso inicial">−</button>
          <label><input class="num" type="number" inputmode="decimal" min="0" step="0.5" data-base value="${kg ?? ''}" placeholder="—" aria-label="Peso inicial"><span class="unit">${unit()}</span></label>
          <button data-action="base+" aria-label="Más peso inicial">+</button>
        </div>
        ${kg ? '<button class="pill" data-action="base-off">Quitar</button>' : ''}
      </section>`;
  }
  const FIRST_BASE_KG = 25;   // lo que pone el primer toque en − o +
  function changeBase(kg) { Logic.setBaseKg(state, kg); commit(); render(); }

  // Orden de cada serie: hacerla → tocar ✓ → descansar (el contador parte solo al tocar ✓).
  function restSteps(rest) {
    const resting = !!(state.active && state.active.restEndAt);
    return `
      <ol class="steps">
        <li class="${resting ? '' : 'on'}">${icon('lift')}<span>Haz la serie</span></li>
        <li class="${resting ? '' : 'on'}">${icon('tap')}<span>Toca ✓</span></li>
        <li class="${resting ? 'on' : ''}">${icon('timer')}<span class="num">Descansa ${rest} s</span></li>
      </ol>`;
  }

  // Serie de calentamiento: 10 reps con la mitad del peso. No cuenta para el progreso.
  function renderWarmUp(ex, w) {
    return `
    <div class="warmup ${w.done ? 'done' : ''}">
      <div class="wu-label">${icon('flame')}<span><b>Calentamiento</b><small class="num">${w.reps} reps · ½ peso</small></span></div>
      <div class="stepper small">
        <button data-action="wu-kg-" data-ex="${ex.id}" aria-label="Menos peso">−</button>
        <label><input class="num" type="number" inputmode="decimal" min="0" step="0.5" data-wu="${ex.id}" value="${w.kg ?? ''}" placeholder="?"><span class="unit">${unit()}</span></label>
        <button data-action="wu-kg+" data-ex="${ex.id}" aria-label="Más peso">+</button>
      </div>
      <button class="check" data-action="wu-done" data-ex="${ex.id}" ${w.done ? 'data-hold' : ''} aria-label="Calentamiento hecho${w.done ? '. Mantén apretado para desmarcar' : ''}">${w.done ? icon('check') : icon('flame')}</button>
    </div>`;
  }

  function renderSet(ex, plan, i, set) {
    const low = set.done && set.reps < plan.reps[0];
    return `
    <div class="set ${set.done ? 'done' : ''} ${low ? 'low' : ''} ${ex.bodyweight ? 'bw' : ''}">
      ${ex.bodyweight ? '' : `<div class="stepper">
        <button data-action="kg-" data-ex="${ex.id}" data-i="${i}" aria-label="Menos peso">−</button>
        <label><input class="num" type="number" inputmode="decimal" min="0" step="0.5" data-field="kg" data-ex="${ex.id}" data-i="${i}" value="${set.kg ?? ''}" placeholder="?"><span class="unit">${unit()}</span></label>
        <button data-action="kg+" data-ex="${ex.id}" data-i="${i}" aria-label="Más peso">+</button>
      </div>`}
      <div class="stepper">
        <button data-action="reps-" data-ex="${ex.id}" data-i="${i}" aria-label="Una rep menos">−</button>
        <label><input class="num" type="number" inputmode="numeric" min="0" step="1" data-field="reps" data-ex="${ex.id}" data-i="${i}" value="${set.reps}"><span class="unit">reps</span></label>
        <button data-action="reps+" data-ex="${ex.id}" data-i="${i}" aria-label="Una rep más">+</button>
      </div>
      <button class="check" data-action="done" data-ex="${ex.id}" data-i="${i}" ${set.done ? 'data-hold' : ''} aria-label="Serie ${i + 1} hecha${set.done ? '. Mantén apretado para desmarcar' : ''}">${set.done ? icon('check') : `<span class="num">${i + 1}</span>`}</button>
    </div>`;
  }

  /* ---------- hojas: ficha de ejercicio y lista de la sesión ---------- */

  let drawnSheet = null;
  function renderSheet() {
    document.body.classList.toggle('sheet-open', !!sheet);
    $sheet.classList.toggle('open', !!sheet);
    if (!sheet) { $sheet.innerHTML = ''; return; }
    // La misma hoja redibujada (ej. al marcar un ejercicio) se queda donde estaba.
    const redraw = drawnSheet === sheet;
    const scroll = redraw ? $sheet.querySelector('.sheet-body')?.scrollTop : 0;
    drawnSheet = sheet;
    $sheet.innerHTML = `<div class="sheet-backdrop" data-action="close-sheet"></div>
      <div class="sheet-body ${redraw ? 'still' : ''}" role="dialog" aria-modal="true">${sheet.type === 'pilates' ? pilatesDetailHTML(sheet.id) : sheet.type === 'detail' ? detailHTML(sheet.id) : sheet.type === 'machine' ? machineHTML() : sheet.type === 'gear' ? gearHTML() : sheet.type === 'add' ? addHTML() : sheet.type === 'builder' ? builderHTML() : sheet.type === 'skip' ? skipHTML() : sheet.type === 'level' ? levelHTML() : sheet.type === 'summary' ? summaryHTML() : sheet.type === 'version' ? versionHTML() : sheet.type === 'swap' ? swapHTML(sheet.id) : sheet.type === 'pullup' ? pullupHTML() : listHTML()}</div>`;
    if (scroll) $sheet.querySelector('.sheet-body').scrollTop = scroll;
  }

  // Cómo armar la máquina: estación + accesorio (+ pasos si full).
  const STATION_ICON = { press: 'seat', pecdeck: 'seat', high: 'pulleyHigh', low: 'pulleyLow', tower: 'tower', pullbar: 'tower', floor: 'floor', barbell: 'lift', dumbbell: 'lift', kettlebell: 'lift', wheel: 'floor' };
  function setupChips(id) {
    const st = Logic.setupFor(state, id);
    if (!st) return '';
    return `<div class="setup-chips">
      <span class="setup-chip">${icon(STATION_ICON[st.station])}${esc(st.stationName)}</span>
      ${st.attach !== 'none' ? `<span class="setup-chip">${icon('plug')}${esc(st.attachName)}${st.altName ? `<small>o ${esc(st.altName)}</small>` : ''}</span>` : ''}
      ${st.confirm ? '<span class="setup-chip warn">por confirmar</span>' : ''}
    </div>`;
  }

  /* ---------- agarre: cómo van las manos y dónde empieza y termina el movimiento ----------
     Dibujo visto desde tus ojos: líneas punteadas grises = ancho de tus hombros. */
  const HAND_X = { wide: [36, 164], shoulder: [62, 138], narrow: [86, 114], one: [138] };
  function handSVG(palms, cx) {
    if (palms === 'down') return `<rect class="hand" x="${cx - 14}" y="30" width="28" height="30" rx="8"/>
      ${[-10.5, -3.5, 3.5, 10.5].map(d => `<circle class="knuckle" cx="${cx + d}" cy="33" r="3.4"/>`).join('')}`;
    if (palms === 'up') return `<rect class="hand" x="${cx - 14}" y="30" width="28" height="30" rx="8"/>
      ${[40, 46, 52].map(y => `<path class="finger" d="M${cx - 12} ${y}h24"/>`).join('')}
      <rect class="thumb-f" x="${cx - 4}" y="24" width="8" height="18" rx="4"/>`;
    if (palms === 'facing') return `<rect class="hand" x="${cx - 9}" y="26" width="18" height="38" rx="8"/>
      <rect class="thumb-f" x="${cx - 4}" y="14" width="8" height="16" rx="4"/>`;
    return `<rect class="hand" x="${cx - 13}" y="44" width="26" height="22" rx="6"/>
      ${[-9, -3, 3, 9].map(d => `<path class="finger" d="M${cx + d} 44v-16"/>`).join('')}
      <path class="finger" d="M${cx + (cx < 100 ? 13 : -13)} 52l${cx < 100 ? 9 : -9} -8"/>`;
  }
  function gripSVG(g) {
    const xs = HAND_X[g.width];
    const holder = g.palms === 'flat' ? '<path class="bar" d="M10 68h180"/>'
      : g.palms === 'facing' ? xs.map(x => `<path class="bar" d="M${x} 18v52"/>`).join('')
      : `<path class="bar" d="M${g.width === 'one' ? 118 : 10} 45h${g.width === 'one' ? 40 : 180}"/>`;
    return `<svg class="grip-svg" viewBox="0 0 200 80" aria-hidden="true">
      <path class="shoulder" d="M62 4v74M138 4v74"/>
      ${holder}${xs.map(x => handSVG(g.palms, x)).join('')}
    </svg>`;
  }
  function gripBlock(id) {
    const g = Logic.gripFor(id);
    if (!g) return '';
    const part = g.line === 'shoulders' ? 'los hombros' : g.line === 'knees' ? 'las rodillas' : g.width === 'one' ? 'la mano' : 'las manos';
    return `<section class="grip">
      <h3>Manos y recorrido</h3>
      <figure class="grip-fig">${gripSVG(g)}<figcaption><b>${esc(g.palmsText)}</b>, ${esc(g.widthText)}.<small>Visto desde tus ojos. Líneas grises: ancho de tus hombros.</small></figcaption></figure>
      <ul class="range">
        <li class="r-start"><i></i><span><b>Inicio:</b> ${esc(g.start)}</span></li>
        <li class="r-end"><i></i><span><b>Final:</b> ${esc(g.end)}</span></li>
      </ul>
      <p class="range-note">En la animación, la línea punteada blanca marca dónde van ${part} al inicio y la verde, dónde llegan al final.</p>
    </section>`;
  }

  /* ---------- técnica: vas bien si…, errores comunes, ritmo y grabarte ---------- */
  function formBlock(id) {
    const f = Logic.formFor(id);
    if (!f) return '';
    return `<section class="form">
      <h3>Técnica</h3>
      <div class="feel">${icon('check')}<span><b>Vas bien si</b> lo sientes aquí: ${esc(f.feel)}</span></div>
      <ul class="errors">${f.errors.map(([bad, fix]) => `
        <li><span class="bad">✗ ${esc(bad)}</span><span class="fix">✓ ${esc(fix)}</span></li>`).join('')}</ul>
      <div class="tempo-line num">${icon('timer')}<span>Ritmo: <b>sube en ${f.tempo.up} s</b>, <b>baja en ${f.tempo.down} s</b>. Bajar lento es la mitad del trabajo.</span></div>
      <div class="record">${icon('camera')}<span><b>Revísate:</b> pon el celular de lado, a la altura de la cintura, y graba una serie. Compara tu posición final con la foto Final y la animación.</span></div>
    </section>`;
  }

  // Guía de ritmo durante la serie: "SUBE" / "BAJA" con barra y cuenta de repeticiones.
  let tempoRun = null;   // { exId, start, up, down }
  let tempoTimer = null;
  function tempoBar(id) {
    const f = Logic.formFor(id);
    if (!f) return '';
    const on = tempoRun && tempoRun.exId === id;
    return `<div class="tempo ${on ? 'on' : ''}" data-tempo="${id}">
      <button class="pill tempo-btn" data-action="tempo" data-ex="${id}">${icon('timer')}${on ? 'Parar ritmo' : `Ritmo ${f.tempo.up}–${f.tempo.down}`}</button>
      ${on ? `<div class="tempo-live"><b class="tempo-phase">SUBE</b><span class="tempo-track"><i></i></span><span class="tempo-count num">rep 1</span></div>` : ''}
    </div>`;
  }
  function stopTempo() {
    clearInterval(tempoTimer);
    tempoTimer = null;
    tempoRun = null;
  }
  function tickTempo() {
    if (!tempoRun) return;
    const box = document.querySelector(`[data-tempo="${tempoRun.exId}"] .tempo-live`);
    if (!box) return;
    const { up, down } = tempoRun;
    const t = (Date.now() - tempoRun.start) / 1000;
    const cycle = up + down;
    const rep = Math.floor(t / cycle) + 1;
    const inCycle = t % cycle;
    const goingUp = inCycle < up;
    const pct = goingUp ? inCycle / up : 1 - (inCycle - up) / down;
    if (tempoRun.phaseUp !== goingUp) {
      tempoRun.phaseUp = goingUp;
      if (navigator.vibrate) navigator.vibrate(goingUp ? 40 : 15);
    }
    box.querySelector('.tempo-phase').textContent = goingUp ? 'SUBE' : 'BAJA';
    box.classList.toggle('down', !goingUp);
    box.querySelector('.tempo-track i').style.width = `${Math.round(pct * 100)}%`;
    box.querySelector('.tempo-count').textContent = `rep ${rep}`;
  }

  // key: 'focus' o 'detail', igual que media(): cada lugar tiene su propio visor.
  function setupBlock(id, key = 'focus') {
    const st = Logic.setupFor(state, id);
    if (!st) return '';
    return `<section class="setup">
      <h3>Cómo armar</h3>
      ${setupChips(id)}
      ${assemblyPlayer(id, key) || `<ol class="setup-steps">${st.body.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`}
      ${st.confirm ? `<button class="setup-check" data-action="open-machine">${icon('pain')}<span><b>Por confirmar:</b> ${esc(st.check)}</span></button>` : ''}
    </section>`;
  }

  /* ---------- "Cómo armar": tu máquina en 3D, paso a paso ----------
     Logic.assemblyFor da los pasos; Exercise3D mueve la pieza de cada paso. Al lado va la foto real de esa pieza. */
  const ASM_MS = 9600;            // con ▶: 3 vueltas del movimiento de cada paso. Por defecto avanza la persona.
  const asmState = {};            // exId → { i: paso actual, playing }
  let asmTimer = null;

  const asmPhoto = step => step.photo
    ? `<button class="asm-photo" data-action="asm-photo" aria-label="Agrandar la foto real de la pieza"><img src="img/bh/${step.photo}.jpg" alt="Foto real de la pieza"></button>` : '';
  const asmText = (a, i) => `<b class="num">${i + 1}/${a.steps.length}</b><span><small class="asm-phase">${esc(a.steps[i].phase)}</small>${esc(a.steps[i].t)}</span>${asmPhoto(a.steps[i])}${a.steps[i].draw ? Draw.svg(a.steps[i].draw) : ''}`;

  function assemblyPlayer(id, key) {
    const a = Logic.assemblyFor(state, id, kgFor(id));
    if (!a) return '';
    const st = asmState[id] = asmState[id] || { i: 0, playing: false };
    st.i = Math.min(st.i, a.steps.length - 1);
    ensureAsmTimer();
    return `
    <figure class="asm" data-asm="${id}" data-viewer="asm-${key}">
      <div class="asm-3d"></div>
      <figcaption class="asm-text">${asmText(a, st.i)}</figcaption>
      <div class="asm-ctrl">
        <button data-action="asm-prev" data-ex="${id}" aria-label="Paso anterior">${icon('chevron')}</button>
        <span class="asm-dots">${a.steps.map((_, j) => `<i class="${j === st.i ? 'on' : ''}"></i>`).join('')}</span>
        <button data-action="asm-play" data-ex="${id}" aria-label="${st.playing ? 'Pausar' : 'Reproducir'}">${icon(st.playing ? 'pause' : 'play')}</button>
        <button data-action="asm-next" data-ex="${id}" aria-label="Paso siguiente">${icon('chevron')}</button>
      </div>
      <details class="asm-all"><summary>Ver los ${a.steps.length} pasos escritos</summary>
        <ol class="setup-steps">${a.steps.map(s => `<li>${esc(s.t)}</li>`).join('')}</ol></details>
    </figure>`;
  }

  // Cambia de paso sin redibujar la pantalla (solo los reproductores de ese ejercicio).
  function asmGo(id, i) {
    const a = Logic.assemblyFor(state, id, kgFor(id));
    if (!a) return;
    const st = asmState[id];
    st.i = (i + a.steps.length) % a.steps.length;
    st.since = Date.now();
    document.querySelectorAll(`.asm[data-asm="${id}"]`).forEach(el => {
      Exercise3D.setStep(el.dataset.viewer, st.i);
      el.querySelector('.asm-text').innerHTML = asmText(a, st.i);
      el.querySelectorAll('.asm-dots i').forEach((d, j) => d.classList.toggle('on', j === st.i));
      const play = el.querySelector('[data-action="asm-play"]');
      play.innerHTML = icon(st.playing ? 'pause' : 'play');
      play.setAttribute('aria-label', st.playing ? 'Pausar' : 'Reproducir');
    });
  }

  // Un solo intervalo para todos los reproductores; avanza solo los que se ven (no dentro de un "Cómo" cerrado).
  function ensureAsmTimer() {
    if (asmTimer) return;
    asmTimer = setInterval(() => {
      const players = [...document.querySelectorAll('.asm[data-asm]')];
      if (!players.length) { clearInterval(asmTimer); asmTimer = null; return; }
      const visible = new Set(players.filter(el => el.checkVisibility ? el.checkVisibility() : el.offsetParent).map(el => el.dataset.asm));
      visible.forEach(id => {
        const st = asmState[id];
        st.since = st.since || Date.now();
        if (st.playing && Date.now() - st.since >= ASM_MS) asmGo(id, st.i + 1);
      });
    }, 400);
  }

  /* ---------- pestaña Cuerpo: toca un músculo y ves qué lo trabaja ---------- */
  let bodyMuscle = null;

  function renderBody() {
    const m = bodyMuscle;
    const all = Object.keys(Body.MUSCLES);
    const chips = all.map(id => `<button class="chip m-chip ${id === m ? 'on' : ''}" data-action="muscle" data-muscle="${id}">${esc(Body.MUSCLES[id].label)}</button>`).join('');
    if (!m) {
      $view.innerHTML = `
        <section class="body-explorer">
          <div class="be-map">${Body.svg([], [], { tap: true })}</div>
          <div class="be-info">
            <h2>Toca un músculo</h2>
            <p class="hint">Verde = el que elegiste. Naranja = los que trabajan junto con él.</p>
            <div class="m-chips">${chips}</div>
            <p class="hint">Piernas: no están en esta rutina.</p>
            ${pullupCard()}
          </div>
        </section>`;
      return;
    }
    const info = Logic.muscleMap(state, m);
    const row = (id, strong) => {
      const ex = Logic.findExercise(id);
      const days = info.days[id];
      return `<button class="be-ex" data-action="detail" data-ex="${id}">${thumb(ex)}
        <span><b>${esc(ex.name)}</b><small>${strong ? 'Trabaja fuerte' : 'Ayuda'}</small></span>
        ${days ? `<span class="tag num">Día ${days.join(' y ')}</span>` : ''}</button>`;
    };
    $view.innerHTML = `
      <section class="body-explorer">
        <div class="be-map">${Body.svg([m], info.partners, { tap: true })}</div>
        <div class="be-info">
          <h2>${esc(Body.MUSCLES[m].label)}</h2>
          <p class="be-does">${esc(Body.MUSCLES[m].does)}</p>
          ${info.partners.length ? `<span class="eyebrow">Trabajan junto con él</span>
          <div class="m-chips">${info.partners.map(id => `<button class="chip m-chip partner" data-action="muscle" data-muscle="${id}">${esc(Body.MUSCLES[id].label)}</button>`).join('')}</div>` : ''}
          <span class="eyebrow">Ejercicios (${info.main.length + info.help.length})</span>
          <div class="be-list">${info.main.map(id => row(id, true)).join('')}${info.help.map(id => row(id, false)).join('')}</div>
          <span class="eyebrow">Otros músculos</span>
          <div class="m-chips">${chips}</div>
          ${pullupCard()}
        </div>
      </section>`;
  }

  /* ---------- pestaña Ejercicios: el catálogo completo ----------
     Buscar y filtrar solo muestra u oculta tarjetas: el teclado del celular no se cierra al escribir. */
  const WHERE = { all: 'Todos', machine: 'Máquina', free: 'Pesos libres', none: 'Sin máquina' };
  const catalogView = { query: '', where: 'all' };
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // "Jalón" → "jalon"

  function renderCatalog() {
    const dayTag = v => `Día ${v.length === 1 ? v : Logic.SIDE_DAYS[v].name}`;
    const card = (it, group) => {
      const ex = Logic.findExercise(it.id);
      const station = Logic.setupFor(state, it.id).stationName;
      const words = plain([ex.name, group.label, station, muscleNames([...ex.primary, ...ex.secondary])].join(' '));
      return `<button class="be-ex cat-ex ${it.available ? '' : 'off'}" data-action="detail" data-ex="${it.id}" data-where="${it.where}" data-words="${esc(words)}">${thumb(ex)}
        <span><b>${esc(ex.name)}</b><small>${esc(station)} · ${esc(muscleNames(ex.primary))}</small>
        ${it.available ? it.days.length ? `<small class="cat-days num">${it.days.map(dayTag).join(' · ')}</small>` : '' : '<small class="warn-text">No tienes el equipo</small>'}</span></button>`;
    };
    $view.innerHTML = `
      <section class="catalog">
        <div class="cat-tools">
          <input type="search" id="cat-query" placeholder="Buscar: bíceps, remo, polea…" aria-label="Buscar ejercicio" autocomplete="off" value="${esc(catalogView.query)}">
          <div class="m-chips">${Object.entries(WHERE).map(([k, name]) => `<button class="chip m-chip" data-action="cat-where" data-where="${k}">${name}</button>`).join('')}</div>
          <p class="hint num" id="cat-count" aria-live="polite"></p>
        </div>
        ${Logic.catalog(state).map(g => `
        <section class="cat-group"><h2>${esc(g.label)}</h2><div class="be-list">${g.items.map(it => card(it, g)).join('')}</div></section>`).join('')}
      </section>`;
    filterCatalog();
  }

  function filterCatalog() {
    const words = plain(catalogView.query).split(/\s+/).filter(Boolean);
    let shown = 0;
    document.querySelectorAll('.cat-group').forEach(group => {
      let inGroup = 0;
      group.querySelectorAll('.cat-ex').forEach(el => {
        const ok = (catalogView.where === 'all' || el.dataset.where === catalogView.where) && words.every(w => el.dataset.words.includes(w));
        el.hidden = !ok;
        if (ok) inGroup++;
      });
      group.hidden = !inGroup;
      shown += inGroup;
    });
    document.querySelectorAll('[data-action="cat-where"]').forEach(b => { const on = b.dataset.where === catalogView.where; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    document.getElementById('cat-count').textContent = shown ? plural(shown, 'ejercicio') : 'Ninguno coincide. Borra la búsqueda o toca Todos.';
  }

  /* ---------- mi máquina: el 3D, cada pieza con su foto y qué se hace en cada una ---------- */

  let machinePart = null;   // key de MACHINE_CONTROLS o MACHINE_PARTS; null = la máquina entera
  const machinePieces = () => [...Logic.MACHINE_CONTROLS, ...Logic.MACHINE_PARTS.filter(p => p.view)];
  const machineView = () => (machinePieces().find(p => p.key === machinePart) || { view: 'all' }).view;

  function pieceInfo() {
    const p = machinePieces().find(x => x.key === machinePart);
    if (!p) return '<p>Toca una pieza para verla de cerca. Arrastra el dibujo para girarlo.</p>';
    return `${p.draw ? Draw.svg(p.draw) : `<img src="img/bh/${p.photo}.jpg" alt="Foto real: ${esc(p.name)}">`}<div><b>${esc(p.name)}</b><p>${esc(p.what)}</p></div>`;
  }

  function selectPiece(key) {
    machinePart = key || null;
    Exercise3D.setPart('machine', machineView());
    document.querySelector('.piece-info').innerHTML = pieceInfo();
    document.querySelectorAll('.piece').forEach(b => b.setAttribute('aria-pressed', b.dataset.piece === (machinePart || '')));
  }

  function machineHTML() {
    const pending = Logic.toConfirm();
    const exThumbs = ids => `<div class="part-ex">${ids.map(id => {
      const ex = Logic.findExercise(id);
      return `<button class="mini-ex" data-action="detail" data-ex="${id}">${thumb(ex)}<span>${esc(ex.name)}</span></button>`;
    }).join('')}</div>`;
    return `
      <div class="sheet-head"><h2>Mi máquina</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      <div class="machine-3d" role="img" aria-label="Tu máquina en 3D"></div>
      <div class="piece-info" aria-live="polite">${pieceInfo()}</div>
      <div class="m-chips">${[{ key: '', name: 'Toda la máquina' }, ...machinePieces()].map(p => `<button class="chip m-chip piece" data-action="piece" data-piece="${p.key}" aria-pressed="${p.key === (machinePart || '')}">${esc(p.name)}</button>`).join('')}</div>
      <p class="hint">${esc(Logic.REFERENCE_MACHINE)}, torre de ${Logic.STACK_KG} kg. Dibujada con las medidas del manual y tus fotos.</p>
      <h3>Qué ejercicios se hacen en cada parte</h3>
      <ol class="parts">
        ${Logic.MACHINE_PARTS.map((p, i) => {
          const off = state.settings.equip[p.key] === false;
          return `
          <li class="part-row ${p.known ? 'known' : 'unknown'} ${off ? 'off' : ''}">
            <span class="part-n num">${i + 1}</span>
            <div class="part-body">
              <div class="part-top"><b>${esc(p.name)}</b>${p.known && off ? '<span class="tagx">apagado</span>' : p.known ? '' : '<span class="tagx warn">no se vio en tus fotos</span>'}</div>
              <p>${esc(p.what)}</p>
              ${exThumbs(Logic.exercisesUsing(p))}
            </div>
          </li>`;
        }).join('')}
      </ol>
      <section class="box-in">
        <h3>${icon('pain')} Por revisar (${pending.length})</h3>
        <ul class="checks">${pending.map(c => {
          const ex = Logic.findExercise(c.id);
          return `<li><button class="mini-ex" data-action="detail" data-ex="${c.id}">${thumb(ex)}</button><span><b>${esc(ex.name)}</b>${esc(c.check)}</span></li>`;
        }).join('')}</ul>
        <p class="hint">Si algo no lo tiene tu máquina: apágalo en Ajustes → Mi máquina tiene. La app cambia esos ejercicios por otros del mismo grupo.</p>
      </section>`;
  }

  // Cambiar el ejercicio en pleno entreno: reemplazos del mismo grupo que tu máquina permite.
  function swapHTML(id) {
    const ex = Logic.findExercise(id);
    if (!state.active || !state.active.exercises[id]) return '';
    const alts = Logic.alternatives(state, id);
    const st = Logic.setupFor(state, id);
    const parts = [];
    if (ex.equip !== 'none') parts.push(ex.equip);
    if (st && ['rope', 'handle'].includes(st.attach)) parts.push(st.attach);
    const done = state.active.exercises[id].sets.filter(x => x.done).length;
    return `
      <div class="sheet-head"><h2>Cambiar ejercicio</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      <p class="hint">${esc(ex.name)} no se puede: elige otro que trabaje lo mismo (${esc(Logic.SLOTS[ex.slot])}).${done ? ` Se borran las ${done} series que ya marcaste.` : ''}</p>
      ${alts.length ? `<ul class="swap-list">${alts.map(aid => exerciseRow(aid, `data-action="swap-do" data-from="${id}"`)).join('')}</ul>` : `<p class="empty-swap">No hay otro ejercicio de este grupo para tu máquina. Toca <b>Saltar</b> y sigue con el siguiente.</p>`}
      ${parts.length ? `<section class="box-in">
        <h3>${icon('tower')} ¿Te falta esta pieza?</h3>
        <p class="hint">Apágala y la app no volverá a ponerte ejercicios que la usan.</p>
        <div class="btn-row">${parts.map(k => state.settings.equip[k] === false
          ? `<span class="tagx">${esc(Logic.EQUIPMENT[k])}: apagado</span>`
          : `<button class="btn ghost" data-action="equip-off" data-key="${k}">No tengo: ${esc(Logic.EQUIPMENT[k])}</button>`).join('')}</div>
      </section>` : ''}`;
  }

  function detailHTML(id) {
    const ex = Logic.findExercise(id);
    const level = state.active ? state.active.level : state.level;
    const plan = Logic.planFor(ex, level);
    const sug = Logic.suggest(state, id, level);
    return `
      <div class="sheet-head"><h2>${esc(ex.name)}</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      ${media(ex, 'detail')}
      <div class="chips num">
        <span class="chip">${plan.sets} × ${fmtRange(plan.reps)}${ex.oneArm ? ' / brazo' : ''}</span>
        <span class="chip">${icon('timer')} ${plan.rest} s</span>
        <span class="chip change-${sug.change}">${ex.bodyweight ? `${sug.reps} reps` : sug.kg == null ? 'nuevo' : `${ARROW[sug.change]} ${sug.kg} ${unit()}`}</span>
      </div>
      ${loadBlock(id, kgFor(id))}
      ${gripBlock(id)}
      ${setupBlock(id, 'detail')}
      <p class="sheet-cue">${esc(ex.cue)}</p>
      ${formBlock(id)}
      <p class="hint">${esc(sug.reason)}</p>
      ${muscles(ex.primary, ex.secondary)}`;
  }

  function listHTML() {
    const s = state.active;
    if (!s) return '';
    return `
      <div class="sheet-head"><h2>${esc(s.label)}</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      <ol class="session-list">
        ${s.order.map((id, i) => {
          const ex = Logic.findExercise(id);
          const log = s.exercises[id];
          const plan = Logic.planFor(ex, s.level);
          const done = log.sets.filter(x => x.done).length;
          const kg = log.sets[0].kg;
          const st = log.skipped ? 'skipped' : done === log.sets.length ? 'complete' : '';
          return `
          <li><button class="sl-row ${st} ${id === focusId ? 'focused' : ''}" data-action="list-go" data-ex="${id}">
            <span class="sl-n num">${st === 'complete' ? icon('check') : i + 1}</span>
            ${thumb(ex)}
            <span class="sl-text"><b>${esc(ex.name)}</b><small class="num">${log.sets.length}×${fmtRange(plan.reps)}${ex.oneArm ? ' / brazo' : ''}${ex.bodyweight || kg == null ? '' : ` · ${kg} ${unit()}`} · descanso ${plan.rest} s</small></span>
            <span class="sl-count num">${log.skipped ? '—' : `${done}/${log.sets.length}`}</span>
          </button></li>`;
        }).join('')}
      </ol>`;
  }

  // Abrir una hoja agrega una entrada al historial: el botón atrás del celular la cierra.
  function openSheet(next) {
    if (!sheet) history.pushState({ sheet: true }, '');
    sheet = next;
    render();
  }
  function closeSheet() {
    stopPuWatch();
    if (!sheet) return;
    if (history.state && history.state.sheet) history.back();   // popstate termina de cerrarla
    else { sheet = null; render(); }
  }
  window.addEventListener('popstate', () => {
    if (asking) return finishAsk();
    if (sheet) { sheet = null; render(); }
  });

  /* ---------- preguntas de confirmación ----------
     const ok = await ask({ title, text, ok, cancel, danger }) → true o false.
     Va encima de la hoja abierta. Tocar afuera, Escape o el botón atrás = cancelar. */
  let asking = null;             // { resolve, yes, leaving }
  function ask({ title, text = '', ok, cancel = 'Cancelar', danger = false }) {
    if (asking) return Promise.resolve(false);
    return new Promise(resolve => {
      asking = { resolve, yes: false, leaving: false };
      $ask.innerHTML = `
        <div class="ask-body ${danger ? 'danger' : ''}">
          <span class="ask-ico">${icon(danger ? 'pain' : 'tap')}</span>
          <h2 id="ask-title">${esc(title)}</h2>
          ${text ? `<p class="num">${esc(text)}</p>` : ''}
          <div class="ask-btns">
            <button class="btn" data-action="ask-no" autofocus>${esc(cancel)}</button>
            <button class="btn ${danger ? 'danger-fill' : 'primary'}" data-action="ask-yes">${esc(ok)}</button>
          </div>
        </div>`;
      history.pushState({ ask: true }, '');
      $ask.showModal();
    });
  }
  // Responder vuelve una entrada en el historial; popstate cierra y entrega la respuesta.
  function answerAsk(yes) {
    if (!asking || asking.leaving) return;
    Object.assign(asking, { yes, leaving: true });
    history.back();
  }
  function finishAsk() {
    const { resolve, yes } = asking;
    asking = null;
    $ask.close();
    resolve(yes);
  }
  $ask.addEventListener('cancel', e => { e.preventDefault(); answerAsk(false); });
  $ask.addEventListener('close', () => answerAsk(false));   // si el navegador lo cerró por su cuenta
  $ask.addEventListener('click', e => { if (e.target === $ask) answerAsk(false); });

  /* ---------- evaluación al terminar ---------- */

  function renderEvaluation() {
    const s = state.history.find(x => x.id === state.pendingEval);
    if (!s) { state.pendingEval = null; commit(); return renderRoutines(); }
    const ids = Logic.doneExercises(s);
    if (!evalDraft || evalDraft.id !== s.id) evalDraft = { id: s.id, rir: {}, effort: null };
    const answered = ids.filter(id => evalDraft.rir[id] != null).length;

    $view.innerHTML = `
      <section class="eval">
        <div class="eval-head">
          <span class="eyebrow">${esc(s.label)}</span>
          <h2>Reps que te quedaban en la última serie</h2>
          <p class="hint">¿Cuántas más te salían?</p>
        </div>
        <ol class="eval-list">
          ${ids.map(id => {
            const ex = Logic.findExercise(id);
            const log = s.exercises[id];
            return `
            <li class="eval-row ${evalDraft.rir[id] != null ? 'answered' : ''}">
              <div class="eval-ex">${thumb(ex)}<div><b>${esc(ex.name)}</b><small class="num">${log.sets.filter(x => x.done).map(x => fmtSet(ex, x)).join(' · ')}</small></div></div>
              <div class="seg rir">
                ${Logic.RIR_OPTIONS.map((o, k) => `<button class="lv${k}" data-action="rir" data-ex="${id}" data-v="${o.value}" aria-pressed="${evalDraft.rir[id] === o.value}"><b class="num">${o.label}</b><small>${esc(o.hint)}</small></button>`).join('')}
              </div>
            </li>`;
          }).join('')}
        </ol>
        <div class="eval-effort">
          <span class="eyebrow">Entreno completo</span>
          <div class="seg">${Logic.EFFORT_OPTIONS.map((o, i) => `<button class="ef${i}" data-action="effort" data-v="${i}" aria-pressed="${evalDraft.effort === i}"><b>${esc(o)}</b></button>`).join('')}</div>
        </div>
        <div class="finish">
          <button class="btn ghost" data-action="skip-eval">Saltar</button>
          <button class="btn primary big" data-action="save-eval" ${answered < ids.length ? 'disabled' : ''}>Guardar <span class="num">${answered}/${ids.length}</span></button>
        </div>
      </section>`;
  }

  function renderResult() {
    const { session: s, before, after } = result;
    const ids = Logic.doneExercises(s);
    const masteredBefore = new Set(before.exercises.filter(e => e.done).map(e => e.id));
    const newMastered = after.exercises.filter(e => e.done && !masteredBefore.has(e.id)).map(e => e.id);

    $view.innerHTML = `
      <section class="eval">
        <div class="result-top">
          ${ring(levelPct(after), `N${after.level}`, 120)}
          <div>
            <span class="eyebrow">${esc(s.label)}</span>
            <h2>Guardado ${icon('check', 'ok')}</h2>
            <span class="hint num">${Math.round(Logic.sessionVolume(s))} ${unit()} levantados · ${fmtMinutes(Logic.sessionSeconds(s))}</span>
          </div>
        </div>
        ${after.isMax ? '' : `<div class="stats">
          ${stat('sessions', after.sessions, after.needSessions, 'entrenos')}
          ${stat('star', after.mastered, after.needMastered, 'dominados')}
        </div>`}
        ${after.ready ? `<button class="btn primary big wide" data-action="level-up">Subir de nivel → ${after.level + 1}</button>` : ''}
        <span class="eyebrow">La próxima vez</span>
        <ol class="next-list">
          ${ids.map(id => {
            const ex = Logic.findExercise(id);
            const sug = Logic.suggest(state, id);
            return `
            <li>
              ${thumb(ex)}
              <span><b>${esc(ex.name)}</b>${newMastered.includes(id) ? ` <span class="tag">${icon('star')} Dominado</span>` : ''}</span>
              <span class="kg num change-${sug.change}" title="${esc(sug.reason)}">${ARROW[sug.change]} ${ex.bodyweight ? `${sug.reps}` : sug.kg}<small>${ex.bodyweight ? ' reps' : unit()}</small></span>
            </li>`;
          }).join('')}
        </ol>
        <div class="finish"><button class="btn big" data-action="result-done">Listo</button></div>
      </section>`;
  }

  /* ---------- progreso (historial) ---------- */

  const canShare = () => !!(window.AndroidBridge || navigator.share);

  function summaryCard() {
    return `
      <button class="machine-card summary-card" data-action="open-summary">
        ${icon('history')}<span><b>Resumen</b><small>Cuánto subiste en cada ejercicio. Para copiar o compartir.</small></span><span></span>${icon('chevron', 'chev')}
      </button>`;
  }
  // Primera vez → última vez de cada ejercicio. Copiar y Compartir mandan Logic.summaryText.
  const CHANGE_NAME = { up: 'Subió', down: 'Bajó', same: 'Igual' };
  function summaryHTML() {
    const rows = Logic.exerciseProgress(state).map(p => `
      <li>
        ${thumb(Logic.findExercise(p.id))}
        <div class="sum-main">
          <b>${esc(p.name)}</b>
          <dl class="num">
            ${p.count > 1 ? `<div><dt>Primera vez</dt><dd>${esc(p.first)}</dd></div>` : ''}
            <div class="last"><dt>${p.count > 1 ? 'Última vez' : 'Hecho 1 vez'}</dt><dd>${esc(p.last)}</dd></div>
          </dl>
        </div>
        ${p.change ? `<span class="sum-tag ${p.change}">${CHANGE_NAME[p.change]}</span>` : ''}
      </li>`).join('');
    return `
      <div class="sheet-head"><h2>Resumen</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      <div class="chips num"><span class="chip">${plural(state.history.length, 'entreno')}</span><span class="chip">Nivel ${state.level} · ${esc(Logic.levelInfo(state.level).name)}</span></div>
      <p class="hint num">20×15 = 20 ${unit()}, 15 repeticiones.</p>
      <ul class="sum-list">${rows}</ul>
      <div class="btn-row builder-foot sum-foot">
        <button class="btn primary" data-action="summary-copy">Copiar</button>
        ${canShare() ? '<button class="btn" data-action="summary-share">Compartir</button>' : ''}
      </div>`;
  }

  // Un entreno completo: cuándo fue, cuánto duró y el análisis. Las series quedan cerradas adentro.
  function sessionCard(s, open) {
    const a = Logic.sessionAnalysis(state, s);
    const day = new Date(s.date).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
    const hour = iso => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
    const lines = s.order.filter(id => s.exercises[id]).map(id => {
      const ex = Logic.findExercise(id);
      const log = s.exercises[id];
      const done = log.skipped ? [] : log.sets.filter(x => x.done);
      const sets = done.length
        ? done.map(x => `<span class="chip">${ex.bodyweight ? '' : `${x.kg ?? '?'} ${unit()} × `}${x.reps}${ex.bodyweight ? ' reps' : ''}</span>`).join('')
        : `<span class="chip ghost">${log.skipped ? 'Saltado' : 'No hecho'}</span>`;
      return `<div class="set-line"><b>${esc(ex.name)}</b><div class="chips num">${sets}</div>${log.rir != null ? `<small class="num">Repeticiones que te sobraban: ${esc(rirLabel(log.rir))}</small>` : ''}</div>`;
    }).join('');
    return `
      <details class="session" ${open ? 'open' : ''}>
        <summary><b class="se-day">${esc(day)}</b><span class="num">${esc(s.label)} · ${hour(s.date)}${s.finishedAt ? ` a ${hour(s.finishedAt)} · ${fmtMinutes(Logic.sessionSeconds(s))}` : ''}</span></summary>
        <div class="se-body">
          <div class="se-map">${Body.svg(a.muscles.primary, a.muscles.secondary)}</div>
          <div class="se-text">
            <p class="num">Hiciste <b>${a.done} de ${a.total} series</b> en ${plural(a.exercises, 'ejercicio')}.${s.effort != null ? ` Lo sentiste: <b>${esc(Logic.EFFORT_OPTIONS[s.effort].toLowerCase())}</b>.` : ''}</p>
            <dl>${a.rows.map(r => `<div class="se-${r.key}"><dt>${esc(r.label)}</dt><dd class="num">${esc(r.text)}</dd></div>`).join('')}</dl>
          </div>
        </div>
        <details class="se-sets"><summary>Ver las series</summary>${lines}</details>
        <button class="pill danger-text" data-action="delete-session" data-id="${esc(s.id)}">Borrar</button>
      </details>`;
  }

  function renderHistory() {
    if (!state.history.length) {
      $view.innerHTML = `<div class="empty">${icon('history')}<p>Aún no hay entrenos</p></div>`;
      return;
    }
    const firstTime = Object.fromEntries(Logic.exerciseProgress(state).filter(p => p.count > 1).map(p => [p.id, p.first]));
    const trends = Logic.EXERCISES.map(ex => {
      const pts = Logic.trend(state, ex.id);
      if (!pts.length) return '';
      const last = pts[pts.length - 1];
      return `
      <div class="trend">
        <div class="trend-head">${thumb(ex)}<div><h3>${esc(ex.name)}</h3><span class="num now">${ex.bodyweight ? `${Math.min(...last.reps)} reps` : `${last.kg} ${unit()}`}</span></div></div>
        ${firstTime[ex.id] ? `<p class="hint num">Primera vez: ${esc(firstTime[ex.id])}</p>` : ''}
        ${sparkline(pts.map(p => p.value))}
      </div>`;
    }).join('');
    const levels = state.levelHistory.slice().reverse().map(l =>
      `<div class="line"><span>${fmtDate(l.date)}</span><span>Nivel ${l.from} → ${l.to}</span></div>`).join('');

    $view.innerHTML = `
      <div class="sessions">${state.history.slice().reverse().map((s, i) => sessionCard(s, i === 0)).join('')}</div>
      <details class="card more"><summary>Gráficos por ejercicio</summary>
        ${strengthCard()}
        <div class="history">${trends}</div>
        ${levels ? `<div class="section-title">Niveles</div><div class="card">${levels}</div>` : ''}
      </details>
      ${summaryCard()}`;
  }

  function sparkline(values) {
    const w = 300, h = 64, pad = 6;
    if (values.length === 1) return `<svg viewBox="0 0 ${w} ${h}"><circle cx="${w / 2}" cy="${h / 2}" r="5" fill="#b8f03c"/></svg>`;
    const min = Math.min(...values), max = Math.max(...values);
    const range = max - min || 1;
    const pts = values.map((v, i) => [pad + (i / (values.length - 1)) * (w - pad * 2), h - pad - ((v - min) / range) * (h - pad * 2)]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const lastPt = pts[pts.length - 1];
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <path d="${d}" fill="none" stroke="#b8f03c" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
      <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="4" fill="#b8f03c"/></svg>`;
  }

  /* ---------- ajustes ---------- */

  function renderSettings() {
    const st = state.settings;
    $view.innerHTML = `
      <div class="settings">
        <section class="box">
          <h3>Tú</h3>
          <div class="row-inputs">
            <label><span>Peso</span><input type="number" inputmode="decimal" min="30" max="250" step="0.1" data-setting="bodyweight" value="${st.bodyweight ?? ''}" placeholder="—"><small>kg</small></label>
            <label><span>Estatura</span><input type="number" inputmode="numeric" min="120" max="230" step="1" data-setting="height" value="${st.height ?? ''}" placeholder="—"><small>cm</small></label>
          </div>
        </section>
        <section class="box">
          <h3>Pesos de tu máquina</h3>
          <p class="stack-list num">${Logic.STACK.map(w => `<span>${w}</span>`).join('')}</p>
          <p class="hint">Adhesivo de la torre de tu ${esc(Logic.REFERENCE_MACHINE)}. Los botones − y + saltan de uno de estos pesos al siguiente.</p>
        </section>
        <section class="box">
          <h3>Nivel</h3>
          <button class="btn pick-btn num" data-action="open-level"><span>Nivel ${state.level} · ${esc(Logic.levelInfo(state.level).name)}</span>${icon('chevron', 'chev')}</button>
          <p class="hint">Sube solo. Cámbialo a mano solo si te queda claramente fácil o difícil.</p>
        </section>
        <section class="box">
          <h3>Mi máquina tiene</h3>
          <button class="btn ghost" data-action="open-machine">${icon('tower')} Ver dibujo</button>
          ${Object.entries(Logic.EQUIPMENT).map(([key, label]) => `
            <label class="switch-row"><span>${esc(label)}</span><input type="checkbox" role="switch" data-equip="${key}" ${st.equip[key] !== false ? 'checked' : ''}></label>`).join('')}
          <p class="hint">Si apagas algo, cada ejercicio que lo usa pasa a su reemplazo (ej. tríceps con barra corta en vez de cuerda) o se cambia por otro del mismo grupo.</p>
        </section>
        <section class="box">
          <h3>Datos</h3>
          <div class="btn-row">
            <button class="btn" data-action="export">Exportar</button>
            <button class="btn ghost" data-action="import">Importar</button>
          </div>
          <p class="hint">Exportar guarda un respaldo de tus entrenos en Descargas. Importar lo vuelve a cargar.</p>
          <p class="hint num">Respaldo automático cada ${Logic.BACKUP_EVERY} entrenos${state.lastBackup ? ` · último ${esc(fmtDate(state.lastBackup.date))}` : ''}${window.AndroidBridge ? '' : ' (solo en la app del celular)'}.</p>
        </section>
        <section class="box">
          <h3>Versión</h3>
          <button class="btn ghost num" data-action="open-version">${esc(APP_VERSION.name)} · ver cambios</button>
        </section>
        <section class="box">
          <h3>Piernas</h3>
          <p class="hint">Esta rutina es solo tren superior.</p>
        </section>
      </div>`;
  }

  function levelHTML() {
    return `
      <div class="sheet-head"><h2>Elegir nivel</h2><button class="icon-btn" data-action="close-sheet" aria-label="Cerrar">${icon('close')}</button></div>
      ${Logic.LEVELS.map((l, i) => `
        <button class="skip-row level-row" data-action="set-level" data-level="${i + 1}" aria-pressed="${state.level === i + 1}">
          <b class="num">Nivel ${i + 1} · ${esc(l.name)}${state.level === i + 1 ? icon('check') : ''}</b><span>${esc(l.goal)}</span>
        </button>`).join('')}`;
  }

  /* ---------- descanso ---------- */

  // El tiempo lo decide Logic.markDone. Si el descanso ya se había saltado, no vuelve a aparecer.
  function showRest(label) {
    if (!state.active.restEndAt) return stopRest();
    state.active.restLabel = label;
    commit();
    syncSteps();
    tickRest();
  }

  function stopRest() {
    const wasResting = !!(state.active && state.active.restEndAt);
    if (state.active) { state.active.restEndAt = null; commit(); }
    clearInterval(restTimer);
    restTimer = null;
    $rest.classList.remove('show', 'over');
    if (wasResting) syncSteps();
  }

  // Marca en los pasos del panel si toca hacer la serie o descansar (sin re-dibujar todo).
  function syncSteps() {
    const steps = document.querySelector('.steps');
    if (!steps) return;
    const resting = !!(state.active && state.active.restEndAt);
    steps.querySelectorAll('li').forEach((li, i) => li.classList.toggle('on', resting ? i === 2 : i < 2));
  }

  // Barra grande o, minimizada, solo el tiempo en una esquina. La elección se guarda para los próximos descansos.
  function restHTML(over, label) {
    if (state.settings.restMini) return `
        <button class="rest-chip" data-action="rest-mini" aria-label="Agrandar el descanso">${icon('timer')}<b class="time num"></b></button>`;
    return `
        <div class="time num"></div>
        <div class="info">
          <b>${over ? '¡Vamos!' : 'Descanso'}</b>
          <span>${esc(label || '')}</span>
        </div>
        <div class="bar"><i></i></div>
        <div class="rest-btns">
          <button class="pill" data-action="rest-mini">Minimizar</button>
          ${over ? '' : '<button class="pill" data-action="rest+">+15s</button>'}
          <button class="pill" data-action="rest-stop">${over ? 'OK' : 'Saltar'}</button>
        </div>`;
  }

  function tickRest() {
    clearInterval(restTimer);
    let drawn = null;
    const draw = () => {
      const s = state.active;
      if (!s || !s.restEndAt) return stopRest();
      const left = Math.round((s.restEndAt - Date.now()) / 1000);
      const over = left <= 0;
      if (over && !$rest.classList.contains('over')) alertRestOver();
      $rest.classList.add('show');
      $rest.classList.toggle('over', over);
      // Los botones se crean una vez por estado: si se recrearan en cada tic, un toque podría perderse.
      const shape = `${over}|${!!state.settings.restMini}|${s.restLabel}`;
      if (shape !== drawn) {
        drawn = shape;
        $rest.classList.toggle('mini', !!state.settings.restMini);
        $rest.innerHTML = restHTML(over, s.restLabel);
      }
      $rest.querySelector('.time').textContent = `${over ? '+' : ''}${fmtClock(Math.abs(left))}`;
      const bar = $rest.querySelector('.bar i');
      if (bar) bar.style.width = `${over ? 100 : (1 - left / s.restTotal) * 100}%`;
    };
    draw();
    restTimer = setInterval(draw, 250);
  }

  function alertRestOver() {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25, 0.5].forEach(t => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.2, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + t);
        o.stop(ctx.currentTime + t + 0.2);
      });
    } catch (err) {
      console.warn('No se pudo sonar el aviso de descanso:', err);
    }
  }

  // Texto de la barra: qué viene después de este descanso.
  function nextUpLabel() {
    const s = state.active;
    const id = Logic.currentExerciseId(s);
    if (!id) return 'Todas las series hechas → Terminar';
    const log = s.exercises[id];
    const i = log.sets.findIndex(x => !x.done);
    const set = log.sets[i];
    const ex = Logic.findExercise(id);
    return `${ex.name} · serie ${i + 1} · ${ex.bodyweight ? plural(set.reps, 'rep') : `${set.kg ?? '?'} ${state.settings.unit} × ${set.reps}`}`;
  }

  /* ---------- render general ---------- */

  function render() {
    stopPilTimer();
    // Sin entrenamiento, evaluación ni resultado, "Workout" muestra las rutinas: se marca esa pestaña.
    if (tab === 'workout' && !result && !state.pendingEval && !state.active) tab = 'routines';
    renderHeader();
    document.body.dataset.tab = tab;
    if (tab === 'history') renderHistory();
    else if (tab === 'body') renderBody();
    else if (tab === 'catalog') renderCatalog();
    else if (tab === 'settings') renderSettings();
    else if (tab === 'routines') renderRoutines();
    else if (result) renderResult();
    else if (state.pendingEval) renderEvaluation();
    else if (state.active) renderWorkout();
    else renderRoutines();
    renderSheet();
    mountMedia();
  }

  // Sin https el navegador no da el portapapeles: se copia desde un campo oculto.
  async function copyText(text) {
    if (navigator.clipboard) return navigator.clipboard.writeText(text);
    const box = document.createElement('textarea');
    box.value = text;
    box.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    if (!ok) throw new Error('execCommand copy');
  }

  window.appToast = msg => toast(msg);   // la app de Android avisa con el mismo diseño
  function toast(msg) {
    const el = document.createElement('div');
    document.querySelectorAll('.toast').forEach(t => t.remove());
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  const goTab = t => { tab = t; render(); window.scrollTo(0, 0); };

  /* ---------- acciones ---------- */

  const actions = {
    tab: el => goTab(el.dataset.tab),

    start: async el => {
      const variant = el.dataset.variant;
      const r = Logic.recovery(state);
      // Una rutina propia solo avisa si repite músculos: espalda un día y pecho al otro no se estorban.
      const tired = !Logic.isCustom(variant) || Logic.tiredMuscles(state, Logic.routine(state, variant)).length > 0;
      if (!state.active && r.resting && tired && !await ask({
        title: '¿Empezar igual?', ok: 'Empezar', cancel: 'Esperar',
        text: `Pasaron ${r.hoursSince} h desde tu último entrenamiento. Los músculos necesitan ${Logic.RECOVERY_HOURS} h: faltan ${r.hoursLeft} h.`,
      })) return;
      if (state.active) {
        const p = Logic.progress(state.active);
        if (!await ask({
          title: `¿Empezar ${Logic.routineLabel(variant, state.level, state)}?`, ok: 'Borrar y empezar', danger: true,
          text: `${state.active.label} está sin terminar: ${p.done} de ${p.total} series. Se borra sin guardar.`,
        })) return;
        stopRest();
      }
      Logic.startSession(state, variant);
      focusId = null;
      result = null;
      commit();
      goTab('workout');
    },

    section: el => { state.settings.section = el.dataset.section; commit(); goTab('routines'); },
    'pil-start': el => { Pilates.start(state.pilates, el.dataset.key); commit(); goTab('routines'); },
    'pil-tool': el => { Pilates.toggleTool(state.pilates, el.dataset.tool); commit(); render(); },
    'pil-detail': el => openSheet({ type: 'pilates', id: el.dataset.ex }),
    'pil-timer': el => togglePilTimer(el),
    'pil-move': el => {
      const done = Pilates.move(state.pilates, Number(el.dataset.n));
      commit();
      goTab('routines');
      if (done) toast('Clase guardada.');
    },
    'pil-quit': async () => {
      if (!await ask({ title: '¿Salir de la clase?', text: 'La clase no se guarda.', ok: 'Salir', cancel: 'Seguir', danger: true })) return;
      state.pilates.active = null;
      commit();
      goTab('routines');
    },

    'ask-yes': () => answerAsk(true),
    'ask-no': () => answerAsk(false),
    'open-summary': () => openSheet({ type: 'summary' }),
    'open-level': () => openSheet({ type: 'level' }),
    'set-level': el => {
      const to = Number(el.dataset.level);
      if (to !== state.level) {
        Logic.setLevel(state, to, 'cambio manual');
        commit();
        toast(`Nivel ${to}: ${Logic.levelInfo(to).name}`);
      }
      closeSheet();
    },
    'open-version': () => openSheet({ type: 'version' }),
    'update-app': () => window.AndroidBridge.openUrl(APK_URL),
    'version-seen': () => { localStorage.setItem(SEEN_KEY, APP_VERSION.name); render(); },
    'open-skip': () => openSheet({ type: 'skip' }),
    'skip-do': el => {
      Logic.skipDay(state, el.dataset.type);
      commit();
      closeSheet();
      render();
    },
    'skip-undo': () => { Logic.undoSkip(state); commit(); render(); },

    resume: () => goTab('workout'),
    'open-eval': () => goTab('workout'),

    focus: el => { focusId = el.dataset.ex; render(); },
    // Tocar el modo ya elegido también devuelve la cámara a su lugar.
    'view-mode': el => { Exercise3D.setMode(el.dataset.key, el.dataset.mode); markMode(el.closest('.media')); },
    piece: el => selectPiece(el.dataset.piece),
    'asm-photo': el => { el.classList.toggle('big'); const { asm } = el.closest('.asm').dataset; if (asmState[asm].playing) { asmState[asm].playing = false; el.closest('.asm').querySelector('[data-action="asm-play"]').innerHTML = icon('play'); } },
    'cat-where': el => { catalogView.where = el.dataset.where; filterCatalog(); },
    detail: el => openSheet({ type: 'detail', id: el.dataset.ex }),
    'open-list': () => openSheet({ type: 'list' }),
    'open-gear': () => openSheet({ type: 'gear' }),
    'open-add': () => openSheet({ type: 'add' }),
    'add-do': el => {
      const id = el.dataset.ex;
      Logic.addExercise(state, id);
      focusId = id;
      commit();
      closeSheet();
      render();
      toast(`Agregado: ${Logic.findExercise(id).name}`);
    },
    'gear-kind': el => { gearTry = { id: el.dataset.ex, kg: null }; renderSheet(); },
    'gear-': () => stepGear(-1),
    'gear+': () => stepGear(1),
    'open-machine': () => openSheet({ type: 'machine' }),
    'open-pullup': () => openSheet({ type: 'pullup' }),
    'pu-': () => { const el = document.getElementById('pu-value'); el.value = Math.max(0, (Number(el.value) || 0) - 1); },
    'pu+': () => { const el = document.getElementById('pu-value'); el.value = (Number(el.value) || 0) + 1; },
    'pu-watch': () => {
      if (puWatch) { stopPuWatch(); renderSheet(); return; }
      const start = Date.now();
      const keep = document.getElementById('pu-value');
      if (keep) keep.value = 0;
      puWatch = { start, timer: setInterval(() => { const el = document.getElementById('pu-value'); if (el) el.value = Math.floor((Date.now() - start) / 1000); else stopPuWatch(); }, 200) };
      renderSheet();
      document.getElementById('pu-value').value = 0;
    },
    'pu-log': () => {
      const el = document.getElementById('pu-value');
      const value = Number(el.value);
      if (!(value >= 0) || el.value === '') { toast('Pon un número'); return; }
      stopPuWatch();
      const name = Logic.pullupStatus(state).current.name;
      const r = Logic.logPullup(state, value);
      commit();
      render();
      toast(r.passed ? `${name}: meta cumplida → pasas a la siguiente etapa` : 'Anotado. Sigue en esta etapa hasta llegar a la meta.');
    },
    'pullup-stage': async el => {
      const i = Number(el.dataset.i);
      if (i === Logic.pullupStatus(state).stage) return;
      if (!await ask({ title: `¿Pasar a la etapa ${i + 1}?`, text: Logic.PULLUP.stages[i].name, ok: 'Pasar' })) return;
      Logic.setPullupStage(state, i);
      commit();
      render();
    },
    muscle: el => { bodyMuscle = bodyMuscle === el.dataset.muscle && tab === 'body' ? null : el.dataset.muscle; if (tab !== 'body') goTab('body'); else render(); },
    'use-advice': el => {
      Logic.updateSet(state, el.dataset.ex, Number(el.dataset.i), { kg: Number(el.dataset.kg) });
      commit();
      render();
    },
    'base-': () => changeBase(state.settings.baseKg ? Logic.stackMove(state.settings.baseKg, -1) : FIRST_BASE_KG),
    'base+': () => changeBase(state.settings.baseKg ? Logic.stackMove(state.settings.baseKg, 1) : FIRST_BASE_KG),
    'base-off': () => { changeBase(null); toast('Peso inicial quitado'); },
    'base-all': el => {
      if (state.settings.baseKg) { changeBase(null); toast('Peso inicial quitado'); return; }
      const { sets } = state.active.exercises[el.dataset.ex];
      const { kg } = sets.find(x => !x.done) || sets[sets.length - 1];
      if (!(Number(kg) > 0)) { toast('Primero pon el peso en la serie'); return; }
      changeBase(kg);
      toast(`Todos los ejercicios de la máquina parten en ${kg} ${state.settings.unit}`);
    },

    'routine-new': () => openBuilder({ id: null, name: '', groups: [], ids: [] }),
    'routine-edit': el => {
      const r = Logic.customRoutine(state, el.dataset.variant);
      const groups = Object.keys(Logic.MUSCLE_GROUPS).filter(g => r.ids.some(id => Logic.MUSCLE_GROUPS[g].slots.includes(Logic.findExercise(id).slot)));
      openBuilder({ id: r.id, name: r.name, groups, ids: [...r.ids] });
    },
    'routine-group': el => { draft.groups = toggled(draft.groups, el.dataset.group); renderSheet(); },
    'routine-ex': el => { draft.ids = toggled(draft.ids, el.dataset.ex); renderSheet(); },
    'routine-save': () => {
      const r = Logic.saveRoutine(state, { ...draft, name: draft.name.trim() || defaultName() });
      commit();
      closeSheet();
      render();
      toast(`Rutina guardada: ${r.name}`);
    },
    'routine-delete': async () => {
      if (!await ask({ title: '¿Borrar esta rutina?', text: 'Los entrenos que ya hiciste con ella se conservan.', ok: 'Borrar', danger: true })) return;
      Logic.deleteRoutine(state, draft.id);
      commit();
      closeSheet();
      render();
    },

    pin: el => {
      const id = el.dataset.ex;
      if (Logic.pinnedKg(state, id) != null) { Logic.pinKg(state, id, null); commit(); render(); toast('Peso fijo quitado'); return; }
      const sets = state.active.exercises[id].sets;
      const kg = (sets.find(x => !x.done) || sets[sets.length - 1]).kg;
      if (!(Number(kg) > 0)) { toast('Primero pon el peso en la serie'); return; }
      Logic.pinKg(state, id, kg);
      commit(); render();
      toast(`Fijado: cada vez parte con ${kg} ${state.settings.unit}`);
    },
    'asm-prev': el => { const st = asmState[el.dataset.ex]; st.playing = false; asmGo(el.dataset.ex, st.i - 1); },
    'asm-next': el => { const st = asmState[el.dataset.ex]; st.playing = false; asmGo(el.dataset.ex, st.i + 1); },
    'asm-play': el => { const st = asmState[el.dataset.ex]; st.playing = !st.playing; asmGo(el.dataset.ex, st.i); },
    tempo: el => {
      const id = el.dataset.ex;
      if (tempoRun && tempoRun.exId === id) stopTempo();
      else {
        stopTempo();
        const f = Logic.formFor(id);
        tempoRun = { exId: id, start: Date.now(), up: f.tempo.up, down: f.tempo.down, phaseUp: true };
        tempoTimer = setInterval(tickTempo, 50);
      }
      render();
      tickTempo();
    },
    'swap-open': el => openSheet({ type: 'swap', id: el.dataset.ex }),
    'swap-do': el => {
      const from = el.dataset.from, to = el.dataset.ex;
      Logic.swapExercise(state, from, to);
      focusId = to;
      commit();
      closeSheet();
      render();
      toast(`Cambiado por ${Logic.findExercise(to).name}`);
    },
    'equip-off': el => {
      state.settings.equip[el.dataset.key] = false;
      commit();
      render();
      toast(`Apagado: ${Logic.EQUIPMENT[el.dataset.key]}`);
    },
    'list-go': el => { focusId = el.dataset.ex; closeSheet(); window.scrollTo(0, 0); },
    'close-sheet': () => closeSheet(),

    'kg-': el => stepKg(el, -1),
    'kg+': el => stepKg(el, +1),
    'reps-': el => stepField(el, 'reps', -1),
    'reps+': el => stepField(el, 'reps', +1),

    done: (el, e) => {
      const { ex, i } = el.dataset;
      const set = state.active.exercises[ex].sets[i];
      const exercise = Logic.findExercise(ex);
      if (set.done) return askUnmark(el, e);
      stopTempo();   // al marcar la serie se apaga la guía de ritmo
      if (!exercise.bodyweight && (set.kg == null || set.kg === '')) { toast('Primero pon el peso.'); return; }
      Logic.markDone(state, ex, Number(i));
      // Si este ejercicio quedó completo, la vista grande pasa sola al siguiente pendiente.
      if (!state.active.exercises[ex].sets.some(x => !x.done)) focusId = Logic.currentExerciseId(state.active) || ex;
      commit();
      render();
      showRest(nextUpLabel());
    },

    'add-set': el => { Logic.addSet(state, el.dataset.ex); commit(); render(); },
    'remove-set': el => { Logic.removeSet(state, el.dataset.ex); commit(); render(); },

    pain: el => {
      const log = state.active.exercises[el.dataset.ex];
      log.pain = !log.pain;
      commit(); render();
      if (log.pain) toast('Baja el peso. Si sigue doliendo, sáltalo.');
    },

    skip: el => {
      const log = state.active.exercises[el.dataset.ex];
      log.skipped = !log.skipped;
      if (log.skipped) focusId = Logic.currentExerciseId(state.active) || el.dataset.ex;
      commit(); render();
    },

    finish: async () => {
      const p = Logic.progress(state.active);
      if (p.done === 0) { toast('No hay ninguna serie hecha.'); return; }
      if (p.done < p.total && !await ask({ title: '¿Terminar el entreno?', text: `Llevas ${p.done} de ${p.total} series.`, ok: 'Terminar', cancel: 'Seguir' })) return;
      stopRest();
      Logic.finishSession(state);
      evalDraft = null;
      autoBackup();
      commit();
      goTab('workout');
    },

    discard: async () => {
      if (!await ask({ title: '¿Borrar este entreno?', text: 'Se pierden las series que marcaste hoy.', ok: 'Borrar', danger: true })) return;
      stopRest();
      state.active = null;
      commit(); render();
    },

    rir: el => { evalDraft.rir[el.dataset.ex] = Number(el.dataset.v); render(); },
    effort: el => { evalDraft.effort = Number(el.dataset.v); render(); },

    'save-eval': () => {
      result = Logic.evaluateSession(state, evalDraft.id, { rir: evalDraft.rir, effort: evalDraft.effort });
      evalDraft = null;
      commit();
      goTab('workout');
    },

    'skip-eval': () => {
      Logic.skipEvaluation(state);
      evalDraft = null;
      commit();
      goTab('routines');
    },

    'result-done': () => { result = null; goTab('routines'); },

    'level-up': () => {
      const to = state.level + 1;
      Logic.setLevel(state, to, 'cumplió el nivel');
      result = null;
      commit();
      goTab('routines');
      toast(`Nivel ${to}: ${Logic.levelInfo(to).name}`);
    },

    'wu-kg-': el => stepWarmUp(el.dataset.ex, -1),
    'wu-kg+': el => stepWarmUp(el.dataset.ex, +1),
    'wu-done': (el, e) => {
      const { ex } = el.dataset;
      const w = state.active.exercises[ex].warmup;
      if (w.done) return askUnmark(el, e);
      if (w.kg == null || w.kg === '') { toast('Primero pon el peso.'); return; }
      Logic.markDone(state, ex, 'warmup');
      commit();
      render();
      showRest(`Serie 1 · ${Logic.findExercise(ex).name}`);
    },

    'deload-start': el => { Logic.startDeload(state, el.dataset.reason); commit(); render(); toast('Semana de descarga: 7 días'); },
    'deload-snooze': () => { Logic.snoozeDeload(state); commit(); render(); },
    'deload-end': async () => { if (!await ask({ title: '¿Terminar la semana de descarga?', text: 'Desde el próximo entreno vuelves a todas las series.', ok: 'Terminar' })) return; Logic.endDeload(state); commit(); render(); },

    'rest+': () => { state.active.restEndAt += 15000; state.active.restTotal += 15; commit(); },
    'rest-stop': () => stopRest(),
    'rest-mini': () => { state.settings.restMini = !state.settings.restMini; commit(); tickRest(); },

    'delete-session': async el => {
      if (!await ask({ title: '¿Borrar este entreno?', text: 'Sale de tu progreso y no se puede recuperar.', ok: 'Borrar', danger: true })) return;
      state.history = state.history.filter(s => s.id !== el.dataset.id);
      if (state.pendingEval === el.dataset.id) state.pendingEval = null;
      commit(); render();
    },

    'summary-copy': async () => {
      const text = Logic.summaryText(state);
      try {
        // En el APK la página es un archivo local y el navegador no deja copiar: lo hace la app nativa.
        if (window.AndroidBridge) window.AndroidBridge.copyText(text);
        else await copyText(text);
        toast('Resumen copiado');
      } catch (err) {
        console.error('No se pudo copiar el resumen:', err);
        toast('No se pudo copiar.');
      }
    },
    'summary-share': async () => {
      const text = Logic.summaryText(state);
      try {
        if (window.AndroidBridge) window.AndroidBridge.shareText(text);
        else await navigator.share({ text });
      } catch (err) {
        if (err.name === 'AbortError') return;   // cerró el menú sin elegir
        console.error('No se pudo compartir el resumen:', err);
        toast('No se pudo compartir. Usa Copiar.');
      }
    },

    export: () => {
      const json = JSON.stringify(state, null, 2);
      // Dentro del APK de Android no hay descargas: la app nativa guarda el archivo en Descargas.
      if (window.AndroidBridge) { window.AndroidBridge.saveFile('rutina-pesas-data.json', json); return; }
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'rutina-pesas-data.json';
      a.click();
      URL.revokeObjectURL(a.href);
    },

    import: () => $import.click(),
  };

  function stepGear(n) {
    const now = Logic.loadFor(state, gearTry.id, gearTry.kg).kg;
    gearTry.kg = Logic.stackMove(now, n, Logic.ladderFor(state, gearTry.id));
    renderSheet();
  }

  // Peso o cantidad de un disco (ruta "plates.iron.kg"), de la barra, el mango, etc.
  function changeGear(path, raw) {
    const gear = structuredClone(state.settings.gear);
    const keys = path.split('.'), last = keys.pop();
    keys.reduce((o, k) => o[k], gear)[last] = raw.trim() === '' ? null : Number(raw);
    state.settings.gear = Logic.cleanGear(gear);
    commit();
    render();
  }

  function stepWarmUp(exId, n) {
    const w = state.active.exercises[exId].warmup;
    Logic.updateWarmUp(state, exId, { kg: Logic.stackMove(w.kg, n, Logic.ladderFor(state, exId)) });
    commit();
    render();
  }

  // Cada 5 entrenamientos, una copia en Descargas (solo en la app del celular).
  function autoBackup() {
    if (!window.AndroidBridge || !Logic.backupDue(state)) return;
    const date = new Date().toISOString().slice(0, 10);
    const lastBackup = { date: new Date().toISOString(), sessions: state.history.length };
    const ok = window.AndroidBridge.saveFile(`rutina-pesas-backup-${date}.json`, JSON.stringify({ ...state, lastBackup }, null, 2));
    if (ok === false) return;
    state.lastBackup = lastBackup;
  }

  // − / + del peso: salta al peso anterior o siguiente de la torre, o al que se arma con los discos.
  function stepKg(el, n) {
    const { ex, i } = el.dataset;
    const set = state.active.exercises[ex].sets[i];
    Logic.updateSet(state, ex, Number(i), { kg: Logic.stackMove(set.kg, n, Logic.ladderFor(state, ex)) });
    commit();
    render();
  }

  function stepField(el, field, delta) {
    const { ex, i } = el.dataset;
    const set = state.active.exercises[ex].sets[i];
    const current = Number(set[field]) || 0;
    const value = Math.max(0, Math.round((current + delta) * 2) / 2);
    Logic.updateSet(state, ex, Number(i), { [field]: value });
    commit();
    render();
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled || !actions[el.dataset.action]) return;
    if (hold.fired && el.matches('.check')) return;   // el toque que terminó de desmarcar no vuelve a marcar
    actions[el.dataset.action](el, e);
  });

  /* ---------- desmarcar una serie: mantener apretado 1 segundo ----------
     Un toque suelto no la desmarca. Con teclado (Enter o espacio) se pregunta. */
  const HOLD_MS = 1000;       // igual a la animación .check.holding del CSS
  const HOLD_MOVE_PX = 14;    // si el dedo se mueve más que esto, es un arrastre
  const hold = { timer: null, el: null, x: 0, y: 0, fired: false };

  function unmark(el) {
    const { ex, i } = el.dataset;
    const wasResting = !!state.active.restEndAt;
    Logic.unmarkDone(state, ex, i === undefined ? 'warmup' : Number(i));
    if (wasResting && !state.active.restEndAt) stopRest();
    commit();
    render();
    toast('Serie desmarcada.');
  }
  async function askUnmark(el, e) {
    if (e.detail === 0) { if (await ask({ title: '¿Desmarcar esta serie?', ok: 'Desmarcar' })) unmark(el); return; }
    toast('Ya está marcada. Para desmarcarla, mantén apretado el ✓ 1 segundo.');
  }
  function cancelHold() {
    clearTimeout(hold.timer);
    if (hold.el) hold.el.classList.remove('holding');
    hold.timer = hold.el = null;
  }
  document.addEventListener('pointerdown', e => {
    cancelHold();
    hold.fired = false;
    const el = e.target.closest('.check[data-hold]');
    if (!el || !e.isPrimary || e.button !== 0) return;
    Object.assign(hold, { el, x: e.clientX, y: e.clientY });
    el.classList.add('holding');
    hold.timer = setTimeout(() => {
      cancelHold();
      hold.fired = true;
      if (navigator.vibrate) navigator.vibrate(60);
      unmark(el);
    }, HOLD_MS);
  });
  document.addEventListener('pointermove', e => { if (hold.el && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > HOLD_MOVE_PX) cancelHold(); });
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, cancelHold);
  // En el celular, mantener apretado abriría el menú del sistema y cortaría el gesto.
  document.addEventListener('contextmenu', e => { if (e.target.closest('.check')) e.preventDefault(); });

  document.addEventListener('input', e => {
    if (e.target.id === 'routine-name') { draft.name = e.target.value; return; }
    if (e.target.id !== 'cat-query') return;
    catalogView.query = e.target.value;
    filterCatalog();
  });

  // Ajustes y números escritos a mano: se guardan al salir del campo.
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.setting) return changeSetting(el.dataset.setting, el.value);
    if ('base' in el.dataset) return changeBase(el.value);
    if (el.dataset.gear) return changeGear(el.dataset.gear, el.value);
    if (el.dataset.equip) {
      state.settings.equip[el.dataset.equip] = el.checked;
      commit();
      return;
    }
    if (el.dataset.wu && state.active) {
      const raw = el.value.trim();
      Logic.updateWarmUp(state, el.dataset.wu, { kg: raw === '' ? null : Math.max(0, Number(raw)) });
      return commit();
    }
    if (!el.dataset.field || !state.active) return;
    const raw = el.value.trim();
    const { ex, field } = el.dataset;
    if (field === 'reps' && raw === '') return syncSets(ex);   // repeticiones en blanco: vuelve el número anterior
    const value = raw === '' ? null : Math.max(0, Number(raw));
    Logic.updateSet(state, ex, Number(el.dataset.i), { [field]: value });
    commit();
    // Con pesos libres cambia el dibujo de los discos: ahí sí se redibuja todo.
    if (field === 'kg' && !Logic.onStack(state, ex)) render(); else syncSets(ex);
  });

  /* Pone en pantalla los números guardados sin redibujar. El campo se guarda justo cuando el dedo
     toca otro botón: si se redibujara, ese botón desaparecería a medio toque y el toque se perdería. */
  function syncSets(exId) {
    const log = state.active.exercises[exId];
    const { reps: [lowest] } = Logic.planFor(Logic.findExercise(exId), state.active.level);
    document.querySelectorAll(`.set [data-field][data-ex="${exId}"]`).forEach(input => {
      const set = log.sets[input.dataset.i];
      input.value = set[input.dataset.field] ?? '';
      input.closest('.set').classList.toggle('low', set.done && set.reps < lowest);
    });
    const warm = document.querySelector(`[data-wu="${exId}"]`);
    if (warm && log.warmup) warm.value = log.warmup.kg ?? '';
  }

  // Al tocar un número queda seleccionado: lo que escribes lo reemplaza. Enter cierra el teclado.
  document.addEventListener('focusin', e => {
    if (e.target.matches('.stepper input')) setTimeout(() => e.target.select(), 0);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.stepper input')) e.target.blur(); });
  document.addEventListener('click', e => {
    const title = e.target.closest('.cue > summary');
    if (title) cueOpen[title.parentElement.dataset.ex] = !title.parentElement.open;
  });

  function changeSetting(key, raw) {
    const v = Number(raw);
    state.settings[key] = raw === '' ? null : v;
    commit();
    toast('Guardado');
  }

  $import.addEventListener('change', async () => {
    const file = $import.files[0];
    $import.value = '';
    if (!file) return;
    try {
      const data = Logic.normalize(JSON.parse(await file.text()));
      if (!await ask({ title: `¿Importar ${plural(data.history.length, 'entreno')}?`, text: `Reemplazan a los que tienes ahora en la app: ${plural(state.history.length, 'entreno')}.`, ok: 'Importar', danger: true })) return;
      state = data;
      result = null; evalDraft = null;
      commit(); render();
      toast('Datos importados');
    } catch (err) {
      console.warn('No se pudo importar:', err);
      toast('Ese archivo no es un respaldo de esta app.');
    }
  });

  // App instalable en el celular: el service worker guarda todo para usarla sin internet.
  // Solo funciona servida por http(s); abierta como archivo local no hace falta.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('Sin modo offline:', err));
  }

  render();
  checkUpdate();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  if (state.active && state.active.restEndAt) tickRest();
  // Cronómetro de la sesión: cambia solo el número de la cabecera, sin redibujar.
  setInterval(() => {
    const el = state.active && document.querySelector('header#top .elapsed b');
    if (el) el.textContent = fmtClock(Logic.sessionSeconds(state.active));
  }, 1000);
})();
