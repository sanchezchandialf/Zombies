# Era Z — Hoja de ruta hasta el lanzamiento

Cómo se usa: el productor (el usuario) elige al inicio de cada sesión **qué objetivos se hacen hoy**. El orquestador los ejecuta, informa y marca lo terminado. Nada se lanza fuera de lo elegido.

Coste estimado por objetivo: 🟢 bajo (<1 % semanal) · 🟡 medio (1–3 %) · 🔴 alto (>3 %).

Estado actual: beta jugable publicada en https://era-z.vercel.app. Seis eras, 31 días, 5 roles, 8 zombis + 6 jefes, 48 armas, vehículos, interactivos y mejoras. Pulido visual en dos rondas. Gana a Boxhead en la comparación a ciegas (≈5,7 vs 2,8), pero aún no está en nivel AAA.

---

## H1 · Calidad visual cerrada
- [x] 1.1 Ronda ciega 2: fotos con el bot disparando y un solo revisor para las seis eras 🟢
- [x] 1.2 Verificar en foto lo pendiente: granada, farolas y los vehículos no revisados (caballo, autoblindado, blindado, aerodeslizador) 🟢
- [x] 1.3 Banco de regresión visual: `node pruebas/regresion.mjs`, 6 eras en ~2,5 min, verde/amarillo/rojo e informe 🟡
- [ ] 1.4 Corregir lo que salió de 1.1 y 1.2 (ronda 2: ganamos 6/6, media 5,8 contra 2; ninguna es AAA):
  - [x] a. Horda visible en pantalla: aparición en anillo justo fuera del encuadre y mínimo de zombis en juego (media visible 0,2→4,9 día 1; 0,4→4,1 día 26; día 11 sigue flojo, 2,3, por oleadas cortas: es de H3) 🟡
  - [x] b. Hueco de los tejados: fundido suave en lugar del tramado ruidoso 🟢
  - [x] c. Suelos más ricos y con más contraste: chapa de 2050 (placas con tono propio, óxido en juntas, manchas suaves), asfalto de 2000 (parches, grietas, aceite, pintura gastada), barro de 1900 (rodadas, charcos, hierba pisada) 🟡
  - [x] d. Limpieza de efectos: cubitos rojos de los trozos de sangre, papelitos grises, nubes de gas planas y opacas 🟢
  - [x] e. Farolas: charco de luz visible de noche 🟢
  - [x] f. Ver en foto los vehículos que faltan: caballo, autoblindado y aerodeslizador bien; blindado táctico aclarado (casi negro sobre el suelo de 2000) 🟢

## H2 · Sensación de juego (que se sienta bien al jugar)
Punto de partida: el juego ya tiene mando con asistencia de apuntado, esquiva, retroceso por arma, parón al golpear, empuje del zombi y sacudida de cámara. H2 no es construir: es **medir, afinar y unificar**. Como la sensación no se ve en una foto, cada etapa se verifica con secuencias de fotogramas (tira de 8–12 cuadros), números del bot y, al final, tu prueba.

- [x] 2.0 Ficha de sensación (en docs/SENSACION.md): inventario de todos los valores (velocidad, aceleración, esquiva, retroceso, parón, sacudida, empuje por familia de arma) en una tabla, con los que chirríen marcados. Base para todo lo demás 🟢
- [x] 2.1 Movimiento y colisiones (era 2.3) 🟢 (prueba: node pruebas/atascos.mjs; 0 atascos, ya no se atraviesan muros a alta velocidad ni se baja de un vehículo dentro de un objeto)
  - a. Prueba automática de atascos: el jugador recorre muros, esquinas y objetos de los 6 mapas y se mide cuántas veces se queda clavado
  - b. Deslizamiento suave contra muros y esquinas; radio de choque acorde al dibujo de cada objeto
  - c. Subir y bajar de vehículos sin quedar dentro de un objeto
- [x] 2.2 Controles 🟡 (prueba: node pruebas/controles.test.mjs, 38/38; falta el indicador de recarga de la esquiva en el HUD)
  - a. Ratón: que la bala vaya exactamente donde está el cursor (altura de apuntado), sin retardo
  - b. Movimiento: aceleración y frenada (que no patine ni sea robótico)
  - c. Esquiva: memoria de pulsación, invulnerabilidad clara, recarga visible
  - d. Mando: zonas muertas, curva del stick, asistencia de apuntado
  - e. Cambiar de arma y recargar: que se pueda cancelar y que siempre responda
