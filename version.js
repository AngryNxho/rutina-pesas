/* Versión de la app: único lugar donde se cambia.
   La leen la pantalla (ui.js), el modo sin internet (sw.js) y el APK (android/app/build.gradle).
   En cada entrega: subir name, subir code en 1, poner la fecha y escribir los cambios. */
const APP_VERSION = {
  name: '3.11',
  code: 17,
  date: '2026-12-23',
  changes: [
    'Pestaña nueva "Ejercicios": el catálogo completo, por grupo de músculos. Toca uno para ver cómo se arma y cómo se hace.',
    'Se puede buscar (ejemplo: bíceps, remo, polea) y filtrar por máquina, pesos libres o sin máquina.',
    'Jalones: qué hacer si los codos chocan con los brazos del press.',
  ],
};
