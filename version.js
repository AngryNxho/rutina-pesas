/* Versión de la app: único lugar donde se cambia.
   La leen la pantalla (ui.js), el modo sin internet (sw.js) y el APK (android/app/build.gradle).
   En cada entrega: subir name, subir code en 1, poner la fecha y escribir los cambios. */
const APP_VERSION = {
  name: '3.13',
  code: 19,
  date: '2026-12-23',
  changes: [
    'Sección nueva: Pilates. En Rutinas, toca "Pilates" arriba. La app recuerda cuál elegiste.',
    'Clase corta (7 ejercicios) y clase completa (13), en colchoneta, con el movimiento en 3D y una versión más fácil de cada ejercicio.',
    'Pilates va aparte: no cambia el nivel, los pesos ni los descansos de la rutina de pesas.',
  ],
};
