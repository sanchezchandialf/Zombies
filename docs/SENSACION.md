# Ficha de sensación (objetivo 2.0)

Valores leídos del código el día de la medición del 2.2. ⚠ = chirría (incoherencia entre familias/eras o valor extremo) con una línea de por qué. Las medidas de controles se repiten con `node pruebas/controles.test.mjs`.

## Jugador (`src/entidades/jugador/constantes.js`, `jugador.js`)

| Concepto | Valor | Nota |
|---|---|---|
| Velocidad por rol | soldado 5,2 · médica 5,5 · ingeniero 4,9 · cazadora 6,2 · demoledor 4,2 m/s | `datos/roles.js` |
| Penalización de marcha | de espaldas hasta −22 % · disparando (0,28 s tras cada tiro) pesada ×0,62 / precisión ×0,74 / resto ×0,93 · recargando ×0,96 · cuerpo a cuerpo ×0,7 · cargando granada ×0,85 | ⚠ la «herramienta» (escopeta, mucho retroceso) frena igual que un subfusil (×0,93) |
| Arranque / frenada | **tArranque 0,09 s · tFrenada 0,08 s** (95 % de vmax / ≤ 5 %) | antes aceleración fija 72 y freno fijo 100 m/s²: frenaba en 0,05 s (9 cm), el demoledor arrancaba en 0,055 s |
| Giro de cuerpo | 32 rad/s · pesada disparando 15 · demoledor min(32, 11×2,2 = 24,2) | ⚠ `giroDemoledor: 11` no es el valor real (se multiplica por 2,2 en `_girar`) |
| Esquiva: distancia | 4,4 m (cazadora ×2 = 8,8 m) · mods.esquiva | ⚠ 8,8 m en 0,3 s cruza media pantalla: extremo aun siendo rasgo de rol |
| Esquiva: duración / invulnerabilidad | 0,30 s · 0,35 s (duración + 0,05) | medido: invulnerable toda la esquiva y termina ≤ 0,09 s después |
| Esquiva: recarga | 0,95 s tras rodar (1,25 s desde la pulsación) · mods.esquivaEnfriamiento | ⚠ no hay indicador en el HUD (ver 2.2c) |
| Memoria de pulsación | esquiva 0,18 s · disparo 0,13 s (0,4 s si estás ocupado) · recargar / cambiar de arma 0,4 s | antes: recargar y cambiar se perdían si caían en esquiva o en el cambio de arma |
| Cambio de arma | 0,26 s sin disparar; cancela la recarga | |
| Recarga automática | al vaciar, tras 0,25 s | |
| Daño recibido | gracia 0,18 s (el siguiente golpe al 40 %) · sacudida 0,12 + 0,3·f s · empuje ≤ 9 m/s | |
| Mira de ratón | zombi bajo el cursor → su eje; si no, plano y = 0,3 m (`ALTURA_APUNTADO`); `apuntarSuelo` (y = 0) para lo que cae al suelo | antes: plano fijo y = 1,2 m → hasta 1,14 m de error con el cursor en el suelo |
| Mando: zonas muertas | mover 0,16 radial · apuntar 0,24 radial · tope 0,94 · gatillo 0,22 | |
| Mando: curva | mover `n^1,6` (stick al 60 % → 40 % de velocidad) · apuntar lineal | |
| Asistencia de apuntado | fuerza 0,7 · cono 15° (0,26 rad) · alcance 34 m · suavizado 14 /s · **tope 9°** | antes sin tope: 18° con un zombi a 1,5 m |

## Armas por familia (cadencia disp/s · retroceso · dispersión ° · empuje[·aturdimiento]), eras 0 → 5

| Familia | 1800 | 1850 | 1900 | 1950 | 2000 | 2050 |
|---|---|---|---|---|---|---|
| fusil | 1 / 1 / 2,5 / 6 | 2,6 / 0,7 / 2 / 5 | 8,5 / 0,35 / 4 / 2,5 | 10 / 0,4 / 2,6 / 3 | 12 / 0,35 / 1,8 / 3 | 11 / 0,25 / 1,5 / 3 |
| pistola | 1 / 0,7 / 4 / 4 | 3,2 / 0,6 / 3,5 / 4 | 4,5 / 0,45 / 3 / 3 | 1,8 / 1 / 1,5 / 8 | 6 / 0,35 / 2,2 / 3 | 4 / 0,4 / 1,5 / 5 |
| precisión | 1 / 1,2 / 0,3 / 8 | 0,8 / 1,4 / 0,2 / 10 | 1,1 / 1,3 / 0,15 / 10 | 1,3 / 1,4 / 0,1 / 12 | 0,9 / 2 / 0,05 / 20·0,3 | 0,8 / 2,2 / 0 / 26·0,4 |
| pesada | 1 / 1,8 / 22 / 14·0,5 | 2,2 / 1,6 / 16 / 14·0,4 | 20 / 0,05 / 10 / 0,5 | 0,8 / 1,6 / 1 / 28·1 | 2,2 / 1 / 2 / 24·0,8 | 5 / 0,1 / 0 / 1 |
| ligera | 2,5 / 0,6 / 3 / 4 | 5,5 / 0,5 / 4,5 / 3 | 12 / 0,3 / 3 / 2 | 15 / 0,3 / 5 / 2 | 16 / 0,25 / 3,5 / 2 | 20 / 0,2 / 3 / 1,5 |
| herramienta | 1 / 1,1 / 12 / 9 | 2 / 1,5 / 24 / 13 | 1,5 / 1,3 / 13 / 12 | 1,4 / 1,4 / 12 / 14 | 4 / 0,9 / 11 / 11 | 1,8 / 1,2 / 18 / 26·0,35 |
| cuerpo a cuerpo | 1,6 / – / – / 7 | 1,8 / – / – / 6 | 1,5 / – / – / 9 | 1,5 / – / – / 12 | 1,8 / – / – / 10 | 2,2 / – / – / 8 |

