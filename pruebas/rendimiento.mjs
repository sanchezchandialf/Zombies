// Banco de rendimiento de ERA Z: dónde se va el tiempo de cada cuadro, con la horda en pantalla.
// Uso: node pruebas/rendimiento.mjs [--dias 1,11,26] [--segundos 45] [--ab] [--json salida.json] [--puerto 4192]
//   (sin --ab)  carga · CPU por sistema · dibujado por pasada (principal/sombras) · mallas más caras · memoria
//   --ab        además, tiempo de cuadro apagando una cosa cada vez (sombras, AO, MSAA, luces…): qué cuesta cada una
//   --previa js código a ejecutar en la página antes de medir (para probar una optimización sin tocar src/)
// Qué es fiable: llamadas, triángulos, memoria y CPU por sistema. Los ms de --ab son de un render por SOFTWARE
// (SwiftShader): sirven para comparar entre sí, NO son los FPS de un ordenador con tarjeta gráfica.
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
const PUERTO = +op('puerto', process.env.PUERTO || 4192);
const DIAS = op('dias', '1,11,26').split(',').map(Number);
const SEG = +op('segundos', 45);
const PREVIA = op('previa', '');

// ── build aislado (mismo esquema que foto-aislada.sh y regresion.mjs) ──────────────────────────────────────────────
const dir = `/tmp/era-z-foto-${PUERTO}`, sello = path.join(dir, '.sello');
const vivo = async () => { try { await fetch(`http://127.0.0.1:${PUERTO}/`); return true; } catch { return false; } };
const cambios = () => !fs.existsSync(sello) || !!spawnSync('find', ['src', 'public', 'index.html', 'pruebas/bot.js', '-newer', sello, '-print', '-quit'], { cwd: RAIZ, encoding: 'utf8' }).stdout.trim();
if (flag('construir') || cambios()) {
  spawnSync('pkill', ['-f', `vite preview --outDir ${dir}`]);
  fs.rmSync(dir, { recursive: true, force: true });
  const b = spawnSync('npx', ['vite', 'build', '--outDir', dir, '--emptyOutDir'], { cwd: RAIZ, encoding: 'utf8' });
  if (b.status !== 0) { console.error('[rendimiento] el build falló:\n' + (b.stdout + b.stderr).slice(-600)); process.exit(2); }
  fs.cpSync(path.join(RAIZ, 'pruebas'), path.join(dir, 'pruebas'), { recursive: true });
  fs.writeFileSync(sello, '');
}
if (!(await vivo())) {
  const out = fs.openSync(dir + '.log', 'a');
  spawn('npx', ['vite', 'preview', '--outDir', dir, '--port', String(PUERTO), '--strictPort', '--host', '127.0.0.1'], { cwd: RAIZ, detached: true, stdio: ['ignore', out, out] }).unref();
  for (let i = 0; i < 40 && !(await vivo()); i++) await new Promise((r) => setTimeout(r, 500));
}

