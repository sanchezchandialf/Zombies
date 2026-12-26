---
name: verificar-cambio
description: Cómo comprobar un cambio en ERA Z antes de darlo por bueno - qué pruebas lanzar según lo que se tocó, cómo sacar una foto de partida real y cuándo usar el banco de regresión visual. Usar siempre que se haya editado algo en src/, antes de informar de que está terminado.
---

# Verificar un cambio

Regla: no se dice «hecho» sin haberlo comprobado. Si algo no se pudo comprobar, se dice.

## 1. Siempre
```bash
npx vite build 2>&1 | tail -5
```

## 2. Según lo que se tocó

| Tocaste | Lanza |
|---|---|
| `src/combate`, `src/datos/armas*` | `node pruebas/combate.test.mjs` y `node pruebas/impacto.test.mjs` |
| `src/nucleo/entrada*`, `src/entidades/jugadores.js` | `node pruebas/controles.test.mjs` |
| `src/oleadas`, `src/datos/oleadas.js` | `node pruebas/director.test.mjs` |
| `src/entidades/zombis.js`, `src/ia` | `node pruebas/zombis.test.mjs` |
| `src/nucleo/fisica.js`, colisiones, mapas, vehículos | `node pruebas/atascos.mjs` |
| `src/render`, materiales, luces, `src/escenarios`, personajes | banco de regresión visual (punto 3) |
| Algo que se ejecuta en cada cuadro o carga más cosas | skill `optimizar`, apartado «Medir» |

Las pruebas `.test.mjs` son independientes: lánzalas a la vez. Las que abren navegador comparten procesador: máximo dos a la vez y con `--puerto`/`PUERTO` distintos.

## 3. Regresión visual (¿cambió algo que no debía?)
```bash
node pruebas/regresion.mjs --dias 1,11      # solo las eras afectadas; sin --dias, las seis (~2,5 min)
```
- Verde: igual. Amarillo: mira el informe. Rojo: o es un fallo o es un cambio querido.
- Si el cambio es querido: mira `pruebas/regresion/actual/dia-N.png` con Read, y solo entonces repite con `--aceptar`.
- No aceptes referencias nuevas para «quitar el rojo» sin haber mirado la imagen.
- Si sale un amarillo inesperado en un contenedor nuevo, compara primero con el código sin tocar (`git worktree`): puede ser el render por software, no tu cambio.

## 4. Foto de partida real (¿se ve bien?)
```bash
PUERTO=4181 pruebas/foto-aislada.sh 11 pruebas/capturas/nombre.png soldado 16
```
- Días: 1=1800, 6=1850, 11=1900, 16=1950, 21=2000, 26=2050. `DISPARA=1` si necesitas fogonazos o sangre.
- Mira siempre la foto con Read. Máximo 4 fotos por encargo salvo que se diga otra cosa.
- Los movimientos no se ven en una foto: usa `pruebas/tira-disparo.js` o `pruebas/tira-respuesta.js` (tiras de fotogramas).

## 5. No te fíes de
- Los FPS de aquí: el dibujado es por software (1–5 fps). Mide llamadas, triángulos, memoria y ms de CPU.
- `pruebas/foto-juego.sh`: se recarga cuando otro agente guarda.
