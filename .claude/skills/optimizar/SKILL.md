---
name: optimizar
description: Método para optimizar ERA Z sin perder calidad visual - medir, probar la idea sin tocar el juego, pedir el sí del productor, aplicarla y demostrar la mejora. Usar para cualquier tarea de rendimiento, FPS, tirones, tiempo de carga o memoria, y también antes de añadir algo que se dibuje mucho o se ejecute en cada cuadro.
---

# Optimizar ERA Z

Lee antes `docs/OPTIMIZACION.md`: presupuesto, técnicas y lo que ya se midió.

## 1. Medir
```bash
node pruebas/rendimiento.mjs --dias 11              # CPU por sistema, llamadas, triángulos, memoria
node pruebas/rendimiento.mjs --dias 11 --ab         # y además qué cuesta cada función (sombras, AO, luces…)
```
Una medición a la vez si vas a comparar milisegundos. Guarda la cifra de «antes».

## 2. Probar la idea sin tocar `src/`
Si se puede simular desde fuera, simúlala: el código se ejecuta en la página y `window.juego` da acceso a todo.
```bash
node pruebas/rendimiento.mjs --dias 11 --previa "juego.render.luces.puntualesActivas(8)"     # ¿cuánto ahorra?
node pruebas/regresion.mjs --dias 11 --perturbar "juego.render.luces.puntualesActivas(8)"    # ¿cuánto se nota?
```
Si no ahorra, se descarta y se apunta. Ahorra tiempo a todos.

## 3. Pedir el sí
Las optimizaciones las aprueba el productor una a una. Preséntalas así, en español llano:
qué sobra · cuánto se gana (medido o estimado, dilo) · qué se pierde a la vista · riesgo · recomendación.

## 4. Aplicar
- Una optimización por commit: si algo sale mal, se retira solo esa.
- Si solo afecta a equipos lentos, va en los niveles de calidad (`CALIDADES`, `src/render/index.js`), sin tocar «alta».

## 5. Demostrar
1. Repite la medición del paso 1: antes → después.
2. `node pruebas/regresion.mjs` completo. Debe quedar verde; si es amarillo, mira la imagen ampliada donde cambió.
3. Pruebas del sistema tocado (skill `verificar-cambio`).
4. Anota el resultado en «Registro de decisiones» de `docs/OPTIMIZACION.md`, también si se descartó.

## Antes de añadir contenido nuevo
- ¿Cuántas llamadas y triángulos suma, contando la sombra? ¿Cabe en el presupuesto?
- ¿Usa un material que ya existe? ¿Va en instancias o fundido por zonas?
- ¿Crea algo en cada cuadro o compila un sombreador a mitad de partida?