- [x] 2.3 Impacto del disparo 🟡 (tabla por familia en src/combate/sensacion.js; prueba: node pruebas/impacto.test.mjs)
  - a. Por familia de arma (pistola, fusil, escopeta, ametralladora, explosivo, energía): fogonazo, retroceso de cámara, trazadora y sonido sincronizados
  - b. Confirmación de impacto: destello del zombi y marca de golpe; parón solo en golpes fuertes y críticos
  - c. Coherencia entre eras: que un arma de 1800 pese tanto como una de 2050
- [x] 2.4 Respuesta del zombi 🟡 (aviso naranja antes del golpe, tambaleo, muertes variadas, borde rojo)
  - a. Reacción al tiro: sacudida, retroceso según el arma, tambaleo con golpes fuertes
  - b. Muertes con variedad (caída, salir despedido, desmembrar con armas pesadas)
  - c. Ataques del zombi avisados antes de golpear, para que el daño que recibes se sienta justo
  - d. Daño recibido: borde rojo, indicador de dirección, parón corto
- [x] 2.5 Ritmo de la partida 🟢 (cámara lenta con el último zombi, imán de recogidas, latido)
  - a. Cámara lenta breve con el último zombi de la oleada
  - b. Imán de recogidas, aviso de inicio y fin de oleada, latido con poca vida
- [x] 2.6 Ajustes de sensación en opciones: intensidad de sacudida, asistencia de apuntado, parón sí/no (adelanta parte de 6.6) 🟢
- [ ] 2.7 Tu prueba de juego (la antigua 2.4): lista guiada de 15 minutos por era y formulario corto; con eso armo la lista de ajustes finales 🟢 (te toca a ti)

## H3 · Equilibrio y progresión
- [ ] 3.1 Curva de dificultad de los 31 días, medida con el bot: muertes, tiempo por oleada, munición 🟡
- [ ] 3.2 Equilibrio de los 5 roles y de los counters entre roles y zombis 🟡
- [ ] 3.3 Las 6 peleas de jefe: telegrafiado, fases, duración 🟡
- [ ] 3.4 Economía de mejoras (60) y botín 🟢

## H4 · Contenido verificado
- [ ] 4.1 Las 48 armas: aspecto, sonido y sensación (solo se revisaron de cerca 2 eras) 🔴
- [ ] 4.2 Los 18 interactivos del mapa, uno por uno 🟡
- [ ] 4.3 Los 6 vehículos jugables: manejo, atropello, daño 🟡

## H5 · Audio
- [ ] 5.1 Las 13 voces que faltan (ElevenLabs, en lotes pequeños) 🟢
- [ ] 5.2 Música por era y para los jefes 🟡
- [ ] 5.3 Mezcla final: volúmenes, prioridades, que no sature con la horda 🟢

## H6 · Experiencia de usuario
- [ ] 6.1 Menú principal y selección de rol pulidos 🟡
- [ ] 6.2 Tutorial o primera partida guiada 🟡
- [ ] 6.3 Opciones: volumen, gráficos, controles, idioma 🟢
- [ ] 6.4 Guardado de progreso, récords y desbloqueos 🟡
- [ ] 6.5 Cooperativo local de 2 jugadores revisado de punta a punta 🟡
- [ ] 6.6 Accesibilidad: daltonismo, tamaño de texto, reducir sacudidas 🟢

## H7 · Rendimiento y compatibilidad
- [x] 7.0 Optimización sin pérdida visible. Diagnóstico hecho (`docs/OPTIMIZACION.md`; mide con `node pruebas/rendimiento.mjs`). Hecho el 26-12-2026 sin cambio visible:
  - [x] a. Contador de FPS (tecla F8 o `?fps=1`), para medir en un ordenador real
  - [x] b. Zombis con un tercio de los triángulos (los jefes, enteros)
  - [x] c. Mapa troceado por zonas: no procesar lo que no se ve
  - [x] d. Jugador fundido: de unas 104 mallas a 24 de media
  - [x] e. Sombras ceñidas a lo que se ve
  - [x] f. Sin tirones: compilar los efectos durante la carga
  - [x] g. Carga más rápida: iconos dibujados 9 veces más rápido y texturas generadas en segundo plano (guardarlas en el navegador se descartó: ~130 MB por era)
  - [x] h. Menos memoria: se sueltan las copias de texturas ya subidas y lo de las eras pasadas (navegador: de 319–503 MB a 98–155 MB)
  - [x] i. Calidad «Automática» (resolución dinámica) por defecto; «baja/media» reducen texturas de verdad y los botones de Opciones actúan al momento
  - [x] j. Decidido por el productor: todos los equipos reciben los mismos zombis (se quitó la rebaja en equipos lentos)
