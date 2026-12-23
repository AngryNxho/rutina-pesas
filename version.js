/* Versión de la app: único lugar donde se cambia.
   La leen la pantalla (ui.js), el modo sin internet (sw.js) y el APK (android/app/build.gradle).
   En cada entrega: subir name, subir code en 1, poner la fecha y escribir los cambios. */
const APP_VERSION = {
  name: '3.14',
  code: 20,
  date: '2026-12-23',
  changes: [
    'Pilates con implementos: barra suelta, barra con elásticos, barra en la pared, banda, pelota chica, pelota grande, aro y mancuernas. Son 41 ejercicios nuevos.',
    'Marca qué hay ese día en "¿Qué tienes hoy?" y la clase se arma con eso. Los ejercicios van cambiando de una clase a otra.',
    'Abajo, "Todos los ejercicios" muestra la lista completa por implemento.',
  ],
};
