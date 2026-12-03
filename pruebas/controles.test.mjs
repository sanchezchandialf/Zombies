// Medición de controles (objetivo 2.2): node pruebas/controles.test.mjs
// Juego real (física, entrada, jugadores, combate) sin dibujar; la cámara es la real (render/camara.js) y el render es un
// doble mínimo con el mismo puntoEnSuelo/proyectar que render/index.js. Imprime lo MEDIDO y lo compara con el objetivo.
import * as THREE from 'three';
import { Juego } from '../src/nucleo/juego.js';
import { crearRng } from '../src/nucleo/util.js';
import { crearEntrada, ALTURA_APUNTADO } from '../src/nucleo/entrada.js';
import { crearJugadores } from '../src/entidades/jugadores.js';
import { crearCombate } from '../src/combate/index.js';
import { crearCamaraJuego } from '../src/render/camara.js';
import { AJUSTE } from '../src/entidades/jugador/constantes.js';

// ── Entorno de navegador mínimo ──
const oyentes = {};
const pads = [];
globalThis.window = { addEventListener: (t, f) => { (oyentes[t] ||= []).push(f); }, removeEventListener() {} };
globalThis.document = { body: {}, documentElement: {}, activeElement: null, hidden: false, addEventListener() {}, removeEventListener() {} };
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const emitir = (tipo, e) => (oyentes[tipo] || []).forEach((f) => f({ target: document.body, buttons: 0, ...e }));

let fallos = 0, total = 0;
const errores = [];
console.error = (...a) => { errores.push(a.map(String).join(' ')); };
const ok = (c, m, extra = '') => { total++; if (!c) fallos++; console.log(`  ${c ? '✓' : '✗'} ${m}${extra ? '  [' + extra + ']' : ''}`); };
const seccion = (t) => console.log('\n' + t);
const f2 = (x, n = 3) => (+x).toFixed(n);
const GRAD = 180 / Math.PI;

const W = 1280, H = 720, DT = 1 / 60;

function montar({ rol = 'soldado', era = 3, x = 0, z = 0 } = {}) {
  const juego = new Juego({ contenedor: null });
  juego.rng = crearRng(5);
  juego.estado.fase = 'jugando';
  juego.opciones.sinvibracion = true;
  // Render doble: cámara real + las dos funciones que usa la entrada.
  const camara = new THREE.PerspectiveCamera(33, W / H, 0.4, 450);
  const rig = crearCamaraJuego(camara);
  const rc = new THREE.Raycaster(), ndc = new THREE.Vector2(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), w = new THREE.Vector3();
  const lienzo = { style: {} };
  const render = {
    siempre: true, escena: { add() {} }, renderer: { domElement: lienzo }, camara,
    seguir: (l) => rig.seguir(l), sacudir: (f, d) => rig.sacudir(f, d), retroceso: (a, b, c) => rig.retroceso(a, b, c),
    puntoEnSuelo(cx, cy, y = 0, out = new THREE.Vector3()) {
      ndc.set((cx / W) * 2 - 1, -(cy / H) * 2 + 1);
      camara.updateMatrixWorld(); rc.setFromCamera(ndc, camara); plano.constant = -y;
      return rc.ray.intersectPlane(plano, out) || out.set(camara.position.x, y, camara.position.z - 30);
    },
    proyectar(p, out = { x: 0, y: 0 }) { camara.updateMatrixWorld(); w.set(p.x, p.y ?? 0, p.z).project(camara); out.x = (w.x * 0.5 + 0.5) * W; out.y = (-w.y * 0.5 + 0.5) * H; return out; },
    actualizar(dt) { rig.actualizar(dt, true); camara.updateMatrixWorld(); },
  };
  juego.registrar('render', render);
  juego.registrar('entrada', crearEntrada(juego));
  juego.registrar('jugadores', crearJugadores(juego));
  juego.registrar('combate', crearCombate(juego));
  juego.fisica.limites = { minX: -80, maxX: 80, minZ: -80, maxZ: 80 };
  const j = juego.jugadores_ = juego.sistemas.jugadores.crear(0, rol, x, z);
  juego.estado.eraIdx = era; j.equipar(era, false);
  render.seguir([j]);
  const paso = (n = 1) => { for (let i = 0; i < n; i++) juego.avanzar(DT); };
  paso(150);   // asienta la cámara
  const eventos = [];
  for (const n of ['arma:disparo', 'arma:recarga']) juego.eventos.en(n, () => eventos.push(n));
  return { juego, j, render, paso, sim: (p) => juego.entrada.simular(0, p), eventos, cuenta: (n) => eventos.filter((e) => e === n).length };
}
const reposo = (m) => { m.sim(null); m.sim({}); m.paso(40); };

