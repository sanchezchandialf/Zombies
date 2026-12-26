// Banco de regresión visual de ERA Z: una escena determinista por era, comparada con una referencia.
// Uso: node pruebas/regresion.mjs [--dias 1,11] [--aceptar] [--puerto 4190] [--perturbar "js"] [--pasos 90]
//   (sin opciones)  captura las 6 eras → pruebas/regresion/actual/, compara con referencia/, escribe informe.html
//   --aceptar       promueve actual → referencia (con las eras indicadas en --dias, o todas)
//   --perturbar js  ejecuta js en la página justo antes de la foto final (para probar que detecta cambios)
// Código de salida: 0 todo verde/amarillo · 1 alguna era en rojo · 3 faltan referencias (y nada en rojo).
// Determinismo: Math.random sembrado, performance.now/Date.now/requestAnimationFrame falsos y dirigidos a mano
// (paso fijo de 1/30 s), build aislado en /tmp (no se recarga al guardar), cámara sobre el jugador (dios, sin bot).
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const op = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const flag = (n) => args.includes('--' + n);
const PUERTO = +(op('puerto', process.env.PUERTO || 4190));
const TODAS = [1, 6, 11, 16, 21, 26];
const NOMBRES = { 1: '1800', 6: '1850', 11: '1900', 16: '1950', 21: '2000', 26: '2050' };
const DIAS = op('dias') ? op('dias').split(',').map(Number) : TODAS;
const PASOS = +op('pasos', 90);          // pasos de 1/30 s tras empezar la partida (3 s de simulación)
const HORA = +op('hora', 0.2);            // hora del día fija (0 amanecer · 0.25 mediodía · 0.5 atardecer)
const PERTURBAR = op('perturbar', process.env.PERTURBAR || '');
const D = path.join(RAIZ, 'pruebas/regresion');
const REF = path.join(D, 'referencia'), ACT = path.join(D, 'actual');
fs.mkdirSync(REF, { recursive: true }); fs.mkdirSync(ACT, { recursive: true });

// Umbrales [amarillo, rojo]. Ruido medido entre ejecuciones: 0 en casi todo; hasta media 0,3 · lum 0,7 % en el día 11.
const UMBRAL = {
  pct: [0.5, 2],          // % de píxeles que cambian más de PIX niveles
  media: [0.8, 2],      // diferencia media absoluta (0-255)
  lum: [2, 5],           // variación relativa de luminancia media (%)
  contraste: [4, 10],     // variación relativa de la desviación de luminancia (%)
  sat: [5, 12],          // variación relativa de la saturación media (%)
  render: [20, 60],       // subida de draw calls / triángulos / programas (%)
};
const PIX = 24;

// ── build aislado (mismo esquema que foto-aislada.sh) ───────────────────────────────────────────────────────────
const dir = `/tmp/era-z-foto-${PUERTO}`, sello = path.join(dir, '.sello');
function hayCambios() {
  if (!fs.existsSync(sello)) return true;
  const r = spawnSync('find', ['src', 'public', 'index.html', '-newer', sello, '-print', '-quit'], { cwd: RAIZ, encoding: 'utf8' });
  return !!r.stdout.trim();
}
async function servidorVivo() { try { await fetch(`http://127.0.0.1:${PUERTO}/`); return true; } catch { return false; } }
if (flag('construir') || hayCambios()) {
  console.log(`[regresion] construyendo build aislado en ${dir}…`);
  spawnSync('pkill', ['-f', `vite preview --outDir ${dir}`]);
  fs.rmSync(dir, { recursive: true, force: true });
  const b = spawnSync('npx', ['vite', 'build', '--config', 'pruebas/regresion.vite.mjs', '--outDir', dir, '--emptyOutDir'], { cwd: RAIZ, encoding: 'utf8' });
  if (b.status !== 0) { console.error('[regresion] el build falló:\n' + (b.stdout + b.stderr).slice(-600)); process.exit(2); }
  fs.cpSync(path.join(RAIZ, 'pruebas'), path.join(dir, 'pruebas'), { recursive: true });
  fs.writeFileSync(sello, '');
}
if (!(await servidorVivo())) {
  const out = fs.openSync(dir + '.log', 'a');
  spawn('npx', ['vite', 'preview', '--outDir', dir, '--port', String(PUERTO), '--strictPort', '--host', '127.0.0.1'], { cwd: RAIZ, detached: true, stdio: ['ignore', out, out] }).unref();
  for (let i = 0; i < 40 && !(await servidorVivo()); i++) await new Promise(r => setTimeout(r, 500));
}

