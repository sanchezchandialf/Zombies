# Era Z — Técnicas de optimización

Para qué sirve: leerlo **antes** de añadir algo que se dibuje, se ejecute en cada cuadro o cargue al arrancar. Cómo trabajar paso a paso: skill `optimizar`. Aquí están las técnicas y lo que ya se midió, para no volver a investigarlo.

## Presupuesto por cuadro
Para 60 fps hay 16,6 ms en total. Límites en calidad alta con ~30 zombis (columna «hoy»: medido el 26-12-2026 con `pruebas/rendimiento.mjs`, días 1 / 11 / 26):

| Qué | Objetivo | Hoy |
|---|---|---|
| JavaScript del juego (media) | ≤ 3 ms | 0,4 / 0,7 / 1,2 ms |
| Llamadas de dibujo (todo) | ≤ 300 | 532 / 410 / 424 |
| Triángulos (todo, con sombras) | ≤ 1,5 M | 1,8 / 2,9 / 3,0 M |
| Triángulos por zombi, una pasada | ≤ 15.000 | ~36.000 |
| Memoria de texturas | ≤ 150 MB | 275 / 243 / 200 MB |
| Sombreadores compilados en plena pelea | 0 | 8–9 |

Los objetivos son una meta de trabajo elegida por nosotros, no un límite medido en un ordenador real.

## Dónde se va el tiempo (diagnóstico)
1. **El juego no va lento por el código, sino por el dibujado.** IA, física y animación juntas: ~1 ms. No optimizar ahí sin medir antes.
2. **Las sombras repiten la mitad del trabajo**: todo lo que proyecta sombra se dibuja dos veces.
3. **La horda** es la mitad o más de los triángulos desde 1900 (`src/personajes/zombi/geometrias.js`).
4. **El mapa va fundido entero por material** (`src/escenarios/lib/geometria.js`, `crearLote`): una pieza que cruza el mapa nunca se descarta. Solo el 0,2–2,4 % de sus triángulos cae en cámara.
5. **El jugador** son ~54 mallas sueltas, cada una dibujada tres veces (cuerpo, silueta, sombra).
6. **Arranque**: generar texturas, dibujar los iconos de las 48 armas y compilar sombreadores. Los 1,9 MB de código (576 KB comprimidos) no son el problema.

## Técnicas

### Menos llamadas de dibujo
- **Repetido muchas veces** (zombis, piedras, casquillos): `InstancedMesh`. Una llamada por tipo de pieza.
- **Quieto y con el mismo material**: fundir con `mergeGeometries`, pero **por zonas** (cuadrículas de ~20 m), no el mapa entero. Fundir de más quita llamadas y pierde el descarte fuera de cámara.
- **Articulado** (jugador, jefe): fundir las piezas que comparten hueso y material.
- `frustumCulled = false` solo si la malla está siempre en pantalla. En un `InstancedMesh` repartido por el mapa hay que llamar a `computeBoundingSphere()` después de colocar las instancias.

### Menos triángulos
- La cámara está a ~14 m de altura: un brazo ocupa pocos píxeles. **7–12 lados por cilindro bastan**; más no se ve. Probado: con la mitad de anillos y lados la imagen cambia en el 0,2–0,7 % de los píxeles y a simple vista es igual.
- Reducir índices **conservando las normales originales**: el sombreado sigue suave.
- Versión aún más simple para la sombra: de una sombra solo se ve el contorno.

### Sombras
- `castShadow` solo en lo que proyecte una sombra que se note. Nunca en piezas pequeñas (hebillas, dedos, papeles), planas o emisivas.
- El área del mapa de sombra debe ceñirse a lo que se ve: más ceñida = menos trabajo **y** sombra más nítida. Dejar margen para lo alto que proyecta desde fuera.

### Píxeles (lo que más pesa en ordenadores modestos)
- La resolución manda: al 75 % el dibujado cuesta ~36 % menos. Es la primera palanca para equipos lentos.
- Las luces puntuales de la reserva se calculan en **cada píxel aunque estén apagadas**. No subir de 12; no crear `PointLight` sueltas: pedirlas con `render.luzPuntual`.
- No cambiar el número de luces visibles durante la partida: recompila todos los materiales.
- `discard` en el sombreador impide que la tarjeta descarte píxeles tapados: solo en materiales que lo necesiten.
- Transparencias grandes y superpuestas (humo, gas, niebla) son caras: pocas y pequeñas.

### Sin tirones
- Un sombreador nuevo a mitad de partida = tirón. Compilar en la carga con `renderer.compileAsync(escena, camara)`, incluidos fogonazos, explosiones y sangre.
- Nada de `new`, `clone()`, `map()` ni `filter()` en bucles que corren cada cuadro: reutilizar vectores y listas. Con `splice` en listas largas, mejor intercambiar con el último.
- No crear ni destruir mallas por disparo: reserva fija y reutilizar.

### Carga y memoria
- Generar solo lo que se va a ver (los iconos de armas, al abrir su pantalla).
- Trabajo pesado de texturas: en un `Worker`, o guardado en el navegador para la segunda visita.
- Tras subir una textura generada a la tarjeta, su copia en memoria sobra (140–150 MB hoy). Ojo: `materiales.obtener` clona texturas que pueden subirse más tarde; soltar la copia solo cuando ya no quede ninguna por subir.
- 512 px por textura es suficiente a esta distancia. Las variantes de color van por `color`, no con otra textura: los clones **comparten** la imagen (comprobado: no hay duplicados en la tarjeta).
- Lo que un mapa crea, `kit.limpiar()` lo libera.

## Trampas al medir
- **Aquí no hay tarjeta gráfica**: el dibujado es por software. Sus milisegundos sirven para comparar A con B, nunca como FPS. Dos mediciones a la vez se estorban: ±5 % es ruido.
- Al comparar imágenes hay que parar el reloj (`juego.tiempo.dtReal = 0`); si no, la cámara sigue moviéndose y todo parece distinto. Comprobar siempre que «sin cambios» da 0.
- MSAA 4→2 no se puede evaluar aquí: el render por software da la misma imagen con ambos.
- Contar **llamadas de sombra aparte**: `renderer.info` las suma todas.

## Registro de decisiones
| Fecha | Optimización | Decisión | Resultado |
|---|---|---|---|
| 26-12-2026 | Diagnóstico inicial | Pendiente del productor (ver H7.0 en `HOJA_DE_RUTA.md`) | — |
