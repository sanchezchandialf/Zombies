// Medidor de rendimiento: tecla F8 (o ?fps=1). Apagado no cuesta nada: ni se crea el panel ni se cuenta nada.
// FPS = media de los últimos 10 s · «peores» = media del 1 % de cuadros más lentos (los tirones) · CPU = ms del juego por cuadro.
// Con el navegador sincronizado a la pantalla, los FPS no pasan de los hercios del monitor: para comparar, mirar también CPU y dibujos.

const VENTANA = 10000;

export function crearMedidor(juego) {
  let panel = null, cuadros = [], tPinta = 0, avanzarOrig = null, gpu = '';
  const R = () => juego.render?.renderer;

  function encender() {
    panel = document.createElement('div');
    panel.id = 'ez-medidor';
    panel.style.cssText = 'position:fixed;right:8px;top:42%;z-index:9999;padding:8px 11px;background:rgba(0,0,0,.72);color:#d8f5c8;font:12px/1.5 ui-monospace,Consolas,monospace;white-space:pre;pointer-events:none;border-radius:6px';
    document.body.appendChild(panel);
    const r = R(), gl = r?.getContext();
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER) ?? '').replace(/^ANGLE \(|\)$/g, '').slice(0, 58);
    cuadros = []; tPinta = 0;
    if (r) r.info.autoReset = false;
    // Envuelve solo esta instancia: al apagar se borra y vuelve el método original.
    avanzarOrig = juego.avanzar;
    let previo = performance.now();
    juego.avanzar = function (dt) {
      const a = performance.now();
      r?.info.reset();
      avanzarOrig.call(this, dt);
      const b = performance.now();
      cuadros.push({ t: a, d: a - previo, cpu: b - a }); previo = a;
      while (cuadros.length && a - cuadros[0].t > VENTANA) cuadros.shift();
      if (b - tPinta > 500 && cuadros.length > 5) { tPinta = b; pintar(); }
    };
    pintar();
  }
  function apagar() {
    delete juego.avanzar;
    const r = R(); if (r) r.info.autoReset = true;
    panel.remove(); panel = null; cuadros = [];
  }
  function pintar() {
    const r = R(), n = cuadros.length;
    if (n < 6) { panel.textContent = 'midiendo…'; return; }
    const ds = cuadros.slice(1).map((c) => c.d).sort((x, y) => y - x), media = ds.reduce((x, y) => x + y, 0) / ds.length;
    const k = Math.max(1, Math.round(ds.length * 0.01)), peor = ds.slice(0, k).reduce((x, y) => x + y, 0) / k;
    const cpu = cuadros.reduce((x, c) => x + c.cpu, 0) / n, I = r?.info.render, l = r?.domElement;
    panel.textContent =
      `FPS ${(1000 / media).toFixed(0)}   peores ${(1000 / peor).toFixed(0)}   (${Math.round((cuadros[n - 1].t - cuadros[0].t) / 1000)} s)\n` +
      `CPU ${cpu.toFixed(1)} ms   zombis ${juego.zombis.length}   día ${juego.estado.dia}\n` +
      `dibujos ${I?.calls ?? 0}   triángulos ${((I?.triangles ?? 0) / 1e6).toFixed(2)} M\n` +
      `calidad ${juego.render?.calidadActual ?? '—'}${juego.render?.calidadElegida === 'auto' ? ' (automática)' : ''}   ${l?.width}×${l?.height}` +
      `   resolución ${Math.round((juego.render?.escalaResolucion ?? 1) * 100)} %\n${gpu}`;
  }
  const alternar = () => (panel ? apagar() : encender());
  addEventListener('keydown', (e) => { if (e.code === 'F8' && !e.repeat) { e.preventDefault(); alternar(); } });
  if (juego.opciones.fps) encender();
  return { alternar, get activo() { return !!panel; } };
}