// ── script de determinismo (se inyecta antes que el juego) ─────────────────────────────────────────────────────────
const INIT = `(() => {
  let s = 0x9e3779b9 >>> 0;
  Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // Chromium inventa un movimiento de ratón en (0,0) al alternar entre páginas: el jugador giraría hacia la esquina.
  for (const t of ['mousemove', 'pointermove', 'mouseover', 'mouseenter', 'pointerenter']) window.addEventListener(t, (e) => e.stopImmediatePropagation(), true);
  let reloj = 1000;
  performance.now = () => reloj; Date.now = () => 1.7e12 + reloj;
  let cola = [];
  window.requestAnimationFrame = (f) => { cola.push(f); return cola.length; };
  window.cancelAnimationFrame = () => {};
  window.__sembrar = () => { s = 0x9e3779b9 >>> 0; };
  window.__fijar = (ms) => { reloj = ms; };
  window.__bombear = (n, ms) => { for (let i = 0; i < n; i++) { reloj += ms; const c = cola; cola = []; for (const f of c) { try { f(reloj); } catch (e) { console.error(e); } } } return cola.length; };
})();`;

async function capturar(nav, dia, perturbar) {
  const pag = await nav.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errores = [];
  pag.on('pageerror', (e) => errores.push(String(e.message).slice(0, 200)));
  pag.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 200)); });
  await pag.addInitScript(INIT);
  await pag.goto(`http://127.0.0.1:${PUERTO}/?auto=1&dia=${dia}&rol=soldado&calidad=alta&dios=1&semilla=11&sinui=1&hora=${HORA}`, { waitUntil: 'load', timeout: 60000 });
  // Fase de carga: se bombea con reloj falso hasta que la partida está en marcha (render apagado: solo importa el estado).
  const ok = await pag.evaluate(async ({ PASOS }) => {
    const dormir = (ms) => new Promise(r => setTimeout(r, ms));
    let real = 0;
    while (!(window.juego && window.juego.render && window.juego.estado.fase === 'jugando')) {
      window.__bombear(1, 1000 / 30); await dormir(20); if (++real > 3000) return 'timeout';
    }
    const J = window.juego, R = J.render.renderer, dib = R.render; R.render = () => {};
    // Reloj y tiempo de simulación absolutos: el nº de cuadros de carga (variable) no afecta al resultado.
    // El azar también: durante la carga pasa un nº variable de cuadros (texturas en trabajadores, compilación en paralelo).
    window.__sembrar(); window.__fijar(1e6); J._ultimo = 1e6;
    J.tiempo.ahora = J.tiempo.real = 60; J.render.camaraJuego.reiniciarBalanceo?.();
    window.__bombear(PASOS, 1000 / 30);
    J.detener(); for (let i = 0; i < 240; i++) J.render.actualizar();   // la cámara y la luz terminan de asentarse
    R.render = dib;
    return 'ok';
  }, { PASOS });
  if (ok !== 'ok') throw new Error('la partida no arrancó: ' + ok);
  const info = await pag.evaluate(async ({ perturbar }) => {
    const j = window.juego, R = j.render.renderer;
    j.detener();
    if (perturbar) (0, eval)(perturbar);
    R.info.autoReset = false; R.info.reset();
    j.avanzar(1 / 30); R.getContext().finish();
    await new Promise(r => setTimeout(r, 300));
    return { calls: R.info.render.calls, tris: R.info.render.triangles, programas: R.info.programs?.length ?? 0,
      hora: +j.render.hora.toFixed(3), zombis: j.zombis.length, sub: j.oleadas?.sub, t: +j.tiempo.ahora.toFixed(2) };
  }, { perturbar });
  const ruta = path.join(ACT, `dia-${dia}.png`);
  await pag.screenshot({ path: ruta });
  await pag.close();
  return { ruta, info, errores };
}

