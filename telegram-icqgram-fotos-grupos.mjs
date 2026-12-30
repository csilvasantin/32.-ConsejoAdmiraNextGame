import { FOTOS_GRUPOS } from "./telegram-icqgram-fotos-grupos-datos.mjs";

const P = "icqgram:telegram:";
export const FOTOS_GRUPOS_ESTADO = P + "fotos-grupos:20261230";
export const GRUPOS_FOTO = [
  { id: "-5386178456", destino: "actuales", titulo: "Consejo · Actuales" },
  { id: "-5284350860", destino: "leyendas", titulo: "Consejo · Leyendas" },
];

// Cambio único solicitado por Carlos el 30-dic-2026 a las 21:19 CET.
export async function actualizarFotosGrupos(env, f = (...a) => fetch(...a), store) {
  const token = String(env.ICQGRAM_TELEGRAM_BOT_TOKEN || "").trim();
  if (!token || !store) return null;
  const leer = async (k) => {
    const v = await store.get(k);
    return v == null || v === "" ? null : typeof v === "string" ? JSON.parse(v) : v;
  };
  const previo = await leer(FOTOS_GRUPOS_ESTADO);
  if (previo) return previo;
  const llamar = async (metodo, datos) => {
    const form = datos instanceof FormData;
    const r = await f("https://api.telegram.org/bot" + token + "/" + metodo, {
      method: "POST",
      ...(form ? {} : { headers: { "content-type": "application/json" } }),
      body: form ? datos : JSON.stringify(datos),
      signal: AbortSignal.timeout(10000), redirect: "manual",
    });
    const d = await r.json().catch(() => null);
    return d && d.ok && r.ok ? { ok: true, result: d.result } : { ok: false, code: (d && d.error_code) || r.status, descripcion: String((d && d.description) || "").slice(0, 160) };
  };
  const estado = { inicio: new Date().toISOString(), grupos: {} };
  await store.put(FOTOS_GRUPOS_ESTADO, JSON.stringify(estado));
  for (const g of GRUPOS_FOTO) {
    let res;
    try {
      const guardado = await leer(P + "grupo:" + g.id);
      const chat = await llamar("getChat", { chat_id: g.id });
      if (!guardado || guardado.titulo !== g.destino || !chat.ok || !chat.result ||
          String(chat.result.id) !== g.id || chat.result.title !== g.titulo ||
          !["group", "supergroup"].includes(chat.result.type)) {
        res = { ok: false, motivo: "grupo no verificado" };
      } else {
        const m = await llamar("getChatMember", { chat_id: g.id, user_id: Number(token.split(":")[0]) });
        const member = m.ok && m.result;
        if (!member || member.status !== "administrator" || member.can_change_info !== true) {
          res = { ok: false, motivo: "bot sin permisos de administrador para cambiar la información", estadoBot: member ? member.status : null };
        } else {
          const form = new FormData();
          form.append("chat_id", g.id);
          const bytes = Uint8Array.from(atob(FOTOS_GRUPOS[g.destino]), (c) => c.charCodeAt(0));
          form.append("photo", new Blob([bytes], { type: "image/jpeg" }), g.destino + ".jpg");
          const set = await llamar("setChatPhoto", form);
          if (!set.ok) res = set;
          else {
            const after = await llamar("getChat", { chat_id: g.id });
            res = { ok: true, verificado: !!(after.ok && after.result && after.result.photo), ts: new Date().toISOString() };
          }
        }
      }
    } catch {
      res = { ok: false, motivo: "error al actualizar o verificar la foto" };
    }
    estado.grupos[g.destino] = res;
    await store.put(FOTOS_GRUPOS_ESTADO, JSON.stringify(estado));
  }
  return estado;
}
