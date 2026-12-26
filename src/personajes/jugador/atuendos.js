// Construye (y cachea por rol+era) la lista de mallas fusionadas de un atuendo completo.
import { DoubleSide } from 'three';
import { Con, cuerpoBase, lados, fundirConPiel, HUESOS } from './construir.js';
import { RASGOS, hex } from './rasgos.js';
import { ROLES } from '../../datos/roles.js';
import { aplicarEra } from './ropa.js';
import { mat } from './mat.js';

const cache = new Map();

export function atuendo(rolId, eraIdx) {
  const k = rolId + '|' + eraIdx;
  let r = cache.get(k);
  if (r) return r;
  const R = RASGOS[rolId] ?? RASGOS.soldado;
  const A = hex(ROLES[rolId]?.color ?? '#ffffff');
  const c = new Con();
  const T = {
    c, R, A, rol: rolId, P: null,
    /** Bandolera(s) cruzada(s) sobre el pecho */
    cruzado(m, uno = 0, r = 0.013) {
      const w = R.w;
      c.banda('pecho', m, 0.2, 0.245, 0.2 * w, 0.135, 0.2, 0.14, r, 0, 1.06);
      if (!uno) c.banda('pecho', m, 0.2, 0.245, 0.2 * w, 0.135, 0.2, 0.14, r, Math.PI, 1.06);
    },
  };
  const O = aplicarEra(eraIdx, T);
  cuerpoBase(c, R, O);
  // Charreteras del color del rol sobre los hombros: desde la cámara cenital es lo que más se ve después del sombrero,
  // así el rol se reconoce en cualquier era (de la 1950 en adelante, con un filo luminoso).
  const acento = mat('tela', A);
  lados((s, sf) => {
    c.caja('hombro' + sf, acento, [0.085 * R.w ** 0.6, 0.024, 0.115], [s * 0.006, 0.066, 0], [0, 0, -s * 0.28], 0.01);
    if (eraIdx >= 3) c.caja('hombro' + sf, mat('luz', A), [0.08 * R.w ** 0.6, 0.008, 0.014], [s * 0.006, 0.073, 0.056], [0, 0, -s * 0.28], 0.003);
    else c.caja('hombro' + sf, mat('laton', 0xc9a03c), [0.08 * R.w ** 0.6, 0.012, 0.014], [s * 0.006, 0.07, 0.056], [0, 0, -s * 0.28], 0.004);
  });
  r = c.fusionar();
  cache.set(k, r);
  return r;
}

const fundidos = new Map();
/** Atuendo listo para dibujar: { partes: [{ geo, m }] una por material, cuerpos: [{ geo, doble }] el cuerpo entero (silueta y sombra) }. */
export function atuendoFundido(rolId, eraIdx) {
  const k = rolId + '|' + eraIdx;
  let r = fundidos.get(k);
  if (r) return r;
  const lista = atuendo(rolId, eraIdx).filter((p) => HUESOS.includes(p.h)), porMat = new Map();
  for (const p of lista) { let g = porMat.get(p.m); if (!g) porMat.set(p.m, (g = [])); g.push(p); }
  const partes = [...porMat].map(([m, l]) => ({ m, geo: fundirConPiel(l) }));
  const cuerpos = [];
  for (const doble of [false, true]) {
    const l = lista.filter((p) => (p.m.side === DoubleSide) === doble);
    if (l.length) { const geo = fundirConPiel(l); geo.deleteAttribute('uv'); cuerpos.push({ geo, doble }); }
  }
  // las piezas sueltas ya no hacen falta
  for (const p of atuendo(rolId, eraIdx)) p.geo.dispose();
  cache.delete(k);
  r = { partes, cuerpos };
  fundidos.set(k, r);
  return r;
}

export function liberarAtuendos() {
  for (const r of fundidos.values()) for (const p of [...r.partes, ...r.cuerpos]) p.geo.dispose();
  fundidos.clear();
  for (const lista of cache.values()) for (const p of lista) p.geo.dispose();
  cache.clear();
}
