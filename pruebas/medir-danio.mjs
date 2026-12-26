// Vida perdida por el bot (dios=0) con varias semillas: node pruebas/medir-danio.mjs http://127.0.0.1:4187 [--dias 1,11] [--semillas 3,11,27] [--seg 90]
import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2);
const base = args[0] || 'http://127.0.0.1:4187';
const op = (n, d) => { const i = args.indexOf('--' + n); return (i < 0 ? d : args[i + 1]).split(',').map(Number); };
const dias = op('dias', '1,11'), semillas = op('semillas', '3,11,27'), seg = op('seg', '90')[0];
for (const dia of dias) {
  const filas = [];
  for (const s of semillas) {
    const js = `import('/pruebas/bot.js').then(async m=>{let d=0,n=0;juego.eventos.en('jugador:danio',e=>{d+=e.cantidad;n++});const r=await m.correr({segundos:${seg}});return JSON.stringify({d:Math.round(d),n,t:r.simulado,bajas:r.estado.bajas,vida:r.jugadores[0].vida,err:r.errores.length,e1:r.errores[0]||''})})`;
    const sal = execFileSync('node', ['pruebas/captura.mjs', `${base}/?auto=1&dia=${dia}&rol=soldado&semilla=${s}&calidad=baja`, '/tmp/medir-danio.png', '--ancho', '320', '--alto', '180', '--espera', '15000', '--eval', js], { encoding: 'utf8', timeout: 900000 });
    const m = sal.match(/\{\\?"d\\?":.*?\}/);
    if (!m) { console.log(sal.slice(-1500)); continue; }
    const o = JSON.parse(m[0].replace(/\\"/g, '"'));
    filas.push(o);
    console.log(`dia ${dia} semilla ${s}`, JSON.stringify(o));
  }
  const med = (k) => (filas.reduce((a, f) => a + f[k], 0) / filas.length).toFixed(1);
  console.log(`== dia ${dia}: daño medio ${med('d')} · golpes ${med('n')} · t ${med('t')} s · bajas ${med('bajas')}`);
}