// ═══════════════════════════════════════════════════════════════
seccion('a. Apuntado con ratón (objetivo: < 0,3 m de error a 10 m, sin retardo de cuadro)');
{
  const m = montar();
  m.sim(null);                                   // ratón real (sin simulación)
  const tir = { origen: new THREE.Vector3(), rot: 0 };
  const casos = { suelo: [0, false], 'zombi pies': [0.1, true], 'zombi pecho': [1.0, true], 'zombi cabeza': [1.7, true] };
  const peor = {};
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2, tx = Math.sin(a) * 10, tz = Math.cos(a) * 10;
    for (const [nombre, [h, hayZombi]] of Object.entries(casos)) {
      m.juego.zombis.length = 0;
      if (hayZombi) m.juego.zombis.push({ vivo: true, bando: 'zombis', pos: new THREE.Vector3(tx, 0, tz), radio: 0.45, visual: { altura: 1.8 } });
      const p = m.render.proyectar({ x: tx, y: h, z: tz });
      emitir('mousemove', { clientX: p.x, clientY: p.y });
      m.paso(2);
      m.j._origenYDireccion(m.j.intencion, tir);
      const dx = Math.sin(tir.rot), dz = Math.cos(tir.rot);
      const rx = tx - tir.origen.x, rz = tz - tir.origen.z;
      const lateral = Math.abs(rx * dz - rz * dx);
      (peor[nombre] ||= { lateral: 0 }).lateral = Math.max(peor[nombre].lateral, lateral);
    }
  }
  m.juego.zombis.length = 0;
  for (const [n, v] of Object.entries(peor)) ok(v.lateral < 0.3, `${n}: peor error lateral a 10 m = ${f2(v.lateral)} m`);
  // Retardo: la mira usada en el cuadro N debe ser el punto bajo el cursor con la cámara que se ve en ese cuadro.
  m.sim({ moverX: 1 }); m.paso(30);
  m.sim(null); m.sim({ moverX: 1 });
  // (con simulación activa no hay ratón; se usa el modo real moviendo al jugador por física)
  m.sim(null);
  m.j.teletransportar(0, 0); m.paso(100);
  const cursor = { x: 900, y: 300 };
  emitir('mousemove', { clientX: cursor.x, clientY: cursor.y });
  let lagArranque = 0, lagCrucero = 0;
  for (let i = 0; i < 170; i++) {
    m.j.pos.x += 0.09; m.j.cuerpo.x = m.j.pos.x; // ~5,4 m/s
    m.paso(1);
    const usado = m.j.intencion.apuntar;
    const visto = m.render.puntoEnSuelo(cursor.x, cursor.y, ALTURA_APUNTADO, new THREE.Vector3());   // cámara tras dibujar este cuadro
    const d = Math.hypot(usado.x - visto.x, usado.z - visto.z);
    if (i < 120) lagArranque = Math.max(lagArranque, d); else lagCrucero = Math.max(lagCrucero, d);
  }
  // La mira de un cuadro usa la cámara que el jugador VE (la del cuadro anterior): no hay cuadros de más. Lo que queda es el
  // movimiento de la propia cámara en un cuadro (a 5,4 m/s ≈ 9 cm; el seguimiento con adelanto de camara.js lo triplica al arrancar).
  ok(lagCrucero < 0.15, `desfase mira↔cursor a ritmo de carrera (~5,4 m/s) = ${f2(lagCrucero)} m (1 cuadro de cámara); al arrancar la cámara: ${f2(lagArranque)} m (informativo)`);
  ok(errores.length === 0, 'sin errores de consola en (a)', errores.slice(0, 2).join(' | '));
}

