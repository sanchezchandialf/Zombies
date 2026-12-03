// ERA Z · Megaurbe Aurora: capa de detalle de la chapa (secciones de placa de tono distinto, desgaste, aceite, óxido, charcos, bandas de peligro gastadas).
// Siempre más oscuro y apagado que los personajes: el contraste lo ponen las manchas grandes, no el brillo.
import { capaSuelo } from '../villa_colonial/detalle.js';

/** Mancha orgánica de borde blando (sustituye al rectángulo duro): varias manchas solapadas de contorno irregular. */
function seccion(d, x, z, w, h, color, alpha) {
  for (let k = 0; k < 3; k++) d.blob(x + (d.rng() - 0.5) * w * 0.4, z + (d.rng() - 0.5) * h * 0.4, w * d.rng.rango(0.5, 0.75), color, alpha, { asp: d.rng.rango(1, 1.8), rot: d.rng() * 3.14, n: 4, dureza: 0.3 });
}

export function detalleMegaurbe(kit, { plaza, reactor }) {
  capaSuelo(kit, { x0: -48, z0: -48, x1: 48, z1: 48, ppm: 24, y: 0.06, semilla: 67, rugosidad: 0.55, orden: 2 }, (d) => {
    const r = d.rng;
    // secciones de chapa de 5 m: unas más oscuras, otras más claras o con tinte distinto (rompe la repetición del mosaico)
    for (let gx = -45; gx < 45; gx += 5) for (let gz = -45; gz < 45; gz += 5) {
      const u = r();
      if (u < 0.34) seccion(d, gx + 2.5, gz + 2.5, 4.92, 4.92, 0x04060e, r.rango(0.09, 0.16));
      else if (u < 0.56) seccion(d, gx + 2.5, gz + 2.5, 4.92, 4.92, 0x5c6c92, r.rango(0.035, 0.065));
      else if (u < 0.64) seccion(d, gx + 2.5, gz + 2.5, 4.92, 4.92, 0x4a3a2a, r.rango(0.05, 0.08));
    }
    // desgaste por tránsito y suciedad en manchas grandes (3-8 m)
    for (let i = 0; i < 24; i++) d.blob(r.rango(-46, 46), r.rango(-46, 46), r.rango(2.2, 5), 0x02030a, r.rango(0.15, 0.26), { asp: r.rango(1, 2.2), rot: r() * 3.14, n: 5 });
    for (let i = 0; i < 20; i++) d.blob(r.rango(-46, 46), r.rango(-46, 46), r.rango(1.6, 3.6), 0x7a88aa, r.rango(0.05, 0.1), { asp: r.rango(1, 2), rot: r() * 3.14, n: 5 });
    // óxido y manchas de goteo
    for (let i = 0; i < 26; i++) d.blob(r.rango(-46, 46), r.rango(-46, 46), r.rango(0.6, 1.8), 0x5a3418, r.rango(0.14, 0.26), { asp: r.rango(1, 2.6), rot: r() * 3.14, n: 4 });
    // aceite negro con un destello frío
    for (let i = 0; i < 18; i++) {
      const x = r.rango(-44, 44), z = r.rango(-44, 44), rr = r.rango(0.45, 1.2);
      d.blob(x, z, rr, 0x010207, 0.55, { asp: r.rango(1, 1.8), rot: r() * 3, n: 4 });
      d.blob(x - rr * 0.2, z - rr * 0.2, rr * 0.4, 0x3a6a90, 0.14, { n: 3 });
    }
    // charcos de refrigerante y lluvia (reflejan el neón)
    for (let i = 0; i < 9; i++) d.charco(r.rango(-40, 40), r.rango(-40, 40), r.rango(0.7, 1.7), r.rango(0.5, 1.0), { rot: r() * 3, agua: 0x3c507a, borde: 0x0a0d18, brillo: 0xa8c8e0, alpha: 0.5 });
    // bandas de peligro gastadas alrededor del reactor
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * 6.2832 + r.rango(-0.03, 0.03);
      if (r() < 0.3) continue;
      const rr = reactor.r + 4.1;
      d.g.save(); d.g.translate(d.X(reactor.x + Math.cos(a) * rr), d.Z(reactor.z + Math.sin(a) * rr)); d.g.rotate(a + 0.5);
      d.g.fillStyle = d.rgba(0xb89a2c, r.rango(0.18, 0.4)); d.g.fillRect(-d.Mt(0.45), -d.Mt(0.1), d.Mt(0.9), d.Mt(0.2)); d.g.restore();
    }
    // grietas y tornillos sueltos
    for (let i = 0; i < 22; i++) d.grieta(r.rango(-46, 46), r.rango(-46, 46), r.rango(1.0, 2.8), r() * 6.28, { color: 0x010206, alpha: 0.6, ancho: r.rango(0.015, 0.03) });
    d.guijarros([-46, -46, 46, 46], 160, [0x3c4252, 0x2a2e3a, 0x555a68], { rMin: 0.02, rMax: 0.05 });
    void plaza;
  });
}
