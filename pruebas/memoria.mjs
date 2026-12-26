// Memoria real al recorrer eras: gráfica (se cuenta cada textura y búfer que se crea y se borra) y navegador (memoria de datos).
// Uso: node pruebas/memoria.mjs [--dias 1,6,11] [--url http://127.0.0.1:4195] [--calidad alta]     (salta de un día al siguiente sin recargar)
// Cada salto de era tarda ~20 s aquí. Sin --url usa el build de rendimiento.mjs (puerto 4192).
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const args = process.argv.slice(2), op = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const DIAS = op('dias', '1,6,11').split(',').map(Number), URL_ = op('url', 'http://127.0.0.1:4192'), CAL = op('calidad', 'alta');

const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--js-flags=--expose-gc'] });
const pag = await nav.newPage({ viewport: { width: 480, height: 270 } });
pag.on('pageerror', (e) => console.log('ERROR', e.message));
pag.on('console', (m) => m.type() === 'error' && console.log('ERROR', m.text().slice(0, 200)));
await pag.addInitScript(() => {
  const G = WebGL2RenderingContext.prototype, B = { 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8229: 1, 0x81A6: 4, 0x81A5: 2, 0x88F0: 4, 0x8C3A: 4 };
  const tam = new WeakMap(); const M = (window.__mem = { tex: 0, buf: 0, subidas: 0, lienzos: [] });
  let act = null; const vinc = {};
  const env = (n, f) => { const o = G[n]; G[n] = function (...a) { f.apply(this, a); return o.apply(this, a); }; };
  env('bindTexture', (t, x) => { act = x; });
  env('texStorage2D', (t, niv, fmt, w, h) => { let b = 0; for (let i = 0; i < niv; i++) b += Math.max(1, w >> i) * Math.max(1, h >> i) * (B[fmt] ?? 4); if (act) { tam.set(act, b); M.tex += b; } });
  env('texSubImage2D', () => { M.subidas++; });
  env('deleteTexture', (x) => { if (x && tam.has(x)) { M.tex -= tam.get(x); tam.delete(x); } });
  env('bindBuffer', (t, x) => { vinc[t] = x; });
  env('bufferData', (t, d) => { const x = vinc[t], n = typeof d === 'number' ? d : d?.byteLength ?? 0; if (x) { M.buf += n - (tam.get(x) ?? 0); tam.set(x, n); } });
  env('deleteBuffer', (x) => { if (x && tam.has(x)) { M.buf -= tam.get(x); tam.delete(x); } });
  const ce = Document.prototype.createElement; Document.prototype.createElement = function (n, ...r) { const e = ce.call(this, n, ...r); if (String(n).toLowerCase() === 'canvas') M.lienzos.push(new WeakRef(e)); return e; };
});
const cdp = await pag.context().newCDPSession(pag);
const medir = async (etq) => {
  await pag.evaluate(async () => { window.gc?.(); await new Promise((r) => setTimeout(r, 300)); window.gc?.(); });
  const h = await cdp.send('Runtime.getHeapUsage');
  const m = await pag.evaluate(() => {
    const vistos = new Set(); let datos = 0, geo = 0;
    const suma = (a) => { if (!a || vistos.has(a)) return 0; vistos.add(a); return a.byteLength; };
    juego.render.escena.traverse((o) => { const g = o.geometry; if (g) { for (const a of Object.values(g.attributes)) geo += suma((a.array ?? a.data?.array)?.buffer); geo += suma(g.index?.array.buffer); } });
    let lz = 0; for (const r of __mem.lienzos) { const c = r.deref(); if (c) lz += c.width * c.height * 4; }
    return { tex: __mem.tex, buf: __mem.buf, subidas: __mem.subidas, lz, geo, n: juego.render.renderer.info.memory.textures };
  });
  const mb = (x) => String(Math.round((x ?? 0) / 1048576)).padStart(4);
  console.log(`${etq.padEnd(10)} gráfica: texturas ${mb(m.tex)} (${m.n}) búferes ${mb(m.buf)} · navegador: datos ${mb(h.backingStorageSize)} (geometría ${mb(m.geo)}) objetos ${mb(h.usedSize)} lienzos ${mb(m.lz)} MB · subidas ${m.subidas}`);
};
await pag.goto(`${URL_}/?auto=1&dia=${DIAS[0]}&rol=soldado&calidad=${CAL}&dios=1&semilla=11&sinui=1`);
await pag.waitForFunction(() => window.juego?.estado?.fase === 'jugando', null, { timeout: 90000, polling: 200 });
await medir('día ' + DIAS[0]);
for (const d of DIAS.slice(1)) {
  await pag.evaluate((d) => { juego.director.saltarA(d); }, d);
  await pag.waitForFunction((d) => juego.estado.dia === d && juego.estado.fase === 'jugando' && !juego.render.transicionActiva, d, { timeout: 90000, polling: 200 });
  await medir('día ' + d);
}
await nav.close();
