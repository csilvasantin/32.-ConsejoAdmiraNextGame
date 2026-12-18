/** Un destino por orden. Las fichas duplicadas ya llegan agrupadas por canal(). */
const destinos=Object.freeze({
  "iphone-duo-fisico":"iphone-duo",
  "samsung-fold":"samsung-galaxy-fold-8-mupi",
  "galaxy-z-fold5":"fold-carlos-pruebas",
  "samsung-fold-web":"samsung-fold",
  // El id físico identifica el gemelo y el puerto USB. El player anuncia otro canal.
  "iphone-14-pro-max-macstudio":"iphone14",
  "iphone-pro-max":"iphone-pro-max",
  "galleon-100":"corsair-galleon-100",
  "eink-sy11-ab":"eink-sy11-ab",
  "apple-watch-ultra":"apple-watch-ultra",
  taza:"playertaza"
});
export const pantalla=id=>typeof id==="string"&&Object.hasOwn(destinos,id)?destinos[id]:null;
export const fijo=id=>id==="taza"||id==="eink-sy11-ab";
export const externo=id=>id==="galleon-100"||id==="apple-watch-ultra";
export function destino(id,s) {
  return id==="samsung-fold"&&s?.pantalla==="samsung-fold"?"samsung-fold-web":id;
}