// ── comparación en una página de Chromium (canvas) ─────────────────────────────────────────────────────────────────
const FN_METRICAS = `async ({ a, b, PIX }) => {
  const cargar = (u) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u; });
  const dat = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
  const glob = (d) => { let sl = 0, sl2 = 0, ss = 0; const n = d.data.length / 4;
    for (let i = 0; i < d.data.length; i += 4) { const r = d.data[i], g = d.data[i + 1], bb = d.data[i + 2]; const l = 0.2126 * r + 0.7152 * g + 0.0722 * bb; sl += l; sl2 += l * l; const mx = Math.max(r, g, bb), mn = Math.min(r, g, bb); ss += mx ? (mx - mn) / mx : 0; }
    const m = sl / n; return { lum: m, contraste: Math.sqrt(Math.max(0, sl2 / n - m * m)), sat: ss / n * 100 }; };
  const A = a ? dat(await cargar(a)) : null, B = dat(await cargar(b));
  const gB = glob(B);
  if (!A) return { glob: gB, diff: null };
  const gA = glob(A);
  const n = B.data.length / 4; let cambian = 0, suma = 0; const out = new ImageData(B.width, B.height);
  for (let i = 0; i < B.data.length; i += 4) {
    const dr = Math.abs(A.data[i] - B.data[i]), dg = Math.abs(A.data[i + 1] - B.data[i + 1]), db = Math.abs(A.data[i + 2] - B.data[i + 2]);
    const mx = Math.max(dr, dg, db); suma += (dr + dg + db) / 3; if (mx > PIX) cambian++;
    const g = (0.2126 * B.data[i] + 0.7152 * B.data[i + 1] + 0.0722 * B.data[i + 2]) * 0.25;
    if (mx > PIX) { out.data[i] = 255; out.data[i + 1] = 40; out.data[i + 2] = 40; }
    else { const v = Math.min(255, mx * 10); out.data[i] = g + v * 0.4; out.data[i + 1] = g + v * 0.4; out.data[i + 2] = g + v; }
    out.data[i + 3] = 255;
  }
  const c = document.createElement('canvas'); c.width = B.width; c.height = B.height; c.getContext('2d').putImageData(out, 0, 0);
  return { glob: gB, ref: gA, pct: cambian / n * 100, media: suma / n, diff: c.toDataURL('image/png') };
}`;
const b64 = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const rel = (a, b) => a ? Math.abs(b - a) / a * 100 : 0;
const nivel = (v, [y, r]) => v >= r ? 2 : v >= y ? 1 : 0;
const ETQ = ['verde', 'amarillo', 'rojo'];

const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox'] });
const util = await nav.newPage();
await util.goto('about:blank');

// ── modo aceptar ───────────────────────────────────────────────────────────────────────────────────────────────────
const rutaJson = path.join(D, 'actual/actual.json'), rutaRefJson = path.join(D, 'referencia.json');
const leer = (f) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
if (flag('aceptar')) {
  const act = leer(rutaJson), ref = leer(rutaRefJson); let n = 0;
  for (const d of DIAS) {
    const f = path.join(ACT, `dia-${d}.png`);
    if (!fs.existsSync(f) || !act[d]) { console.log(`[regresion] dia ${d}: no hay captura actual que aceptar`); continue; }
    fs.copyFileSync(f, path.join(REF, `dia-${d}.png`)); ref[d] = act[d]; n++;
  }
  fs.writeFileSync(rutaRefJson, JSON.stringify(ref, null, 1));
  console.log(`[regresion] ${n} era(s) aceptadas como referencia`);
  await nav.close(); process.exit(0);
}

