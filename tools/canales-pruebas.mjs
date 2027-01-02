// Importar primero en las pruebas de Node: FoldPhones abre un canal al cargar su módulo.
// El canal funciona normalmente durante las pruebas y se cierra al terminar el archivo.
import { after } from "node:test";

const Original = globalThis.BroadcastChannel;
if (typeof Original === "function") {
  const canales = new Set();
  class CanalPruebas extends Original {
    constructor(...args) {
      super(...args);
      if (args[0] === "admira-foldphones") canales.add(this);
    }
  }
  globalThis.BroadcastChannel = CanalPruebas;
  after(() => {
    for (const canal of canales) canal.close();
    canales.clear();
    if (globalThis.BroadcastChannel === CanalPruebas) globalThis.BroadcastChannel = Original;
  });
}
