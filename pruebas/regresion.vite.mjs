// Configuración de Vite solo para el banco de regresión. Three gasta 4 números de Math.random por cada objeto que crea; con el azar
// sembrado, cambiar el nº de objetos (una optimización) movería el humo o el giro de un barril. Aquí los identificadores salen de un contador.
import base from '../vite.config.js';

export default {
  ...base,
  plugins: [{
    name: 'uuid-sin-azar', enforce: 'pre',
    transform(codigo, id) {
      const f = 'function generateUUID() {';
      if (id.includes('/three/') && codigo.includes(f)) return codigo.replace(f, `let _nUuid = 0;\n${f} return 'u' + (++_nUuid);`);
    },
  }],
};
