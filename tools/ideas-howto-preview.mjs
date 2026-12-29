#!/usr/bin/env node
/** Local, isolated visual acceptance: real Stock metadata; mock KV and session.
 * Does not touch production, the desktop, or a signed-in browser. */
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { chromium } from "playwright-core";
import { onRequestGet, escanear } from "../functions/api/win95/ideas-tag.js";
import { onRequestGet as nuevas } from "../functions/api/win95/ideas.js";
import { emitir, COOKIE } from "../functions/_puerta.js";
import { howtoSvg, completarIdeaIA } from "../win95-idea-howto-lib.mjs";
import { elaborarPlan } from "../win95-idea-tag-lib.mjs";
const root = resolve(new URL("..", import.meta.url).pathname),
  out = resolve(process.argv[2] || "/tmp/8573-preview");
await mkdir(out, { recursive: true });
const items = JSON.parse(
    await readFile(resolve(root, "test/fixtures/ideas-howto/stock.json")),
  ),
  map = new Map();
const env = {
  PUERTA_FIRMA: "local-fixture-signature-".repeat(3),
  CHAT_KV: {
    get: async (k) => map.get(k) ?? null,
    put: async (k, v) => map.set(k, v),
  },
};
const fetchImpl = async (url) =>
  String(url).includes("/stock/index.json")
    ? Response.json({ items })
    : new Response("{}", { status: 404 });
const { hechos } = await escanear(env, fetchImpl);
const fixtureCookie =
  COOKIE + "=" + (await emitir(env.PUERTA_FIRMA, "persona", "fixture")).valor;
const fixture = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#008080;font:16px sans-serif}h1{color:#fff;font-size:22px}#windows{display:grid;grid-template-columns:1fr 1fr;gap:14px}.win{position:relative!important;left:0!important;top:0!important;width:100%!important;height:510px!important;background:#c0c0c0;border:3px outset #ddd}.tb{background:linear-gradient(90deg,#000080,#1084d0);color:#fff;padding:6px;display:flex;gap:8px}.tb .t{flex:1}.btn{background:#c0c0c0;border:2px outset #ddd;color:#000;font:12px sans-serif}.id-urls{font-size:13px}.sheet{width:100%;margin-top:16px}a{color:#000080}</style><h1>#8573 · Vista previa local · Stock #3288 y #3282 · sin publicar</h1><div id="windows"><section id="council"></section><section id="new"></section></div><img class="sheet" src="/api/win95/ideas-tag?howto=${items[0].id}&lang=es"><script type="module">import {crearIdeasTag} from '/win95-idea-tag-ui.mjs';import {crearIdeas} from '/win95-ideas-ui.mjs';const common={document,focusWin(){},makeDraggable(){},addTask(){}};window.council=crearIdeasTag({...common,desk:()=>document.querySelector('#council')});window.newideas=crearIdeas({...common,desk:()=>document.querySelector('#new')});council.abrir();newideas.abrir();</script>`;
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let r;
    if (url.pathname === "/")
      r = new Response(fixture, { headers: { "content-type": "text/html" } });
    else if (url.pathname.startsWith("/api/win95/ideas")) {
      const ctx = {
        request: new Request("https://www.admira.live" + req.url, {
          headers: { ...req.headers, cookie: fixtureCookie },
        }),
        env,
        fetchImpl,
      };
      r = await (url.pathname === "/api/win95/ideas"
        ? nuevas(ctx)
        : onRequestGet(ctx));
    } else {
      const path = resolve(root, "." + decodeURIComponent(url.pathname));
      if (!path.startsWith(root + "/")) throw Error("path");
      r = new Response(await readFile(path), {
        headers: {
          "content-type":
            extname(path) === ".mjs"
              ? "text/javascript"
              : "application/octet-stream",
        },
      });
    }
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end("Preview error");
  }
});
await new Promise((r) => server.listen(0, "localhost", r));
const origin = "http://localhost:" + server.address().port;
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1760 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin);
  await page.locator("#ideastagw .it-row").first().waitFor();
  await page
    .locator("#ideasw [data-carpeta]")
    .filter({ hasText: "Ideas IA (#ideaIA)" })
    .click();
  await page
    .locator("#ideasw [data-idea]")
    .filter({ hasText: "smart glasses" })
    .click();
  await page.locator("#ideasw .ideaia-howto").waitFor();
  await page.screenshot({
    path: resolve(out, "ventanas-stock-3288.png"),
    fullPage: true,
  });
  if (errors.length) throw Error(errors.join("\n"));
  for (const p of hechos)
    for (const lang of ["es", "en"]) {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto(
        origin + `/api/win95/ideas-tag?howto=${p.stockId}&lang=${lang}`,
      );
      await page.screenshot({
        path: resolve(out, `stock-${p.numero}-${lang}.png`),
      });
    }
  await page.goto("about:blank");
  for (let n = 4; n <= 8; n++) {
    const p = completarIdeaIA(elaborarPlan(items[0]), items[0]);
    p.acciones = Array.from({ length: n }, (_, i) => ({
      ...p.acciones[i % 5],
    }));
    for (const lang of ["es", "en"]) {
      const svg = howtoSvg(p, { lang });
      await writeFile(resolve(out, `pasos-${n}-${lang}.svg`), svg);
      await page.setContent(svg);
      await page.screenshot({ path: resolve(out, `pasos-${n}-${lang}.png`) });
    }
  }
  console.log(
    "Visual acceptance complete: both windows, #3288/#3282 ES/EN, 4–8 steps.",
  );
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
