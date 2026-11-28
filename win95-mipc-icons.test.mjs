// Encargo #7780 · Win95: iconos de Mi PC, tipos (no ficheros de 1 KB) y acciones coherentes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(join(root, "windows95/index.html"), "utf8");

function pngSize(file) {
  const buf = fs.readFileSync(file);
  assert.equal(buf.slice(0, 8).compare(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 0);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Lee un PNG 8-bit RGBA y devuelve un Buffer de píxeles (sin filtrar). */
function pngRgba(file) {
  const buf = fs.readFileSync(file);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  assert.equal(buf[24], 8); // bit depth
  assert.equal(buf[25], 6); // RGBA
  const parts = [];
  let i = 8;
  while (i < buf.length) {
    const len = buf.readUInt32BE(i);
    const typ = buf.toString("ascii", i + 4, i + 8);
    if (typ === "IDAT") parts.push(buf.subarray(i + 8, i + 8 + len));
    if (typ === "IEND") break;
    i += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const stride = w * 4;
  const out = Buffer.alloc(w * h * 4);
  let src = 0;
  const prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[src++];
    const row = raw.subarray(src, src + stride);
    src += stride;
    const dest = Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const a = row[x];
      const left = x >= 4 ? dest[x - 4] : 0;
      const up = prev[x];
      const upLeft = x >= 4 ? prev[x - 4] : 0;
      let val = a;
      if (f === 1) val = (a + left) & 255;
      else if (f === 2) val = (a + up) & 255;
      else if (f === 3) val = (a + Math.floor((left + up) / 2)) & 255;
      else if (f === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upLeft);
        const pr = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        val = (a + pr) & 255;
      } else if (f !== 0) throw new Error("bad filter " + f);
      dest[x] = val;
    }
    dest.copy(out, y * stride);
    dest.copy(prev, 0);
  }
  const a = (x, y) => out[(y * w + x) * 4 + 3];
  return { width: w, height: h, a };
}

test("Mi PC: iconos propios (disco, disquete, impresoras, panel) y no ficheros de texto", () => {
  assert.match(html, /function ensureMyPcFolder\(/);
  assert.match(html, /id:'fld-drive-c',kind:'folder',name:'Disco \(C:\)',ico:'drive'/);
  assert.match(html, /id:'drv-mypc-a',kind:'drive',name:'Disco de 3½ \(A:\)',ico:'floppy'/);
  assert.match(html, /id:'fld-mypc-impr',kind:'folder',name:'Impresoras',ico:'printers'/);
  assert.match(html, /id:'ctl-mypc-panel',kind:'control',name:'Panel de control',ico:'control'/);
  assert.match(html, /open:'displayProps'/);
  assert.match(html, /open:'notready'/);
  assert.doesNotMatch(html, /id:'doc-mypc-c'[\s\S]{0,80}ico:'txt'/);
  assert.doesNotMatch(html, /kids\.forEach\(function\(k,i\)\{ registerItem\([\s\S]*?ico:'txt'/);
  for (const f of ["drive.png", "floppy.png", "printers.png", "control.png"]) {
    const dim = pngSize(join(root, "windows95/icons", f));
    assert.equal(dim.width, 32, f);
    assert.equal(dim.height, 32, f);
  }
  assert.match(html, /drive:'icons\/drive\.png/);
  assert.match(html, /floppy:'icons\/floppy\.png/);
  assert.match(html, /printers:'icons\/printers\.png/);
  assert.match(html, /control:'icons\/control\.png/);
});

test("Mi PC: tipos en Detalles (Disco local / Disco de 3½ / Carpeta) y acciones", () => {
  assert.match(html, /type:'Disco local'/);
  assert.match(html, /type:'Disco de 3½'/);
  assert.match(html, /d\.ico==='printers'\|\|d\.ico==='control'[\s\S]{0,120}type:'Carpeta'/);
  assert.match(html, /function openMyPcSpecial\(/);
  assert.match(html, /openDisplayProps\('settings'\)/);
  assert.match(html, /La unidad no está lista/);
  assert.match(html, /id==='fld-drive-c'\) return 'C:\\\\'/);
  assert.match(html, /function isMyPcSys\(/);
  assert.match(html, /canTrashDef\(d\)\{ return !!d&&!isFixedDef\(d\)&&!isMyPcSys\(d\); \}/);
});

test("iconos de Director 5: recorte circular, agujero transparente, tamaños pedidos", () => {
  for (const s of [16, 32, 48, 64, 96]) {
    const file = join(root, "windows95/icons", `director-${s}.png`);
    const dim = pngSize(file);
    assert.equal(dim.width, s, `png ${s} width`);
    assert.equal(dim.height, s, `png ${s} height`);
    assert.ok(fs.existsSync(join(root, "windows95/icons", `director-${s}.webp`)), `webp ${s}`);
    const img = pngRgba(file);
    assert.equal(img.a(0, 0), 0, `corner transparent ${s}`);
    assert.equal(img.a(s - 1, 0), 0, `corner transparent ${s}`);
    assert.equal(img.a(0, s - 1), 0, `corner transparent ${s}`);
    assert.equal(img.a(s - 1, s - 1), 0, `corner transparent ${s}`);
    if (s >= 32) {
      const mid = Math.floor(s / 2);
      assert.ok(img.a(mid, mid) < 40, `hole transparent ${s} alpha=${img.a(mid, mid)}`);
    }
    let opaque = 0;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (img.a(x, y) > 8) opaque++;
    const ratio = opaque / (s * s);
    assert.ok(ratio > 0.6 && ratio < 0.9, `disc coverage ${s} = ${ratio}`);
  }
});
