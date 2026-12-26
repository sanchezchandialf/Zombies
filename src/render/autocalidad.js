// Calidad automática: si el equipo no llega a ~50 FPS, baja la resolución interna de la escena (la interfaz sigue nítida) hasta que
// llegue; cuando sobra, la recupera. Nunca toca la dificultad. Solo decide: quien aplica es render/index.js.
//   · Baja rápido (ventanas de 2 s) y sube despacio (10 s estable; si la subida falla, espera el doble la próxima vez): no oscila.
//   · Si bajar no mejora, el límite no son los píxeles (procesador, pantalla de 30 Hz…): devuelve la nitidez y no insiste en 1 min.
//   · Si ni con la resolución mínima basta, pide un nivel de calidad menor; el render lo aplica en un momento sin acción.
export const ESCALAS = [1, 0.87, 0.75, 0.65, 0.55];
const LENTO = 21, RAPIDO = 17.8, MUY_LENTO = 25;       // ms por cuadro: 48, 56 y 40 FPS (una pantalla de 50 Hz no cuenta como lenta)
const VENTANA = 2000, ASIENTO = 500, TRAS_FALLO = 60000;

/** aplicar(escala) cambia la resolución; pedirNivelMenor() → bool. Estado inicial: índice en ESCALAS. */
export function crearAutoCalidad({ aplicar, pedirNivelMenor, inicial = 0 }) {
  let i = Math.min(Math.max(inicial | 0, 0), ESCALAS.length - 1), muestras = [], suma = 0, ignorar = ASIENTO, estable = 0, espera = 10000, bloqueo = 0, malas = 0;
  let prueba = null;           // { tipo: 'baja'|'sube', desde, ms, fallos }

  function poner(n) { i = n; aplicar(ESCALAS[i]); vaciar(ASIENTO); }
  function vaciar(ms) { muestras = []; suma = 0; ignorar = ms; }

  function decidir(ms) {
    if (prueba?.tipo === 'sube') {
      const p = prueba; prueba = null;
      if (ms > RAPIDO + 0.7) { espera = Math.min(espera * 2, 300000); estable = 0; poner(p.desde); return; }
      espera = Math.max(10000, espera / 2);
    }
    if (prueba?.tipo === 'baja') {
      if (ms > prueba.ms * 0.95) { if (++prueba.fallos >= 2) { const d = prueba.desde; prueba = null; bloqueo = TRAS_FALLO; malas = 0; if (d !== i) poner(d); return; } }
      else prueba = ms > LENTO ? { tipo: 'baja', desde: i, ms, fallos: 0 } : null;   // ha servido: si aún falta, se sigue desde aquí
    }
    if (ms > LENTO) {
      estable = 0;
      if (bloqueo > 0) return;
      if (i < ESCALAS.length - 1) {
        prueba ??= { tipo: 'baja', desde: i, ms, fallos: 0 };
        poner(Math.min(ESCALAS.length - 1, i + (ms > 33 ? 2 : 1)));
      } else { prueba = null; if (ms > MUY_LENTO && ++malas >= 3) { malas = 0; pedirNivelMenor(); } }
      return;
    }
    malas = 0;
    estable = ms <= RAPIDO ? estable + VENTANA : 0;
    if (i > 0 && estable >= espera) { estable = 0; prueba = { tipo: 'sube', desde: i }; poner(i - 1); }
  }

  return {
    get escala() { return ESCALAS[i]; }, get indice() { return i; },
    /** Duración real (ms) del último cuadro. Llamar solo con la partida en marcha y visible. */
    cuadro(ms) {
      if (!(ms > 0) || ms > 1000) return;           // cambio de pestaña o cuelgue suelto
      if (bloqueo > 0) bloqueo -= ms;
      if (ignorar > 0) { ignorar -= ms; return; }
      muestras.push(ms); suma += ms;
      if (suma < VENTANA || muestras.length < 10) return;
      muestras.sort((a, b) => a - b);
      const n = Math.max(1, Math.floor(muestras.length * 0.9));   // sin el 10 % peor: un tirón no es un equipo lento
      let s = 0; for (let k = 0; k < n; k++) s += muestras[k];
      vaciar(0); decidir(s / n);
    },
    /** Interrupción (menú, pausa, cambio de era): lo medido a medias no vale. */
    pausa() { if (muestras.length || ignorar < ASIENTO) vaciar(ASIENTO); },
    /** Cambio de nivel de calidad: se empieza a medir de nuevo a resolución completa. */
    reiniciar(n = 0) { i = Math.min(Math.max(n | 0, 0), ESCALAS.length - 1); prueba = null; estable = 0; bloqueo = 0; malas = 0; espera = 10000; aplicar(ESCALAS[i]); vaciar(ASIENTO); },
  };
}