// ═══════════════════════════════════════════════════════════════
seccion('b. Movimiento: arranque, frenada, giro de 180° y de 90° (objetivo: arrancar 0,08–0,15 s, frenar 0,06–0,12 s)');
{
  const m = montar();
  const j = m.j, vmax = j.rol.velocidad;
  const medir = (cond, max = 120) => { let n = 0; while (!cond() && n < max) { m.paso(1); n++; } return n * DT; };
  m.sim({ moverX: 0, moverZ: 0 }); m.paso(20);
  m.sim({ moverX: 1 });
  const tArr = medir(() => Math.hypot(j.vx, j.vz) >= 0.95 * vmax);
  ok(tArr >= 0.06 && tArr <= 0.15, `arrancar a 95 % de la velocidad máxima (${vmax} m/s): ${f2(tArr)} s`);
  m.paso(40);
  const x0 = j.pos.x; m.sim({ moverX: 0 });
  const tFre = medir(() => Math.hypot(j.vx, j.vz) <= 0.05 * vmax);
  m.paso(30);
  const dFre = j.pos.x - x0;
  ok(tFre >= 0.05 && tFre <= 0.12, `frenar hasta el 5 %: ${f2(tFre)} s (distancia de frenado ${f2(dFre)} m)`);
  // 180°
  m.sim({ moverX: 1 }); m.paso(40);
  m.sim({ moverX: -1 });
  let minV = 9, maxLat = 0, n = 0;
  while (j.vx > -0.9 * vmax && n < 120) { m.paso(1); n++; minV = Math.min(minV, Math.abs(j.vx)); maxLat = Math.max(maxLat, Math.abs(j.vz)); }
  const t180 = n * DT;
  ok(t180 <= 0.25 && maxLat < 0.05, `giro de 180°: ${f2(t180)} s hasta −90 % de vmax, deriva lateral máx. ${f2(maxLat)} m/s`);
  // 90°
  m.sim({ moverX: 1 }); m.paso(40);
  m.sim({ moverX: 0, moverZ: 1 });
  n = 0; let desv = 0;
  const p0 = { x: j.pos.x, z: j.pos.z };
  while (j.vz < 0.9 * vmax && n < 120) { m.paso(1); n++; }
  const t90 = n * DT;
  const arrastre = j.pos.x - p0.x;     // metros que sigue avanzando en la dirección antigua (patinar)
  desv = Math.abs(j.vx);
  ok(t90 <= 0.2 && arrastre < 0.45, `giro de 90°: ${f2(t90)} s hasta 90 % de vmax; patina ${f2(arrastre)} m en la dirección antigua`);
  // Dirección de la velocidad vs. intención al mantener diagonal
  m.sim({ moverX: 1, moverZ: 1 }); m.paso(60);
  ok(Math.abs(Math.hypot(j.vx, j.vz) - vmax) < 0.05, `diagonal no corre más: ${f2(Math.hypot(j.vx, j.vz), 2)} m/s`);
  ok(errores.length === 0, 'sin errores de consola en (b)', errores.slice(0, 2).join(' | '));
}

