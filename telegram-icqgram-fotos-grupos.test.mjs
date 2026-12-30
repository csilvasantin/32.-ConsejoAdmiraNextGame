import test from "node:test";
import assert from "node:assert/strict";
import { actualizarFotosGrupos, GRUPOS_FOTO } from "./telegram-icqgram-fotos-grupos.mjs";

function entorno({ admin = true, cambiado = false } = {}) {
  const m = new Map(GRUPOS_FOTO.map((g) => ["icqgram:telegram:grupo:" + g.id, JSON.stringify({ destino: g.destino, titulo: g.destino })]));
  const store = { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } };
  const subidas = [];
  const f = async (url, opts) => {
    const metodo = url.split("/").pop();
    let result;
    if (metodo === "setChatPhoto") {
      const id = opts.body.get("chat_id");
      assert.equal(opts.body.get("photo").type, "image/jpeg");
      subidas.push(id);
      result = true;
    } else {
      const b = JSON.parse(opts.body);
      const g = GRUPOS_FOTO.find((x) => x.id === String(b.chat_id));
      assert.ok(g);
      if (metodo === "getChat") result = { id: Number(g.id), type: "group", title: cambiado ? "Consejo AdmiraNeXT" : g.titulo, ...(subidas.includes(g.id) ? { photo: { small_file_id: "foto" } } : {}) };
      if (metodo === "getChatMember") result = { status: admin ? "administrator" : "member", can_change_info: admin };
    }
    return new Response(JSON.stringify({ ok: true, result }));
  };
  return { env: { ICQGRAM_TELEGRAM_BOT_TOKEN: "999999:token-falso" }, f, store, subidas };
}

test("cambia una sola vez las fotos de los dos grupos verificados", async () => {
  const e = entorno();
  const r = await actualizarFotosGrupos(e.env, e.f, e.store);
  assert.deepEqual(e.subidas, GRUPOS_FOTO.map((g) => g.id));
  assert.ok(Object.values(r.grupos).every((x) => x.ok && x.verificado));
  await actualizarFotosGrupos(e.env, e.f, e.store);
  assert.equal(e.subidas.length, 2);
});

test("no cambia fotos sin permisos o si el grupo no coincide", async () => {
  for (const opts of [{ admin: false }, { cambiado: true }]) {
    const e = entorno(opts);
    const r = await actualizarFotosGrupos(e.env, e.f, e.store);
    assert.equal(e.subidas.length, 0);
    assert.ok(Object.values(r.grupos).every((x) => !x.ok));
  }
});
