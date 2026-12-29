// Carlos (t616u, 29-12-2026): Sala común · desplegable «Uno en concreto…» filtrado por Actuales/Leyendas y pestañas de conversación privada.
import test from 'node:test';
test('Chrome: filtro del desplegable y pestañas privadas de la sala común', { timeout: 150000 }, async () => {
await import('./verify-sala-comun.mjs');
});