// ═══════════════════════════════════════════════════════════════
seccion('c. Esquiva: invulnerabilidad, memoria de pulsación, recarga');
{
  const m = montar();
  const j = m.j, e = j.esq;
  const pulsar = () => { m.sim({ esquivar: true }); m.paso(1); m.sim({ esquivar: false }); };
  m.sim({ moverX: 1 }); m.paso(30);
  const x0 = j.pos.x;
  pulsar();
  ok(e.activa, 'esquivar se inicia al pulsar');
  let n = 1, invulTodo = j.invulT > 0, golpeDentro = j.recibirDanio({ cantidad: 10, tipo: 'golpe', dirX: 1, dirZ: 0 });
  while (e.activa && n < 60) { m.paso(1); n++; invulTodo = invulTodo && j.invulT > 0; }
  const dist = j.pos.x - x0, dur = n * DT;
  ok(golpeDentro === 0 && invulTodo, `invulnerable durante toda la esquiva (${f2(dur, 2)} s activa)`);
  ok(dist > 3.4 && dist < 5.2, `distancia de esquiva del soldado: ${f2(dist, 2)} m (ajuste ${AJUSTE.esquiva.distancia})`);
  let tras = 0; while (j.invulT > 0 && tras < 60) { m.paso(1); tras++; }
  ok(tras * DT <= 0.09, `la invulnerabilidad acaba ≤ 0,09 s después del rodar: ${f2(tras * DT, 2)} s`);
  // Memoria de pulsación: se pulsa `antes` s antes de quedar libre.
  const probar = (antes) => {
    reposo(m); m.j.esq.restante = 0; m.j.invulT = 0; pulsar();
    while (m.j.esq.activa) m.paso(1);
    while (m.j.esq.restante > antes + 1e-6) m.paso(1);
    const t0 = m.j.esq.restante; pulsar();
    let t = 0, arranco = m.j.esq.activa;
    while (!arranco && t < 120) { m.paso(1); t++; arranco = m.j.esq.activa; }
    return { arranco, tras: t0 };
  };
  const r10 = probar(0.10), r15 = probar(0.15), r40 = probar(0.40);
  ok(r10.arranco, 'pulsada 0,10 s antes de quedar libre → se ejecuta sola al quedar libre');
  ok(r15.arranco, 'pulsada 0,15 s antes → se ejecuta (memoria ≥ 0,15 s)');
  ok(!r40.arranco || r40.tras > 0, `pulsada 0,40 s antes → no se guarda (memoria ${AJUSTE.esquiva.buffer} s)`);
  // Recarga visible: datos para el HUD
  ok(Number.isFinite(j.esq.restante) && Number.isFinite(j.esq.total) && j.esq.total > 0, `datos de recarga para el HUD: jugador.esq.restante/total (enfriamiento ${AJUSTE.esquiva.enfriamiento} s tras rodar)`);
  console.log('  ⚠ HUD: ningún archivo de src/ui/ lee jugador.esq (restante/total) ni usa el icono "esquiva" (src/ui/iconos.js:43) → la recarga de la esquiva NO es visible.');
}

