// Impacto del disparo y ajustes de sensación (objetivos 2.3 y 2.6): node pruebas/impacto.test.mjs
import * as THREE from 'three';
import { ARMAS, LISTA_ARMAS } from '../src/datos/armas.js';
import { SENSACION, FAMILIAS, PARON_ELITE, TOPE_TRAUMA, familiaDe, sacudidaDisparo, paronDe } from '../src/combate/sensacion.js';
import { crearCamaraJuego } from '../src/render/camara.js';
import { Juego } from '../src/nucleo/juego.js';
import { crearCombate } from '../src/combate/index.js';

let fallos = 0, total = 0;
const ok = (c, msg, extra = '') => { total++; if (!c) fallos++; console.log(c ? '  ✓' : '  ✗', msg, c ? '' : extra); };
const fuego = LISTA_ARMAS.filter((a) => !['arrojadiza', 'cuerpo'].includes(a.comportamiento));
const fam = (f) => fuego.filter((a) => familiaDe(a) === f);
// Lo que jugador.js pide al recibir un golpe: 0,12 + 0,3·f (f = 0..1)
const GOLPE_FUERTE = 0.42, GOLPE_LEVE = 0.15;

console.log('\nCoherencia entre eras (±25 % del peso de la familia)');
for (const [f, t] of Object.entries(FAMILIAS)) {
  const l = fam(f); if (!l.length) continue;
  const fuera = l.filter((a) => Math.abs(a.retroceso / t.retroceso - 1) > 0.2501 || Math.abs(sacudidaDisparo(a) / t.sacudida - 1) > 0.2501);
  ok(!fuera.length, `${f}: ${l.length} armas`, fuera.map((a) => `${a.id} ${a.retroceso}`).join(', '));
}

console.log('\nParón por familia');
for (const a of fuego) {
  const f = familiaDe(a), normal = paronDe(a, { frac: 1 }), crit = paronDe(a, { frac: 1, critico: true, muerte: true });
  if (f === 'ametralladora' || f === 'chorro') { if (normal || crit) ok(false, `${a.id} no debe congelar`); }
  else if (!crit) ok(false, `${a.id} congela con un crítico que mata`);
  if (paronDe(a, { frac: 0.1, critico: true })) ok(false, `${a.id} no congela con golpes pequeños`);
  if (!paronDe(a, { muerte: true, elite: true })) ok(false, `${a.id} congela al matar un élite`);
}
ok(true, 'ametralladoras y chorros: nunca; resto: solo golpes grandes; élite: siempre');
ok(!paronDe(ARMAS.revolver, { frac: 1 }) && paronDe(ARMAS.rifle_cazador, { frac: 0.85 }) !== null, 'sin crítico: la pistola no, el rifle de precisión sí');
ok(paronDe(ARMAS.rifle_cazador, { frac: 0.9 }).dur === paronDe(ARMAS.canon_riel, { frac: 0.9 }).dur, 'mismo parón en 1800 y 2050 a igual golpe relativo');
ok(PARON_ELITE.dur > Math.max(...Object.values(FAMILIAS).map((t) => (t.paron?.dur ?? 0) * 1.25)), 'matar un élite es el parón más largo');

console.log('\nOrden de sacudidas');
const pesadas = [...fam('precision'), ...fam('escopeta'), ...fam('explosivo')];
const ligeras = [...fam('pistola'), ...fam('ametralladora'), ...fam('chorro')];
ok(Math.min(...pesadas.map(sacudidaDisparo)) > GOLPE_FUERTE, 'disparo pesado > golpe recibido fuerte');
ok(Math.max(...ligeras.map(sacudidaDisparo)) < GOLPE_FUERTE && Math.max(...ligeras.map(sacudidaDisparo)) <= GOLPE_LEVE + 0.02, 'golpe recibido fuerte > disparo ligero');

console.log('\nCámara y opciones');
const rig = () => crearCamaraJuego(new THREE.PerspectiveCamera(33, 16 / 9, 0.4, 450));
const medir = (fn) => { const r = rig(); fn(r); r.actualizar(1 / 60, true); return r; };
const horda = medir((r) => { for (let i = 0; i < 30; i++) r.sacudir(1, 1); });
ok(horda.trauma <= TOPE_TRAUMA + 1e-9, `tope global con 30 sacudidas (${horda.trauma.toFixed(2)})`);
const una = medir((r) => r.sacudir(0.1, 1)), rafaga = medir((r) => { for (let i = 0; i < 4; i++) r.sacudir(0.1, 1); });
ok(rafaga.trauma < una.trauma * 2.2, 'una ráfaga apenas se acumula');
const pleno = medir((r) => r.sacudir(0.5, 1)).amplitud;
SENSACION.sacudida = 0.5; const medio = medir((r) => r.sacudir(0.5, 1)).amplitud;
SENSACION.sacudida = 0; const rn = medir((r) => { r.sacudir(0.5, 1); r.retroceso(0, 1, 2); }); const nada = { amplitud: rn.amplitud, desvio: rn.desvioRetroceso };
SENSACION.sacudida = 1;
ok(Math.abs(medio / pleno - 0.5) < 1e-6 && nada.amplitud === 0 && nada.desvio === 0, 'la intensidad escala sacudida y retroceso (100/50/0 %)');

const juego = new Juego({ contenedor: null });
const combate = crearCombate(juego);
const lentas = []; juego.camaraLenta = (e, d) => lentas.push([e, d]);
const zombi = () => ({ bando: 'zombis', vivo: true, vidaMax: 100, vida: 100, pos: new THREE.Vector3(0, 0, 5), recibirDanio(i) { this.vida -= i.cantidad; if (this.vida <= 0) this.vivo = false; return i.cantidad; } });
const golpe = () => { juego.tiempo.real += 1; combate.aplicarDanio(zombi(), { cantidad: 90, arma: ARMAS.rifle_cazador, atacante: { indice: 0, bando: 'jugadores' }, dirX: 0, dirZ: 1 }); };
golpe(); ok(lentas.length === 1, 'golpe fuerte: hay parón');
SENSACION.paron = false; golpe(); ok(lentas.length === 1, 'parón desactivado en opciones'); SENSACION.paron = true;
juego._escalaT = 1; golpe(); ok(lentas.length === 1, 'no pisa una cámara lenta en curso');

console.log(`\n${total - fallos}/${total} comprobaciones`);
process.exit(fallos ? 1 : 0);
