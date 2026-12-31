/**
 * Lee, sin modificarlo, el plan de acción del PDF original de una idea.
 * Las ideas generadas por el entrenamiento nocturno guardan sus pasos solo en ese PDF (Chrome/Skia, PDF etiquetado).
 * Si el PDF tiene otro formato devuelve []; el editor permite entonces escribir el plan a mano.
 */
async function decodificar(o) {
  if (!o) return '';
  if ('texto' in o) return o.texto;
  if (!o.stream) return (o.texto = '');
  let bytes = o.stream;
  if (/\/FlateDecode/.test(o.dict)) {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    bytes = new Uint8Array(await new Response(s).arrayBuffer());
  } else if (/\/Filter/.test(o.dict)) {
    return (o.texto = '');
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  o.texto = out;
  return out;
}

function objetos(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const out = new Map();
  const re = /(?:^|[\r\n])(\d+) 0 obj\b/g;
  let m;
  while ((m = re.exec(s))) {
    const n = Number(m[1]), start = re.lastIndex;
    const end = s.indexOf('endobj', start);
    if (end < 0) break;
    let chunk = s.slice(start, end);
    const sm = /stream\r?\n/.exec(chunk);
    if (sm) {
      const dict = chunk.slice(0, sm.index);
      const ds = start + sm.index + sm[0].length;
      const lm = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
      let de = lm ? ds + Number(lm[1]) : s.indexOf('endstream', ds);
      if (de < ds) continue;
      out.set(n, { dict, stream: bytes.subarray(ds, de) });
      const realEnd = s.indexOf('endobj', de);
      re.lastIndex = realEnd < 0 ? de : realEnd + 6;
    } else {
      out.set(n, { dict: chunk });
      re.lastIndex = end + 6;
    }
  }
  return out;
}

const ref = (s, key) => {
  const m = new RegExp('/' + key + '\\s+(\\d+)\\s+0\\s+R').exec(s || '');
  return m ? Number(m[1]) : 0;
};
function unicode(hex) {
  let s = '';
  for (let i = 0; i < hex.length; i += 4) s += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
  return s;
}
function cmap(t) {
  const map = new Map();
  for (const b of t.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) map.set(parseInt(m[1], 16), unicode(m[2]));
  }
  for (const b of t.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*(?:<([0-9a-f]+)>|\[([^\]]*)\])/gi)) {
      const a = parseInt(m[1], 16), z = parseInt(m[2], 16);
      if (z - a > 65535) continue;
      if (m[3]) {
        const base = unicode(m[3]);
        for (let c = a; c <= z; c++) map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + c - a));
      } else {
        [...m[4].matchAll(/<([0-9a-f]+)>/gi)].forEach((x, k) => map.set(a + k, unicode(x[1])));
      }
    }
  }
  return map;
}
const NUM = '(-?[\\d.]+)';
const limpio = (s) => String(s || '').normalize('NFKC').replace(/\s+/g, ' ').trim();