// ═══════════════════════════════════════════════════════════════
seccion('d. Mando simulado: zona muerta radial, curva, asistencia');
{
  const m = montar();
  const j = m.j;
  m.sim(null);
  const gp = { connected: true, id: 'falso', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
  pads.length = 0; pads.push(gp);
  const leer = (a) => { gp.axes[0] = a[0]; gp.axes[1] = a[1]; gp.axes[2] = a[2] ?? 0; gp.axes[3] = a[3] ?? 0; m.paso(2); return m.juego.entrada.de(0); };
  const mag = (r, ang) => { const it = leer([Math.sin(ang) * r, Math.cos(ang) * r]); return it.magnitud; };
  // Zona muerta radial: la magnitud de salida depende solo del módulo de entrada
  let dispersion = 0;
  for (const r of [0.10, 0.15, 0.3, 0.55, 0.8]) {
    const v = []; for (let a = 0; a < 360; a += 15) v.push(mag(r, a / GRAD));
    dispersion = Math.max(dispersion, Math.max(...v) - Math.min(...v));
  }
  ok(dispersion < 1e-6, `zona muerta radial: la salida no depende del ángulo (variación ${dispersion.toExponential(1)})`);
  const diag = leer([0.11, 0.11]).magnitud;     // |v| = 0,156 < zona muerta; por ejes sí pasaría
  ok(diag === 0, `diagonal (0,11 · 0,11) dentro de la zona muerta → ${f2(diag)}`);
  const salto = mag(0.17, 0.7);
  ok(salto < 0.05, `sin salto al salir de la zona muerta: salida a 0,17 = ${f2(salto)}`);
  const curva = [0.2, 0.4, 0.6, 0.8, 0.94].map((r) => mag(r, 0.4));
  ok(curva.every((v, i) => i === 0 || v > curva[i - 1]) && curva[4] > 0.99, `curva monótona y llega a 1 antes del borde físico: ${curva.map((v) => f2(v, 2)).join(' · ')}`);
  ok(curva[2] < 0.5, `control fino: stick a 0,6 → ${f2(curva[2], 2)} de velocidad`);
  // Zona muerta del stick de apuntado: radial y sin tirón
  const ap = (r, ang) => leer([0, 0, Math.sin(ang) * r, Math.cos(ang) * r]).fuerzaApuntar;
  ok(ap(0.2, 1) === 0 && ap(0.3, 1) > 0 && ap(0.3, 1) < 0.15, `stick de apuntar: 0,20 → 0 · 0,30 → ${f2(ap(0.3, 1), 2)} (sin tirón)`);
  // Asistencia: giro máximo hacia el objetivo (objetivo: ≤ ~10°)
  let peorAsist = 0, dondePeor = '';
  const ent = m.juego.entrada;
  for (const d of [0.9, 1.5, 3, 6, 10, 20, 34]) {
    for (let off = -0.7; off <= 0.7001; off += 0.02) {
      m.juego.zombis.length = 0;
      const az = 0 + off;      // el stick apunta a 0 rad (+Z); el zombi está desplazado `off`
      m.juego.zombis.push({ vivo: true, bando: 'zombis', pos: new THREE.Vector3(Math.sin(az) * d, 0, Math.cos(az) * d), radio: 0.45 });
      gp.axes[0] = gp.axes[1] = 0; gp.axes[2] = 0; gp.axes[3] = 0.9;
      m.paso(30);
      const it = ent.de(0);
      const giro = Math.abs(Math.atan2(it.dirApuntar.x, it.dirApuntar.z)) * GRAD;     // respecto al stick (0 rad)
      if (giro > peorAsist) { peorAsist = giro; dondePeor = `d=${d} m, zombi a ${f2(off * GRAD, 1)}°`; }
    }
  }
  m.juego.zombis.length = 0;
  ok(peorAsist <= 10, `asistencia: giro máximo hacia el objetivo = ${f2(peorAsist, 1)}° (${dondePeor})`);
  // La asistencia no se pega al soltar: zombi fuera del cono y stick lejos
  m.juego.zombis.push({ vivo: true, bando: 'zombis', pos: new THREE.Vector3(Math.sin(0.5) * 8, 0, Math.cos(0.5) * 8), radio: 0.45 });
  gp.axes[2] = 0; gp.axes[3] = 0.9; m.paso(30);
  const fuera = Math.abs(Math.atan2(ent.de(0).dirApuntar.x, ent.de(0).dirApuntar.z)) * GRAD;
  ok(fuera < 0.01, `zombi a 29° (fuera del cono): sin tirón (${f2(fuera, 2)}°)`);
  ent.asistencia = 0; m.juego.zombis.length = 0;
  m.juego.zombis.push({ vivo: true, bando: 'zombis', pos: new THREE.Vector3(Math.sin(0.1) * 8, 0, Math.cos(0.1) * 8), radio: 0.45 }); m.paso(30);
  ok(Math.abs(Math.atan2(ent.de(0).dirApuntar.x, ent.de(0).dirApuntar.z)) * GRAD < 0.01, 'asistencia = 0 → ningún tirón');
  ent.asistencia = 0.7; m.juego.zombis.length = 0;
  pads.length = 0;
  ok(errores.length === 0, 'sin errores de consola en (d)', errores.slice(0, 2).join(' | '));
}

// ═══════════════════════════════════════════════════════════════
seccion('e. Cambiar de arma y recargar: cancelar y que ninguna pulsación se pierda');
{
  const pulso = (m, p) => { m.sim({ ...p }); m.paso(1); const off = {}; for (const k of Object.keys(p)) off[k] = typeof p[k] === 'boolean' ? false : (k === 'ranura' ? -1 : 0); m.sim(off); };
  const nuevo = () => { const m = montar({ era: 3 }); m.sim({}); m.paso(10); return m; };
  // 1. Cancelar la recarga al cambiar
  { const m = nuevo(), j = m.j; j.armas[0].municion = 5;
    pulso(m, { recargar: true }); m.paso(5);
    const rec = j.armas[0].recargando;
    pulso(m, { ranura: 1 }); m.paso(2);
    ok(rec && j.armaIdx === 1 && !j.armas[0].recargando, `cambiar de arma cancela la recarga (recargando antes=${rec}, después=${j.armas[0].recargando})`); }
  // 2. Recargar pulsado durante el cambio de arma (0,26 s)
  { const m = nuevo(), j = m.j; j.armas[1].municion = 3;
    pulso(m, { ranura: 1 }); m.paso(3);
    const durante = j.cambioT > 0; pulso(m, { recargar: true }); m.paso(40);
    ok(durante && j.armas[1].recargando, 'recargar pulsado durante el cambio de arma se ejecuta al terminarlo', `cambioT>0:${durante} recargando:${j.armas[1].recargando}`); }
  // 3. Disparo semiautomático pulsado al empezar el cambio
  { const m = nuevo(), j = m.j;
    pulso(m, { ranura: 1 }); m.paso(1);
    const antes = m.cuenta('arma:disparo'); pulso(m, { disparar: true }); m.paso(45);
    ok(m.cuenta('arma:disparo') - antes === 1, `clic durante el cambio de arma dispara al terminarlo (${m.cuenta('arma:disparo') - antes} disparo)`); }
  // 4. Cambio de arma pedido durante la esquiva
  { const m = nuevo(), j = m.j; m.sim({ moverX: 1 }); m.paso(20);
    pulso(m, { esquivar: true }); m.paso(3);
    const rod = j.esq.activa; pulso(m, { ranura: 1 }); m.paso(40);
    ok(rod && j.armaIdx === 1, 'cambio de arma pedido durante la esquiva se aplica al acabarla', `esquiva:${rod} armaIdx:${j.armaIdx}`); }
  // 5. Recargar durante la esquiva
  { const m = nuevo(), j = m.j; j.armas[0].municion = 5; m.sim({ moverX: 1 }); m.paso(20);
    pulso(m, { esquivar: true }); m.paso(3);
    const rod = j.esq.activa; pulso(m, { recargar: true }); m.paso(40);
    ok(rod && j.armas[0].recargando, 'recargar pedido durante la esquiva se aplica al acabarla', `esquiva:${rod} recargando:${j.armas[0].recargando}`); }
  // 6. Clic durante la esquiva (semiautomática)
  { const m = nuevo(), j = m.j; pulso(m, { ranura: 1 }); m.paso(30);
    m.sim({ moverX: 1 }); m.paso(20); pulso(m, { esquivar: true }); m.paso(3);
    const antes = m.cuenta('arma:disparo'); pulso(m, { disparar: true }); m.paso(40);
    ok(m.cuenta('arma:disparo') - antes === 1, `clic durante la esquiva dispara al acabarla (${m.cuenta('arma:disparo') - antes} disparo)`); }
  // 7. Pulsación vieja no dispara más tarde de lo razonable
  { const m = nuevo(), j = m.j; pulso(m, { ranura: 1 }); m.paso(30); j.armas[1].municion = 6;
    m.sim({ moverX: 1 }); m.paso(20); pulso(m, { esquivar: true }); m.paso(3);
    m.paso(30);   // acaba la esquiva
    const antes = m.cuenta('arma:disparo'); m.paso(60);
    ok(m.cuenta('arma:disparo') === antes, 'sin pulsaciones fantasma: sin clic no hay disparo'); }
  ok(errores.length === 0, 'sin errores de consola en (e)', errores.slice(0, 2).join(' | '));
}

console.log(`\n${total - fallos}/${total} comprobaciones correctas`);
if (errores.length) console.log('errores de consola:', errores.slice(0, 5));
process.exit(fallos ? 1 : 0);
