// Reparto de la generación de texturas entre núcleos. Si el navegador no permite trabajadores, o uno falla o no contesta,
// devuelve null y quien llama genera en el hilo principal: el resultado es idéntico, solo más lento.
const ESPERA_MAX = 20000;      // ms sin noticias de ningún trabajador antes de rendirse
const CIERRE = 15000;          // ms sin encargos antes de cerrarlos y liberar su memoria

let grupo = null, roto = false, serie = 0, tCierre = 0;
const cola = [];

function abrir() {
  if (grupo || roto) return grupo;
  if (typeof Worker === 'undefined') { roto = true; return null; }
  try {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    grupo = Array.from({ length: n }, () => {
      const t = { w: new Worker(new URL('./trabajador.js', import.meta.url), { type: 'module' }), tarea: null, reloj: 0 };
      t.w.onmessage = ({ data }) => { if (t.tarea?.id === data.id) acabar(t, data.error ? null : data.im); };
      t.w.onerror = () => rendirse();
      return t;
    });
  } catch { rendirse(); }
  return grupo;
}
function acabar(t, im) {
  clearTimeout(t.reloj); const tarea = t.tarea; t.tarea = null; tarea.ok(im); repartir();
}
function rendirse() {
  roto = true;
  const g = grupo ?? []; grupo = null;
  for (const t of g) { clearTimeout(t.reloj); t.w.terminate(); t.tarea?.ok(null); t.tarea = null; }
  for (const q of cola.splice(0)) q.ok(null);
}
function repartir() {
  clearTimeout(tCierre);
  if (!grupo) return;
  for (const t of grupo) {
    if (t.tarea || !cola.length) continue;
    t.tarea = cola.shift(); t.reloj = setTimeout(rendirse, ESPERA_MAX);
    const { id, nombre, N, semilla } = t.tarea;
    t.w.postMessage({ id, nombre, N, semilla });
  }
  if (!cola.length && grupo.every((t) => !t.tarea)) tCierre = setTimeout(() => { for (const t of grupo ?? []) t.w.terminate(); grupo = null; }, CIERRE);
}

/** Imágenes del material `nombre` (ver generar.js) o null si no hay trabajadores disponibles. */
export function enTrabajador(nombre, N, semilla) {
  if (!abrir()) return Promise.resolve(null);
  return new Promise((ok) => { cola.push({ id: ++serie, nombre, N, semilla, ok }); repartir(); });
}
