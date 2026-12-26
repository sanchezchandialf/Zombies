// Sensación del disparo (objetivos 2.3 y 2.6): tabla por familia de arma (igual en las 6 eras) y ajustes del jugador.
// La leen combate, la cámara y los FX; la interfaz solo escribe en SENSACION. Datos puros, sin dependencias.

/** Ajustes de opciones (se aplican al momento). */
export const SENSACION = { sacudida: 1, paron: true, reducirDestellos: false };

/** Tope del trauma de cámara, por muchas sacudidas que se acumulen, y peso de las que no son la mayor. */
export const TOPE_TRAUMA = 0.75;
export const PESO_EXTRA = 0.35;

/** Empuje continuo de llama y arco, en unidades de retroceso por segundo. */
export const EMPUJE_CHORRO = 4;

/**
 * retroceso: peso de la familia (cada arma queda dentro de ±25 %) · sacudida: por disparo.
 * paron: fracción de la vida máxima del objetivo que debe quitar un crítico (crit) o un golpe normal (golpe); null = nunca.
 */
export const FAMILIAS = {
  pistola:      { retroceso: 0.55, sacudida: 0.14, paron: { crit: 0.5, golpe: null, dur: 0.045, escala: 0.12 } },
  fusil:        { retroceso: 0.85, sacudida: 0.24, paron: { crit: 0.5, golpe: 0.9, dur: 0.05, escala: 0.12 } },
  ametralladora:{ retroceso: 0.35, sacudida: 0.09, paron: null },
  precision:    { retroceso: 1.7,  sacudida: 0.48, paron: { crit: 0.4, golpe: 0.8, dur: 0.065, escala: 0.12 } },
  escopeta:     { retroceso: 1.4,  sacudida: 0.46, paron: { crit: 0.4, golpe: 0.7, dur: 0.055, escala: 0.12 } },
  explosivo:    { retroceso: 1.6,  sacudida: 0.5,  paron: { crit: 0.5, golpe: 0.5, dur: 0.065, escala: 0.2 } },
  chorro:       { retroceso: 0.3,  sacudida: 0.07, paron: null },
  cuerpo:       { retroceso: 0.5,  sacudida: 0.12, paron: { crit: 0.3, golpe: 0.45, dur: 0.05, escala: 0.15 } },
};

/** Muerte de élite o jefe: parón con cualquier arma. */
export const PARON_ELITE = { dur: 0.09, escala: 0.12 };

export function familiaDe(def) {
  if (!def) return null;
  switch (def.comportamiento) {
    case 'cuerpo': return 'cuerpo';
    case 'llama': case 'arco': return 'chorro';
    case 'perdigones': return 'escopeta';
    case 'proyectil': return (def.radio ?? 0) >= 4 ? 'explosivo' : 'pistola';
    case 'hitscan':
      if (def.arquetipo === 'precision') return 'precision';
      if (def.auto) return 'ametralladora';
      return def.arquetipo === 'fusil' ? 'fusil' : 'pistola';
    default: return null;
  }
}

/** Sacudida al disparar: la de la familia, algo mayor o menor según el retroceso del arma. */
export function sacudidaDisparo(def) {
  const f = FAMILIAS[familiaDe(def)];
  if (!f) return 0;
  const k = (def.retroceso ?? f.retroceso) / f.retroceso;
  return f.sacudida * Math.min(1.1, Math.max(0.95, k));
}

/**
 * Parón que merece un golpe, o null. `frac` = daño / vida máxima del objetivo.
 * Depende de la familia y del tamaño relativo, nunca del daño absoluto.
 */
export function paronDe(def, { frac = 0, critico = false, muerte = false, elite = false } = {}) {
  if (muerte && elite) return PARON_ELITE;
  const p = FAMILIAS[familiaDe(def)]?.paron;
  if (!p) return null;
  const umbral = critico ? p.crit : p.golpe;
  if (umbral === null || frac < umbral) return null;
  return { dur: p.dur * (0.75 + 0.5 * Math.min(1, frac)), escala: p.escala };
}