## Impacto del disparo (objetivo 2.3; `src/combate/sensacion.js`)

La tabla de armas de arriba es la de la medición 2.0; desde 2.3 el retroceso es por familia (±25 %) y no baja con las eras.

| Familia | Retroceso 1800 → 2050 (mosquete…pulsos) | Sacudida al disparar (antes → ahora) | Parón (antes → ahora) |
|---|---|---|---|
| pistola | 0,65 · 0,55 · 0,45 · 0,68 · 0,45 · 0,5 | 0–0,1 → 0,14 | crítico ≥ 220 de daño → crítico que quita ≥ 50 % de vida, 0,045 s |
| fusil (no automático) | 1 · 0,7 · – · – · – · – | 0,08–0,1 → 0,24 | crítico ≥ 220 → crítico ≥ 50 % o golpe ≥ 90 %, 0,05 s |
| ametralladora (automáticas) | – · 0,42 · 0,3–0,38 · 0,3–0,4 · 0,28–0,38 · 0,28–0,38 | 0 → 0,09 | crítico ≥ 220 (nunca llegaba) → nunca |
| precisión | 1,5 · 1,7 · 1,6 · 1,7 · 2 · 2,1 | 0,12–0,2 → 0,48 | crítico ≥ 220 (en 2000/2050 todos) → crítico ≥ 40 % o golpe ≥ 80 %, 0,065 s |
| escopeta | 1,15–1,7 · 1,5–1,6 · 1,35 · 1,4 · 1,1 · 1,3 | 0,09–0,16 → 0,46 | crítico ≥ 220 → crítico ≥ 40 % o golpe ≥ 70 %, 0,055 s |
| explosivo | – · – · – · 1,8 · 1,4 · – | 0,1–0,15 (+ explosión) → 0,5 (+ explosión) | radio ≥ 5 y daño ≥ 300 → radio ≥ 4,5 que quita ≥ 50 % a un zombi, 0,065 s |
| chorro (llama, arco) | – · – · 0,3 · – · – · 0,3 | 0 → 0,07 | nunca → nunca |
| cuerpo a cuerpo | 0,5 en todas | 0,14–0,25 → sin cambio | cualquier golpe → crítico ≥ 30 % o golpe ≥ 45 %, 0,05 s |

- **Parón**: la duración es `dur × (0,75 + 0,5·fracción de vida quitada)`, escala de tiempo ×0,12 (explosivo ×0,2, cuerpo ×0,15). Matar un élite o jefe: 0,09 s con cualquier arma. Mínimo 0,22 s entre parones; no pisa una cámara lenta en curso.
- **Sacudida**: disparo pesado/explosión (≥ 0,44) > golpe recibido fuerte (0,42, `jugador.js`) > disparo ligero (≤ 0,15). La mayor manda y las demás suman un 35 %; tope de trauma 0,75 (amplitud máx. ≈ 0,28 m, antes 0,5).
- **Retroceso de cámara**: muelle de 5,5·f m/s por disparo. Llama y arco empujan de forma continua (`EMPUJE_CHORRO` 4 ≈ 0,2 m).
- **Sincronía**: fogonazo, retroceso, trazadora (se dibuja al crearse) y sonido salen en el fotograma del disparo (`pruebas/tira-disparo.js`). Destello del zombi: ya existía (`visual.destello`, ≈ 0,14 s); se añade chispazo de golpe (amarillo si es crítico).
- **Empuje al zombi**: `empuje` m/s sobre 70 kg (perdigones: total del disparo, repartido por acierto).

## Opciones (objetivo 2.6)
Se guardan en `eraz.ajustes` y se aplican al momento: sacudida de cámara 0–100 % (100; también escala el retroceso de cámara), ayuda de apuntado con mando 0–100 % (70), parón al golpear (sí), reducir destellos (no; atenúa las luces de fogonazo/explosión y quita el chispazo, no el destello del zombi).

### ⚠ Lo que chirría
1. ~~Parón con umbral de daño absoluto (220)~~ resuelto en 2.3.
2. ~~Un golpe recibido sacude más que cualquier arma~~ resuelto en 2.3.
3. ~~Retroceso incoherente entre eras~~ resuelto en 2.3.
4. **Empuje**: precisión 8 → 26 y pesada 14 → 28 → 1 de golpe entre eras; la herramienta de 2050 empuja 26 con 34 de daño (el doble de empuje que todo lo anterior) y ninguna ligera/fusil pasa de 6.
5. **Cadencias de pistola no monótonas** (4,5 en 1900 → 1,8 en 1950 → 6 en 2000): el magnum es otra cosa, pero se siente como «la pistola de la era» que va más lenta que la anterior.
6. **Esquiva de la cazadora 8,8 m** y recarga de 0,95 s sin indicador en pantalla.
7. `giroDemoledor: 11` en constantes no es el que se usa (24,2).
