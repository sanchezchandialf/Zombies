// Parte «en la página» de pruebas/atascos.mjs (objetivo 2.1). Se carga con import('/pruebas/atascos-pagina.js') sobre
// ?auto=1&dia=N&rol=soldado&dios=1&sinui=1 y devuelve un resumen por mapa. No dibuja: avanza solo entrada, jugadores y física.
//   atascos  = velocidad < 15 % de la pedida durante > 0,25 s habiendo salida tangencial libre
//   temblores = recorridos con ≥ 4 inversiones bruscas de la dirección de avance (oscilación de posición)
//   aire / atraviesa = diferencia entre las cajas de choque y lo dibujado en la franja de altura 0,35–1,3 m

const DT = 1 / 30, PIEL = 0.02;
const CAPA = { ESTATICO: 1, JUGADOR: 2, ZOMBI: 4, VEHICULO: 8, PROP: 16, ESTRUCTURA: 32 };
const SUELTOS = CAPA.ESTATICO | CAPA.VEHICULO | CAPA.PROP | CAPA.ESTRUCTURA;

function semilla(s) { return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export async function medir(o = {}) {
  const juego = window.juego, f = juego.fisica, ent = juego.entrada;
  const maxCuerpos = o.maxCuerpos ?? 160, nRutas = o.rutas ?? 14;
  const rnd = semilla(o.semilla ?? 7);
  // esperar a que haya mapa y jugador
  for (let i = 0; i < 400 && !(juego.escenarios?.actual && juego.jugadores.length && juego.estado.fase === 'jugando'); i++) await new Promise((r) => setTimeout(r, 50));
  juego.detener();
  juego.render.renderer.render = () => {};
  const j = juego.jugadores[0];
  const mapa = juego.escenarios.actual;
  const sis = ['entrada', 'jugadores', 'fisica'].map((n) => juego._orden.find((s) => s.nombre === n).sis);
  const t = juego.tiempo;
  const paso = () => { t.dtReal = DT; t.dt = DT; t.real += DT; t.ahora += DT; t.cuadro++; for (const s of sis) s.actualizar?.(DT); };
  const quitarZombis = () => { j.cuerpo.mascara &= ~CAPA.ZOMBI; };
  for (let i = 0; i < 6; i++) { juego.avanzar(DT); }
  const vmax = j.rol.velocidad * (j.mods?.velocidad ?? 1);
  const R = j.radio;
  const apuntar = (mx, mz) => { const l = Math.hypot(mx, mz) || 1; ent.simular(0, { moverX: mx, moverZ: mz, dirApuntar: { x: mx / l, z: mz / l } }); };

  // ───────── recorrido genérico ─────────
  const res = { carreras: 0, omitidas: 0, atascos: 0, temblores: 0, detalle: [] };
  function recorrer(x0, z0, T, guia, etiqueta, ctx = res) {
    if (!f.libre(x0, z0, R + PIEL, SUELTOS)) { ctx.omitidas++; return null; }
    j.teletransportar(x0, z0); j.vx = j.vz = 0; quitarZombis(); j.invulT = 99;
    let px = x0, pz = z0, ox = 0, oz = 0, parado = 0, atasco = false, nAtasco = 0, inv = 0, desv = 0, tPedido = 0;
    const n = Math.ceil(T / DT);
    let pedidoX = 0, pedidoZ = 0, k = 0; const hist = [];
    for (; k < n; k++) {
      const g = guia(j.pos.x, j.pos.z, k);
      if (!g) break;
      pedidoX = g[0]; pedidoZ = g[1]; apuntar(pedidoX, pedidoZ); quitarZombis(); paso();
      const dx = j.pos.x - px, dz = j.pos.z - pz, v = Math.hypot(dx, dz) / DT;
      if (k * DT > 0.2) {
        tPedido += DT;
        if (v < 0.15 * vmax) {
          parado += DT;
          if (parado > 0.25 && !atasco) {
            const base = Math.atan2(pedidoZ, pedidoX);
            // ¿había salida? alguna dirección dentro de ±80° del deseo con 0,2 m libres
            let salida = false, tang = 1;
            // contacto más cercano: si la dirección pedida va de frente contra la superficie no hay deslizamiento posible
            let mejorD = 1e9;
            for (const b of f.enCirculo(j.pos.x, j.pos.z, R + 0.1, SUELTOS, [])) {
              if (b.sensor || !b.activo) continue;
              let nx, nz, d;
              if (b.forma === 'circulo') { nx = j.pos.x - b.x; nz = j.pos.z - b.z; d = Math.hypot(nx, nz) - b.radio; }
              else {
                const cs = Math.cos(b.rot), sn = Math.sin(b.rot), dx = j.pos.x - b.x, dz = j.pos.z - b.z, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
                const qx = Math.max(-b.hx, Math.min(b.hx, lx)), qz = Math.max(-b.hz, Math.min(b.hz, lz)), ex = lx - qx, ez = lz - qz;
                nx = (ex * cs + ez * sn); nz = (-ex * sn + ez * cs); d = Math.hypot(ex, ez);
              }
              if (d < mejorD) { mejorD = d; const l = Math.hypot(nx, nz) || 1; tang = Math.sqrt(Math.max(0, 1 - ((nx / l) * Math.cos(base) + (nz / l) * Math.sin(base)) ** 2)); }
            }
            for (let a = -80; a <= 80 && !salida; a += 10) {
              const ang = base + a * Math.PI / 180, qx = j.pos.x + Math.cos(ang) * 0.2, qz = j.pos.z + Math.sin(ang) * 0.2;
              if (f.libre(qx, qz, R + 0.005, SUELTOS) && qx > f.limites.minX + R && qx < f.limites.maxX - R && qz > f.limites.minZ + R && qz < f.limites.maxZ - R) salida = true;
            }
            if (salida && tang > 0.26) { atasco = true; nAtasco++; }
          }
        } else { parado = 0; atasco = false; }
        const m1 = Math.hypot(dx, dz), m0 = Math.hypot(ox, oz);
        if (m1 > 0.02 && m0 > 0.02 && (dx * ox + dz * oz) / (m1 * m0) < -0.3) inv++;
        if (m1 > 0.02) { ox = dx; oz = dz; }
      }
      px = j.pos.x; pz = j.pos.z; hist.push([+px.toFixed(3), +pz.toFixed(3), +pedidoX.toFixed(2), +pedidoZ.toFixed(2)]); if (hist.length > 12) hist.shift();
    }
    ctx.carreras++;
    const out = { atasco: nAtasco, temblor: inv >= 4, x: +j.pos.x.toFixed(2), z: +j.pos.z.toFixed(2), k };
    if (nAtasco) ctx.atascos++;
    if (out.temblor) ctx.temblores++;
    if ((nAtasco || out.temblor) && ctx.detalle.length < 12) ctx.detalle.push({ etiqueta, atasco: nAtasco, inversiones: inv, x0: +x0.toFixed(1), z0: +z0.toFixed(1), fin: [out.x, out.z], ult: hist.slice(-8) });
    return out;
  }

  // Seguir una ruta sin saltos: el índice solo avanza (al punto más cercano de una ventana) y se apunta unos 0,9 m por delante.
  const seguir = (ruta, paso) => {
    let i = 0; const meta = ruta[ruta.length - 1], mira = Math.max(2, Math.round(0.9 / paso));
    return (x, z) => {
      let mejor = i, md = 1e9;
      for (let q = i; q < Math.min(ruta.length, i + 14); q++) { const d = Math.hypot(ruta[q][0] - x, ruta[q][1] - z); if (d < md) { md = d; mejor = q; } }
      i = mejor;
      if (Math.hypot(meta[0] - x, meta[1] - z) < 0.45) return null;
      const t = ruta[Math.min(ruta.length - 1, i + mira)], dx = t[0] - x, dz = t[1] - z, l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    };
  };
  if (o.traza) {
    const q = o.traza; j.teletransportar(q.x, q.z); j.vx = j.vz = 0; j.invulT = 99; const pts = [];
    for (let k = 0; k < Math.ceil(q.T / DT); k++) { apuntar(q.dx, q.dz); quitarZombis(); paso(); pts.push([+j.pos.x.toFixed(3), +j.pos.z.toFixed(3), +j.vx.toFixed(2), +j.vz.toFixed(2)]); }
    const cerca = f.enCirculo(q.x, q.z, 6, SUELTOS, []).filter((b) => !b.sensor).map((b) => ({ f: b.forma, x: +b.x.toFixed(2), z: +b.z.toFixed(2), r: b.radio, hx: b.hx, hz: b.hz, rot: +(b.rot || 0).toFixed(3) }));
    return { pts, cerca };
  }
  // ───────── 1. muros, objetos y esquinas ─────────
  const estaticos = f.estaticos.filter((c) => c.activo && !c.sensor && !c._invisible && (c.mascara & CAPA.JUGADOR) && (c.capa & SUELTOS));
  const orden = estaticos.map((c) => [rnd(), c]).sort((a, b) => a[0] - b[0]).slice(0, maxCuerpos).map((p) => p[1]);
  const L = 1.6;
  const lanzar = (Px, Pz, nx, nz, alfaGrados, signo, etiqueta, ctx) => {
    const a = alfaGrados * Math.PI / 180, tx = -nz * signo, tz = nx * signo;
    const sx = Px + nx * L - tx * L / Math.tan(a), sz = Pz + nz * L - tz * L / Math.tan(a);
    const dx = tx * Math.cos(a) - nx * Math.sin(a), dz = tz * Math.cos(a) - nz * Math.sin(a);
    return recorrer(sx, sz, (L / Math.sin(a)) / vmax + 1.3, () => [dx, dz], etiqueta, ctx);
  };
  const muros = { carreras: 0, omitidas: 0, atascos: 0, temblores: 0, detalle: [] };
  const esquinas = { carreras: 0, omitidas: 0, atascos: 0, temblores: 0, detalle: [] };
  for (const c of orden) {
    const nombre = `${c.forma}@${c.x.toFixed(1)},${c.z.toFixed(1)}`;
    for (const alfa of [30, 45, 60]) {
      const signo = rnd() < 0.5 ? -1 : 1;
      if (c.forma === 'circulo') {
        const ang = rnd() * Math.PI * 2, nx = Math.cos(ang), nz = Math.sin(ang);
        lanzar(c.x + nx * c.radio, c.z + nz * c.radio, nx, nz, alfa, signo, `${nombre} α${alfa}`, muros);
      } else {
        const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
        const cara = Math.floor(rnd() * 4), eje = cara < 2 ? 0 : 1, s = cara % 2 ? 1 : -1;
        const nlx = eje === 0 ? s : 0, nlz = eje === 1 ? s : 0;
        const semi = eje === 0 ? c.hz : c.hx, u = (rnd() * 2 - 1) * Math.min(semi * 0.6, 1.5);
        const plx = eje === 0 ? s * c.hx : u, plz = eje === 1 ? s * c.hz : u;
        lanzar(c.x + plx * cs + plz * sn, c.z - plx * sn + plz * cs, nlx * cs + nlz * sn, -nlx * sn + nlz * cs, alfa, signo, `${nombre} α${alfa}`, muros);
      }
    }
    if (c.forma === 'caja') {
      const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        if (rnd() < 0.5) continue;
        const clx = sx * c.hx, clz = sz * c.hz, cx = c.x + clx * cs + clz * sn, cz = c.z - clx * sn + clz * cs;
        const dl = Math.atan2(sz, sx) + (rnd() < 0.5 ? -1 : 1) * (0.2 + rnd() * 0.5); // diagonal exterior desviada
        const wlx = Math.cos(dl), wlz = Math.sin(dl), dwx = wlx * cs + wlz * sn, dwz = -wlx * sn + wlz * cs;
        recorrer(cx + dwx * 3 - dwz * 0.3, cz + dwz * 3 + dwx * 0.3, 3 / vmax + 1.2, () => [-dwx, -dwz], `${nombre} esquina`, esquinas);
      }
    }
  }
  // bordes del mapa
  const lim = f.limites;
  for (const [x, z, dx, dz] of [[0, 0, 1, 0.5], [0, 0, -1, 0.5], [0, 0, 0.5, 1], [0, 0, 0.5, -1], [0, 0, 1, -0.5], [0, 0, -1, -0.5]]) {
    recorrer(x, z, 14, () => [dx, dz], `borde ${dx},${dz}`, muros);
  }

  // ───────── 2. rutas por pasillos estrechos (huecos, puertas, entre objetos) ─────────
  const cel = 0.25, W = Math.ceil((lim.maxX - lim.minX) / cel), H = Math.ceil((lim.maxZ - lim.minZ) / cel);
  const libre = new Uint8Array(W * H);
  const centro = (i, jj) => [lim.minX + (i + 0.5) * cel, lim.minZ + (jj + 0.5) * cel];
  for (let jj = 0; jj < H; jj++) for (let i = 0; i < W; i++) { const [x, z] = centro(i, jj); libre[jj * W + i] = f.libre(x, z, R + 0.05, SUELTOS) && x > lim.minX + R && x < lim.maxX - R && z > lim.minZ + R && z < lim.maxZ - R ? 1 : 0; }
  const ini = mapa.inicioJugadores?.[0] ?? { x: 0, z: 0 };
  const celdaDe = (x, z) => [Math.floor((x - lim.minX) / cel), Math.floor((z - lim.minZ) / cel)];
  const bfs = (si, sj) => {
    const dist = new Int32Array(W * H).fill(-1), padre = new Int32Array(W * H).fill(-1), cola = [sj * W + si];
    dist[sj * W + si] = 0;
    for (let h = 0; h < cola.length; h++) {
      const k = cola[h], ci = k % W, cj = (k - ci) / W;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = ci + di, b = cj + dj;
        if (a < 0 || b < 0 || a >= W || b >= H || !libre[b * W + a] || dist[b * W + a] >= 0) continue;
        if (di && dj && (!libre[cj * W + a] || !libre[b * W + ci])) continue; // sin cortar esquinas
        dist[b * W + a] = dist[k] + 1; padre[b * W + a] = k; cola.push(b * W + a);
      }
    }
    return { dist, padre, cola };
  };
  const rutas = { carreras: 0, omitidas: 0, atascos: 0, temblores: 0, detalle: [], llegadas: 0, sinSalida: 0 };
  let [si, sj] = celdaDe(ini.x, ini.z);
  if (!libre[sj * W + si]) { for (let r = 1; r < 40 && !libre[sj * W + si]; r++) for (let d = -r; d <= r; d++) { for (const [a, b] of [[si + d, sj - r], [si + d, sj + r], [si - r, sj + d], [si + r, sj + d]]) if (a >= 0 && b >= 0 && a < W && b < H && libre[b * W + a] && !libre[sj * W + si]) { si = a; sj = b; } } }
  const mayor = bfs(si, sj);
  const candidatos = mayor.cola;
  for (let r = 0; r < nRutas && candidatos.length > 100; r++) {
    // origen y destino al azar dentro de la componente del inicio, lejos entre sí
    const a = candidatos[Math.floor(rnd() * candidatos.length)];
    const ai = a % W, aj = (a - ai) / W, g = bfs(ai, aj);
    const lejos = g.cola.filter((k) => g.dist[k] > 60 && g.dist[k] < 160);
    if (!lejos.length) continue;
    const b = lejos[Math.floor(rnd() * lejos.length)];
    const ruta = []; for (let k = b; k >= 0; k = g.padre[k]) { const ci = k % W, cj = (k - ci) / W; ruta.push(centro(ci, cj)); }
    ruta.reverse();
    const meta = ruta[ruta.length - 1];
    const T = (ruta.length * cel) / vmax * 2.2 + 3;
    const [x0, z0] = ruta[0];
    const out = recorrer(x0, z0, T, seguir(ruta, cel), `ruta ${r}`, rutas);
    if (out) { if (Math.hypot(meta[0] - j.pos.x, meta[1] - j.pos.z) < 1) rutas.llegadas++; else rutas.sinSalida++; }
  }

  // ── 2b. huecos estrechos: rutas que cruzan por el punto más justo (pasillos de 0,9–1,5 m, puertas, entre objetos) ──
  const celF = 0.15, WF = Math.ceil((lim.maxX - lim.minX) / celF), HF = Math.ceil((lim.maxZ - lim.minZ) / celF);
  const justo = new Uint8Array(WF * HF), ancho = new Uint8Array(WF * HF);
  const dentroLim = (x, z, m) => x > lim.minX + m && x < lim.maxX - m && z > lim.minZ + m && z < lim.maxZ - m;
  for (let jj = 0; jj < HF; jj++) for (let i = 0; i < WF; i++) {
    const x = lim.minX + (i + 0.5) * celF, z = lim.minZ + (jj + 0.5) * celF;
    justo[jj * WF + i] = dentroLim(x, z, R + 0.03) && f.libre(x, z, R + 0.03, SUELTOS) ? 1 : 0;
  }
  const estrecha = [];
  for (let jj = 1; jj < HF - 1; jj++) for (let i = 1; i < WF - 1; i++) {
    if (!justo[jj * WF + i]) continue;
    const x = lim.minX + (i + 0.5) * celF, z = lim.minZ + (jj + 0.5) * celF;
    if (!(dentroLim(x, z, R + 0.35) && f.libre(x, z, R + 0.35, SUELTOS))) estrecha.push(jj * WF + i);
  }
  const bfsF = (k0) => {
    const padre = new Int32Array(WF * HF).fill(-2), dist = new Int32Array(WF * HF), cola = [k0];
    padre[k0] = -1;
    for (let h = 0; h < cola.length && dist[cola[h]] < 70; h++) {
      const k = cola[h], ci = k % WF, cj = (k - ci) / WF;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = ci + di, b = cj + dj;
        if (a < 0 || b < 0 || a >= WF || b >= HF || !justo[b * WF + a] || padre[b * WF + a] !== -2) continue;
        if (di && dj && (!justo[cj * WF + a] || !justo[b * WF + ci])) continue;
        padre[b * WF + a] = k; dist[b * WF + a] = dist[k] + 1; cola.push(b * WF + a);
      }
    }
    return { padre, dist, cola };
  };
  const huecos = { carreras: 0, omitidas: 0, atascos: 0, temblores: 0, detalle: [], estrechos: estrecha.length, llegadas: 0, probados: 0 };
  const nHuecos = o.huecos ?? 24;
  for (let r = 0, intentos = 0; r < nHuecos && estrecha.length && intentos < nHuecos * 6; intentos++) {
    const n0 = estrecha[Math.floor(rnd() * estrecha.length)], g = bfsF(n0);
    const traza = (k) => { const p = []; for (; k >= 0; k = g.padre[k]) p.push(k); return p; }; // de k hasta n0
    const lejos = g.cola.filter((k) => g.dist[k] >= 45 && g.dist[k] <= 60);
    const dirDe = (k) => { const t = traza(k).reverse(), q = t[Math.min(14, t.length - 1)]; const dx = (q % WF) - (n0 % WF), dz = Math.floor(q / WF) - Math.floor(n0 / WF), l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    let A = null, B = null;
    for (let t = 0; t < 40 && lejos.length > 1 && !B; t++) { const a = lejos[Math.floor(rnd() * lejos.length)], b = lejos[Math.floor(rnd() * lejos.length)]; const da = dirDe(a), db = dirDe(b); if (da[0] * db[0] + da[1] * db[1] < -0.5) { A = a; B = b; } }
    if (!B) continue;
    const ruta = traza(A).map((k) => [lim.minX + ((k % WF) + 0.5) * celF, lim.minZ + (Math.floor(k / WF) + 0.5) * celF]);
    const tb = traza(B).reverse().map((k) => [lim.minX + ((k % WF) + 0.5) * celF, lim.minZ + (Math.floor(k / WF) + 0.5) * celF]);
    ruta.push(...tb.slice(1));
    const meta = ruta[ruta.length - 1];
    const out = recorrer(ruta[0][0], ruta[0][1], (ruta.length * celF) / vmax * 2.5 + 3, seguir(ruta, celF), `hueco ${r}@${(lim.minX + (n0 % WF) * celF).toFixed(1)},${(lim.minZ + Math.floor(n0 / WF) * celF).toFixed(1)}`, huecos);
    if (out) { r++; huecos.probados++; if (Math.hypot(meta[0] - j.pos.x, meta[1] - j.pos.z) < 1) huecos.llegadas++; }
  }

  // ───────── 3. sin atravesar muros a velocidad de esquiva/vehículo ─────────
  const tunel = { pruebas: 0, atraviesa: 0, detalle: [] };
  const finos = estaticos.filter((c) => c.forma === 'caja' && Math.min(c.hx, c.hz) * 2 <= 0.7).slice(0, 25);
  for (const c of finos) {
    for (const v of [22, 40, 80, 130]) {
      const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      const eje = c.hx < c.hz ? 0 : 1; // atravesar por la cara fina
      const nlx = eje === 0 ? 1 : 0, nlz = eje === 1 ? 1 : 0;
      const nx = nlx * cs + nlz * sn, nz = -nlx * sn + nlz * cs;
      const sx = c.x - nx * 1.4, sz = c.z - nz * 1.4;
      if (!f.libre(sx, sz, R + PIEL, SUELTOS)) continue;
      j.teletransportar(sx, sz); quitarZombis(); j.invulT = 99;
      ent.simular(0, { moverX: 0, moverZ: 0 });
      // cuerpo lanzado como proyectil (choque, explosión, vehículo): usa la velocidad del cuerpo directamente
      j.cuerpo.vx = nx * v; j.cuerpo.vz = nz * v;
      const antes = (sx - c.x) * nx + (sz - c.z) * nz;
      for (let k = 0; k < 6; k++) { j.vx = j.cuerpo.vx; j.vz = j.cuerpo.vz; j._sx = j.vx; j._sz = j.vz; paso(); }
      const despues = (j.cuerpo.x - c.x) * nx + (j.cuerpo.z - c.z) * nz;
      tunel.pruebas++;
      if (despues * antes < 0 && Math.abs(despues) > 0.05) { tunel.atraviesa++; if (tunel.detalle.length < 6) tunel.detalle.push({ cuerpo: `${c.x.toFixed(1)},${c.z.toFixed(1)}`, grosor: +(Math.min(c.hx, c.hz) * 2).toFixed(2), v }); }
    }
  }
  ent.simular(0, null);

  // ───────── 3b. bajar de vehículos: nunca dentro de un objeto o muro ─────────
  const bajadas = { pruebas: 0, dentro: 0, sinHueco: 0, detalle: [] };
  {
    const ids = Object.keys(juego.vehiculos.VEHICULOS);
    const cerca = orden.slice(0, 60);
    for (const id of ids) {
      const hx = juego.vehiculos.VEHICULOS[id].hx, hz = juego.vehiculos.VEHICULOS[id].hz;
      for (let q = 0; q < (o.bajadas ?? 14); q++) {
        // vehículo pegado a un muro/objeto (a veces entre dos) con giro al azar
        const b = cerca[Math.floor(rnd() * cerca.length)], a = rnd() * Math.PI * 2, rot = rnd() * Math.PI * 2;
        const d = (b.forma === 'circulo' ? b.radio : b.rb) + Math.max(hx, hz) * (0.6 + rnd() * 0.5) + 0.1;
        const vx = b.x + Math.cos(a) * d, vz = b.z + Math.sin(a) * d;
        if (!dentroLim(vx, vz, 2)) continue;
        const v = juego.vehiculos.crear(id, { x: vx, z: vz, rot });
        if (!v) continue;
        j.teletransportar(vx, vz); j.invulT = 99;
        if (!v.subir(j)) { v.liberar?.(); continue; }
        paso();
        v.bajar(false);
        bajadas.pruebas++;
        const px = j.pos.x, pz = j.pos.z;
        const bad = !f.libre(px, pz, R - 0.02, SUELTOS) || !dentroLim(px, pz, R - 0.02);
        if (bad) { bajadas.dentro++; if (bajadas.detalle.length < 6) bajadas.detalle.push({ id, v: [+vx.toFixed(1), +vz.toFixed(1)], jugador: [+px.toFixed(2), +pz.toFixed(2)] }); }
        if (Math.hypot(px - vx, pz - vz) < 0.01) bajadas.sinHueco++;
        // tras unos cuadros el jugador no debe seguir clavado: se retira el vehículo
        v.liberar?.(); const i = juego.vehiculos.lista.indexOf(v); if (i >= 0) juego.vehiculos.lista.splice(i, 1);
        j.vehiculo = null; j.emplazamiento = null;
        for (let k = 0; k < 3; k++) paso();
      }
    }
  }

  // ───────── 4. caja de choque frente a lo dibujado ─────────
  const dib = comparar(juego, mapa, estaticos, lim);

  return {
    mapa: mapa.id, vmax: +vmax.toFixed(2), estaticos: estaticos.length,
    muros: recorte(muros), esquinas: recorte(esquinas), rutas: recorte(rutas), huecos: recorte(huecos), tunel, bajadas, dibujo: dib,
    errores: [],
  };
}
const recorte = (r) => ({ ...r, detalle: r.detalle.slice(0, 6) });

