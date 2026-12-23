/* Funciones que faltan en el WebView de celulares con Android System WebView sin actualizar
   (ej. la versión 95 no trae structuredClone, de la 98, ni findLast, de la 97).
   Sin ellas la app queda en blanco. Se carga antes que todo lo demás. */
(() => {
  // La app solo copia datos simples (los mismos que guarda como JSON).
  if (!window.structuredClone) window.structuredClone = value => JSON.parse(JSON.stringify(value));

  const add = (name, fn) => {
    if (!Array.prototype[name]) Object.defineProperty(Array.prototype, name, { value: fn, writable: true, configurable: true });
  };
  add('findLastIndex', function (test) {
    for (let i = this.length - 1; i >= 0; i--) if (test(this[i], i, this)) return i;
    return -1;
  });
  add('findLast', function (test) { return this[this.findLastIndex(test)]; });
})();
