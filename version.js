/* Versión de la app: único lugar donde se cambia.
   La leen la pantalla (ui.js), el modo sin internet (sw.js) y el APK (android/app/build.gradle).
   En cada entrega: subir name, subir code en 1, poner la fecha y escribir los cambios. */
const APP_VERSION = {
  name: '3.12',
  code: 18,
  date: '2026-12-23',
  changes: [
    'Los días A y B ya no tienen flexiones ni fondos en banco, en ningún nivel.',
    'En su lugar va Press de pecho en la máquina. Los fondos en banco del nivel 3 pasan a Tríceps en polea alta.',
    'Las flexiones siguen solo en el día aparte "Sin máquina".',
  ],
};