- [ ] 7.1 Medir FPS en un PC medio y en un portátil (F8) y ajustar los umbrales de la calidad automática 🟡
- [ ] 7.2 Carga más rápida: el bundle principal pesa 1,8 MB; precargar materiales 🟡
- [ ] 7.3 Navegadores: Chrome, Firefox, Safari y Edge 🟡
- [ ] 7.4 Decidir si hay versión móvil (controles táctiles) 🟢 decisión · 🔴 si se hace

## H8 · Estabilidad
- [ ] 8.1 Maratón del bot 1→31 con cada rol, sin errores 🟢
- [ ] 8.2 Pruebas automáticas de flujo: menú → partida → derrota → reintento 🟡
- [ ] 8.3 Registro de errores en producción 🟢

## H9 · Lanzamiento
- [ ] 9.1 Identidad: nombre definitivo, logo, que no se confunda con Boxhead (revisión legal básica) 🟢 decisión
- [ ] 9.2 Dónde se vende: itch.io (web), Steam (empaquetado de escritorio con Electron o Tauri), CrazyGames o Poki 🟢 decisión
- [ ] 9.3 Modelo de negocio: pago único, gratis con anuncios o demo más versión completa 🟢 decisión
- [ ] 9.4 Página de la tienda: capturas, tráiler, textos 🟡
- [ ] 9.5 Analítica básica y canal de comentarios de jugadores 🟢
- [ ] 9.6 Versión 1.0 🟡

---

## Plantilla de agentes (revisión del orquestador)

### Cómo han rendido
| Agente | Modelo · esfuerzo | Coste aproximado | Resultado | Decisión |
|---|---|---|---|---|
| Pulido visual transversal (render, cámara, luz) | Opus · alto | 200–450 mil tokens | Cambios de mayor impacto | **Se queda**, solo para tareas transversales |
| Personajes, zombis y armas | Opus · alto | ~450 mil | Muy bueno | Pasa a **Sonnet · medio** salvo rediseños grandes |
| Efectos (ronda 2) | Sonnet · medio | ~170 mil | Bueno, verificó en foto | **Se queda** como plantilla por defecto |
| Pendientes visuales | Sonnet · medio | ~150 mil | Bueno | **Se queda** |
| Mapas | Sonnet · alto | 280–320 mil | Bueno | Solo bajo demanda, en **Sonnet · medio** |
| Interfaz | Sonnet · alto | ~165 mil | Bueno | **Sonnet · medio** |
| Lógica e integración | Sonnet · medio | ~130 mil | Bueno, pero las pruebas del bot fallaron por recargas | **Se queda**, con build aislado |
| Revisores a ciegas (6 por ronda) | Opus · medio | 6 × ~88 mil ≈ 530 mil | Los seis repitieron casi los mismos defectos | **Se despiden 5**: queda **1 revisor Sonnet** con las seis parejas |
| Voces (ElevenLabs) | Sonnet · medio | bajo | Bien; bloqueado por el plan gratuito | Dormido hasta H5 |
| Despliegue (Vercel) | — | — | Vercel publica solo con cada subida | **Despedido**: no hace falta agente |
| Orquestador (yo) | Opus | alto por mensaje | Necesario | Mensajes más cortos, sin narrar |

### Desperdicio detectado
1. Cada agente reconstruía por su cuenta un build aislado para sus fotos, porque el servidor de desarrollo se recarga cuando otro agente guarda. Se resuelve con un script compartido.
2. Varios agentes simultáneos saturan la máquina y repiten fotos fallidas. El tope pasa a 2 agentes a la vez.
3. Las instrucciones comunes se repetían en cada encargo. Se resuelve con un archivo de reglas del proyecto (`CLAUDE.md`), que todos los agentes leen solos.
4. Rondas ciegas con 6 revisores Opus para conclusiones repetidas.

### Mejoras propuestas (pendientes de tu aprobación)
- [x] A. `CLAUDE.md` con las reglas comunes y el flujo de fotos 🟢
- [x] B. Script `pruebas/foto-aislada.sh`: build aislado compartido y opción de bot disparando 🟢
- [x] C. Revisor a ciegas único en Sonnet 🟢
- [x] D. Regresión visual (hecha en 1.3, con Chromium propio en lugar del plugin) 🟡
- [ ] E. Que la herramienta de Three.js vea la escena principal y no solo la pasada final 🟢 (investigación)