// ── pasada ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const refJson = leer(rutaRefJson), actJson = leer(rutaJson), filas = [];
const T0 = Date.now();
async function pasada(dia) {
  const t0 = Date.now();
  let cap;
  try { cap = await capturar(nav, dia, PERTURBAR); }
  catch (e) { console.log(`[regresion] dia ${dia}: ERROR ${e.message}`); filas.push({ dia, error: e.message, nivel: 2 }); return; }
  const fref = path.join(REF, `dia-${dia}.png`), hayRef = fs.existsSync(fref) && refJson[dia];
  const m = await util.evaluate(new Function("return " + FN_METRICAS)(), { a: hayRef ? b64(fref) : null, b: b64(cap.ruta), PIX });
  if (m.diff) fs.writeFileSync(path.join(ACT, `dia-${dia}-diff.png`), Buffer.from(m.diff.split(',')[1], 'base64'));
  const fila = { dia, ruta: cap.ruta, info: cap.info, errores: cap.errores, glob: m.glob, tiempo: +((Date.now() - t0) / 1000).toFixed(1) };
  actJson[dia] = { glob: m.glob, render: cap.info };
  if (hayRef) {
    const r = refJson[dia];
    const rr = (k) => rel(r.render?.[k], cap.info[k]), sube = (k) => r.render?.[k] ? (cap.info[k] - r.render[k]) / r.render[k] * 100 : 0;
    fila.m = { pct: m.pct, media: m.media, lum: rel(r.glob.lum, m.glob.lum), contraste: rel(r.glob.contraste, m.glob.contraste), sat: rel(r.glob.sat, m.glob.sat),
      calls: sube('calls'), tris: sube('tris'), programas: sube('programas') };
    void rr;
    fila.niv = { pct: nivel(fila.m.pct, UMBRAL.pct), media: nivel(fila.m.media, UMBRAL.media), lum: nivel(fila.m.lum, UMBRAL.lum), contraste: nivel(fila.m.contraste, UMBRAL.contraste),
      sat: nivel(fila.m.sat, UMBRAL.sat), calls: nivel(fila.m.calls, UMBRAL.render), tris: nivel(fila.m.tris, UMBRAL.render), programas: nivel(fila.m.programas, UMBRAL.render) };
    fila.nivel = Math.max(...Object.values(fila.niv));
  } else fila.nivel = -1; // sin referencia
  filas.push(fila);
  const mm = fila.m;
  console.log(`[regresion] dia ${dia} (${NOMBRES[dia]}) ${fila.tiempo}s · ` + (mm ? `${ETQ[fila.nivel].toUpperCase()}  px>${PIX}: ${mm.pct.toFixed(2)}%  media: ${mm.media.toFixed(2)}  lum: ${mm.lum.toFixed(1)}%  contr: ${mm.contraste.toFixed(1)}%  sat: ${mm.sat.toFixed(1)}%  calls/tris/prog: ${mm.calls.toFixed(0)}/${mm.tris.toFixed(0)}/${mm.programas.toFixed(0)}%` : 'sin referencia (usa --aceptar)'));
  if (cap.errores.length) console.log('   errores de página:', cap.errores.slice(0, 3).join(' | '));
}
// De dos en dos: el reloj es falso, así que ir más despacio no cambia la imagen.
const pendientes = [...DIAS];
await Promise.all([0, 1].map(async () => { while (pendientes.length) await pasada(pendientes.shift()); }));
filas.sort((a, b) => a.dia - b.dia);
fs.writeFileSync(rutaJson, JSON.stringify(actJson, null, 1));

