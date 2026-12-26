// Tira de fotogramas de un disparo (objetivo 2.3): una fila por arma, columnas = antes, disparo y cuadros siguientes.
// En la página (con ?auto=1&sinui=1): import('/pruebas/tira-disparo.js').then(m => m.tira(['mosquete', 'trabuco']))
export async function tira(armas, cuadros = [0, 1, 2, 4]) {
  const juego = window.juego;
  const nextRaf = () => new Promise((r) => requestAnimationFrame(r));
  juego.detener(); await nextRaf();
  const R = juego.render.renderer, j = juego.jugadores[0];
  const W = 1280, H = 720, cw = W / cuadros.length, ch = H / armas.length;
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H;
  const g = lienzo.getContext('2d');
  const paso = () => { juego.avanzar(1 / 60); };
  for (const z of [...juego.zombis]) z.morir?.({});
  for (let fila = 0; fila < armas.length; fila++) {
    for (let i = 0; i < 90; i++) juego.avanzar(1 / 30);
    for (const z of [...juego.zombis]) z.morir?.({});
    // dirección despejada, preferiblemente horizontal en pantalla
    const rot = [Math.PI / 2, -Math.PI / 2, 0, Math.PI].find((a) => juego.fisica.lineaLibre?.(j.pos.x, j.pos.z, j.pos.x + Math.sin(a) * 6, j.pos.z + Math.cos(a) * 6)) ?? Math.PI / 2;
    const z = juego.sistemas.zombis.generar('caminante', j.pos.x + Math.sin(rot) * 4.5, j.pos.z + Math.cos(rot) * 4.5, { emerger: false, vida: 400 });
    j.rot = rot; if (z) z.aturdir?.(9);
    for (let i = 0; i < 20; i++) paso();
    const inst = juego.sistemas.combate.crearArma(armas[fila], j);
    const boca = j.pos.clone(); boca.y = 1.1;
    let n = 0;
    for (let col = 0; col < cuadros.length; col++) {
      while (n < cuadros[col]) {
        if (n === 0) {
          const a = z ? Math.atan2(z.pos.x - j.pos.x, z.pos.z - j.pos.z) : rot;
          juego.sistemas.combate.gatillo(j, inst, boca, a, true, true);
        }
        paso(); n++;
      }
      if (col === 0) paso();
      const c = R.domElement, k = c.width / W;
      // recorte centrado entre el jugador y el zombi
      const p = juego.render.proyectar({ x: j.pos.x + Math.sin(rot) * 2.3, y: 1, z: j.pos.z + Math.cos(rot) * 2.3 });
      const px = p.x * (W / c.clientWidth), py = p.y * (H / c.clientHeight);
      const rw = 520, rh = rw * (ch / cw);
      g.drawImage(c, Math.max(0, px - rw / 2) * k, Math.max(0, py - rh / 2) * k, rw * k, rh * k, col * cw, fila * ch, cw, ch);
      g.fillStyle = '#000'; g.fillRect(col * cw, fila * ch, 190, 20);
      g.fillStyle = '#fff'; g.font = '14px monospace';
      g.fillText(col ? `${armas[fila]} +${cuadros[col]}` : 'antes', col * cw + 4, fila * ch + 15);
    }
  }
  Object.assign(lienzo.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: 99999 });
  document.body.appendChild(lienzo);
  R.render = () => {};
  return 'ok';
}
