// Prueba automática de atascos (objetivo 2.1): el jugador recorre muros, esquinas, objetos y pasillos de los 6 mapas por
// entrada simulada y se mide cuántas veces se queda clavado, tiembla o atraviesa; además compara cajas de choque y dibujo.
// Uso: node pruebas/atascos.mjs [--dias 1,6,11,16,21,26] [--puerto 4184] [--construir] [--json salida.json] [--cuerpos 160] [--rutas 14]
// Sin dibujar (render anulado), con dios=1 y sin choque con zombis. Código de salida 1 si hay atascos o atravesamientos.
// La lógica en página está en pruebas/atascos-pagina.js.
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
const PUERTO = +op('puerto', process.env.PUERTO || 4184);
const DIAS = op('dias') ? op('dias').split(',').map(Number) : [1, 6, 11, 16, 21, 26];
const dir = `/tmp/era-z-foto-${PUERTO}`, sello = path.join(dir, '.sello');
const hayCambios = () => !fs.existsSync(sello) || !!spawnSync('find', ['src', 'public', 'index.html', 'pruebas/atascos-pagina.js', '-newer', sello, '-print', '-quit'], { cwd: RAIZ, encoding: 'utf8' }).stdout.trim();
const vivo = async () => { try { await fetch(`http://127.0.0.1:${PUERTO}/`); return true; } catch { return false; } };
if (args.includes('--construir') || hayCambios()) {
  console.error(`[atascos] construyendo build aislado en ${dir}…`);
  spawnSync('pkill', ['-f', `vite preview --outDir ${dir}`]);
  fs.rmSync(dir, { recursive: true, force: true });
  const b = spawnSync('npx', ['vite', 'build', '--outDir', dir, '--emptyOutDir'], { cwd: RAIZ, encoding: 'utf8' });
  if (b.status !== 0) { console.error('el build falló:\n' + (b.stdout + b.stderr).slice(-600)); process.exit(2); }
  fs.cpSync(path.join(RAIZ, 'pruebas'), path.join(dir, 'pruebas'), { recursive: true });
  fs.writeFileSync(sello, '');
}
if (!(await vivo())) {
  const out = fs.openSync(dir + '.log', 'a');
  spawn('npx', ['vite', 'preview', '--outDir', dir, '--port', String(PUERTO), '--strictPort', '--host', '127.0.0.1'], { cwd: RAIZ, detached: true, stdio: ['ignore', out, out] }).unref();
  for (let i = 0; i < 40 && !(await vivo()); i++) await new Promise(r => setTimeout(r, 500));
}
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox'] });
const filas = [];
for (const dia of DIAS) {
  const pag = await nav.newPage({ viewport: { width: 640, height: 360 } });
  const errores = [];
  pag.on('pageerror', (e) => errores.push(e.message));
  await pag.goto(`http://127.0.0.1:${PUERTO}/?auto=1&dia=${dia}&rol=soldado&dios=1&sinui=1&semilla=11`, { waitUntil: 'load', timeout: 60000 });
  await pag.waitForTimeout(8000);
  const o = { maxCuerpos: +op('cuerpos', 160), rutas: +op('rutas', 14) };
  let r;
  try { r = await pag.evaluate(`import('/pruebas/atascos-pagina.js').then(m => m.medir(${JSON.stringify(o)}))`); }
  catch (e) { r = { mapa: 'día ' + dia, error: e.message }; }
  r.dia = dia; r.erroresPagina = errores.slice(0, 3);
  filas.push(r); await pag.close();
}
await nav.close();
const f = (n) => String(n ?? '-').padStart(5);
console.log('\nmapa                      | muros a/t/n | esquinas a/t/n | rutas a/t llegan/n | huecos a/t llegan/n | túnel | bajar d/n | aire m2 (grp) | atraviesa m2 (grp)');
let malo = 0;
for (const r of filas) {
  if (r.error) { console.log(`${r.mapa}: ERROR ${r.error}`); malo++; continue; }
  const m = r.muros, e = r.esquinas, u = r.rutas, d = r.dibujo;
  console.log(`${r.mapa.padEnd(25)} | ${f(m.atascos)}${f(m.temblores)}${f(m.carreras)} | ${f(e.atascos)}${f(e.temblores)}${f(e.carreras)}    | ${f(u.atascos)}${f(u.temblores)} ${f(u.llegadas)}/${f(u.carreras)}   | ${f(r.huecos.atascos)}${f(r.huecos.temblores)} ${f(r.huecos.llegadas)}/${f(r.huecos.probados)}   | ${f(r.tunel.atraviesa)}/${f(r.tunel.pruebas)} | ${f(r.bajadas.dentro)}/${f(r.bajadas.pruebas)} | ${f(d.aire.m2)} (${d.aire.grupos}) | ${f(d.atraviesa.m2)} (${d.atraviesa.grupos})`);
  malo += r.bajadas.dentro + m.atascos + e.atascos + u.atascos + r.huecos.atascos + r.tunel.atraviesa;
}
if (op('json')) fs.writeFileSync(op('json'), JSON.stringify(filas, null, 1));
if (args.includes('--detalle')) for (const r of filas) if (!r.error) console.log(JSON.stringify({ mapa: r.mapa, muros: r.muros.detalle, esquinas: r.esquinas.detalle, rutas: r.rutas.detalle, huecos: r.huecos.detalle, tunel: r.tunel.detalle, bajadas: r.bajadas.detalle, aire: r.dibujo.aire.peores, atraviesa: r.dibujo.atraviesa.peores }));
process.exit(malo ? 1 : 0);
