/* Versión de la app: único lugar donde se cambia.
   La leen la pantalla (ui.js), el modo sin internet (sw.js) y el APK (android/app/build.gradle).
   En cada entrega: subir name, subir code en 1, poner la fecha y escribir los cambios. */
const APP_VERSION = {
  name: '3.15',
  code: 21,
  date: '2026-12-23',
  changes: [
    'Peso inicial: en Rutinas pones 25 kg y todos los ejercicios de la máquina parten con 25. También desde el entreno: "Usar este peso en todos".',
    'Crear rutina: eliges músculos (ej. espalda y bíceps), salen solo esos ejercicios y guardas los que quieras.',
    'Tocar el número de peso o de repeticiones lo selecciona: escribes el valor directo. Ya no se abre "Cómo armar y hacerlo" ni salta la pantalla.',
    '"Cómo armar y hacerlo" queda al final, debajo de las series.',
    'Progreso → Resumen: qué ejercicios subieron o bajaron, con botones para copiar o compartir todos los entrenos en texto.',
    'La cuerda viene apagada: "Curl martillo con cuerda" se cambia por curl martillo con mancuernas. Si hay cuerda: Ajustes → Mi máquina tiene.',
  ],
};
