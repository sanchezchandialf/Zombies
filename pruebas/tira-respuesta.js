// Tira de fotogramas de la respuesta del zombi (objetivo 2.4), sobre la partida real con ?auto=1&dios=1&sinui=1.
//   node pruebas/captura.mjs "<url>" salida.png --ancho 1280 --alto 720 --espera 15000 \
//     --eval "import('/pruebas/tira-respuesta.js').then(m=>m.tira('tiros'))"      // o 'ataque'; 'danio': sin dios ni sinui, borde rojo y dirección
const DT = 1 / 30;

export async function tira(modo = 'tiros') {
  const juego = window.juego;
  juego.detener();
  const R = juego.render.renderer, dibujar = R.render.bind(R);
  R.render = () => {};
  juego.director.actualizar = () => {};
  const sis = juego.sistemas.zombis, j = juego.jugadores[0];
  const paso = (n = 1) => { for (let i = 0; i < n; i++) juego.avanzar(DT); };
  sis.limpiar(); sis.navegacion.reconstruir?.();
  paso(30);
  if (modo === 'danio') return danio(juego, sis, j, paso, dibujar);
  const ataque = modo === 'ataque';
  const z = sis.generar('caminante', j.pos.x + (ataque ? 1.35 : 2.6), j.pos.z + (ataque ? 0.3 : 0.6), { emerger: false, vida: 400, semilla: 5 });
  z.velBase = 0;
  if (!ataque) z.cadenciaAtaque = 0.01, z.tCoolAtaque = 1e9; else z.tCoolAtaque = juego.tiempo.ahora + 0.5;
  paso(ataque ? 10 : 20);
  const columnas = 4, filas = 3, an = 320, al = 240;
  const hoja = document.createElement('canvas'); hoja.width = columnas * an; hoja.height = filas * al;
  const g = hoja.getContext('2d');
  const centro = { x: (z.pos.x + j.pos.x) / 2, y: 0.8, z: (z.pos.z + j.pos.z) / 2 };
  const foto = (n, rotulo) => {
    R.render = dibujar; juego.avanzar(1e-6); R.render = () => {};
    const foco = ataque ? centro : z.vivo ? { x: z.pos.x, y: 0.8, z: z.pos.z } : { x: z.visual.varilla?.cx ?? z.pos.x, y: 0.5, z: z.visual.varilla?.cz ?? z.pos.z };
    const p = juego.render.proyectar(foco, {}), c = R.domElement, k = c.width / c.clientWidth;
    const w = 300 * k, h = 225 * k, x = (n % columnas) * an, y = Math.floor(n / columnas) * al;
    g.drawImage(c, p.x * k - w / 2, p.y * k - h / 2, w, h, x, y, an, al);
    g.fillStyle = '#000'; g.fillRect(x, y, 230, 22); g.fillStyle = '#fff'; g.font = '15px sans-serif'; g.fillText(rotulo, x + 5, y + 16);
    g.strokeStyle = '#fff'; g.strokeRect(x, y, an, al);
  };
  const tiro = (cantidad, empuje) => {
    const dx = z.pos.x - j.pos.x, dz = z.pos.z - j.pos.z, l = Math.hypot(dx, dz) || 1;
    juego.combate.aplicarDanio(z, { cantidad, tipo: 'bala', empuje, atacante: j, dirX: dx / l, dirZ: dz / l, x: z.pos.x, z: z.pos.z });
  };
  let t = 0;
  // [avance en cuadros antes de la foto, acción antes de avanzar, rótulo]
  const guion = ataque
    ? [[0], [2], [2], [2], [2], [2], [1], [1], [2], [3], [4], [6]].map((a) => [a[0], null])
    : [[1, null, 'quieto'], [3, () => tiro(20, 3), 'tiro flojo'], [8, null], [3, () => tiro(40, 14), 'tiro fuerte'], [3, null], [8, null],
      [2, () => tiro(900, 16), 'tiro mortal'], [4, null], [4, null], [5, null], [8, null], [20, null]];
  for (let n = 0; n < guion.length; n++) {
    const [cuadros, accion, rot] = guion[n];
    accion?.();
    paso(cuadros); t += cuadros * DT;
    foto(n, `${t.toFixed(2)} s ${rot || (ataque && z.atk ? 'preparando' : '')}`);
  }
  hoja.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:720px;z-index:99999';
  document.body.appendChild(hoja);
  const v = z.visual.varilla;
  return { vivo: z.vivo, cadaverA: v ? +Math.hypot(v.cx - z.pos.x, v.cz - z.pos.z).toFixed(1) : null };
}

/** Un golpe fuerte desde la derecha, con la interfaz: congela las animaciones CSS para la foto. */
function danio(juego, sis, j, paso, dibujar) {
  const z = sis.generar('caminante', j.pos.x + 1.35, j.pos.z, { emerger: false, semilla: 5 });
  z.velBase = 0; z.danio = j.vidaMax * 0.22;
  const vida = j.vida;
  for (let i = 0; i < 90 && j.vida >= vida; i++) paso(1);
  paso(1);
  juego.render.renderer.render = dibujar; juego.avanzar(1e-6); juego.render.renderer.render = () => {};
  for (const a of document.getAnimations()) { a.pause(); a.currentTime = 60; }
  return { perdida: vida - j.vida };
}
