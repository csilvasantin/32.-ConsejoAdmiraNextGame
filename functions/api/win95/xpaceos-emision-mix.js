/** /api/win95/xpaceos-emision-mix — mismo servicio que Planeta, con los canales y el estado propios de Mix. */
import { servicioMix } from "./xpaceos-emision.js";
export const onRequestGet = (ctx) => servicioMix.onRequestGet(ctx);
export const onRequestPost = (ctx) => servicioMix.onRequestPost(ctx);
