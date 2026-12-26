// Generación de las imágenes de un material (solo typed arrays, sin three ni DOM): la comparten el hilo principal y los trabajadores.
import { crearContexto, finalizar } from './texturas.js';

export function generarImagenes(def, N, semilla = 1) {
  const nombre = def.nombre;
  const c = crearContexto(N, semilla * 97 + nombre.length * 13 + (nombre.charCodeAt(0) | 0));
  def.generar(c, { semilla });
  return finalizar(c);
}
