/* Versión de la app: único lugar donde se cambia.
   La leen la pantalla (ui.js), el modo sin internet (sw.js) y el APK (android/app/build.gradle).
   En cada entrega: subir name, subir code en 1, poner la fecha y escribir los cambios. */
const APP_VERSION = {
  name: '3.18',
  code: 24,
  date: '2026-12-23',
  changes: [
    'Arreglado: en celulares con el componente web de Android sin actualizar, la app quedaba en blanco al abrirla.',
    'Las preguntas (terminar, borrar, empezar antes de 48 h) ahora tienen el diseño de la app.',
    'Progreso: el resumen muestra cada ejercicio con su foto, la primera vez y la última. Las series se ven separadas.',
    'Ajustes: el nivel se elige en una lista que dice qué trabaja cada uno.',
  ],
};
