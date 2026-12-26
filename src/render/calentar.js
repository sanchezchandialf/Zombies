// Calentamiento: durante la carga se compilan los programas y se suben a la gráfica las geometrías y texturas de TODO lo que puede
// aparecer en la era, para que nada de eso ocurra en plena pelea (cada programa nuevo es un tirón de decenas de ms).
//   1. Cada sistema puede declarar `muestras()` → [Object3D]: lo que creará más tarde (recogidas, proyectiles, horda, tintes…).
//      Deben ser objetos propios y duraderos: si su material se destruye, el programa se pierde y habría que recompilarlo.
//   2. Se compila todo a la vez (el navegador lo reparte entre hilos) y se espera sin bloquear.
//   3. Se dibuja una vez la escena completa, sin descartar lo que está fuera de cámara. Nunca se llega a mostrar.
import * as THREE from 'three';
import { materiales } from './materiales/index.js';

const ESPERA_MAX = 10000;   // ms; si el controlador no contesta, se sigue igualmente

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/** Muestra todo lo oculto y desactiva el descarte por cámara. Devuelve la función que lo deshace. No cambia el nº de luces. */
function destapar(raiz) {
  const deshacer = [];
  const poner = (o, k, v) => { const a = o[k]; if (a === v) return; o[k] = v; deshacer.push(() => { o[k] = a; }); };
  const rec = (o, oculto) => {
    const oc = oculto || !o.visible;
    if (o.isLight) { if (oc) poner(o, 'visible', false); }
    else {
      poner(o, 'visible', true); poner(o, 'frustumCulled', false);
      if (o.isInstancedMesh && o.count === 0) poner(o, 'count', 1);
    }
    for (const h of o.children) rec(h, oc);
  };
  for (const h of raiz.children) rec(h, false);
  return () => { for (let i = deshacer.length - 1; i >= 0; i--) deshacer[i](); };
}

export async function calentar(juego, post, escena, camara) {
  const extra = new THREE.Group(); extra.name = 'muestras';
  for (const [nombre, s] of Object.entries(juego.sistemas)) {
    if (!s?.muestras) continue;
    try { for (const o of s.muestras()) if (o) extra.add(o); } catch (e) { console.error(`[render] muestras de ${nombre}`, e); }
  }
  extra.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });   // también su variante de sombra
  const conTodo = (fn) => post.aDestino(escena, camara, (R) => {
    escena.add(extra);
    const deshacer = destapar(escena);
    try { fn(R); } finally { deshacer(); escena.remove(extra); }
  });
  let programas = [];
  conTodo((R) => { R.compile(escena, camara); programas = [...(R.info.programs ?? [])]; });
  for (const t0 = Date.now(); programas.length && Date.now() - t0 < ESPERA_MAX;) {
    programas = programas.filter((p) => !p.isReady());
    if (programas.length) await dormir(15);
  }
  conTodo((R) => R.render(escena, camara));
  // Memoria: fuera las texturas de eras anteriores. Lo dibujado arriba que estuviera vacío se está regenerando: se espera a que llegue.
  materiales.soltarSinUso([escena, extra]);
  for (const t0 = Date.now(); materiales.estado().pidiendo && Date.now() - t0 < ESPERA_MAX;) await dormir(30);
}
