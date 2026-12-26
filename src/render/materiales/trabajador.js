// Web Worker: genera las texturas de un material y las devuelve transfiriendo la memoria (sin copiarla).
import { CATALOGO } from './catalogo/index.js';
import { generarImagenes } from './generar.js';

const defs = new Map(CATALOGO.map((d) => [d.nombre, d]));
self.onmessage = ({ data: { id, nombre, N, semilla } }) => {
  try {
    const im = generarImagenes(defs.get(nombre), N, semilla);
    const mem = new Set();
    for (const a of [im.albedo, im.normal, im.orm, im.emi, ...(im.mipNormal ?? []).map((m) => m.data), ...(im.mipOrm ?? []).map((m) => m.data)]) if (a) mem.add(a.buffer);
    self.postMessage({ id, im }, [...mem]);
  } catch (e) { self.postMessage({ id, error: String(e?.message ?? e) }); }
};
