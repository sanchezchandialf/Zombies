// ERA Z · Zona de Cuarentena 7: capa de detalle del asfalto y las losas (reasfaltados, grietas, aceite, pintura gastada, manchas grandes).
import { capaSuelo } from '../villa_colonial/detalle.js';

/** Rectángulo rotado de bordes duros (parche de reasfaltado) con junta de sellado más oscura. */
function parche(d, x, z, w, h, rot, color, alpha) {
  const { g, X, Z, Mt } = d;
  g.save(); g.translate(X(x), Z(z)); g.rotate(rot);
  g.fillStyle = d.rgba(0x050506, alpha * 0.9); g.fillRect(-Mt(w / 2 + 0.05), -Mt(h / 2 + 0.05), Mt(w + 0.1), Mt(h + 0.1));
  g.fillStyle = d.rgba(color, alpha); g.fillRect(-Mt(w / 2), -Mt(h / 2), Mt(w), Mt(h));
  g.restore();
}
/** Raya de pintura gastada: segmentos con huecos al azar. */
function raya(d, x0, z0, x1, z1, ancho, color, alpha, { paso = 1.6, relleno = 0.55, falla = 0.35 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), n = Math.floor(L / paso);
  for (let i = 0; i < n; i++) {
    if (d.rng() < falla) continue;
    const t = (i + 0.5) / n, len = paso * relleno * d.rng.rango(0.55, 1.05);
    parche(d, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, len, ancho, a, color, alpha * d.rng.rango(0.5, 1));
  }
}

/** Zonas con suelo propio (losas, baldosa, hormigón): el reasfaltado y las grietas de calzada se saltan. */
const enZona = (x, z) => (x > -43 && x < -6 && z > -46 && z < -22) || (x > 7 && x < 39 && z > -46 && z < -22) || (x > -44 && x < -21 && z > -15 && z < 22)
  || Math.hypot(x - 30, z - 4) < 11 || Math.hypot(x, z) < 15.5;

export function detalleCuarentena(kit) {
  capaSuelo(kit, { x0: -48, z0: -48, x1: 48, z1: 48, ppm: 24, y: 0.085, semilla: 53, rugosidad: 0.9, orden: 2 }, (d) => {
    const r = d.rng;
    // manchas grandes (3-8 m): zonas más oscuras por humedad y otras aclaradas por el sol y el tránsito
    for (let i = 0; i < 40; i++) d.blob(r.rango(-46, 46), r.rango(-46, 46), r.rango(2.2, 5.2), 0x07090c, r.rango(0.26, 0.42), { asp: r.rango(1, 2.2), rot: r() * 3.14, n: 5 });
    for (let i = 0; i < 26; i++) d.blob(r.rango(-46, 46), r.rango(-46, 46), r.rango(1.8, 4.4), 0xb4babd, r.rango(0.12, 0.2), { asp: r.rango(1, 2), rot: r() * 3.14, n: 5 });
    // reasfaltados: losas rectangulares más negras y lisas
    for (let i = 0, k = 0; i < 12 && k < 80; k++) {
      const x = r.rango(-44, 44), z = r.rango(-44, 44);
      if (enZona(x, z)) continue;
      i++;
      const rot = r() < 0.7 ? 0 : r.rango(-0.12, 0.12);
      parche(d, x, z, r.rango(2.2, 6), r.rango(1.3, 3.2), rot, 0x17191d, r.rango(0.42, 0.62));
    }
    // pintura gastada: carriles y bordes de calzada, con huecos
    raya(d, 7.2, -45, 7.2, -24, 0.14, 0xd8c98a, 0.5);
    raya(d, -14, 32, 14, 32, 0.16, 0xe4e4dc, 0.42, { paso: 1.2, relleno: 0.5 });
    raya(d, 16, -3.5, 45, -3.5, 0.14, 0xd8c98a, 0.4);
    // grietas largas y finas
    for (let i = 0, k = 0; i < 46 && k < 200; k++) { const x = r.rango(-46, 46), z = r.rango(-46, 46); if (Math.hypot(x, z) < 8) continue; i++; d.grieta(x, z, r.rango(1.6, 4.4), r() * 6.28, { color: 0x050506, alpha: 0.7, ancho: r.rango(0.018, 0.035) }); }
    // manchas de aceite junto a los aparcamientos y cruces (iridiscencia sutil por el brillo)
    for (let i = 0, k = 0; i < 16 && k < 80; k++) {
      const x = r.rango(-44, 44), z = r.rango(-44, 44);
      if (enZona(x, z)) continue;
      i++;
      const rr = r.rango(0.5, 1.3);
      d.blob(x, z, rr, 0x030304, 0.55, { asp: r.rango(1, 1.8), rot: r() * 3, n: 4 });
      d.blob(x - rr * 0.2, z - rr * 0.2, rr * 0.45, 0x4a5a68, 0.14, { n: 3 });
    }
    // gravilla y escombro menudo
    d.guijarros([-46, -46, 46, 46], 420, [0x6a6e72, 0x4a4e52, 0x8a8c8e, 0x34373a], { rMin: 0.025, rMax: 0.07 });
  });
}