const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--enable-precise-memory-info'] });
const total = {};
for (const dia of DIAS) {
  const pag = await nav.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errores = []; pag.on('pageerror', (e) => errores.push(e.message));
  const t0 = Date.now();
  await pag.goto(`http://127.0.0.1:${PUERTO}/?auto=1&dia=${dia}&rol=soldado&calidad=alta&dios=1&semilla=11&sinui=0`, { waitUntil: 'load', timeout: 60000 });
  await pag.waitForFunction(() => window.juego?.escenarios?.actual && window.juego.estado.fase === 'jugando', null, { timeout: 90000, polling: 100 });
  const cargaMs = Date.now() - t0;
  const r = await pag.evaluate(async ({ SEG, PREVIA, AB }) => {
    const J = window.juego, R = J.render.renderer, gl = R.getContext();
    const bot = await import('/pruebas/bot.js');
    await bot.correr({ segundos: SEG, pasivo: true });   // la horda llega y rodea al jugador
    J.detener();
    if (PREVIA) { (0, eval)(PREVIA); J.avanzar(1 / 60); }
    const red = (x, n = 2) => +x.toFixed(n);
    const px = new Uint8Array(4), fin = () => { R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    const res = { zombis: J.zombis.filter((z) => z.vivo).length, cuerpos: J.fisica.estaticos?.length };

    // 1) CPU por sistema (sin dibujar: solo JavaScript del juego)
    const dib = R.render; R.render = () => {};
    const ac = {}, orig = {};
    for (const s of J._orden) { if (!s.sis.actualizar) continue; const f = s.sis.actualizar; orig[s.nombre] = [s.sis, f]; s.sis.actualizar = function (dt) { const a = performance.now(); const v = f.call(this, dt); ac[s.nombre] = (ac[s.nombre] || 0) + performance.now() - a; return v; }; }
    const N = 180, cu = [];
    for (let i = 0; i < N; i++) { const a = performance.now(); J.avanzar(1 / 60); cu.push(performance.now() - a); }
    cu.sort((a, b) => a - b);
    res.cpu = { media: red(cu.reduce((a, b) => a + b) / N), p95: red(cu[Math.floor(N * 0.95)]), peor: red(cu[N - 1]), sistemas: Object.fromEntries(Object.entries(ac).map(([k, v]) => [k, red(v / N)]).sort((a, b) => b[1] - a[1]).filter((x) => x[1] >= 0.01)) };
    for (const k in orig) orig[k][0].actualizar = orig[k][1];
    R.render = dib;

    // 2) dibujado por pasada y por malla (se intercepta renderBufferDirect)
    const pas = { principal: { calls: 0, tris: 0 }, sombras: { calls: 0, tris: 0 }, post: { calls: 0, tris: 0 } }, porObj = new Map();
    const rbd = R.renderBufferDirect;
    R.renderBufferDirect = function (cam, esc, geo, mat, obj, grp) {
      const n = (geo.index ? geo.index.count : geo.attributes.position?.count ?? 0), c = Math.min(geo.drawRange.count, grp ? grp.count : n, n) / 3 * (obj.isInstancedMesh ? obj.count : geo.isInstancedBufferGeometry ? (geo.instanceCount === Infinity ? 1 : geo.instanceCount) : 1);
      const p = cam.isOrthographicCamera ? 'sombras' : cam === J.render.camara ? 'principal' : 'post';
      pas[p].calls++; pas[p].tris += c;
      if (p !== 'post') {
        let raiz = obj; while (raiz.parent && raiz.parent !== J.render.escena) raiz = raiz.parent;
        const k = (raiz.name || raiz.type) + ' › ' + (obj.name || '?') + ' · ' + (obj.material?.name || obj.material?.type || '');
        const o = porObj.get(k) || { calls: 0, tris: 0, sombra: 0, mallas: new Set() }; o.calls++; o.tris += c; if (p === 'sombras') o.sombra += c; o.mallas.add(obj.uuid); porObj.set(k, o);
      }
      return rbd.call(this, cam, esc, geo, mat, obj, grp);
    };
    J.avanzar(1 / 60);
    R.renderBufferDirect = rbd;
    res.pasadas = pas;
    const lista = [...porObj].map(([k, o]) => ({ k, calls: o.calls, tris: Math.round(o.tris), sombra: Math.round(o.sombra), mallas: o.mallas.size }));
    res.masTris = lista.slice().sort((a, b) => b.tris - a.tris).slice(0, 14);
    const porRaiz = {}; for (const o of lista) { const r0 = o.k.split(' › ')[0]; const q = porRaiz[r0] || (porRaiz[r0] = { calls: 0, tris: 0 }); q.calls += o.calls; q.tris += o.tris; }
    res.porGrupo = Object.entries(porRaiz).map(([k, v]) => ({ k, ...v })).sort((a, b) => b.calls - a.calls).slice(0, 14);

    // 3) memoria: texturas (con mips), geometría y programas
    const tex = new Map(); let nMat = new Set();
    const ver = (t) => { if (t?.isTexture && !tex.has(t.source.uuid)) { const i = t.image; const w = i?.width ?? 0, h = i?.height ?? 0; tex.set(t.source.uuid, w * h * (t.type === 1016 ? 8 : 4) * (t.generateMipmaps || t.mipmaps?.length ? 1.33 : 1)); } };
    let geoB = 0; const geos = new Set();
    J.render.escena.traverse((o) => {
      for (const m of [].concat(o.material || [])) { nMat.add(m.uuid); for (const k in m) ver(m[k]); for (const u of Object.values(m.userData?.ez || {})) ver(u.value); for (const u of Object.values(m.uniforms || {})) ver(u?.value); }
      if (o.geometry && !geos.has(o.geometry.uuid)) { geos.add(o.geometry.uuid); for (const a of Object.values(o.geometry.attributes)) geoB += (a.array?.byteLength ?? a.data?.array.byteLength ?? 0); geoB += o.geometry.index?.array.byteLength ?? 0; }
    });
    let tb = 0; for (const v of tex.values()) tb += v;
    res.memoria = { texturas: tex.size, texturasMB: red(tb / 1048576, 0), texturasSubidas: R.info.memory.textures, geometriaMB: red(geoB / 1048576, 0), geometrias: R.info.memory.geometries, materiales: nMat.size, programas: R.info.programs.length, heapMB: red((performance.memory?.usedJSHeapSize ?? 0) / 1048576, 0) };

    // 4) A/B: coste relativo de cada función (solo dibujar, misma escena)
    if (AB) {
      const medir = (n = 3) => { J.render.actualizar(); fin(); const v = []; for (let i = 0; i < n; i++) { const a = performance.now(); J.render.actualizar(); fin(); v.push(performance.now() - a); } v.sort((a, b) => a - b); return v[n >> 1]; };
      const L = J.render.luces, P = J.render.postproceso, base0 = { ...P.config };
      medir(1); J.tiempo.dtReal = 0;   // cámara y clima quietos: todas las tomas son la misma imagen
      const ab = {}, base = medir(5); ab['TODO (alta)'] = red(base, 0);
      const prob = (k, on, off) => { on(); medir(1); const v = medir(); off(); ab[k] = `${red(v, 0)} (${v <= base ? '−' : '+'}${red(Math.abs(100 * (1 - v / base)), 0)} %)`; };
      prob('sin sombras (no se recalculan)', () => { R.shadowMap.autoUpdate = false; }, () => { R.shadowMap.autoUpdate = true; });
      prob('sin AO', () => P.configurar({ ao: false }), () => P.configurar({ ao: base0.ao }));
      prob('sin MSAA', () => P.configurar({ samples: 0 }), () => P.configurar({ samples: base0.samples }));
      prob('sin bloom', () => P.configurar({ bloomNiveles: 0 }), () => P.configurar({ bloomNiveles: base0.bloomNiveles }));
      prob('0 luces puntuales', () => L.puntualesActivas(0), () => L.puntualesActivas(12));
      prob('4 luces puntuales', () => L.puntualesActivas(4), () => L.puntualesActivas(12));
      const esc = J.render.escena, horda = esc.getObjectByName('horda'), mapa = esc.getObjectByName('escenario');
      if (horda) prob('sin horda', () => { horda.visible = false; }, () => { horda.visible = true; });
      if (mapa) prob('sin mapa', () => { mapa.visible = false; }, () => { mapa.visible = true; });
      const pr = R.getPixelRatio();
      prob('resolución 75 %', () => { R.setPixelRatio(pr * 0.75); J.render.redimensionar(1280, 720); }, () => { R.setPixelRatio(pr); J.render.redimensionar(1280, 720); });
      ab['TODO (repetido)'] = red(medir(5), 0);
      res.ab = ab;
    }
    return res;
  }, { SEG, PREVIA, AB: flag('ab') });
  r.cargaMs = cargaMs; r.errores = errores.slice(0, 5);
  total[dia] = r;
  await pag.close();

  const k = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(0) + ' k' : String(Math.round(n)));
  console.log(`\n══ día ${dia} · ${r.zombis} zombis vivos · carga ${(cargaMs / 1000).toFixed(1)} s ══`);
  console.log(`CPU por cuadro: media ${r.cpu.media} ms · p95 ${r.cpu.p95} · peor ${r.cpu.peor}   ${Object.entries(r.cpu.sistemas).map(([a, b]) => a + ' ' + b).join(' · ')}`);
  for (const [p, v] of Object.entries(r.pasadas)) console.log(`${p.padEnd(10)} ${String(v.calls).padStart(5)} llamadas  ${k(v.tris).padStart(8)} triángulos`);
  console.log('memoria:', JSON.stringify(r.memoria));
  console.log('por grupo (llamadas):'); for (const o of r.porGrupo) console.log(`  ${String(o.calls).padStart(4)}  ${k(o.tris).padStart(8)}  ${o.k}`);
  console.log('más triángulos (sombra):'); for (const o of r.masTris) console.log(`  ${k(o.tris).padStart(8)} (${k(o.sombra)})  ×${o.mallas}  ${o.k}`);
  if (r.ab) { console.log('A/B en ms de render por software (solo comparar entre sí):'); for (const [a, b] of Object.entries(r.ab)) console.log(`  ${a.padEnd(32)} ${b}`); }
  if (r.errores.length) console.log('errores:', r.errores);
}
await nav.close();
if (op('json')) fs.writeFileSync(op('json'), JSON.stringify(total, null, 1));
