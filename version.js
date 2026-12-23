/* Versión de la app: único lugar donde se cambia.
   La leen la pantalla (ui.js), el modo sin internet (sw.js) y el APK (android/app/build.gradle).
   En cada entrega: subir name, subir code en 1, poner la fecha y escribir los cambios. */
const APP_VERSION = {
  name: '3.16',
  code: 22,
  date: '2026-12-23',
  changes: [
    'App de Android: cuando hay una versión nueva, en Rutinas aparece el botón Actualizar, que la baja directo.',
    'Progreso: cada entreno sale completo con fecha, hora, duración y análisis (qué trabajaste, en qué subiste o bajaste, qué faltó y qué hacer la próxima vez). Los gráficos por ejercicio quedan cerrados abajo.',
    'El número verde ahora se explica: "Te recomiendo subir a 33 kg", con el motivo debajo y un botón para usar ese peso.',
  ],
};