// Franja de altura que cubre al jugador: lo que se dibuja ahí debe tener caja de choque y viceversa.
function comparar(juego, mapa, estaticos, lim) {
  const c = 0.1, X0 = lim.minX - 3, Z0 = lim.minZ - 3, W = Math.ceil((lim.maxX - lim.minX + 6) / c), H = Math.ceil((lim.maxZ - lim.minZ + 6) / c);
  const dibujo = new Uint8Array(W * H), choque = new Uint8Array(W * H), fuente = new Uint8Array(W * H), nombres = ['?'];
  let fuenteActual = 0;
  const Y0 = 0.35, Y1 = 1.3;
  const marcar = (x, z) => { const i = Math.floor((x - X0) / c), k = Math.floor((z - Z0) / c); if (i >= 0 && k >= 0 && i < W && k < H) { dibujo[k * W + i] = 1; fuente[k * W + i] = fuenteActual; } };
  // polígono convexo (en XZ) recortado a la franja
  const recortarY = (pts, y, mantenerArriba) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], da = mantenerArriba ? a[1] - y : y - a[1], db = mantenerArriba ? b[1] - y : y - b[1];
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const u = da / (da - db); out.push([a[0] + (b[0] - a[0]) * u, y, a[2] + (b[2] - a[2]) * u]); }
    }
    return out;
  };
  const linea = (a, b) => { const d = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(d / (c * 0.5))); for (let i = 0; i <= n; i++) marcar(a[0] + (b[0] - a[0]) * i / n, a[2] + (b[2] - a[2]) * i / n); };
  const rellenar = (poly) => {
    for (let i = 0; i < poly.length; i++) linea(poly[i], poly[(i + 1) % poly.length]);
    if (poly.length < 3) return;
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
    for (const p of poly) { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mnz = Math.min(mnz, p[2]); mxz = Math.max(mxz, p[2]); }
    if ((mxx - mnx) * (mxz - mnz) < c * c * 0.5) return;
    let signo = 0;
    for (let i = 0; i < poly.length && !signo; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], d = poly[(i + 2) % poly.length]; const cr = (b[0] - a[0]) * (d[2] - b[2]) - (b[2] - a[2]) * (d[0] - b[0]); if (Math.abs(cr) > 1e-9) signo = cr > 0 ? 1 : -1; }
    if (!signo) return;
    for (let z = Math.ceil((mnz - Z0) / c); z <= Math.floor((mxz - Z0) / c); z++) for (let x = Math.ceil((mnx - X0) / c); x <= Math.floor((mxx - X0) / c); x++) {
      const px = X0 + (x + 0.5) * c, pz = Z0 + (z + 0.5) * c;
      let dentro = true;
      for (let i = 0; i < poly.length && dentro; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (((b[0] - a[0]) * (pz - a[2]) - (b[2] - a[2]) * (px - a[0])) * signo < 0) dentro = false; }
      if (dentro && x >= 0 && z >= 0 && x < W && z < H) { dibujo[z * W + x] = 1; fuente[z * W + x] = fuenteActual; }
    }
  };
  const V3 = juego.jugadores[0].pos.constructor, M4 = mapa.grupo.matrixWorld.constructor;
  const va = new V3(), vb = new V3(), vc = new V3(), M = new M4(), esq = new V3();
  mapa.grupo.updateMatrixWorld(true);
  let tris = 0;
  const procesar = (mesh, mat) => {
    { let nom = (mesh.name || mesh.parent?.name || mesh.geometry.type) + (mesh.material?.name ? '/' + mesh.material.name : ''); let q = nombres.indexOf(nom); if (q < 0 && nombres.length < 250) { nombres.push(nom); q = nombres.length - 1; } fuenteActual = Math.max(q, 0); }
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
    if (!pos) return;
    const n = idx ? idx.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      va.fromBufferAttribute(pos, i0).applyMatrix4(mat); vb.fromBufferAttribute(pos, i1).applyMatrix4(mat); vc.fromBufferAttribute(pos, i2).applyMatrix4(mat);
      const ymin = Math.min(va.y, vb.y, vc.y), ymax = Math.max(va.y, vb.y, vc.y);
      if (ymax < Y0 || ymin > Y1) continue;
      let poly = [[va.x, va.y, va.z], [vb.x, vb.y, vb.z], [vc.x, vc.y, vc.z]];
      poly = recortarY(poly, Y0, true); if (poly.length < 2) continue;
      poly = recortarY(poly, Y1, false); if (poly.length < 2) continue;
      rellenar(poly); tris++;
    }
  };
  mapa.grupo.traverse((h) => {
    if (!h.isMesh || !h.visible || !h.geometry) return;
    if (h.material && (h.material.transparent && h.material.opacity < 0.4)) return;
    if (h.isInstancedMesh) {
      if (!h.geometry.boundingBox) h.geometry.computeBoundingBox();
      for (let i = 0; i < h.count; i++) {
        h.getMatrixAt(i, M); M.premultiply(h.matrixWorld);
        const bb = h.geometry.boundingBox; let ymn = 1e9, ymx = -1e9;
        for (let q = 0; q < 8; q++) { esq.set(q & 1 ? bb.max.x : bb.min.x, q & 2 ? bb.max.y : bb.min.y, q & 4 ? bb.max.z : bb.min.z).applyMatrix4(M); ymn = Math.min(ymn, esq.y); ymx = Math.max(ymx, esq.y); }
        if (ymx < Y0 || ymn > Y1) continue;
        procesar(h, M);
      }
    } else procesar(h, h.matrixWorld);
  });
  // cajas de choque
  for (const b of estaticos) {
    const r = b.rb + c, i0 = Math.max(0, Math.floor((b.x - r - X0) / c)), i1 = Math.min(W - 1, Math.floor((b.x + r - X0) / c));
    const k0 = Math.max(0, Math.floor((b.z - r - Z0) / c)), k1 = Math.min(H - 1, Math.floor((b.z + r - Z0) / c));
    const cs = Math.cos(b.rot || 0), sn = Math.sin(b.rot || 0);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const px = X0 + (i + 0.5) * c - b.x, pz = Z0 + (k + 0.5) * c - b.z;
      let dentro;
      if (b.forma === 'circulo') dentro = px * px + pz * pz <= b.radio * b.radio;
      else { const lx = px * cs - pz * sn, lz = px * sn + pz * cs; dentro = Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz; }
      if (dentro) choque[k * W + i] = 1;
    }
  }
  const dilatar = (src, rad) => {
    const tmp = new Uint8Array(W * H), out = new Uint8Array(W * H);
    for (let k = 0; k < H; k++) { let ult = -1e9; for (let i = 0; i < W; i++) { if (src[k * W + i]) ult = i; if (i - ult <= rad) tmp[k * W + i] = 1; } ult = 1e9; for (let i = W - 1; i >= 0; i--) { if (src[k * W + i]) ult = i; if (ult - i <= rad) tmp[k * W + i] = 1; } }
    for (let i = 0; i < W; i++) { let ult = -1e9; for (let k = 0; k < H; k++) { if (tmp[k * W + i]) ult = k; if (k - ult <= rad) out[k * W + i] = 1; } ult = 1e9; for (let k = H - 1; k >= 0; k--) { if (tmp[k * W + i]) ult = k; if (ult - k <= rad) out[k * W + i] = 1; } }
    return out;
  };
  const TOL = 2; // 0,2 m
  // «Aire»: solo importa el borde de la caja de choque (donde se topa el jugador), no su interior hueco (edificios cerrados).
  const borde = new Uint8Array(W * H);
  for (let k = 1; k < H - 1; k++) for (let i = 1; i < W - 1; i++) { const q = k * W + i; if (choque[q] && (!choque[q - 1] || !choque[q + 1] || !choque[q - W] || !choque[q + W])) borde[q] = 1; }
  const dibD = dilatar(dibujo, 3), choD = dilatar(choque, TOL);
  const agrupar = (a, ref) => {
    // componentes conexas de celdas de `a` que no están en `ref`
    const vis = new Uint8Array(W * H), grupos = [];
    let total = 0;
    for (let s = 0; s < W * H; s++) {
      if (!a[s] || ref[s] || vis[s]) continue;
      const pila = [s]; vis[s] = 1; let n = 0, sx = 0, sz = 0; const lista = [];
      while (pila.length) {
        const k = pila.pop(), i = k % W, z = (k - i) / W; n++; sx += i; sz += z; lista.push(k);
        for (const [di, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a2 = i + di, b2 = z + dz; if (a2 < 0 || b2 < 0 || a2 >= W || b2 >= H) continue; const q = b2 * W + a2; if (a[q] && !ref[q] && !vis[q]) { vis[q] = 1; pila.push(q); } }
      }
      total += n;
      if (n * c * c >= 0.1) { const srcs = {}; for (const q of lista) srcs[nombres[fuente[q]]] = (srcs[nombres[fuente[q]]] || 0) + 1; grupos.push({ m2: +(n * c * c).toFixed(2), x: +(X0 + sx / n * c).toFixed(1), z: +(Z0 + sz / n * c).toFixed(1), fuente: Object.entries(srcs).sort((p, q) => q[1] - p[1]).slice(0, 2).map((e) => e[0]).join('|') }); }
    }
    grupos.sort((p, q) => q.m2 - p.m2);
    return { m2: +(total * c * c).toFixed(1), grupos: grupos.length, peores: grupos.slice(0, 6) };
  };
  return { triangulos: tris, aire: agrupar(borde, dibD), atraviesa: agrupar(dibujo, choD) };
}