export async function extraerPlanPdf(bytes) {
  try {
    const objs = objetos(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    const mapas = new Map();
    const paginas = [];
    const visitadas = new Set();
    const recorrer = (n) => {
      const o = objs.get(n);
      if (!o || visitadas.has(n)) return;
      visitadas.add(n);
      if (/\/Type\s*\/Pages\b/.test(o.dict)) {
        const k = /\/Kids\s*\[([^\]]*)\]/.exec(o.dict);
        if (k) for (const m of k[1].matchAll(/(\d+)\s+0\s+R/g)) recorrer(Number(m[1]));
      } else if (/\/Type\s*\/Page\b/.test(o.dict)) paginas.push(o);
    };
    for (const [n, o] of objs) if (/\/Type\s*\/Pages\b/.test(o.dict) && !/\/Parent\b/.test(o.dict)) recorrer(n);

    let cols = null;
    const filas = [];
    let terminado = false;
    for (const p of paginas) {
      const fuentes = new Map();
      let recursos = p.dict;
      const rr = ref(p.dict, 'Resources');
      if (rr && objs.has(rr)) recursos = objs.get(rr).dict;
      let fd = '';
      const fr = ref(recursos, 'Font');
      if (fr && objs.has(fr)) fd = objs.get(fr).dict;
      else { const fm = /\/Font\s*<<([\s\S]*?)>>/.exec(recursos); if (fm) fd = fm[1]; }
      for (const f of fd.matchAll(/\/(\w+)\s+(\d+)\s+0\s+R/g)) {
        const fn = Number(f[2]);
        if (!mapas.has(fn)) {
          const u = ref(objs.get(fn) && objs.get(fn).dict, 'ToUnicode');
          mapas.set(fn, cmap(u ? await decodificar(objs.get(u)) : ''));
        }
        fuentes.set(f[1], mapas.get(fn));
      }
      const contenido = await decodificar(objs.get(ref(p.dict, 'Contents')));
      const frag = [];
      let fuente = null, actual = null;
      const tr = new RegExp(NUM + '\\s+' + NUM + '\\s+' + NUM + '\\s+' + NUM + '\\s+' + NUM + '\\s+' + NUM + '\\s+Tm|\\/(\\w+)\\s+[\\d.]+\\s+Tf|<([0-9a-fA-F]+)>\\s*Tj', 'g');
      for (const t of contenido.matchAll(tr)) {
        if (t[5] != null) {
          actual = { x: Number(t[5]), y: Number(t[6]), texto: '' };
          frag.push(actual);
        } else if (t[7]) {
          fuente = fuentes.get(t[7]);
        } else if (t[8] && actual && fuente) {
          for (let i = 0; i < t[8].length; i += 4) actual.texto += fuente.get(parseInt(t[8].slice(i, i + 4), 16)) || '';
        }
      }
      for (const f of frag) f.texto = limpio(f.texto);
      const lista = frag.filter((f) => f.texto).sort((a, b) => a.y - b.y || a.x - b.x);

      let inicio = -Infinity;
      const accion = lista.find((f) => f.texto === 'Acción' && lista.some((g) => g.texto === 'Responsable' && Math.abs(g.y - f.y) < 15));
      if (accion) {
        const buscar = (nombre) => lista.find((f) => f.texto.toLowerCase().startsWith(nombre) && Math.abs(f.y - accion.y) < 15);
        const defs = [['accion', accion], ['pata', buscar('pata')], ['responsable', buscar('responsable')], ['fechas', buscar('inicio')], ['hechoCuando', buscar('hecho cuando')]];
        if (defs.every(([, f]) => f)) {
          cols = defs.map(([campo, f]) => ({ campo, x: f.x - 4 }));
          inicio = accion.y + 3;
          if (!filas.length) {
            const primera = lista.find((f) => f.y > accion.y + 3 && f.x < cols[0].x && f.texto === '1');
            if (primera) inicio = primera.y - 2;
          }
        }
      }
      if (!cols) continue;
      for (const f of lista) {
        if (f.y < inicio) continue;
        if (/^AdmiraNeXT\s*·\s*#ideaIA/i.test(f.texto)) break;
        if (f.x < cols[0].x) {
          if (/^\d+$/.test(f.texto) && Number(f.texto) === filas.length + 1) {
            filas.push({ accion: '', pata: '', responsable: '', fechas: '', hechoCuando: '' });
            continue;
          }
          if (filas.length) { terminado = true; break; }
          continue;
        }
        if (!filas.length) continue;
        let c = cols[0];
        for (const col of cols) if (f.x >= col.x) c = col;
        const fila = filas[filas.length - 1];
        fila[c.campo] = limpio(fila[c.campo] + ' ' + f.texto);
      }
      if (terminado) break;
    }
    const fecha = (s) => limpio(s).replace(/-\s+/g, '-');
    return filas.filter((f) => f.accion).map((f) => {
      const fechas = f.fechas.split('→').map(fecha);
      return { accion: f.accion, pata: f.pata, responsable: f.responsable, desde: fechas[0] || '', hasta: fechas[1] || '', hechoCuando: f.hechoCuando };
    });
  } catch (_) {
    return [];
  }
}
