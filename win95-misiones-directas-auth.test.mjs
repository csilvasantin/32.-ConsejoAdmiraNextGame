import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  iguales, tokenPresentado, aceptaTokenFlota, esMaquinaOFlota,
} from "./win95-misiones-directas-auth.mjs";
import { rutasTokenMaquina } from "./win95-misiones-directas-rutas.mjs";

function req(headers) {
  return { headers: { get(k) { return headers[k] || headers[k.toLowerCase()] || ""; } } };
}

test("iguales es sensible a la longitud y al contenido", () => {
  assert.equal(iguales("abcd", "abcd"), true);
  assert.equal(iguales("abcd", "abce"), false);
  assert.equal(iguales("abcd", "abc"), false);
  assert.equal(iguales("", "a"), false);
});

test("acepta el token de flota por X-Council-Token y por Bearer", () => {
  const env = { FLEET_TOKEN: "fleet-secret-value-xxxx" };
  assert.equal(aceptaTokenFlota(req({ "X-Council-Token": "fleet-secret-value-xxxx" }), env), true);
  assert.equal(aceptaTokenFlota(req({ Authorization: "Bearer fleet-secret-value-xxxx" }), env), true);
  assert.equal(aceptaTokenFlota(req({ "X-Council-Token": "otro" }), env), false);
  assert.equal(aceptaTokenFlota(req({}), env), false);
  assert.equal(aceptaTokenFlota(req({ "X-Council-Token": "fleet-secret-value-xxxx" }), {}), false);
});

test("esMaquinaOFlota acepta el token del Consejo o el de flota", () => {
  const env = { FLEET_TOKEN: "fleet-secret-value-xxxx" };
  const esMaquina = (r) => tokenPresentado(r) === "council-token";
  assert.equal(esMaquinaOFlota(req({ "X-Council-Token": "council-token" }), env, esMaquina), true);
  assert.equal(esMaquinaOFlota(req({ "X-Council-Token": "fleet-secret-value-xxxx" }), env, esMaquina), true);
  assert.equal(esMaquinaOFlota(req({ "X-Council-Token": "no" }), env, esMaquina), false);
  assert.equal(esMaquinaOFlota(req({ "X-Council-Token": "no" }), env, () => true), true);
});

test("en Windows el CLI también busca %LOCALAPPDATA%\\AdmiraNeXT\\fleet.token", () => {
  const rutas = rutasTokenMaquina({
    home: "C:\\Users\\csilv",
    platform: "win32",
    env: { LOCALAPPDATA: "C:\\Users\\csilv\\AppData\\Local", APPDATA: "C:\\Users\\csilv\\AppData\\Roaming" },
  });
  assert.ok(rutas.some((p) => p === path.join("C:\\Users\\csilv\\AppData\\Local", "AdmiraNeXT", "fleet.token")));
  const sinEnv = rutasTokenMaquina({ home: "C:\\Users\\csilv", platform: "win32", env: {} });
  assert.ok(sinEnv.some((p) => p.replace(/\\/g, "/").endsWith("AppData/Local/AdmiraNeXT/fleet.token") || p.endsWith(path.join("AppData", "Local", "AdmiraNeXT", "fleet.token"))));
});
