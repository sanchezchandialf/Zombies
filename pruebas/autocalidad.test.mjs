// Calidad automática con equipos simulados: cada cuadro tarda fijo + pixeles·escala², redondeado hacia arriba a la pantalla (hz).
import { crearAutoCalidad, ESCALAS } from '../src/render/autocalidad.js';
let ok = 0, mal = 0;
const comprobar = (c, t) => { if (c) ok++; else { mal++; console.log('FALLO', t); } };

function simular({ fijo, pixeles, hz = 60, seg = 120, ruido = 0.6, cambio = null }) {
  let escala = 1, menor = 0, cambios = 0, t = 0, rng = 7; const hist = [];
  const azar = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  const a = crearAutoCalidad({ aplicar(e) { escala = e; cambios++; hist.push([Math.round(t / 1000), e]); }, pedirNivelMenor() { menor++; } });
  while (t < seg * 1000) {
    if (cambio && t > cambio.en * 1000) { fijo = cambio.fijo ?? fijo; pixeles = cambio.pixeles ?? pixeles; }
    let ms = fijo + pixeles * escala * escala + (azar() - 0.5) * ruido;
    if (azar() < 0.01) ms += 60;                                   // tirones sueltos
    const v = 1000 / hz; ms = Math.max(v, hz >= 100 ? ms : Math.ceil(ms / v - 0.02) * v);
    a.cuadro(ms); t += ms;
  }
  return { escala, menor, cambios, hist };
}
let r = simular({ fijo: 4, pixeles: 8 });
comprobar(r.escala === 1 && r.cambios === 0, 'equipo rápido: no se toca ' + JSON.stringify(r));
r = simular({ fijo: 4, pixeles: 8, hz: 144 });
comprobar(r.cambios === 0, 'rápido a 144 Hz: no se toca');
r = simular({ fijo: 4, pixeles: 20, seg: 300 });
comprobar(r.escala < 1 && r.escala >= 0.75, 'medio: baja lo justo ' + JSON.stringify(r));
comprobar(r.cambios <= 12, `medio: no oscila (${r.cambios} cambios en 5 min) ` + JSON.stringify(r.hist));
r = simular({ fijo: 3, pixeles: 40 });
comprobar(r.escala === ESCALAS.at(-1) || r.escala === 0.65, 'lento: baja mucho ' + r.escala);
r = simular({ fijo: 3, pixeles: 40, seg: 8 });
comprobar(r.escala <= 0.65, 'lento: reacciona en menos de 8 s ' + JSON.stringify(r.hist));
r = simular({ fijo: 40, pixeles: 2 });
comprobar(r.escala === 1 || r.cambios < 10, 'limitado por procesador: devuelve la nitidez ' + JSON.stringify(r.hist));
comprobar(r.menor === 0, 'limitado por procesador: no pide menos nivel');
r = simular({ fijo: 4, pixeles: 8, hz: 30 });
comprobar(r.cambios < 10 && r.menor === 0, 'pantalla a 30 Hz: no degrada ' + JSON.stringify(r.hist));
r = simular({ fijo: 4, pixeles: 8, hz: 50 });
comprobar(r.cambios === 0, 'pantalla a 50 Hz: no se toca');
r = simular({ fijo: 6, pixeles: 110 });
comprobar(r.menor > 0, 'muy lento: pide un nivel menor');
r = simular({ fijo: 4, pixeles: 40, seg: 200, cambio: { en: 40, pixeles: 6 } });
comprobar(r.escala === 1, 'si la carga baja, recupera la nitidez ' + JSON.stringify(r.hist));
r = simular({ fijo: 20, pixeles: 300, ruido: 0 , seg: 60 });
comprobar(r.escala < 1, 'a 3 FPS también se adapta ' + JSON.stringify(r.hist));
console.log(`${ok}/${ok + mal} comprobaciones`); process.exit(mal ? 1 : 0);