// ── informe HTML ───────────────────────────────────────────────────────────────────────────────────────────────────
const COL = { '-1': '#888', 0: '#2e9e4f', 1: '#d9a400', 2: '#d23b3b' };
const fmt = (v, d = 2) => v == null ? '-' : v.toFixed(d);
const celda = (v, niv, d = 2, suf = '') => `<td style="background:${COL[niv ?? -1]};color:#fff">${fmt(v, d)}${suf}</td>`;
let html = `<!doctype html><meta charset="utf-8"><title>Regresión visual ERA Z</title><style>body{font:14px sans-serif;background:#161616;color:#ddd;margin:20px}
table{border-collapse:collapse;margin:8px 0 24px}td,th{border:1px solid #444;padding:4px 8px;text-align:right}.im{display:flex;gap:6px}.im figure{margin:0}.im img{width:420px;border:1px solid #444}
figcaption{font-size:12px;color:#aaa}h2{margin:18px 0 4px}</style><h1>Regresión visual ERA Z</h1><p>${new Date().toISOString()} · umbral de píxel ${PIX}/255 · hora ${HORA} · ${PASOS} pasos${PERTURBAR ? ' · <b>PERTURBADO: ' + PERTURBAR.replace(/</g, '&lt;') + '</b>' : ''}</p>
<table><tr><th>Era</th><th>Estado</th><th>% px</th><th>media</th><th>Δ lum %</th><th>Δ contraste %</th><th>Δ sat %</th><th>draw calls</th><th>triángulos</th><th>programas</th><th>lum</th><th>contr</th><th>sat</th></tr>`;
for (const f of filas) {
  if (f.error) { html += `<tr><td>${f.dia}</td><td colspan=12 style="background:${COL[2]};color:#fff">ERROR: ${f.error}</td></tr>`; continue; }
  const n = f.niv || {}, m = f.m;
  html += `<tr><td>${f.dia} · ${NOMBRES[f.dia]}</td><td style="background:${COL[f.nivel]};color:#fff">${f.nivel < 0 ? 'sin referencia' : ETQ[f.nivel]}</td>` +
    (m ? celda(m.pct, n.pct) + celda(m.media, n.media) + celda(m.lum, n.lum, 1) + celda(m.contraste, n.contraste, 1) + celda(m.sat, n.sat, 1) +
      `<td style="background:${COL[n.calls]};color:#fff">${f.info.calls} (${m.calls >= 0 ? '+' : ''}${m.calls.toFixed(0)}%)</td><td style="background:${COL[n.tris]};color:#fff">${f.info.tris} (${m.tris >= 0 ? '+' : ''}${m.tris.toFixed(0)}%)</td><td style="background:${COL[n.programas]};color:#fff">${f.info.programas} (${m.programas >= 0 ? '+' : ''}${m.programas.toFixed(0)}%)</td>`
      : '<td colspan=8>-</td>') +
    `<td>${fmt(f.glob.lum, 1)}</td><td>${fmt(f.glob.contraste, 1)}</td><td>${fmt(f.glob.sat, 1)}</td></tr>`;
}
html += '</table>';
for (const f of filas) {
  if (f.error) continue;
  const rutaR = `referencia/dia-${f.dia}.png`, existeR = fs.existsSync(path.join(REF, `dia-${f.dia}.png`));
  html += `<h2>Día ${f.dia} · ${NOMBRES[f.dia]}</h2><div class="im">` +
    `<figure>${existeR ? `<img src="${rutaR}">` : '(sin referencia)'}<figcaption>referencia</figcaption></figure>` +
    `<figure><img src="actual/dia-${f.dia}.png"><figcaption>actual</figcaption></figure>` +
    `<figure>${f.m ? `<img src="actual/dia-${f.dia}-diff.png">` : ''}<figcaption>diferencia (rojo = cambia más de ${PIX})</figcaption></figure></div>`;
}
fs.writeFileSync(path.join(D, 'informe.html'), html);
await nav.close();

const rojo = filas.some(f => f.nivel === 2), sinRef = filas.some(f => f.nivel === -1);
console.log(`[regresion] ${filas.length} era(s) en ${((Date.now() - T0) / 1000).toFixed(0)} s · informe: pruebas/regresion/informe.html · ${rojo ? 'ROJO' : sinRef ? 'faltan referencias' : 'OK'}`);
process.exit(rojo ? 1 : sinRef ? 3 : 0);
